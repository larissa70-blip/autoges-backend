// ============================================================
//  AutoÉcole La Réussite — Serveur Express
//  Lancer avec : node server.js  ou  npm run dev
// ============================================================
const express = require('express');
const cors    = require('cors');
require('dotenv').config();

const app = express();

// ---- Middlewares globaux ----
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json()); // parser le body JSON

// ---- Import des routes ----
const authRouter    = require('./routes/auth');
const elevesRouter  = require('./routes/eleves');
const { paiementsRouter, examensRouter, planningRouter, moniteurRouter } = require('./routes/autres');

// ---- Montage des routes ----
app.use('/api/auth',      authRouter);
app.use('/api/eleves',    elevesRouter);
app.use('/api/paiements', paiementsRouter);
app.use('/api/examens',   examensRouter);
app.use('/api/planning',  planningRouter);
app.use('/api/moniteurs', moniteurRouter);

// ---- Route de test ----
app.get('/api', (req, res) => {
  res.json({
    message: 'API AutoÉcole La Réussite — Douala 🇨🇲',
    version: '1.0.0',
    routes: [
      'POST /api/auth/login',
      'POST /api/auth/register',
      'GET  /api/eleves',
      'POST /api/eleves',
      'GET  /api/paiements',
      'POST /api/paiements',
      'GET  /api/examens',
      'POST /api/examens',
      'GET  /api/planning',
      'POST /api/planning',
      'GET  /api/moniteurs',
    ],
  });
});

// ---- Gestion des routes introuvables ----
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.path} introuvable` });
});

// ---- Démarrage du serveur ----
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
  console.log(`📚 Documentation : http://localhost:${PORT}/api`);
});
