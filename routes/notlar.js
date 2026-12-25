const express = require("express");
const db = require("../db");
const authMiddleware = require("../middleware/auth");
const validate = require("../middleware/validate");
const { notSchema } = require("../validation/schemas");

const router = express.Router();

// Bu dosyadaki TÜM rotaları koruma altına al
router.use(authMiddleware);

// Yardımcı 1: Bir notun etiketlerini dizi olarak getir
function notEtiketleriniGetir(notId) {
  return db
    .prepare(
      `SELECT e.ad
       FROM etiketler e
       INNER JOIN not_etiketleri ne ON ne.etiket_id = e.id
       WHERE ne.not_id = ?
       ORDER BY e.ad ASC`,
    )
    .all(notId)
    .map((satir) => satir.ad);
}

// Yardımcı 2: Nota etiketleri bağla (yoksa etiketi oluştur)
function notEtiketleriniKaydet(userId, notId, etiketListesi = []) {
  // Önce bu notun eski etiket bağlantılarını temizle
  db.prepare("DELETE FROM not_etiketleri WHERE not_id = ?").run(notId);

  // Tekrar eden etiketleri temizle
  const benzersizEtiketler = [...new Set(etiketListesi)];

  const etiketEkle = db.prepare(
    "INSERT OR IGNORE INTO etiketler (user_id, ad) VALUES (?, ?)",
  );
  const etiketBul = db.prepare(
    "SELECT id FROM etiketler WHERE user_id = ? AND ad = ?",
  );
  const bagla = db.prepare(
    "INSERT OR IGNORE INTO not_etiketleri (not_id, etiket_id) VALUES (?, ?)",
  );

  for (const ad of benzersizEtiketler) {
    etiketEkle.run(userId, ad);
    const etiket = etiketBul.get(userId, ad);
    if (etiket) {
      bagla.run(notId, etiket.id);
    }
  }
}

// 1. ÇÖP KUTUSUNDAKİ NOTLARI GETİR (GET /api/notlar/cop)
router.get("/cop", (req, res) => {
  const silinenNotlar = db
    .prepare(
      `SELECT * FROM notlar
       WHERE user_id = ? AND deleted_at IS NOT NULL
       ORDER BY deleted_at DESC`,
    )
    .all(req.user.id)
    .map((not) => ({
      ...not,
      etiketler: notEtiketleriniGetir(not.id),
    }));

  res.json(silinenNotlar);
});

// 2. KULLANICININ TÜM ETİKETLERİNİ GETİR (GET /api/notlar/etiketler)
router.get("/etiketler", (req, res) => {
  const etiketler = db
    .prepare(
      `SELECT id, ad, created_at
       FROM etiketler
       WHERE user_id = ?
       ORDER BY ad ASC`,
    )
    .all(req.user.id);

  res.json(etiketler);
});

// 3. AKTİF NOTLARI GETİR (GET /api/notlar?kategori=Okul&etiket=sql)
router.get("/", (req, res) => {
  const { kategori, etiket } = req.query;

  let sql = `
    SELECT DISTINCT n.*
    FROM notlar n
    LEFT JOIN not_etiketleri ne ON ne.not_id = n.id
    LEFT JOIN etiketler e ON e.id = ne.etiket_id
    WHERE n.user_id = ? AND n.deleted_at IS NULL
  `;
  const params = [req.user.id];

  if (kategori && kategori !== "Tümü") {
    sql += " AND n.kategori = ?";
    params.push(kategori);
  }

  if (etiket && etiket.trim()) {
    sql += " AND e.ad = ?";
    params.push(etiket.trim().toLowerCase());
  }

  sql += " ORDER BY n.is_pinned DESC, n.updated_at DESC";

  const notlar = db
    .prepare(sql)
    .all(...params)
    .map((not) => ({
      ...not,
      etiketler: notEtiketleriniGetir(not.id),
    }));

  res.json(notlar);
});

// 4. YENİ NOT EKLE (POST /api/notlar) - Zod korumalı + Etiketler
router.post("/", validate(notSchema), (req, res) => {
  const { baslik, icerik, kategori, etiketler } = req.body;

  const sonuc = db
    .prepare(
      "INSERT INTO notlar (user_id, baslik, icerik, kategori) VALUES (?, ?, ?, ?)",
    )
    .run(req.user.id, baslik, icerik, kategori);

  const notId = Number(sonuc.lastInsertRowid);
  notEtiketleriniKaydet(req.user.id, notId, etiketler);

  const yeniNot = db.prepare("SELECT * FROM notlar WHERE id = ?").get(notId);
  res.status(201).json({
    ...yeniNot,
    etiketler: notEtiketleriniGetir(notId),
  });
});

// 5. NOT GÜNCELLE (PUT /api/notlar/:id) - Zod korumalı + Etiketler
router.put("/:id", validate(notSchema), (req, res) => {
  const notId = Number(req.params.id);
  const { baslik, icerik, kategori, etiketler } = req.body;

  const sonuc = db
    .prepare(
      `UPDATE notlar
       SET baslik = ?, icerik = ?, kategori = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    )
    .run(baslik, icerik, kategori, notId, req.user.id);

  if (sonuc.changes === 0) {
    return res.status(404).json({ hata: "Not bulunamadı veya yetkiniz yok!" });
  }

  notEtiketleriniKaydet(req.user.id, notId, etiketler);

  const guncelNot = db.prepare("SELECT * FROM notlar WHERE id = ?").get(notId);
  res.json({
    ...guncelNot,
    etiketler: notEtiketleriniGetir(notId),
  });
});

// 6. NOT SABİTLE / KALDIR (PATCH /api/notlar/:id/pin)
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
  res.json({
    ...guncelNot,
    etiketler: notEtiketleriniGetir(notId),
  });
});

// 7. SOFT DELETE -> ÇÖP KUTUSUNA TAŞI (DELETE /api/notlar/:id)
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

// 8. GERİ YÜKLE (PATCH /api/notlar/:id/geri-yukle)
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
  res.json({
    ...geriYuklenen,
    etiketler: notEtiketleriniGetir(notId),
  });
});

// 9. KALICI OLARAK SİL (DELETE /api/notlar/:id/kalici)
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
