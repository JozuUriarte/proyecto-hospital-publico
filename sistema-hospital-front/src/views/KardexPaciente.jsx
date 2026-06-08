import { API_URL } from '../config';
import React, { useState } from 'react';

function KardexPaciente() {
  // 👇 ESTAS SON LAS LÍNEAS QUE FALTABAN (Los estados de React)
  const [ciBuscar, setCiBuscar] = useState('');
  const [historiaClinica, setHistoriaClinica] = useState([]);

  const manejarBusquedaKardex = async (e) => {
    e.preventDefault();
    if (!ciBuscar) return alert('Por favor, introduce la Cédula de Identidad del asegurado.');

    try {
      // 👇 1. Sacamos el carnet de la caja fuerte del navegador
      const tokenGuardado = localStorage.getItem('hospital_token');

      // 👇 2. Hacemos la petición GET mostrando el carnet en los headers
      const res = await fetch(`${API_URL}/pacientes/kardex/${ciBuscar}`, {
        headers: {
          'Authorization': `Bearer ${tokenGuardado}` // <--- El guardia lo verifica
        }
      });
      
      const data = await res.json();
      if (res.ok) {
        setHistoriaClinica(data);
        if (data.length === 0) alert('Aviso: El paciente no cuenta con consultas registradas aún.');
      } else {
        alert(`❌ ERROR:\n\n${data.MESSAGE}`);
      }
    } catch (error) { 
      alert('Error consultando el kárdex.'); 
    }
  };

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-primary text-white py-3">
        <h4 className="mb-0 fw-semibold">📜 Kárdex Clínico Integral y Línea de Tiempo del Paciente</h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">
        
        {/* BUSCADOR */}
        <div className="card p-3 border-0 shadow-sm mb-4 bg-white">
          <form onSubmit={manejarBusquedaKardex} className="row g-2 align-items-end">
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Introducir C.I. del Paciente Asegurado</label>
              <input type="text" className="form-control form-control-sm border-primary" placeholder="ej. 9102431-LP" value={ciBuscar} onChange={(e) => setCiBuscar(e.target.value)} />
            </div>
            <div className="col-md-2">
              <button type="submit" className="btn btn-primary btn-sm w-100 fw-bold">🔍 Extraer Historial</button>
            </div>
          </form>
        </div>

        {/* LÍNEA DE TIEMPO / ANTECEDENTES */}
        <div className="card p-4 border-0 shadow-sm bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">⏳ Evolución Cronológica de Atenciones</h5>
          {historiaClinica.length === 0 ? (
            <p className="text-muted small mb-0">Introduce un documento de identidad para jalar la ficha clínica única .</p>
          ) : (
            <div className="position-relative ps-3 border-start border-2 border-primary-subtle">
              {historiaClinica.map((h, i) => (
                <div key={h.id_consulta} className="mb-4 position-relative">
                  <div className="position-absolute bg-primary rounded-circle" style={{ width: '12px', height: '12px', left: '-20px', top: '6px' }}></div>
                  <div className="bg-light p-3 rounded border border-light-subtle shadow-sm">
                    <span className="badge bg-secondary font-monospace float-end">{new Date(h.fecha).toISOString().split('T')[0]}</span>
                    <h6 className="fw-bold text-primary mb-1">Especialidad: {h.nombre_especialidad}</h6>
                    <p className="mb-2 text-muted small">Atendido por: <strong>{h.medico}</strong></p>
                    <div className="row g-2 pt-2 border-top">
                      <div className="col-md-6">
                        <small className="d-block fw-bold text-dark">📋 Diagnóstico Clínico (CIE-10):</small>
                        <span className="small text-secondary-emphasis font-monospace">{h.diagnostico}</span>
                      </div>
                      <div className="col-md-6">
                        <small className="d-block fw-bold text-dark">💊 Indicación / Receta Despachada:</small>
                        <span className="small text-muted font-monospace">{h.tratamiento}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default KardexPaciente;