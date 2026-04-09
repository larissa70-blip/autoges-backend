// ============================================================
//  Routes élèves
//  GET    /api/eleves          → liste tous les élèves
//  GET    /api/eleves/:id      → un élève
//  POST   /api/eleves          → ajouter un élève
//  PUT    /api/eleves/:id      → modifier un élève
//  DELETE /api/eleves/:id      → supprimer un élève
// ============================================================
const express = require('express');
const db = require('../db');
const { verifierToken, verifierAdmin } = require('../middlewares/auth');

const router = express.Router();

// Toutes les routes nécessitent d'être connecté
router.use(verifierToken);

// ----------------------------------------------------------
//  GET /api/eleves
// ----------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    // Si l'utilisateur est un élève, il ne voit que son propre dossier
    if (req.utilisateur.role === 'eleve') {
      const [rows] = await db.execute(
        'SELECT * FROM vue_eleves WHERE utilisateur_id = ?',
        [req.utilisateur.id]
      );
      return res.json(rows);
    }

    // L'admin voit tous les élèves
    // On peut filtrer par statut : GET /api/eleves?statut=Actif
    let query = 'SELECT * FROM vue_eleves';
    const params = [];

    if (req.query.statut) {
      query += ' WHERE statut = ?';
      params.push(req.query.statut);
    }

    query += ' ORDER BY nom, prenom';
    const [rows] = await db.execute(query, params);
    res.json(rows);

  } catch (err) {
    console.error('Erreur GET élèves:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ----------------------------------------------------------
//  GET /api/eleves/stats
//  Statistiques pour le tableau de bord
// ----------------------------------------------------------
router.get('/stats', verifierAdmin, async (req, res) => {
  try {
    const [stats] = await db.execute('SELECT * FROM vue_stats');
    const [parFormation] = await db.execute(
      'SELECT formation, COUNT(*) AS nb FROM eleves GROUP BY formation'
    );
    res.json({ ...stats[0], parFormation });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ----------------------------------------------------------
//  GET /api/eleves/:id
// ----------------------------------------------------------
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM vue_eleves WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Élève introuvable' });
    }

    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ----------------------------------------------------------
//  POST /api/eleves — Admin seulement
// ----------------------------------------------------------
router.post('/', verifierAdmin, async (req, res) => {
  const { nom, prenom, telephone, ville, formation, moniteur_id } = req.body;

  if (!nom || !prenom || !formation) {
    return res.status(400).json({ message: 'Nom, prénom et formation sont requis' });
  }

  try {
    const heuresMax = formation === 'Permis A' ? 10 : formation === 'Code' ? 0 : 20;

    const [result] = await db.execute(
      `INSERT INTO eleves (nom, prenom, telephone, ville, formation, moniteur_id, heures_max)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nom, prenom, telephone || null, ville || null, formation, moniteur_id || null, heuresMax]
    );

    res.status(201).json({ message: 'Élève ajouté', id: result.insertId });
  } catch (err) {
    console.error('Erreur POST élève:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ----------------------------------------------------------
//  PUT /api/eleves/:id — Admin seulement
// ----------------------------------------------------------
router.put('/:id', verifierAdmin, async (req, res) => {
  const { nom, prenom, telephone, ville, formation, moniteur_id, statut, heures_faites } = req.body;

  try {
    await db.execute(
      `UPDATE eleves
       SET nom = COALESCE(?, nom),
           prenom = COALESCE(?, prenom),
           telephone = COALESCE(?, telephone),
           ville = COALESCE(?, ville),
           formation = COALESCE(?, formation),
           moniteur_id = COALESCE(?, moniteur_id),
           statut = COALESCE(?, statut),
           heures_faites = COALESCE(?, heures_faites)
       WHERE id = ?`,
      [nom, prenom, telephone, ville, formation, moniteur_id, statut, heures_faites, req.params.id]
    );

    res.json({ message: 'Élève mis à jour' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ----------------------------------------------------------
//  DELETE /api/eleves/:id — Admin seulement
// ----------------------------------------------------------
router.delete('/:id', verifierAdmin, async (req, res) => {
  try {
    await db.execute('DELETE FROM eleves WHERE id = ?', [req.params.id]);
    res.json({ message: 'Élève supprimé' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;
