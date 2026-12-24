const express = require("express");
const db = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// Bu dosyadaki TÜM rotaları koruma altına al (Token zorunlu!)
router.use(authMiddleware);

// 1. SADECE KENDİ NOTLARIMI GETİR (GET /api/notlar)
router.get("/", (req, res) => {
  const notlar = db
    .prepare("SELECT * FROM notlar WHERE user_id = ? ORDER BY updated_at DESC")
    .all(req.user.id);

  res.json(notlar);
});

// 2. KENDİ ADIMA YENİ NOT EKLE (POST /api/notlar)
router.post("/", (req, res) => {
  const { baslik, icerik = "" } = req.body || {};

  if (!baslik || !baslik.trim()) {
    return res.status(400).json({ hata: "Başlık zorunludur!" });
  }

  const sonuc = db
    .prepare("INSERT INTO notlar (user_id, baslik, icerik) VALUES (?, ?, ?)")
    .run(req.user.id, baslik.trim(), icerik.trim());

  const yeniNot = db
    .prepare("SELECT * FROM notlar WHERE id = ?")
    .get(Number(sonuc.lastInsertRowid));

  res.status(201).json(yeniNot);
});

// 3. SADECE KENDİ NOTUMU GÜNCELLE (PUT /api/notlar/:id)
router.put("/:id", (req, res) => {
  const notId = Number(req.params.id);
  const { baslik, icerik = "" } = req.body || {};

  if (!baslik || !baslik.trim()) {
    return res.status(400).json({ hata: "Başlık zorunludur!" });
  }

  // WHERE id = ? AND user_id = ? -> Başkasının notuna dokunamaz!
  const sonuc = db
    .prepare(
      `UPDATE notlar
       SET baslik = ?, icerik = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`,
    )
    .run(baslik.trim(), icerik.trim(), notId, req.user.id);

  if (sonuc.changes === 0) {
    return res.status(404).json({ hata: "Not bulunamadı veya yetkiniz yok!" });
  }

  const guncelNot = db.prepare("SELECT * FROM notlar WHERE id = ?").get(notId);
  res.json(guncelNot);
});

// 4. SADECE KENDİ NOTUMU SİL (DELETE /api/notlar/:id)
router.delete("/:id", (req, res) => {
  const notId = Number(req.params.id);

  const sonuc = db
    .prepare("DELETE FROM notlar WHERE id = ? AND user_id = ?")
    .run(notId, req.user.id);

  if (sonuc.changes === 0) {
    return res.status(404).json({ hata: "Not bulunamadı veya yetkiniz yok!" });
  }

  res.json({ mesaj: "Not silindi." });
});

module.exports = router;
