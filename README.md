# Not Defteri — Full-Stack Auth & Notes Uygulaması (`fullstack-auth`)

Node.js (v22 yerleşik SQLite), Express.js ve Vanilla JavaScript ile geliştirilmiş; **Çift Token (Access/Refresh) kimlik doğrulama**, **Many-to-Many etiketleme**, **Çöp Kutusu (Soft Delete)** ve **Şifremi Unuttum** akışlarına sahip modüler bir full-stack web uygulaması.

---

## 🚀 Öne Çıkan Özellikler

### 🔐 Kimlik Doğrulama & Güvenlik

- **Çift Token Mimarisi (Dual-Token):** Kısa ömürlü `accessToken` (15 dk) ve veritabanında takip edilen `refreshToken` (7 gün).
- **Otomatik Token Yenileme:** Arayüzde `yetkiliFetch` yardımcısı ile `401` alındığında sessizce yeni `accessToken` üretilir.
- **Sunucu Taraflı Oturum İptali:** Çıkış yapıldığında `refresh_tokens` tablosundaki kayıt silinir.
- **Şifremi Unuttum & Sıfırlama:** Node.js yerleşik `crypto` modülüyle üretilen, tek kullanımlık ve **15 dakika** geçerli sıfırlama tokenları (`password_resets`). Şifre sıfırlandığında tüm aktif oturumlar otomatik sonlandırılır.
- **Brute-Force Koruması:** `express-rate-limit` ile `/api/auth/login` rotasında 15 dakikada maksimum 5 deneme sınırı.
- **HTTP Güvenlik Başlıkları:** `helmet` entegrasyonu.
- **Merkezi Veri Doğrulama:** `zod` şemaları (`validation/schemas.js`) ve özel `validate` middleware'i.
- **Güvenli Parola Saklama:** `bcryptjs` ile tuzlanmış (salted) parola hashleme (`password_hash`).

### 📝 Not Yönetimi & İlişkisel Veritabanı

- **İlişkisel Şema (`node:sqlite`):** `PRAGMA foreign_keys = ON;` ve `ON DELETE CASCADE` ile kullanıcı silindiğinde tüm not, etiket ve token verileri otomatik temizlenir.
- **Tam CRUD & Sabitleme:** Not ekleme, düzenleme, sabitleme (`PATCH /api/notlar/:id/pin`) ve zaman damgaları (`created_at`, `updated_at`).
- **Many-to-Many Etiket Sistemi:** `etiketler` ve `not_etiketleri` ara tablosu ile etiket oluşturma ve `?etiket=` parametresiyle filtreleme.
- **Kategori Filtreleme:** Genel, İş, Okul, Kişisel kategorileri.
- **Çöp Kutusu (Soft Delete):** Silinen notlar `deleted_at` ile işaretlenerek çöp kutusuna taşınır; tek tıkla geri yüklenebilir veya kalıcı olarak silinebilir.

### 🎨 Modern Arayüz (Frontend)

- **Split Layout Giriş/Kayıt Ekranı:** Hareketli arka plan ışıkları, özellik tanıtım kartları ve şifre göster/gizle butonları.
- **3 Sütunlu Dashboard:** Sol sütunda baş harfli profil avatarı ve canlı istatistik sayaçları, orta sütunda not editörü, sağ sütunda filtreler ve not listesi.
- **Dark Mode & Glassmorphism:** `localStorage` destekli koyu/açık tema geçişi.

---

## 🛠️ Teknoloji Yığını

- **Backend:** Node.js (v22.11+), Express.js, `node:sqlite` (`DatabaseSync`), `bcryptjs`, `jsonwebtoken`, `dotenv`, `helmet`, `express-rate-limit`, `zod`, `crypto`
- **Frontend:** HTML5, CSS3 (Glassmorphism & Responsive Grid), Vanilla JavaScript

---

## 🗄️ Veritabanı Tabloları

| Tablo Adı         | Açıklama                                                                 |
| :---------------- | :----------------------------------------------------------------------- |
| `users`           | Kullanıcı bilgileri (`id`, `ad`, `email`, `password_hash`, `created_at`) |
| `notlar`          | Kullanıcılara bağlı notlar (`is_pinned`, `kategori`, `deleted_at`)       |
| `etiketler`       | Kullanıcıya özel benzersiz etiketler (`UNIQUE(user_id, ad)`)             |
| `not_etiketleri`  | Notlar ve etiketler arasında **Many-to-Many** ara tablo                  |
| `refresh_tokens`  | Aktif oturumların 7 günlük refresh token kayıtları                       |
| `password_resets` | Tek kullanımlık, 15 dakika geçerli şifre sıfırlama tokenları             |

---

## 📡 API Uç Noktaları (Endpoints)

### Auth (`/api/auth`)

| Metot    | Yol                | Açıklama                                        | Yetki        |
| :------- | :----------------- | :---------------------------------------------- | :----------- |
| `POST`   | `/register`        | Yeni kullanıcı kaydı                            | Açık         |
| `POST`   | `/login`           | Giriş yap (Rate Limit korumalı)                 | Açık         |
| `POST`   | `/refresh`         | Refresh token ile yeni Access token al          | Açık         |
| `POST`   | `/logout`          | Oturumu kapat ve refresh token'ı sil            | Açık         |
| `GET`    | `/me`              | Aktif kullanıcı profil bilgilerini getir        | Bearer Token |
| `PUT`    | `/sifre`           | Mevcut şifreyi doğrula ve güncelle              | Bearer Token |
| `DELETE` | `/me`              | Hesabı ve tüm ilişkili verileri sil             | Bearer Token |
| `POST`   | `/sifremi-unuttum` | Sıfırlama token'ı üret (Lokal: terminale yazar) | Açık         |
| `POST`   | `/sifre-sifirla`   | Token ile yeni şifre belirle                    | Açık         |

### Notlar (`/api/notlar`)

| Metot    | Yol               | Açıklama                                            | Yetki        |
| :------- | :---------------- | :-------------------------------------------------- | :----------- |
| `GET`    | `/`               | Notları listele (`?kategori=`, `?etiket=` destekli) | Bearer Token |
| `GET`    | `/etiketler`      | Kullanıcının tüm etiketlerini listele               | Bearer Token |
| `GET`    | `/cop`            | Çöp kutusundaki notları listele                     | Bearer Token |
| `POST`   | `/`               | Yeni not ve etiket ekle                             | Bearer Token |
| `PUT`    | `/:id`            | Notu ve etiketlerini güncelle                       | Bearer Token |
| `PATCH`  | `/:id/pin`        | Notu sabitle / sabitini kaldır                      | Bearer Token |
| `DELETE` | `/:id`            | Notu çöp kutusuna taşı (Soft Delete)                | Bearer Token |
| `PATCH`  | `/:id/geri-yukle` | Çöp kutusundan geri yükle                           | Bearer Token |
| `DELETE` | `/:id/kalici`     | Notu kalıcı olarak sil                              | Bearer Token |

---

## ⚙️ Kurulum ve Çalıştırma

1. **Depoyu klonla ve dizine gir:**
   ```bash
   git clone [https://github.com/cihanyaman/fullstack-auth.git](https://github.com/cihanyaman/fullstack-auth.git)
   cd fullstack-auth
   ```

```

```
