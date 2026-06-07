import React, { useState, useEffect } from 'react';

function GestionCitas() {
  // Estados para almacenar datos reales de las tablas de Postgres
  const [pacientes, setPacientes] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [citas, setCitas] = useState([]);

  // Estados del Formulario
  const [idPacienteSel, setIdPacienteSel] = useState('');
  const [idMedicoSel, setIdMedicoSel] = useState('');
  const [fechaCita, setFechaCita] = useState('');

  // ── NUEVO: selector de horas disponibles ─────────────────
  const [horaCita, setHoraCita] = useState('');
  const [horasDisponibles, setHorasDisponibles] = useState([]);
  const [cargandoHoras, setCargandoHoras] = useState(false);
  // ---------------------------------------------------------

  // Cargar todos los datos dinámicos al iniciar la pestaña
  useEffect(() => {
    cargarCombosYTablero();
  }, []);

  // ── NUEVO: recalcular horas cada vez que cambia médico o fecha ──
  useEffect(() => {
    if (idMedicoSel && fechaCita) {
      cargarHorasDisponibles(idMedicoSel, fechaCita);
    } else {
      setHorasDisponibles([]);
      setHoraCita('');
    }
  }, [idMedicoSel, fechaCita]);
  // ---------------------------------------------------------------

  const cargarCombosYTablero = async () => {
  try {
    const tokenGuardado = localStorage.getItem('hospital_token');
    
    // 1. Agenda - CON TOKEN
    const resAgenda = await fetch('http://localhost:5000/api/agenda', {
      headers: { 'Authorization': `Bearer ${tokenGuardado}` }
    });
    const dataAgenda = await resAgenda.json();
    if (resAgenda.ok) setCitas(dataAgenda);
    else console.error('Error agenda:', dataAgenda);

    // 2. Pacientes - CON TOKEN
    const resPac = await fetch('http://localhost:5000/api/pacientes/lista', {
      headers: { 'Authorization': `Bearer ${tokenGuardado}` }
    });
    const dataPac = await resPac.json();
    if (resPac.ok) setPacientes(dataPac);
    else console.error('Error pacientes:', dataPac);

    // 3. Médicos - SIN TOKEN (es público)
    const resMed = await fetch('http://localhost:5000/api/medicos/lista');
    const dataMed = await resMed.json();
    if (resMed.ok) setMedicos(dataMed);
    else console.error('Error medicos:', dataMed);

  } catch (error) {
    console.error("Error de sincronización:", error);
  }
};

// Si quieres que recargue cuando vuelves a la pestaña desde otra:
useEffect(() => {
  const handleVisibility = () => {
    if (!document.hidden) cargarCombosYTablero();
  };
  document.addEventListener('visibilitychange', handleVisibility);
  return () => document.removeEventListener('visibilitychange', handleVisibility);
}, []);

  // ── NUEVO: pedir al backend las horas libres para médico+fecha ──
  const cargarHorasDisponibles = async (idMedico, fecha) => {
  setCargandoHoras(true);
  setHoraCita('');
  try {
    // Este endpoint NO necesita token porque es público
    const res = await fetch(
      `http://localhost:5000/api/citas/horas-disponibles?id_medico=${idMedico}&fecha=${fecha}`
    );
    const data = await res.json();
    if (res.ok) {
      setHorasDisponibles(data.horas || []);
    }
  } catch (err) {
    console.error('Error cargando horas disponibles:', err);
  } finally {
    setCargandoHoras(false);
  }
};
  // ---------------------------------------------------------------

  // Guardar Cita REAL llamando a la función alfanumérica de Postgres
  // Guardar Cita REAL llamando a la función alfanumérica de Postgres
const manejarReservaReal = async (e) => {
  e.preventDefault();

  // ── NUEVO: validar también la hora ──
  if (!idPacienteSel || !idMedicoSel || !fechaCita || !horaCita) {
    return alert('Por favor, completa todos los campos requeridos, incluyendo la hora.');
  }
  // -----------------------------------

  const payload = {
    id_paciente: parseInt(idPacienteSel),
    id_medico: parseInt(idMedicoSel),
    fecha_cita: fechaCita,
    hora_cita: horaCita
  };

  try {
    const tokenGuardado = localStorage.getItem('hospital_token');
    
    const res = await fetch('http://localhost:5000/api/citas', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tokenGuardado}`  // ← AGREGAR TOKEN AQUÍ
      },
      body: JSON.stringify(payload)
    });

    const resultado = await res.json();

    if (res.ok) {
      alert(`🎉 ¡FICHA CONTRATADA!\n\nCódigo de Ficha Autogenerado: ${resultado.codigo_ficha}`);
      // Refrescar el monitor de citas
      cargarCombosYTablero();
      
      // Limpiar el formulario
      setIdPacienteSel('');
      setIdMedicoSel('');
      setFechaCita('');
      setHoraCita('');
      setHorasDisponibles([]);
    } else {
      alert(`❌ ERROR:\n\n${resultado.MESSAGE}`);
    }
  } catch (error) {
    console.error('Error:', error);
    alert("Error crítico al enviar los datos al servidor Express.");
  }
};

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-success text-white py-3">
        <h4 className="mb-0 fw-semibold">📅 Agenda de Citas </h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">

        {/* FORMULARIO */}
        <div className="card p-4 border-0 shadow-sm mb-4 bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">Asignar Ficha con Lógica de Negocio Niva</h5>
          <form onSubmit={manejarReservaReal} className="row g-3">
            
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Seleccionar Paciente Asegurado *</label>
              <select className="form-select form-select-sm" value={idPacienteSel} onChange={(e) => setIdPacienteSel(e.target.value)}>
                <option value="">-- Buscar Paciente --</option>
                {pacientes.map(p => (
                  <option key={p.id_paciente} value={p.id_paciente}>
                    {p.apellido} {p.nombre} (CI: {p.ci})
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">Médico / Especialidad Destino *</label>
              <select className="form-select form-select-sm" value={idMedicoSel} onChange={(e) => setIdMedicoSel(e.target.value)}>
                <option value="">-- Seleccionar Especialista --</option>
                {medicos.map(m => (
                  <option key={m.id_medico} value={m.id_medico}>
                    {m.apellido} {m.nombre} — {m.nombre_especialidad}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">Fecha de la Cita *</label>
              <input type="date" className="form-control form-control-sm" value={fechaCita} onChange={(e) => setFechaCita(e.target.value)} />
            </div>

            {/* ── NUEVO: selector de hora disponible ── */}
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Hora Disponible *</label>
              {cargandoHoras ? (
                <div className="form-control form-control-sm bg-light text-muted d-flex align-items-center gap-2">
                  <span className="spinner-border spinner-border-sm"></span> Cargando horas...
                </div>
              ) : (
                <select
                  className="form-select form-select-sm"
                  value={horaCita}
                  onChange={(e) => setHoraCita(e.target.value)}
                  disabled={horasDisponibles.length === 0}
                >
                  {horasDisponibles.length === 0 ? (
                    <option value="">
                      {idMedicoSel && fechaCita
                        ? '⚠️ Sin horas disponibles ese día'
                        : '-- Selecciona médico y fecha primero --'}
                    </option>
                  ) : (
                    <>
                      <option value="">-- Seleccionar hora --</option>
                      {horasDisponibles.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </>
                  )}
                </select>
              )}
              {/* Aviso cuando no hay horas */}
              {!cargandoHoras && idMedicoSel && fechaCita && horasDisponibles.length === 0 && (
                <small className="text-danger mt-1 d-block">
                  ⚠️ El médico no tiene turno ese día o todos los horarios están ocupados.
                </small>
              )}
              {/* Contador de horas libres */}
              {horasDisponibles.length > 0 && (
                <small className="text-success mt-1 d-block">
                  ✅ {horasDisponibles.length} hora{horasDisponibles.length > 1 ? 's' : ''} disponible{horasDisponibles.length > 1 ? 's' : ''}
                </small>
              )}
            </div>
            {/* ---------------------------------------- */}

            <div className="col-12 text-end mt-4">
              <button type="submit" className="btn btn-success fw-bold px-4 shadow-sm">
                🎟️ Ejecutar Función y Generar Ficha
              </button>
            </div>
          </form>
        </div>

        {/* TABLA DE MONITOREO EN VIVO */}
        <div className="card p-4 border-0 shadow-sm bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">Tablero de Control Activo</h5>
          <div className="table-responsive">
            <table className="table table-hover table-striped align-middle small mb-0">
              <thead className="table-dark">
                <tr>
                  <th className="ps-3">Código Ficha</th>
                  <th>Fecha Turno</th>
                  <th>Hora Cita</th>
                  <th>Paciente Asegurado</th>
                  <th>C.I.</th>
                  <th>Médico</th>
                  <th>Especialidad</th>
                  <th className="pe-3 text-end">Estado</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c) => (
                  <tr key={c.id_cita}>
                    <td className="ps-3 font-monospace fw-bold text-primary">{c.codigo_ficha}</td>
                    <td>{new Date(c.fecha).toISOString().split('T')[0]}</td>
                    <td className="fw-medium text-secondary">{c.hora_reserva.substring(0, 5)}</td>
                    <td>{c.nombre_paciente}</td>
                    <td className="font-monospace text-muted">{c.ci_paciente}</td>
                    <td>{c.nombre_medico}</td>
                    <td><span className="badge bg-light text-dark border">{c.nombre_especialidad}</span></td>
                    <td className="pe-3 text-end">
                      <span className={`badge rounded-pill px-3 py-1 ${c.estado_cita === 'ATENDIDO' ? 'bg-secondary' : 'bg-warning text-dark'}`}>
                        {c.estado_cita}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}

export default GestionCitas;