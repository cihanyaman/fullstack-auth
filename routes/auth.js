const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const rateLimit = require("express-rate-limit");

const db = require("../db");
const authMiddleware = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  registerSchema,
  loginSchema,
  sifreSchema,
  sifremiUnuttumSchema,
  sifreSifirlaSchema,
} = require("../validation/schemas");

const router = express.Router();

// =========================================
// RATE LIMIT (Brute-Force Koruması)
// =========================================
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 dakika
  max: 5, // IP başına maksimum 5 deneme
  message: {
    hata: "Çok fazla giriş denemesi yaptın. Lütfen 15 dakika sonra tekrar dene.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// =========================================
// TOKEN YARDIMCI FONKSİYONLARI
// =========================================
function accessTokenUret(kullanici) {
  return jwt.sign(
    { id: kullanici.id, email: kullanici.email },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );
}

function refreshTokenUret(kullanici) {
  const token = jwt.sign(
    { id: kullanici.id, email: kullanici.email },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: "7d" },
  );

  // Veritabanına kaydet
  const bitis = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
  ).run(kullanici.id, token, bitis);

  return token;
}

// =========================================
// 1. KAYIT OL (POST /api/auth/register)
// =========================================
router.post("/register", validate(registerSchema), async (req, res) => {
  try {
    const { ad, email, sifre } = req.body;

    const varMi = db.prepare("SELECT id FROM users WHERE email = ?").get(email);

    if (varMi) {
      return res.status(409).json({ hata: "Bu e-posta zaten kayıtlı." });
    }

    const sifreHash = await bcrypt.hash(sifre, 10);

    const sonuc = db
      .prepare("INSERT INTO users (ad, email, password_hash) VALUES (?, ?, ?)")
      .run(ad, email, sifreHash);

    res.status(201).json({
      mesaj: "Kayıt başarılı!",
      kullanici: {
        id: Number(sonuc.lastInsertRowid),
        ad,
        email,
      },
    });
  } catch (hata) {
    console.error("Register hatası:", hata);
    res.status(500).json({ hata: "Sunucu hatası oluştu." });
  }
});

// =========================================
// 2. GİRİŞ YAP (POST /api/auth/login)
// =========================================
router.post("/login", loginLimiter, validate(loginSchema), async (req, res) => {
  try {
    const { email, sifre } = req.body;

    const kullanici = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email);

    if (!kullanici) {
      return res.status(401).json({ hata: "E-posta veya şifre hatalı." });
    }

    const eslesiyorMu = await bcrypt.compare(sifre, kullanici.password_hash);
    if (!eslesiyorMu) {
      return res.status(401).json({ hata: "E-posta veya şifre hatalı." });
    }

    const accessToken = accessTokenUret(kullanici);
    const refreshToken = refreshTokenUret(kullanici);

    res.json({
      mesaj: "Giriş başarılı!",
      accessToken,
      refreshToken,
    });
  } catch (hata) {
    console.error("Login hatası:", hata);
    res.status(500).json({ hata: "Sunucu hatası oluştu." });
  }
});

// =========================================
// 3. TOKEN YENİLE (POST /api/auth/refresh)
// =========================================
router.post("/refresh", (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({ hata: "Refresh token gerekli." });
  }

  try {
    // 1. İmza ve süre kontrolü
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);

    // 2. Veritabanında aktif mi?
    const kayit = db
      .prepare("SELECT * FROM refresh_tokens WHERE token = ? AND user_id = ?")
      .get(refreshToken, decoded.id);

    if (!kayit) {
      return res
        .status(403)
        .json({ hata: "Geçersiz veya iptal edilmiş refresh token." });
    }

    // 3. Yeni access token üret
    const yeniAccessToken = accessTokenUret({
      id: decoded.id,
      email: decoded.email,
    });

    res.json({ accessToken: yeniAccessToken });
  } catch {
    return res
      .status(403)
      .json({ hata: "Geçersiz veya süresi dolmuş refresh token." });
  }
});

// =========================================
// 4. ÇIKIŞ YAP (POST /api/auth/logout)
// =========================================
router.post("/logout", (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    db.prepare("DELETE FROM refresh_tokens WHERE token = ?").run(refreshToken);
  }

  res.json({ mesaj: "Çıkış yapıldı." });
});

// =========================================
// 5. PROFİL GETİR (GET /api/auth/me)
// =========================================
router.get("/me", authMiddleware, (req, res) => {
  const kullanici = db
    .prepare("SELECT id, ad, email, created_at FROM users WHERE id = ?")
    .get(req.user.id);

  if (!kullanici) {
    return res.status(404).json({ hata: "Kullanıcı bulunamadı." });
  }

  res.json({ kullanici });
});

