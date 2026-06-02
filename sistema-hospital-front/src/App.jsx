import React, { useState } from 'react';
import Login from './views/Login';
import Dashboard from './views/Dashboard';

function App() {
  // Estado global para controlar el usuario logueado
  const [sesion, setSesion] = useState(null);

  const manejarAutenticacion = (username, rol) => {
    setSesion({ username, rol });
  };

  const manejarCerrarSesion = () => {
    setSesion(null);
  };

  // Si no hay sesión iniciada, obligamos a ver la pantalla de Login
  if (!sesion) {
    return <Login alAutenticar={manejarAutenticacion} />;
  }

  // Si hay sesión, lo mandamos al Dashboard pasándole los datos de su rol
  return (
    <Dashboard 
      usuario={sesion.username} 
      rol={sesion.rol} 
      alCerrarSesion={manejarCerrarSesion} 
    />
  );
}

export default App;