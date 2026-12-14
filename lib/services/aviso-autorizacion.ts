// Mail al administrador cada vez que le llega un pedido de autorización.
// No lleva 'use server' a propósito: solo se usa desde el servidor.
const destinatarioAviso = () => process.env.AVISO_FICHAJE_EMAIL

/** Nunca lanza error: si el mail falla, el pedido igual queda registrado. */
export async function avisarAutorizacion(asunto: string, detalle: string) {
  const apiKey = process.env.RESEND_API_KEY
  // El destinatario se toma solo de la variable de entorno (no se escribe en el código)
  const destinatario = destinatarioAviso()
  if (!apiKey || !destinatario) {
    console.error('[Aviso autorización] Falta configurar RESEND_API_KEY o AVISO_FICHAJE_EMAIL.')
    return
  }

  try {
    const respuesta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? 'Gráfica <onboarding@resend.dev>',
        to: [destinatario],
        subject: `Autorización pendiente: ${asunto}`,
        text: `${detalle}\n\nEntrá a la sección Autorizaciones del sistema para resolverlo.`,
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
