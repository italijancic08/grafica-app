'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { errorSiNoEsAdministrador } from '@/lib/auth/roles'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function listarFichajesFueraDeHorarioPendientes() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('solicitudes_fichaje_extra')
    .select('id, usuario_nombre, motivo, creado_en')
    .eq('estado', 'PENDIENTE')
    .order('creado_en', { ascending: true })
  if (error) return { error: error.message }
  return { data: data ?? [] }
}

export async function listarControlesCajaPendientes() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('controles_caja')
    .select('id, usuario_nombre, momento, creado_en')
    .eq('estado', 'PENDIENTE')
    .order('creado_en', { ascending: true })
  if (error) return { error: error.message }
  return { data: data ?? [] }
}

export async function resolverFichajeFueraDeHorario(id: string, aprobar: boolean, minutos?: number): Promise<{ error?: string; success?: boolean }> {
  const sinPermiso = await errorSiNoEsAdministrador('Solo un administrador puede autorizar fichajes.')
  if (sinPermiso) return sinPermiso
  if (!UUID.test(id)) return { error: 'Datos inválidos.' }
  if (aprobar && (!Number.isInteger(minutos) || minutos! < 1 || minutos! > 720)) {
    return { error: 'Elegí cuánto tiempo extra habilitás.' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sesión no válida.' }

  const { data: solicitud, error } = await supabase
    .from('solicitudes_fichaje_extra')
    .update({
      estado: aprobar ? 'APROBADA' : 'RECHAZADA',
      minutos_autorizados: aprobar ? minutos : null,
      resuelto_por: user.id,
      resuelto_en: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('estado', 'PENDIENTE')
    .select('usuario_nombre, motivo')
    .single()

  if (error || !solicitud) return { error: 'El pedido ya fue resuelto o no existe.' }

  await supabase.from('auditoria').insert({
    usuario_id: user.id,
    accion: aprobar ? 'autorizar_fichaje_fuera_horario' : 'rechazar_fichaje_fuera_horario',
    entidad: 'fichaje',
    entidad_id: id,
    detalle: { empleado: solicitud.usuario_nombre, motivo: solicitud.motivo, minutos: aprobar ? minutos : undefined },
  })

  revalidatePath('/autorizaciones')
  return { success: true }
}

// Autoriza la carga de dinero después de un control de caja que no coincidió.
export async function autorizarControlCaja(id: string): Promise<{ error?: string; success?: boolean }> {
  const sinPermiso = await errorSiNoEsAdministrador('Solo un administrador puede autorizar la caja.')
  if (sinPermiso) return sinPermiso
  if (!UUID.test(id)) return { error: 'Datos inválidos.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sesión no válida.' }

  const { data: control, error } = await supabase
    .from('controles_caja')
    .update({ estado: 'AUTORIZADA', resuelto_por: user.id, resuelto_en: new Date().toISOString() })
    .eq('id', id)
    .eq('estado', 'PENDIENTE')
    .select('usuario_nombre, momento')
    .single()

  if (error || !control) return { error: 'El control ya fue autorizado o no existe.' }

  await supabase.from('auditoria').insert({
    usuario_id: user.id,
    accion: 'autorizar_caja_inhabilitada',
    entidad: 'caja',
    entidad_id: id,
    detalle: { empleado: control.usuario_nombre, momento: control.momento },
  })

  revalidatePath('/autorizaciones')
  revalidatePath('/caja')
  return { success: true }
}
