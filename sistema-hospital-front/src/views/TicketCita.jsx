import React from 'react';

// ============================================================
// TicketCita — genera PDF de confirmación de cita médica
// Misma estructura que TicketPaciente.jsx
// Props:
//   cita → { codigo_ficha, nombre_paciente, ci_paciente,
//             nombre_medico, nombre_especialidad,
//             numero_sala, fecha, hora }
//   onCerrar → fn para cerrar el modal
// ============================================================

function cargarJsPDF() {
  return new Promise((resolve) => {
    if (window.jspdf) return resolve(window.jspdf.jsPDF);
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.onload = () => resolve(window.jspdf.jsPDF);
    document.head.appendChild(script);
  });
}

async function generarTicketCitaPDF(cita) {
  const jsPDF = await cargarJsPDF();

  const ancho = 80;
  const alto  = 130;
  const doc   = new jsPDF({ unit: 'mm', format: [ancho, alto] });
  const cx    = ancho / 2;
  const mg    = 6;
  let   y     = 8;

  // ── Encabezado verde ────────────────────────────────────
  doc.setFillColor(22, 163, 74);
  doc.rect(0, 0, ancho, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('HOSPITAL PÚBLICO', cx, y + 3, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('Sistema de Control Clínico', cx, y + 8, { align: 'center' });
  doc.text('COMPROBANTE DE CITA MÉDICA', cx, y + 13, { align: 'center' });

  y = 28;

  // ── Número de ficha destacado ───────────────────────────
  doc.setFillColor(240, 253, 244);
  doc.roundedRect(mg, y, ancho - mg * 2, 14, 2, 2, 'F');
  doc.setDrawColor(22, 163, 74);
  doc.setLineWidth(0.4);
  doc.roundedRect(mg, y, ancho - mg * 2, 14, 2, 2, 'S');
  doc.setTextColor(22, 163, 74);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.text('N° de Ficha', cx, y + 4.5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(String(cita.codigo_ficha || '—'), cx, y + 11, { align: 'center' });

  y = 48;

  // ── Separador ───────────────────────────────────────────
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(mg, y, ancho - mg, y);
  y += 4;

  // ── Datos del paciente ──────────────────────────────────
  const fila = (etiqueta, valor) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);
    doc.text(etiqueta, mg, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 30, 30);
    const v = String(valor || '—');
    doc.text(v.length > 28 ? v.substring(0, 26) + '…' : v, mg + 24, y);
    y += 5.5;
  };

  fila('Paciente:', cita.nombre_paciente);
  fila('C.I.:',    cita.ci_paciente);

  y += 1;
  doc.setDrawColor(220, 220, 220);
  doc.line(mg, y, ancho - mg, y);
  y += 4;

  // ── Bloque azul: fecha y hora ───────────────────────────
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(mg, y, ancho - mg * 2, 18, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(30, 64, 175);
  doc.text('FECHA Y HORA DE ATENCIÓN', cx, y + 4.5, { align: 'center' });
  doc.setFontSize(10);
  doc.setTextColor(15, 40, 120);
  doc.text(String(cita.fecha || '—'), cx, y + 10, { align: 'center' });
  doc.setFontSize(13);
  doc.setFont('courier', 'bold');
  doc.setTextColor(22, 78, 180);
  doc.text(String(cita.hora || '—'), cx, y + 16, { align: 'center' });

  y += 23;

  // ── Médico y especialidad ───────────────────────────────
  doc.setDrawColor(220, 220, 220);
  doc.line(mg, y, ancho - mg, y);
  y += 4;

  fila('Médico:',      cita.nombre_medico);
  fila('Especialidad:', cita.nombre_especialidad);
  if (cita.numero_sala) fila('Consultorio:', cita.numero_sala);

  y += 2;
  doc.setDrawColor(200, 200, 200);
  doc.line(mg, y, ancho - mg, y);
  y += 4;

  // ── Instrucciones ───────────────────────────────────────
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(120, 120, 120);
  doc.text('Preséntese 15 min antes con este comprobante', cx, y, { align: 'center' });
  doc.text('y su cédula de identidad original.', cx, y + 3.5, { align: 'center' });

  y += 9;

  // ── Fecha de emisión ────────────────────────────────────
  doc.setFontSize(5.5);
  doc.setTextColor(180, 180, 180);
  doc.text(
    `Emitido: ${new Date().toLocaleDateString('es-BO', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })}`,
    cx, y, { align: 'center' }
  );

  doc.save(`cita_${String(cita.codigo_ficha || 'ficha').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
}

// ── Componente React ─────────────────────────────────────────
function TicketCita({ cita, onCerrar }) {
  return (
    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
      <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '420px' }}>
        <div className="modal-content border-0 shadow-lg">

          {/* Encabezado */}
          <div className="modal-header border-0 pb-0"
               style={{ background: 'linear-gradient(135deg,#16a34a,#15803d)', borderRadius: '12px 12px 0 0' }}>
            <div className="w-100 text-center py-2">
              <div style={{ fontSize: '2.2rem' }}>🎟️</div>
              <h5 className="fw-bold text-white mb-0">¡Cita Registrada!</h5>
              <p className="text-white mb-2" style={{ opacity: 0.85, fontSize: '13px' }}>
                Ficha generada correctamente en el sistema
              </p>
            </div>
          </div>

          <div className="modal-body p-4">

            {/* Vista previa */}
            <div className="rounded-3 border p-3 mb-3" style={{ background: '#f8fafc' }}>

              {/* N° Ficha */}
              <div className="text-center mb-3 p-2 rounded-2"
                   style={{ background: '#f0fdf4', border: '1.5px solid #86efac' }}>
                <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: 600 }}>N° de Ficha</div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: '#15803d',
                               letterSpacing: '2px', fontFamily: 'monospace' }}>
                  {cita.codigo_ficha || '—'}
                </div>
              </div>

              {/* Fecha y hora */}
              <div className="text-center mb-3 p-2 rounded-2"
                   style={{ background: '#eff6ff', border: '1px dashed #93c5fd' }}>
                <div style={{ fontSize: '10px', color: '#1d4ed8', fontWeight: 600 }}>
                  📅 Fecha y Hora de Atención
                </div>
                <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e40af', marginTop: '2px' }}>
                  {cita.fecha}
                </div>
                <div style={{ fontSize: '20px', fontWeight: 700, color: '#1d4ed8',
                               fontFamily: 'monospace', letterSpacing: '2px' }}>
                  {cita.hora}
                </div>
              </div>

              {/* Datos */}
              <div style={{ fontSize: '11px' }}>
                {[
                  ['Paciente',     cita.nombre_paciente],
                  ['C.I.',         cita.ci_paciente],
                  ['Médico',       cita.nombre_medico],
                  ['Especialidad', cita.nombre_especialidad],
                  cita.numero_sala ? ['Consultorio', cita.numero_sala] : null,
                ].filter(Boolean).map(([k, v]) => (
                  <div key={k} className="d-flex justify-content-between py-1"
                       style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <span style={{ color: '#64748b' }}>{k}</span>
                    <span className="fw-bold text-end" style={{ maxWidth: '55%' }}>{v || '—'}</span>
                  </div>
                ))}
              </div>

              <div className="text-center mt-2" style={{ fontSize: '10px', color: '#94a3b8' }}>
                Preséntese 15 min antes con este comprobante y su C.I.
              </div>
            </div>

            {/* Botones */}
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-success fw-bold w-100 py-2"
                onClick={() => generarTicketCitaPDF(cita)}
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

export default TicketCita;