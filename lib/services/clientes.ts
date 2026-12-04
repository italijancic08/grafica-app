'use server'

import { createClient } from '@/lib/supabase/server'
import { clienteSchema, type ClienteInput } from '@/lib/validations/cliente'
import { registrarAuditoria } from '@/lib/services/auditoria'
import { revalidatePath } from 'next/cache'
import { errorSiNoEsAdministrador } from '@/lib/auth/roles'

export async function listarClientes(busqueda?: string) {
  const supabase = await createClient()

  let query = supabase
    .from('clientes')
    .select('*, empresas_clientes(nombre)')
    .order('nombre_razon_social', { ascending: true })

  if (busqueda) {
    // También busca por el nombre de la empresa a la que pertenece el cliente
    const { data: empresasCoincidentes } = await supabase
      .from('empresas_clientes')
      .select('id')
      .ilike('nombre', `%${busqueda}%`)

    const idsEmpresas = empresasCoincidentes?.map((e) => e.id) ?? []
    const filtroEmpresa = idsEmpresas.length > 0
      ? `,empresa_cliente_id.in.(${idsEmpresas.join(',')})`
      : ''

    query = query.or(
      `nombre_razon_social.ilike.%${busqueda}%,telefono.ilike.%${busqueda}%,cuit_cuil.ilike.%${busqueda}%${filtroEmpresa}`
    )
  }

  const { data, error } = await query
  if (error) return { error: error.message }
  return { data }
}

export async function obtenerCliente(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('clientes')
    .select('*, empresas_clientes(nombre)')
    .eq('id', id)
    .single()

  if (error) return { error: error.message }
  return { data }
}

export async function crearCliente(input: ClienteInput) {
  const parsed = clienteSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  if (!parsed.data.telefono?.trim()) {
    return { error: 'El teléfono es obligatorio' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('clientes')
    .insert({ ...parsed.data, empresa_cliente_id: parsed.data.empresa_cliente_id || null })
    .select()
    .single()

  if (error) return { error: error.message }

  await registrarAuditoria({
    usuarioId: user?.id,
    accion: 'crear',
    entidad: 'cliente',
    entidadId: data.id,
    detalle: { nombre_razon_social: data.nombre_razon_social },
  })

  revalidatePath('/clientes')
  return { data }
}

export async function actualizarCliente(id: string, input: ClienteInput) {
  const parsed = clienteSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: clienteAnterior } = await supabase
    .from('clientes')
    .select('nombre_razon_social, telefono, cuit_cuil, empresa_cliente_id')
    .eq('id', id)
    .single()

  const { error } = await supabase
    .from('clientes')
    .update({
      ...parsed.data,
      empresa_cliente_id: parsed.data.empresa_cliente_id || null,
      modificado_en: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { error: error.message }

  await registrarAuditoria({
    usuarioId: user?.id,
    accion: 'editar',
    entidad: 'cliente',
    entidadId: id,
    detalle: { antes: clienteAnterior, despues: parsed.data },
  })

  revalidatePath('/clientes')
  revalidatePath(`/clientes/${id}`)
  return { success: true }
}

// Trabajos de un cliente (lo vamos a usar en la ficha de detalle)
export async function obtenerTrabajosDeCliente(clienteId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trabajos_con_saldo')
    .select('*, empresas_clientes(nombre)')
    .eq('cliente_id', clienteId)
    .order('creado_en', { ascending: false })

  if (error) return { error: error.message }
  return { data }
}
// Solo un administrador puede eliminar clientes. Un cliente con historial
// (trabajos, presupuestos, pagos o recibos) no se elimina, para no perder
// datos de la contabilidad.
export async function eliminarCliente(id: string): Promise<{ error?: string; success?: boolean }> {
  const sinPermiso = await errorSiNoEsAdministrador('Solo un administrador puede eliminar clientes.')
  if (sinPermiso) return sinPermiso

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { error: 'Datos inválidos.' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: cliente } = await supabase
    .from('clientes')
    .select('nombre_razon_social, telefono, cuit_cuil')
    .eq('id', id)
    .maybeSingle()
  if (!cliente) return { error: 'El cliente no existe o ya fue eliminado.' }

  const contar = (tabla: string) =>
    supabase.from(tabla).select('id', { count: 'exact', head: true }).eq('cliente_id', id)
  const [trabajos, presupuestos, pagos, facturas] = await Promise.all([
    contar('trabajos'),
    contar('presupuestos'),
    contar('pagos'),
    contar('facturas'),
  ])

  const enTrabajos = trabajos.count ?? 0
  const otros = (presupuestos.count ?? 0) + (pagos.count ?? 0) + (facturas.count ?? 0)
  if (enTrabajos > 0 || otros > 0) {
    return {
      error:
        `No se puede eliminar a ${cliente.nombre_razon_social}: tiene ` +
        `${enTrabajos} ${enTrabajos === 1 ? 'trabajo o presupuesto' : 'trabajos o presupuestos'}` +
        `${otros > 0 ? ' y otros registros (pagos o recibos)' : ''} en su historial.`,
    }
  }

  const { error } = await supabase.from('clientes').delete().eq('id', id)
  if (error) {
    if (error.code === '23503') {
      return { error: 'No se puede eliminar: el cliente está vinculado a otros registros.' }
    }
    console.error('[Clientes] eliminar', error.message)
    return { error: 'No se pudo eliminar el cliente.' }
  }

  await registrarAuditoria({
    usuarioId: user?.id,
    accion: 'eliminar',
    entidad: 'cliente',
    entidadId: id,
    detalle: { cliente },
  })

  revalidatePath('/clientes')
  revalidatePath('/deudas')
  return { success: true }
}
