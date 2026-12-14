'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { errorSiNoEsAdministrador } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { corteDeFichaje, turnoHabilitado } from '@/lib/utils/horario-fichaje'
import {
  calcularHoras,
  obtenerSemanaActual,
  formatearFechaHoraArgentina,
} from '@/lib/utils/semana-fichaje'
import { avisarAutorizacion } from '@/lib/services/aviso-autorizacion'

export async function obtenerUsuarioActual() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: usuario } = await supabase
    .from('usuarios')
    .select('id, nombre, email, rol, activo')
    .eq('id', user.id)
    .single()

  return usuario
}

export async function obtenerFichajeAbierto() {
  const usuario = await obtenerUsuarioActual()

  if (!usuario) {
    return { error: 'No autenticado' }
  }

  const supabase = await createClient()

  const { data, error } = await supabase
    .from('fichajes')
    .select('*')
    .eq('usuario_id', usuario.id)
    .is('salida', null)
    .order('entrada', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) return { error: error.message }

  return { data }
}

const VIGENCIA_AUTORIZACION_MS = 12 * 60 * 60 * 1000

// Cierra los fichajes que ya pasaron su hora de corte: 12:00 o 20:00 los normales,
// y al agotarse el tiempo autorizado los extra. La salida queda con la hora exacta
// del corte, aunque esto se ejecute más tarde (cada vez que alguien entra).
export async function cerrarFichajesVencidos(usuarioId?: string) {
  const admin = createAdminClient()
  let consulta = admin
    .from('fichajes')
    .select('id, entrada, fuera_de_horario, corte_programado')
    .is('salida', null)
  if (usuarioId) consulta = consulta.eq('usuario_id', usuarioId)

  const { data: abiertos } = await consulta
  const ahora = new Date()

  // Los vencidos se cierran todos a la vez (antes, uno por uno).
  await Promise.all(
    (abiertos ?? []).map((f) => {
      const corte = f.fuera_de_horario
        ? f.corte_programado && new Date(f.corte_programado)
        : corteDeFichaje(new Date(f.entrada))
      if (!corte || corte > ahora) return null
      return admin
        .from('fichajes')
        .update({
          salida: corte.toISOString(),
          horas_trabajadas: calcularHoras(f.entrada, corte),
          corte_automatico: true,
          aviso_corte_pendiente: true,
          modificado_en: ahora.toISOString(),
        })
        .eq('id', f.id)
        .is('salida', null)
    })
  )
}

