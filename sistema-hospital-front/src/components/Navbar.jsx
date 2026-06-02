import React from 'react';

function Navbar({ usuario, rol, alCerrarSesion }) {
  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark border-bottom border-secondary shadow-sm py-3">
      <div className="container-fluid px-4">
        <span className="navbar-brand d-flex align-items-center fw-bold text-uppercase tracking-wider">
          <span className="me-2 fs-4">🏥</span> db_hospital_publico
        </span>
        <div className="d-flex align-items-center">
          <span className="text-light me-3 border-end pe-3 border-secondary">
            Usuario: <strong className="text-info">{usuario}</strong> ({rol})
          </span>
          <button onClick={alCerrarSesion} className="btn btn-outline-danger btn-sm px-3">
            Cerrar Sesión
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;