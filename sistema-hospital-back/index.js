const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
const PORT = 5000;

// Configuración de Middlewares
app.use(cors()); // Permite que React (puerto 5173) haga peticiones sin bloqueos
app.use(express.json());

// CONFIGURACIÓN DE CONEXIÓN A POSTGRESQL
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
// ENDPOINT: RF-01 - REGISTRAR PACIENTE (Llama a procedimiento con CALL)
// ===========================================================================
app.post('/api/pacientes', async (req, res) => {
  const { nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado, username, password_plain } = req.body;
  
  try {
    await pool.query(
      `CALL registrar_paciente_completo($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [nombre, apellido, ci, fecha_nacimiento, telefono, direccion, codigo_asegurado, username, password_plain]
    );

    res.status(201).json({
      STATUS: 'SUCCESS',
      MESSAGE: 'Paciente e historial clínico creados exitosamente en Postgres.'
    });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT: RF-03 - PROGRAMAR CITA MÉDICA (Llama a función con SELECT)
// ===========================================================================
app.post('/api/citas', async (req, res) => {
  const { id_paciente, id_medico, fecha_cita } = req.body;
  
  try {
    const resultado = await pool.query(
      `SELECT programar_cita_medica($1, $2, $3)`,
      [id_paciente, id_medico, fecha_cita]
    );
    
    const codigoFicha = resultado.rows[0].programar_cita_medica;

    res.status(200).json({
      STATUS: 'SUCCESS',
      codigo_ficha: codigoFicha
    });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT: RF-09 / RF-10 - OBTENER LA AGENDA DIARIA GLOBAL
// ===========================================================================
app.get('/api/agenda', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM vista_agenda_diaria ORDER BY fecha DESC, hora_reserva ASC');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT: RF-06 - ALERTAS DE FARMACIA (Consume Vista de Semáforo)
// ===========================================================================
app.get('/api/farmacia/alertas', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM vista_alertas_medicamentos');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ENDPOINT AUXILIAR: Obtener lista base de pacientes para los Selects (Citas, Farmacia, etc.)
app.get('/api/pacientes/lista', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT id_paciente, nombre, apellido, ci FROM pacientes ORDER BY apellido ASC');
    res.status(200).json(resultado.rows);
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT NUEVO: Lista COMPLETA de pacientes para el módulo RF-01
// Incluye todos los campos que muestra la tabla de RegistroPacientes
// ===========================================================================
app.get('/api/pacientes/lista-completa', async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT p.id_paciente, p.nombre, p.apellido, p.ci,
             p.fecha_nacimiento, p.telefono, p.direccion,
             hc.codigo_asegurado
      FROM pacientes p
      LEFT JOIN historiales_clinicos hc ON p.id_paciente = hc.id_paciente
      ORDER BY p.apellido ASC, p.nombre ASC
    `);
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
// ENDPOINT: RF-06 - EJECUTAR DESPACHO (Llama a procedimiento transaccional)
// ===========================================================================
app.post('/api/farmacia/despachar', async (req, res) => {
  const { id_consulta, id_farmaceutico, id_medicamento, cantidad } = req.body;
  try {
    await pool.query(
      `CALL despachar_receta_completa($1, $2, $3, $4)`,
      [id_consulta, id_farmaceutico, id_medicamento, cantidad]
    );
    res.status(200).json({
      STATUS: 'SUCCESS',
      MESSAGE: 'Despacho completado con éxito. Inventario actualizado en Postgres.'
    });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ENDPOINT AUXILIAR: Obtener historial de recetas despachadas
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

// ENDPOINT AUXILIAR: Obtener consultas médicas en espera de medicamentos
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
    await pool.query(
      `CALL registrar_consulta_medica($1, $2, $3)`,
      [id_cita, diagnostico, tratamiento]
    );
    res.status(200).json({
      STATUS: 'SUCCESS',
      MESSAGE: 'Consulta guardada con éxito. Historial clínico actualizado.'
    });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT RECONSTRUIDO: RF-07 - REGISTRAR INGRESO A URGENCIAS (Casos NN)
// ===========================================================================
app.post('/api/emergencias/registrar', async (req, res) => {
  const { paciente, ci, triage, motivo } = req.body;
  try {
    let id_paciente_real = null;
    if (ci !== 'NO DISPONE' && ci) {
      const buscarPaciente = await pool.query(
        'SELECT id_paciente FROM pacientes WHERE ci = $1 LIMIT 1', 
        [ci]
      );
      if (buscarPaciente.rows.length > 0) {
        id_paciente_real = buscarPaciente.rows[0].id_paciente;
      }
    }
    const id_personal_emergencia = 2; 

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
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// ENDPOINT AUXILIAR: LISTAR CASOS DE URGENCIAS ACTIVOS (Filtra los ATENDIDO)
// ===========================================================================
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

// ===========================================================================
// ENDPOINT: RF-08 - LOGIN DE SEGURIDAD RELACIONAL (Verificación de Roles)
// ===========================================================================
app.post('/api/auth/login', async (req, res) => {
  const { username, password_plain } = req.body;
  try {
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
        MESSAGE: 'Credenciales incorrectas o usuario inactivo.'
      });
    }
  } catch (error) {
    res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// CRUD MEDICAMENTOS (Añadir, Editar stock, Eliminar)
// ===========================================================================
app.post('/api/medicamentos', async (req, res) => {
  const { nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento } = req.body;
  try {
    await pool.query(
      `INSERT INTO medicamentos (nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento) 
       VALUES ($1, $2, $3, $4, $5)`,
      [nombre_comercial, componente, stock_actual, stock_minimo, fecha_vencimiento]
    );
    res.status(201).json({ STATUS: 'SUCCESS', MESSAGE: 'Medicamento indexado al almacén.' });
  } catch (error) { res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message }); }
});

app.put('/api/medicamentos/:id', async (req, res) => {
  const { id } = req.params;
  const { stock_actual } = req.body;
  try {
    await pool.query('UPDATE medicamentos SET stock_actual = $1 WHERE id_medicamento = $2', [stock_actual, id]);
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: 'Stock actualizado con éxito.' });
  } catch (error) { res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message }); }
});

app.delete('/api/medicamentos/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM medicamentos WHERE id_medicamento = $1', [id]);
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: 'Medicamento retirado de circulación.' });
  } catch (error) { res.status(400).json({ STATUS: 'ERROR', MESSAGE: 'No se puede eliminar: tiene recetas asociadas.' }); }
});

