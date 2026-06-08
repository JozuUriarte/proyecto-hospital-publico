import React from 'react';

// ============================================================
// TicketPaciente — componente reutilizable
// Genera un ticket PDF tipo credencial con jsPDF (sin backend)
//
// Uso 1: después del registro exitoso
//   <TicketPaciente paciente={nuevoPaciente} onCerrar={() => setTicket(null)} />
//
// Uso 2: botón en tabla
//   <TicketPaciente paciente={p} soloBoton />
//
// Props:
//   paciente  → { nombre, apellido, ci, codigo_asegurado,
//                 username, password_plain, fecha_nacimiento }
//   onCerrar  → fn opcional, muestra modal de confirmación
//   soloBoton → si true, solo renderiza el botón sin modal
// ============================================================

// Carga jsPDF desde CDN una sola vez
function cargarJsPDF() {
  return new Promise((resolve) => {
    if (window.jspdf) return resolve(window.jspdf.jsPDF);
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.onload = () => resolve(window.jspdf.jsPDF);
    document.head.appendChild(script);
  });
}

async function generarTicketPDF(paciente) {
  const jsPDF = await cargarJsPDF();

  // Tamaño ticket térmico: 80mm × 120mm  (en puntos: 1mm ≈ 2.835pt)
  const ancho  = 80;
  const alto   = 120;
  const doc    = new jsPDF({ unit: 'mm', format: [ancho, alto] });

  const cx     = ancho / 2;          // centro horizontal
  const margen = 6;
  let   y      = 8;

  // ── Fondo del encabezado ────────────────────────────────
  doc.setFillColor(30, 64, 175);      // azul institucional
  doc.rect(0, 0, ancho, 22, 'F');

  // ── Título ──────────────────────────────────────────────
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('HOSPITAL PÚBLICO', cx, y + 3, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('Sistema de Control Clínico', cx, y + 8, { align: 'center' });
  doc.text('CREDENCIAL DE ACCESO', cx, y + 13, { align: 'center' });

  y = 28;

  // ── Código SUS destacado ────────────────────────────────
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(margen, y, ancho - margen * 2, 10, 2, 2, 'F');
  doc.setTextColor(30, 64, 175);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Código SUS:', cx, y + 4, { align: 'center' });
  doc.setFontSize(10);
  doc.text(paciente.codigo_asegurado || '—', cx, y + 9, { align: 'center' });

  y = 43;

  // ── Datos del paciente ──────────────────────────────────
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(margen, y, ancho - margen, y);
  y += 4;

  const fila = (etiqueta, valor) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);
    doc.text(etiqueta, margen, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 30, 30);
    doc.text(String(valor || '—'), margen + 22, y);
    y += 5.5;
  };

  fila('Paciente:',   `${paciente.nombre} ${paciente.apellido}`);
  fila('C.I.:',       paciente.ci);
  fila('Fecha Nac.:',
    paciente.fecha_nacimiento
      ? new Date(paciente.fecha_nacimiento).toISOString().split('T')[0]
      : '—'
  );

  y += 1;
  doc.line(margen, y, ancho - margen, y);
  y += 5;

  // ── Credenciales de acceso ──────────────────────────────
  doc.setFillColor(254, 243, 199);    // amarillo suave
  doc.roundedRect(margen, y, ancho - margen * 2, 20, 2, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(120, 80, 0);
  doc.text('CREDENCIALES DE ACCESO AL SISTEMA', cx, y + 4.5, { align: 'center' });

  doc.setFontSize(6.5);
  doc.setTextColor(80, 50, 0);
  doc.setFont('helvetica', 'normal');
  doc.text('Usuario:', margen + 2, y + 10);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 30, 30);
  doc.text(paciente.username || '—', margen + 20, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(80, 50, 0);
  doc.text('Contraseña:', margen + 2, y + 16);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 30, 30);
  doc.text(paciente.password_plain || '—', margen + 20, y + 16);

  y += 26;

  // ── Nota de seguridad ───────────────────────────────────
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(150, 150, 150);
  doc.text('Guarde este documento en un lugar seguro.', cx, y, { align: 'center' });
  doc.text('No comparta sus credenciales con nadie.', cx, y + 4, { align: 'center' });

  y += 10;

  // ── Fecha de emisión ────────────────────────────────────
  doc.line(margen, y, ancho - margen, y);
  doc.setFontSize(5.5);
  doc.setTextColor(180, 180, 180);
  doc.text(
    `Emitido: ${new Date().toLocaleDateString('es-BO', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' })}`,
    cx, y + 4, { align: 'center' }
  );

  // ── Guardar ─────────────────────────────────────────────
  const nombreArchivo = `credencial_${(paciente.ci || 'paciente').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(nombreArchivo);
}


// ── Componente React ─────────────────────────────────────────
function TicketPaciente({ paciente, onCerrar, soloBoton = false }) {

  const handleDescargar = () => generarTicketPDF(paciente);

  // Modo solo botón: para la tabla de pacientes
  if (soloBoton) {
    return (
      <button
        type="button"
        className="btn btn-outline-primary btn-sm py-0 px-2 fw-bold"
        title="Descargar credencial PDF"
        onClick={handleDescargar}
      >
        🪪 Credencial
      </button>
    );
  }

  // Modo modal: aparece justo después del registro exitoso
  return (
    <div
      className="modal show d-block"
      style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
    >
      <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '420px' }}>
        <div className="modal-content border-0 shadow-lg">

          {/* Encabezado verde de éxito */}
          <div className="modal-header border-0 pb-0"
               style={{ background: 'linear-gradient(135deg,#16a34a,#15803d)', borderRadius: '12px 12px 0 0' }}>
            <div className="w-100 text-center py-2">
              <div style={{ fontSize: '2.5rem' }}>✅</div>
              <h5 className="fw-bold text-white mb-0">¡Paciente Registrado!</h5>
              <p className="text-white mb-2" style={{ opacity: 0.85, fontSize: '13px' }}>
                Historial clínico aperturado correctamente
              </p>
            </div>
          </div>

          <div className="modal-body p-4">

            {/* Vista previa del ticket */}
            <div className="rounded-3 border p-3 mb-3"
                 style={{ background: '#f8fafc', fontFamily: 'monospace' }}>

              {/* Header ticket preview */}
              <div className="text-center mb-3 p-2 rounded-2"
                   style={{ background: '#1e40af', color: 'white' }}>
                <div className="fw-bold" style={{ fontSize: '11px' }}>HOSPITAL PÚBLICO</div>
                <div style={{ fontSize: '10px', opacity: 0.85 }}>CREDENCIAL DE ACCESO</div>
              </div>

              {/* Código SUS */}
              <div className="text-center mb-3 p-2 rounded-2"
                   style={{ background: '#eff6ff', border: '1px dashed #93c5fd' }}>
                <div style={{ fontSize: '10px', color: '#1e40af', fontWeight: 600 }}>Código SUS</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e3a8a', letterSpacing: '1px' }}>
                  {paciente.codigo_asegurado || '—'}
                </div>
              </div>

              {/* Datos */}
              <div style={{ fontSize: '11px' }} className="mb-2">
                {[
                  ['Paciente', `${paciente.nombre} ${paciente.apellido}`],
                  ['C.I.',     paciente.ci],
                ].map(([k, v]) => (
                  <div key={k} className="d-flex justify-content-between py-1"
                       style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <span style={{ color: '#64748b' }}>{k}</span>
                    <span className="fw-bold">{v}</span>
                  </div>
                ))}
              </div>

              {/* Credenciales */}
              <div className="rounded-2 p-2 mt-2"
                   style={{ background: '#fef3c7', border: '1px solid #fcd34d' }}>
                <div className="text-center fw-bold mb-2"
                     style={{ fontSize: '10px', color: '#92400e' }}>
                  🔐 CREDENCIALES DE ACCESO
                </div>
                {[
                  ['Usuario',     paciente.username],
                  ['Contraseña',  paciente.password_plain],
                ].map(([k, v]) => (
                  <div key={k} className="d-flex justify-content-between"
                       style={{ fontSize: '11px', marginBottom: '2px' }}>
                    <span style={{ color: '#78350f' }}>{k}:</span>
                    <span className="fw-bold" style={{ fontFamily: 'Courier New', color: '#1c1917' }}>{v || '—'}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Aviso */}
            <div className="alert alert-warning py-2 small mb-3" style={{ fontSize: '12px' }}>
              ⚠️ <strong>Entrega este documento al paciente.</strong> Contiene sus credenciales para acceder al sistema.
            </div>

            {/* Botones */}
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-primary fw-bold w-100 py-2"
                onClick={handleDescargar}
              >
                📄 Descargar PDF / Imprimir
              </button>
              {onCerrar && (
                <button
                  type="button"
                  className="btn btn-outline-secondary fw-bold px-4"
                  onClick={onCerrar}
                >
                  Cerrar
                </button>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default TicketPaciente;