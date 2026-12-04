import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { TOLERANCIA_MIN, TURNOS_FICHAJE, esDiaHabilArg, inicioDeTurno } from '@/lib/utils/horario-fichaje'

// Control de ingreso: se llama a las 9:10 (?turno=manana) y a las 17:10 (?turno=tarde)
// desde un servicio externo (ver docs/fase7-configuracion.md).
// Si ningún empleado fichó la entrada de ese turno, se manda un mail de aviso.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const turnoParam = request.nextUrl.searchParams.get('turno')
  const turno = TURNOS_FICHAJE.find((t) => t.id === turnoParam)
  if (!turno) {
    return NextResponse.json({ error: 'Parámetro turno inválido (manana o tarde).' }, { status: 400 })
  }

  const ahora = new Date()
  if (!esDiaHabilArg(ahora)) {
    return NextResponse.json({ omitido: 'No es un día hábil.' })
  }

  const desde = new Date(inicioDeTurno(turno.id, ahora).getTime() - TOLERANCIA_MIN * 60 * 1000)

  const { data: fichajes, error } = await createAdminClient()
    .from('fichajes')
    .select('id, usuarios(rol)')
    .gte('entrada', desde.toISOString())
    .lte('entrada', ahora.toISOString())

  if (error) {
    console.error('[Control de ingreso]', error.message)
    return NextResponse.json({ error: 'No se pudo consultar los fichajes.' }, { status: 500 })
  }

  // Cuenta cualquier empleado (los administradores no cuentan)
  const hayEmpleado = (fichajes ?? []).some((f) => {
    const u = Array.isArray(f.usuarios) ? f.usuarios[0] : f.usuarios
    return u?.rol !== 'administrador'
  })
  if (hayEmpleado) return NextResponse.json({ enviado: false, motivo: 'Hay un empleado fichado.' })

  // El destinatario se toma solo de la variable de entorno (no se escribe en el código)
  const destinatario = process.env.AVISO_FICHAJE_EMAIL
  if (!destinatario) {
    return NextResponse.json({ error: 'Falta configurar AVISO_FICHAJE_EMAIL.' }, { status: 500 })
  }

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'Falta configurar RESEND_API_KEY.' }, { status: 500 })
  }

  const horaLimite = `${String(turno.inicioHs).padStart(2, '0')}:${String(TOLERANCIA_MIN).padStart(2, '0')}`
  const respuesta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.RESEND_FROM ?? 'Gráfica <onboarding@resend.dev>',
      to: [destinatario],
      subject: `Aviso: nadie fichó el ingreso del turno ${turno.etiqueta}`,
      text:
        `Pasaron las ${horaLimite} y ningún empleado fichó la entrada del turno ${turno.etiqueta}.\\n\\n` +
        'Este aviso se genera automáticamente desde el sistema de la gráfica.',
    }),
  })

  if (!respuesta.ok) {
    // Se devuelve el motivo que informa Resend para poder diagnosticarlo desde cron-job.org.
    // (La ruta está protegida por CRON_SECRET y la respuesta no incluye ninguna clave.)
    const detalle = await respuesta.text()
    console.error('[Control de ingreso] Resend', respuesta.status, detalle)
    return NextResponse.json(
      {
        error: 'No se pudo enviar el mail.',
        resend: { estado: respuesta.status, respuesta: detalle.slice(0, 500) },
        remitente: process.env.RESEND_FROM ?? '(sin RESEND_FROM: se usa onboarding@resend.dev)',
      },
      { status: 502 }
    )
  }
  return NextResponse.json({ enviado: true })
}
