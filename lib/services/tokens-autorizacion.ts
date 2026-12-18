// Enlaces únicos para autorizar desde el mail (sin iniciar sesión).
// No lleva 'use server' a propósito: solo se usa desde el servidor.
//
// Cómo funciona:
//  1. El mail lleva un botón con el "token del mail" (32 bytes aleatorios; en la base
//     solo se guarda su hash). Ese token NO permite resolver nada por sí solo.
//  2. Al tocar el botón se abre una ventana de 1 hora y se genera el enlace de
//     trabajo (token de sesión, firmado con HMAC). Si se vuelve a tocar el botón
//     dentro de esa hora se entra al MISMO enlace; si ya pasó, se genera otro.
//  3. El token del mail deja de servir cuando el pedido se resuelve (desde el enlace
//     o desde el panel de Autorizaciones) o a los 7 días.
//  - Solo se accede a la tabla con la Secret key (servidor).
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'

export type TipoAutorizacion = 'retiro' | 'fichaje' | 'caja'

const VIGENCIA_MAIL_DIAS = 7
const VENTANA_MS = 60 * 60 * 1000 // 1 hora desde que se toca el botón

function hashear(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

/** Devuelve el token en claro (solo se muestra en el mail) o null si no se pudo crear. */
export async function crearTokenAutorizacion(
  tipo: TipoAutorizacion,
  entidadId: string
): Promise<string | null> {
  const token = randomBytes(32).toString('base64url')
  const expira = new Date(Date.now() + VIGENCIA_MAIL_DIAS * 24 * 60 * 60 * 1000)

  const { error } = await createAdminClient().from('tokens_autorizacion').insert({
    token_hash: hashear(token),
    tipo,
    entidad_id: entidadId,
    expira_en: expira.toISOString(),
  })

  if (error) {
    console.error('[Token autorización] crear', error.message)
    return null
  }
  return token
}

export type TokenValido = { id: string; tipo: TipoAutorizacion; entidadId: string }

function firmar(datos: string) {
  const secreto = process.env.SUPABASE_SECRET_KEY
  if (!secreto) throw new Error('Falta SUPABASE_SECRET_KEY')
  return createHmac('sha256', `autorizacion:${secreto}`).update(datos).digest('base64url')
}

function armarSesion(id: string, inicioMs: number) {
  const datos = `${id}.${inicioMs}`
  return `${datos}.${firmar(datos)}`
}

/**
 * Se llama al tocar el botón del mail. Abre una ventana de 1 hora (o reutiliza la
 * que sigue vigente) y devuelve el enlace de trabajo.
 */
export async function abrirVentanaAutorizacion(
  tokenMail: string
): Promise<{ ok: true; sesion: string } | { ok: false; motivo: 'invalido' | 'vencido' | 'usado' }> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(tokenMail)) return { ok: false, motivo: 'invalido' }

  const db = createAdminClient()
  const hash = hashear(tokenMail)
  const leer = () =>
    db
      .from('tokens_autorizacion')
      .select('id, expira_en, usado_en, ventana_inicio')
      .eq('token_hash', hash)
      .maybeSingle()

  let { data } = await leer()
  if (!data) return { ok: false, motivo: 'invalido' }
  if (data.usado_en) return { ok: false, motivo: 'usado' }
  if (new Date(data.expira_en).getTime() < Date.now()) return { ok: false, motivo: 'vencido' }

  const ventanaVigente = (v: string | null) => v !== null && Date.now() - new Date(v).getTime() < VENTANA_MS

  if (!ventanaVigente(data.ventana_inicio)) {
    // Ventana nueva. La condición evita que dos toques simultáneos generen dos enlaces distintos.
    const ahora = new Date().toISOString()
    const consulta = db.from('tokens_autorizacion').update({ ventana_inicio: ahora }).eq('id', data.id)
    await (data.ventana_inicio
      ? consulta.eq('ventana_inicio', data.ventana_inicio)
      : consulta.is('ventana_inicio', null))
    ;({ data } = await leer())
    if (!data || !data.ventana_inicio) return { ok: false, motivo: 'invalido' }
  }

  return { ok: true, sesion: armarSesion(data.id, new Date(data.ventana_inicio!).getTime()) }
}

/** Valida el enlace de trabajo (el que se abre al tocar el botón). */
export async function validarTokenAutorizacion(
  sesion: string
): Promise<{ ok: true; token: TokenValido } | { ok: false; motivo: 'invalido' | 'vencido' | 'usado' }> {
  const partes = String(sesion ?? '').split('.')
  if (partes.length !== 3) return { ok: false, motivo: 'invalido' }
  const [id, inicioTexto, firma] = partes
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^\d{10,15}$/.test(inicioTexto)) return { ok: false, motivo: 'invalido' }

  const esperada = Buffer.from(firmar(`${id}.${inicioTexto}`))
  const recibida = Buffer.from(firma)
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) {
    return { ok: false, motivo: 'invalido' }
  }

  const { data } = await createAdminClient()
    .from('tokens_autorizacion')
    .select('id, tipo, entidad_id, expira_en, usado_en, ventana_inicio')
    .eq('id', id)
    .maybeSingle()

  if (!data) return { ok: false, motivo: 'invalido' }
  if (data.usado_en) return { ok: false, motivo: 'usado' }
  if (new Date(data.expira_en).getTime() < Date.now()) return { ok: false, motivo: 'vencido' }

  // La hora corre desde que se tocó el botón; un enlace de una ventana anterior no sirve.
  const inicio = Number(inicioTexto)
  const ventanaActual = data.ventana_inicio ? new Date(data.ventana_inicio).getTime() : null
  if (ventanaActual !== inicio || Date.now() - inicio >= VENTANA_MS) return { ok: false, motivo: 'vencido' }

  return { ok: true, token: { id: data.id, tipo: data.tipo as TipoAutorizacion, entidadId: data.entidad_id } }
}

/** Marca el token como usado. Devuelve false si otro request ya lo usó (evita doble uso). */
export async function consumirTokenAutorizacion(id: string): Promise<boolean> {
  const { data } = await createAdminClient()
    .from('tokens_autorizacion')
    .update({ usado_en: new Date().toISOString() })
    .eq('id', id)
    .is('usado_en', null)
    .select('id')
  return (data?.length ?? 0) > 0
}

/** Vuelve a habilitar un token cuando la acción falló por un error pasajero. */
export async function liberarTokenAutorizacion(id: string) {
  await createAdminClient().from('tokens_autorizacion').update({ usado_en: null }).eq('id', id)
}

/** Invalida todos los enlaces de un pedido (cuando ya se resolvió). Nunca lanza error. */
export async function invalidarTokensDeEntidad(entidadId: string) {
  try {
    await createAdminClient()
      .from('tokens_autorizacion')
      .update({ usado_en: new Date().toISOString() })
      .eq('entidad_id', entidadId)
      .is('usado_en', null)
  } catch (error) {
    console.error('[Token autorización] invalidar', error)
  }
}
