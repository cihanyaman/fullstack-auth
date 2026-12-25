const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const db = require("../db");
const authMiddleware = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  registerSchema,
  loginSchema,
  sifreSchema,
} = require("../validation/schemas");

const router = express.Router();

// 15 dakikada en fazla 5 hatalı/ardışık giriş denemesi (Brute-force koruması)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 dakika
  max: 5, // Her IP için limit
  standardHeaders: true, // RateLimit-* başlıklarını yanıtta döndür
  legacyHeaders: false,
  message: {
    hata: "Çok fazla giriş denemesi yaptınız. Lütfen 15 dakika sonra tekrar deneyin.",
  },
});

function accessTokenUret(kullanici) {
  return jwt.sign(
    { id: kullanici.id, email: kullanici.email },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );
}

function refreshTokenUret(kullanici) {
  const token = jwt.sign(
    { id: kullanici.id },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: "7d" },
  );

  // Veritabanına 7 gün sonrasının bitiş tarihini kaydet
  const bitis = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
  ).run(kullanici.id, token, bitis);

  return token;
}

// 1. KAYIT OL (POST /api/auth/register)
router.post("/register", validate(registerSchema), async (req, res) => {
  const { ad, email, sifre } = req.body;

  // Aynı e-posta ile kayıt var mı?
  const mevcut = db.prepare("SELECT id FROM users WHERE email = ?").get(email);

  if (mevcut) {
    return res.status(409).json({ hata: "Bu e-posta adresi zaten kayıtlı!" });
  }

  // Şifreyi hashle (10 salt rounds)
  const passwordHash = await bcrypt.hash(sifre, 10);

  const sonuc = db
    .prepare("INSERT INTO users (ad, email, password_hash) VALUES (?, ?, ?)")
    .run(ad, email, passwordHash);

  res.status(201).json({
    mesaj: "Kayıt başarılı!",
    kullaniciId: Number(sonuc.lastInsertRowid),
  });
});

// 2. GİRİŞ YAP (POST /api/auth/login) - Rate Limit + Zod korumalı
router.post("/login", loginLimiter, validate(loginSchema), async (req, res) => {
  const { email, sifre } = req.body;

  const kullanici = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email);

  if (!kullanici) {
    return res.status(401).json({ hata: "E-posta veya şifre hatalı!" });
  }

  const sifreDogruMu = await bcrypt.compare(sifre, kullanici.password_hash);
  if (!sifreDogruMu) {
    return res.status(401).json({ hata: "E-posta veya şifre hatalı!" });
  }

  const accessToken = accessTokenUret(kullanici);
  const refreshToken = refreshTokenUret(kullanici);

  res.json({
    mesaj: "Giriş başarılı!",
    accessToken,
    refreshToken,
  });
});

// 3. KORUMALI PROFİL (GET /api/auth/me)
router.get("/me", authMiddleware, (req, res) => {
  const kullanici = db
    .prepare("SELECT id, ad, email, created_at FROM users WHERE id = ?")
    .get(req.user.id);

  if (!kullanici) {
    return res.status(404).json({ hata: "Kullanıcı bulunamadı." });
  }

  res.json({ kullanici });
});

// 4. ŞİFRE DEĞİŞTİR (PUT /api/auth/sifre) - Korumalı + Zod
router.put(
  "/sifre",
  authMiddleware,
  validate(sifreSchema),
  async (req, res) => {
    const { mevcutSifre, yeniSifre } = req.body;

    const kullanici = db
      .prepare("SELECT id, password_hash FROM users WHERE id = ?")
      .get(req.user.id);

    if (!kullanici) {
      return res.status(404).json({ hata: "Kullanıcı bulunamadı." });
    }

    const sifreDogruMu = await bcrypt.compare(
      mevcutSifre,
      kullanici.password_hash,
    );
    if (!sifreDogruMu) {
      return res.status(401).json({ hata: "Mevcut şifreniz yanlış!" });
    }

    const yeniHash = await bcrypt.hash(yeniSifre, 10);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      yeniHash,
      req.user.id,
    );

    res.json({ mesaj: "Şifreniz başarıyla güncellendi." });
  },
);

// 5. HESABI SİL (DELETE /api/auth/me) - Korumalı + ON DELETE CASCADE
router.delete("/me", authMiddleware, (req, res) => {
  const sonuc = db.prepare("DELETE FROM users WHERE id = ?").run(req.user.id);

  if (sonuc.changes === 0) {
    return res.status(404).json({ hata: "Kullanıcı bulunamadı." });
  }

  // PRAGMA foreign_keys = ON ve ON DELETE CASCADE sayesinde
  // bu kullanıcıya ait tüm notlar da otomatik silinir!
  res.json({ mesaj: "Hesabınız ve tüm notlarınız kalıcı olarak silindi." });
});

// 6. TOKEN YENİLE (POST /api/auth/refresh)
router.post("/refresh", (req, res) => {
  const { refreshToken } = req.body || {};
  if (!refreshToken) {
    return res.status(400).json({ hata: "Refresh token zorunludur." });
  }

  // Veritabanında kayıtlı mı kontrol et
  const kayit = db
    .prepare("SELECT * FROM refresh_tokens WHERE token = ?")
    .get(refreshToken);

  if (!kayit) {
    return res
      .status(403)
      .json({ hata: "Geçersiz veya iptal edilmiş refresh token." });
  }

  try {
    const payload = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    const kullanici = db
      .prepare("SELECT id, email FROM users WHERE id = ?")
      .get(payload.id);

    if (!kullanici) {
      return res.status(403).json({ hata: "Kullanıcı bulunamadı." });
    }

    const yeniAccessToken = accessTokenUret(kullanici);
    res.json({ accessToken: yeniAccessToken });
  } catch {
    // Süresi dolmuşsa veritabanından temizle
    db.prepare("DELETE FROM refresh_tokens WHERE token = ?").run(refreshToken);
    return res
      .status(403)
      .json({ hata: "Refresh token süresi dolmuş, tekrar giriş yapın." });
  }
});

// 7. ÇIKIŞ YAP (POST /api/auth/logout) - Refresh token'ı DB'den siler
router.post("/logout", (req, res) => {
  const { refreshToken } = req.body || {};
  if (refreshToken) {
    db.prepare("DELETE FROM refresh_tokens WHERE token = ?").run(refreshToken);
  }
  res.json({ mesaj: "Çıkış yapıldı." });
});

module.exports = router;
