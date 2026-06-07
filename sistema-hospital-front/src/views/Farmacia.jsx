import React, { useState, useEffect } from 'react';
import CrudMedicamentos from './CrudMedicamentos';

function Farmacia() {
  // ========== ESTADOS ==========
  const [medicamentos, setMedicamentos] = useState([]);
  const [despachos, setDespachos] = useState([]);
  const [consultasPendientes, setConsultasPendientes] = useState([]);
  const [cargando, setCargando] = useState(true);

  // Estados del formulario de despacho
  const [idConsulta, setIdConsulta] = useState('');
  const [idMedicamentoSel, setIdMedicamentoSel] = useState('');
  const [cantidadAEntregar, setCantidadAEntregar] = useState('');

  // ========== FUNCIÓN PARA OBTENER BADGE DE STOCK ==========
  const obtenerBadgeStock = (estado) => {
    if (estado === 'CRITICO') return <span className="badge bg-danger">🔴 CRÍTICO</span>;
    if (estado === 'BAJO') return <span className="badge bg-warning text-dark">🟡 STOCK BAJO</span>;
    return <span className="badge bg-success">🟢 NORMAL</span>;
  };

  // ========== CARGAR TODOS LOS DATOS ==========
  const sincronizarFarmacia = async () => {
    setCargando(true);
    try {
      const tokenGuardado = localStorage.getItem('hospital_token');

      // 1. Alertas de stock (semáforo)
      const resAlertas = await fetch('http://localhost:5000/api/farmacia/alertas', {
        headers: { 'Authorization': `Bearer ${tokenGuardado}` }
      });
      const dataAlertas = await resAlertas.json();
      if (resAlertas.ok) setMedicamentos(dataAlertas);

      // 2. Historial de despachos
      const resHistorial = await fetch('http://localhost:5000/api/farmacia/historial', {
        headers: { 'Authorization': `Bearer ${tokenGuardado}` }
      });
      const dataHistorial = await resHistorial.json();
      if (resHistorial.ok) setDespachos(dataHistorial);

      // 3. Consultas pendientes (recetas)
      const resPendientes = await fetch('http://localhost:5000/api/farmacia/pendientes', {
        headers: { 'Authorization': `Bearer ${tokenGuardado}` }
      });
      const dataPendientes = await resPendientes.json();
      if (resPendientes.ok) setConsultasPendientes(dataPendientes);

    } catch (error) {
      console.error("Error conectando con Node:", error);
    } finally {
      setCargando(false);
    }
  };

  // Cargar datos al montar el componente
  useEffect(() => {
    sincronizarFarmacia();
  }, []);

  // ========== SELECCIONAR CONSULTA (carga el ID en el input) ==========
  const seleccionarConsulta = (id) => {
    setIdConsulta(id);
    // Scroll suave al formulario
    document.getElementById('form-despacho')?.scrollIntoView({ behavior: 'smooth' });
  };

  // ========== DESPACHAR RECETA ==========
  const manejarDespachoReal = async (e) => {
    e.preventDefault();

    if (!idConsulta || !idMedicamentoSel || !cantidadAEntregar) {
      return alert('Por favor, completa todos los campos para procesar la entrega.');
    }

    const payload = {
      id_consulta: parseInt(idConsulta),
      id_farmaceutico: 1, // ID fijo de farmacéutico
      id_medicamento: parseInt(idMedicamentoSel),
      cantidad: parseInt(cantidadAEntregar)
    };

    try {
      const tokenGuardado = localStorage.getItem('hospital_token');

      const res = await fetch('http://localhost:5000/api/farmacia/despachar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}`
        },
        body: JSON.stringify(payload)
      });

      const resultado = await res.json();

      if (res.ok) {
        alert(`🎉 ¡DESPACHO EXITOSO!\n\n${resultado.MESSAGE}`);
        // Refrescar todo
        sincronizarFarmacia();
        // Limpiar formulario
        setIdConsulta('');
        setIdMedicamentoSel('');
        setCantidadAEntregar('');
      } else {
        alert(`❌ ERROR:\n\n${resultado.MESSAGE}`);
      }
    } catch (error) {
      alert("Error de comunicación con el servidor.");
    }
  };

  // ========== RENDER ==========
  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-secondary text-white py-3">
        <h4 className="mb-0 fw-semibold">💊 Farmacia - Gestión de Medicamentos</h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">

        {/* SECCIÓN: RECETAS MÉDICAS EN ESPERA */}
        <div className="card p-4 border-0 shadow-sm mb-4 bg-white">
          <h5 className="text-primary border-bottom pb-2 mb-3 fw-bold">📋 Recetas Médicas Recientes en Espera</h5>
          <div className="table-responsive">
            <table className="table table-sm table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID Consulta</th>
                  <th>Paciente</th>
                  <th>Diagnóstico</th>
                  <th>Tratamiento Prescrito</th>
                  <th className="text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan="5" className="text-center text-muted py-3">
                      <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                      Cargando...
                    </td>
                  </tr>
                ) : consultasPendientes.length > 0 ? (
                  consultasPendientes.map(c => (
                    <tr key={c.id_consulta}>
                      <td className="fw-bold text-secondary">#{c.id_consulta}</td>
                      <td className="fw-medium">{c.paciente}</td>
                      <td>{c.diagnostico?.substring(0, 50)}...</td>
                      <td className="text-muted"><em>{c.tratamiento?.substring(0, 50)}...</em></td>
                      <td className="text-center">
                        <button
                          type="button"
                          onClick={() => seleccionarConsulta(c.id_consulta)}
                          className="btn btn-outline-primary btn-sm fw-bold px-2 py-0"
                        >
                          📥 Cargar ID
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="text-center text-muted py-3">
                      No hay consultas pendientes de despacho.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECCIÓN: DOS COLUMNAS - SEMÁFORO + DESPACHO */}
        <div className="row g-4">

          {/* COLUMNA IZQUIERDA: SEMÁFORO DE STOCK */}
          <div className="col-lg-7">
            <div className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">📦 Control de Inventario (Semáforo)</h5>
              <div className="table-responsive">
                <table className="table table-hover table-striped align-middle small mb-0">
                  <thead className="table-dark">
                    <tr>
                      <th>Medicamento</th>
                      <th className="text-center">Stock Actual</th>
                      <th className="text-center">Stock Mínimo</th>
                      <th>Vencimiento</th>
                      <th className="text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cargando ? (
                      <tr>
                        <td colSpan="5" className="text-center text-muted py-3">
                          <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                          Cargando inventario...
                        </td>
                      </tr>
                    ) : medicamentos.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="text-center text-muted py-3">
                          No hay medicamentos registrados.
                        </td>
                      </tr>
                    ) : (
                      medicamentos.map(m => (
                        <tr key={m.id_medicamento}>
                          <td>
                            <strong>{m.nombre_comercial}</strong>
                            <br /><small className="text-muted">{m.componente}</small>
                          </td>
                          <td className="text-center fw-bold fs-6">{m.stock_actual}</td>
                          <td className="text-center text-muted">{m.stock_minimo}</td>
                          <td className="font-monospace">{m.fecha_vencimiento}</td>
                          <td className="text-center">{obtenerBadgeStock(m.estado_inventario)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: FORMULARIO DE DESPACHO */}
          <div className="col-lg-5">
            <div id="form-despacho" className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">🎟️ Registrar Salida / Entrega</h5>
              <form onSubmit={manejarDespachoReal} className="row g-3">

                <div className="col-12">
                  <label className="form-label fw-semibold small">ID Consulta Médica *</label>
                  <input
                    type="number"
                    className="form-control form-control-sm bg-light fw-bold text-primary"
                    placeholder="Ej. 5"
                    value={idConsulta}
                    onChange={(e) => setIdConsulta(e.target.value)}
                  />
                  <small className="text-muted">Haz clic en "Cargar ID" desde la tabla de recetas</small>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small">Seleccionar Medicamento *</label>
                  <select
                    className="form-select form-select-sm"
                    value={idMedicamentoSel}
                    onChange={(e) => setIdMedicamentoSel(e.target.value)}
                  >
                    <option value="">-- Seleccionar --</option>
                    {medicamentos.map(m => (
                      <option
                        key={m.id_medicamento}
                        value={m.id_medicamento}
                        disabled={m.stock_actual === 0}
                      >
                        {m.nombre_comercial} (Stock: {m.stock_actual})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small">Cantidad a Entregar *</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder="Ej. 5"
                    value={cantidadAEntregar}
                    onChange={(e) => setCantidadAEntregar(e.target.value)}
                  />
                </div>

                <div className="col-12 mt-4">
                  <button type="submit" className="btn btn-secondary w-100 fw-bold py-2 shadow-sm">
                    🚀 Procesar Despacho
                  </button>
                </div>
              </form>
            </div>
          </div>

        </div>

        {/* SECCIÓN: AUDITORÍA DE DESPACHOS */}
        <div className="card p-4 border-0 shadow-sm mt-4 bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">📋 Auditoría de Recetas Despachadas</h5>
          <div className="table-responsive">
            <table className="table table-sm table-striped align-middle small mb-0">
              <thead className="table-secondary">
                <tr>
                  <th>ID Despacho</th>
                  <th>Consulta</th>
                  <th>Medicamento</th>
                  <th className="text-center">Cantidad</th>
                  <th>Farmacéutico</th>
                  <th>Fecha/Hora</th>
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan="6" className="text-center text-muted py-3">Cargando historial...</td>
                  </tr>
                ) : despachos.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center text-muted py-3">No hay despachos registrados.</td>
                  </tr>
                ) : (
                  despachos.map(d => (
                    <tr key={d.id_despacho}>
                      <td className="fw-bold text-secondary">#{d.id_despacho}</td>
                      <td className="fw-semibold text-primary">Consulta #{d.id_consulta}</td>
                      <td>{d.medicamento}</td>
                      <td className="text-center fw-bold text-danger">-{d.cantidad}</td>
                      <td>{d.farmaceutico}</td>
                      <td className="font-monospace text-muted">{d.fecha}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* CRUD de Medicamentos (componente independiente) */}
      <CrudMedicamentos />
    </div>
  );
}

export default Farmacia;