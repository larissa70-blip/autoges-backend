// ============================================================
//  AutoÉcole La Réussite — Serveur Express
// ============================================================
const express = require('express');
const cors    = require('cors');
require('dotenv').config();

const app = express();

// ---- CORS : accepte Vercel, localhost et mobile ----
const originesAutorisees = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:3001',
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Pas d'origine = Postman / appel direct → autoriser
    if (!origin) return callback(null, true);
    // Toutes les URLs *.vercel.app → autoriser
    if (origin.endsWith('.vercel.app')) return callback(null, true);
    // URLs configurées → autoriser
    if (originesAutorisees.includes(origin)) return callback(null, true);
    // Reste → bloquer
    callback(new Error('CORS non autorisé : ' + origin));
  },
  credentials: true,
}));

app.use(express.json());

// ---- Routes ----
const authRouter    = require('./routes/auth');
const elevesRouter  = require('./routes/eleves');
const { paiementsRouter, examensRouter, planningRouter, moniteurRouter } = require('./routes/autres');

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
    version: '2.0.0',
    status: 'OK',
  });
});

// ---- 404 ----
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.path} introuvable` });
});

// ---- Démarrage ----
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur le port ${PORT}`);
});
