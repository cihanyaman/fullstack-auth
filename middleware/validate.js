function validate(schema) {
  return (req, res, next) => {
    const sonuc = schema.safeParse(req.body || {});

    if (!sonuc.success) {
      // İlk doğrulama hatasının mesajını frontend'in beklediği { hata } formatında dön
      const ilkHata =
        sonuc.error.issues[0]?.message || "Geçersiz veri gönderildi!";
      return res.status(400).json({ hata: ilkHata });
    }

    // .trim(), .toLowerCase() ve default değerleri uygulanmış temiz veriyi aktar
    req.body = sonuc.data;
    next();
  };
}

module.exports = validate;
