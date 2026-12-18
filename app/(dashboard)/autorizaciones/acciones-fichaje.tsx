'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  autorizarControlCaja,
  resolverFichajeFueraDeHorario,
} from '@/lib/services/autorizaciones-fichaje'
import { formatearDuracion } from '@/lib/utils/duracion'
import { mostrarAviso } from '@/lib/utils/aviso-global'

export default function AccionesFichaje({ tipo, id }: { tipo: 'fichaje' | 'caja'; id: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()
  const [minutos, setMinutos] = useState(30)

  function resolver(aprobar: boolean) {
    const pregunta =
      tipo === 'caja'
        ? '¿Autorizar la carga de dinero? Confirmás que revisaste la diferencia de caja.'
        : aprobar
          ? `¿Autorizar ${formatearDuracion(minutos)} de tiempo extra? El fichaje se corta solo al cumplirse.`
          : '¿Rechazar este pedido?'
    if (!window.confirm(pregunta)) return
    setError(null)
    startTransition(async () => {
      const r = tipo === 'caja'
        ? await autorizarControlCaja(id)
        : await resolverFichajeFueraDeHorario(id, aprobar, minutos)
      if (r.error) setError(r.error)
      else {
        mostrarAviso(
          tipo === 'caja'
            ? { tipo: 'ok', titulo: 'Caja autorizada', detalle: 'Ya se puede cargar dinero. Se le avisará al empleado.' }
            : aprobar
              ? { tipo: 'ok', titulo: 'Fichaje autorizado', detalle: 'Se le avisará al empleado.' }
              : { tipo: 'error', titulo: 'Fichaje rechazado', detalle: 'Se le avisará al empleado.' }
        )
        router.refresh()
      }
    })
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex gap-2">
        {tipo === 'fichaje' && (
          <select
            aria-label="Tiempo extra habilitado"
            value={minutos}
            onChange={(e) => setMinutos(Number(e.target.value))}
            disabled={pendiente}
            className="rounded-xl border border-slate-200 bg-white px-2 py-1 text-xs"
          >
            {[15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480].map((m) => (
              <option key={m} value={m}>{formatearDuracion(m)}</option>
            ))}
          </select>
        )}
        <button
          type="button"
          disabled={pendiente}
          onClick={() => resolver(true)}
          className="rounded-xl bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
        >
          Autorizar
        </button>
        {tipo === 'fichaje' && (
          <button
            type="button"
            disabled={pendiente}
            onClick={() => resolver(false)}
            className="rounded-xl border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            Rechazar
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
