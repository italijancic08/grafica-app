import { NextResponse, type NextRequest } from 'next/server'
import { abrirVentanaAutorizacion } from '@/lib/services/tokens-autorizacion'

export const dynamic = 'force-dynamic'

// Destino del botón del mail. Genera el enlace de trabajo (1 hora desde ahora) o
// reutiliza el que sigue vigente, y redirige. No resuelve nada por sí mismo.
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const resultado = await abrirVentanaAutorizacion(token).catch((error) => {
    console.error('[Autorizar] abrir', error)
    return { ok: false as const, motivo: 'invalido' as const }
  })

  const destino = request.nextUrl.clone()
  destino.search = ''
  destino.pathname = resultado.ok
    ? `/autorizar/${resultado.sesion}`
    : `/autorizar/estado/${resultado.motivo}`

  const respuesta = NextResponse.redirect(destino, 303)
  respuesta.headers.set('Cache-Control', 'no-store')
  respuesta.headers.set('Referrer-Policy', 'no-referrer')
  return respuesta
}
