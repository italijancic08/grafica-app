'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { TareaTrabajo } from '@/lib/types/tarea-trabajo'
import { MAX_LARGO_TAREA, MAX_TAREAS_POR_TRABAJO } from '@/lib/utils/tareas-rapidas'

// Con estos estados el trabajo ya no se toca: la lista queda de solo lectura.
const ESTADOS_CERRADOS = ['FINALIZADO', 'RETIRADO', 'CANCELADO', 'RECHAZADO']

function refrescar(trabajoId: string) {
  revalidatePath(`/trabajos/${trabajoId}`)
  revalidatePath('/produccion')
}

// Verifica que el trabajo exista y siga abierto. Devuelve un texto de error o null.
async function validarTrabajoAbierto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  trabajoId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from('trabajos')
    .select('estado_operativo')
    .eq('id', trabajoId)
    .single()

  if (error || !data) return 'No se encontró el trabajo.'
  if (ESTADOS_CERRADOS.includes(data.estado_operativo)) {
    return 'Este trabajo ya está cerrado: no se pueden modificar sus tareas.'
  }
  return null
}

function limpiarTitulo(titulo: string): { titulo?: string; error?: string } {
  const limpio = titulo.trim().replace(/\s+/g, ' ')
  if (!limpio) return { error: 'Escribí el nombre de la tarea.' }
  if (limpio.length > MAX_LARGO_TAREA) {
    return { error: `La tarea puede tener hasta ${MAX_LARGO_TAREA} caracteres.` }
  }
  return { titulo: limpio }
}

export async function listarTareasDeTrabajo(trabajoId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('trabajo_tareas')
    .select('id, trabajo_id, titulo, orden, completada, completada_en, usuarios:completada_por(nombre)')
    .eq('trabajo_id', trabajoId)
    .order('orden', { ascending: true })
    .order('creado_en', { ascending: true })

  if (error) return { error: error.message }

  const tareas: TareaTrabajo[] = (data ?? []).map((t) => {
    const usuario = Array.isArray(t.usuarios) ? t.usuarios[0] : t.usuarios
    return {
      id: t.id,
      trabajo_id: t.trabajo_id,
      titulo: t.titulo,
      orden: t.orden,
      completada: t.completada,
      completada_en: t.completada_en,
      completada_por_nombre: usuario?.nombre ?? null,
    }
  })

  return { data: tareas }
}

export async function agregarTarea(trabajoId: string, titulo: string) {
  const limpio = limpiarTitulo(titulo)
  if (limpio.error) return { error: limpio.error }

  const supabase = await createClient()
  const errorEstado = await validarTrabajoAbierto(supabase, trabajoId)
  if (errorEstado) return { error: errorEstado }

  const { data: existentes, error: errorLista } = await supabase
    .from('trabajo_tareas')
    .select('orden')
    .eq('trabajo_id', trabajoId)
    .order('orden', { ascending: false })

  if (errorLista) return { error: errorLista.message }
  if ((existentes?.length ?? 0) >= MAX_TAREAS_POR_TRABAJO) {
    return { error: `Un trabajo puede tener hasta ${MAX_TAREAS_POR_TRABAJO} tareas.` }
  }

  const siguienteOrden = (existentes?.[0]?.orden ?? 0) + 1

  const { error } = await supabase
    .from('trabajo_tareas')
    .insert({ trabajo_id: trabajoId, titulo: limpio.titulo, orden: siguienteOrden })

  if (error) return { error: error.message }

  refrescar(trabajoId)
  return { success: true }
}

export async function alternarTarea(tareaId: string, trabajoId: string, completada: boolean) {
  const supabase = await createClient()

  // La validación del estado y la lectura del usuario salen en paralelo.
  const [errorEstado, { data: { user } }] = await Promise.all([
    validarTrabajoAbierto(supabase, trabajoId),
    supabase.auth.getUser(),
  ])
  if (errorEstado) return { error: errorEstado }

  const { data, error } = await supabase
    .from('trabajo_tareas')
    .update({
      completada,
      completada_en: completada ? new Date().toISOString() : null,
      completada_por: completada ? (user?.id ?? null) : null,
    })
    .eq('id', tareaId)
    .eq('trabajo_id', trabajoId)
    .select('id')

  if (error) return { error: error.message }
  if (!data || data.length === 0) return { error: 'No se encontró la tarea.' }

  // Sin revalidatePath a propósito: el checklist ya muestra el tilde al
  // instante y re-renderizar toda la pantalla (layout + consultas) por cada
  // tilde era lo que hacía lento el tildado. Las demás pantallas piden datos
  // frescos al navegar.
  return { success: true }
}

