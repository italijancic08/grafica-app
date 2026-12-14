'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { errorSiNoEsAdministrador } from '@/lib/auth/roles'
import { obtenerValorHora } from '@/lib/services/configuracion'
import { cerrarFichajesVencidos } from '@/lib/services/fichaje'
import { fechaHoyArgentina } from '@/lib/utils/formato'
import { minutosEntre } from '@/lib/utils/duracion'

const DIAS_GUARDADO = 10
const SIN_PERMISO = 'No tenés permisos para consultar las liquidaciones.'

const redondear = (n: number) => Math.round(n * 100) / 100

// Períodos guardados. Antes de listarlos se borran los que tienen más de 10 días.
export async function listarLiquidaciones() {
  const sinPermiso = await errorSiNoEsAdministrador(SIN_PERMISO)
  if (sinPermiso) return { error: sinPermiso.error }

  const limite = new Date(Date.now() - DIAS_GUARDADO * 24 * 60 * 60 * 1000).toISOString()
  const { error: errorBorrado } = await createAdminClient()
    .from('liquidaciones_semanales')
    .delete()
    .lt('generado_en', limite)
  if (errorBorrado) console.error('[Liquidaciones] limpieza', errorBorrado.message)

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('liquidaciones_semanales')
    .select('*, liquidaciones_empleados (*, usuarios (nombre))')
    .order('semana_inicio', { ascending: false })
    .order('semana_fin', { ascending: false })

  if (error) return { error: error.message }
  return { data }
}

// Calcula y guarda un período a elección (desde / hasta, ambos días incluidos).
// Si el período ya estaba guardado, se vuelve a calcular.
export async function liquidarPeriodo(
  desde: string,
  hasta: string
): Promise<{ error?: string; id?: string; abiertos?: number }> {
  const sinPermiso = await errorSiNoEsAdministrador(SIN_PERMISO)
  if (sinPermiso) return { error: sinPermiso.error }

  const formato = /^\d{4}-\d{2}-\d{2}$/
  if (!formato.test(desde) || !formato.test(hasta)) return { error: 'Elegí las dos fechas: desde y hasta.' }
  if (hasta < desde) return { error: 'La fecha "hasta" no puede ser anterior a la fecha "desde".' }
  if (hasta > fechaHoyArgentina()) return { error: 'La fecha "hasta" no puede ser posterior a hoy.' }

  await cerrarFichajesVencidos()

  const supabase = createAdminClient()
  const [{ data: fichajes, error: errorFichajes }, { data: usuarios, error: errorUsuarios }] =
    await Promise.all([
      supabase
        .from('fichajes')
        .select('usuario_id, entrada, salida')
        .gte('entrada', new Date(`${desde}T00:00:00-03:00`).toISOString())
        .lte('entrada', new Date(`${hasta}T23:59:59.999-03:00`).toISOString()),
      supabase.from('usuarios').select('id, rol, activo'),
    ])
  if (errorFichajes || errorUsuarios) return { error: (errorFichajes ?? errorUsuarios)!.message }

  // Aparecen todos los empleados activos (aunque tengan 0 horas) y quien haya fichado.
  const minutos = new Map<string, number>(
    (usuarios ?? [])
      .filter((u) => u.activo && u.rol !== 'administrador')
      .map((u) => [u.id as string, 0])
  )
  let abiertos = 0
  for (const f of fichajes ?? []) {
    if (!f.salida) {
      abiertos++
      continue
    }
    minutos.set(f.usuario_id, (minutos.get(f.usuario_id) ?? 0) + minutosEntre(f.entrada, f.salida))
  }

  const valorHora = await obtenerValorHora()
  const empleados = Array.from(minutos, ([usuario_id, min]) => ({
    usuario_id,
    horas: redondear(min / 60),
    valor_hora: valorHora,
    importe: redondear((min * valorHora) / 60),
  }))
  const totalMinutos = Array.from(minutos.values()).reduce((t, m) => t + m, 0)

  const {
    data: { user },
  } = await (await createClient()).auth.getUser()

  const { data: liquidacion, error } = await supabase
    .from('liquidaciones_semanales')
    .upsert(
      {
        semana_inicio: desde,
        semana_fin: hasta,
        generado_en: new Date().toISOString(),
        valor_hora: valorHora,
        total_horas: redondear(totalMinutos / 60),
        total_pagar: redondear(empleados.reduce((t, e) => t + e.importe, 0)),
        creado_por: user?.id,
      },
      { onConflict: 'semana_inicio,semana_fin' }
    )
    .select('id')
    .single()

  if (error || !liquidacion) return { error: error?.message ?? 'No se pudo guardar el período.' }

  const { error: errorBorrado } = await supabase
    .from('liquidaciones_empleados')
    .delete()
    .eq('liquidacion_id', liquidacion.id)
  if (errorBorrado) return { error: errorBorrado.message }

  if (empleados.length > 0) {
    const { error: errorDetalle } = await supabase
      .from('liquidaciones_empleados')
      .insert(empleados.map((e) => ({ ...e, liquidacion_id: liquidacion.id })))
    if (errorDetalle) return { error: errorDetalle.message }
  }

  revalidatePath('/liquidaciones')
  return { id: liquidacion.id, abiertos }
}
