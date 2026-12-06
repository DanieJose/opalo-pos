export const useThermalPrint = () => {
  const printThermalDocument = (htmlContent: string, title = 'Ticket POS') => {
    if (!process.client) return;

    const existing = document.getElementById('opalo-thermal-print-frame');
    if (existing) {
      existing.remove();
    }

    const printFrame = document.createElement('iframe');
    printFrame.id = 'opalo-thermal-print-frame';
    printFrame.style.position = 'fixed';
    printFrame.style.left = '0';
    printFrame.style.top = '0';
    printFrame.style.width = '80mm';
    printFrame.style.height = '100vh';
    printFrame.style.border = 'none';
    printFrame.style.opacity = '0.01';
    printFrame.style.pointerEvents = 'none';
    printFrame.style.zIndex = '-9999';
    document.body.appendChild(printFrame);

    const frameWindow = printFrame.contentWindow;
    if (!frameWindow) {
      window.print();
      return;
    }

    const doc = frameWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <title>${title}</title>
        <style>
          @page {
            size: 80mm auto;
            margin: 0mm;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            border-width: 0;
            border-style: solid;
          }
          html, body {
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            font-family: 'Courier New', Courier, monospace;
            font-size: 11px;
            line-height: 1.35;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          body {
            display: flex;
            justify-content: center;
            align-items: flex-start;
          }
          .ticket-sheet {
            width: 72mm;
            max-width: calc(100% - 4mm);
            margin: 0 auto;
            padding: 3mm 2.5mm 6mm 2.5mm;
            background: #ffffff;
            color: #000000;
          }
          @media print {
            html, body {
              width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
              display: flex !important;
              justify-content: center !important;
            }
            .ticket-sheet {
              width: 72mm !important;
              max-width: calc(100% - 4mm) !important;
              margin: 0 auto !important;
              padding: 2mm 2.5mm 5mm 2.5mm !important;
            }
          }
          img {
            max-height: 46px;
            max-width: 130px;
            display: block;
            margin: 0 auto 6px auto;
            filter: grayscale(100%) contrast(120%);
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .text-left { text-align: left; }
          .font-bold { font-weight: bold; }
          .font-black { font-weight: 900; }
          .font-mono { font-family: 'Courier New', Courier, monospace; }
          .flex { display: flex; width: 100%; }
          .justify-between { justify-content: space-between; align-items: baseline; gap: 6px; }
          .items-center { align-items: center; }
          .grid { display: grid; }
          .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .gap-4 { gap: 12px; }
          /* Líneas horizontales limpias sin puntos ni bordes laterales */
          .border-t {
            border-top: 1px solid #000000 !important;
            border-left: 0 !important;
            border-right: 0 !important;
          }
          .border-b {
            border-bottom: 1px solid #000000 !important;
            border-left: 0 !important;
            border-right: 0 !important;
          }
          .border-b-2 {
            border-bottom: 1.5px solid #000000 !important;
            border-left: 0 !important;
            border-right: 0 !important;
          }
          .border-dashed,
          .border-dotted,
          .border-slate-200,
          .border-slate-300,
          .border-slate-400 {
            border-left: 0 !important;
            border-right: 0 !important;
            border-style: solid !important;
          }
          .py-1 { padding-top: 4px; padding-bottom: 4px; }
          .py-1\\.5 { padding-top: 5px; padding-bottom: 5px; }
          .py-2 { padding-top: 7px; padding-bottom: 7px; }
          .p-1\\.5 { padding: 5px; }
          .p-2 { padding: 7px; }
          .pb-1 { padding-bottom: 3px; }
          .pb-4 { padding-bottom: 10px; }
          .pt-1 { padding-top: 4px; }
          .pt-2 { padding-top: 6px; }
          .pt-4 { padding-top: 12px; }
          .my-1 { margin-top: 3px; margin-bottom: 3px; }
          .my-1\\.5 { margin-top: 5px; margin-bottom: 5px; }
          .my-2 { margin-top: 7px; margin-bottom: 7px; }
          .mb-1 { margin-bottom: 3px; }
          .mb-1\\.5 { margin-bottom: 5px; }
          .mb-2 { margin-bottom: 6px; }
          .mb-3 { margin-bottom: 8px; }
          .mt-1 { margin-top: 4px; }
          .mt-2 { margin-top: 6px; }
          .mt-3 { margin-top: 8px; }
          .mt-4 { margin-top: 12px; }
          .mt-8 { margin-top: 24px; }
          .mr-2 { margin-right: 6px; }
          .pl-2 { padding-left: 6px; }
          .text-xs { font-size: 11px; }
          .text-sm { font-size: 12.5px; }
          .text-\\[11px\\] { font-size: 11px; }
          .text-\\[10px\\] { font-size: 10px; }
          .text-\\[9px\\] { font-size: 9px; }
          .text-\\[8px\\] { font-size: 8px; }
          .uppercase { text-transform: uppercase; }
          .tracking-wider { letter-spacing: 0.04em; }
          .tracking-tight { letter-spacing: -0.02em; }
          .truncate {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
          .shrink-0 { flex-shrink: 0; }
          .break-all { word-break: break-all; }
          .whitespace-pre-line { white-space: pre-line; }
          .leading-relaxed { line-height: 1.4; }
          .space-y-0\\.5 > * + * { margin-top: 2px; }
          .space-y-1 > * + * { margin-top: 3px; }
          .space-y-1\\.5 > * + * { margin-top: 5px; }
          /* Alto contraste térmico */
          .text-slate-400,
          .text-slate-500,
          .text-slate-600,
          .text-slate-700,
          .text-slate-800,
          .text-slate-900,
          .text-rose-700,
          .text-rose-800,
          .text-emerald-700,
          .text-emerald-800,
          .text-blue-800 {
            color: #000000 !important;
          }
          .bg-rose-50,
          .bg-slate-50 {
            background: transparent !important;
            border: 1px solid #000000 !important;
            border-radius: 0 !important;
          }
          .rounded, .rounded-lg { border-radius: 0 !important; }
        </style>
      </head>
      <body>
        <div class="ticket-sheet">
          ${htmlContent}
        </div>
      </body>
      </html>
    `);
    doc.close();

    const triggerPrint = () => {
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch (e) {
        console.error('Error al imprimir documento térmico:', e);
        window.print();
      }
    };

    const images = Array.from(doc.images || []);
    if (images.length === 0) {
      setTimeout(triggerPrint, 200);
      return;
    }

    let pending = images.filter((img) => !img.complete).length;
    if (pending === 0) {
      setTimeout(triggerPrint, 200);
      return;
    }

    let fired = false;
    const done = () => {
      if (fired) return;
      fired = true;
      setTimeout(triggerPrint, 150);
    };

    images.forEach((img) => {
      if (!img.complete) {
        img.onload = () => {
          pending -= 1;
          if (pending <= 0) done();
        };
        img.onerror = () => {
          pending -= 1;
          if (pending <= 0) done();
        };
      }
    });

    setTimeout(done, 1200);
  };

  return { printThermalDocument };
};
