// ============================================================
//  Routes d'authentification — Admin uniquement
//  POST /api/auth/login    → connexion (admin seulement)
//  POST /api/auth/register → création de compte admin
// ============================================================
const express = require('express');
const bcrypt  = require('bcrypt');
const jwt     = require('jsonwebtoken');
const db      = require('../db');
const { verifierToken, verifierAdmin } = require('../middlewares/auth');

const router = express.Router();

// ----------------------------------------------------------
//  POST /api/auth/login
//  Body : { email, mot_de_passe }
//  Seuls les admins peuvent se connecter
// ----------------------------------------------------------
router.post('/login', async (req, res) => {
  const { email, mot_de_passe } = req.body;

  if (!email || !mot_de_passe) {
    return res.status(400).json({ message: 'Email et mot de passe requis' });
  }

  try {
    const [rows] = await db.execute(
      'SELECT * FROM utilisateurs WHERE email = ? AND actif = 1 AND role = "admin"',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Accès refusé. Compte administrateur introuvable.' });
    }

    const utilisateur = rows[0];

    const motDePasseValide = await bcrypt.compare(mot_de_passe, utilisateur.mot_de_passe);
    if (!motDePasseValide) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }

    const token = jwt.sign(
      {
        id:     utilisateur.id,
        email:  utilisateur.email,
        role:   utilisateur.role,
        nom:    utilisateur.nom,
        prenom: utilisateur.prenom,
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Connexion réussie',
      token,
      utilisateur: {
        id:     utilisateur.id,
        nom:    utilisateur.nom,
        prenom: utilisateur.prenom,
        email:  utilisateur.email,
        role:   utilisateur.role,
      },
    });

  } catch (err) {
    console.error('Erreur login:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ----------------------------------------------------------
//  POST /api/auth/register
//  Créer un compte admin (réservé aux admins connectés)
// ----------------------------------------------------------
router.post('/register', verifierToken, verifierAdmin, async (req, res) => {
  const { nom, prenom, email, mot_de_passe } = req.body;

  if (!nom || !prenom || !email || !mot_de_passe) {
    return res.status(400).json({ message: 'Tous les champs sont requis' });
  }

  try {
    const [existant] = await db.execute(
      'SELECT id FROM utilisateurs WHERE email = ?', [email]
    );

    if (existant.length > 0) {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }

    const hash = await bcrypt.hash(mot_de_passe, 10);

    const [result] = await db.execute(
      'INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe, role) VALUES (?, ?, ?, ?, "admin")',
      [nom, prenom, email, hash]
    );

    res.status(201).json({
      message: 'Compte administrateur créé avec succès',
      id: result.insertId,
    });

  } catch (err) {
    console.error('Erreur register:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ----------------------------------------------------------
//  GET /api/auth/profil
// ----------------------------------------------------------
router.get('/profil', verifierToken, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT id, nom, prenom, email, role, cree_le FROM utilisateurs WHERE id = ?',
      [req.utilisateur.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
    }

    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;
