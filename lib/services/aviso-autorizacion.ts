// Mail al administrador cada vez que le llega un pedido de autorización.
// No lleva 'use server' a propósito: solo se usa desde el servidor.
import { crearTokenAutorizacion, type TipoAutorizacion } from '@/lib/services/tokens-autorizacion'

const destinatarioAviso = () => process.env.AVISO_FICHAJE_EMAIL

// Dirección pública del sistema (para armar el enlace del botón del mail).
function urlBase(): string | null {
  const configurada = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL
  const candidata =
    configurada ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '')
  if (!candidata) return null
  const conProtocolo = /^https?:\/\//i.test(candidata) ? candidata : `https://${candidata}`
  return conProtocolo.replace(/\/+$/, '')
}

function escaparHtml(texto: string) {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function armarHtml(detalle: string, enlace: string | null) {
  const lineas = escaparHtml(detalle).replace(/\n/g, '<br>')
  const boton = enlace
    ? `<p style="margin:24px 0;">
         <a href="${escaparHtml(enlace)}" style="background:#111c33;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px;display:inline-block;">
           Revisar y resolver
         </a>
       </p>
       <p style="font-size:12px;color:#64748b;">Al tocar el botón se abre un enlace que dura 1 hora; si vence, volvé a tocar el botón del mail para generar otro. Es personal: no lo reenvíes.</p>`
    : `<p>Entrá a la sección Autorizaciones del sistema para resolverlo.</p>`
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#0f172a;max-width:520px;">
    <p>${lineas}</p>
    ${boton}
  </div>`
}

/**
 * Nunca lanza error: si el mail falla, el pedido igual queda registrado.
 * Si se indica `autorizacion`, el mail lleva un botón con un enlace único
 * (que vence) para resolver el pedido sin iniciar sesión.
 */
export async function avisarAutorizacion(
  asunto: string,
  detalle: string,
  autorizacion?: { tipo: TipoAutorizacion; entidadId: string }
) {
  const apiKey = process.env.RESEND_API_KEY
  // El destinatario se toma solo de la variable de entorno (no se escribe en el código)
  const destinatario = destinatarioAviso()
  if (!apiKey || !destinatario) {
    console.error('[Aviso autorización] Falta configurar RESEND_API_KEY o AVISO_FICHAJE_EMAIL.')
    return
  }

  try {
    let enlace: string | null = null
    if (autorizacion) {
      const base = urlBase()
      if (!base) {
        console.error('[Aviso autorización] Falta NEXT_PUBLIC_SITE_URL: el mail va sin botón.')
      } else {
        const token = await crearTokenAutorizacion(autorizacion.tipo, autorizacion.entidadId)
        if (token) enlace = `${base}/autorizar/abrir/${token}`
      }
    }

    const texto = enlace
      ? `${detalle}\n\nPara resolverlo entrá a este enlace (al abrirlo dura 1 hora; si vence, volvé a abrirlo para generar otro. No lo reenvíes):\n${enlace}`
      : `${detalle}\n\nEntrá a la sección Autorizaciones del sistema para resolverlo.`

    const respuesta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? 'Gráfica <onboarding@resend.dev>',
        to: [destinatario],
        subject: `Autorización pendiente: ${asunto}`,
        text: texto,
        html: armarHtml(detalle, enlace),
      }),
      signal: AbortSignal.timeout(5000),
    })
    if (!respuesta.ok) {
      console.error('[Aviso autorización] Resend', respuesta.status, await respuesta.text())
    }
  } catch (error) {
    console.error('[Aviso autorización]', error)
  }
}
