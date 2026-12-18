'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatearMoneda } from '@/lib/utils/formato'

export type AvisoResolucion = {
  id: string
  aprobado: boolean
  titulo: string
  detalle: string
}

// Avisos de "tu pedido fue aceptado/rechazado" para el empleado que lo hizo.
// Cada aviso se entrega UNA sola vez: al leerlo se marca como visto en la misma
// operación (UPDATE ... RETURNING), así que ni recargando ni abriendo otra
// pestaña vuelve a aparecer.
// Si la migración 0057 todavía no se aplicó, devuelve una lista vacía.
export async function consultarAvisosResolucion(): Promise<AvisoResolucion[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const db = createAdminClient()
  const avisos: AvisoResolucion[] = []

  try {
    const [retiros, fichajes, cajas] = await Promise.all([
      db
        .from('solicitudes_retiro')
        .update({ aviso_pendiente: false })
        .eq('solicitante_id', user.id)
        .eq('aviso_pendiente', true)
        .neq('estado', 'PENDIENTE')
        .select('id, estado, monto, concepto, motivo_rechazo'),
      db
        .from('solicitudes_fichaje_extra')
        .update({ aviso_pendiente: false })
        .eq('usuario_id', user.id)
        .eq('aviso_pendiente', true)
        .neq('estado', 'PENDIENTE')
        .select('id, estado, minutos_autorizados'),
      db
        .from('controles_caja')
        .update({ aviso_pendiente: false })
        .eq('usuario_id', user.id)
        .eq('aviso_pendiente', true)
        .eq('estado', 'AUTORIZADA')
        .select('id'),
    ])

    for (const r of retiros.data ?? []) {
      const aprobado = r.estado === 'APROBADA'
      avisos.push({
        id: `retiro-${r.id}`,
        aprobado,
        titulo: aprobado ? 'Retiro autorizado' : 'Retiro rechazado',
        detalle:
          `${formatearMoneda(Number(r.monto))} · ${r.concepto}` +
          (!aprobado && r.motivo_rechazo ? `\nMotivo: ${r.motivo_rechazo}` : ''),
      })
    }

    for (const f of fichajes.data ?? []) {
      const aprobado = f.estado === 'APROBADA'
      const m = Number(f.minutos_autorizados ?? 0)
      const tiempo = m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
      avisos.push({
        id: `fichaje-${f.id}`,
        aprobado,
        titulo: aprobado ? 'Fichaje fuera de horario autorizado' : 'Fichaje fuera de horario rechazado',
        detalle: aprobado
          ? `Te habilitaron ${tiempo} de tiempo extra.`
          : 'Un administrador rechazó tu pedido.',
      })
    }

    for (const c of cajas.data ?? []) {
      avisos.push({
        id: `caja-${c.id}`,
        aprobado: true,
        titulo: 'Caja autorizada',
        detalle: 'Un administrador autorizó la caja: ya se puede cargar dinero.',
      })
    }
  } catch (error) {
    console.error('[Avisos resolución]', error)
    return []
  }

  return avisos
}
