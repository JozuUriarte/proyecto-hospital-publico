const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const app = express();
const JWT_SECRET = 'ClaveUltraSecretaHospital2026';


// 1. CONFIGURACIÓN DE CONEXIÓN ÚNICA
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:12345@localhost:5432/db_hospital_publico',
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false,
});

// Comprobación de conexión al arrancar
pool.connect((err, client, release) => {
  if (err) {
    return console.error('❌ Error conectando a PostgreSQL:', err.stack);
  }
  console.log('✅ Conectado a la base de datos');
  release();
});

// 2. FUNCIÓN PARA CREAR TABLAS (La que usaremos al inicio)
const runInitScript = async () => {
  try {
    const filePath = path.join(__dirname, '..', 'init-scripts', 'backup.sql');
    if (fs.existsSync(filePath)) {
      const sql = fs.readFileSync(filePath, 'utf8');
      await pool.query(sql);
      console.log("✅ ¡Tablas inicializadas exitosamente!");
    } else {
      console.log("❌ Error: No se encontró el archivo backup.sql en " + filePath);
    }
  } catch (error) {
    // ESTO ES LO QUE CAMBIAMOS: Mostramos el error real en los logs
    console.error("❌ ERROR CRÍTICO AL CREAR TABLAS:", error.message);
  }
};
// ===========================================================================
// MIDDLEWARES
// ===========================================================================
app.use(cors({
  origin: '*', // En pruebas está bien, pero para tu defensa es mejor poner la URL de tu frontend: 'https://hospital-frontend.onrender.com'
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
}));
app.use(express.json());
app.use(helmet());

//const limiter = rateLimit({
 // windowMs: 15 * 60 * 1000,
  //max: 100,
  //message: { STATUS: 'ERROR', MESSAGE: 'Demasiadas peticiones. Bloqueo temporal de 15 minutos.' }
//});
//app.use('/api/', limiter);

// ===========================================================================
// VERIFICADOR DE TOKEN JWT
// ===========================================================================
const verificarToken = (req, res, next) => {
  const token = req.header('Authorization');
  if (!token) {
    return res.status(401).json({ STATUS: 'ERROR', MESSAGE: 'Acceso denegado. Token no proporcionado.' });
  }
  try {
    const verificado = jwt.verify(token.replace('Bearer ', ''), JWT_SECRET);
    req.usuarioLogueado = verificado;
    next();
  } catch (error) {
    res.status(401).json({ STATUS: 'ERROR', MESSAGE: 'Token inválido o expirado.' });
  }
};

// ===========================================================================
// CONEXIÓN A POSTGRESQL
// ===========================================================================
//const pool = new Pool({
  //user: process.env.DB_USER || 'postgres',
  //host: process.env.DB_HOST || 'localhost',
  //database: process.env.DB_NAME || 'db_hospital_publico',
  //password: process.env.DB_PASSWORD || '12345',
  //port: 5432,
//});

//pool.connect((err, client, release) => {
  //if (err) {
   // return console.error('❌ Error conectando a PostgreSQL:', err.stack);
  //}
  //console.log('✅ Conectado a db_hospital_publico');
 // release();
//});




// ===========================================================================
// ==================== TODOS LOS ENDPOINTS ====================
// ===========================================================================

