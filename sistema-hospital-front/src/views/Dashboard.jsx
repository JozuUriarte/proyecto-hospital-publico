import React, { useState } from 'react';
import Navbar from '../components/Navbar';
import RegistroPacientes from './RegistroPacientes';
import GestionCitas from './GestionCitas';
import CitasPaciente from './CitasPaciente';   // ← NUEVO
import Farmacia from './Farmacia';
import Emergencias from './Emergencias';
import ConsultaMedica from './ConsultaMedica';
import GestionUsuarios from './GestionUsuarios';
import KardexPaciente from './KardexPaciente';
import Enfermeria from './Enfermeria';

function Dashboard({ usuario, rol, alCerrarSesion }) {
  const [pestanaActiva, setPestanaActiva] = useState('INICIO');

  // ── Si el rol es PACIENTE → vista exclusiva y simplificada ──
  if (rol === 'PACIENTE') {
    return (
      <div className="min-vh-100 bg-white">
        <Navbar usuario={usuario} rol={rol} alCerrarSesion={alCerrarSesion} />
        <div className="container-fluid p-4 px-5">
          <div className="row g-2 mb-4">
            <div className="col-12">
              <h5 className="text-uppercase text-muted small fw-bold mb-2">
                <span className="text-success">{rol}</span>
              </h5>
            </div>
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('INICIO')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'INICIO' ? 'btn-dark' : 'btn-outline-dark'}`}>
                🏠 Inicio
              </button>
            </div>
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('MI_CITA')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'MI_CITA' ? 'btn-success' : 'btn-outline-success'}`}>
                📅 Reservar Cita
              </button>
            </div>
          </div>

          <div className="row">
            <div className="col-12">
              {pestanaActiva === 'INICIO' && (
                <div className="alert alert-success shadow-sm">
                  <strong>👋 Bienvenido/a, {usuario}.</strong> Usa el botón <strong>"Reservar Cita"</strong> para agendar tu próxima atención médica.
                </div>
              )}
              {pestanaActiva === 'MI_CITA' && <CitasPaciente usuario={usuario} />}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Para todos los demás roles → Dashboard completo ──
  return (
    <div className="min-vh-100 bg-white">
      <Navbar usuario={usuario} rol={rol} alCerrarSesion={alCerrarSesion} />

      <div className="container-fluid p-4 px-5">

        <div className="row g-2 mb-5">
          <div className="col-12">
            <h5 className="text-uppercase text-muted small fw-bold mb-2">
              <span className="text-danger">{rol}</span>
            </h5>
          </div>

          {/* INICIO */}
          <div className="col-md-2">
            <button onClick={() => setPestanaActiva('INICIO')}
              className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'INICIO' ? 'btn-dark' : 'btn-outline-dark'}`}>
              🏠 Inicio
            </button>
          </div>

          {/* ADMINISTRADOR */}
          {rol === 'ADMINISTRADOR' && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('ADMIN_USERS')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'ADMIN_USERS' ? 'btn-dark text-warning fw-bold' : 'btn-outline-dark'}`}>
                ⚙️ Personal
              </button>
            </div>
          )}

          {/* KÁRDEX */}
          {(rol === 'ADMINISTRADOR' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('KARDEX')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'KARDEX' ? 'btn-primary' : 'btn-outline-primary'}`}>
                📜 Kárdex Clínico
              </button>
            </div>
          )}

          {/* PACIENTES */}
          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('PACIENTES')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'PACIENTES' ? 'btn-primary' : 'btn-outline-primary'}`}>
                👤 Pacientes
              </button>
            </div>
          )}

          {/* CITAS */}
          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('CITAS')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'CITAS' ? 'btn-success' : 'btn-outline-success'}`}>
                📅 Citas
              </button>
            </div>
          )}

          {/* ENFERMERÍA */}
          {(rol === 'ADMINISTRADOR' || rol === 'ENFERMERO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('ENFERMERIA')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'ENFERMERIA' ? 'btn-info text-white' : 'btn-outline-info'}`}>
                🩺 Enfermería
              </button>
            </div>
          )}

          {/* CONSULTA */}
          {(rol === 'ADMINISTRADOR' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('CONSULTA')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'CONSULTA' ? 'btn-info text-dark' : 'btn-outline-info text-dark'}`}>
                📁 Consulta
              </button>
            </div>
          )}

          {/* FARMACIA */}
          {(rol === 'ADMINISTRADOR' || rol === 'FARMACEUTICO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('FARMACIA')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'FARMACIA' ? 'btn-secondary' : 'btn-outline-secondary'}`}>
                💊 Farmacia
              </button>
            </div>
          )}

          {/* EMERGENCIAS */}
          {(rol === 'ADMINISTRADOR' || rol === 'RECEPCIONISTA' || rol === 'MEDICO') && (
            <div className="col-md-2">
              <button onClick={() => setPestanaActiva('EMERGENCIAS')}
                className={`btn w-100 py-3 text-start shadow-sm fw-medium ${pestanaActiva === 'EMERGENCIAS' ? 'btn-danger' : 'btn-outline-danger'}`}>
                🚨 Urgencias
              </button>
            </div>
          )}
        </div>

        {/* ── Renderizado condicional de módulos ── */}
        <div className="row">
          <div className="col-12">
            {pestanaActiva === 'INICIO' && (
              <div className="alert alert-info shadow-sm">
                <strong>💡 Panel Operativo Activado:</strong> Navega por las herramientas autorizadas de tu cuenta.
              </div>
            )}
            {pestanaActiva === 'ADMIN_USERS'  && <GestionUsuarios />}
            {pestanaActiva === 'KARDEX'       && <KardexPaciente />}
            {pestanaActiva === 'PACIENTES'    && <RegistroPacientes />}
            {pestanaActiva === 'CITAS'        && <GestionCitas />}
            {pestanaActiva === 'ENFERMERIA'   && <Enfermeria usuario={usuario} rol={rol} />}
            {pestanaActiva === 'CONSULTA'     && <ConsultaMedica usuario={usuario} rol={rol} />}
            {pestanaActiva === 'FARMACIA'     && <Farmacia />}
            {pestanaActiva === 'EMERGENCIAS'  && <Emergencias />}
          </div>
        </div>

      </div>
    </div>
  );
}

export default Dashboard;