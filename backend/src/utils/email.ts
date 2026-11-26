import { Resend } from 'resend';
import { env } from '../config/env.js';

export interface SentEmailRecord {
  to: string;
  subject: string;
  html: string;
  code?: string;
  sentAt: string;
}

const testOutbox: SentEmailRecord[] = [];
const resendClient = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export function getTestEmailOutbox(): SentEmailRecord[] {
  return [...testOutbox];
}

export function clearTestEmailOutbox(): void {
  testOutbox.length = 0;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="es-EC">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#F9FAFB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#101828;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #EAECF0;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="padding:20px 24px;border-bottom:1px solid #EAECF0;background:#FFFFFF;">
        <span style="display:inline-block;width:10px;height:10px;border-radius:999px;background:#D92D20;margin-right:8px;"></span>
        <strong style="font-size:16px;color:#101828;">VidaQR</strong>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:14px;line-height:22px;color:#344054;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;border-top:1px solid #EAECF0;background:#F9FAFB;font-size:12px;line-height:18px;color:#667085;">
        Este es un mensaje automático de seguridad de VidaQR. Si no reconoces esta actividad, cambia tu contraseña de inmediato.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function dispatchEmail(
  to: string,
  subject: string,
  html: string,
  metaCode?: string
): Promise<void> {
  if (env.NODE_ENV === 'test' || !resendClient) {
    testOutbox.push({
      to,
      subject,
      html,
      code: metaCode,
      sentAt: new Date().toISOString(),
    });
    return;
  }

  await resendClient.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject,
    html,
  });
}

export async function sendVerificationEmail(
  to: string,
  nombre: string,
  code: string
): Promise<void> {
  const html = wrapLayout(
    'Verifica tu correo en VidaQR',
    `<h1 style="margin:0 0 12px;font-size:18px;color:#101828;">Verifica tu correo electrónico</h1>
     <p style="margin:0 0 16px;">Hola ${escapeHtml(nombre)}, usa el siguiente código de 6 dígitos para confirmar tu cuenta en VidaQR:</p>
     <div style="margin:20px 0;padding:14px 18px;background:#F2F4F7;border-radius:12px;text-align:center;font-size:26px;font-weight:700;letter-spacing:6px;color:#101828;">
       ${escapeHtml(code)}
     </div>
     <p style="margin:0;font-size:13px;color:#475467;">Este código caduca en 10 minutos. Nunca lo compartas con terceros.</p>`
  );

  await dispatchEmail(to, 'Código de verificación — VidaQR', html, code);
}

export async function sendPasswordRecoveryEmail(
  to: string,
  nombre: string,
  code: string
): Promise<void> {
  const html = wrapLayout(
    'Recuperación de contraseña — VidaQR',
    `<h1 style="margin:0 0 12px;font-size:18px;color:#101828;">Recupera tu contraseña</h1>
     <p style="margin:0 0 16px;">Hola ${escapeHtml(nombre)}, recibimos una solicitud para restablecer tu contraseña. Ingresa este código en la aplicación:</p>
     <div style="margin:20px 0;padding:14px 18px;background:#F2F4F7;border-radius:12px;text-align:center;font-size:26px;font-weight:700;letter-spacing:6px;color:#101828;">
       ${escapeHtml(code)}
     </div>
     <p style="margin:0;font-size:13px;color:#475467;">El código es válido por 10 minutos. Si no solicitaste este cambio, ignora este correo.</p>`
  );

  await dispatchEmail(to, 'Recuperación de contraseña — VidaQR', html, code);
}

export async function sendTwoFactorCodeEmail(
  to: string,
  nombre: string,
  code: string
): Promise<void> {
  const html = wrapLayout(
    'Código de verificación en dos pasos — VidaQR',
    `<h1 style="margin:0 0 12px;font-size:18px;color:#101828;">Código de acceso (2FA)</h1>
     <p style="margin:0 0 16px;">Hola ${escapeHtml(nombre)}, ingresa este código de un solo uso para completar tu verificación en dos pasos:</p>
     <div style="margin:20px 0;padding:14px 18px;background:#FEF3F2;border:1px solid #FECDCA;border-radius:12px;text-align:center;font-size:26px;font-weight:700;letter-spacing:6px;color:#B42318;">
       ${escapeHtml(code)}
     </div>
     <p style="margin:0;font-size:13px;color:#475467;">Caduca en 10 minutos.</p>`
  );

  await dispatchEmail(to, 'Código de seguridad 2FA — VidaQR', html, code);
}

