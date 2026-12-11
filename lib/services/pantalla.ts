import { createHash, timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { fechaHoyArgentina } from '@/lib/utils/formato'
import type { DatosPantalla, TrabajoPantalla } from '@/lib/types/pantalla'

// Pantalla de producción (monitor del taller).
// No usa sesión de usuario: se protege con el secreto PANTALLA_TOKEN y lee con el
// cliente admin. Es SOLO LECTURA. Solo se importa desde páginas o rutas del servidor.

// Compara el token recibido con PANTALLA_TOKEN sin filtrar información por tiempo.
export function tokenPantallaValido(recibido: string | null | undefined): boolean {
  const esperado = process.env.PANTALLA_TOKEN
  if (!esperado || !recibido) return false
  const a = createHash('sha256').update(recibido).digest()
  const b = createHash('sha256').update(esperado).digest()
  return timingSafeEqual(a, b)
}

export async function listarParaPantalla(): Promise<{ data?: DatosPantalla; error?: string }> {
  // Misma consulta que /produccion: trabajos en producción con sus tareas.
  const { data, error } = await createAdminClient()
    .from('trabajos')
    .select(
      'id, numero, descripcion, fecha_maxima, fecha_entrada, clientes(nombre_razon_social), empresas_clientes(nombre), trabajo_tareas(titulo, orden, completada)'
    )
    .eq('estado_operativo', 'EN_PRODUCCION')
    .limit(200)

  if (error) return { error: error.message }

  const trabajos: TrabajoPantalla[] = (data ?? []).map((t) => {
    const cliente = Array.isArray(t.clientes) ? t.clientes[0] : t.clientes
    const empresa = Array.isArray(t.empresas_clientes) ? t.empresas_clientes[0] : t.empresas_clientes
    const tareas = [...(t.trabajo_tareas ?? [])].sort((a, b) => a.orden - b.orden)
    const pendiente = tareas.find((x) => !x.completada)

    return {
      id: t.id as string,
      numero: t.numero as string,
      cliente: (cliente?.nombre_razon_social ?? empresa?.nombre ?? '') as string,
      empresa: cliente && empresa ? (empresa.nombre as string) : null,
      descripcion: (t.descripcion ?? '') as string,
      fecha_maxima: (t.fecha_maxima ?? null) as string | null,
      fecha_entrada: t.fecha_entrada as string,
      hechas: tareas.filter((x) => x.completada).length,
      total: tareas.length,
      siguiente: pendiente?.titulo ?? null,
    }
  })

  // Mismo orden que /produccion: plazo más cercano primero; sin plazo, al final
  // (los más viejos antes). Desempate estable para que las páginas no "salten".
  trabajos.sort((a, b) => {
    if (a.fecha_maxima && b.fecha_maxima && a.fecha_maxima !== b.fecha_maxima) {
      return a.fecha_maxima.localeCompare(b.fecha_maxima)
    }
    if (a.fecha_maxima && !b.fecha_maxima) return -1
    if (!a.fecha_maxima && b.fecha_maxima) return 1
    const porEntrada = a.fecha_entrada.localeCompare(b.fecha_entrada)
    return porEntrada !== 0 ? porEntrada : a.numero.localeCompare(b.numero)
  })

  return {
    data: { hoy: fechaHoyArgentina(), generado_en: new Date().toISOString(), trabajos },
  }
}
