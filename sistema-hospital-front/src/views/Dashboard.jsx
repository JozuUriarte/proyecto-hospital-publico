import React, { useState } from 'react';
import Navbar from '../components/Navbar';
import RegistroPacientes from './RegistroPacientes'; 
import GestionCitas from './GestionCitas';
import Farmacia from './Farmacia';
import Emergencias from './Emergencias';
import ConsultaMedica from './ConsultaMedica';
import GestionUsuarios from './GestionUsuarios'; 
import KardexPaciente from './KardexPaciente';

function Dashboard({ usuario, rol, alCerrarSesion }) {
  const [pestanaActiva, setPestanaActiva] = useState('INICIO');

  return (
    <div className="min-vh-100 bg-white">
      <Navbar usuario={usuario} rol={rol} alCerrarSesion={alCerrarSesion} />

      <div className="container-fluid p-4 px-5">
        
        {/* BOTONERA DE MÓDULOS CON FILTROS DE ROL INTEGRADOS */}
        <div className="row g-2 mb-5">
          <div className="col-12">
            <h5 className="text-uppercase text-muted small fw-bold mb-2">
              Módulos Disponibles · Rol: <span className="text-danger">{rol}</span>
            </h5>
          </div>
          
          <div className="col-md-2">
            <button
              onClick={() => setPestanaActiva('INICIO')}
              className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'INICIO' ? 'btn-dark' : 'btn-outline-dark'}`}
            >
              🏠 Inicio
            </button>
          </div>

          {/* CONTROL DE PERSONAL: Solo Administrador */}
          {rol === 'ADMINISTRADOR' && (
            <div className="col-md-2">
              <button
                onClick={() => setPestanaActiva('ADMIN_USERS')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'ADMIN_USERS' ? 'btn-dark text-warning fw-bold' : 'btn-outline-dark'}`}
              >
                ⚙️ Personal
              </button>
            </div>
          )}

          {/* KÁRDEX CLÍNICO: Admin y Médicos */}
          {(rol === 'ADMINISTRADOR' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button
                onClick={() => setPestanaActiva('KARDEX')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'KARDEX' ? 'btn-primary' : 'btn-outline-primary'}`}
              >
                📜 Kárdex Clínico
              </button>
            </div>
          )}

          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA') && (
            <div className="col-md-2">
              <button
                onClick={() => setPestanaActiva('PACIENTES')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'PACIENTES' ? 'btn-primary' : 'btn-outline-primary'}`}
              >
                👤 Pacientes
              </button>
            </div>
          )}

          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA') && (
            <div className="col-md-2">
              <button
                onClick={() => setPestanaActiva('CITAS')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'CITAS' ? 'btn-success' : 'btn-outline-success'}`}
              >
                📅 Citas
              </button>
            </div>
          )}

          {/* CONSULTA MÉDICA: Admin (solo lectura global) y Médico (registro+sus consultas) */}
          {(rol === 'ADMINISTRADOR' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button
                onClick={() => setPestanaActiva('CONSULTA')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'CONSULTA' ? 'btn-info text-dark' : 'btn-outline-info text-dark'}`}
              >
                📁 Consulta
              </button>
            </div>
          )}

          {(rol === 'ADMINISTRADOR' || rol === 'FARMACEUTICO') && (
            <div className="col-md-2">
              <button
                onClick={() => setPestanaActiva('FARMACIA')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'FARMACIA' ? 'btn-secondary' : 'btn-outline-secondary'}`}
              >
                💊 Farmacia
              </button>
            </div>
          )}

          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button
                onClick={() => setPestanaActiva('EMERGENCIAS')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'EMERGENCIAS' ? 'btn-danger' : 'btn-outline-danger'}`}
              >
                🚨 Urgencias
              </button>
            </div>
          )}
        </div>

        {/* INYECCIÓN CONDICIONAL DE PESTAÑAS */}
        <div className="row">
          <div className="col-12">

            {pestanaActiva === 'INICIO' && (
              <div className="alert alert-info shadow-sm">
                <strong>💡 Panel Operativo Activado:</strong> Navega por las herramientas autorizadas de tu cuenta.
              </div>
            )}

            {pestanaActiva === 'ADMIN_USERS' && <GestionUsuarios />}
            {pestanaActiva === 'KARDEX'      && <KardexPaciente />}
            {pestanaActiva === 'PACIENTES'   && <RegistroPacientes />}
            {pestanaActiva === 'CITAS'       && <GestionCitas />}

            {/* ✅ ConsultaMedica recibe usuario y rol para el filtrado */}
            {pestanaActiva === 'CONSULTA'    && <ConsultaMedica usuario={usuario} rol={rol} />}

            {pestanaActiva === 'FARMACIA'    && <Farmacia />}
            {pestanaActiva === 'EMERGENCIAS' && <Emergencias />}

          </div>
        </div>

      </div>
    </div>
  );
}

export default Dashboard;