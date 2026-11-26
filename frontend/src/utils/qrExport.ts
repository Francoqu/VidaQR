import { jsPDF } from 'jspdf';
import {
  STICKER_TEMPLATES,
  scaleStickerTemplate,
  type StickerTemplateId,
} from '../config/stickerTemplates';

export function getStickerPdfDimensions(
  templateId: StickerTemplateId,
  customSizeMm?: { width: number; height: number }
): { widthMm: number; heightMm: number } {
  if (customSizeMm) return { widthMm: customSizeMm.width, heightMm: customSizeMm.height };
  const template = STICKER_TEMPLATES[templateId];
  return { widthMm: template.widthMm, heightMm: template.heightMm };
}

function svgToPngDataUrl(svgElementId: string, size = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const svgEl = document.getElementById(svgElementId);
    if (!svgEl) {
      reject(new Error('No se encontró el código QR para exportar.'));
      return;
    }

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('No se pudo inicializar el lienzo.'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Error al renderizar el código QR.'));
    };
    img.src = url;
  });
}

function drawCropMarks(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const mark = 4;
  const gap = 1.5;
  doc.setDrawColor(152, 162, 179);
  doc.setLineWidth(0.3);

  // Esquina superior izquierda
  doc.line(x - gap - mark, y, x - gap, y);
  doc.line(x, y - gap - mark, x, y - gap);
  // Esquina superior derecha
  doc.line(x + w + gap, y, x + w + gap + mark, y);
  doc.line(x + w, y - gap - mark, x + w, y - gap);
  // Esquina inferior izquierda
  doc.line(x - gap - mark, y + h, x - gap, y + h);
  doc.line(x, y + h + gap, x, y + h + gap + mark);
  // Esquina inferior derecha
  doc.line(x + w + gap, y + h, x + w + gap + mark, y + h);
  doc.line(x + w, y + h + gap, x + w, y + h + gap + mark);
}

