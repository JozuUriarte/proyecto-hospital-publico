import React, { useState, useEffect } from 'react';

function Farmacia() {
  // Estados para las listas reales de la Base de Datos
  const [medicamentos, setMedicamentos] = useState([]);
  const [despachos, setDespachos] = useState([]);
  const [consultasPendientes, setConsultasPendientes] = useState([]); // 👈 Nueva lista de ayuda

  // Estados del Formulario de Despacho
  const [idConsulta, setIdConsulta] = useState('');
  const [idMedicamentoSel, setIdMedicamentoSel] = useState('');
  const [cantidadAEntregar, setCantidadAEntregar] = useState('');

  // Cargar datos en vivo al entrar a la pestaña
  useEffect(() => {
    sincronizarFarmacia();
  }, []);

  const sincronizarFarmacia = async () => {
    try {
      // 1. Cargar semáforo de stock desde la Vista SQL
      const resAlertas = await fetch('http://localhost:5000/api/farmacia/alertas');
      const dataAlertas = await resAlertas.json();
      if (resAlertas.ok) setMedicamentos(dataAlertas);

      // 2. Cargar historial de salidas reales de la tabla intermedia
      const resHistorial = await fetch('http://localhost:5000/api/farmacia/historial');
      const dataHistorial = await resHistorial.json();
      if (resHistorial.ok) setDespachos(dataHistorial);

      // 3. Cargar consultas pendientes de despacho desde la API
      const resPendientes = await fetch('http://localhost:5000/api/farmacia/pendientes');
      const dataPendientes = await resPendientes.json();
      if (resPendientes.ok) setConsultasPendientes(dataPendientes);

    } catch (error) {
      console.error("Error conectando los módulos de inventario con Node:", error);
    }
  };

  // Función para auto-llenar el formulario al hacer clic en una receta de la lista
  const seleccionarConsulta = (id) => {
    setIdConsulta(id);
  };

  // Confirmar despacho real a través de la API
  const manejarDespachoReal = async (e) => {
    e.preventDefault();

    if (!idConsulta || !idMedicamentoSel || !cantidadAEntregar) {
      return alert('Por favor, ingresa todos los campos para procesar la entrega.');
    }

    const payload = {
      id_consulta: parseInt(idConsulta),
      id_farmaceutico: 1, // Simula al farmacéutico Juan Pérez
      id_medicamento: parseInt(idMedicamentoSel),
      cantidad: parseInt(cantidadAEntregar)
    };

    try {
      const res = await fetch('http://localhost:5000/api/farmacia/despachar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const resultado = await res.json();

      if (res.ok) {
        alert(`🎉 ¡INVENTARIO ACTUALIZADO EN POSTGRES!\n\n${resultado.MESSAGE}`);
        sincronizarFarmacia(); // Refrescamos todo
        setIdConsulta(''); setIdMedicamentoSel(''); setCantidadAEntregar('');
      } else {
        alert(`❌ EXCEPCIÓN CONTROLADA (ROLLBACK):\n\n${resultado.MESSAGE}`);
      }
    } catch (error) {
      alert("Error crítico de comunicación con el servidor Express.");
    }
  };

  const obtenerBadgeStock = (estado) => {
    if (estado.includes('CRÍTICO')) return <span className="badge bg-danger p-2 w-100">CRÍTICO: SIN STOCK</span>;
    if (estado.includes('ADVERTENCIA')) return <span className="badge bg-warning text-dark p-2 w-100">ADVERTENCIA: STOCK BAJO</span>;
    return <span className="badge bg-success p-2 w-100">STOCK CORRECTO</span>;
  };

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-secondary text-white py-3">
        <h4 className="mb-0 fw-semibold">💊 Módulo de Farmacia Conectado a Postgres (RF-06)</h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">

        {/* 🔥 NUEVA SECCIÓN DE AYUDA: LISTA DE RECETAS EMITIDAS POR EL MÉDICO */}
        <div className="card p-4 border-0 shadow-sm mb-4 bg-white">
          <h5 className="text-primary border-bottom pb-2 mb-3 fw-bold">📋 Recetas Médicas Recientes en Espera</h5>
          <div className="table-responsive">
            <table className="table table-sm table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID Consulta</th>
                  <th>Paciente Asegurado</th>
                  <th>Diagnóstico</th>
                  <th>Medicamentos Prescritos</th>
                  <th className="text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {consultasPendientes.length > 0 ? (
                  consultasPendientes.map(c => (
                    <tr key={c.id_consulta}>
                      <td className="fw-bold text-secondary">#{c.id_consulta}</td>
                      <td className="fw-medium">{c.paciente}</td>
                      <td>{c.diagnostico}</td>
                      <td className="text-muted"><em>{c.tratamiento}</em></td>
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
                    <td colSpan="5" className="text-center text-muted py-2">No se encontraron consultas registradas en la base de datos.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECCIÓN ORIGINAL DE MANDOS EN DOS COLUMNAS */}
        <div className="row g-4">
          
          {/* COLUMNA IZQUIERDA: SEMÁFORO DESDE VISTA SQL */}
          <div className="col-lg-7">
            <div className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">📦 Control de Medicamentos (`vista_alertas_medicamentos`)</h5>
              <div className="table-responsive">
                <table className="table table-hover table-striped align-middle small mb-0">
                  <thead className="table-dark">
                    <tr>
                      <th>Medicamento / Insumo</th>
                      <th className="text-center">Stock Actual</th>
                      <th className="text-center">Mínimo</th>
                      <th>Vencimiento</th>
                      <th className="text-center">Estado Almacén</th>
                    </tr>
                  </thead>
                  <tbody>
                    {medicamentos.map(m => (
                      <tr key={m.id_medicamento}>
                        <td>
                          <strong className="text-dark">{m.nombre_comercial}</strong>
                          <br /><small className="text-muted">{m.componente}</small>
                        </td>
                        <td className="text-center fw-bold fs-6">{m.stock_actual}</td>
                        <td className="text-center text-muted">{m.stock_minimo}</td>
                        <td className="font-monospace">{new Date(m.fecha_vencimiento).toISOString().split('T')[0]}</td>
                        <td className="text-center">{obtenerBadgeStock(m.estado_inventario)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: DESPACHO TRANSACCIONAL */}
          <div className="col-lg-5">
            <div className="card p-4 border-0 shadow-sm h-100 bg-white">
              <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">🎟️ Registrar Salida / Entrega de Receta</h5>
              <form onSubmit={manejarDespachoReal} className="row g-3">
                
                <div className="col-12">
                  <label className="form-label fw-semibold small">ID Consulta Médica Relacionada *</label>
                  <input 
                    type="number" 
                    className="form-control form-control-sm bg-light fw-bold text-primary" 
                    placeholder="Haz clic en 'Cargar ID' arriba" 
                    value={idConsulta} 
                    onChange={(e) => setIdConsulta(e.target.value)} 
                  />
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small">Seleccionar Fármaco en Inventario *</label>
                  <select className="form-select form-select-sm" value={idMedicamentoSel} onChange={(e) => setIdMedicamentoSel(e.target.value)}>
                    <option value="">-- Buscar Medicamento --</option>
                    {medicamentos.map(m => (
                      <option key={m.id_medicamento} value={m.id_medicamento} disabled={m.stock_actual === 0}>
                        {m.nombre_comercial} (Dispo: {m.stock_actual})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small">Cantidad a Entregar *</label>
                  <input type="number" className="form-control form-control-sm" placeholder="ej. 5" value={cantidadAEntregar} onChange={(e) => setCantidadAEntregar(e.target.value)} />
                </div>

                <div className="col-12 mt-4">
                  <button type="submit" className="btn btn-secondary w-100 fw-bold py-2 shadow-sm">
                    🚀 Procesar con Transacción Atómica
                  </button>
                </div>
              </form>
            </div>
          </div>

        </div>

        {/* AUDITORÍA DE SALIDAS REALES */}
        <div className="card p-4 border-0 shadow-sm mt-4 bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">📋 Auditoría Física de Recetas Despachadas (Salidas de Almacén)</h5>
          <div className="table-responsive">
            <table className="table table-sm table-striped hover align-middle small mb-0">
              <thead className="table-secondary">
                <tr>
                  <th>ID Despacho</th>
                  <th>Consulta de Origen</th>
                  <th>Medicamento Suministrado</th>
                  <th className="text-center">Cantidad</th>
                  <th>Farmacéutico Validador</th>
                  <th>Fecha/Hora Movimiento</th>
                </tr>
              </thead>
              <tbody>
                {despachos.map(d => (
                  <tr key={d.id_despacho}>
                    <td className="fw-bold text-secondary">#00{d.id_despacho}</td>
                    <td className="fw-semibold text-primary">Consulta #{d.id_consulta}</td>
                    <td>{d.medicamento}</td>
                    <td className="text-center fw-bold text-danger">-{d.cantidad}</td>
                    <td>{d.farmaceutico}</td>
                    <td className="font-monospace text-muted">{d.fecha}</td>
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

export default Farmacia;