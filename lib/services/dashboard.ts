'use server'

import { createClient } from '@/lib/supabase/server'
import { obtenerAlertas } from '@/lib/services/alertas'
import { mesActualArgentina } from '@/lib/utils/formato'

function rangoDelMes(mes: string) {
  const [anio, mesNum] = mes.split('-').map(Number)
  const finExclusive =
    mesNum === 12 ? `${anio + 1}-01-01` : `${anio}-${String(mesNum + 1).padStart(2, '0')}-01`
  return { inicio: `${mes}-01T00:00:00`, fin: `${finExclusive}T00:00:00` }
}

// Antes esta función traía listados completos (con joins a clientes y empresas)
// solo para contarlos. Ahora pide únicamente conteos y las columnas que suma.
export async function obtenerResumenDashboard() {
  const supabase = await createClient()
  const { inicio, fin } = rangoDelMes(mesActualArgentina())

  const [alertas, paraRetirar, conDeuda, movimientosMes, tercerizaciones, enProduccion] =
    await Promise.all([
      obtenerAlertas(),
      supabase
        .from('trabajos_con_saldo')
        .select('id', { count: 'exact', head: true })
        .in('estado_operativo', ['TERMINADO', 'PARA_RETIRAR']),
      supabase
        .from('trabajos_con_saldo')
        .select('saldo')
        .gt('saldo', 0)
        .in('estado_operativo', ['FINALIZADO', 'RETIRADO']),
      supabase
        .from('caja_movimientos')
        .select('tipo, monto, medio_pago')
        .gte('fecha', inicio)
        .lt('fecha', fin),
      supabase
        .from('tercerizaciones')
        .select('id', { count: 'exact', head: true })
        .in('estado', ['ENVIADO', 'EN_PROVEEDOR']),
      supabase
        .from('trabajos_con_saldo')
        .select('id', { count: 'exact', head: true })
        .in('estado_operativo', ['INGRESADO', 'EN_PRODUCCION', 'TERCERIZADO']),
    ])

  let ingresosMes = 0
  let egresosMes = 0
  let ingresosEfectivoMes = 0
  let egresosEfectivoMes = 0
  for (const m of movimientosMes.data ?? []) {
    const efectivo = m.medio_pago === 'efectivo'
    if (m.tipo === 'ingreso') {
      ingresosMes += m.monto
      if (efectivo) ingresosEfectivoMes += m.monto
    } else if (m.tipo === 'egreso') {
      egresosMes += m.monto
      if (efectivo) egresosEfectivoMes += m.monto
    }
  }

  return {
    alertasActivas: alertas.data?.length ?? 0,
    paraRetirar: paraRetirar.count ?? 0,
    deudas: {
      cantidad: conDeuda.data?.length ?? 0,
      totalAdeudado: conDeuda.data?.reduce((acc, t) => acc + t.saldo, 0) ?? 0,
    },
    cajaMes: {
      ingresos: ingresosMes,
      egresos: egresosMes,
      balance: ingresosMes - egresosMes,
      cajaFisica: ingresosEfectivoMes - egresosEfectivoMes,
    },
    tercerizacionesEnCurso: tercerizaciones.count ?? 0,
    trabajosEnProduccion: enProduccion.count ?? 0,
  }
}
