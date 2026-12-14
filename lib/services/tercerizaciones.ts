'use server'

import { createClient } from '@/lib/supabase/server'

import {
  tercerizacionSchema,
  editarTercerizacionSchema,
  type TercerizacionInput,
  type EditarTercerizacionInput,
} from '@/lib/validations/tercerizacion'

import { registrarAuditoria } from '@/lib/services/auditoria'
import { revalidatePath } from 'next/cache'
import { fechaHoyArgentina } from '@/lib/utils/formato'

export async function listarTercerizaciones() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tercerizaciones')
    .select('*, trabajos(numero, descripcion, cliente_id, clientes(nombre_razon_social), empresas_clientes(nombre))')
    .order('fecha_envio', { ascending: false })

  if (error) return { error: error.message }
  return { data }
}

export async function listarTercerizacionesDeTrabajo(trabajoId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tercerizaciones')
    .select('*')
    .eq('trabajo_id', trabajoId)
    .order('fecha_envio', { ascending: false })

  if (error) return { error: error.message }
  return { data }
}

// Cuántas tercerizaciones de un trabajo todavía no volvieron
export async function contarTercerizacionesEnCurso(trabajoId: string) {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('tercerizaciones')
    .select('id', { count: 'exact', head: true })
    .eq('trabajo_id', trabajoId)
    .neq('estado', 'VUELTO')

  if (error) return { error: error.message }
  return { cantidad: count ?? 0 }
}

export async function crearTercerizacion(input: TercerizacionInput) {
  const parsed = tercerizacionSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('tercerizaciones')
    .insert({
      ...parsed.data,
      fecha_estimada_vuelta: parsed.data.fecha_estimada_vuelta || null,
      codigo_seguimiento: parsed.data.codigo_seguimiento || null,
    })
    .select()
    .single()

  if (error) return { error: error.message }

  // Al enviar a tercerizar, el trabajo pasa automáticamente a estado TERCERIZADO
  await supabase
    .from('trabajos')
    .update({ estado_operativo: 'TERCERIZADO', modificado_en: new Date().toISOString() })
    .eq('id', parsed.data.trabajo_id)

  await registrarAuditoria({
    usuarioId: user?.id,
    accion: 'crear',
    entidad: 'tercerizacion',
    entidadId: data.id,
    detalle: {
      trabajo_id: parsed.data.trabajo_id,
      proveedor: parsed.data.proveedor,
      codigo_seguimiento: parsed.data.codigo_seguimiento || null,
    },
  })

  revalidatePath('/tercerizados')
  revalidatePath(`/trabajos/${parsed.data.trabajo_id}`)
  return { data }
}

export async function marcarVuelta(tercerizacionId: string, trabajoId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { error } = await supabase
    .from('tercerizaciones')
    .update({
      estado: 'VUELTO',
      fecha_real_vuelta: fechaHoyArgentina(),
    })
    .eq('id', tercerizacionId)

  if (error) return { error: error.message }

  await supabase
    .from('trabajos')
    .update({ estado_operativo: 'EN_PRODUCCION', modificado_en: new Date().toISOString() })
    .eq('id', trabajoId)

  await registrarAuditoria({
    usuarioId: user?.id,
    accion: 'marcar_vuelta',
    entidad: 'tercerizacion',
    entidadId: tercerizacionId,
    detalle: { trabajo_id: trabajoId },
  })

  revalidatePath('/tercerizados')
  revalidatePath(`/trabajos/${trabajoId}`)
  return { success: true }
}


export async function editarTercerizacion(
  tercerizacionId: string,
  input: EditarTercerizacionInput
) {
  const parsed = editarTercerizacionSchema.safeParse(input)

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Debés iniciar sesión para editar.' }
  }

  const { data: actual, error: errorConsulta } = await supabase
    .from('tercerizaciones')
    .select('*')
    .eq('id', tercerizacionId)
    .single()

  if (errorConsulta || !actual) {
    return { error: 'No se encontró la tercerización.' }
  }

  if (
    actual.estado !== 'VUELTO' &&
    parsed.data.fecha_real_vuelta
  ) {
    return {
      error: 'La fecha real de regreso solo puede indicarse cuando el trabajo volvió.',
    }
  }

  const { data, error } = await supabase
    .from('tercerizaciones')
    .update(parsed.data)
    .eq('id', tercerizacionId)
    .select()
    .single()

  if (error) {
    return { error: error.message }
  }

  await registrarAuditoria({
    usuarioId: user.id,
    accion: 'editar',
    entidad: 'tercerizacion',
    entidadId: tercerizacionId,
    detalle: {
      trabajo_id: actual.trabajo_id,
      datos_anteriores: {
        proveedor: actual.proveedor,
        fecha_envio: actual.fecha_envio,
        fecha_estimada_vuelta: actual.fecha_estimada_vuelta,
        fecha_real_vuelta: actual.fecha_real_vuelta,
        costo: actual.costo,
        codigo_seguimiento: actual.codigo_seguimiento,
      },
      datos_nuevos: parsed.data,
    },
  })

  revalidatePath('/tercerizados')
  revalidatePath(`/trabajos/${actual.trabajo_id}`)

  return { data }
}
