# Full-Stack Auth & Personal Notes App (`fullstack-auth`)

Node.js, Express.js, yerleşik SQLite (`node:sqlite`) ve Vanilla JavaScript ile geliştirilmiş; modern güvenlik katmanlarına, çift token (Access/Refresh) kimlik doğrulama mimarisine, Zod veri doğrulamasına ve ilişkisel veritabanı tasarımına sahip tam kapsamlı bir **Kimlik Doğrulama & Kişisel Not Yönetimi** uygulaması.

---

## Öne Çıkan Özellikler

### Kimlik Doğrulama & Güvenlik

- **Çift Token (Dual Token) Mimarisi:** Kısa ömürlü `accessToken` (15 dk) ve veritabanında saklanan uzun ömürlü `refreshToken` (7 gün) ile güvenli oturum yönetimi.
- **Sunucu Taraflı Oturum İptali:** `POST /api/auth/logout` ile `refresh_tokens` tablosundan token silme.
- **Güvenlik Başlıkları (`helmet`):** HTTP yanıtlarında XSS, Clickjacking ve bilgi sızdırmaya karşı otomatik güvenlik başlıkları.
- **Brute-Force Koruması (`express-rate-limit`):** `/api/auth/login` rotasında IP başına 15 dakikada maksimum 5 deneme sınırı.
- **Merkezi Veri Doğrulama (`zod`):** Tüm istek gövdeleri (`req.body`) özel `validate` middleware'i ve şemalarla rota çalışmadan önce doğrulanır ve temizlenir (`.trim()`, `.toLowerCase()`).
- **Şifreleme & Hesap Yönetimi:** `bcryptjs` ile şifre hashleme, korumalı şifre güncelleme (`PUT /api/auth/sifre`) ve `ON DELETE CASCADE` destekli hesap silme (`DELETE /api/auth/me`).

### Not Yönetimi & İlişkisel Veritabanı

- **İlişkisel SQLite Şeması (`PRAGMA foreign_keys = ON`):** `users`, `notlar`, `etiketler`, `not_etiketleri` (Many-to-Many) ve `refresh_tokens` tabloları.
- **Many-to-Many Etiket Sistemi:** Kullanıcıya özel etiket oluşturma, nota birden fazla etiket bağlama ve `?etiket=` parametresiyle filtreleme.
- **Kategori Filtreleme & Sabitleme (Pin):** `Genel`, `İş`, `Okul`, `Kişisel` kategorileri ve notları en üste sabitleme (`PATCH /api/notlar/:id/pin`).
- **Çöp Kutusu (Soft Delete):** Silinen notlar `deleted_at` alanı ile çöp kutusuna taşınır; geri yüklenebilir (`PATCH /geri-yukle`) veya kalıcı olarak silinebilir (`DELETE /kalici`).

### Arayüz (Frontend)

- **3 Sütunlu Dashboard Düzeni:** Solda profil bilgileri, ortada not ekleme/düzenleme formu, sağda filtrelenebilir not listesi.
- **Karanlık Mod (Dark Mode):** `localStorage` destekli kalıcı tema seçimi.
- **Tıklanabilir Etiket Rozetleri & Dinamik Filtre Çubuğu:** Not kartlarındaki etiketlere tıklayarak anında filtreleme.

---

## Kullanılan Teknolojiler

- **Backend:** Node.js (v22+), Express.js, `node:sqlite` (`DatabaseSync`)
- **Güvenlik & Doğrulama:** `jsonwebtoken`, `bcryptjs`, `helmet`, `express-rate-limit`, `zod`, `dotenv`, `cors`
- **Frontend:** HTML5, CSS3 (CSS Variables & Grid), Vanilla JavaScript (Fetch API)

---

## Proje Yapısı

```text
fullstack-auth/
├── middleware/
│   ├── auth.js          # JWT accessToken doğrulama middleware'i
│   └── validate.js      # Zod doğrulama middleware'i
├── routes/
│   ├── auth.js          # Kayıt, giriş, refresh, logout, profil, şifre ve hesap silme
│   └── notlar.js        # Not CRUD, pin, çöp kutusu ve etiket rotaları
├── validation/
│   └── schemas.js       # Zod veri doğrulama şemaları
├── db.js                # SQLite bağlantısı ve tablo tanımları
├── server.js            # Express sunucu ve middleware yapılandırması
├── index.html           # Giriş ekranı ve 3 sütunlu dashboard arayüzü
├── style.css            # Açık/Koyu tema ve responsive stiller
├── app.js               # Frontend API entegrasyonu ve DOM yönetimi
├── .env.example         # Örnek ortam değişkenleri
├── .gitignore
└── package.json

## Kurulum ve Çalıştırma

Projeyi bilgisayarınızda çalıştırmak için Node.js v22+ gerekir:

git clone [https://github.com/cihanyaman/fullstack-auth.git](https://github.com/cihanyaman/fullstack-auth.git)
cd fullstack-auth
```