export async function renombrarTarea(tareaId: string, trabajoId: string, titulo: string) {
  const limpio = limpiarTitulo(titulo)
  if (limpio.error) return { error: limpio.error }

  const supabase = await createClient()
  const errorEstado = await validarTrabajoAbierto(supabase, trabajoId)
  if (errorEstado) return { error: errorEstado }

  const { data, error } = await supabase
    .from('trabajo_tareas')
    .update({ titulo: limpio.titulo })
    .eq('id', tareaId)
    .eq('trabajo_id', trabajoId)
    .select('id')

  if (error) return { error: error.message }
  if (!data || data.length === 0) return { error: 'No se encontró la tarea.' }

  refrescar(trabajoId)
  return { success: true }
}

export async function eliminarTarea(tareaId: string, trabajoId: string) {
  const supabase = await createClient()
  const errorEstado = await validarTrabajoAbierto(supabase, trabajoId)
  if (errorEstado) return { error: errorEstado }

  const { error } = await supabase
    .from('trabajo_tareas')
    .delete()
    .eq('id', tareaId)
    .eq('trabajo_id', trabajoId)

  if (error) return { error: error.message }

  refrescar(trabajoId)
  return { success: true }
}

// Sube o baja una tarea un lugar intercambiando su orden con la vecina.
export async function moverTarea(tareaId: string, trabajoId: string, direccion: 'arriba' | 'abajo') {
  const supabase = await createClient()
  const errorEstado = await validarTrabajoAbierto(supabase, trabajoId)
  if (errorEstado) return { error: errorEstado }

  const { data: tareas, error } = await supabase
    .from('trabajo_tareas')
    .select('id')
    .eq('trabajo_id', trabajoId)
    .order('orden', { ascending: true })
    .order('creado_en', { ascending: true })

  if (error) return { error: error.message }

  const ids = (tareas ?? []).map((t) => t.id)
  const i = ids.indexOf(tareaId)
  const j = direccion === 'arriba' ? i - 1 : i + 1
  if (i === -1) return { error: 'No se encontró la tarea.' }
  if (j < 0 || j >= ids.length) return { success: true }

  ;[ids[i], ids[j]] = [ids[j], ids[i]]

  // Se renumera toda la lista para que el orden quede siempre limpio
  const resultados = await Promise.all(
    ids.map((id, pos) =>
      supabase.from('trabajo_tareas').update({ orden: pos + 1 }).eq('id', id).eq('trabajo_id', trabajoId)
    )
  )
  const fallo = resultados.find((r) => r.error)
  if (fallo?.error) return { error: fallo.error.message }

  refrescar(trabajoId)
  return { success: true }
}

// Trabajos en producción con sus tareas, para la pantalla "Producción".
// Los tercerizados no aparecen: vuelven solos al volver del proveedor.
export async function listarProduccion() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('trabajos')
    .select(
      'id, numero, descripcion, rubro, fecha_maxima, fecha_entrada, clientes(nombre_razon_social), empresas_clientes(nombre), trabajo_tareas(id, trabajo_id, titulo, orden, completada, completada_en)'
    )
    .eq('estado_operativo', 'EN_PRODUCCION')
    .limit(500)

  if (error) return { error: error.message }

  const trabajos = (data ?? []).map((t) => {
    const cliente = Array.isArray(t.clientes) ? t.clientes[0] : t.clientes
    const empresa = Array.isArray(t.empresas_clientes) ? t.empresas_clientes[0] : t.empresas_clientes
    const tareas: TareaTrabajo[] = [...(t.trabajo_tareas ?? [])].sort((a, b) => a.orden - b.orden)

    return {
      id: t.id as string,
      numero: t.numero as string,
      descripcion: t.descripcion as string,
      rubro: t.rubro as string | null,
      fecha_maxima: t.fecha_maxima as string | null,
      fecha_entrada: t.fecha_entrada as string,
      cliente: (cliente?.nombre_razon_social ?? empresa?.nombre ?? '') as string,
      empresa: cliente && empresa ? (empresa.nombre as string) : null,
      tareas,
    }
  })

  return { data: trabajos }
}
