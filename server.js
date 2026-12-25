require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRouter = require("./routes/auth");
const notlarRouter = require("./routes/notlar");

const app = express();

// Reverse proxy (Render, Railway, Nginx vb.) arkasında gerçek kullanıcı IP'sini almak için
app.set("trust proxy", 1);

const PORT = process.env.PORT || 3000;

app.use(helmet());
const izinliKaynaklar = [
  process.env.FRONTEND_URL,
  "http://127.0.0.1:5500",
  "http://localhost:5500",
].filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      // Postman veya sunucu-sunucu isteklerinde origin undefined gelir; onlara izin ver
      if (!origin || izinliKaynaklar.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("CORS politikası tarafından engellendi."));
      }
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.static(__dirname));

// Rotalar
app.use("/api/auth", authRouter);
app.use("/api/notlar", notlarRouter);

// 404 - Bilinmeyen API endpoint'i
app.use("/api", (req, res) => {
  res.status(404).json({ hata: "Endpoint bulunamadı!" });
});

// Merkezi Hata Yakalama
app.use((err, req, res, next) => {
  console.error("Sunucu Hatası:", err.message);
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ hata: "Geçersiz JSON formatı!" });
  }
  res.status(500).json({ hata: "Sunucuda beklenmedik bir hata oluştu." });
});

app.listen(PORT, () => {
  console.log(`Sunucu çalışıyor: http://localhost:${PORT}`);
});
