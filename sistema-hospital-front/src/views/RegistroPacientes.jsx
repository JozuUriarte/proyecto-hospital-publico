import React, { useState, useEffect } from 'react';
import TicketPaciente from './TicketPaciente.jsx ';

function RegistroPacientes() {

  {/* Lista real cargada desde Postgres */}
  const [pacientes, setPacientes] = useState([]);
  const [cargando, setCargando] = useState(true);

  {/* Estados para el formulario de nuevo paciente */}
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [ci, setCi] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  
  {/* Estado para el filtro de búsqueda por CI */}
  const [busquedaCi, setBusquedaCi] = useState('');

  {/* Estado para el modal del ticket PDF — null=cerrado | objeto=abierto */}
  const [ticketData, setTicketData] = useState(null);

  {/* Carga inicial desde Postgres */}
  useEffect(() => { cargarPacientes(); }, []);

  const cargarPacientes = async () => {
    setCargando(true);
    try {
      // 👇 1. Sacamos el carnet de la memoria
      const tokenGuardado = localStorage.getItem('hospital_token');

      // 👇 2. Le pasamos el carnet en los headers
      const res  = await fetch('http://localhost:5000/api/pacientes/lista-completa', {
        headers: {
          'Authorization': `Bearer ${tokenGuardado}` // <--- EL GUARDIA REVISA ESTO
        }
      });
      const data = await res.json();
      
      if (res.ok) {
        setPacientes(data.map(p => ({
          id:            p.id_paciente,
          nombre:        p.nombre,
          apellido:      p.apellido,
          ci:            p.ci,
          fechaNac:      p.fecha_nacimiento
                           ? new Date(p.fecha_nacimiento).toISOString().split('T')[0]
                           : '—',
          telf:          p.telefono  || 'Sin Teléfono',
          dir:           p.direccion || 'Sin Dirección',
          seguro:        p.codigo_asegurado || '—',
          username:      `paciente_${p.ci.replace(/[^a-zA-Z0-9]/g,'').toLowerCase()}`,
          password_plain:`pac${(p.fecha_nacimiento || '0000').substring(0,4)}`
        })));
      }
    } catch (err) {
      console.error('Error cargando pacientes:', err);
    } finally {
      setCargando(false);
    }
  };

  {/* Manejador para el registro de un nuevo paciente — conectado a Postgres */}
  const manejarRegistro = async (e) => {
    e.preventDefault();
    if (!nombre || !apellido || !ci || !fechaNacimiento) {
      return alert('Por favor, llena los campos obligatorios (Nombre, Apellido, CI y Fecha de Nacimiento)');
    }

    {/* Validar CI duplicado contra la lista actual */}
    const ciDuplicado = pacientes.some(p => p.ci.trim() === ci.trim());
    if (ciDuplicado) {
      return alert(`ERROR DB: El documento de identidad (CI) ${ci} ya está registrado.`);
    }

    {/* Generamos el código SUS y credenciales */}
    const anioNac          = fechaNacimiento.split('-')[0];
    const iniciales        = (nombre[0] + apellido[0]).toUpperCase();
    const codigoSusGenerado = `SUS-${iniciales}-${anioNac}`;
    const usernamePac      = `paciente_${ci.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;
    const passwordPac      = `pac${anioNac}`;

    const payload = {
      nombre,
      apellido,
      ci,
      fecha_nacimiento:  fechaNacimiento,
      telefono:          telefono  || null,
      direccion:         direccion || null,
      codigo_asegurado:  codigoSusGenerado,
      username:          usernamePac,
      password_plain:    passwordPac
    };

    try {
      // 👇 1. Sacamos el carnet de la memoria
      const tokenGuardado = localStorage.getItem('hospital_token');

      // 👇 2. Lo enviamos en el POST al guardar
      const res  = await fetch('http://localhost:5000/api/pacientes', {
        method:  'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // <--- EL GUARDIA REVISA ESTO TAMBIÉN
        },
        body:    JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        {/* Abrimos el modal del ticket en vez del alert */}
        setTicketData({
          nombre,
          apellido,
          ci,
          fecha_nacimiento:  fechaNacimiento,
          codigo_asegurado:  codigoSusGenerado,
          username:          usernamePac,
          password_plain:    passwordPac
        });

        {/* Recargamos la tabla desde Postgres para que aparezca el nuevo */}
        await cargarPacientes();

        {/* Limpiamos el formulario */}
        setNombre('');
        setApellido('');
        setCi('');
        setFechaNacimiento('');
        setTelefono('');
        setDireccion('');
      } else {
        alert(`❌ ERROR DB: ${data.MESSAGE}`);
      }
    } catch (err) {
      alert('Error de comunicación con el servidor Express.');
    }
  };

  {/* Filtrado en tiempo real por CI (RF-10) */}
  const pacientesFiltrados = pacientes.filter(p => 
    p.ci.toLowerCase().includes(busquedaCi.toLowerCase())
  );
  return (
    <>
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-dark text-white py-3">
        <h4 className="mb-0 fw-semibold">👤 Admisión y Registro de Pacientes </h4>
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
            <h5 className="text-secondary fw-bold mb-0">Búsqueda Rápida de Historiales </h5>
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
            {cargando ? (
              <div className="text-center py-4 text-muted">
                <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                Cargando pacientes desde Postgres...
              </div>
            ) : (
            <table className="table table-hover table-striped align-middle small mb-0">
              <thead className="table-secondary">
                <tr>
                  <th>ID Paciente</th>
                  <th>C.I. Documento</th>
                  <th>Nombre Completo</th>
                  <th>Fecha Nac.</th>
                  <th>Domicilio</th>
                  <th>Código SUS (Historial Único)</th>
                  <th className="text-center">Credencial</th>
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
                      {/* ✅ Botón ticket PDF en cada fila */}
                      <td className="text-center">
                        <TicketPaciente
                          soloBoton
                          paciente={{
                            nombre:           p.nombre,
                            apellido:         p.apellido,
                            ci:               p.ci,
                            fecha_nacimiento: p.fechaNac,
                            codigo_asegurado: p.seguro,
                            username:         p.username,
                            password_plain:   p.password_plain
                          }}
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="text-center text-muted py-3">Ningún paciente coincide con el C.I. ingresado.</td>
                  </tr>
                )}
              </tbody>
            </table>
            )}
          </div>
        </div>

      </div>
    </div>

      {/* ✅ MODAL TICKET: aparece automáticamente tras registrar */}
      {ticketData && (
        <TicketPaciente
          paciente={ticketData}
          onCerrar={() => setTicketData(null)}
        />
      )}
    </>
  );
}

export default RegistroPacientes;