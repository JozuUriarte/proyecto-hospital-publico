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

  // Cargar todos los datos dinámicos al iniciar la pestaña
  useEffect(() => {
    cargarCombosYTablero();
  }, []);

  const cargarCombosYTablero = async () => {
    try {
      // 1. Jalamos la agenda diaria de la vista SQL
      const resAgenda = await fetch('http://localhost:5000/api/agenda');
      const dataAgenda = await resAgenda.json();
      if (resAgenda.ok) setCitas(dataAgenda);

      // 2. Jalamos los pacientes para el select
      const resPac = await fetch('http://localhost:5000/api/pacientes/lista');
      const dataPac = await resPac.json();
      if (resPac.ok) setPacientes(dataPac);

      // 3. Jalamos los médicos para el select
      const resMed = await fetch('http://localhost:5000/api/medicos/lista');
      const dataMed = await resMed.json();
      if (resMed.ok) setMedicos(dataMed);

    } catch (error) {
      console.error("Error de sincronización con la API de Node:", error);
    }
  };

  // Guardar Cita REAL llamando a la función alfanumérica de Postgres
  const manejarReservaReal = async (e) => {
    e.preventDefault();

    if (!idPacienteSel || !idMedicoSel || !fechaCita) {
      return alert('Por favor, completa todos los campos requeridos.');
    }

    const payload = {
      id_paciente: parseInt(idPacienteSel),
      id_medico: parseInt(idMedicoSel),
      fecha_cita: fechaCita
    };

    try {
      const res = await fetch('http://localhost:5000/api/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const resultado = await res.json();

      if (res.ok) {
        alert(`🎉 ¡FICHA CONTRATADA EN POSTGRES!\n\nCódigo de Ficha Autogenerado: ${resultado.codigo_ficha}\nLa cita ha sido indexada en citas_medicas.`);
        // Refrescar el monitor de citas consumiendo la vista de nuevo
        cargarCombosYTablero();
        
        // Limpiar el formulario
        setIdPacienteSel(''); setIdMedicoSel(''); setFechaCita('');
      } else {
        // Atrapa excepciones (ej: si el médico no atiende ese día)
        alert(`❌ EXCEPCIÓN CONTROLADA (ROLLBACK):\n\n${resultado.MESSAGE}`);
      }
    } catch (error) {
      alert("Error crítico al enviar los datos al servidor Express.");
    }
  };

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-success text-white py-3">
        <h4 className="mb-0 fw-semibold">📅 Agenda de Citas Conectada a la Base de Datos (RF-03)</h4>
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

            <div className="col-12 text-end mt-4">
              <button type="submit" className="btn btn-success fw-bold px-4 shadow-sm">
                🎟️ Ejecutar Función y Generar Ficha
              </button>
            </div>
          </form>
        </div>

        {/* TABLA DE MONITOREO EN VIVO */}
        <div className="card p-4 border-0 shadow-sm bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">Tablero de Control Activo (`vista_agenda_diaria`)</h5>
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