export async function sendSecurityLoginAlertEmail(
  to: string,
  nombre: string,
  dispositivo: string,
  fechaIso: string
): Promise<void> {
  const html = wrapLayout(
    'Nuevo inicio de sesión detectado — VidaQR',
    `<h1 style="margin:0 0 12px;font-size:18px;color:#101828;">Nuevo inicio de sesión</h1>
     <p style="margin:0 0 12px;">Hola ${escapeHtml(nombre)}, se inició sesión en tu cuenta de VidaQR.</p>
     <ul style="margin:0 0 16px;padding-left:18px;color:#344054;">
       <li><strong>Dispositivo:</strong> ${escapeHtml(dispositivo)}</li>
       <li><strong>Fecha y hora (UTC):</strong> ${escapeHtml(fechaIso)}</li>
     </ul>
     <p style="margin:0;font-size:13px;color:#475467;">Si fuiste tú, no necesitas hacer nada. Si no reconoces este acceso, cierra todas tus sesiones desde Ajustes.</p>`
  );

  await dispatchEmail(to, 'Aviso de seguridad: nuevo inicio de sesión — VidaQR', html);
}

export async function sendContactConfirmationEmail(params: {
  to: string;
  contactName: string;
  ownerName: string;
  confirmUrl: string;
}): Promise<void> {
  const html = wrapLayout(
    'Te registraron como contacto de emergencia — VidaQR',
    `<h1 style="margin:0 0 12px;font-size:18px;color:#101828;">Confirmación de contacto de emergencia</h1>
     <p style="margin:0 0 12px;">Hola ${escapeHtml(params.contactName)},</p>
     <p style="margin:0 0 12px;"><strong>${escapeHtml(params.ownerName)}</strong> te registró como su contacto de emergencia en <strong>VidaQR</strong>, una herramienta que permite a paramédicos y rescatistas consultar datos médicos vitales mediante un código QR en caso de accidente.</p>
     <p style="margin:0 0 16px;">Puedes aceptar o rechazar recibir avisos cuando su código QR sea escaneado:</p>
     <p style="margin:20px 0;text-align:center;">
       <a href="${escapeHtml(params.confirmUrl)}" style="display:inline-block;padding:12px 20px;background:#D92D20;color:#FFFFFF;text-decoration:none;border-radius:10px;font-weight:600;">
         Confirmar o rechazar
       </a>
     </p>
     <p style="margin:0;font-size:12px;color:#475467;">Enlace directo: ${escapeHtml(params.confirmUrl)}</p>`
  );

  await dispatchEmail(
    params.to,
    `${params.ownerName} te agregó como contacto de emergencia — VidaQR`,
    html
  );
}

export async function sendContactRejectedOwnerEmail(params: {
  to: string;
  ownerName: string;
  contactName: string;
}): Promise<void> {
  const html = wrapLayout(
    'Un contacto rechazó la invitación — VidaQR',
    `<h1 style="margin:0 0 12px;font-size:18px;color:#101828;">Aviso sobre contacto de emergencia</h1>
     <p style="margin:0 0 12px;">Hola ${escapeHtml(params.ownerName)},</p>
     <p style="margin:0 0 12px;">Te informamos que <strong>${escapeHtml(params.contactName)}</strong> rechazó la solicitud para ser contacto de emergencia en tu ficha VidaQR y no recibirá avisos.</p>
     <p style="margin:0;font-size:13px;color:#475467;">Te recomendamos designar otro contacto de confianza desde la sección Contactos y privacidad.</p>`
  );

  await dispatchEmail(
    params.to,
    'Actualización de contacto de emergencia — VidaQR',
    html
  );
}

export async function sendScanAlertEmail(params: {
  to: string;
  subject: string;
  titulo: string;
  mensaje: string;
  mapaUrl?: string;
}): Promise<void> {
  const mapaHtml = params.mapaUrl
    ? `<p style="margin:16px 0;"><a href="${escapeHtml(params.mapaUrl)}" style="display:inline-block;padding:10px 16px;background:#1570EF;color:#FFFFFF;text-decoration:none;border-radius:10px;font-weight:600;">Ver ubicación aproximada en el mapa</a></p>`
    : '';
  const html = wrapLayout(
    params.subject,
    `<h1 style="margin:0 0 12px;font-size:18px;color:#B42318;">${escapeHtml(params.titulo)}</h1>
     <p style="margin:0 0 12px;">${escapeHtml(params.mensaje)}</p>
     ${mapaHtml}
     <p style="margin:0;font-size:12px;color:#475467;">Si fue una prueba o un escaneo accidental, puedes revisarlo en tu historial de accesos.</p>`
  );
  await dispatchEmail(params.to, params.subject, html);
}

export async function sendReviewReminderEmail(params: {
  to: string;
  nombre: string;
  meses: number;
}): Promise<void> {
  const html = wrapLayout(
    'Recordatorio de revisión de tu ficha médica — VidaQR',
    `<h1 style="margin:0 0 12px;font-size:18px;color:#101828;">Es momento de revisar tu ficha VidaQR</h1>
     <p style="margin:0 0 12px;">Hola ${escapeHtml(params.nombre)}, han pasado ${params.meses} meses desde tu última confirmación.</p>
     <p style="margin:0;">Ingresa a VidaQR para verificar que tus alergias, medicamentos y contactos de emergencia sigan actualizados.</p>`
  );
  await dispatchEmail(
    params.to,
    'Recordatorio: revisa tu ficha médica VidaQR',
    html
  );
}
