'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { errorSiNoEsAdministrador, esAdministrador } from '@/lib/auth/roles'

// Solicitudes que esperan autorización (solo las ve la pantalla del administrador).
export async function listarSolicitudesPendientes() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('solicitudes_retiro')
    .select('*')
    .eq('estado', 'PENDIENTE')
    .order('creado_en', { ascending: true })

  if (error) return { error: error.message }
  return { data }
}

// Cantidad de pedidos que esperan al administrador (retiros, fichajes fuera de horario
// y cajas inhabilitadas), para el aviso de arriba. 0 si no es administrador.
export async function contarSolicitudesPendientes(): Promise<number> {
  if (!(await esAdministrador())) return 0
  const supabase = await createClient()
  const contar = (tabla: string, estado = 'PENDIENTE') =>
    supabase.from(tabla).select('id', { count: 'exact', head: true }).eq('estado', estado)
  const [retiros, fichajes, cajas] = await Promise.all([
    contar('solicitudes_retiro'),
    contar('solicitudes_fichaje_extra'),
    contar('controles_caja'),
  ])
  return (retiros.count ?? 0) + (fichajes.count ?? 0) + (cajas.count ?? 0)
}

// Últimas solicitudes ya resueltas o pendientes, para que el empleado vea cómo van las suyas.
export async function listarSolicitudesRecientes() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('solicitudes_retiro')
    .select('id, monto, concepto, medio_pago, solicitante_nombre, creado_en, estado, motivo_rechazo')
    .order('creado_en', { ascending: false })
    .limit(10)
  return (data ?? []).filter((s) => s.estado !== 'APROBADA')
}

export async function resolverSolicitudRetiro(id: string, aprobar: boolean, motivo?: string): Promise<{ error?: string; success?: boolean }> {
  const sinPermiso = await errorSiNoEsAdministrador('Solo un administrador puede autorizar retiros.')
  if (sinPermiso) return sinPermiso

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { error: 'Datos inválidos.' }
  }
  const motivoLimpio = (motivo ?? '').trim().slice(0, 300)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sesión no válida.' }

  // Se marca como resuelta solo si seguía pendiente: evita aprobar dos veces.
  const { data: solicitud, error: errorMarca } = await supabase
    .from('solicitudes_retiro')
    .update({
      estado: aprobar ? 'APROBADA' : 'RECHAZADA',
      resuelto_por: user.id,
      resuelto_en: new Date().toISOString(),
      motivo_rechazo: aprobar ? null : motivoLimpio || null,
    })
    .eq('id', id)
    .eq('estado', 'PENDIENTE')
    .select('*')
    .single()

  if (errorMarca || !solicitud) {
    return { error: 'La solicitud ya fue resuelta o no existe.' }
  }

  if (aprobar) {
    const { error: errorMov } = await supabase.from('caja_movimientos').insert({
      id: solicitud.movimiento_id,
      tipo: 'egreso',
      monto: solicitud.monto,
      concepto: solicitud.concepto,
      medio_pago: solicitud.medio_pago,
      rubro: solicitud.rubro,
      comprobante_url: solicitud.comprobante_url,
      usuario_id: solicitud.solicitante_id,
    })

    if (errorMov) {
      // Se deshace la marca para no perder el pedido
      await supabase
        .from('solicitudes_retiro')
        .update({ estado: 'PENDIENTE', resuelto_por: null, resuelto_en: null })
        .eq('id', id)
      console.error('[Retiros] aprobar', errorMov.message)
      return { error: 'No se pudo registrar el retiro en la caja. Probá de nuevo.' }
    }
  }

  await supabase.from('auditoria').insert({
    usuario_id: user.id,
    accion: aprobar ? 'autorizar_retiro' : 'rechazar_retiro',
    entidad: 'caja',
    entidad_id: solicitud.movimiento_id,
    detalle: {
      monto: solicitud.monto,
      concepto: solicitud.concepto,
      solicitante: solicitud.solicitante_nombre,
      motivo_rechazo: aprobar ? undefined : motivoLimpio || undefined,
    },
  })

  revalidatePath('/autorizaciones')
  revalidatePath('/caja')
  return { success: true }
}
