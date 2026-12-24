# Full-Stack Auth Sistemi (Express.js + SQLite + JWT)

Bu proje; **Node.js**, **Express.js**, yerleşik **SQLite (`node:sqlite`)**, **`bcryptjs`** ve **JWT (JSON Web Token)** kullanılarak geliştirilmiş modüler bir kimlik doğrulama (Authentication) uygulamasıdır. Güvenli şifre hashleme, token tabanlı oturum yönetimi, korumalı API rotaları (Auth Middleware) ve karanlık mod destekli modern bir HTML/CSS/JS arayüzü içerir.

## Proje Yapısı

```text
fullstack-auth/
├── middleware/
│   └── auth.js      # JWT doğrulama middleware'i (korumalı rotalar için)
├── routes/
│   └── auth.js      # register, login ve korumalı /me endpoint'leri
├── db.js            # SQLite (node:sqlite) bağlantısı ve users tablosu
├── server.js        # Express kurulumu, dotenv, static dosyalar ve hata yönetimi
├── index.html       # Giriş, kayıt ve profil ekranları (SVG login logolu)
├── style.css        # Modern gölgeli kart tasarımı ve karanlık mod değişkenleri
├── app.js           # Fetch API, localStorage token ve tema yönetimi
├── .env             # Ortam değişkenleri (PORT, JWT_SECRET) — Git'e dahil edilmez
├── .gitignore       # node_modules, .env ve auth.db dosyaları
├── package.json
└── README.md

## Özellikler

-**Güvenli Kayıt (POST /api/auth/register): Kullanıcı bilgilerini doğrular, aynı e-posta ile tekrar kayıt olmayı (UNIQUE + 409 Conflict) engeller ve şifreleri bcryptjs (10 salt rounds) ile tek yönlü olarak hashleyip veritabanına kaydeder.

-**JWT ile Giriş (POST /api/auth/login): Gelen şifreyi veritabanındaki hash ile doğrular (bcrypt.compare), geçerliyse 1 saat geçerli imzalı bir JWT token üretir.

-**Korumalı Profil Rotası (GET /api/auth/me): Yalnızca Authorization: Bearer <token> başlığıyla geçerli bir token gönderen kullanıcıların erişimine açıktır. Şifre hash'i yanıt dışında tutularak sadece güvenli kullanıcı bilgileri döndürülür.

-**İlişkisel Veritabanı (users ↔ notlar): PRAGMA foreign_keys = ON; ile yabancı anahtar kısıtlamaları aktiftir. notlar tablosundaki user_id alanı users(id) alanına ON DELETE CASCADE ile bağlıdır; bir kullanıcı silindiğinde ona ait tüm notlar otomatik olarak temizlenir.

-**Yetkilendirme & Kullanıcıya Özel Notlar (/api/notlar): router.use(authMiddleware) ile tüm not rotaları koruma altındadır. user_id bilgisi güvenlik gereği istek gövdesinden değil, doğrudan doğrulanan JWT içindeki req.user.id değerinden alınır; her kullanıcı yalnızca kendi notlarını görebilir, güncelleyebilir ve silebilir.

-**Auth Middleware (middleware/auth.js): Eksik, geçersiz veya süresi dolmuş token'larda 401 Unauthorized yanıtı döner; geçerli token'larda çözülen kullanıcı bilgisini req.user ile sonraki rotaya aktarır.

-**Ortam Değişkenleri (.env & dotenv): PORT ve JWT_SECRET gibi yapılandırma ve gizli anahtarlar kaynak koddan ayrı tutulur.

-**Modüler Veritabanı (node:sqlite & auth.db): Ekstra native paket derlemeye gerek kalmadan Node.js v22'nin yerleşik DatabaseSync modülü ve SQL Injection'a karşı Prepared Statement (?) sorguları kullanılır.

-**Merkezi 404 ve Hata Yönetimi: Bilinmeyen /api/... rotaları için 404, geçersiz JSON gövdesi ve beklenmedik sunucu hataları için merkezi error middleware bulunur.

-**Modern Arayüz, Notlarım & Karanlık Mod: Büyük ve gölgeli kart tasarımı, üstte kilit ikonlu SVG login logosu, sekmeli Giriş/Kayıt geçişi, Profil ekranının altında yer alan Notlarım bölümü (XSS'e karşı textContent ile güvenli listeleme, ekleme ve silme), localStorage ile kalıcı token oturumu ve Açık/Karanlık Mod (🌙/☀️) desteği sunar.
## Kullanılan Teknolojiler

-**Backend: Node.js (v22+), Express.js, node:sqlite (DatabaseSync), bcryptjs, jsonwebtoken, dotenv, CORS

-**Frontend: HTML5, CSS3 (CSS Variables), Vanilla JavaScript (fetch, async/await, localStorage)

-**Araçlar: Postman, Git, GitHub, VS Code

## Kurulum ve Çalıştırma

Projeyi bilgisayarınızda çalıştırmak için Node.js v22+ gerekir:

git clone [https://github.com/cihanyaman/fullstack-auth.git](https://github.com/cihanyaman/fullstack-auth.git)
cd fullstack-auth
```
