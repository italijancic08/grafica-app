'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { resolverSolicitudRetiro } from '@/lib/services/solicitudes-retiro'
import { mostrarAviso } from '@/lib/utils/aviso-global'

export default function AccionesSolicitud({ id }: { id: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function resolver(aprobar: boolean) {
    let motivo: string | undefined
    if (!aprobar) {
      const respuesta = window.prompt('Motivo del rechazo (opcional):')
      if (respuesta === null) return // canceló
      motivo = respuesta
    } else if (!window.confirm('¿Autorizar este retiro? Se va a registrar en la caja.')) {
      return
    }
    setError(null)
    startTransition(async () => {
      const r = await resolverSolicitudRetiro(id, aprobar, motivo)
      if (r.error) setError(r.error)
      else {
        mostrarAviso({
          tipo: aprobar ? 'ok' : 'error',
          titulo: aprobar ? 'Retiro autorizado' : 'Retiro rechazado',
          detalle: aprobar ? 'Se registró en la caja y se le avisará al empleado.' : 'Se le avisará al empleado.',
        })
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pendiente}
          onClick={() => resolver(true)}
          className="rounded-xl bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
        >
          Autorizar
        </button>
        <button
          type="button"
          disabled={pendiente}
          onClick={() => resolver(false)}
          className="rounded-xl border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
        >
          Rechazar
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
