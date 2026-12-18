'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { errorSiNoEsAdministrador, esAdministrador } from '@/lib/auth/roles'
import { resolverRetiroCore } from '@/lib/services/autorizaciones-core'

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

// Retiros que todavía esperan autorización (recuadro de la pantalla de Caja).
// Los aprobados y los rechazados desaparecen de ahí: al empleado se le avisa
// una sola vez con una alerta (ver avisos-resolucion.ts).
export async function listarSolicitudesRecientes() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('solicitudes_retiro')
    .select('id, monto, concepto, medio_pago, solicitante_nombre, creado_en, estado, motivo_rechazo')
    .eq('estado', 'PENDIENTE')
    .order('creado_en', { ascending: false })
    .limit(20)
  return data ?? []
}

export async function resolverSolicitudRetiro(id: string, aprobar: boolean, motivo?: string): Promise<{ error?: string; success?: boolean }> {
  const sinPermiso = await errorSiNoEsAdministrador('Solo un administrador puede autorizar retiros.')
  if (sinPermiso) return sinPermiso

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { error: 'Datos inválidos.' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sesión no válida.' }

  const resultado = await resolverRetiroCore(supabase, user.id, id, aprobar, motivo, 'panel')
  if (resultado.error) return { error: resultado.error }

  revalidatePath('/autorizaciones')
  revalidatePath('/caja')
  return { success: true }
}
