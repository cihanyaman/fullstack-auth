const express = require("express");
const db = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// Bu dosyadaki TÜM rotaları koruma altına al
router.use(authMiddleware);

const GECERLI_KATEGORILER = ["Genel", "İş", "Okul", "Kişisel"];

// 1. ÇÖP KUTUSUNDAKİ NOTLARI GETİR (GET /api/notlar/cop)
router.get("/cop", (req, res) => {
  const silinenNotlar = db
    .prepare(
      `SELECT * FROM notlar
       WHERE user_id = ? AND deleted_at IS NOT NULL
       ORDER BY deleted_at DESC`,
    )
    .all(req.user.id);

  res.json(silinenNotlar);
});

// 2. AKTİF NOTLARI GETİR (GET /api/notlar?kategori=Okul)
router.get("/", (req, res) => {
  const { kategori } = req.query;

  if (kategori && kategori !== "Tümü") {
    const notlar = db
      .prepare(
        `SELECT * FROM notlar
         WHERE user_id = ? AND deleted_at IS NULL AND kategori = ?
         ORDER BY is_pinned DESC, updated_at DESC`,
      )
      .all(req.user.id, kategori);
    return res.json(notlar);
  }

  const notlar = db
    .prepare(
      `SELECT * FROM notlar
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY is_pinned DESC, updated_at DESC`,
    )
    .all(req.user.id);

  res.json(notlar);
});

// 3. YENİ NOT EKLE (POST /api/notlar)
router.post("/", (req, res) => {
  const { baslik, icerik = "", kategori = "Genel" } = req.body || {};

  if (!baslik || !baslik.trim()) {
    return res.status(400).json({ hata: "Başlık zorunludur!" });
  }

  const secilenKategori = GECERLI_KATEGORILER.includes(kategori)
    ? kategori
    : "Genel";

  const sonuc = db
    .prepare(
      "INSERT INTO notlar (user_id, baslik, icerik, kategori) VALUES (?, ?, ?, ?)",
    )
    .run(req.user.id, baslik.trim(), icerik.trim(), secilenKategori);

  const yeniNot = db
    .prepare("SELECT * FROM notlar WHERE id = ?")
    .get(Number(sonuc.lastInsertRowid));

  res.status(201).json(yeniNot);
});

// 4. NOT GÜNCELLE (PUT /api/notlar/:id) - Sadece aktif notlar güncellenebilir
router.put("/:id", (req, res) => {
  const notId = Number(req.params.id);
  const { baslik, icerik = "", kategori = "Genel" } = req.body || {};

  if (!baslik || !baslik.trim()) {
    return res.status(400).json({ hata: "Başlık zorunludur!" });
  }

  const secilenKategori = GECERLI_KATEGORILER.includes(kategori)
    ? kategori
    : "Genel";

  const sonuc = db
    .prepare(
      `UPDATE notlar
       SET baslik = ?, icerik = ?, kategori = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    )
    .run(baslik.trim(), icerik.trim(), secilenKategori, notId, req.user.id);

  if (sonuc.changes === 0) {
    return res.status(404).json({ hata: "Not bulunamadı veya yetkiniz yok!" });
  }

  const guncelNot = db.prepare("SELECT * FROM notlar WHERE id = ?").get(notId);
  res.json(guncelNot);
});

// 5. NOT SABİTLE / KALDIR (PATCH /api/notlar/:id/pin)
router.patch("/:id/pin", (req, res) => {
  const notId = Number(req.params.id);

  const mevcutNot = db
    .prepare(
      "SELECT * FROM notlar WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
    )
    .get(notId, req.user.id);

  if (!mevcutNot) {
    return res.status(404).json({ hata: "Not bulunamadı veya yetkiniz yok!" });
  }

  const yeniPinDurumu = mevcutNot.is_pinned ? 0 : 1;

  db.prepare(
    "UPDATE notlar SET is_pinned = ? WHERE id = ? AND user_id = ?",
  ).run(yeniPinDurumu, notId, req.user.id);

  const guncelNot = db.prepare("SELECT * FROM notlar WHERE id = ?").get(notId);
  res.json(guncelNot);
});

// 6. SOFT DELETE -> ÇÖP KUTUSUNA TAŞI (DELETE /api/notlar/:id)
router.delete("/:id", (req, res) => {
  const notId = Number(req.params.id);

  const sonuc = db
    .prepare(
      `UPDATE notlar
       SET deleted_at = CURRENT_TIMESTAMP, is_pinned = 0
       WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    )
    .run(notId, req.user.id);

  if (sonuc.changes === 0) {
    return res.status(404).json({ hata: "Not bulunamadı veya yetkiniz yok!" });
  }

  res.json({ mesaj: "Not çöp kutusuna taşındı." });
});

// 7. GERİ YÜKLE (PATCH /api/notlar/:id/geri-yukle)
router.patch("/:id/geri-yukle", (req, res) => {
  const notId = Number(req.params.id);

  const sonuc = db
    .prepare(
      `UPDATE notlar
       SET deleted_at = NULL
       WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL`,
    )
    .run(notId, req.user.id);

  if (sonuc.changes === 0) {
    return res
      .status(404)
      .json({ hata: "Çöp kutusunda böyle bir not bulunamadı." });
  }

  const geriYuklenen = db
    .prepare("SELECT * FROM notlar WHERE id = ?")
    .get(notId);
  res.json(geriYuklenen);
});

// 8. KALICI OLARAK SİL (DELETE /api/notlar/:id/kalici)
router.delete("/:id/kalici", (req, res) => {
  const notId = Number(req.params.id);

  const sonuc = db
    .prepare(
      "DELETE FROM notlar WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL",
    )
    .run(notId, req.user.id);

  if (sonuc.changes === 0) {
    return res
      .status(404)
      .json({ hata: "Çöp kutusunda böyle bir not bulunamadı." });
  }

  res.json({ mesaj: "Not kalıcı olarak silindi." });
});

module.exports = router;