export async function downloadStickerPdf(
  svgElementId: string,
  options: {
    shortUrl: string;
    fullUrl: string;
    nfcUrl: string;
    nombre: string;
    etiqueta?: string;
    tipoSangre?: string;
    alergiaGrave?: string;
    includeCriticalData: boolean;
    includeBlood?: boolean;
    includeAllergy?: boolean;
    templateId: StickerTemplateId;
    scalePercent?: number;
    includeNfc?: boolean;
    customSizeMm?: { width: number; height: number };
  }
): Promise<void> {
  const qrPng = await svgToPngDataUrl(svgElementId, 720);
  const scaledTemplate = scaleStickerTemplate(STICKER_TEMPLATES[options.templateId], options.scalePercent ?? 100);
  const dimensions = getStickerPdfDimensions(options.templateId, options.customSizeMm);
  const tpl = options.customSizeMm
    ? { ...scaledTemplate, ...dimensions, qrMm: Math.min(options.customSizeMm.width, options.customSizeMm.height) * 0.62 }
    : scaledTemplate;
  const showBlood = options.includeBlood ?? options.includeCriticalData;
  const showAllergy = options.includeAllergy ?? options.includeCriticalData;
  const domain = new URL(options.fullUrl).host;

  const drawNfcMark = (x: number, y: number) => {
    doc.setFillColor(21, 112, 239);
    doc.circle(x, y, 3.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.5);
    doc.text('N', x, y + 1.5, { align: 'center' });
  };

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const x = (210 - tpl.widthMm) / 2;
  const y = 30;

  drawCropMarks(doc, x, y, tpl.widthMm, tpl.heightMm);

  doc.setDrawColor(234, 236, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, tpl.widthMm, tpl.heightMm, 3, 3, 'FD');

  if (tpl.id === 'billetera') {
    // FRENTE: Tarjeta tamaño crédito (85.6 × 54 mm) con QR
    doc.setFillColor(217, 45, 32);
    doc.rect(x, y, tpl.widthMm, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(
      'FRENTE · EMERGENCIA MÉDICA – ESCANEE AQUÍ',
      x + tpl.widthMm / 2,
      y + 6.5,
      { align: 'center' }
    );

    doc.addImage(qrPng, 'PNG', x + 5, y + 13, tpl.qrMm, tpl.qrMm);
    const textX = x + 5 + tpl.qrMm + 5;
    if (options.includeNfc) drawNfcMark(textX + 3, y + 16);
    doc.setTextColor(16, 24, 40);
    doc.setFontSize(9.5);
    doc.text(options.nombre, textX, y + 22, { maxWidth: 40 });

    if (options.etiqueta) {
      doc.setTextColor(71, 84, 103);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(options.etiqueta, textX, y + 31, { maxWidth: 40 });
    }

    doc.setTextColor(71, 84, 103);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(domain, textX, y + 40, { maxWidth: 40 });
    doc.text(options.shortUrl, textX, y + 46, { maxWidth: 40 });

    // REVERSO: Tarjeta tamaño crédito (85.6 × 54 mm) con datos si lo autoriza
    const backY = y + tpl.heightMm + 16;
    drawCropMarks(doc, x, backY, tpl.widthMm, tpl.heightMm);
    doc.setDrawColor(234, 236, 240);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, backY, tpl.widthMm, tpl.heightMm, 3, 3, 'FD');

    doc.setFillColor(16, 24, 40);
    doc.rect(x, backY, tpl.widthMm, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('REVERSO · VIDAQR EMERGENCIA', x + tpl.widthMm / 2, backY + 6.5, {
      align: 'center',
    });

    doc.setTextColor(16, 24, 40);
    doc.setFontSize(9);
    doc.text(options.nombre, x + 6, backY + 18, { maxWidth: tpl.widthMm - 12 });

    let cursorBackY = backY + 26;
    if (showBlood && options.tipoSangre) {
      doc.setTextColor(217, 45, 32);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(`Tipo de sangre: ${options.tipoSangre}`, x + 6, cursorBackY);
      cursorBackY += 6;
    }

    if (showAllergy && options.alergiaGrave) {
      doc.setTextColor(180, 35, 24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(`ALERGIA GRAVE: ${options.alergiaGrave}`, x + 6, cursorBackY, {
        maxWidth: tpl.widthMm - 12,
      });
      cursorBackY += 7;
    }

    if (!showBlood && !showAllergy) {
      doc.setTextColor(71, 84, 103);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(
        'Escanea el código QR del frente para consultar la ficha médica activa.',
        x + 6,
        cursorBackY,
        { maxWidth: tpl.widthMm - 12 }
      );
    }

    doc.setTextColor(71, 84, 103);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(
      'Datos declarados por el titular · vida.qr',
      x + tpl.widthMm / 2,
      backY + tpl.heightMm - 4,
      { align: 'center' }
    );
  } else {
    // Diseño vertical (parabrisas, casco, celular)
    const headerH = tpl.id === 'casco' ? 9 : 14;
    doc.setFillColor(217, 45, 32);
    doc.rect(x, y, tpl.widthMm, headerH, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(tpl.id === 'casco' ? 5.5 : 9);
    doc.text(
      'EMERGENCIA MÉDICA – ESCANEE AQUÍ',
      x + tpl.widthMm / 2,
      y + headerH * 0.65,
      { align: 'center' }
    );

    const qrX = x + (tpl.widthMm - tpl.qrMm) / 2;
    const qrY = y + headerH + 3;
    doc.addImage(qrPng, 'PNG', qrX, qrY, tpl.qrMm, tpl.qrMm);
    if (options.includeNfc) drawNfcMark(qrX + 3.5, qrY + 3.5);

    let cursorY = qrY + tpl.qrMm + (tpl.id === 'casco' ? 4 : 6);
    doc.setTextColor(16, 24, 40);
    doc.setFontSize(tpl.id === 'casco' ? 6.5 : 9);
    doc.text(options.nombre, x + tpl.widthMm / 2, cursorY, {
      align: 'center',
      maxWidth: tpl.widthMm - 6,
    });

    if (showBlood || showAllergy) {
      cursorY += tpl.id === 'casco' ? 3.5 : 5;
      doc.setTextColor(217, 45, 32);
      doc.setFontSize(tpl.id === 'casco' ? 6 : 8.5);
      const critText = [
        showBlood && options.tipoSangre ? `Sangre ${options.tipoSangre}` : '',
        showAllergy && options.alergiaGrave
          ? `GRAVE: ${options.alergiaGrave}`
          : '',
      ]
        .filter(Boolean)
        .join(' · ');
      if (critText) {
        doc.text(critText, x + tpl.widthMm / 2, cursorY, {
          align: 'center',
          maxWidth: tpl.widthMm - 6,
        });
      }
    }

    doc.setTextColor(71, 84, 103);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(tpl.id === 'casco' ? 4.5 : 7);
    doc.text(`${domain} · ${options.shortUrl}`, x + tpl.widthMm / 2, y + tpl.heightMm - 3.5, {
      align: 'center',
      maxWidth: tpl.widthMm - 4,
    });
  }

  doc.save(
    `VidaQR-${tpl.id}-${options.shortUrl.replace(/[^a-zA-Z0-9]/g, '-')}.pdf`
  );
}

export async function generateLockscreenImage(
  svgElementId: string,
  options: {
    shortUrl: string;
    nombre: string;
    tipoSangre?: string;
    alergiaGrave?: string;
    contacto?: string;
    width?: number;
    height?: number;
  }
): Promise<{ dataUrl: string; blob: Blob }> {
  const qrPng = await svgToPngDataUrl(svgElementId, 640);
  const canvas = document.createElement('canvas');
  canvas.width = options.width ?? 1080;
  canvas.height = options.height ?? 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo.');
  }

  const scale = Math.min(canvas.width / 1080, canvas.height / 1920);
  ctx.save();
  ctx.translate((canvas.width - 1080 * scale) / 2, (canvas.height - 1920 * scale) / 2);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#101828';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cardW = 820;
  const cardH = 1060;
  const cardX = (1080 - cardW) / 2;
  const cardY = 520;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 36);
  ctx.fill();

  const img = new Image();
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.src = qrPng;
  });

  ctx.drawImage(img, cardX + 170, cardY + 60, 480, 480);

  ctx.fillStyle = '#D92D20';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMERGENCIA MÉDICA – ESCANEE AQUÍ', 540, cardY + 600);

  ctx.fillStyle = '#101828';
  ctx.font = 'bold 38px Inter, sans-serif';
  ctx.fillText(options.nombre, 540, cardY + 670);

  let infoY = cardY + 735;
  if (options.tipoSangre) {
    ctx.fillStyle = '#D92D20';
    ctx.font = 'bold 34px Inter, sans-serif';
    ctx.fillText(`Tipo de sangre: ${options.tipoSangre}`, 540, infoY);
    infoY += 56;
  }

  if (options.alergiaGrave) {
    ctx.fillStyle = '#B42318';
    ctx.font = 'bold 30px Inter, sans-serif';
    ctx.fillText(`ALERGIA GRAVE: ${options.alergiaGrave}`, 540, infoY);
    infoY += 56;
  }

  if (options.contacto) {
    ctx.fillStyle = '#475467';
    ctx.font = '600 28px Inter, sans-serif';
    ctx.fillText(`Llamar: ${options.contacto}`, 540, infoY);
    infoY += 56;
  }

  ctx.fillStyle = '#475467';
  ctx.font = '500 26px Inter, sans-serif';
  ctx.fillText(options.shortUrl, 540, cardY + 995);

  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b ?? new Blob()), 'image/png');
  });

  return { dataUrl, blob };
}
