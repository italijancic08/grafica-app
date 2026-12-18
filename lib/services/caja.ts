'use server'

import { avisarAutorizacion } from '@/lib/services/aviso-autorizacion'
import { formatearMoneda } from '@/lib/utils/formato'
import { createClient } from '@/lib/supabase/server'
import {
  movimientoCajaSchema,
  movimientoCajaNuevoSchema,
  type MovimientoCajaInput,
  type MovimientoCajaNuevoInput,
} from '@/lib/validations/caja'
import { RUBROS_EGRESO, RUBROS_EGRESO_SOLO_ADMIN, type Rubro } from '@/lib/types/caja'
import { revalidatePath } from 'next/cache'
import { mesActualArgentina } from '@/lib/utils/formato'
import { registrarAuditoria } from '@/lib/services/auditoria'
import { errorSiNoEsAdministrador, esAdministrador } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { errorSiCajaInhabilitada } from '@/lib/services/control-caja'

function rangoDelMes(mes: string) {
  const [anio, mesNum] = mes.split('-').map(Number)
  const inicio = `${mes}-01`
  const finExclusive =
    mesNum === 12 ? `${anio + 1}-01-01` : `${anio}-${String(mesNum + 1).padStart(2, '0')}-01`
  return { inicio, finExclusive }
}

export async function listarMovimientosDelMes(mes?: string) {
  const supabase = await createClient()
  const mesFiltro = mes ?? mesActualArgentina()
  const { inicio, finExclusive } = rangoDelMes(mesFiltro)

  const { data, error } = await supabase
    .from('caja_movimientos')
    .select('*, trabajos(numero), pagos(comprobante_url, comprobante_exento)')
    .gte('fecha', `${inicio}T00:00:00`)
    .lt('fecha', `${finExclusive}T00:00:00`)
    .order('fecha', { ascending: true })

  if (error) return { error: error.message }
  return { data }
}

// Meses (YYYY-MM, más reciente primero) que tienen al menos un movimiento
// cargado, para la página /documentos donde se puede descargar el Excel
// de cualquier mes, esté cerrado o no.
export async function listarMesesConMovimientos() {
  const supabase = await createClient()

  // Función SQL (migración 0053): devuelve solo los meses, sin traer todas las filas.
  const { data: meses, error: errorRpc } = await supabase.rpc('meses_con_movimientos')
  if (!errorRpc && Array.isArray(meses)) {
    return { data: (meses as { mes: string }[]).map((m) => m.mes) }
  }

  // Si la migración todavía no se aplicó, se usa el método anterior.
  const { data, error } = await supabase
    .from('caja_movimientos')
    .select('fecha')
    .order('fecha', { ascending: false })

  if (error) return { error: error.message }

  const unicos = Array.from(new Set((data ?? []).map((m) => m.fecha.slice(0, 7))))
  return { data: unicos }
}

