'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { proximoInicioTurno } from '@/lib/utils/turno'
import { TOLERANCIA_MIN } from '@/lib/utils/horario-fichaje'

const MAX_CARACTERES = 500
const VIGENCIA_MS = 24 * 60 * 60 * 1000 // se muestra hasta 24 hs después de que empieza el turno

export async function enviarMensajeInterno(texto: string) {
  const limpio = (texto ?? '').trim()
  if (!limpio) return { error: 'Escribí el mensaje.' }
  if (limpio.length > MAX_CARACTERES) {
    return { error: `El mensaje no puede superar los ${MAX_CARACTERES} caracteres.` }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No hay una sesión activa.' }

  const { data: perfil } = await createAdminClient()
    .from('usuarios')
    .select('nombre')
    .eq('id', user.id)
    .single()

  // El mensaje se muestra desde que se puede fichar el turno siguiente (con la
  // tolerancia), así lo ve quien ficha unos minutos antes de la hora.
  const visibleDesde = new Date(
    new Date(proximoInicioTurno()).getTime() - TOLERANCIA_MIN * 60 * 1000
  ).toISOString()
  const venceEn = new Date(new Date(visibleDesde).getTime() + VIGENCIA_MS).toISOString()

  const { error } = await supabase.from('mensajes_internos').insert({
    texto: limpio,
    autor_id: user.id,
    autor_nombre: perfil?.nombre ?? 'Usuario',
    visible_desde: visibleDesde,
    vence_en: venceEn,
  })

  if (error) {
    console.error('[Mensajería] enviar', error.message)
    return { error: 'No se pudo enviar el mensaje.' }
  }

  revalidatePath('/mensajes')
  return { success: true, visibleDesde }
}

// Mensajes que ya empezaron a mostrarse, no vencieron, no son míos y todavía no confirmé.
export async function listarMensajesPendientes() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const ahora = new Date().toISOString()
  const [{ data: mensajes }, { data: leidos }] = await Promise.all([
    supabase
      .from('mensajes_internos')
      .select('id, texto, autor_nombre, creado_en')
      .lte('visible_desde', ahora)
      .gt('vence_en', ahora)
      .neq('autor_id', user.id)
      .order('creado_en', { ascending: true }),
    supabase.from('mensajes_internos_leidos').select('mensaje_id').eq('usuario_id', user.id),
  ])

  const yaLeidos = new Set((leidos ?? []).map((l) => l.mensaje_id))
  return (mensajes ?? []).filter((m) => !yaLeidos.has(m.id))
}

export async function marcarMensajesLeidos(ids: string[]): Promise<{ error?: string; success?: boolean }> {
  if (!ids.length) return { success: true }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No hay una sesión activa.' }

  const { error } = await supabase
    .from('mensajes_internos_leidos')
    .upsert(ids.map((id) => ({ mensaje_id: id, usuario_id: user.id })), { onConflict: 'mensaje_id,usuario_id' })

  if (error) {
    console.error('[Mensajería] marcar leídos', error.message)
    return { error: 'No se pudo confirmar la lectura.' }
  }
  return { success: true }
}

// Últimos mensajes enviados (para ver cuándo se van a mostrar y quién los leyó).
export async function listarMensajesEnviados() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('mensajes_internos')
    .select('id, texto, autor_nombre, creado_en, visible_desde, mensajes_internos_leidos(usuario_id)')
    .order('creado_en', { ascending: false })
    .limit(20)

  if (error) return { error: error.message }
  return { data }
}
