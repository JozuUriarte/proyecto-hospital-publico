import React, { useState } from 'react';

function Login({ alAutenticar }) {
  // 1. Declaramos los estados reales para capturar lo que el usuario escribe
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');

  // 2. La lógica asíncrona corregida para comunicarse con Express y Postgres
  const manejarLoginReal = async (e) => {
    e.preventDefault();

    if (!usuario || !password) {
      return alert('Por favor, introduce tu credencial de usuario y contraseña.');
    }

    try {
      const res = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usuario,
          password_plain: password 
        })
      });

      const data = await res.json();

      if (res.ok && data.STATUS === 'SUCCESS') {
        alert(`🔑 ACCESO AUTORIZADO\n\nBienvenido: ${data.USUARIO}\nRol Asignado: ${data.ROL}`);
        
        // Sincronizamos con el App.jsx usando la prop correcta que entra al componente
        alAutenticar(data.USUARIO, data.ROL); 
      } else {
        alert(`❌ ERROR DE AUTENTICACIÓN:\n\n${data.MESSAGE}`);
      }
    } catch (error) {
      alert("Error de infraestructura: No se pudo establecer conexión con Node.js.");
    }
  };

  // 3. 🔥 EL RETURN QUE FALTABA: Toda la interfaz gráfica elegante
  return (
    <div className="container d-flex justify-content-center align-items-center min-vh-100">
      <div className="card shadow border-0 p-4 bg-white" style={{ maxWidth: '400px', width: '100%' }}>
        
        {/* Encabezado Institucional */}
        <div className="text-center mb-4">
          <span className="fs-1">🏥</span>
          <h3 className="fw-bold text-dark-emphasis mt-2 mb-1">Hospital Público</h3>
          <p className="text-muted small">Sistema de Control Clínico · db_hospital_publico</p>
        </div>

        {/* Formulario Interactivo */}
        <form onSubmit={manejarLoginReal}>
          
          {/* Campo Usuario */}
          <div className="mb-3">
            <label className="form-label small fw-semibold text-secondary">Nombre de Usuario</label>
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-light text-muted">👤</span>
              <input 
                type="text" 
                className="form-control" 
                placeholder="ej. carlos_mendoza"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
              />
            </div>
          </div>

          {/* Campo Contraseña */}
          <div className="mb-4">
            <label className="form-label small fw-semibold text-secondary">Contraseña de Acceso</label>
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-light text-muted">🔑</span>
              <input 
                type="password" 
                className="form-control" 
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {/* Botón de Envío */}
          <button type="submit" className="btn btn-primary btn-sm w-100 py-2 fw-bold shadow-sm">
            🚪 Validar Credenciales en Postgres
          </button>

        </form>

        {/* Nota de Seguridad */}
        <div className="text-center mt-4 pt-2 border-top">
          <small className="text-muted font-monospace" style={{ fontSize: '11px' }}>
            🔒 Conexión Protegida mediante api_hospital_user
          </small>
        </div>

      </div>
    </div>
  );
}

export default Login;