// Estado del fichaje del usuario actual (para la pantalla obligatoria de entrada)
export async function obtenerEstadoFichaje() {
  const usuario = await obtenerUsuarioActual()
  if (!usuario) return { error: 'No autenticado' as const }

  await cerrarFichajesVencidos(usuario.id)
  const supabase = await createClient()

  const [{ data: abierto }, { data: aviso }, { data: solicitud }, { count: pendientesCaja }] =
    await Promise.all([
      supabase.from('fichajes').select('id, entrada, fuera_de_horario, corte_programado')
        .eq('usuario_id', usuario.id).is('salida', null)
        .order('entrada', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('fichajes').select('id, salida')
        .eq('usuario_id', usuario.id).eq('aviso_corte_pendiente', true)
        .order('salida', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('solicitudes_fichaje_extra').select('id, estado, motivo, resuelto_en, minutos_autorizados')
        .eq('usuario_id', usuario.id).in('estado', ['PENDIENTE', 'APROBADA'])
        .order('creado_en', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('controles_caja').select('id', { count: 'exact', head: true }).eq('estado', 'PENDIENTE'),
    ])

  // Una autorización aprobada solo sirve durante unas horas
  const solicitudVigente =
    solicitud &&
    (solicitud.estado === 'PENDIENTE' ||
      (solicitud.resuelto_en && Date.now() - new Date(solicitud.resuelto_en).getTime() < VIGENCIA_AUTORIZACION_MS))
      ? {
          estado: solicitud.estado as 'PENDIENTE' | 'APROBADA',
          motivo: solicitud.motivo as string,
          minutos: solicitud.minutos_autorizados as number | null,
        }
      : null

  const habilitado = turnoHabilitado()
  return {
    usuario: { id: usuario.id, nombre: usuario.nombre as string, rol: usuario.rol as string },
    abierto: abierto
      ? {
          id: abierto.id as string,
          entrada: abierto.entrada as string,
          fueraDeHorario: abierto.fuera_de_horario as boolean,
          corte: abierto.fuera_de_horario
            ? (abierto.corte_programado as string | null)
            : corteDeFichaje(new Date(abierto.entrada)).toISOString(),
        }
      : null,
    avisoCorte: aviso ? { id: aviso.id as string, salida: aviso.salida as string } : null,
    solicitud: solicitudVigente,
    turnoActual: habilitado ? { etiqueta: habilitado.turno.etiqueta as string, fin: habilitado.fin.toISOString() } : null,
    cajaBloqueada: (pendientesCaja ?? 0) > 0,
  }
}

async function registrarControlCaja(
  usuario: { id: string; nombre: string },
  fichajeId: string,
  momento: 'ENTRADA' | 'SALIDA',
  coincide: boolean
) {
  const supabase = await createClient()
  const { error } = await supabase.from('controles_caja').insert({
    usuario_id: usuario.id,
    usuario_nombre: usuario.nombre,
    fichaje_id: fichajeId,
    momento,
    coincide,
    estado: coincide ? 'OK' : 'PENDIENTE',
  })
  if (!error && !coincide) {
    await avisarAutorizacion(
      `caja inhabilitada (${usuario.nombre})`,
      `${usuario.nombre} indicó que la caja no coincide al fichar la ${momento === 'ENTRADA' ? 'entrada' : 'salida'}.`
    )
  }
  return error
}

export async function ficharEntrada(opciones: { cajaCoincide: boolean }) {
  if (typeof opciones?.cajaCoincide !== 'boolean') {
    return { error: 'Confirmá el control de caja para fichar.' }
  }

  const usuario = await obtenerUsuarioActual()
  if (!usuario) return { error: 'No autenticado' }
  if (!usuario.activo) return { error: 'El usuario está desactivado' }

  await cerrarFichajesVencidos(usuario.id)
  const supabase = await createClient()

  const { data: abierto } = await supabase
    .from('fichajes').select('id, entrada')
    .eq('usuario_id', usuario.id).is('salida', null).maybeSingle()
  if (abierto) {
    return { error: `Ya tenés un fichaje abierto desde ${formatearFechaHoraArgentina(abierto.entrada)}` }
  }

  // Dentro de horario se ficha directo; fuera de horario hace falta una autorización aprobada
  let fueraDeHorario = false
  let motivo: string | null = null
  let solicitudId: string | null = null
  let minutosExtra = 0
  const entrada = new Date()

  if (!turnoHabilitado(entrada)) {
    const { data: solicitud } = await supabase
      .from('solicitudes_fichaje_extra').select('id, motivo, resuelto_en, minutos_autorizados')
      .eq('usuario_id', usuario.id).eq('estado', 'APROBADA')
      .order('creado_en', { ascending: false }).limit(1).maybeSingle()

    const vigente =
      solicitud?.resuelto_en &&
      Date.now() - new Date(solicitud.resuelto_en).getTime() < VIGENCIA_AUTORIZACION_MS

    if (!solicitud || !vigente) {
      return { error: 'Estás fuera del horario de fichaje. Pedí autorización a un administrador.' }
    }
    if (!solicitud.minutos_autorizados) {
      return { error: 'La autorización no tiene un tiempo asignado. Pedila de nuevo.' }
    }
    minutosExtra = solicitud.minutos_autorizados
    fueraDeHorario = true
    motivo = solicitud.motivo
    solicitudId = solicitud.id
  }

  const { data, error } = await supabase
    .from('fichajes')
    .insert({
      usuario_id: usuario.id,
      entrada: entrada.toISOString(),
      // El tiempo extra empieza a correr cuando se marca la entrada
      corte_programado: fueraDeHorario
        ? new Date(entrada.getTime() + minutosExtra * 60 * 1000).toISOString()
        : null,
      fuera_de_horario: fueraDeHorario,
      motivo_fuera_horario: motivo,
    })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') return { error: 'Ya tenés una entrada abierta.' }
    return { error: error.message }
  }

  if (solicitudId) {
    await createAdminClient().from('solicitudes_fichaje_extra').update({ estado: 'USADA' }).eq('id', solicitudId)
  }

  // Si venía de un corte automático, el aviso ya no corresponde
  await createAdminClient()
    .from('fichajes')
    .update({ aviso_corte_pendiente: false })
    .eq('usuario_id', usuario.id)
    .eq('aviso_corte_pendiente', true)

  const errorControl = await registrarControlCaja(usuario, data.id, 'ENTRADA', opciones.cajaCoincide)
  if (errorControl) {
    await createAdminClient().from('fichajes').delete().eq('id', data.id)
    console.error('[Fichaje] control de caja', errorControl.message)
    return { error: 'No se pudo registrar el control de caja. Probá de nuevo.' }
  }

  revalidatePath('/fichaje')
  revalidatePath('/autorizaciones')
  revalidatePath('/')

  return {
    success: true,
    data,
    sujetoAAuditoria: fueraDeHorario,
    cajaPendiente: !opciones.cajaCoincide,
  }
}

export async function ficharSalida(opciones: { cajaCoincide: boolean }) {
  if (typeof opciones?.cajaCoincide !== 'boolean') {
    return { error: 'Confirmá el control de caja para fichar.' }
  }

  const usuario = await obtenerUsuarioActual()
  if (!usuario) return { error: 'No autenticado' }

  await cerrarFichajesVencidos(usuario.id)
  const supabase = await createClient()

  const { data: fichaje, error: errorBusqueda } = await supabase
    .from('fichajes').select('*')
    .eq('usuario_id', usuario.id).is('salida', null)
    .order('entrada', { ascending: false }).limit(1).maybeSingle()

  if (errorBusqueda) return { error: errorBusqueda.message }
  if (!fichaje) return { error: 'No tenés ninguna entrada abierta.' }

  const salida = new Date()
  const horas = calcularHoras(fichaje.entrada, salida)

  const { data, error } = await supabase
    .from('fichajes')
    .update({
      salida: salida.toISOString(),
      horas_trabajadas: horas,
      modificado_en: salida.toISOString(),
    })
    .eq('id', fichaje.id)
    .select()
    .single()

  if (error) return { error: error.message }

  const errorControl = await registrarControlCaja(usuario, fichaje.id, 'SALIDA', opciones.cajaCoincide)
  if (errorControl) console.error('[Fichaje] control de caja (salida)', errorControl.message)

  revalidatePath('/fichaje')
  revalidatePath('/liquidaciones')
  revalidatePath('/autorizaciones')
  revalidatePath('/')

  return { success: true, data, cajaPendiente: !opciones.cajaCoincide }
}

// Pedido para fichar fuera de horario (después de las 12 o de las 20, o fuera de lunes a viernes)
export async function solicitarFichajeFueraDeHorario(motivo: string): Promise<{ error?: string; success?: boolean }> {
  const limpio = (motivo ?? '').trim()
  if (limpio.length < 5) return { error: 'Escribí el motivo por el cual necesitás fichar fuera de horario.' }
  if (limpio.length > 300) return { error: 'El motivo no puede superar los 300 caracteres.' }

  const usuario = await obtenerUsuarioActual()
  if (!usuario) return { error: 'No autenticado' }

  const supabase = await createClient()
  const { data: existente } = await supabase
    .from('solicitudes_fichaje_extra').select('id')
    .eq('usuario_id', usuario.id).eq('estado', 'PENDIENTE').maybeSingle()
  if (existente) return { error: 'Ya tenés un pedido esperando autorización.' }

  const { error } = await supabase.from('solicitudes_fichaje_extra').insert({
    usuario_id: usuario.id,
    usuario_nombre: usuario.nombre,
    motivo: limpio,
  })
  if (error) {
    console.error('[Fichaje] solicitud fuera de horario', error.message)
    return { error: 'No se pudo enviar el pedido.' }
  }

  await avisarAutorizacion(
    `tiempo extra (${usuario.nombre})`,
    `${usuario.nombre} pide fichar fuera de horario.\nMotivo: ${limpio}`
  )

  revalidatePath('/autorizaciones')
  return { success: true }
}

// Después de un corte automático: el empleado ficha su salida (con el control de caja).
// La hora de salida sigue siendo la del corte.
export async function ficharSalidaTrasCorte(opciones: {
  cajaCoincide: boolean
}): Promise<{ error?: string; success?: boolean; cajaPendiente?: boolean }> {
  if (typeof opciones?.cajaCoincide !== 'boolean') {
    return { error: 'Confirmá el control de caja para fichar.' }
  }

  const usuario = await obtenerUsuarioActual()
  if (!usuario) return { error: 'No autenticado' }

  const supabase = await createClient()
  const { data: fichaje } = await supabase
    .from('fichajes')
    .select('id')
    .eq('usuario_id', usuario.id)
    .eq('aviso_corte_pendiente', true)
    .order('salida', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!fichaje) return { error: 'No hay un corte automático pendiente.' }

  const errorControl = await registrarControlCaja(usuario, fichaje.id, 'SALIDA', opciones.cajaCoincide)
  if (errorControl) {
    console.error('[Fichaje] control de caja (salida tras corte)', errorControl.message)
    return { error: 'No se pudo registrar el control de caja. Probá de nuevo.' }
  }

  await createAdminClient()
    .from('fichajes')
    .update({ aviso_corte_pendiente: false })
    .eq('id', fichaje.id)

  revalidatePath('/fichaje')
  revalidatePath('/autorizaciones')
  return { success: true, cajaPendiente: !opciones.cajaCoincide }
}

// Marca como visto el aviso de "tu fichaje se cortó automáticamente"
export async function descartarAvisoCorte() {
  const usuario = await obtenerUsuarioActual()
  if (!usuario) return { error: 'No autenticado' }
  await createAdminClient()
    .from('fichajes')
    .update({ aviso_corte_pendiente: false })
    .eq('usuario_id', usuario.id)
    .eq('aviso_corte_pendiente', true)
  return { success: true }
}

export async function listarFichajesSemana(
  usuarioId?: string
) {
  const usuario = await obtenerUsuarioActual()

  if (!usuario) {
    return { error: 'No autenticado' }
  }

  await cerrarFichajesVencidos()
  const supabase = await createClient()
  const semana = obtenerSemanaActual()

  let query = supabase
    .from('fichajes')
    .select(`
      *,
      usuarios (
        id,
        nombre,
        email
      )
    `)
    .gte('entrada', semana.inicioDate.toISOString())
    .lte('entrada', semana.finDate.toISOString())
    .order('entrada', { ascending: false })

  /*
   * Un empleado puede consultar sus propios fichajes.
   * Los administradores pueden consultar todos.
   */
  if (usuario.rol !== 'administrador') {
    query = query.eq('usuario_id', usuario.id)
  } else if (usuarioId) {
    query = query.eq('usuario_id', usuarioId)
  }

  const { data, error } = await query

  if (error) return { error: error.message }

  return {
    data,
    semana,
  }
}

export async function listarFichajesRango(
  inicio: Date,
  fin: Date
) {
  const sinPermiso = await errorSiNoEsAdministrador()
  if (sinPermiso) return sinPermiso

  const supabase = await createClient()

  const { data, error } = await supabase
    .from('fichajes')
    .select(`
      *,
      usuarios (
        id,
        nombre,
        email,
        rol,
        activo
      )
    `)
    .gte('entrada', inicio.toISOString())
    .lte('entrada', fin.toISOString())
    .order('entrada', { ascending: true })

  if (error) {
    return { error: error.message }
  }

  return { data }
}