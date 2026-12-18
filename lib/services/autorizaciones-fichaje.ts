'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { errorSiNoEsAdministrador } from '@/lib/auth/roles'
import {
  autorizarCajaCore,
  resolverFichajeCore,
} from '@/lib/services/autorizaciones-core'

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
    .select('id, usuario_nombre, momento, creado_en, monto_sistema, monto_real')
    .eq('estado', 'PENDIENTE')
    .order('creado_en', { ascending: true })
  if (!error) return { data: data ?? [] }

  // Si la migración 0057 todavía no se aplicó, se listan sin los montos.
  const { data: basico, error: errorBasico } = await supabase
    .from('controles_caja')
    .select('id, usuario_nombre, momento, creado_en')
    .eq('estado', 'PENDIENTE')
    .order('creado_en', { ascending: true })
  if (errorBasico) return { error: errorBasico.message }
  return {
    data: (basico ?? []).map((c) => ({ ...c, monto_sistema: null as number | null, monto_real: null as number | null })),
  }
}

export async function resolverFichajeFueraDeHorario(id: string, aprobar: boolean, minutos?: number): Promise<{ error?: string; success?: boolean }> {
  const sinPermiso = await errorSiNoEsAdministrador('Solo un administrador puede autorizar fichajes.')
  if (sinPermiso) return sinPermiso
  if (!UUID.test(id)) return { error: 'Datos inválidos.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sesión no válida.' }

  const resultado = await resolverFichajeCore(supabase, user.id, id, aprobar, minutos, 'panel')
  if (resultado.error) return { error: resultado.error }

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

  const resultado = await autorizarCajaCore(supabase, user.id, id, 'panel')
  if (resultado.error) return { error: resultado.error }

  revalidatePath('/autorizaciones')
  revalidatePath('/caja')
  return { success: true }
}
