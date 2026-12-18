'use client'

// Estado global de "algo está cargando" para la barra de carga del menú.
// Se alimenta solo: un parche sobre fetch cuenta los pedidos en curso. Eso cubre
// todo lo que carga en el panel: acciones del servidor (crear presupuesto, guardar,
// cobrar...), cambios de pantalla, búsquedas y filtros (que recargan la página),
// router.refresh() y los pedidos del navegador a Supabase (subir comprobantes, etc.).
// No cuenta: precargas automáticas de enlaces, el latido de actividad ni las
// consultas de fondo marcadas con sinBarra().
import { useSyncExternalStore } from 'react'

const MOSTRAR_DESPUES_MS = 150 // pedidos más cortos no hacen parpadear la barra
const OCULTAR_DESPUES_MS = 300
const TOPE_MS = 45000 // red de seguridad: la barra nunca queda para siempre

let enCurso = 0
let silenciosos = 0
let visible = false
let instalado = false
let temporizador: ReturnType<typeof setTimeout> | null = null
let tope: ReturnType<typeof setTimeout> | null = null
const oyentes = new Set<() => void>()

function emitir() {
  oyentes.forEach((o) => o())
}

function fijarVisible(valor: boolean) {
  if (visible === valor) return
  visible = valor
  emitir()
}

function actualizar() {
  if (temporizador) clearTimeout(temporizador)
  if (enCurso > 0) {
    if (!visible) temporizador = setTimeout(() => fijarVisible(true), MOSTRAR_DESPUES_MS)
    if (!tope) {
      tope = setTimeout(() => {
        enCurso = 0
        tope = null
        fijarVisible(false)
      }, TOPE_MS)
    }
  } else {
    if (tope) {
      clearTimeout(tope)
      tope = null
    }
    temporizador = setTimeout(() => fijarVisible(false), visible ? OCULTAR_DESPUES_MS : 0)
  }
}

function leerEncabezado(entrada: RequestInfo | URL, init: RequestInit | undefined, nombre: string) {
  try {
    const desdeInit = init?.headers ? new Headers(init.headers).get(nombre) : null
    if (desdeInit !== null) return desdeInit
    if (typeof Request !== 'undefined' && entrada instanceof Request) return entrada.headers.get(nombre)
  } catch {
    /* encabezados inválidos: se ignoran */
  }
  return null
}

function debeContar(entrada: RequestInfo | URL, init?: RequestInit) {
  if (silenciosos > 0) return false
  const url =
    typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : (entrada as Request).url
  if (url.includes('/api/actividad') || url.includes('/_next/static') || url.includes('/_next/webpack-hmr')) {
    return false
  }
  // Precargas automáticas de enlaces: no son una carga que el usuario esté esperando
  if (leerEncabezado(entrada, init, 'next-router-prefetch') !== null) return false
  if (leerEncabezado(entrada, init, 'purpose') === 'prefetch') return false
  return true
}

/** Instala el parche una sola vez. Se llama desde <CargaGlobal /> en el layout del panel. */
export function instalarCargaGlobal() {
  if (instalado || typeof window === 'undefined') return
  instalado = true
  const original = window.fetch.bind(window)

  window.fetch = (entrada: RequestInfo | URL, init?: RequestInit) => {
    if (!debeContar(entrada, init)) return original(entrada, init)
    enCurso++
    actualizar()
    return original(entrada, init).finally(() => {
      enCurso = Math.max(0, enCurso - 1)
      actualizar()
    })
  }
}

/** Ejecuta una consulta de fondo (sondeos) sin encender la barra. */
export async function sinBarra<T>(tarea: () => Promise<T>): Promise<T> {
  silenciosos++
  // El pedido se inicia de forma síncrona dentro de la tarea, por eso alcanza con
  // mantener el contador activo mientras se la invoca.
  let promesa: Promise<T>
  try {
    promesa = tarea()
  } finally {
    silenciosos = Math.max(0, silenciosos - 1)
  }
  return promesa
}

export function useCargando() {
  return useSyncExternalStore(
    (cb) => {
      oyentes.add(cb)
      return () => {
        oyentes.delete(cb)
      }
    },
    () => visible,
    () => false
  )
}
