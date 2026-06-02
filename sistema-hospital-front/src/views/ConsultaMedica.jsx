import React, { useState, useEffect } from 'react';

function ConsultaMedica() {
  // Estados reales de la Base de Datos
  const [fichasPendientes, setFichasPendientes] = useState([]);
  const [consultasHistorial, setConsultasHistorial] = useState([]);

  // Estados del Formulario
  const [fichaSeleccionada, setFichaSeleccionada] = useState(null);
  const [diagnostico, setDiagnostico] = useState('');
  const [tratamiento, setTratamiento] = useState('');

  // Sincronizar cola de espera al cargar la pestaña
  useEffect(() => {
    cargarConsultorio();
  }, []);

  const cargarConsultorio = async () => {
    try {
      // 1. Jalamos las citas pendientes desde la vista SQL diaria
      const resAgenda = await fetch('http://localhost:5000/api/agenda');
      const dataAgenda = await resAgenda.json();
      if (resAgenda.ok) {
        // Filtramos solo las que siguen en estado 'PENDIENTE'
        const pendientes = dataAgenda.filter(c => c.estado_cita === 'PENDIENTE');
        setFichasPendientes(pendientes);
      }

      // 2. Jalamos las consultas ya concluidas (reutilizamos el endpoint de farmacia)
      const resHistorial = await fetch('http://localhost:5000/api/farmacia/pendientes');
      const dataHistorial = await resHistorial.json();
      if (resHistorial.ok) setConsultasHistorial(dataHistorial);

    } catch (error) {
      console.error("Error cargando el consultorio médico:", error);
    }
  };

  const abrirConsulta = (ficha) => {
    setFichaSeleccionada(ficha);
    setDiagnostico('');
    setTratamiento('');
  };

  // Guardar Atención Médica REAL en Postgres
  const manejarGuardarConsultaReal = async (e) => {
    e.preventDefault();

    if (!diagnostico || !tratamiento) {
      return alert('Por favor, redacte el Diagnóstico y el Tratamiento antes de cerrar la ficha.');
    }

    const payload = {
      id_cita: fichaSeleccionada.id_cita,
      diagnostico: diagnostico,
      tratamiento: tratamiento
    };

    try {
      const res = await fetch('http://localhost:5000/api/consultas/registrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const resultado = await res.json();

      if (res.ok) {
        alert(`🩺 ¡HISTORIAL ACTUALIZADO EN POSTGRES!\n\n${resultado.MESSAGE}`);
        setFichaSeleccionada(null);
        cargarConsultorio(); // Refrescamos la fila y el historial
      } else {
        alert(`❌ ERROR EN LA BASE DE DATOS:\n\n${resultado.MESSAGE}`);
      }
    } catch (error) {
      alert("Error de comunicación con el servidor Node.js");
    }
  };

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-info text-dark py-3">
        <h4 className="mb-0 fw-semibold">📁 Módulo de Consulta Médica e Historial Clínico Real (RF-05)</h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">

        <div className="row g-4">
          {/* COLA DE ESPERA EN EL PASILLO */}
          <div className="col-lg-4">
            <div className="card p-3 border-0 shadow-sm bg-white h-100">
              <h6 className="text-uppercase text-muted fw-bold border-bottom pb-2 mb-3">🚶 Pacientes en Espera de Llamado</h6>
              {fichasPendientes.length === 0 ? (
                <div className="alert alert-success small mb-0">No hay pacientes con fichas pendientes en este momento. Genera una en la pestaña 'Agenda Citas'.</div>
              ) : (
                <div className="list-group">
                  {fichasPendientes.map(f => (
                    <button 
                      key={f.id_cita}
                      onClick={() => abrirConsulta(f)}
                      className={`list-group-item list-group-item-action p-3 border-light-subtle ${fichaSeleccionada?.id_cita === f.id_cita ? 'active' : ''}`}
                    >
                      <div className="d-flex w-100 justify-content-between align-items-center mb-1">
                        <span className="font-monospace fw-bold">{f.codigo_ficha}</span>
                        <small className={fichaSeleccionada?.id_cita === f.id_cita ? 'text-white' : 'text-primary fw-medium'}>{f.nombre_especialidad}</small>
                      </div>
                      <h6 className="mb-1 fw-semibold">{f.nombre_paciente}</h6>
                      <small className="d-block small opacity-75">Sala: {f.numero_sala} | Med: {f.nombre_medico}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ESCRITORIO DEL DOCTOR */}
          <div className="col-lg-8">
            <div className="card p-4 border-0 shadow-sm bg-white h-100">
              <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">📝 Hoja de Evolución Clínica y Prescripción</h5>
              
              {fichaSeleccionada ? (
                <form onSubmit={manejarGuardarConsultaReal} className="row g-3">
                  <div className="col-12 bg-light p-3 rounded border mb-2">
                    <span className="badge bg-primary font-monospace mb-2">{fichaSeleccionada.codigo_ficha}</span>
                    <h5 className="mb-1 fw-bold text-dark">{fichaSeleccionada.nombre_paciente}</h5>
                    <p className="mb-0 text-muted small">CI: <strong>{fichaSeleccionada.ci_paciente}</strong> | Destino: <em>{fichaSeleccionada.nombre_especialidad} — Sala {fichaSeleccionada.numero_sala}</em></p>
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold small">Diagnóstico Médico (Observaciones) *</label>
                    <textarea className="form-control form-control-sm font-monospace" rows="3" placeholder="ej. Paciente presenta amigdalitis eritematosa aguda..." value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)}></textarea>
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold small">Tratamiento / Receta de Medicamentos *</label>
                    <textarea className="form-control form-control-sm font-monospace" rows="3" placeholder="ej. Amoxicilina 500mg cada 8 horas por 7 días..." value={tratamiento} onChange={(e) => setTratamiento(e.target.value)}></textarea>
                  </div>

                  <div className="col-12 text-end mt-3">
                    <button type="submit" className="btn btn-info text-dark fw-bold px-4 shadow-sm">
                      💾 Ejecutar CALL y Cerrar Consulta
                    </button>
                  </div>
                </form>
              ) : (
                <div className="d-flex flex-column align-items-center justify-content-center text-muted py-5 h-100">
                  <span className="display-4">🩺</span>
                  <p className="mt-2 mb-0 small text-center">Selecciona una ficha de la fila de la izquierda para abrir la consulta real en la base de datos.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* HISTORIAL INFERIOR DE AYUDA */}
        <div className="card p-4 border-0 shadow-sm mt-4 bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">📜 Historial Clínico de Atenciones Digitalizadas Recientes</h5>
          <div className="table-responsive">
            <table className="table table-sm table-striped align-middle small mb-0">
              <thead className="table-secondary">
                <tr>
                  <th>ID Consulta</th>
                  <th>Paciente Asegurado</th>
                  <th>Diagnóstico Clínico Emitido</th>
                  <th>Tratamiento / Receta Generada</th>
                </tr>
              </thead>
              <tbody>
                {consultasHistorial.map(c => (
                  <tr key={c.id_consulta}>
                    <td className="fw-bold text-success">#00{c.id_consulta}</td>
                    <td className="fw-semibold">{c.paciente}</td>
                    <td>{c.diagnostico}</td>
                    <td className="text-muted">{c.tratamiento}</td>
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

export default ConsultaMedica;