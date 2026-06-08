import { API_URL } from '../config';
import React, { useState } from 'react';

function GestionUsuarios() {
  const [rolSeleccionado, setRolSeleccionado] = useState('3'); // 3: MEDICO, 4: FARMACEUTICO
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [ci, setCi] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [especialidad, setEspecialidad] = useState('1'); 
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');

const manejarRegistroPersonal = async (e) => {
    e.preventDefault();
    if (!username || !password || !ci || !nombre || !apellido) {
      return alert('Por favor, llena los campos obligatorios de identificación.');
    }

    const payload = {
      username,
      password_plain: password,
      id_rol: parseInt(rolSeleccionado),
      ci,
      nombre,
      apellido,
      id_especialidad: rolSeleccionado === '3' ? parseInt(especialidad) : null,
      telefono,
      correo: rolSeleccionado === '3' ? correo : null
    };

    try {
      // 👇 1. Sacamos el carnet (Token) de la caja fuerte del navegador
      const tokenGuardado = localStorage.getItem('hospital_token');

      const res = await fetch(`${API_URL}/admin/personal`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenGuardado}` // 👈 2. Le mostramos el carnet al guardia
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        alert(`🎉 CONTROL INSTITUCIONAL:\n\n${data.MESSAGE}`);
        setUsername(''); setPassword(''); setCi(''); setNombre(''); setApellido(''); setTelefono(''); setCorreo('');
      } else {
        alert(`❌ ERROR EN BASE DE DATOS:\n\n${data.MESSAGE}`);
      }
    } catch (error) {
      alert("Error de conexión con el servidor Node.");
    }
  };
  return (
    <div className="card border border-light-subtle shadow-sm mb-5">
      <div className="card-header bg-dark text-white py-3">
        <h4 className="mb-0 fw-semibold">⚙️ Panel de Control de Personal y Credenciales</h4>
      </div>
      <div className="card-body p-4 bg-body-tertiary">
        <div className="card p-4 border-0 shadow-sm bg-white" style={{ maxWidth: '700px', margin: '0 auto' }}>
          <h5 className="text-secondary border-bottom pb-2 mb-3 fw-bold">🔐 Alta de Nuevo Personal y Mapeo de Roles</h5>
          
          <form onSubmit={manejarRegistroPersonal} className="row g-3">
            {/* SELECTOR DE ROL */}
            <div className="col-12 bg-light p-3 rounded border mb-2">
              <label className="form-label small fw-bold text-dark">1. Seleccionar Tipo de Personal a Registrar</label>
              <select className="form-select form-select-sm fw-bold text-primary" value={rolSeleccionado} onChange={(e) => setRolSeleccionado(e.target.value)}>
                <option value="3">🩺 MÉDICO ESPECIALISTA</option>
                <option value="4">💊 PERSONAL DE FARMACIA (BIOQUÍMICO)</option>
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">Nombre de Usuario (Login)</label>
              <input type="text" className="form-control form-control-sm" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ej. juan.perez" />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Contraseña de Acceso</label>
              <input type="password" className="form-control form-control-sm" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Cédula de Identidad (C.I.)</label>
              <input type="text" className="form-control form-control-sm" value={ci} onChange={(e) => setCi(e.target.value)} placeholder="ej. 6821435-LP" />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Nombres</label>
              <input type="text" className="form-control form-control-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Apellidos</label>
              <input type="text" className="form-control form-control-sm" value={apellido} onChange={(e) => setApellido(e.target.value)} />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">Teléfono Celular</label>
              <input type="text" className="form-control form-control-sm" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
            </div>

            {/* CAMPOS CONDICIONALES: Solo se muestran si es MÉDICO */}
            {rolSeleccionado === '3' && (
              <>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold text-danger">Especialidad Médica Asignada *</label>
                  <select className="form-select form-select-sm" value={especialidad} onChange={(e) => setEspecialidad(e.target.value)}>
                    <option value="1">Pediatría</option>
                    <option value="2">Cardiología</option>
                    <option value="3">Medicina General</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold text-danger">Correo Electrónico Institucional *</label>
                  <input type="email" className="form-control form-control-sm" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="ej. medico@hospital.bo" />
                </div>
              </>
            )}

            <div className="col-12 mt-4 text-end border-top pt-3">
              <button type="submit" className="btn btn-dark fw-bold px-4 shadow-sm">
                ⚡ Registrar en Hospital
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default GestionUsuarios;