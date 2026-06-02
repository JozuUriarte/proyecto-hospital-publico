import React, { useState } from 'react';
import Navbar from '../components/Navbar';
import RegistroPacientes from './RegistroPacientes'; 
import GestionCitas from './GestionCitas';
import Farmacia from './Farmacia';
import Emergencias from './Emergencias';
import ConsultaMedica from './ConsultaMedica';

function Dashboard({ usuario, rol, alCerrarSesion }) {
  // Estado para controlar qué módulo se renderiza abajo
  const [pestanaActiva, setPestanaActiva] = useState('INICIO');

  return (
    <div className="min-vh-100 bg-white">
      {/* 1. BARRA DE NAVEGACIÓN INSTITUCIONAL COMPARTIDA */}
      <Navbar usuario={usuario} rol={rol} alCerrarSesion={alCerrarSesion} />

      {/* 2. CONTENIDO PRINCIPAL DINÁMICO */}
      <div className="container-fluid p-4 px-5">
        
        {/* ENCABEZADO DE SECCIÓN */}
        <div className="row mb-4 border-bottom pb-3">
          <div className="col">
            <h2 className="fw-semibold text-secondary-emphasis">Panel General de Operaciones</h2>
            <p className="text-muted small mb-0">
              Entorno de Trabajo · Servidor: <code className="text-danger">db_hospital_publico</code>
            </p>
          </div>
        </div>

        {/* 🎛️ MENÚ DE PESTAÑAS INTERACTIVAS PROTEGIDAS POR ROL COMPATIBLE CON BD */}
        <div className="row g-2 mb-5">
          <div className="col-12">
            <h5 className="text-uppercase text-muted small fw-bold mb-2">Módulos habilitados para su nivel: <span className="text-primary">{rol}</span></h5>
          </div>
          
          {/* Botón Inicio - Visible para todos */}
          <div className="col-md-2">
            <button onClick={() => setPestanaActiva('INICIO')} className={`btn w-100 py-3 text-start d-flex justify-content-between align-items-center shadow-sm fw-medium ${pestanaActiva === 'INICIO' ? 'btn-dark' : 'btn-outline-dark'}`}>
              <span>🏠 Panel Principal</span>
            </button>
          </div>

          {/* Botón Pacientes - Visible para ADMINISTRADOR y RECEPCIONISTA */}
          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('PACIENTES')} className={`btn w-100 py-3 text-start d-flex justify-content-between align-items-center shadow-sm fw-medium ${pestanaActiva === 'PACIENTES' ? 'btn-primary' : 'btn-outline-primary'}`}>
                <span className="text-truncate">👤 Pacientes</span>
                <span className="badge bg-primary rounded-pill">RF-01</span>
              </button>
            </div>
          )}

          {/* Botón Citas - Visible para ADMINISTRADOR y RECEPCIONISTA */}
          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('CITAS')} className={`btn w-100 py-3 text-start d-flex justify-content-between align-items-center shadow-sm fw-medium ${pestanaActiva === 'CITAS' ? 'btn-success' : 'btn-outline-success'}`}>
                <span className="text-truncate">📅 Agenda Citas</span>
                <span className="badge bg-success rounded-pill">RF-03</span>
              </button>
            </div>
          )}

          {/* Botón Consulta Médica - Visible para ADMINISTRADOR y MEDICO */}
          {(rol === 'ADMINISTRADOR' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('CONSULTA')} className={`btn w-100 py-3 text-start d-flex justify-content-between align-items-center shadow-sm fw-medium ${pestanaActiva === 'CONSULTA' ? 'btn-info text-dark' : 'btn-outline-info text-dark'}`}>
                <span className="text-truncate">📁 Consulta</span>
                <span className="badge bg-info text-dark rounded-pill">RF-05</span>
              </button>
            </div>
          )}

          {/* Botón Farmacia - Visible para ADMINISTRADOR y FARMACEUTICO */}
          {(rol === 'ADMINISTRADOR' || rol === 'FARMACEUTICO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('FARMACIA')} className={`btn w-100 py-3 text-start d-flex justify-content-between align-items-center shadow-sm fw-medium ${pestanaActiva === 'FARMACIA' ? 'btn-secondary' : 'btn-outline-secondary'}`}>
                <span className="text-truncate">💊 Farmacia</span>
                <span className="badge bg-secondary rounded-pill">RF-06</span>
              </button>
            </div>
          )}

          {/* Botón Emergencias - Visible para ADMINISTRADOR, RECEPCIONISTA y MEDICO */}
          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('EMERGENCIAS')} className={`btn w-100 py-3 text-start d-flex justify-content-between align-items-center shadow-sm fw-medium ${pestanaActiva === 'EMERGENCIAS' ? 'btn-danger' : 'btn-outline-danger'}`}>
                <span className="text-truncate">🚨 Urgencias</span>
                <span className="badge bg-danger rounded-pill">RF-07</span>
              </button>
            </div>
          )}
        </div>

        {/* 🔄 RENDERIZADO CONDICIONAL */}
        <div className="row">
          <div className="col-12">
            
            {/* Vista INICIO */}
            {pestanaActiva === 'INICIO' && (
              <div>
                <div className="row g-4 mb-4">
                  <div className="col-md-4">
                    <div className="card border border-light-subtle shadow-sm bg-body-tertiary p-4">
                      <div className="text-uppercase text-muted small fw-bold mb-1">Total Pacientes Registrados</div>
                      <div className="fs-1 fw-bold text-dark">1,240</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="card border border-light-subtle shadow-sm bg-body-tertiary p-4">
                      <div className="text-uppercase text-muted small fw-bold mb-1">Fichas Diarias Emitidas</div>
                      <div className="fs-1 fw-bold text-primary">45</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="card border border-light-subtle shadow-sm bg-body-tertiary p-4">
                      <div className="text-uppercase text-muted small fw-bold mb-1">Alertas Críticas de Stock</div>
                      <div className="fs-1 fw-bold text-danger">2</div>
                    </div>
                  </div>
                </div>
                <div className="alert alert-info border-0 shadow-sm" role="alert">
                  <strong>💡 Consejo de Navegación:</strong> Selecciona cualquiera de los módulos superiores para operar los formularios de control clínico.
                </div>
              </div>
            )}

            {/* Vistas operativas de los Módulos */}
            {pestanaActiva === 'PACIENTES' && <RegistroPacientes />}
            {pestanaActiva === 'CITAS' && <GestionCitas />}
            {pestanaActiva === 'CONSULTA' && <ConsultaMedica />}
            {pestanaActiva === 'FARMACIA' && <Farmacia />}
            {pestanaActiva === 'EMERGENCIAS' && <Emergencias />}

          </div>
        </div>

      </div>
    </div>
  );
}

export default Dashboard;