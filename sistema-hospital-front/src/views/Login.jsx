import { API_URL } from '../config';
import React, { useState } from 'react';

function Login({ alAutenticar }) {
  // 1. Declaramos los estados reales para capturar lo que el usuario escribe
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');

  // 2. La lógica asíncrona INTACta
  const manejarLoginReal = async (e) => {
    e.preventDefault();

    if (!usuario || !password) {
      return alert('Por favor, introduce tu credencial de usuario y contraseña.');
    }

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usuario,
          password_plain: password 
        })
      });

      const data = await res.json();

      if (res.ok && data.STATUS === 'SUCCESS') {
        // 👇 1. NUEVO: Guardamos el token en la caja fuerte del navegador
        localStorage.setItem('hospital_token', data.TOKEN); 
        
        alert(`🔑 ACCESO AUTORIZADO\n\nBienvenido: ${data.USUARIO}\nRol Asignado: ${data.ROL}`);
        
        alAutenticar(data.USUARIO, data.ROL); 
      } else {
        alert(`❌ ERROR DE AUTENTICACIÓN:\n\n${data.MESSAGE}`);
      }
    } catch (error) {
      alert("Error de infraestructura: No se pudo establecer conexión con Node.js.");
    }
  };

  // 3. 🔥 EL RETURN MEJORADO VISUALMENTE (Solo estilos CSS y Bootstrap)
  return (
    <div 
      className="d-flex justify-content-center align-items-center min-vh-100" 
      style={{ background: 'linear-gradient(135deg, #e0eafc 0%, #cfdef3 100%)' }} // Fondo degradado médico
    >
      <div className="card shadow-lg border-0 rounded-4 p-4 p-md-5 bg-white" style={{ maxWidth: '420px', width: '100%' }}>
        
        {/* Encabezado Institucional Premium */}
        <div className="text-center mb-5">
          <div 
            className="d-inline-flex align-items-center justify-content-center bg-primary text-white rounded-circle shadow-sm mb-3" 
            style={{ width: '75px', height: '75px', fontSize: '36px' }}
          >
            🏥
          </div>
          <h3 className="fw-bolder text-dark mb-1" style={{ letterSpacing: '-0.5px' }}>Hospital Público</h3>
          <p className="text-primary small text-uppercase fw-bold mb-0" style={{ letterSpacing: '1px', fontSize: '11px' }}>
            Sistema de Control Clínico
          </p>
        </div>

        {/* Formulario Interactivo */}
        <form onSubmit={manejarLoginReal}>
          
          {/* Campo Usuario */}
          <div className="mb-4">
            <label className="form-label fw-bold text-secondary text-uppercase mb-2" style={{ fontSize: '11px', letterSpacing: '0.5px' }}>
              Nombre de Usuario
            </label>
            <div className="input-group input-group-lg shadow-sm rounded-3 overflow-hidden">
              <span className="input-group-text bg-light border-0 text-primary px-3">👤</span>
              <input 
                type="text" 
                className="form-control border-0 bg-light fs-6" 
                placeholder="ej. carlos_mendoza"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                style={{ outline: 'none', boxShadow: 'none' }}
              />
            </div>
          </div>

          {/* Campo Contraseña */}
          <div className="mb-5">
            <label className="form-label fw-bold text-secondary text-uppercase mb-2" style={{ fontSize: '11px', letterSpacing: '0.5px' }}>
              Contraseña de Acceso
            </label>
            <div className="input-group input-group-lg shadow-sm rounded-3 overflow-hidden">
              <span className="input-group-text bg-light border-0 text-primary px-3">🔑</span>
              <input 
                type="password" 
                className="form-control border-0 bg-light fs-6" 
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ outline: 'none', boxShadow: 'none' }}
              />
            </div>
          </div>

          {/* Botón de Envío */}
          <button 
            type="submit" 
            className="btn btn-primary w-100 py-3 rounded-3 fw-bold shadow mt-2 text-uppercase" 
            style={{ letterSpacing: '1px', transition: 'all 0.3s' }}
          >
            🚪 Validar Credenciales 
          </button>

        </form>

        {/* Nota de Seguridad */}
        <div className="text-center mt-5 pt-3 border-top">
          <div className="d-flex align-items-center justify-content-center text-muted">
            <span className="me-2">🔒</span>
            <small className="font-monospace fw-semibold" style={{ fontSize: '12px' }}>
              Conexión Encriptada 
            </small>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Login;