import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { listarParaPantalla, tokenPantallaValido } from '@/lib/services/pantalla'
import TableroPantalla from './tablero-pantalla'

// Monitor del taller. Fuera del layout del dashboard: no pide login, no cierra la
// sesión por inactividad y no exige fichaje. Se abre con /pantalla?key=TOKEN
// (opcional: &filas=8 para cambiar cuántos trabajos entran por página).
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Pantalla de producción',
  robots: { index: false, follow: false },
}

export default async function PantallaPage({
  searchParams,
}: {
  searchParams: Promise<{ key?: string; filas?: string }>
}) {
  const { key, filas } = await searchParams
  if (!key || !tokenPantallaValido(key)) notFound()

  const { data } = await listarParaPantalla()
  const filasPorPagina = Math.min(Math.max(Number(filas) || 8, 3), 14)

  return <TableroPantalla token={key} inicial={data ?? null} filasPorPagina={filasPorPagina} />
}