// ===========================================================================
// ENDPOINT: URGENCIAS - ALTA MÉDICA (Usa la columna real estado_paciente)
// ===========================================================================
app.put('/api/emergencias/atender/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query(
      "UPDATE emergencias SET estado_paciente = 'ATENDIDO' WHERE id_emergencia = $1", 
      [id]
    );
    res.status(200).json({ STATUS: 'SUCCESS', MESSAGE: 'Paciente despachado de urgencias correctamente.' });
  } catch (error) {
    res.status(400).json({ STATUS: 'ERROR', MESSAGE: error.message });
  }
});

// ===========================================================================
// AGENDA FILTRADA POR MÉDICO LOGUEADO
// ===========================================================================
app.get('/api/agenda/filtrada/:username', async (req, res) => {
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
  } catch (error) { res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message }); }
});

// ===========================================================================
// KÁRDEX / HISTORIAL CLÍNICO LONGITUDINAL COMPLETO
// ===========================================================================
app.get('/api/pacientes/kardex/:ci', async (req, res) => {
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
  } catch (error) { res.status(500).json({ STATUS: 'ERROR', MESSAGE: error.message }); }
});

// ===========================================================================
// ENDPOINT UNIVERSAL: ADMINISTRADOR - REGISTRAR PERSONAL (MEDICO O FARMACEUTICO)
// ===========================================================================
app.post('/api/admin/personal', async (req, res) => {
  const { username, password_plain, id_rol, ci, nombre, apellido, id_especialidad, telefono, correo } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resUser = await client.query(
      `INSERT INTO usuarios (username, password_hash, id_rol, estado) 
       VALUES ($1, $2, $3, 'ACTIVO') RETURNING id_usuario`,
      [username, password_plain, id_rol]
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
// ENDPOINT MEJORADO: HISTORIAL DE CONSULTAS REALIZADAS (Conexión con Vista)
// ===========================================================================
app.get('/api/consultas/historial-global', async (req, res) => {
  try {
    const queryText = `
      SELECT c.id_consulta,
             v.codigo_ficha,
             v.nombre_paciente,
             v.nombre_medico,
             v.nombre_especialidad,
             v.numero_sala,
             TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha,
             c.diagnostico,
             c.tratamiento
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

app.get('/api/consultas/historial-medico/:username', async (req, res) => {
  const { username } = req.params;
  try {
    const queryText = `
      SELECT c.id_consulta,
             v.codigo_ficha,
             v.nombre_paciente,
             v.nombre_medico,
             v.nombre_especialidad,
             v.numero_sala,
             TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha,
             c.diagnostico,
             c.tratamiento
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

// Levantar Servidor Único
app.listen(PORT, () => {
  console.log(`🚀 Servidor backend en Node.js corriendo en http://localhost:${PORT}`);
});