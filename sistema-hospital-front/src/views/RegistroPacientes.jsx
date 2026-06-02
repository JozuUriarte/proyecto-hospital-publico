import React, { useState } from 'react';

function RegistroPacientes() {
  {/* Datos simulados cargados desde tu script de Postgres para pruebas inmediatas*/}
  const [pacientes, setPacientes] = useState([
    { id: 1, nombre: 'José Carlos', apellido: 'Uriarte Tintaya', ci: '9102431-LP', fechaNac: '2000-04-12', telf: '77521099', dir: 'Av. Busch, Miraflores, La Paz', seguro: 'SUS-UT-9102' },
    { id: 2, nombre: 'Saturnina', apellido: 'Mamani Quispe', ci: '2019344-LP', fechaNac: '1955-10-24', telf: '60129344', dir: 'Z. Alto Lima, El Alto', seguro: 'SUS-MQ-2019' }
  ]);

  {/* Estados para el formulario de nuevo paciente */}
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [ci, setCi] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  
  {/* Estado para el filtro de búsqueda por CI */}
  const [busquedaCi, setBusquedaCi] = useState('');

  {/* Manejador para el registro de un nuevo paciente (Simula el CALL registrar_paciente_completo) */}
  const manejarRegistro = (e) => {
    e.preventDefault();
    if (!nombre || !apellido || !ci || !fechaNacimiento) {
      return alert('Por favor, llena los campos obligatorios (Nombre, Apellido, CI y Fecha de Nacimiento)');
    }

    {/* Validar si el CI ya existe en el estado local (Simulando la excepción de Postgres) */}
    const ciDuplicado = pacientes.some(p => p.ci.trim() === ci.trim());
    if (ciDuplicado) {
      return alert(`ERROR DB: El documento de identidad (CI) ${ci} ya está registrado.`);
    }

    {/* Generamos el código de asegurado SUS automáticamente al vuelo como te pidió la lic */}
    const anioNac = fechaNacimiento.split('-')[0];
    const iniciales = (nombre[0] + apellido[0]).toUpperCase();
    const codigoSusGenerado = `SUS-${iniciales}-${anioNac}`;

    const nuevoPaciente = {
      id: pacientes.length + 1,
      nombre,
      apellido,
      ci,
      fechaNac: fechaNacimiento,
      telf: telefono || 'Sin Teléfono',
      dir: direccion || 'Sin Dirección',
      seguro: codigoSusGenerado
    };

    {/* Guardamos en nuestro "almacén" temporal */}
    setPacientes([...pacientes, nuevoPaciente]);
    alert(`¡REGISTRO EXITOSO!\nPaciente registrado e Historial Clínico Único aperturado con el código: ${codigoSusGenerado}`);

    {/* Limpiamos el formulario */}
    setNombre('');
    setApellido('');
    setCi('');
    setFechaNacimiento('');
    setTelefono('');
    setDireccion('');
  };

  {/* Filtrado en tiempo real por CI (RF-10) */}
  const pacientesFiltrados = pacientes.filter(p => 
    p.ci.toLowerCase().includes(busquedaCi.toLowerCase())
  );

  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-dark text-white py-3">
        <h4 className="mb-0 fw-semibold">👤 Módulo de Admisión y Registro de Pacientes (RF-01)</h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">
        
        {/* SECCIÓN 1: FORMULARIO DE REGISTRO */}
        <div className="card p-4 border-0 shadow-sm mb-4 bg-white">
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">Apertura de Historial Clínico</h5>
          <form onSubmit={manejarRegistro} className="row g-3">
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Nombres <span className="text-danger">*</span></label>
              <input type="text" className="form-control form-control-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="ej. Carlos" />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Apellidos <span className="text-danger">*</span></label>
              <input type="text" className="form-control form-control-sm" value={apellido} onChange={(e) => setApellido(e.target.value)} placeholder="ej. Siles Vega" />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Cédula de Identidad (CI) <span className="text-danger">*</span></label>
              <input type="text" className="form-control form-control-sm" value={ci} onChange={(e) => setCi(e.target.value)} placeholder="ej. 8844221-LP" />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Fecha de Nacimiento <span className="text-danger">*</span></label>
              <input type="date" className="form-control form-control-sm" value={fechaNacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Teléfono / Celular</label>
              <input type="text" className="form-control form-control-sm" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="ej. 71288443" />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Dirección de Domicilio</label>
              <input type="text" className="form-control form-control-sm" value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="ej. Av. Arce, Zona Central" />
            </div>
            <div className="col-12 text-end mt-4">
              <button type="submit" className="btn btn-primary fw-bold px-4 shadow-sm">
                💾 Registrar Paciente y Abrir Historial
              </button>
            </div>
          </form>
        </div>

        {/* SECCIÓN 2: BÚSQUEDA Y CONTROL DE PACIENTES */}
        <div className="card p-4 border-0 shadow-sm bg-white">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
            <h5 className="text-secondary fw-bold mb-0">Búsqueda Rápida de Historiales (RF-10)</h5>
            <div style={{ maxWidth: '300px', width: '100%' }}>
              <input 
                type="text" 
                className="form-control form-control-sm border-primary" 
                placeholder="🔍 Filtrar por C.I. (ej. 9102431)"
                value={busquedaCi}
                onChange={(e) => setBusquedaCi(e.target.value)}
              />
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover table-striped align-middle small mb-0">
              <thead className="table-secondary">
                <tr>
                  <th>ID Paciente</th>
                  <th>C.I. Documento</th>
                  <th>Nombre Completo</th>
                  <th>Fecha Nac.</th>
                  <th>Domicilio</th>
                  <th>Código SUS (Historial Único)</th>
                </tr>
              </thead>
              <tbody>
                {pacientesFiltrados.length > 0 ? (
                  pacientesFiltrados.map((p) => (
                    <tr key={p.id}>
                      <td className="fw-bold text-center text-secondary">#{p.id}</td>
                      <td className="fw-medium">{p.ci}</td>
                      <td>{p.nombre} {p.apellido}</td>
                      <td>{p.fechaNac}</td>
                      <td className="text-muted">{p.dir}</td>
                      <td>
                        <span className="badge bg-success px-2 py-2 font-monospace">{p.seguro}</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="text-center text-muted py-3">Ningún paciente coincide con el C.I. ingresado.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}

export default RegistroPacientes;