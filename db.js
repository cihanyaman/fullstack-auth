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

// 3. Kullanıcıya özel Etiketler tablosu
db.exec(`
  CREATE TABLE IF NOT EXISTS etiketler (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    ad TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, ad),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

// 4. Ara Tablo: Not <-> Etiket (Many-to-Many)
db.exec(`
  CREATE TABLE IF NOT EXISTS not_etiketleri (
    not_id INTEGER NOT NULL,
    etiket_id INTEGER NOT NULL,
    PRIMARY KEY (not_id, etiket_id),
    FOREIGN KEY (not_id) REFERENCES notlar(id) ON DELETE CASCADE,
    FOREIGN KEY (etiket_id) REFERENCES etiketler(id) ON DELETE CASCADE
  )
`);

// 5. Refresh Token Tablosu (Oturum yönetimi ve iptal için)
db.exec(`
  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

// 6. Şifre Sıfırlama Token Tablosu (Tek kullanımlık, 15 dk geçerli)
db.exec(`
  CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

module.exports = db;
