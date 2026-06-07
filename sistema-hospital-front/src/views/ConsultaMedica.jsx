import React, { useState, useEffect } from 'react';

// ============================================================
// RF-05: Módulo de Consulta Médica
// - ADMINISTRADOR: ve todas las consultas atendidas
// - MEDICO: solo ve las suyas (filtrado por username)
// Props recibidas desde Dashboard: { usuario, rol }
// ============================================================
function ConsultaMedica({ usuario, rol }) {
  // ── Estados del formulario de registro ──────────────────
  const [citasPendientes, setCitasPendientes]   = useState([]);
  const [idCitaSel, setIdCitaSel]               = useState('');
  const [diagnostico, setDiagnostico]           = useState('');
  const [tratamiento, setTratamiento]           = useState('');
  const [guardando, setGuardando]               = useState(false);

  // ── Estados de la tabla de atendidos ────────────────────
  const [historial, setHistorial]               = useState([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);

  // ── Filtro de búsqueda en historial ─────────────────────
  const [filtroPaciente, setFiltroPaciente]     = useState('');

  // Cargamos todo al montar
  useEffect(() => {
    cargarCitasPendientes();
    cargarHistorial();
  }, []);

  // ────────────────────────────────────────────────────────
  // 1. Citas PENDIENTES para el select del formulario
  //    Si es médico → endpoint filtrado por su username
  //    Si es admin  → agenda global
  // ────────────────────────────────────────────────────────
  const cargarCitasPendientes = async () => {
  try {
    const tokenGuardado = localStorage.getItem('hospital_token');
    const url = rol === 'MEDICO'
      ? `http://localhost:5000/api/agenda/filtrada/${usuario}`
      : 'http://localhost:5000/api/agenda';

    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${tokenGuardado}` }
    });
    const data = await res.json();

    if (res.ok) {
      const pendientes = data.filter(c => c.estado_cita === 'PENDIENTE');
      setCitasPendientes(pendientes);
    }
  } catch (err) {
    console.error('Error cargando citas pendientes:', err);
  }
};

  // ────────────────────────────────────────────────────────
  // 2. Historial de consultas ya atendidas
  //    Admin → todas | Médico → solo las suyas
  // ────────────────────────────────────────────────────────
  const cargarHistorial = async () => {
  setCargandoHistorial(true);
  try {
    const tokenGuardado = localStorage.getItem('hospital_token');
    const url = rol === 'ADMINISTRADOR'
      ? 'http://localhost:5000/api/consultas/historial-global'
      : `http://localhost:5000/api/consultas/historial-medico/${usuario}`;

    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${tokenGuardado}` }
    });
    const data = await res.json();

    if (res.ok) setHistorial(data);
  } catch (err) {
    console.error('Error cargando historial:', err);
  } finally {
    setCargandoHistorial(false);
  }
};

  // ────────────────────────────────────────────────────────
  // 3. Guardar consulta → llama a CALL registrar_consulta_medica
  // ────────────────────────────────────────────────────────
  const manejarRegistroConsulta = async (e) => {
    e.preventDefault();

    if (!idCitaSel || !diagnostico || !tratamiento) {
      return alert('Por favor, completa todos los campos obligatorios.');
    }

    setGuardando(true);
    try {
      const res = await fetch('http://localhost:5000/api/consultas/registrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_cita:     parseInt(idCitaSel),
          diagnostico: diagnostico.trim(),
          tratamiento: tratamiento.trim()
        })
      });

      const data = await res.json();

      if (res.ok) {
        alert(`✅ CONSULTA REGISTRADA EN POSTGRES\n\n${data.MESSAGE}`);
        // Refrescamos ambas listas
        setIdCitaSel(''); setDiagnostico(''); setTratamiento('');
        await cargarCitasPendientes();
        await cargarHistorial();
      } else {
        alert(`❌ ERROR:\n\n${data.MESSAGE}`);
      }
    } catch (err) {
      alert('Error de comunicación con el servidor Express.');
    } finally {
      setGuardando(false);
    }
  };

  // ────────────────────────────────────────────────────────
  // Filtro en tiempo real sobre el historial
  // ────────────────────────────────────────────────────────
  const historialFiltrado = historial.filter(h =>
    h.nombre_paciente?.toLowerCase().includes(filtroPaciente.toLowerCase()) ||
    h.codigo_ficha?.toLowerCase().includes(filtroPaciente.toLowerCase()) ||
    h.diagnostico?.toLowerCase().includes(filtroPaciente.toLowerCase())
  );

  // Cita seleccionada (para mostrar resumen)
  const citaDetalle = citasPendientes.find(c => c.id_cita === parseInt(idCitaSel));

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      {/* ── Encabezado ── */}
      <div className="card-header bg-info py-3 d-flex justify-content-between align-items-center">
        <h4 className="mb-0 fw-semibold text-dark">
          📁Consulta Médica 
        </h4>
        <span className="badge bg-dark px-3 py-2 fs-6">
          {rol === 'ADMINISTRADOR' ? '👑 Vista Global · Admin' : `🩺 Dr./Dra. ${usuario}`}
        </span>
      </div>

      <div className="card-body p-4 bg-body-tertiary">

        {/* ════════════════════════════════════════════════
            SECCIÓN 1: FORMULARIO DE REGISTRO
        ════════════════════════════════════════════════ */}
        {/* El administrador puede ver el historial pero no registra consultas */}
        {rol === 'MEDICO' && (
          <div className="card p-4 border-0 shadow-sm mb-4 bg-white">
            <h5 className="text-info border-bottom pb-2 mb-3 fw-bold">
              ✏️ Registrar Nueva Atención Médica
            </h5>

            <form onSubmit={manejarRegistroConsulta} className="row g-3">

              {/* Select de cita pendiente */}
              <div className="col-12">
                <label className="form-label fw-semibold small">
                  Seleccionar Ficha / Cita con Estado PENDIENTE *
                </label>
                <select
                  className="form-select form-select-sm"
                  value={idCitaSel}
                  onChange={(e) => setIdCitaSel(e.target.value)}
                >
                  <option value="">-- Seleccionar ficha asignada a mi agenda --</option>
                  {citasPendientes.length === 0 ? (
                    <option disabled>No tienes citas pendientes registradas</option>
                  ) : (
                    citasPendientes.map(c => (
                      <option key={c.id_cita} value={c.id_cita}>
                        [{c.codigo_ficha}] {c.nombre_paciente} · {new Date(c.fecha).toISOString().split('T')[0]} {c.hora_reserva?.substring(0, 5)}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Resumen de la cita seleccionada */}
              {citaDetalle && (
                <div className="col-12">
                  <div className="alert alert-info py-2 mb-0 small d-flex gap-3 flex-wrap">
                    <span>🧑‍⚕️ <strong>Paciente:</strong> {citaDetalle.nombre_paciente}</span>
                    <span>🪪 <strong>CI:</strong> {citaDetalle.ci_paciente}</span>
                    <span>🏥 <strong>Especialidad:</strong> {citaDetalle.nombre_especialidad}</span>
                    <span>📍 <strong>Sala:</strong> {citaDetalle.numero_sala || '—'}</span>
                  </div>
                </div>
              )}

              {/* Diagnóstico */}
              <div className="col-12">
                <label className="form-label fw-semibold small">
                  Diagnóstico Clínico (CIE-10) *
                </label>
                <textarea
                  className="form-control form-control-sm"
                  rows="2"
                  placeholder="ej. J00 – Rinofaringitis aguda (resfriado común)"
                  value={diagnostico}
                  onChange={(e) => setDiagnostico(e.target.value)}
                />
              </div>

              {/* Tratamiento / Receta */}
              <div className="col-12">
                <label className="form-label fw-semibold small">
                  Indicación Médica / Receta Farmacológica *
                </label>
                <textarea
                  className="form-control form-control-sm"
                  rows="2"
                  placeholder="ej. Paracetamol 500mg cada 8 hrs por 5 días. Reposo relativo."
                  value={tratamiento}
                  onChange={(e) => setTratamiento(e.target.value)}
                />
              </div>

              <div className="col-12 text-end mt-2">
                <button
                  type="submit"
                  className="btn btn-info fw-bold px-4 shadow-sm text-dark"
                  disabled={guardando}
                >
                  {guardando ? '⏳ Guardando...' : '💾 Registrar Consulta en Postgres'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Aviso para el administrador */}
        {rol === 'ADMINISTRADOR' && (
          <div className="alert alert-warning shadow-sm mb-4">
            <strong>👑 Modo Supervisión:</strong> Como Administrador tienes visibilidad total de todas las consultas
            registradas por cualquier médico del sistema.
          </div>
        )}

        {/* ════════════════════════════════════════════════
            SECCIÓN 2: TABLA HISTORIAL DE ATENDIDOS
        ════════════════════════════════════════════════ */}
        <div className="card p-4 border-0 shadow-sm bg-white">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3 flex-wrap gap-2">
            <h5 className="text-secondary fw-bold mb-0">
              {rol === 'ADMINISTRADOR'
                ? '📋 Historial Global de Consultas (Todos los Médicos)'
                : '📋 Mis Consultas Registradas'}
            </h5>

            {/* Buscador en tiempo real */}
            <div style={{ maxWidth: '320px', width: '100%' }}>
              <input
                type="text"
                className="form-control form-control-sm border-info"
                placeholder="🔍 Filtrar por paciente, ficha o diagnóstico"
                value={filtroPaciente}
                onChange={(e) => setFiltroPaciente(e.target.value)}
              />
            </div>
          </div>

          <div className="table-responsive">
            {cargandoHistorial ? (
              <div className="text-center py-4 text-muted">
                <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                Cargando historial ...
              </div>
            ) : (
              <table className="table table-hover table-striped align-middle small mb-0">
                <thead className="table-dark">
                  <tr>
                    <th className="ps-3">Ficha</th>
                    <th>Fecha</th>
                    <th>Paciente</th>
                    {/* Solo el admin ve la columna de médico */}
                    {rol === 'ADMINISTRADOR' && <th>Médico</th>}
                    <th>Especialidad</th>
                    <th>Diagnóstico (CIE-10)</th>
                    <th className="pe-3">Tratamiento / Receta</th>
                  </tr>
                </thead>
                <tbody>
                  {historialFiltrado.length === 0 ? (
                    <tr>
                      <td
                        colSpan={rol === 'ADMINISTRADOR' ? 7 : 6}
                        className="text-center text-muted py-4"
                      >
                        {historial.length === 0
                          ? 'No se encontraron consultas registradas en la base de datos.'
                          : 'Ningún resultado coincide con el filtro aplicado.'}
                      </td>
                    </tr>
                  ) : (
                    historialFiltrado.map((h) => (
                      <tr key={h.id_consulta}>
                        <td className="ps-3 font-monospace fw-bold text-primary">
                          {h.codigo_ficha}
                        </td>
                        <td className="font-monospace">{h.fecha}</td>
                        <td className="fw-semibold">{h.nombre_paciente}</td>
                        {rol === 'ADMINISTRADOR' && (
                          <td className="text-muted">{h.nombre_medico}</td>
                        )}
                        <td>
                          <span className="badge bg-light text-dark border">
                            {h.nombre_especialidad}
                          </span>
                        </td>
                        <td>
                          <span
                            className="font-monospace text-secondary-emphasis"
                            title={h.diagnostico}
                          >
                            {h.diagnostico?.length > 50
                              ? h.diagnostico.substring(0, 50) + '…'
                              : h.diagnostico}
                          </span>
                        </td>
                        <td className="pe-3 text-muted">
                          <em>
                            {h.tratamiento?.length > 60
                              ? h.tratamiento.substring(0, 60) + '…'
                              : h.tratamiento}
                          </em>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Contador de resultados */}
          {!cargandoHistorial && historial.length > 0 && (
            <div className="text-end text-muted small mt-2">
              Mostrando <strong>{historialFiltrado.length}</strong> de{' '}
              <strong>{historial.length}</strong> consultas
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default ConsultaMedica;