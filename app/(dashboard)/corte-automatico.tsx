'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Cuando llega la hora de corte, recarga los datos del servidor: el fichaje se
// cierra y el empleado vuelve a la pantalla de fichaje sin tener que hacer nada.
export default function CorteAutomatico({ hasta }: { hasta: string }) {
  const router = useRouter()

  useEffect(() => {
    const limite = new Date(hasta).getTime()
    const intervalo = setInterval(() => {
      if (Date.now() >= limite) router.refresh()
    }, 15 * 1000)
    return () => clearInterval(intervalo)
  }, [hasta, router])

  return null
}
