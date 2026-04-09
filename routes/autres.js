// ============================================================
//  Routes paiements, examens, planning, moniteurs
// ============================================================
const express  = require('express');
const db       = require('../db');
const { verifierToken, verifierAdmin } = require('../middlewares/auth');

// ======================================================
//  PAIEMENTS
// ======================================================
const paiementsRouter = express.Router();
paiementsRouter.use(verifierToken);

// GET /api/paiements — liste tous les paiements (admin)
paiementsRouter.get('/', verifierAdmin, async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT p.*, CONCAT(e.prenom, ' ', e.nom) AS eleve_nom
      FROM paiements p
      JOIN eleves e ON p.eleve_id = e.id
      ORDER BY p.date_paiement DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// GET /api/paiements/eleve/:id — paiements d'un élève
paiementsRouter.get('/eleve/:id', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM paiements WHERE eleve_id = ? ORDER BY date_paiement DESC',
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// POST /api/paiements — enregistrer un paiement
paiementsRouter.post('/', verifierAdmin, async (req, res) => {
  const { eleve_id, montant, tranche, mode, notes } = req.body;

  if (!eleve_id || !montant || !tranche || !mode) {
    return res.status(400).json({ message: 'Tous les champs sont requis' });
  }

  try {
    const [result] = await db.execute(
      'INSERT INTO paiements (eleve_id, montant, tranche, mode, statut, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [eleve_id, montant, tranche, mode, 'Paye', notes || null]
    );
    res.status(201).json({ message: 'Paiement enregistré', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// DELETE /api/paiements/:id
paiementsRouter.delete('/:id', verifierAdmin, async (req, res) => {
  try {
    await db.execute('DELETE FROM paiements WHERE id = ?', [req.params.id]);
    res.json({ message: 'Paiement supprimé' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ======================================================
//  EXAMENS
// ======================================================
const examensRouter = express.Router();
examensRouter.use(verifierToken);

// GET /api/examens
examensRouter.get('/', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT ex.*,
             CONCAT(e.prenom,  ' ', e.nom)  AS eleve_nom,
             CONCAT(m.prenom,  ' ', m.nom)  AS moniteur_nom
      FROM examens ex
      JOIN eleves   e ON ex.eleve_id    = e.id
      LEFT JOIN moniteurs m ON ex.moniteur_id = m.id
      ORDER BY ex.date_examen ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// POST /api/examens — programmer un examen
examensRouter.post('/', verifierAdmin, async (req, res) => {
  const { eleve_id, moniteur_id, type, date_examen } = req.body;

  if (!eleve_id || !type || !date_examen) {
    return res.status(400).json({ message: 'Élève, type et date sont requis' });
  }

  try {
    const [result] = await db.execute(
      'INSERT INTO examens (eleve_id, moniteur_id, type, date_examen) VALUES (?, ?, ?, ?)',
      [eleve_id, moniteur_id || null, type, date_examen]
    );
    res.status(201).json({ message: 'Examen programmé', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// PUT /api/examens/:id — mettre à jour le résultat
examensRouter.put('/:id', verifierAdmin, async (req, res) => {
  const { resultat, score, notes } = req.body;
  try {
    await db.execute(
      'UPDATE examens SET resultat = ?, score = ?, notes = ? WHERE id = ?',
      [resultat, score || null, notes || null, req.params.id]
    );
    res.json({ message: 'Examen mis à jour' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ======================================================
//  PLANNING
// ======================================================
const planningRouter = express.Router();
planningRouter.use(verifierToken);

// GET /api/planning?semaine=2025-03-31
planningRouter.get('/', async (req, res) => {
  try {
    let query = `
      SELECT p.*,
             CONCAT(e.prenom, ' ', e.nom) AS eleve_nom,
             CONCAT(m.prenom, ' ', m.nom) AS moniteur_nom
      FROM planning p
      JOIN eleves   e ON p.eleve_id    = e.id
      JOIN moniteurs m ON p.moniteur_id = m.id
    `;
    const params = [];

    if (req.query.semaine) {
      query += ' WHERE p.date_cours >= ? AND p.date_cours < DATE_ADD(?, INTERVAL 7 DAY)';
      params.push(req.query.semaine, req.query.semaine);
    }

    query += ' ORDER BY p.date_cours, p.heure_debut';
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// POST /api/planning — réserver un créneau
planningRouter.post('/', verifierAdmin, async (req, res) => {
  const { eleve_id, moniteur_id, date_cours, heure_debut, heure_fin, type_cours } = req.body;

  if (!eleve_id || !moniteur_id || !date_cours || !heure_debut || !heure_fin) {
    return res.status(400).json({ message: 'Tous les champs sont requis' });
  }

  try {
    // Vérifier qu'il n'y a pas déjà un cours pour ce moniteur à cette heure
    const [conflit] = await db.execute(
      `SELECT id FROM planning
       WHERE moniteur_id = ? AND date_cours = ?
       AND heure_debut < ? AND heure_fin > ?`,
      [moniteur_id, date_cours, heure_fin, heure_debut]
    );

    if (conflit.length > 0) {
      return res.status(409).json({ message: 'Ce créneau est déjà réservé pour ce moniteur' });
    }

    const [result] = await db.execute(
      'INSERT INTO planning (eleve_id, moniteur_id, date_cours, heure_debut, heure_fin, type_cours) VALUES (?, ?, ?, ?, ?, ?)',
      [eleve_id, moniteur_id, date_cours, heure_debut, heure_fin, type_cours || 'Conduite']
    );
    res.status(201).json({ message: 'Créneau réservé', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// DELETE /api/planning/:id
planningRouter.delete('/:id', verifierAdmin, async (req, res) => {
  try {
    await db.execute('DELETE FROM planning WHERE id = ?', [req.params.id]);
    res.json({ message: 'Créneau supprimé' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ======================================================
//  MONITEURS
// ======================================================
const moniteurRouter = express.Router();
moniteurRouter.use(verifierToken);

// GET /api/moniteurs
moniteurRouter.get('/', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT m.*,
        (SELECT COUNT(*) FROM eleves e WHERE e.moniteur_id = m.id AND e.statut = 'Actif') AS eleves_actifs,
        (SELECT COUNT(*) FROM planning p WHERE p.moniteur_id = m.id
          AND p.date_cours >= CURDATE() - INTERVAL 7 DAY
          AND p.date_cours < CURDATE() + INTERVAL 1 DAY) AS cours_cette_semaine
      FROM moniteurs m
      ORDER BY m.nom
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// POST /api/moniteurs
moniteurRouter.post('/', verifierAdmin, async (req, res) => {
  const { nom, prenom, telephone, permis } = req.body;
  if (!nom || !prenom) {
    return res.status(400).json({ message: 'Nom et prénom requis' });
  }
  try {
    const [result] = await db.execute(
      'INSERT INTO moniteurs (nom, prenom, telephone, permis) VALUES (?, ?, ?, ?)',
      [nom, prenom, telephone || null, permis || 'B']
    );
    res.status(201).json({ message: 'Moniteur ajouté', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = { paiementsRouter, examensRouter, planningRouter, moniteurRouter };
