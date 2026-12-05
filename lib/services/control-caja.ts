'use server'

import { createClient } from '@/lib/supabase/server'
import { esAdministrador } from '@/lib/auth/roles'
import { mesActualArgentina } from '@/lib/utils/formato'

// La caja está inhabilitada mientras haya un control "no coincide" sin autorizar.
export async function cajaInhabilitada(): Promise<boolean> {
  const supabase = await createClient()
  const { count } = await supabase
    .from('controles_caja')
    .select('id', { count: 'exact', head: true })
    .eq('estado', 'PENDIENTE')
  return (count ?? 0) > 0
}

// Para usar al inicio de cualquier carga de dinero. Los administradores no se bloquean.
export async function errorSiCajaInhabilitada(): Promise<{ error: string } | null> {
  if (await esAdministrador()) return null
  if (await cajaInhabilitada()) {
    return {
      error: 'La caja está inhabilitada porque el control de caja no coincidió. Un administrador tiene que autorizarla para cargar dinero.',
    }
  }
  return null
}

// Efectivo que debería haber en el cajón según el sistema: ingresos en efectivo
// menos egresos en efectivo del mes en curso (mismo cálculo que "Caja física"
// en la pantalla de Caja; el saldo del mes anterior entra como movimiento
// "migrado" al cerrar el mes).
export async function obtenerEfectivoEnCaja(): Promise<{ monto: number } | { error: string }> {
  const supabase = await createClient()
  const mes = mesActualArgentina()
  const [anio, mesNum] = mes.split('-').map(Number)
  const inicio = `${mes}-01T00:00:00`
  const fin =
    mesNum === 12
      ? `${anio + 1}-01-01T00:00:00`
      : `${anio}-${String(mesNum + 1).padStart(2, '0')}-01T00:00:00`

  const TAMANO = 1000
  let monto = 0
  for (let desde = 0; ; desde += TAMANO) {
    const { data, error } = await supabase
      .from('caja_movimientos')
      .select('tipo, monto')
      .eq('medio_pago', 'efectivo')
      .gte('fecha', inicio)
      .lt('fecha', fin)
      .order('fecha', { ascending: true })
      .order('id', { ascending: true })
      .range(desde, desde + TAMANO - 1)

    if (error) return { error: error.message }
    for (const m of data ?? []) monto += m.tipo === 'ingreso' ? m.monto : -m.monto
    if (!data || data.length < TAMANO) break
  }

  return { monto }
}
