'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

const LIMITE_MS = 3 * 60 * 60 * 1000 // 3 horas sin actividad
const REVISION_MS = 30 * 1000
const LATIDO_MS = 4 * 60 * 1000
const CLAVE = 'ultima_actividad_ui'

function leer(): number {
  try {
    return Number(localStorage.getItem(CLAVE)) || Date.now()
  } catch {
    return Date.now()
  }
}

function guardar(t: number) {
  try {
    localStorage.setItem(CLAVE, String(t))
  } catch {
    /* sin almacenamiento: se usa solo la marca en memoria */
  }
}

export default function GuardiaInactividad() {
  useEffect(() => {
    let ultima = Date.now()
    let ultimoLatido = Date.now()
    let cerrando = false
    guardar(ultima)

    function actividad() {
      const ahora = Date.now()
      if (ahora - ultima < 1000) return
      ultima = ahora
      guardar(ahora)
      // Renueva la sesión en el servidor sin pedirlo en cada movimiento
      if (ahora - ultimoLatido > LATIDO_MS) {
        ultimoLatido = ahora
        fetch('/api/actividad', { method: 'POST' }).catch(() => {})
      }
    }

    async function cerrar() {
      if (cerrando) return
      cerrando = true
      try {
        await createClient().auth.signOut()
      } catch {
        /* igual se redirige */
      }
      window.location.href = '/login?motivo=inactividad'
    }

    const intervalo = setInterval(() => {
      // Se toma la actividad más reciente entre todas las pestañas abiertas
      const ref = Math.max(ultima, leer())
      if (Date.now() - ref > LIMITE_MS) cerrar()
    }, REVISION_MS)

    const eventos = ['mousedown', 'mousemove', 'keydown', 'touchstart', 'scroll', 'click']
    eventos.forEach((e) => window.addEventListener(e, actividad, { passive: true }))

    return () => {
      clearInterval(intervalo)
      eventos.forEach((e) => window.removeEventListener(e, actividad))
    }
  }, [])

  return null
}
