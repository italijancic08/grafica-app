'use client'

import { useState, useTransition } from 'react'
import { resolverPorEnlace } from './actions'

const OPCIONES_MINUTOS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480]

function nombreDuracion(m: number) {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${r} min` : `${h} h`
}

export default function AccionesEnlace({
  token,
  tipo,
}: {
  token: string
  tipo: 'retiro' | 'fichaje' | 'caja'
}) {
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<{ aprobado: boolean } | null>(null)
  const [motivo, setMotivo] = useState('')
  const [minutos, setMinutos] = useState(30)
  const [pidiendoMotivo, setPidiendoMotivo] = useState(false)
  const [pendiente, startTransition] = useTransition()

  function enviar(aprobar: boolean) {
    setError(null)
    startTransition(async () => {
      const r = await resolverPorEnlace(token, { aprobar, motivo, minutos })
      if (r.error) setError(r.error)
      else setResultado({ aprobado: Boolean(r.aprobado) })
    })
  }

  if (resultado) {
    return (
      <div
        className={`mt-6 rounded-xl border p-4 text-sm font-medium ${
          resultado.aprobado
            ? 'border-green-200 bg-green-50 text-green-800'
            : 'border-red-200 bg-red-50 text-red-800'
        }`}
      >
        {resultado.aprobado ? '✓ Pedido autorizado.' : '✓ Pedido rechazado.'} Ya podés cerrar esta
        página. Se le avisará al empleado.
      </div>
    )
  }

  return (
    <div className="mt-6">
      {tipo === 'fichaje' && (
        <div className="mb-4">
          <label className="mb-1 block text-sm font-medium text-slate-700">Tiempo extra a habilitar</label>
          <select
            value={minutos}
            onChange={(e) => setMinutos(Number(e.target.value))}
            disabled={pendiente}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            {OPCIONES_MINUTOS.map((m) => (
              <option key={m} value={m}>
                {nombreDuracion(m)}
              </option>
            ))}
          </select>
        </div>
      )}

      {pidiendoMotivo && (
        <div className="mb-4">
          <label className="mb-1 block text-sm font-medium text-slate-700">Motivo del rechazo (opcional)</label>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={300}
            rows={2}
            disabled={pendiente}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          />
        </div>
      )}

      <div className="flex gap-3">
        {!pidiendoMotivo && (
          <button
            type="button"
            disabled={pendiente}
            onClick={() => enviar(true)}
            className="flex-1 rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
          >
            {pendiente ? 'Procesando…' : 'Autorizar'}
          </button>
        )}

        {tipo !== 'caja' &&
          (pidiendoMotivo ? (
            <>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => enviar(false)}
                className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {pendiente ? 'Procesando…' : 'Confirmar rechazo'}
              </button>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => setPidiendoMotivo(false)}
                className="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700"
              >
                Volver
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={pendiente}
              onClick={() => setPidiendoMotivo(true)}
              className="flex-1 rounded-xl border border-red-300 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Rechazar
            </button>
          ))}
      </div>

      {tipo === 'caja' && (
        <p className="mt-3 text-xs text-slate-500">
          Al autorizar confirmás que revisaste la diferencia de caja; se vuelve a habilitar la carga de dinero.
        </p>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  )
}
