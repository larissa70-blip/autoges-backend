// ============================================================
//  Connexion à la base de données MySQL
// ============================================================
const mysql = require('mysql2/promise');
require('dotenv').config();

// Création du pool de connexions
// Un pool permet de réutiliser les connexions au lieu d'en créer
// une nouvelle à chaque requête (plus performant)
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     process.env.DB_PORT     || 3306,
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'autoecole_db',
  waitForConnections: true,
  connectionLimit:    10,   // max 10 connexions simultanées
  queueLimit:         0,
});

// Tester la connexion au démarrage
pool.getConnection()
  .then((conn) => {
    console.log('✅ Connecté à MySQL — base de données:', process.env.DB_NAME);
    conn.release();
  })
  .catch((err) => {
    console.error('❌ Erreur de connexion MySQL:', err.message);
  });

module.exports = pool;
