import { API_URL } from '../config';
import React, { useState, useEffect } from 'react';

function Emergencias() {
  const [casosEmergencia, setCasosEmergencia] = useState([]);
  const [nombrePaciente, setNombrePaciente] = useState('');
  const [ciPaciente, setCiPaciente] = useState('');
  const [nivelTriage, setNivelTriage] = useState('VERDE');
  const [motivoIngreso, setMotivoIngreso] = useState('');
  const [esNN, setEsNN] = useState(false);

  useEffect(() => {
    cargarPizarraUrgencias();
  }, []);

  const cargarPizarraUrgencias = async () => {
    try {
      // 🛡️ Sacar carnet
      const tokenGuardado = localStorage.getItem('hospital_token');
      
      // ✅ Corregido — con token:
        const tokenGuardado = localStorage.getItem('hospital_token');
        const res = await fetch(`${API_URL}/emergencias/atender/${c.id_emergencia}`, { 
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${tokenGuardado}` }
        });
      const data = await res.json();
      if (res.ok) setCasosEmergencia(data);
    } catch (error) {
      console.error("Error en monitor de Triage:", error);
    }
  };
  const manejarCheckNN = (e) => {
    const checked = e.target.checked;
    setEsNN(checked);
    if (checked) {
      setNombrePaciente(`NN-DESCONOCIDO-${Math.floor(1000 + Math.random() * 9000)}`);
      setCiPaciente('NO DISPONE');
    } else {
      setNombrePaciente(''); setCiPaciente('');
    }
  };

  const manejarIngresoReal = async (e) => {
    e.preventDefault();
    if (!nombrePaciente || !motivoIngreso) return alert('Llene los campos obligatorios.');

    const payload = { 
      paciente: nombrePaciente, 
      ci: ciPaciente, 
      triage: nivelTriage, 
      motivo: motivoIngreso 
    };

    try {
      // 🛡️ Sacar carnet
      const tokenGuardado = localStorage.getItem('hospital_token');

      const res = await fetch(`${API_URL}/emergencias/registrar`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // 👈 Mostrar carnet al registrar
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        alert(`🚨 TRIAGE GUARDADO EN POSTGRES:\n\n${data.MESSAGE}`);
        cargarPizarraUrgencias();
        setNombrePaciente(''); setCiPaciente(''); setNivelTriage('VERDE'); setMotivoIngreso(''); setEsNN(false);
      } else {
        alert(`❌ ERROR DE REGISTRO:\n\n${data.MESSAGE}`);
      }
    } catch (error) {
      alert("Error conectando con Node.");
    }
  };

  const obtenerStyle = (t) => {
    if (t === 'ROJO') return 'bg-danger text-white fw-bold';
    if (t === 'AMARILLO') return 'bg-warning text-dark fw-bold';
    return 'bg-success text-white fw-bold';
  };

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-danger text-white py-3">
        <h4 className="mb-0 fw-semibold">🚨 Urgencias Médicas y Triage Crítico Real </h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">
        <div className="row g-4">
          <div className="col-lg-5">
            <div className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-danger border-bottom pb-2 mb-3 fw-bold">📋 Admisión Crítica de Guardia</h5>
              <div className="form-check form-switch mb-3 bg-light p-3 rounded border border-danger-subtle">
                <input className="form-check-input ms-0 me-2" type="checkbox" id="switchNN" checked={esNN} onChange={manejarCheckNN} />
                <label className="form-check-label fw-bold text-danger small" htmlFor="switchNN">⚠️ Activar Modo Protocolo NN</label>
              </div>
              <form onSubmit={manejarIngresoReal} className="row g-3">
                <div className="col-12">
                  <label className="form-label fw-semibold small">Nombre Completo / ID Temporal</label>
                  <input type="text" className="form-control form-control-sm" value={nombrePaciente} onChange={(e) => setNombrePaciente(e.target.value)} disabled={esNN} />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small">Cédula de Identidad</label>
                  <input type="text" className="form-control form-control-sm" value={ciPaciente} onChange={(e) => setCiPaciente(e.target.value)} disabled={esNN} />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small">Nivel de Triage</label>
                  <select className="form-select form-select-sm fw-bold text-uppercase" value={nivelTriage} onChange={(e) => setNivelTriage(e.target.value)}>
                    <option value="VERDE">🟢 VERDE (Urgencia Menor)</option>
                    <option value="AMARILLO">🟡 AMARILLO (Urgencia Mayor)</option>
                    <option value="ROJO">🔴 ROJO (Emergencia Vital - Shock Room)</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small">Motivo del Ingreso *</label>
                  <textarea className="form-control form-control-sm" rows="3" value={motivoIngreso} onChange={(e) => setMotivoIngreso(e.target.value)} placeholder="Síntomas iniciales..."></textarea>
                </div>
                <div className="col-12 mt-4">
                  <button type="submit" className="btn btn-danger w-100 fw-bold py-2">🚨 Registrar en Caja de Emergencia</button>
                </div>
              </form>
            </div>
          </div>
          <div className="col-lg-7">
            <div className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">📺 Monitor Activo </h5>
              <div className="table-responsive">
                <table className="table table-hover align-middle small mb-0">
                  <thead className="table-dark">
                    <tr>
                      <th className="text-center">Triage</th>
                      <th>Paciente</th>
                      <th>C.I.</th>
                      <th>Motivo</th>
                      <th>Ingreso</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  {/* REEMPLAZA TODO TU BLOQUE <tbody> POR ESTE EXACTO: */}
                    <tbody>
                    {casosEmergencia.map(c => (
                        <tr key={c.id_emergencia} className={c.triage === 'ROJO' ? 'table-danger' : ''}>
                        <td className="text-center" style={{ width: '110px' }}>
                            <span className={`badge px-2 py-2 w-100 rounded-1 ${obtenerStyle(c.triage)}`}>{c.triage}</span>
                        </td>
                        <td><span className="fw-bold">{c.paciente}</span></td>
                        <td className="text-muted font-monospace">{c.ci}</td>
                        <td>{c.motivo_ingreso}</td>
                        <td className="font-monospace small">{new Date(c.fecha_ingreso).toLocaleTimeString()}</td>
                        
                        {/* 📥 AQUÍ ESTÁ EL BOTÓN DE ALTA CONECTADO AL ENDPOINT DE NODE */}
                        <td>
                            <button 
                            type="button"
                            onClick={async () => {
                                if(confirm(`¿Confirmar el Alta Médica para el paciente: ${c.paciente}?`)) {
                                try {
                                    const res = await fetch(`${API_URL}/emergencias/atender/${c.id_emergencia}`, { 
                                    method: 'PUT' 
                                    });
                                    if(res.ok) {
                                    alert("🚑 Paciente dado de alta y liberado del Box de Urgencias.");
                                    cargarPizarraUrgencias(); // Refresca el monitor en tiempo real
                                    } else {
                                    alert("No se pudo procesar el alta en el servidor.");
                                    }
                                } catch (error) {
                                    alert("Error de comunicación con el backend.");
                                }
                                }
                            }}
                            className="btn btn-outline-danger btn-sm py-0 fw-bold"
                            >
                            ✅ Dar de Alta
                            </button>
                        </td>

                        </tr>
                    ))}
                    </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Emergencias;