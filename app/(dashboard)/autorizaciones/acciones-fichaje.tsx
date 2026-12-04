'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  autorizarControlCaja,
  resolverFichajeFueraDeHorario,
} from '@/lib/services/autorizaciones-fichaje'

export default function AccionesFichaje({ tipo, id }: { tipo: 'fichaje' | 'caja'; id: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function resolver(aprobar: boolean) {
    const pregunta =
      tipo === 'caja'
        ? '¿Autorizar la carga de dinero? Confirmás que revisaste la diferencia de caja.'
        : aprobar
          ? '¿Autorizar este fichaje fuera de horario? Queda sujeto a auditoría y no se corta solo.'
          : '¿Rechazar este pedido?'
    if (!window.confirm(pregunta)) return
    setError(null)
    startTransition(async () => {
      const r = tipo === 'caja'
        ? await autorizarControlCaja(id)
        : await resolverFichajeFueraDeHorario(id, aprobar)
      if (r.error) setError(r.error)
      else router.refresh()
    })
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pendiente}
          onClick={() => resolver(true)}
          className="rounded-md bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
        >
          Autorizar
        </button>
        {tipo === 'fichaje' && (
          <button
            type="button"
            disabled={pendiente}
            onClick={() => resolver(false)}
            className="rounded-md border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            Rechazar
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
