const jwt = require("jsonwebtoken");

function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: "Sesi tidak valid. Silakan masuk kembali." });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ message: "Sesi berakhir. Silakan masuk kembali." });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.peran)) {
      return res.status(403).json({ message: "Akses ditolak untuk peran ini." });
    }
    next();
  };
}

module.exports = { authRequired, requireRole };
