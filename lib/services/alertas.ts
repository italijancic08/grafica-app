'use server'

import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Alerta } from '@/lib/types/alerta'
import { formatearFecha, formatearMoneda } from '@/lib/utils/formato'

// Se calcula una sola vez por request: el layout (contador del menú) y el panel
// la pedían los dos, ejecutando 7 consultas cada vez.
const cargarAlertas = cache(async () => {
  const supabase = await createClient()

  const [stockBajo, trabajosDemorados, trabajosNoRetirados, tercerizacionesDemoradas, pagosSinComprobante, trabajosSinNotificar, egresosSinComprobante] = await Promise.all([
    supabase.from('materiales_stock_bajo').select('id, nombre, cantidad_actual, unidad_medida, stock_minimo'),
    supabase.from('trabajos_demorados').select('id, numero, fecha_maxima'),
    supabase.from('trabajos_no_retirados').select('id, numero, fecha_maxima'),
    supabase.from('tercerizaciones_demoradas').select('id, trabajo_id, proveedor, fecha_estimada_vuelta, trabajos(numero)'),
    // Transferencias sin comprobante (los pagos anteriores a esta función están marcados como exentos)
    supabase
      .from('pagos')
      .select('id, trabajo_id, importe, fecha, trabajos(numero)')
      .eq('medio_pago', 'transferencia')
      .is('comprobante_url', null)
      .eq('comprobante_exento', false),
    // Trabajos finalizados a los que todavía no se les avisó al cliente
    supabase
      .from('trabajos')
      .select('id, numero, fecha_finalizacion')
      .eq('estado_operativo', 'PENDIENTE_NOTIFICACION'),
    // Salidas de dinero cargadas a mano sin comprobante (RC). Se excluyen los
    // egresos anteriores a esta función (exentos) y los movimientos
    // automáticos del cierre de caja (rubro 'caja').
    supabase
      .from('caja_movimientos')
      .select('id, monto, concepto, fecha')
      .eq('tipo', 'egreso')
      .is('comprobante_url', null)
      .is('pago_id', null)
      .eq('comprobante_exento', false)
      .neq('rubro', 'caja'),
  ])

  if (stockBajo.error) return { error: stockBajo.error.message }
  if (trabajosDemorados.error) return { error: trabajosDemorados.error.message }
  if (trabajosNoRetirados.error) return { error: trabajosNoRetirados.error.message }
  if (tercerizacionesDemoradas.error) return { error: tercerizacionesDemoradas.error.message }
  if (pagosSinComprobante.error) return { error: pagosSinComprobante.error.message }
  if (trabajosSinNotificar.error) return { error: trabajosSinNotificar.error.message }
  if (egresosSinComprobante.error) return { error: egresosSinComprobante.error.message }

  const alertas: Alerta[] = []

  for (const m of stockBajo.data ?? []) {
    alertas.push({
      tipo: 'STOCK_BAJO',
      mensaje: `${m.nombre}: quedan ${m.cantidad_actual} ${m.unidad_medida} (mínimo ${m.stock_minimo})`,
      fecha: null,
      urlDetalle: '/stock',
    })
  }

  for (const t of trabajosDemorados.data ?? []) {
    alertas.push({
      tipo: 'TRABAJO_DEMORADO',
      mensaje: `El trabajo ${t.numero} venció el ${formatearFecha(t.fecha_maxima)} y todavía sigue en producción`,
      fecha: t.fecha_maxima,
      urlDetalle: `/trabajos/${t.id}`,
    })
  }

  for (const t of trabajosNoRetirados.data ?? []) {
    alertas.push({
      tipo: 'TRABAJO_NO_RETIRADO',
      mensaje: `El trabajo ${t.numero} está listo desde el ${formatearFecha(t.fecha_maxima)} y el cliente todavía no lo retiró`,
      fecha: t.fecha_maxima,
      urlDetalle: `/trabajos/${t.id}`,
    })
  }

  for (const tz of tercerizacionesDemoradas.data ?? []) {
    const trabajoRel = Array.isArray(tz.trabajos) ? tz.trabajos[0] : tz.trabajos
    alertas.push({
      tipo: 'TERCERIZACION_DEMORADA',
      mensaje: `${tz.proveedor} debía devolver el trabajo ${trabajoRel?.numero ?? ''} el ${formatearFecha(tz.fecha_estimada_vuelta)}`,
      fecha: tz.fecha_estimada_vuelta,
      urlDetalle: `/trabajos/${tz.trabajo_id}`,
    })
  }

  for (const p of pagosSinComprobante.data ?? []) {
    const trabajoRel = Array.isArray(p.trabajos) ? p.trabajos[0] : p.trabajos
    alertas.push({
      tipo: 'PAGO_SIN_COMPROBANTE',
      mensaje: `La transferencia de ${formatearMoneda(p.importe)} del ${formatearFecha(p.fecha)} (trabajo ${trabajoRel?.numero ?? ''}) no tiene comprobante cargado`,
      fecha: p.fecha,
      urlDetalle: `/trabajos/${p.trabajo_id}`,
    })
  }

  for (const e of egresosSinComprobante.data ?? []) {
    alertas.push({
      tipo: 'EGRESO_SIN_COMPROBANTE',
      mensaje: `La salida de ${formatearMoneda(e.monto)} del ${formatearFecha(e.fecha)} (${e.concepto}) no tiene comprobante cargado`,
      fecha: e.fecha,
      urlDetalle: `/caja?mes=${String(e.fecha).slice(0, 7)}`,
    })
  }

  for (const t of trabajosSinNotificar.data ?? []) {
    alertas.push({
      tipo: 'TRABAJO_SIN_NOTIFICAR',
      mensaje: `El trabajo ${t.numero} está finalizado${t.fecha_finalizacion ? ` desde el ${formatearFecha(t.fecha_finalizacion)}` : ''} y falta notificar al cliente`,
      fecha: t.fecha_finalizacion,
      urlDetalle: `/trabajos/${t.id}`,
    })
  }

  // Las que tienen fecha de vencimiento van primero (más vencidas arriba);
  // el stock bajo (sin fecha) queda al final.
  alertas.sort((a, b) => {
    if (!a.fecha && !b.fecha) return 0
    if (!a.fecha) return 1
    if (!b.fecha) return -1
    return a.fecha.localeCompare(b.fecha)
  })

  return { data: alertas }
})

export async function obtenerAlertas() {
  return cargarAlertas()
}
