import React, { useState, useEffect } from 'react';

// ============================================================
// RF-01: Registro y Búsqueda de Pacientes
// Conectado a Postgres mediante el endpoint /api/pacientes
// Reemplaza los datos simulados por datos reales de la BD
// ============================================================
function RegistroPacientes() {

  // ── Lista real cargada desde Postgres ───────────────────
  const [pacientes, setPacientes]         = useState([]);
  const [cargando, setCargando]           = useState(true);

  // ── Campos del formulario ────────────────────────────────
  const [nombre, setNombre]               = useState('');
  const [apellido, setApellido]           = useState('');
  const [ci, setCi]                       = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [telefono, setTelefono]           = useState('');
  const [direccion, setDireccion]         = useState('');
  const [registrando, setRegistrando]     = useState(false);

  // ── Filtro de búsqueda ───────────────────────────────────
  const [busquedaCi, setBusquedaCi]       = useState('');

  // Cargamos la lista real al montar el componente
  useEffect(() => {
    cargarPacientes();
  }, []);

  // ────────────────────────────────────────────────────────
  // Traer todos los pacientes desde Postgres
  // ────────────────────────────────────────────────────────
  const cargarPacientes = async () => {
    setCargando(true);
    try {
      const res  = await fetch('http://localhost:5000/api/pacientes/lista-completa');
      const data = await res.json();
      if (res.ok) setPacientes(data);
    } catch (err) {
      console.error('Error cargando pacientes:', err);
    } finally {
      setCargando(false);
    }
  };

  // ────────────────────────────────────────────────────────
  // Registrar nuevo paciente → CALL registrar_paciente_completo
  // Genera el código SUS en el frontend igual que antes,
  // y lo envía al procedimiento almacenado de Postgres
  // ────────────────────────────────────────────────────────
  const manejarRegistro = async (e) => {
    e.preventDefault();

    if (!nombre || !apellido || !ci || !fechaNacimiento) {
      return alert('Por favor, llena los campos obligatorios: Nombre, Apellido, CI y Fecha de Nacimiento.');
    }

    // Validar CI duplicado contra la lista actual en memoria
    const ciDuplicado = pacientes.some(p => p.ci.trim() === ci.trim());
    if (ciDuplicado) {
      return alert(`❌ ERROR DB: El documento de identidad ${ci} ya está registrado en el sistema.`);
    }

    // Generar código SUS (igual que la lógica original)
    const anioNac    = fechaNacimiento.split('-')[0];
    const iniciales  = (nombre[0] + apellido[0]).toUpperCase();
    const codigoSus  = `SUS-${iniciales}-${anioNac}`;

    // Credenciales automáticas para acceso del paciente (puede cambiarse)
    const usernamePaciente  = `paciente_${ci.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;
    const passwordPaciente  = `pac${anioNac}`;

    const payload = {
      nombre,
      apellido,
      ci,
      fecha_nacimiento:   fechaNacimiento,
      telefono:           telefono  || null,
      direccion:          direccion || null,
      codigo_asegurado:   codigoSus,
      username:           usernamePaciente,
      password_plain:     passwordPaciente
    };

    setRegistrando(true);
    try {
      const res  = await fetch('http://localhost:5000/api/pacientes', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        alert(`✅ ¡REGISTRO EXITOSO!\nPaciente registrado e historial clínico aperturado.\nCódigo SUS: ${codigoSus}`);
        // Limpiamos el formulario
        setNombre(''); setApellido(''); setCi('');
        setFechaNacimiento(''); setTelefono(''); setDireccion('');
        // Recargamos la tabla desde Postgres
        await cargarPacientes();
      } else {
        alert(`❌ ERROR EN BASE DE DATOS:\n\n${data.MESSAGE}`);
      }
    } catch (err) {
      alert('Error de comunicación con el servidor Express.');
    } finally {
      setRegistrando(false);
    }
  };

  // Filtrado en tiempo real por CI
  const pacientesFiltrados = pacientes.filter(p =>
    p.ci?.toLowerCase().includes(busquedaCi.toLowerCase()) ||
    p.nombre?.toLowerCase().includes(busquedaCi.toLowerCase()) ||
    p.apellido?.toLowerCase().includes(busquedaCi.toLowerCase())
  );

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-dark text-white py-3">
        <h4 className="mb-0 fw-semibold">👤 Módulo de Admisión y Registro de Pacientes (RF-01)</h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">

        {/* ════════════════════════════════════════════════
            SECCIÓN 1: FORMULARIO DE REGISTRO
        ════════════════════════════════════════════════ */}
        <div className="card p-4 border-0 shadow-sm mb-4 bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">
            Apertura de Historial Clínico
          </h5>
          <form onSubmit={manejarRegistro} className="row g-3">

            <div className="col-md-4">
              <label className="form-label fw-semibold small">
                Nombres <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="ej. Carlos"
              />
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">
                Apellidos <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                placeholder="ej. Siles Vega"
              />
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">
                Cédula de Identidad (CI) <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={ci}
                onChange={(e) => setCi(e.target.value)}
                placeholder="ej. 8844221-LP"
              />
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">
                Fecha de Nacimiento <span className="text-danger">*</span>
              </label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
              />
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">Teléfono / Celular</label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="ej. 71288443"
              />
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">Dirección de Domicilio</label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="ej. Av. Arce, Zona Central"
              />
            </div>

            <div className="col-12 text-end mt-4">
              <button
                type="submit"
                className="btn btn-primary fw-bold px-4 shadow-sm"
                disabled={registrando}
              >
                {registrando ? '⏳ Guardando...' : '💾 Registrar Paciente y Abrir Historial'}
              </button>
            </div>
          </form>
        </div>

        {/* ════════════════════════════════════════════════
            SECCIÓN 2: TABLA CON DATOS REALES DE POSTGRES
        ════════════════════════════════════════════════ */}
        <div className="card p-4 border-0 shadow-sm bg-white">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
            <h5 className="text-secondary fw-bold mb-0">
              Búsqueda Rápida de Historiales (RF-10)
            </h5>
            <div style={{ maxWidth: '300px', width: '100%' }}>
              <input
                type="text"
                className="form-control form-control-sm border-primary"
                placeholder="🔍 Filtrar por C.I., nombre o apellido"
                value={busquedaCi}
                onChange={(e) => setBusquedaCi(e.target.value)}
              />
            </div>
          </div>

          <div className="table-responsive">
            {cargando ? (
              <div className="text-center py-4 text-muted">
                <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                Cargando pacientes desde Postgres...
              </div>
            ) : (
              <table className="table table-hover table-striped align-middle small mb-0">
                <thead className="table-secondary">
                  <tr>
                    <th>ID</th>
                    <th>C.I. Documento</th>
                    <th>Nombre Completo</th>
                    <th>Fecha Nac.</th>
                    <th>Teléfono</th>
                    <th>Domicilio</th>
                    <th>Código SUS</th>
                  </tr>
                </thead>
                <tbody>
                  {pacientesFiltrados.length > 0 ? (
                    pacientesFiltrados.map((p) => (
                      <tr key={p.id_paciente}>
                        <td className="fw-bold text-center text-secondary">#{p.id_paciente}</td>
                        <td className="fw-medium font-monospace">{p.ci}</td>
                        <td>{p.nombre} {p.apellido}</td>
                        <td>{p.fecha_nacimiento ? new Date(p.fecha_nacimiento).toISOString().split('T')[0] : '—'}</td>
                        <td>{p.telefono || <span className="text-muted">—</span>}</td>
                        <td className="text-muted">{p.direccion || '—'}</td>
                        <td>
                          <span className="badge bg-success px-2 py-2 font-monospace">
                            {p.codigo_asegurado || '—'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="text-center text-muted py-3">
                        {pacientes.length === 0
                          ? 'No se encontraron pacientes en la base de datos.'
                          : 'Ningún paciente coincide con el filtro ingresado.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Contador */}
          {!cargando && pacientes.length > 0 && (
            <div className="text-end text-muted small mt-2">
              Mostrando <strong>{pacientesFiltrados.length}</strong> de{' '}
              <strong>{pacientes.length}</strong> pacientes
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default RegistroPacientes;