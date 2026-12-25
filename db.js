const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync(path.join(__dirname, "auth.db"));

// SQLite'ta FOREIGN KEY kurallarını aktif et!
db.exec("PRAGMA foreign_keys = ON;");

// 1. Kullanıcılar tablosu
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

// 2. Kullanıcılara bağlı Notlar tablosu
db.exec(`
  CREATE TABLE IF NOT EXISTS notlar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    baslik TEXT NOT NULL,
    icerik TEXT DEFAULT '',
    kategori TEXT DEFAULT 'Genel',
    is_pinned INTEGER DEFAULT 0,
    deleted_at TEXT DEFAULT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

// Mevcut auth.db için güvenli sütun ekleme (Migration)
const sutunlar = db
  .prepare("PRAGMA table_info(notlar)")
  .all()
  .map((s) => s.name);

if (!sutunlar.includes("kategori")) {
  db.exec("ALTER TABLE notlar ADD COLUMN kategori TEXT DEFAULT 'Genel'");
}
if (!sutunlar.includes("is_pinned")) {
  db.exec("ALTER TABLE notlar ADD COLUMN is_pinned INTEGER DEFAULT 0");
}

if (!sutunlar.includes("deleted_at")) {
  db.exec("ALTER TABLE notlar ADD COLUMN deleted_at TEXT DEFAULT NULL");
}

module.exports = db;
