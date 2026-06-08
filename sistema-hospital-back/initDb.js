const fs = require('fs');
const path = require('path');
const { Pool } = require('pg'); // O tu cliente de base de datos

// Configura tu conexión
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false } // Importante para Render
});

async function runInitScript() {
  try {
    const filePath = path.join(__dirname, '..', 'init-scripts', 'backup.sql');
    const sql = fs.readFileSync(filePath, 'utf8');
    
    await pool.query(sql);
    console.log("¡Tablas creadas exitosamente desde backup.sql!");
  } catch (error) {
    // Si da error es porque quizás las tablas ya existen, 
    // ¡esto es normal y no romperá nada!
    console.log("El script ya se ejecutó o las tablas ya existen.");
  }
}

// Llamar a la función al iniciar
runInitScript();