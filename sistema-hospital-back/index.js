const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
const PORT = 5000;

// Configuración de Middlewares
app.use(cors()); // Permite que React (puerto 5173) haga peticiones sin bloqueos
app.use(express.json());

// CONFIGURACIÓN DE CONEXIÓN A POSTGRESQL (Usando tu usuario seguro)
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'db_hospital_publico',
  password: '12345',
  port: 5432,
});

// Probar la conexión inicial con la BD
pool.connect((err, client, release) => {
  if (err) {
    return console.error('❌ Error al conectarse a PostgreSQL:', err.stack);
  }
  console.log('🔌 Conectado exitosamente a db_hospital_publico en Postgres');
  release();
});

// ===========================================================================
// ENDPOINT: RF-01 - REGISTRAR PACIENTE (Llama al procedimiento almacenado con CALL)
// ===========================================================================
app.post('/api/pacientes', async (req, res) => {
  const { nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado, username, password_plain } = req.body;
  
  try {
    // Usamos CALL para ejecutar el procedimiento almacenado
    await pool.query(
      `CALL registrar_paciente_completo($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado, username, password_plain]
    );

    res.status(201).json({
      STATUS: 'SUCCESS',
      MESSAGE: 'Paciente e historial clínico creados exitosamente en Postgres.'
    });
  } catch (error) {
    // Captura el RAISE EXCEPTION de tu procedimiento si el CI ya existe
    res.status(400).json({
      STATUS: 'ERROR',
      MESSAGE: error.message
    });
  }
});

// ===========================================================================
// ENDPOINT: RF-03 - PROGRAMAR CITA MÉDICA (Llama a la función alfanumérica con SELECT)
// ===========================================================================
app.post('/api/citas', async (req, res) => {
  const { id_paciente, id_medico, fecha_cita } = req.body;
  
  try {
    const resultado = await pool.query(
      `SELECT programar_cita_medica($1, $2, $3)`,
      [id_paciente, id_medico, fecha_cita]
    );
    
    // Obtenemos el código de ficha autogenerado (ej. PED-001)
    const codigoFicha = resultado.rows[0].programar_cita_medica;

    res.status(200).json({
      STATUS: 'SUCCESS',
      codigo_ficha: codigoFicha
    });
  } catch (error) {
    res.status(400).json({
      STATUS: 'ERROR',
      MESSAGE: error.message
    });
  }
});

// ===========================================================================
// ENDPOINT: RF-09 / RF-10 - OBTENER LA AGENDA DIARIA (Consume tu Vista SQL)
// ===========================================================================
app.get('/api/agenda', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM vista_agenda_diaria ORDER BY fecha DESC, hora_reserva ASC');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({
      STATUS: 'ERROR',
      MESSAGE: error.message
    });
  }
});

// ===========================================================================
// ENDPOINT: RF-06 - ALERTAS DE FARMACIA (Consume tu Vista de Semáforo)
// ===========================================================================
app.get('/api/farmacia/alertas', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM vista_alertas_medicamentos');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({
      STATUS: 'ERROR',
      MESSAGE: error.message
    });
  }
});

// ENDPOINT AUXILIAR: Obtener lista base de pacientes para los Selects
app.get('/api/pacientes/lista', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT id_paciente, nombre, apellido, ci FROM pacientes ORDER BY apellido ASC');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ENDPOINT AUXILIAR: Obtener lista base de médicos para los Selects
app.get('/api/medicos/lista', async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT m.id_medico, m.nombre, m.apellido, esp.nombre_especialidad 
      FROM medicos m
      JOIN especialidades esp ON m.id_especialidad = esp.id_especialidad
      ORDER BY m.apellido ASC
    `);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT: RF-06 - EJECUTAR DESPACHO (Llama al procedimiento transaccional)
// ===========================================================================
app.post('/api/farmacia/despachar', async (req, res) => {
  const { id_consulta, id_farmaceutico, id_medicamento, cantidad } = req.body;

  try {
    // Invocamos el procedimiento almacenado que descuenta stock y valida
    await pool.query(
      `CALL despachar_receta_completa($1, $2, $3, $4)`,
      [id_consulta, id_farmaceutico, id_medicamento, cantidad]
    );

    res.status(200).json({
      STATUS: 'SUCCESS',
      MESSAGE: 'Despacho completado con éxito. Inventario actualizado en Postgres.'
    });
  } catch (error) {
    // Captura el RAISE EXCEPTION si no hay suficiente stock en la tabla medicamentos
    res.status(400).json({
      STATUS: 'ERROR',
      MESSAGE: error.message
    });
  }
});

// ENDPOINT AUXILIAR: Obtener historial de recetas despachadas (Para la tabla inferior)
app.get('/api/farmacia/historial', async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT rd.id_despacho, rd.id_consulta, m.nombre_comercial AS medicamento, 
             dr.cantidad_entregada AS cantidad, f.nombre || ' ' || f.apellido AS farmaceutico,
             TO_CHAR(rd.fecha_despacho, 'YYYY-MM-DD HH24:MI') AS fecha
      FROM recetas_despachadas rd
      JOIN detalle_receta dr ON rd.id_despacho = dr.id_despacho
      JOIN medicamentos m ON dr.id_medicamento = m.id_medicamento
      JOIN farmaceuticos f ON rd.id_farmaceutico = f.id_farmaceutico
      ORDER BY rd.fecha_despacho DESC
    `);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});
// ENDPOINT AUXILIAR: Obtener consultas médicas que esperan medicamentos
app.get('/api/farmacia/pendientes', async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT c.id_consulta, p.nombre || ' ' || p.apellido AS paciente, 
             c.diagnostico, c.tratamiento
      FROM consultas c
      JOIN historiales_clinicos hc ON c.id_historial = hc.id_historial
      JOIN pacientes p ON hc.id_paciente = p.id_paciente
      ORDER BY c.fecha DESC, c.id_consulta DESC
      LIMIT 5
    `);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT: RF-05 - REGISTRAR CONSULTA (Llama al procedimiento del Médico)
// ===========================================================================
app.post('/api/consultas/registrar', async (req, res) => {
  const { id_cita, diagnostico, tratamiento } = req.body;

  try {
    // Invocamos tu procedimiento almacenado para registrar la evolución médica
    await pool.query(
      `CALL registrar_consulta_medica($1, $2, $3)`,
      [id_cita, diagnostico, tratamiento]
    );

    res.status(200).json({
      STATUS: 'SUCCESS',
      MESSAGE: 'Consulta guardada con éxito. Historial clínico actualizado.'
    });
  } catch (error) {
    res.status(400).json({
      STATUS: 'ERROR',
      MESSAGE: error.message
    });
  }
});

// ===========================================================================
// ENDPOINT RECONSTRUIDO: RF-07 - REGISTRAR INGRESO A URGENCIAS (Triage / Casos NN)
// ===========================================================================
app.post('/api/emergencias/registrar', async (req, res) => {
  const { paciente, ci, triage, motivo } = req.body;
  
  try {
    let id_paciente_real = null;

    // LÓGICA DE CONTROL PARA PROTOCOLO NN:
    // Si no es un paciente "NN", buscamos su ID en la base de datos usando el CI que mandó React
    if (ci !== 'NO DISPONE' && ci) {
      const buscarPaciente = await pool.query(
        'SELECT id_paciente FROM pacientes WHERE ci = $1 LIMIT 1', 
        [ci]
      );
      if (buscarPaciente.rows.length > 0) {
        id_paciente_real = buscarPaciente.rows[0].id_paciente;
      }
    }

    // Usamos el id_personal = 2 (que corresponde a Pedro Mamani en tus INSERTS base de emergencias)
    const id_personal_emergencia = 2; 

    // SENTENCIA SQL ACORDE A TU TABLA FÍSICA:
    // Mapeamos 'triage' a 'nivel_urgencia' y 'motivo' a 'estado_paciente'
    const queryText = `
      INSERT INTO emergencias (id_paciente, id_personal, nivel_urgencia, fecha_ingreso, estado_paciente) 
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4)
    `;
    
    await pool.query(queryText, [id_paciente_real, id_personal_emergencia, triage, motivo]);

    res.status(201).json({
      STATUS: 'SUCCESS',
      MESSAGE: 'Ingreso crítico registrado con éxito en la tabla emergencias de Postgres.'
    });
  } catch (error) {
    console.error("❌ Error detectado en la inserción de Urgencias:", error.message);
    res.status(400).json({ 
      STATUS: 'ERROR', 
      MESSAGE: `Postgres rechazó la inserción: ${error.message}` 
    });
  }
});

// ENDPOINT AUXILIAR CORREGIDO: Listar casos de urgencias activos haciendo JOIN con pacientes
app.get('/api/emergencias/lista', async (req, res) => {
  try {
    const queryText = `
      SELECT e.id_emergencia, 
             COALESCE(p.nombre || ' ' || p.apellido, '⚠️ PACIENTE NN (IDENTIFICACIÓN EN PROCESO)') AS paciente,
             COALESCE(p.ci, 'NO DISPONE') AS ci,
             e.nivel_urgencia AS triage,
             e.estado_paciente AS motivo_ingreso,
             e.fecha_ingreso
      FROM emergencias e
      LEFT JOIN pacientes p ON e.id_paciente = p.id_paciente
      ORDER BY CASE e.nivel_urgencia WHEN 'ROJO' THEN 1 WHEN 'AMARILLO' THEN 2 WHEN 'VERDE' THEN 3 END ASC, 
               e.fecha_ingreso DESC
    `;
    const resultado = await pool.query(queryText);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT: RF-08 - LOGIN DE SEGURIDAD RELACIONAL (Verificación de Roles)
// ===========================================================================
app.post('/api/auth/login', async (req, res) => {
  const { username, password_plain } = req.body;
  try {
    // Validamos credenciales cruzando con la tabla de roles de tu BD
    const queryText = `
      SELECT u.id_usuario, u.username, r.nombre_rol AS rol
      FROM usuarios u
      JOIN roles r ON u.id_rol = r.id_rol
      WHERE u.username = $1 AND u.password_hash = $2 AND u.estado = 'ACTIVO'
      LIMIT 1
    `;
    const resultado = await pool.query(queryText, [username, password_plain]);

    if (resultado.rows.length > 0) {
      res.status(200).json({
        STATUS: 'SUCCESS',
        USUARIO: resultado.rows[0].username,
        ROL: resultado.rows[0].rol
      });
    } else {
      res.status(401).json({
        STATUS: 'INVALID',
        MESSAGE: 'Credenciales incorrectas o usuario inactivo en db_hospital_publico.'
      });
    }
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// Levantar Servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor backend en Node.js corriendo en http://localhost:${PORT}`);
});