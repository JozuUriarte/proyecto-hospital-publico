import React, { useState, useEffect } from 'react';

// ============================================================
// CRUD de Medicamentos — componente independiente
// Se importa dentro de Farmacia.jsx y se coloca donde quieras
// ============================================================
function CrudMedicamentos() {
  const [medicamentos, setMedicamentos] = useState([]);
  const [cargando, setCargando]         = useState(true);

  // ── Formulario nuevo medicamento ─────────────────────────
  const [mostrarFormNuevo, setMostrarFormNuevo] = useState(false);
  const [nuevoNombre, setNuevoNombre]           = useState('');
  const [nuevoComponente, setNuevoComponente]   = useState('');
  const [nuevoStock, setNuevoStock]             = useState('');
  const [nuevoMinimo, setNuevoMinimo]           = useState('');
  const [nuevoVencimiento, setNuevoVencimiento] = useState('');

  // ── Modal edición ─────────────────────────────────────────
  const [medEditando, setMedEditando]     = useState(null);
  const [editNombre, setEditNombre]       = useState('');
  const [editComponente, setEditComponente] = useState('');
  const [editStock, setEditStock]         = useState('');
  const [editMinimo, setEditMinimo]       = useState('');
  const [editVencimiento, setEditVencimiento] = useState('');

  // ── Modal reposición ──────────────────────────────────────
  const [medReponiendo, setMedReponiendo]   = useState(null);
  const [cantidadReponer, setCantidadReponer] = useState('');

  useEffect(() => { cargarMedicamentos(); }, []);

  // ── GET: Lista completa desde Postgres ───────────────────
  const cargarMedicamentos = async () => {
  setCargando(true);
  try {
    const tokenGuardado = localStorage.getItem('hospital_token');
    const res = await fetch('http://localhost:5000/api/medicamentos/lista', {
      headers: { 'Authorization': `Bearer ${tokenGuardado}` }
    });
    const data = await res.json();
    if (res.ok) setMedicamentos(data);
  } catch (err) {
    console.error('Error cargando medicamentos:', err);
  } finally {
    setCargando(false);
  }
};

  // ── POST: Crear nuevo medicamento ────────────────────────
  const manejarCrear = async (e) => {
    e.preventDefault();
    if (!nuevoNombre || !nuevoComponente || !nuevoStock || !nuevoMinimo || !nuevoVencimiento) {
      return alert('Todos los campos son obligatorios.');
    }
    try {
      const tokenGuardado = localStorage.getItem('hospital_token'); // 🛡️
      const res = await fetch('http://localhost:5000/api/medicamentos', {
        method:  'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // 🛡️
        },
        body:    JSON.stringify({
          nombre_comercial:  nuevoNombre,
          componente:        nuevoComponente,
          stock_actual:      parseInt(nuevoStock),
          stock_minimo:      parseInt(nuevoMinimo),
          fecha_vencimiento: nuevoVencimiento
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ ${data.MESSAGE}`);
        setMostrarFormNuevo(false);
        setNuevoNombre(''); setNuevoComponente('');
        setNuevoStock(''); setNuevoMinimo(''); setNuevoVencimiento('');
        cargarMedicamentos();
      } else {
        alert(`❌ ${data.MESSAGE}`);
      }
    } catch { alert('Error de conexión con el servidor.'); }
  };

  // ── PUT: Editar medicamento completo ─────────────────────
  const manejarEditar = async (e) => {
    e.preventDefault();
    try {
      const tokenGuardado = localStorage.getItem('hospital_token'); // 🛡️
      const res = await fetch(`http://localhost:5000/api/medicamentos/editar/${medEditando.id_medicamento}`, {
        method:  'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // 🛡️
        },
        body:    JSON.stringify({
          nombre_comercial:  editNombre,
          componente:        editComponente,
          stock_actual:      parseInt(editStock),
          stock_minimo:      parseInt(editMinimo),
          fecha_vencimiento: editVencimiento
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ ${data.MESSAGE}`);
        setMedEditando(null);
        cargarMedicamentos();
      } else {
        alert(`❌ ${data.MESSAGE}`);
      }
    } catch { alert('Error de conexión con el servidor.'); }
  };

  // ── PATCH: Reponer / sumar stock ─────────────────────────
  const manejarReposicion = async (e) => {
    e.preventDefault();
    if (!cantidadReponer || parseInt(cantidadReponer) <= 0) {
      return alert('Ingresa una cantidad válida mayor a 0.');
    }
    try {
      const tokenGuardado = localStorage.getItem('hospital_token'); // 🛡️
      const res = await fetch(`http://localhost:5000/api/medicamentos/reponer/${medReponiendo.id_medicamento}`, {
        method:  'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // 🛡️
        },
        body:    JSON.stringify({ cantidad_reponer: parseInt(cantidadReponer) })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ ${data.MESSAGE}`);
        setMedReponiendo(null); setCantidadReponer('');
        cargarMedicamentos();
      } else {
        alert(`❌ ${data.MESSAGE}`);
      }
    } catch { alert('Error de conexión con el servidor.'); }
  };

  // ── DELETE: Eliminar medicamento ─────────────────────────
  const manejarEliminar = async (med) => {
    if (!confirm(`¿Eliminar "${med.nombre_comercial}" del inventario?\nEsta acción no se puede deshacer.`)) return;
    try {
      const tokenGuardado = localStorage.getItem('hospital_token'); // 🛡️
      const res  = await fetch(`http://localhost:5000/api/medicamentos/${med.id_medicamento}`, { 
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${tokenGuardado}` } // 🛡️
      });
      const data = await res.json();
      alert(res.ok ? `✅ ${data.MESSAGE}` : `❌ ${data.MESSAGE}`);
      cargarMedicamentos();
    } catch { alert('Error de conexión con el servidor.'); }
  };
  return (
    <>
      <div className="card p-4 border-0 shadow-sm bg-white mt-4">

        {/* Encabezado con botón de nuevo */}
        <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
          <h5 className="text-secondary fw-bold mb-0">
            🗂️ Gestión de Inventario de Medicamentos (CRUD)
          </h5>
          <button
            type="button"
            className={`btn btn-sm fw-bold px-3 ${mostrarFormNuevo ? 'btn-outline-secondary' : 'btn-success'}`}
            onClick={() => setMostrarFormNuevo(!mostrarFormNuevo)}
          >
            {mostrarFormNuevo ? '✕ Cancelar' : '＋ Nuevo Medicamento'}
          </button>
        </div>

        {/* ── Formulario nuevo medicamento (colapsable) ── */}
        {mostrarFormNuevo && (
          <form onSubmit={manejarCrear} className="row g-2 mb-4 p-3 bg-success bg-opacity-10 rounded border border-success-subtle">
            <h6 className="col-12 fw-bold text-success mb-1">Registrar Nuevo Medicamento en Almacén</h6>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">Nombre Comercial *</label>
              <input type="text" className="form-control form-control-sm"
                placeholder="ej. Amoxicilina 500mg"
                value={nuevoNombre} onChange={e => setNuevoNombre(e.target.value)} />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Componente Activo *</label>
              <input type="text" className="form-control form-control-sm"
                placeholder="ej. Amoxicilina trihidrato"
                value={nuevoComponente} onChange={e => setNuevoComponente(e.target.value)} />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Fecha de Vencimiento *</label>
              <input type="date" className="form-control form-control-sm"
                value={nuevoVencimiento} onChange={e => setNuevoVencimiento(e.target.value)} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold">Stock Inicial *</label>
              <input type="number" className="form-control form-control-sm"
                placeholder="ej. 100"
                value={nuevoStock} onChange={e => setNuevoStock(e.target.value)} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold">Stock Mínimo *</label>
              <input type="number" className="form-control form-control-sm"
                placeholder="ej. 20"
                value={nuevoMinimo} onChange={e => setNuevoMinimo(e.target.value)} />
            </div>
            <div className="col-md-6 d-flex align-items-end">
              <button type="submit" className="btn btn-success btn-sm w-100 fw-bold py-2">
                💾 Guardar en Postgres
              </button>
            </div>
          </form>
        )}

        {/* ── Tabla de inventario ── */}
        {cargando ? (
          <div className="text-center py-4 text-muted">
            <div className="spinner-border spinner-border-sm me-2" role="status"></div>
            Cargando inventario desde Postgres...
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover table-striped align-middle small mb-0">
              <thead className="table-dark">
                <tr>
                  <th>ID</th>
                  <th>Medicamento / Componente</th>
                  <th className="text-center">Stock Actual</th>
                  <th className="text-center">Stock Mín.</th>
                  <th>Vencimiento</th>
                  <th className="text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {medicamentos.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center text-muted py-3">
                      No hay medicamentos registrados.
                    </td>
                  </tr>
                ) : (
                  medicamentos.map(m => (
                    <tr key={m.id_medicamento}
                        className={m.stock_actual <= m.stock_minimo ? 'table-warning' : ''}>
                      <td className="fw-bold text-secondary font-monospace">#{m.id_medicamento}</td>
                      <td>
                        <strong>{m.nombre_comercial}</strong>
                        <br />
                        <small className="text-muted">{m.componente}</small>
                      </td>
                      <td className="text-center">
                        <span className={`fw-bold fs-6 ${m.stock_actual <= m.stock_minimo ? 'text-danger' : 'text-success'}`}>
                          {m.stock_actual}
                        </span>
                      </td>
                      <td className="text-center text-muted">{m.stock_minimo}</td>
                      <td className="font-monospace">{m.fecha_vencimiento}</td>
                      <td className="text-center">
                        <div className="d-flex gap-1 justify-content-center">
                          {/* Reponer stock */}
                          <button
                            type="button"
                            className="btn btn-outline-success btn-sm py-0 px-2 fw-bold"
                            title="Reponer stock"
                            onClick={() => { setMedReponiendo(m); setCantidadReponer(''); }}
                          >
                            ＋ Stock
                          </button>
                          {/* Editar */}
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm py-0 px-2 fw-bold"
                            title="Editar medicamento"
                            onClick={() => abrirEdicion(m)}
                          >
                            ✏️ Editar
                          </button>
                          {/* Eliminar */}
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm py-0 px-2 fw-bold"
                            title="Eliminar medicamento"
                            onClick={() => manejarEliminar(m)}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Contador */}
        {!cargando && medicamentos.length > 0 && (
          <div className="text-end text-muted small mt-2">
            Total: <strong>{medicamentos.length}</strong> medicamentos en almacén ·
            <span className="text-danger ms-1">
              {medicamentos.filter(m => m.stock_actual <= m.stock_minimo).length} con stock bajo
            </span>
          </div>
        )}
      </div>

      {/* ════════════ MODAL: EDITAR MEDICAMENTO ════════════ */}
      {medEditando && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-primary text-white">
                <h5 className="modal-title fw-bold">✏️ Editar: {medEditando.nombre_comercial}</h5>
                <button type="button" className="btn-close btn-close-white"
                  onClick={() => setMedEditando(null)} />
              </div>
              <form onSubmit={manejarEditar}>
                <div className="modal-body row g-3 p-4">
                  <div className="col-6">
                    <label className="form-label small fw-semibold">Nombre Comercial</label>
                    <input type="text" className="form-control form-control-sm"
                      value={editNombre} onChange={e => setEditNombre(e.target.value)} />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold">Componente Activo</label>
                    <input type="text" className="form-control form-control-sm"
                      value={editComponente} onChange={e => setEditComponente(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label className="form-label small fw-semibold">Stock Actual</label>
                    <input type="number" className="form-control form-control-sm"
                      value={editStock} onChange={e => setEditStock(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label className="form-label small fw-semibold">Stock Mínimo</label>
                    <input type="number" className="form-control form-control-sm"
                      value={editMinimo} onChange={e => setEditMinimo(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label className="form-label small fw-semibold">Vencimiento</label>
                    <input type="date" className="form-control form-control-sm"
                      value={editVencimiento} onChange={e => setEditVencimiento(e.target.value)} />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary btn-sm"
                    onClick={() => setMedEditando(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-primary btn-sm fw-bold px-4">
                    💾 Guardar Cambios
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ MODAL: REPONER STOCK ════════════ */}
      {medReponiendo && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered modal-sm">
            <div className="modal-content">
              <div className="modal-header bg-success text-white">
                <h5 className="modal-title fw-bold">＋ Reponer Stock</h5>
                <button type="button" className="btn-close btn-close-white"
                  onClick={() => { setMedReponiendo(null); setCantidadReponer(''); }} />
              </div>
              <form onSubmit={manejarReposicion}>
                <div className="modal-body p-4">
                  <p className="fw-semibold mb-1 small">{medReponiendo.nombre_comercial}</p>
                  <p className="text-muted small mb-3">
                    Stock actual: <strong className="text-dark">{medReponiendo.stock_actual}</strong> unidades
                  </p>
                  <label className="form-label small fw-semibold">Cantidad a ingresar *</label>
                  <input
                    type="number"
                    className="form-control form-control-sm fw-bold text-success"
                    placeholder="ej. 100"
                    value={cantidadReponer}
                    onChange={e => setCantidadReponer(e.target.value)}
                    autoFocus
                  />
                  {cantidadReponer > 0 && (
                    <small className="text-muted mt-1 d-block">
                      Nuevo stock: <strong className="text-success">
                        {medReponiendo.stock_actual + parseInt(cantidadReponer)}
                      </strong> unidades
                    </small>
                  )}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary btn-sm"
                    onClick={() => { setMedReponiendo(null); setCantidadReponer(''); }}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-success btn-sm fw-bold px-4">
                    ✅ Confirmar Reposición
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CrudMedicamentos;