// ──────────────────────────────────────────────────────────────────────────
// 1. LOGIN (público)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { username, password_plain } = req.body;
  try {
    const queryText = `
      SELECT u.id_usuario, u.username, u.password_hash, r.nombre_rol AS rol
      FROM usuarios u
      JOIN roles r ON u.id_rol = r.id_rol
      WHERE u.username = $1 AND u.estado = 'ACTIVO'
      LIMIT 1
    `;
    const resultado = await pool.query(queryText, [username]);

    if (resultado.rows.length > 0) {
      const usuarioDB = resultado.rows[0];
      let accesoValido = false;

      if (!usuarioDB.password_hash.startsWith('$2')) {
        accesoValido = (password_plain === usuarioDB.password_hash);
      } else {
        accesoValido = await bcrypt.compare(password_plain, usuarioDB.password_hash);
      }

      if (accesoValido) {
        const token = jwt.sign(
          { id: usuarioDB.id_usuario, rol: usuarioDB.rol, user: usuarioDB.username },
          JWT_SECRET,
          { expiresIn: '8h' }
        );
        res.status(200).json({
          STATUS: 'SUCCESS',
          USUARIO: usuarioDB.username,
          ROL: usuarioDB.rol,
          TOKEN: token
        });
      } else {
        res.status(401).json({ STATUS: 'INVALID', MESSAGE: 'Contraseña incorrecta.' });
      }
    } else {
      res.status(401).json({ STATUS: 'INVALID', MESSAGE: 'Usuario no encontrado o inactivo.' });
    }
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 2. REGISTRAR PACIENTE (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/pacientes', verificarToken, async (req, res) => {
  const { nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado, username, password_plain } = req.body;

  if (!nombre || !apellido || !ci || !fecha_nacimiento || !username || !password_plain) {
    return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'Campos obligatorios faltantes.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const salt = await bcrypt.genSalt(10);
    const passwordEncriptada = await bcrypt.hash(password_plain, salt);

    const resUsuario = await client.query(
      `INSERT INTO usuarios (username, password_hash, id_rol, estado) VALUES ($1, $2, 6, 'ACTIVO') RETURNING id_usuario`,
      [username, passwordEncriptada]
    );
    const idUsuario = resUsuario.rows[0].id_usuario;

    await client.query(
      `INSERT INTO pacientes (id_usuario, nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [idUsuario, nombre, apellido, ci, fecha_nacimiento, telefono || null, direccion || null, codigo_asegurado]
    );

    const resPaciente = await client.query('SELECT id_paciente FROM pacientes WHERE ci = $1', [ci]);
    const idPaciente = resPaciente.rows[0].id_paciente;

    await client.query('INSERT INTO historiales_clinicos (id_paciente) VALUES ($1)', [idPaciente]);

    await client.query('COMMIT');

    res.status(201).json({
      STATUS: 'SUCCESS',
      MESSAGE: `Paciente ${nombre} ${apellido} registrado.`,
      CREDENCIALES: { usuario: username, password: password_plain }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      return res.status(409).json({ STATUS: 'ERROR', MESSAGE: `El CI ${ci} o el usuario ${username} ya existe.` });
    }
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  } finally {
    client.release();
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 3. LISTA DE PACIENTES (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/pacientes/lista', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query('SELECT id_paciente, nombre, apellido, ci FROM pacientes ORDER BY apellido ASC');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

app.get('/api/pacientes/lista-completa', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT p.id_paciente, p.nombre, p.apellido, p.ci, 
             TO_CHAR(p.fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento,
             p.telefono, p.direccion, p.codigo_asegurado
      FROM pacientes p ORDER BY p.apellido ASC
    `);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 4. LISTA DE MÉDICOS (público - para selects)
// ──────────────────────────────────────────────────────────────────────────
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

// ──────────────────────────────────────────────────────────────────────────
// 5. HORAS DISPONIBLES (público)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/citas/horas-disponibles', async (req, res) => {
  const { id_medico, fecha } = req.query;
  if (!id_medico || !fecha) {
    return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'id_medico y fecha son requeridos.' });
  }
  try {
    const diasSemana = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
    const diaSemana = diasSemana[new Date(fecha + 'T12:00:00').getDay()];

    const resTurno = await pool.query(
      `SELECT hora_entrada, hora_salida FROM turnos_medicos WHERE id_medico = $1 AND dia_semana = $2`,
      [id_medico, diaSemana]
    );

    if (resTurno.rows.length === 0) {
      return res.status(200).json({ horas: [] });
    }

    const { hora_entrada, hora_salida } = resTurno.rows[0];
    const toMinutos = (hhmm) => {
      const [h, m] = hhmm.substring(0, 5).split(':').map(Number);
      return h * 60 + m;
    };
    const toHHMM = (minutos) => {
      const h = Math.floor(minutos / 60).toString().padStart(2, '0');
      const m = (minutos % 60).toString().padStart(2, '0');
      return `${h}:${m}`;
    };

    const inicio = toMinutos(hora_entrada);
    const fin = toMinutos(hora_salida);
    const todosSlots = [];
    for (let t = inicio; t < fin; t += 30) {
      todosSlots.push(toHHMM(t));
    }

    const resOcupadas = await pool.query(
      `SELECT TO_CHAR(cm.hora_reserva, 'HH24:MI') AS hora
       FROM citas_medicas cm
       JOIN turnos_medicos tm ON cm.id_turno = tm.id_turno
       WHERE tm.id_medico = $1 AND cm.fecha = $2 AND cm.estado != 'CANCELADO'`,
      [id_medico, fecha]
    );

    const ocupadas = new Set(resOcupadas.rows.map(r => r.hora));
    const horasLibres = todosSlots.filter(h => !ocupadas.has(h));

    res.status(200).json({ horas: horasLibres });
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 6. PROGRAMAR CITA (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/citas', verificarToken, async (req, res) => {
  const { id_paciente, id_medico, fecha_cita, hora_cita } = req.body;

  if (!id_paciente || !id_medico || !fecha_cita || !hora_cita) {
    return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'Faltan campos obligatorios.' });
  }

  try {
    // 1. Buscar el id_turno del médico para ese día de la semana
    const diasSemana = ['DOMINGO','LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO'];
    const diaSemana  = diasSemana[new Date(fecha_cita + 'T12:00:00').getDay()];

    const resTurno = await pool.query(
      `SELECT id_turno FROM turnos_medicos WHERE id_medico = $1 AND dia_semana = $2 LIMIT 1`,
      [id_medico, diaSemana]
    );

    if (resTurno.rows.length === 0) {
      return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'El médico no tiene turno ese día.' });
    }
    const id_turno = resTurno.rows[0].id_turno;

    // 2. Calcular el nro_ficha: cuántas citas hay ese día para ese médico
    const resNroFicha = await pool.query(
      `SELECT COUNT(*) + 1 AS nro FROM citas_medicas WHERE id_turno = $1 AND fecha = $2`,
      [id_turno, fecha_cita]
    );
    const nro_ficha = parseInt(resNroFicha.rows[0].nro);

    // 3. Insertar la cita
    const resultado = await pool.query(
      `INSERT INTO citas_medicas (id_paciente, id_turno, fecha, hora_reserva, estado, nro_ficha)
       VALUES ($1, $2, $3, $4, 'PENDIENTE', $5) RETURNING id_cita, nro_ficha`,
      [id_paciente, id_turno, fecha_cita, hora_cita, nro_ficha]
    );

    const { nro_ficha: ficha } = resultado.rows[0];
    const codigo_ficha = `FIC-${String(ficha).padStart(3, '0')}`;

    res.status(200).json({ 
      STATUS: 'SUCCESS', 
      codigo_ficha,
      numero_sala: resTurno.rows[0].numero_sala || ''
    });

  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 7. AGENDA GLOBAL (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/agenda', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM vista_agenda_diaria ORDER BY fecha DESC, hora_reserva ASC');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 8. AGENDA FILTRADA POR MÉDICO (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/agenda/filtrada/:username', verificarToken, async (req, res) => {
  const { username } = req.params;
  try {
    const queryText = `
      SELECT v.* FROM vista_agenda_diaria v
      JOIN medicos m ON v.nombre_medico = (m.nombre || ' ' || m.apellido)
      JOIN usuarios u ON m.id_usuario = u.id_usuario
      WHERE u.username = $1
      ORDER BY v.fecha DESC, v.hora_reserva ASC
    `;
    const resultado = await pool.query(queryText, [username]);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 9. REGISTRAR CONSULTA MÉDICA (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/consultas/registrar', verificarToken, async (req, res) => {
  const { id_cita, diagnostico, tratamiento } = req.body;
  try {
    await pool.query(`CALL registrar_consulta_medica($1, $2, $3)`, [id_cita, diagnostico, tratamiento]);
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: 'Consulta guardada con éxito.' });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 10. HISTORIAL DE CONSULTAS - GLOBAL (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/consultas/historial-global', verificarToken, async (req, res) => {
  try {
    const queryText = `
      SELECT c.id_consulta, v.codigo_ficha, v.nombre_paciente, v.nombre_medico,
             v.nombre_especialidad, v.numero_sala,
             TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha, c.diagnostico, c.tratamiento
      FROM consultas c
      JOIN vista_agenda_diaria v ON c.id_cita = v.id_cita
      ORDER BY c.fecha DESC, c.id_consulta DESC
    `;
    const resultado = await pool.query(queryText);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 11. HISTORIAL DE CONSULTAS - POR MÉDICO (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/consultas/historial-medico/:username', verificarToken, async (req, res) => {
  const { username } = req.params;
  try {
    const queryText = `
      SELECT c.id_consulta, v.codigo_ficha, v.nombre_paciente, v.nombre_medico,
             v.nombre_especialidad, v.numero_sala,
             TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha, c.diagnostico, c.tratamiento
      FROM consultas c
      JOIN vista_agenda_diaria v ON c.id_cita = v.id_cita
      JOIN medicos m ON v.nombre_medico = (m.nombre || ' ' || m.apellido)
      JOIN usuarios u ON m.id_usuario = u.id_usuario
      WHERE u.username = $1
      ORDER BY c.fecha DESC, c.id_consulta DESC
    `;
    const resultado = await pool.query(queryText, [username]);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 12. KARDEX DEL PACIENTE (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/pacientes/kardex/:ci', verificarToken, async (req, res) => {
  const { ci } = req.params;
  try {
    const queryText = `
      SELECT c.id_consulta, c.fecha, c.diagnostico, c.tratamiento,
             m.nombre || ' ' || m.apellido AS medico, esp.nombre_especialidad
      FROM consultas c
      JOIN citas_medicas cm ON c.id_cita = cm.id_cita
      JOIN turnos_medicos tm ON cm.id_turno = tm.id_turno
      JOIN medicos m ON tm.id_medico = m.id_medico
      JOIN especialidades esp ON m.id_especialidad = esp.id_especialidad
      JOIN pacientes p ON cm.id_paciente = p.id_paciente
      WHERE p.ci = $1
      ORDER BY c.fecha DESC
    `;
    const resultado = await pool.query(queryText, [ci]);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 13. ENFERMERÍA - COLA DEL DÍA (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/enfermeria/cola', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM vista_cola_enfermeria');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 14. ENFERMERÍA - REGISTRAR SIGNOS VITALES (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/enfermeria/signos', verificarToken, async (req, res) => {
  const { id_cita, id_enfermero, presion_arterial, temperatura, frecuencia_cardiaca, saturacion_oxigeno, peso_kg, talla_cm, observacion } = req.body;

  if (!id_cita || !id_enfermero) {
    return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'id_cita e id_enfermero son obligatorios.' });
  }

  try {
    await pool.query(
      `INSERT INTO signos_vitales (id_cita, id_enfermero, presion_arterial, temperatura, frecuencia_cardiaca, saturacion_oxigeno, peso_kg, talla_cm, observacion)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id_cita, id_enfermero, presion_arterial, temperatura, frecuencia_cardiaca, saturacion_oxigeno, peso_kg, talla_cm, observacion || null]
    );
    res.status(201).json({ STATUS: 'SUCCESS', MESSAGE: `Signos vitales registrados para la cita #${id_cita}.` });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'Esta cita ya tiene signos vitales registrados.' });
    }
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 15. ENFERMERÍA - REGISTRAR PROCEDIMIENTO (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/enfermeria/procedimientos', verificarToken, async (req, res) => {
  const { id_consulta, id_enfermero, tipo_procedimiento, descripcion } = req.body;

  if (!id_consulta || !id_enfermero || !tipo_procedimiento || !descripcion) {
    return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'Todos los campos son obligatorios.' });
  }

  try {
    await pool.query(
      `INSERT INTO procedimientos_enfermeria (id_consulta, id_enfermero, tipo_procedimiento, descripcion)
       VALUES ($1, $2, $3, $4)`,
      [id_consulta, id_enfermero, tipo_procedimiento, descripcion]
    );
    res.status(201).json({ STATUS: 'SUCCESS', MESSAGE: `Procedimiento "${tipo_procedimiento}" registrado.` });
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 16. FARMACIA - ALERTAS (semáforo) - público o protegido? Lo dejamos protegido
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/farmacia/alertas', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM vista_alertas_medicamentos');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 17. FARMACIA - HISTORIAL DE DESPACHOS (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/farmacia/historial', verificarToken, async (req, res) => {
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

// ──────────────────────────────────────────────────────────────────────────
// 18. FARMACIA - CONSULTAS PENDIENTES (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/farmacia/pendientes', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT c.id_consulta, p.nombre || ' ' || p.apellido AS paciente, 
             c.diagnostico, c.tratamiento
      FROM consultas c
      JOIN historiales_clinicos hc ON c.id_historial = hc.id_historial
      JOIN pacientes p ON hc.id_paciente = p.id_paciente
      ORDER BY c.fecha DESC, c.id_consulta DESC
      LIMIT 10
    `);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 19. FARMACIA - DESPACHAR RECETA (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/farmacia/despachar', verificarToken, async (req, res) => {
  const { id_consulta, id_farmaceutico, id_medicamento, cantidad } = req.body;
  try {
    await pool.query(`CALL despachar_receta_completa($1, $2, $3, $4)`, [id_consulta, id_farmaceutico, id_medicamento, cantidad]);
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: 'Despacho completado con éxito.' });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 20. CRUD MEDICAMENTOS - LISTAR (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/medicamentos/lista', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT id_medicamento, nombre_comercial, componente, stock_actual, stock_minimo,
             TO_CHAR(fecha_vencimiento, 'YYYY-MM-DD') AS fecha_vencimiento
      FROM medicamentos ORDER BY nombre_comercial ASC
    `);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 21. CRUD MEDICAMENTOS - CREAR (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/medicamentos', verificarToken, async (req, res) => {
  const { nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento } = req.body;
  try {
    await pool.query(
      `INSERT INTO medicamentos (nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento) 
       VALUES ($1, $2, $3, $4, $5)`,
      [nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento]
    );
    res.status(201).json({ STATUS: 'SUCCESS', MESSAGE: 'Medicamento registrado.' });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 22. CRUD MEDICAMENTOS - EDITAR COMPLETO (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.put('/api/medicamentos/editar/:id', verificarToken, async (req, res) => {
  const { id } = req.params;
  const { nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento } = req.body;
  try {
    const resultado = await pool.query(
      `UPDATE medicamentos SET nombre_comercial = $1, componente = $2, stock_actual = $3, stock_minimo = $4, fecha_vencimiento = $5
       WHERE id_medicamento = $6 RETURNING *`,
      [nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento, id]
    );
    if (resultado.rows.length === 0) {
      return res.status(404).json({ STATUS: 'ERROR', MESSAGE: 'Medicamento no encontrado.' });
    }
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: `Medicamento actualizado.` });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 23. CRUD MEDICAMENTOS - REPONER STOCK (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.patch('/api/medicamentos/reponer/:id', verificarToken, async (req, res) => {
  const { id } = req.params;
  const { cantidad_reponer } = req.body;

  if (!cantidad_reponer || cantidad_reponer <= 0) {
    return res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'La cantidad a reponer debe ser mayor a 0.' });
  }

  try {
    const resultado = await pool.query(
      `UPDATE medicamentos SET stock_actual = stock_actual + $1 WHERE id_medicamento = $2 RETURNING nombre_comercial, stock_actual`,
      [cantidad_reponer, id]
    );
    if (resultado.rows.length === 0) {
      return res.status(404).json({ STATUS: 'ERROR', MESSAGE: 'Medicamento no encontrado.' });
    }
    const { nombre_comercial, stock_actual } = resultado.rows[0];
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: `"${nombre_comercial}" ahora tiene ${stock_actual} unidades.` });
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 24. CRUD MEDICAMENTOS - ELIMINAR (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.delete('/api/medicamentos/:id', verificarToken, async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM medicamentos WHERE id_medicamento = $1', [id]);
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: 'Medicamento eliminado.' });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'No se puede eliminar: tiene recetas asociadas.' });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 25. EMERGENCIAS - REGISTRAR INGRESO (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/emergencias/registrar', verificarToken, async (req, res) => {
  const { paciente, ci, triage, motivo } = req.body;
  try {
    let id_paciente_real = null;
    if (ci !== 'NO DISPONE' && ci) {
      const buscarPaciente = await pool.query('SELECT id_paciente FROM pacientes WHERE ci = $1 LIMIT 1', [ci]);
      if (buscarPaciente.rows.length > 0) {
        id_paciente_real = buscarPaciente.rows[0].id_paciente;
      }
    }
    const id_personal_emergencia = 2;

    await pool.query(
      `INSERT INTO emergencias (id_paciente, id_personal, nivel_urgencia, fecha_ingreso, estado_paciente) 
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4)`,
      [id_paciente_real, id_personal_emergencia, triage, motivo]
    );
    res.status(201).json({ STATUS: 'SUCCESS', MESSAGE: 'Ingreso registrado en emergencias.' });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 26. EMERGENCIAS - LISTAR CASOS ACTIVOS (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/emergencias/lista', verificarToken, async (req, res) => {
  try {
    const queryText = `
      SELECT e.id_emergencia, 
             COALESCE(p.nombre || ' ' || p.apellido, 'PACIENTE NN') AS paciente,
             COALESCE(p.ci, 'NO DISPONE') AS ci,
             e.nivel_urgencia AS triage,
             e.estado_paciente AS motivo_ingreso,
             e.fecha_ingreso
      FROM emergencias e
      LEFT JOIN pacientes p ON e.id_paciente = p.id_paciente
      WHERE e.estado_paciente <> 'ATENDIDO'
      ORDER BY CASE e.nivel_urgencia WHEN 'ROJO' THEN 1 WHEN 'AMARILLO' THEN 2 WHEN 'VERDE' THEN 3 END ASC, 
               e.fecha_ingreso DESC
    `;
    const resultado = await pool.query(queryText);
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 27. EMERGENCIAS - DAR DE ALTA (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.put('/api/emergencias/atender/:id', verificarToken, async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("UPDATE emergencias SET estado_paciente = 'ATENDIDO' WHERE id_emergencia = $1", [id]);
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: 'Paciente dado de alta.' });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────
// 28. ADMIN - REGISTRAR PERSONAL (protegido)
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/admin/personal', verificarToken, async (req, res) => {
  const { username, password_plain, id_rol, ci, nombre, apellido, id_especialidad, telefono, correo } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const salt = await bcrypt.genSalt(10);
    const passwordEncriptada = await bcrypt.hash(password_plain, salt);

    const resUser = await client.query(
      `INSERT INTO usuarios (username, password_hash, id_rol, estado) VALUES ($1, $2, $3, 'ACTIVO') RETURNING id_usuario`,
      [username, passwordEncriptada, id_rol]
    );
    const id_usuario = resUser.rows[0].id_usuario;

    if (id_rol === 3) {
      await client.query(
        `INSERT INTO medicos (id_usuario, ci, nombre, apellido, id_especialidad, telefono, correo) 
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [id_usuario, ci, nombre, apellido, id_especialidad, telefono, correo]
      );
    } else if (id_rol === 4) {
      await client.query(
        `INSERT INTO farmaceuticos (id_usuario, ci, nombre, apellido, telefono) 
         VALUES ($1, $2, $3, $4, $5)`,
        [id_usuario, ci, nombre, apellido, telefono]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ STATUS: 'SUCCESS', MESSAGE: 'Personal creado exitosamente.' });
  } catch (error) {
    await client.query('ROLLBACK');
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  } finally {
    client.release();
  }
});

// ===========================================================================
// INICIAR SERVIDOR
// ===========================================================================
//app.listen(PORT, () => {
  //console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
//});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    // Primero conectamos a la BD y creamos tablas
    await runInitScript();
    // Luego iniciamos el servidor
    app.listen(PORT, () => {
        console.log(`🚀 Servidor corriendo en el puerto ${PORT}`);
    });
};

startServer();