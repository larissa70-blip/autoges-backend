// ============================================================
//  Middleware d'authentification JWT
//  Vérifie le token dans le header Authorization
// ============================================================
const jwt = require('jsonwebtoken');

function verifierToken(req, res, next) {
  // Le token doit être dans le header : Authorization: Bearer <token>
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Accès refusé — token manquant' });
  }

  try {
    // Vérifier et décoder le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.utilisateur = decoded; // { id, email, role }
    next();
  } catch (err) {
    return res.status(403).json({ message: 'Token invalide ou expiré' });
  }
}

// Middleware pour vérifier que l'utilisateur est admin
function verifierAdmin(req, res, next) {
  if (req.utilisateur.role !== 'admin') {
    return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
  }
  next();
}

module.exports = { verifierToken, verifierAdmin };
