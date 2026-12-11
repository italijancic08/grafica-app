import { NextRequest, NextResponse } from 'next/server'
import { listarParaPantalla, tokenPantallaValido } from '@/lib/services/pantalla'

// Datos del tablero de producción. El token puede ir en el header x-pantalla-key
// (lo que usa la pantalla) o en ?key= (útil para probar desde el navegador).
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const token = request.headers.get('x-pantalla-key') ?? request.nextUrl.searchParams.get('key')
  if (!tokenPantallaValido(token)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { data, error } = await listarParaPantalla()
  if (error || !data) {
    return NextResponse.json({ error: 'No se pudieron leer los trabajos.' }, { status: 500 })
  }

  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
}
