const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// 1. KAYIT OL (POST /api/auth/register)
router.post("/register", async (req, res) => {
  const { ad, email, sifre } = req.body || {};

  if (!ad || !email || !sifre) {
    return res.status(400).json({ hata: "Ad, e-posta ve şifre zorunludur!" });
  }

  if (sifre.length < 6) {
    return res.status(400).json({ hata: "Şifre en az 6 karakter olmalıdır!" });
  }

  const temizEmail = email.trim().toLowerCase();

  // E-posta zaten kayıtlı mı?
  const mevcut = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(temizEmail);

  if (mevcut) {
    return res.status(409).json({ hata: "Bu e-posta zaten kullanılıyor!" });
  }

  // Şifreyi hashle (10 = salt rounds)
  const passwordHash = await bcrypt.hash(sifre, 10);

  const sonuc = db
    .prepare("INSERT INTO users (ad, email, password_hash) VALUES (?, ?, ?)")
    .run(ad.trim(), temizEmail, passwordHash);

  res.status(201).json({
    mesaj: "Kayıt başarılı!",
    kullanici: {
      id: Number(sonuc.lastInsertRowid),
      ad: ad.trim(),
      email: temizEmail,
    },
  });
});

// 2. GİRİŞ YAP (POST /api/auth/login)
router.post("/login", async (req, res) => {
  const { email, sifre } = req.body || {};

  if (!email || !sifre) {
    return res.status(400).json({ hata: "E-posta ve şifre zorunludur!" });
  }

  const temizEmail = email.trim().toLowerCase();
  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(temizEmail);

  // Güvenlik: Kullanıcı yoksa da şifre yanlışsa da aynı genel mesajı ver
  if (!user) {
    return res.status(401).json({ hata: "E-posta veya şifre hatalı!" });
  }

  const sifreDogruMu = await bcrypt.compare(sifre, user.password_hash);
  if (!sifreDogruMu) {
    return res.status(401).json({ hata: "E-posta veya şifre hatalı!" });
  }

  // 1 saat geçerli JWT üret
  const token = jwt.sign(
    { id: user.id, email: user.email, ad: user.ad },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );

  res.json({
    mesaj: "Giriş başarılı!",
    token,
    kullanici: { id: user.id, ad: user.ad, email: user.email },
  });
});

// 3. KORUMALI ROTA: Kendi Profilimi Getir (GET /api/auth/me)
router.get("/me", authMiddleware, (req, res) => {
  const user = db
    .prepare("SELECT id, ad, email, created_at FROM users WHERE id = ?")
    .get(req.user.id);

  if (!user) {
    return res.status(404).json({ hata: "Kullanıcı bulunamadı!" });
  }

  res.json({ kullanici: user });
});

// 4. ŞİFRE DEĞİŞTİR (PUT /api/auth/sifre) - Korumalı
router.put("/sifre", authMiddleware, async (req, res) => {
  const { mevcutSifre, yeniSifre } = req.body || {};

  if (!mevcutSifre || !yeniSifre) {
    return res
      .status(400)
      .json({ hata: "Mevcut şifre ve yeni şifre zorunludur!" });
  }

  if (yeniSifre.length < 6) {
    return res
      .status(400)
      .json({ hata: "Yeni şifre en az 6 karakter olmalıdır!" });
  }

  // Kullanıcının mevcut hashlenmiş şifresini çek
  const kullanici = db
    .prepare("SELECT id, password_hash FROM users WHERE id = ?")
    .get(req.user.id);

  if (!kullanici) {
    return res.status(404).json({ hata: "Kullanıcı bulunamadı." });
  }

  // Mevcut şifre doğru mu?
  const sifreDogruMu = await bcrypt.compare(
    mevcutSifre,
    kullanici.password_hash,
  );
  if (!sifreDogruMu) {
    return res.status(401).json({ hata: "Mevcut şifreniz yanlış!" });
  }

  // Yeni şifreyi hashle ve güncelle
  const yeniHash = await bcrypt.hash(yeniSifre, 10);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
    yeniHash,
    req.user.id,
  );

  res.json({ mesaj: "Şifreniz başarıyla güncellendi." });
});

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

module.exports = router;
