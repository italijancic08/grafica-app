'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  autorizarCajaCore,
  buscarAdministradorDelAviso,
  resolverFichajeCore,
  resolverRetiroCore,
  type ResultadoResolucion,
} from '@/lib/services/autorizaciones-core'
import {
  consumirTokenAutorizacion,
  liberarTokenAutorizacion,
  validarTokenAutorizacion,
} from '@/lib/services/tokens-autorizacion'

const MENSAJES_TOKEN = {
  invalido: 'Este enlace no es válido.',
  vencido: 'Pasó 1 hora desde que abriste el enlace. Volvé a tocar el botón del mail para generar otro.',
  usado: 'Este pedido ya fue resuelto o el enlace ya se usó.',
} as const

// Resuelve un pedido desde el enlace del mail (sin sesión). La autoridad es el token:
// se valida acá, en el servidor, en cada llamada; nada del navegador se toma como válido.
export async function resolverPorEnlace(
  token: string,
  accion: { aprobar: boolean; motivo?: string; minutos?: number }
): Promise<{ error?: string; success?: boolean; aprobado?: boolean }> {
  const validacion = await validarTokenAutorizacion(String(token ?? ''))
  if (!validacion.ok) return { error: MENSAJES_TOKEN[validacion.motivo] }

  // Uso único: si dos pedidos llegan a la vez, solo uno logra consumirlo.
  if (!(await consumirTokenAutorizacion(validacion.token.id))) {
    return { error: MENSAJES_TOKEN.usado }
  }

  const { tipo, entidadId } = validacion.token
  const db = createAdminClient()
  const actorId = await buscarAdministradorDelAviso()
  const aprobar = tipo === 'caja' ? true : Boolean(accion?.aprobar)

  let resultado: ResultadoResolucion
  try {
    if (tipo === 'retiro') {
      resultado = await resolverRetiroCore(db, actorId, entidadId, aprobar, accion?.motivo, 'enlace_mail')
    } else if (tipo === 'fichaje') {
      resultado = await resolverFichajeCore(db, actorId, entidadId, aprobar, accion?.minutos, 'enlace_mail')
    } else {
      resultado = await autorizarCajaCore(db, actorId, entidadId, 'enlace_mail')
    }
  } catch (error) {
    console.error('[Autorizar por enlace]', error)
    resultado = { error: 'No se pudo completar la acción. Probá de nuevo.' }
  }

  if (resultado.error) {
    // Si falló por un error pasajero, el enlace sigue sirviendo.
    if (!resultado.yaResuelto) await liberarTokenAutorizacion(validacion.token.id)
    return { error: resultado.error }
  }

  revalidatePath('/autorizaciones')
  revalidatePath('/caja')
  return { success: true, aprobado: aprobar }
}
