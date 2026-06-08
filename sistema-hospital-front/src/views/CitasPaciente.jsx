import { API_URL } from '../config';
import React, { useState, useEffect } from 'react';
import TicketCita from './TicketCita';

// ============================================================
// CitasPaciente — módulo exclusivo para rol PACIENTE
// El paciente puede AGENDAR una cita con su ID ya fijo (no elige paciente)
// No ve la tabla global de citas, solo su propio ticket al reservar.
// ============================================================
function CitasPaciente({ usuario }) {
  const [medicos, setMedicos]                   = useState([]);
  const [idMedicoSel, setIdMedicoSel]           = useState('');
  const [fechaCita, setFechaCita]               = useState('');
  const [horaCita, setHoraCita]                 = useState('');
  const [horasDisponibles, setHorasDisponibles] = useState([]);
  const [cargandoHoras, setCargandoHoras]       = useState(false);
  const [citaTicket, setCitaTicket]             = useState(null);
  const [idPaciente, setIdPaciente]             = useState(null);
  const [nombrePaciente, setNombrePaciente]     = useState('');

  // Al montar: cargar médicos y buscar el id_paciente del usuario logueado
  useEffect(() => {
    cargarMedicos();
    buscarIdPaciente();
  }, []);

  useEffect(() => {
    if (idMedicoSel && fechaCita) {
      cargarHorasDisponibles(idMedicoSel, fechaCita);
    } else {
      setHorasDisponibles([]);
      setHoraCita('');
    }
  }, [idMedicoSel, fechaCita]);

  const cargarMedicos = async () => {
    try {
      const res  = await fetch(`${API_URL}/medicos/lista`);
      const data = await res.json();
      if (res.ok) setMedicos(data);
    } catch (err) {
      console.error('Error cargando médicos:', err);
    }
  };

  // Busca el paciente cuyo username coincide con el usuario logueado
  const buscarIdPaciente = async () => {
    try {
      const tokenGuardado = localStorage.getItem('hospital_token');
      const res  = await fetch(`${API_URL}/pacientes/lista`, {
        headers: { 'Authorization': `Bearer ${tokenGuardado}` }
      });
      const data = await res.json();
      // El username del paciente es "paciente_<ci_limpio>"
      // Buscamos por el campo username que guardamos en el token
      if (res.ok && data.length > 0) {
        // Si el backend devuelve el id en el token, lo usamos directo
        const tokenGuardado2 = localStorage.getItem('hospital_token');
        const payload = JSON.parse(atob(tokenGuardado2.split('.')[1]));
        // Cargar lista completa para encontrar el paciente por id_usuario
        const res2  = await fetch(`${API_URL}/pacientes/lista-completa`, {
          headers: { 'Authorization': `Bearer ${tokenGuardado}` }
        });
        const data2 = await res2.json();
        // Buscar el paciente cuyo username coincide
        const miPaciente = data2.find(p => {
          const userGenerado = `paciente_${p.ci.replace(/[^a-zA-Z0-9]/g,'').toLowerCase()}`;
          return userGenerado === payload.user || payload.user === userGenerado;
        });
        if (miPaciente) {
          setIdPaciente(miPaciente.id_paciente);
          setNombrePaciente(`${miPaciente.nombre} ${miPaciente.apellido}`);
        }
      }
    } catch (err) {
      console.error('Error buscando paciente:', err);
    }
  };

  const cargarHorasDisponibles = async (idMedico, fecha) => {
    setCargandoHoras(true);
    setHoraCita('');
    try {
      const res  = await fetch(`${API_URL}/citas/horas-disponibles?id_medico=${idMedico}&fecha=${fecha}`);
      const data = await res.json();
      if (res.ok) setHorasDisponibles(data.horas || []);
    } catch (err) {
      console.error('Error cargando horas:', err);
    } finally {
      setCargandoHoras(false);
    }
  };

  const manejarReserva = async (e) => {
    e.preventDefault();

    if (!idPaciente) return alert('No se pudo identificar tu perfil de paciente. Contacta con recepción.');
    if (!idMedicoSel || !fechaCita || !horaCita) return alert('Por favor completa todos los campos.');

    const payload = {
      id_paciente: idPaciente,
      id_medico:   parseInt(idMedicoSel),
      fecha_cita:  fechaCita,
      hora_cita:   horaCita
    };

    try {
      const tokenGuardado = localStorage.getItem('hospital_token');
      const res  = await fetch(`${API_URL}/citas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}`
        },
        body: JSON.stringify(payload)
      });
      const resultado = await res.json();

      if (res.ok) {
        const medicoSel = medicos.find(m => m.id_medico === parseInt(idMedicoSel));
        setCitaTicket({
          codigo_ficha:        resultado.codigo_ficha,
          nombre_paciente:     nombrePaciente,
          ci_paciente:         '—',
          nombre_medico:       medicoSel ? `${medicoSel.apellido} ${medicoSel.nombre}` : '—',
          nombre_especialidad: medicoSel?.nombre_especialidad || '—',
          numero_sala:         resultado.numero_sala || '',
          fecha:               fechaCita,
          hora:                horaCita
        });
        setIdMedicoSel(''); setFechaCita(''); setHoraCita(''); setHorasDisponibles([]);
      } else {
        alert(`❌ ERROR:\n\n${resultado.MESSAGE}`);
      }
    } catch (err) {
      alert('Error crítico al conectar con el servidor.');
    }
  };

  return (
    <>
      <div className="card border border-light-subtle shadow-sm mb-5">
        <div className="card-header bg-success text-white py-3">
          <h4 className="mb-0 fw-semibold">📅 Reservar Cita Médica</h4>
        </div>
        <div className="card-body p-4 bg-body-tertiary">

          {/* Bienvenida personalizada */}
          <div className="alert alert-info mb-4 shadow-sm">
            👋 <strong>Bienvenido/a, {nombrePaciente || usuario}.</strong> Aquí puedes reservar tu cita médica.
            {!idPaciente && (
              <div className="text-warning mt-1 small">
                ⚠️ Cargando tu perfil... si este mensaje persiste, contacta con recepción.
              </div>
            )}
          </div>

          <div className="card p-4 border-0 shadow-sm bg-white" style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">Selecciona tu especialista y horario</h5>

            <form onSubmit={manejarReserva} className="row g-3">

              {/* Médico */}
              <div className="col-12">
                <label className="form-label fw-semibold small">Médico / Especialidad *</label>
                <select className="form-select form-select-sm" value={idMedicoSel} onChange={(e) => setIdMedicoSel(e.target.value)}>
                  <option value="">-- Seleccionar especialista --</option>
                  {medicos.map(m => (
                    <option key={m.id_medico} value={m.id_medico}>
                      {m.apellido} {m.nombre} — {m.nombre_especialidad}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fecha */}
              <div className="col-md-6">
                <label className="form-label fw-semibold small">Fecha de la Cita *</label>
                <input type="date" className="form-control form-control-sm"
                  value={fechaCita} onChange={(e) => setFechaCita(e.target.value)} />
              </div>

              {/* Hora disponible */}
              <div className="col-md-6">
                <label className="form-label fw-semibold small">Hora Disponible *</label>
                {cargandoHoras ? (
                  <div className="form-control form-control-sm bg-light text-muted d-flex align-items-center gap-2">
                    <span className="spinner-border spinner-border-sm"></span> Cargando horas...
                  </div>
                ) : (
                  <select className="form-select form-select-sm" value={horaCita}
                    onChange={(e) => setHoraCita(e.target.value)}
                    disabled={horasDisponibles.length === 0}>
                    {horasDisponibles.length === 0 ? (
                      <option value="">
                        {idMedicoSel && fechaCita ? '⚠️ Sin horas disponibles ese día' : '-- Selecciona médico y fecha --'}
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
                {horasDisponibles.length > 0 && (
                  <small className="text-success mt-1 d-block">✅ {horasDisponibles.length} hora(s) disponible(s)</small>
                )}
              </div>

              <div className="col-12 text-end mt-3">
                <button type="submit" className="btn btn-success fw-bold px-4 shadow-sm"
                  disabled={!idPaciente}>
                  🎟️ Confirmar Reserva
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {citaTicket && (
        <TicketCita cita={citaTicket} onCerrar={() => setCitaTicket(null)} />
      )}
    </>
  );
}

export default CitasPaciente;