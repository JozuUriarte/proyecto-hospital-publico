import React, { useState, useEffect } from 'react';

// ============================================================
// RF-ENF: Módulo de Enfermería
// Props recibidas desde Dashboard: { usuario, rol }
// El id_enfermero se resuelve llamando a un endpoint auxiliar
// Dos secciones:
//   1. Cola del día + formulario de signos vitales
//   2. Registro de procedimientos (basado en consultas atendidas)
// ============================================================
function Enfermeria({ usuario }) {

  // ── Cola de citas del día ────────────────────────────────
  const [cola, setCola]                   = useState([]);
  const [cargandoCola, setCargandoCola]   = useState(true);

  // ── Formulario signos vitales ────────────────────────────
  const [citaSelId, setCitaSelId]         = useState('');
  const [presion, setPresion]             = useState('');
  const [temperatura, setTemperatura]     = useState('');
  const [frecuencia, setFrecuencia]       = useState('');
  const [saturacion, setSaturacion]       = useState('');
  const [peso, setPeso]                   = useState('');
  const [talla, setTalla]                 = useState('');
  const [observacion, setObservacion]     = useState('');
  const [guardandoSignos, setGuardandoSignos] = useState(false);

  // ── Formulario procedimientos ────────────────────────────
  const [consultasPendientes, setConsultasPendientes] = useState([]);
  const [idConsultaProc, setIdConsultaProc] = useState('');
  const [tipoProc, setTipoProc]           = useState('INYECCION');
  const [descripcionProc, setDescripcionProc] = useState('');
  const [guardandoProc, setGuardandoProc] = useState(false);

// ID del enfermero logueado (hardcoded=1 igual que farmacia en tu proyecto)
  // En producción vendría del token/sesión
  const ID_ENFERMERO = 1;

  useEffect(() => {
    cargarCola();
    cargarConsultasParaProcedimientos();
  }, []);

  // ────────────────────────────────────────────────────────
  // Cargar cola de citas del día desde la vista SQL
  // ────────────────────────────────────────────────────────
  const cargarCola = async () => {
  setCargandoCola(true);
  try {
    const tokenGuardado = localStorage.getItem('hospital_token');
    const res = await fetch('http://localhost:5000/api/enfermeria/cola', {
      headers: { 'Authorization': `Bearer ${tokenGuardado}` }
    });
    const data = await res.json();
    if (res.ok) setCola(data);
  } catch (err) {
    console.error('Error cargando cola de enfermería:', err);
  } finally {
    setCargandoCola(false);
  }
};

  // Consultas recientes para registrar procedimientos
  const cargarConsultasParaProcedimientos = async () => {
  try {
    const tokenGuardado = localStorage.getItem('hospital_token');
    const res = await fetch('http://localhost:5000/api/farmacia/pendientes', {
      headers: { 'Authorization': `Bearer ${tokenGuardado}` }
    });
    const data = await res.json();
    if (res.ok) setConsultasPendientes(data);
  } catch (err) {
    console.error('Error cargando consultas:', err);
  }
};

  // ────────────────────────────────────────────────────────
  // Registrar signos vitales
  // ────────────────────────────────────────────────────────
  const manejarSignosVitales = async (e) => {
    e.preventDefault();
    if (!citaSelId || !presion || !temperatura) {
      return alert('La cita, presión arterial y temperatura son obligatorias.');
    }

    setGuardandoSignos(true);
    try {
      const tokenGuardado = localStorage.getItem('hospital_token'); // 👈 Sacar carnet
      
      const res = await fetch('http://localhost:5000/api/enfermeria/signos', {
        method:  'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // 👈 Mostrar carnet al guardar
        },
        body:    JSON.stringify({
          id_cita:             parseInt(citaSelId),
          id_enfermero:        ID_ENFERMERO,
          presion_arterial:    presion,
          temperatura:         parseFloat(temperatura),
          frecuencia_cardiaca: frecuencia ? parseInt(frecuencia) : null,
          saturacion_oxigeno:  saturacion ? parseInt(saturacion) : null,
          peso_kg:             peso  ? parseFloat(peso)  : null,
          talla_cm:            talla ? parseFloat(talla) : null,
          observacion:         observacion || null
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ SIGNOS VITALES GUARDADOS\n\n${data.MESSAGE}`);
        setCitaSelId(''); setPresion(''); setTemperatura('');
        setFrecuencia(''); setSaturacion(''); setPeso('');
        setTalla(''); setObservacion('');
        cargarCola();
      } else {
        alert(`❌ ERROR:\n\n${data.MESSAGE}`);
      }
    } catch (err) {
      alert('Error de comunicación con el servidor.');
    } finally {
      setGuardandoSignos(false);
    }
  };

  // ────────────────────────────────────────────────────────
  // Registrar procedimiento de enfermería
  // ────────────────────────────────────────────────────────
  const manejarProcedimiento = async (e) => {
    e.preventDefault();
    if (!idConsultaProc || !tipoProc || !descripcionProc) {
      return alert('Todos los campos del procedimiento son obligatorios.');
    }

    setGuardandoProc(true);
    try {
      const tokenGuardado = localStorage.getItem('hospital_token'); // 👈 Sacar carnet

      const res = await fetch('http://localhost:5000/api/enfermeria/procedimientos', {
        method:  'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // 👈 Mostrar carnet al guardar
        },
        body:    JSON.stringify({
          id_consulta:       parseInt(idConsultaProc),
          id_enfermero:      ID_ENFERMERO,
          tipo_procedimiento: tipoProc,
          descripcion:       descripcionProc
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ PROCEDIMIENTO REGISTRADO\n\n${data.MESSAGE}`);
        setIdConsultaProc(''); setTipoProc('INYECCION'); setDescripcionProc('');
      } else {
        alert(`❌ ERROR:\n\n${data.MESSAGE}`);
      }
    } catch (err) {
      alert('Error de comunicación con el servidor.');
    } finally {
      setGuardandoProc(false);
    }
  };

  // Cita seleccionada para mostrar resumen
  const citaDetalle = cola.find(c => c.id_cita === parseInt(citaSelId));

  // Badge de estado de signos
  const badgeSignos = (estado) =>
    estado === 'COMPLETADO'
      ? <span className="badge bg-success">✅ Signos OK</span>
      : <span className="badge bg-warning text-dark">⏳ Pendiente</span>;
  return (
    <div className="card border border-light-subtle shadow-sm mb-5">

      {/* ── Encabezado ── */}
      <div className="card-header py-3 d-flex justify-content-between align-items-center"
           style={{ background: 'linear-gradient(135deg, #0dcaf0 0%, #0891b2 100%)' }}>
        <h4 className="mb-0 fw-semibold text-white">
          🩺  Signos Vitales y Procedimientos
        </h4>
        <span className="badge bg-white text-dark px-3 py-2 fs-6">
          👩‍⚕️ Enf. {usuario}
        </span>
      </div>

      <div className="card-body p-4 bg-body-tertiary">

        {/* ══════════════════════════════════════════════════
            SECCIÓN 1: COLA DEL DÍA
        ══════════════════════════════════════════════════ */}
        <div className="card p-4 border-0 shadow-sm mb-4 bg-white">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
            <h5 className="text-info fw-bold mb-0">
              📋Pacientes del Día (<code>enfermeria</code>)
            </h5>
            <button
              type="button"
              className="btn btn-outline-info btn-sm fw-bold"
              onClick={cargarCola}
            >
              🔄 Actualizar
            </button>
          </div>

          {cargandoCola ? (
            <div className="text-center py-3 text-muted">
              <div className="spinner-border spinner-border-sm me-2" role="status"></div>
              Cargando...
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle small mb-0">
                <thead className="table-dark">
                  <tr>
                    <th>Hora</th>
                    <th>Paciente</th>
                    <th>C.I.</th>
                    <th>Médico</th>
                    <th>Especialidad</th>
                    <th>Sala</th>
                    <th className="text-center">Signos Vitales</th>
                    <th className="text-center">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {cola.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center text-muted py-3">
                        No hay citas pendientes para hoy.
                      </td>
                    </tr>
                  ) : (
                    cola.map(c => (
                      <tr key={c.id_cita}
                          className={c.estado_signos === 'PENDIENTE' ? '' : 'table-success opacity-75'}>
                        <td className="fw-bold font-monospace text-info">
                          {c.hora_reserva?.substring(0, 5)}
                        </td>
                        <td className="fw-semibold">{c.nombre_paciente}</td>
                        <td className="font-monospace text-muted">{c.ci_paciente}</td>
                        <td>{c.nombre_medico}</td>
                        <td>
                          <span className="badge bg-light text-dark border">
                            {c.nombre_especialidad}
                          </span>
                        </td>
                        <td className="fw-bold">{c.numero_sala}</td>
                        <td className="text-center">{badgeSignos(c.estado_signos)}</td>
                        <td className="text-center">
                          {c.estado_signos === 'PENDIENTE' ? (
                            <button
                              type="button"
                              className="btn btn-info btn-sm text-white fw-bold px-2 py-0"
                              onClick={() => {
                                setCitaSelId(String(c.id_cita));
                                // Scroll suave al formulario
                                document.getElementById('form-signos')
                                  ?.scrollIntoView({ behavior: 'smooth' });
                              }}
                            >
                              📝 Tomar
                            </button>
                          ) : (
                            <span className="text-success small fw-bold">Registrado</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════════
            SECCIÓN 2 y 3 en dos columnas
        ══════════════════════════════════════════════════ */}
        <div className="row g-4">

          {/* ── COLUMNA IZQUIERDA: Signos Vitales ── */}
          <div className="col-lg-6">
            <div id="form-signos" className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-info border-bottom pb-2 mb-3 fw-bold">
                💓 Registrar Signos Vitales
              </h5>

              <form onSubmit={manejarSignosVitales} className="row g-3">

                {/* Select de cita */}
                <div className="col-12">
                  <label className="form-label fw-semibold small">
                    Seleccionar Paciente / Cita Pendiente *
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={citaSelId}
                    onChange={(e) => setCitaSelId(e.target.value)}
                  >
                    <option value="">-- Seleccionar de la cola --</option>
                    {cola
                      .filter(c => c.estado_signos === 'PENDIENTE')
                      .map(c => (
                        <option key={c.id_cita} value={c.id_cita}>
                          {c.hora_reserva?.substring(0,5)} · {c.nombre_paciente}
                        </option>
                      ))
                    }
                  </select>
                </div>

                {/* Resumen cita seleccionada */}
                {citaDetalle && (
                  <div className="col-12">
                    <div className="alert alert-info py-2 mb-0 small">
                      🧑‍⚕️ <strong>{citaDetalle.nombre_paciente}</strong> ·
                      CI: {citaDetalle.ci_paciente} ·
                      Sala: <strong>{citaDetalle.numero_sala}</strong>
                    </div>
                  </div>
                )}

                {/* Campos de signos — en grid 2 columnas */}
                <div className="col-6">
                  <label className="form-label fw-semibold small">
                    Presión Arterial * <small className="text-muted">(mmHg)</small>
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="ej. 120/80"
                    value={presion}
                    onChange={(e) => setPresion(e.target.value)}
                  />
                </div>

                <div className="col-6">
                  <label className="form-label fw-semibold small">
                    Temperatura * <small className="text-muted">(°C)</small>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm"
                    placeholder="ej. 37.2"
                    value={temperatura}
                    onChange={(e) => setTemperatura(e.target.value)}
                  />
                </div>

                <div className="col-6">
                  <label className="form-label fw-semibold small">
                    Frec. Cardíaca <small className="text-muted">(lpm)</small>
                  </label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder="ej. 72"
                    value={frecuencia}
                    onChange={(e) => setFrecuencia(e.target.value)}
                  />
                </div>

                <div className="col-6">
                  <label className="form-label fw-semibold small">
                    Saturación O₂ <small className="text-muted">(%)</small>
                  </label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder="ej. 97"
                    value={saturacion}
                    onChange={(e) => setSaturacion(e.target.value)}
                  />
                </div>

                <div className="col-6">
                  <label className="form-label fw-semibold small">
                    Peso <small className="text-muted">(kg)</small>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm"
                    placeholder="ej. 70.5"
                    value={peso}
                    onChange={(e) => setPeso(e.target.value)}
                  />
                </div>

                <div className="col-6">
                  <label className="form-label fw-semibold small">
                    Talla <small className="text-muted">(cm)</small>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm"
                    placeholder="ej. 165"
                    value={talla}
                    onChange={(e) => setTalla(e.target.value)}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small">Observaciones</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="2"
                    placeholder="Estado general del paciente, alergias conocidas, etc."
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                  />
                </div>

                <div className="col-12 mt-2">
                  <button
                    type="submit"
                    className="btn btn-info w-100 fw-bold py-2 text-white shadow-sm"
                    disabled={guardandoSignos}
                  >
                    {guardandoSignos ? '⏳ Guardando...' : '💾 Guardar '}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* ── COLUMNA DERECHA: Procedimientos ── */}
          <div className="col-lg-6">
            <div className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">
                💉 Registrar Procedimiento de Enfermería
              </h5>
              <p className="text-muted small mb-3">
                Selecciona la consulta médica ya atendida y registra el procedimiento
                indicado por el doctor (inyección, curación, etc.)
              </p>

              <form onSubmit={manejarProcedimiento} className="row g-3">

                <div className="col-12">
                  <label className="form-label fw-semibold small">
                    Consulta Médica de Referencia *
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={idConsultaProc}
                    onChange={(e) => setIdConsultaProc(e.target.value)}
                  >
                    <option value="">-- Seleccionar consulta --</option>
                    {consultasPendientes.map(c => (
                      <option key={c.id_consulta} value={c.id_consulta}>
                        #{c.id_consulta} · {c.paciente} — {c.diagnostico?.substring(0, 35)}...
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small">
                    Tipo de Procedimiento *
                  </label>
                  <select
                    className="form-select form-select-sm fw-bold"
                    value={tipoProc}
                    onChange={(e) => setTipoProc(e.target.value)}
                  >
                    <option value="INYECCION">💉 INYECCIÓN</option>
                    <option value="CURACION">🩹 CURACIÓN</option>
                    <option value="NEBULIZACION">💨 NEBULIZACIÓN</option>
                    <option value="SUTURA">🧵 SUTURA</option>
                    <option value="VENDAJE">🩻 VENDAJE</option>
                    <option value="OTRO">📋 OTRO</option>
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small">
                    Descripción del Procedimiento *
                  </label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="4"
                    placeholder="ej. Administración de Amoxicilina 1g IM en glúteo derecho. Paciente tolera sin reacciones adversas."
                    value={descripcionProc}
                    onChange={(e) => setDescripcionProc(e.target.value)}
                  />
                </div>

                <div className="col-12 mt-2">
                  <button
                    type="submit"
                    className="btn btn-secondary w-100 fw-bold py-2 shadow-sm"
                    disabled={guardandoProc}
                  >
                    {guardandoProc ? '⏳ Registrando...' : '📝 Registrar'}
                  </button>
                </div>
              </form>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default Enfermeria;