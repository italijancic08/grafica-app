// Lógica de resolución de pedidos de autorización (retiros, fichajes fuera de
// horario y cajas inhabilitadas). La usan dos caminos:
//   - el panel de Autorizaciones (administrador con sesión, cliente normal), y
//   - el enlace único del mail (sin sesión, cliente admin).
// No lleva 'use server' a propósito: cada camino hace antes su propia verificación
// de permisos y le pasa el cliente de base de datos que corresponde.
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { invalidarTokensDeEntidad } from '@/lib/services/tokens-autorizacion'

export type ResultadoResolucion = { error?: string; success?: boolean; yaResuelto?: boolean }

type Origen = 'panel' | 'enlace_mail'

// Deja marcado que el empleado todavía tiene que enterarse de la respuesta
// (se muestra una sola vez). Es "mejor esfuerzo": si la migración 0057 todavía
// no se aplicó, no rompe la autorización.
async function marcarAviso(tabla: string, id: string) {
  try {
    const { error } = await createAdminClient().from(tabla).update({ aviso_pendiente: true }).eq('id', id)
    if (error) console.error('[Autorizaciones] aviso', tabla, error.message)
  } catch (error) {
    console.error('[Autorizaciones] aviso', error)
  }
}

export async function resolverRetiroCore(
  db: SupabaseClient,
  actorId: string | null,
  id: string,
  aprobar: boolean,
  motivo: string | undefined,
  origen: Origen
): Promise<ResultadoResolucion> {
  const motivoLimpio = (motivo ?? '').trim().slice(0, 300)

  // Se marca como resuelta solo si seguía pendiente: evita aprobar dos veces.
  const { data: solicitud, error: errorMarca } = await db
    .from('solicitudes_retiro')
    .update({
      estado: aprobar ? 'APROBADA' : 'RECHAZADA',
      resuelto_por: actorId,
      resuelto_en: new Date().toISOString(),
      motivo_rechazo: aprobar ? null : motivoLimpio || null,
    })
    .eq('id', id)
    .eq('estado', 'PENDIENTE')
    .select('*')
    .single()

  if (errorMarca || !solicitud) {
    return { error: 'La solicitud ya fue resuelta o no existe.', yaResuelto: true }
  }

  if (aprobar) {
    const { error: errorMov } = await db.from('caja_movimientos').insert({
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
      await db
        .from('solicitudes_retiro')
        .update({ estado: 'PENDIENTE', resuelto_por: null, resuelto_en: null })
        .eq('id', id)
      console.error('[Retiros] aprobar', errorMov.message)
      return { error: 'No se pudo registrar el retiro en la caja. Probá de nuevo.' }
    }
  }

  await db.from('auditoria').insert({
    usuario_id: actorId,
    accion: aprobar ? 'autorizar_retiro' : 'rechazar_retiro',
    entidad: 'caja',
    entidad_id: solicitud.movimiento_id,
    detalle: {
      monto: solicitud.monto,
      concepto: solicitud.concepto,
      solicitante: solicitud.solicitante_nombre,
      motivo_rechazo: aprobar ? undefined : motivoLimpio || undefined,
      via: origen === 'enlace_mail' ? 'enlace del mail' : undefined,
    },
  })

  await invalidarTokensDeEntidad(id)
  await marcarAviso('solicitudes_retiro', id)
  return { success: true }
}

export async function resolverFichajeCore(
  db: SupabaseClient,
  actorId: string | null,
  id: string,
  aprobar: boolean,
  minutos: number | undefined,
  origen: Origen
): Promise<ResultadoResolucion> {
  if (aprobar && (!Number.isInteger(minutos) || minutos! < 1 || minutos! > 720)) {
    return { error: 'Elegí cuánto tiempo extra habilitás.' }
  }

  const { data: solicitud, error } = await db
    .from('solicitudes_fichaje_extra')
    .update({
      estado: aprobar ? 'APROBADA' : 'RECHAZADA',
      minutos_autorizados: aprobar ? minutos : null,
      resuelto_por: actorId,
      resuelto_en: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('estado', 'PENDIENTE')
    .select('usuario_nombre, motivo')
    .single()

  if (error || !solicitud) return { error: 'El pedido ya fue resuelto o no existe.', yaResuelto: true }

  await db.from('auditoria').insert({
    usuario_id: actorId,
    accion: aprobar ? 'autorizar_fichaje_fuera_horario' : 'rechazar_fichaje_fuera_horario',
    entidad: 'fichaje',
    entidad_id: id,
    detalle: {
      empleado: solicitud.usuario_nombre,
      motivo: solicitud.motivo,
      minutos: aprobar ? minutos : undefined,
      via: origen === 'enlace_mail' ? 'enlace del mail' : undefined,
    },
  })

  await invalidarTokensDeEntidad(id)
  await marcarAviso('solicitudes_fichaje_extra', id)
  return { success: true }
}

export async function autorizarCajaCore(
  db: SupabaseClient,
  actorId: string | null,
  id: string,
  origen: Origen
): Promise<ResultadoResolucion> {
  const { data: control, error } = await db
    .from('controles_caja')
    .update({ estado: 'AUTORIZADA', resuelto_por: actorId, resuelto_en: new Date().toISOString() })
    .eq('id', id)
    .eq('estado', 'PENDIENTE')
    .select('usuario_nombre, momento')
    .single()

  if (error || !control) return { error: 'El control ya fue autorizado o no existe.', yaResuelto: true }

  await db.from('auditoria').insert({
    usuario_id: actorId,
    accion: 'autorizar_caja_inhabilitada',
    entidad: 'caja',
    entidad_id: id,
    detalle: {
      empleado: control.usuario_nombre,
      momento: control.momento,
      via: origen === 'enlace_mail' ? 'enlace del mail' : undefined,
    },
  })

  await invalidarTokensDeEntidad(id)
  await marcarAviso('controles_caja', id)
  return { success: true }
}

// Id del administrador a nombre del cual se registra una autorización hecha desde
// el mail (el destinatario de los avisos). Si no se encuentra, queda sin usuario
// y la auditoría igual indica que fue por el enlace del mail.
export async function buscarAdministradorDelAviso(): Promise<string | null> {
  const email = process.env.AVISO_FICHAJE_EMAIL?.trim().toLowerCase()
  if (!email) return null
  const { data } = await createAdminClient()
    .from('usuarios')
    .select('id, rol')
    .ilike('email', email)
    .maybeSingle()
  return data && data.rol === 'administrador' ? (data.id as string) : null
}