export async function registrarMovimientoManual(input: MovimientoCajaNuevoInput) {
  const cajaBloqueada = await errorSiCajaInhabilitada()
  if (cajaBloqueada) return { error: cajaBloqueada.error }

  const parsed = movimientoCajaNuevoSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  // El pago mixto se carga como dos movimientos (efectivo y transferencia)
  if (parsed.data.medio_pago === 'mixto') {
    return { error: 'Para un pago mixto cargá por separado el importe en efectivo y el de transferencia.' }
  }

  if (
    parsed.data.comprobante_url &&
    !parsed.data.comprobante_url.startsWith(`caja/${parsed.data.id}/`)
  ) {
    return { error: 'Ruta de comprobante inválida.' }
  }

  // Los rubros son los mismos para ingresos y salidas. Adelantos, Sueldos y
  // Diferencia de caja solo los puede cargar un administrador.
  // (El RC de las salidas es opcional: si falta, queda una alerta en Notificaciones.)
  {
    const rubro = parsed.data.rubro as Rubro
    const rubroSoloAdmin = RUBROS_EGRESO_SOLO_ADMIN.includes(rubro)

    if (!RUBROS_EGRESO.includes(rubro) && !rubroSoloAdmin) {
      return { error: 'Ese rubro no está disponible. Elegí uno de la lista.' }
    }

    if (rubroSoloAdmin && !(await esAdministrador())) {
      return { error: 'Este rubro solo lo puede cargar un administrador.' }
    }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Un retiro de dinero cargado por un empleado no entra a la caja hasta que
  // lo autorice el administrador: queda como solicitud pendiente.
  if (
    parsed.data.tipo === 'egreso' &&
    parsed.data.rubro === 'retiro_dinero' &&
    user &&
    !(await esAdministrador())
  ) {
    const { data: perfil } = await createAdminClient()
      .from('usuarios')
      .select('nombre')
      .eq('id', user.id)
      .single()

    const { data: solicitudNueva, error: errorSolicitud } = await supabase.from('solicitudes_retiro').insert({
      movimiento_id: parsed.data.id,
      monto: parsed.data.monto,
      concepto: parsed.data.concepto,
      medio_pago: parsed.data.medio_pago,
      rubro: parsed.data.rubro,
      comprobante_url: parsed.data.comprobante_url,
      solicitante_id: user.id,
      solicitante_nombre: perfil?.nombre ?? 'Usuario',
    }).select('id').single()

    if (errorSolicitud) {
      console.error('[Caja] solicitud de retiro', errorSolicitud.message)
      return { error: 'No se pudo enviar el pedido de retiro.' }
    }

    await avisarAutorizacion(
      `retiro de dinero (${perfil?.nombre ?? 'Usuario'})`,
      `${perfil?.nombre ?? 'Usuario'} pide retirar ${formatearMoneda(parsed.data.monto)}.\nConcepto: ${parsed.data.concepto}`,
      solicitudNueva ? { tipo: 'retiro', entidadId: solicitudNueva.id as string } : undefined
    )

    revalidatePath('/caja')
    revalidatePath('/autorizaciones')
    return { pendiente: true }
  }

  const { data, error } = await supabase
    .from('caja_movimientos')
    .insert({ ...parsed.data, usuario_id: user?.id })
    .select()
    .single()

  if (error) return { error: error.message }

  await supabase.from('auditoria').insert({
    usuario_id: user?.id,
    accion: 'registrar_movimiento_caja',
    entidad: 'caja',
    entidad_id: data.id,
    detalle: { tipo: parsed.data.tipo, monto: parsed.data.monto, concepto: parsed.data.concepto, rubro: parsed.data.rubro },
  })

  revalidatePath('/caja')
  return { data }
}

export async function actualizarMovimientoCaja(id: string, input: MovimientoCajaInput) {
  // Editar movimientos de caja es exclusivo del administrador
  const sinPermiso = await errorSiNoEsAdministrador()
  if (sinPermiso) return { error: sinPermiso.error }

  const parsed = movimientoCajaSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { error } = await supabase
    .from('caja_movimientos')
    .update(parsed.data)
    .eq('id', id)

  if (error) return { error: error.message }

  await supabase.from('auditoria').insert({
    usuario_id: user?.id,
    accion: 'editar_movimiento_caja',
    entidad: 'caja',
    entidad_id: id,
    detalle: { tipo: parsed.data.tipo, monto: parsed.data.monto, concepto: parsed.data.concepto, rubro: parsed.data.rubro },
  })

  revalidatePath('/caja')
  return { success: true }
}

// Elimina un movimiento de caja. Solo administrador.
// No permite borrar movimientos que vienen de un pago de trabajo (se eliminan
// desde el trabajo con eliminarPago, que borra ambos juntos) ni movimientos de un mes de caja ya cerrado.
export async function eliminarMovimientoCaja(id: string) {
  const sinPermiso = await errorSiNoEsAdministrador()
  if (sinPermiso) return { error: sinPermiso.error }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: movimiento, error: errorMovimiento } = await supabase
    .from('caja_movimientos')
    .select('id, tipo, monto, concepto, rubro, fecha, pago_id, comprobante_url')
    .eq('id', id)
    .single()

  if (errorMovimiento || !movimiento) return { error: 'No se encontró el movimiento' }

  if (movimiento.pago_id) {
    return { error: 'Este movimiento viene de un pago de trabajo. Para eliminarlo, eliminá el pago desde el trabajo.' }
  }

  const [anio, mes] = String(movimiento.fecha).slice(0, 7).split('-').map(Number)
  const { data: cierre } = await supabase
    .from('caja_mensual')
    .select('cerrado')
    .eq('mes', mes)
    .eq('anio', anio)
    .maybeSingle()

  if (cierre?.cerrado) {
    return { error: 'No se puede eliminar: el mes de caja ya está cerrado.' }
  }

  const { data: eliminados, error } = await supabase
    .from('caja_movimientos')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) return { error: error.message }
  if (!eliminados || eliminados.length === 0) {
    return { error: 'No se pudo eliminar el movimiento.' }
  }

  // Si tenía comprobante adjunto, se borra el archivo (si falla, no importa)
  if (movimiento.comprobante_url) {
    await supabase.storage.from('comprobantes').remove([movimiento.comprobante_url])
  }

  await registrarAuditoria({
    usuarioId: user?.id,
    accion: 'eliminar_movimiento_caja',
    entidad: 'caja',
    entidadId: id,
    detalle: {
      tipo: movimiento.tipo,
      monto: movimiento.monto,
      concepto: movimiento.concepto,
      rubro: movimiento.rubro,
    },
  })

  revalidatePath('/caja')
  return { success: true }
}

// Guarda en el movimiento manual la ruta del comprobante que el navegador ya
// subió al bucket "comprobantes" (carpeta caja/<movimiento_id>/). No modifica
// importes, por eso se puede usar aunque el mes de caja esté cerrado.
// Los movimientos que vienen de un pago de trabajo guardan su comprobante en
// el pago (ver adjuntarComprobantePago en lib/services/pagos.ts).
export async function adjuntarComprobanteMovimiento(movimientoId: string, ruta: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Debés iniciar sesión.' }

  if (!ruta.startsWith(`caja/${movimientoId}/`)) {
    return { error: 'Ruta de comprobante inválida.' }
  }

  const { data: movimiento } = await supabase
    .from('caja_movimientos')
    .select('id, pago_id')
    .eq('id', movimientoId)
    .single()

  if (!movimiento) return { error: 'No se encontró el movimiento' }

  if (movimiento.pago_id) {
    return { error: 'Este movimiento viene de un pago de trabajo: su comprobante se guarda en el pago.' }
  }

  const { error } = await supabase
    .from('caja_movimientos')
    .update({ comprobante_url: ruta })
    .eq('id', movimientoId)

  if (error) return { error: error.message }

  await registrarAuditoria({
    usuarioId: user.id,
    accion: 'adjuntar_comprobante_caja',
    entidad: 'caja',
    entidadId: movimientoId,
  })

  revalidatePath('/caja')
  return { success: true }
}