// =========================================
// 6. ŞİFRE DEĞİŞTİR (PUT /api/auth/sifre)
// =========================================
router.put(
  "/sifre",
  authMiddleware,
  validate(sifreSchema),
  async (req, res) => {
    try {
      const { mevcutSifre, yeniSifre } = req.body;

      const kullanici = db
        .prepare("SELECT id, password_hash FROM users WHERE id = ?")
        .get(req.user.id);

      if (!kullanici) {
        return res.status(404).json({ hata: "Kullanıcı bulunamadı." });
      }

      const eslesiyorMu = await bcrypt.compare(
        mevcutSifre,
        kullanici.password_hash,
      );
      if (!eslesiyorMu) {
        return res.status(400).json({ hata: "Mevcut şifren hatalı." });
      }

      const yeniHash = await bcrypt.hash(yeniSifre, 10);
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
        yeniHash,
        req.user.id,
      );

      res.json({ mesaj: "Şifre başarıyla güncellendi!" });
    } catch (hata) {
      console.error("Şifre değiştirme hatası:", hata);
      res.status(500).json({ hata: "Sunucu hatası oluştu." });
    }
  },
);

// =========================================
// 7. HESABI SİL (DELETE /api/auth/me)
// =========================================
router.delete("/me", authMiddleware, (req, res) => {
  const sonuc = db.prepare("DELETE FROM users WHERE id = ?").run(req.user.id);

  if (sonuc.changes === 0) {
    return res.status(404).json({ hata: "Kullanıcı bulunamadı." });
  }

  res.json({ mesaj: "Hesap ve ilişkili tüm veriler silindi." });
});

// =========================================
// 8. ŞİFREMİ UNUTTUM (POST /api/auth/sifremi-unuttum)
// =========================================
router.post("/sifremi-unuttum", validate(sifremiUnuttumSchema), (req, res) => {
  try {
    const { email } = req.body;

    const kullanici = db
      .prepare("SELECT id, email FROM users WHERE email = ?")
      .get(email);

    // Güvenlik: Kullanıcı yoksa bile aynı mesajı döndür
    if (!kullanici) {
      return res.json({
        mesaj: "Eğer bu e-posta kayıtlıysa sıfırlama kodu gönderildi.",
      });
    }

    // Eski kullanılmamış sıfırlama tokenlarını temizle
    db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(
      kullanici.id,
    );

    // 15 dakika geçerli rastgele token üret
    const resetToken = crypto.randomBytes(32).toString("hex");
    const bitis = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    db.prepare(
      "INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)",
    ).run(kullanici.id, resetToken, bitis);

    // Lokal geliştirme ortamında token'ı terminale yazdır, canlıda gizle
    if (process.env.NODE_ENV !== "production") {
      console.log("========================================");
      console.log(`Şifre Sıfırlama Talebi (${kullanici.email})`);
      console.log(`Sıfırlama Token: ${resetToken}`);
      console.log("========================================");
    }

    res.json({
      mesaj: "Eğer bu e-posta kayıtlıysa sıfırlama kodu gönderildi.",
    });
  } catch (hata) {
    console.error("Şifremi unuttum hatası:", hata);
    res.status(500).json({ hata: "Sunucu hatası oluştu." });
  }
});

// =========================================
// 9. ŞİFRE SIFIRLA (POST /api/auth/sifre-sifirla)
// =========================================
router.post(
  "/sifre-sifirla",
  validate(sifreSifirlaSchema),
  async (req, res) => {
    try {
      const { token, yeniSifre } = req.body;

      const kayit = db
        .prepare("SELECT * FROM password_resets WHERE token = ?")
        .get(token);

      if (!kayit) {
        return res
          .status(400)
          .json({ hata: "Geçersiz veya kullanılmış sıfırlama kodu." });
      }

      // Süre dolmuş mu kontrol et
      if (new Date(kayit.expires_at).getTime() < Date.now()) {
        db.prepare("DELETE FROM password_resets WHERE id = ?").run(kayit.id);
        return res.status(400).json({
          hata: "Sıfırlama kodunun süresi dolmuş. Tekrar talep edin.",
        });
      }

      // Yeni şifreyi hashle ve güncelle
      const yeniHash = await bcrypt.hash(yeniSifre, 10);
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
        yeniHash,
        kayit.user_id,
      );

      // Token'ı tek kullanımlık yapmak için sil
      db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(
        kayit.user_id,
      );

      // Güvenlik: Tüm aktif refresh token'ları sil (tüm cihazlardan çıkış)
      db.prepare("DELETE FROM refresh_tokens WHERE user_id = ?").run(
        kayit.user_id,
      );

      res.json({
        mesaj:
          "Şifren başarıyla sıfırlandı! Şimdi yeni şifrenle giriş yapabilirsin.",
      });
    } catch (hata) {
      console.error("Şifre sıfırlama hatası:", hata);
      res.status(500).json({ hata: "Sunucu hatası oluştu." });
    }
  },
);

module.exports = router;
