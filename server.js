require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRouter = require("./routes/auth");
const notlarRouter = require("./routes/notlar");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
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
