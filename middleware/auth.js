const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
  // Header'dan "Bearer <token>" bilgisini al
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ hata: "Yetkisiz erişim: Token bulunamadı!" });
  }

  const token = authHeader.split(" ")[1];

  try {
    // Token geçerli mi ve süresi dolmamış mı kontrol et
    const cozulmus = jwt.verify(token, process.env.JWT_SECRET);
    req.user = cozulmus; // { id, email, ad } bilgisini sonraki rotaya aktar
    next(); // Her şey yolunda, içeri geç!
  } catch (err) {
    return res.status(401).json({ hata: "Geçersiz veya süresi dolmuş token!" });
  }
}

module.exports = authMiddleware;
