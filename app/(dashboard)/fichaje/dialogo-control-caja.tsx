'use client'

import { useEffect, useState } from 'react'
import { obtenerEfectivoEnCaja } from '@/lib/services/control-caja'
import { formatearMoneda } from '@/lib/utils/formato'

// Alerta de control de caja: se muestra al fichar entrada y salida.
export default function DialogoControlCaja({
  momento,
  procesando,
  onResponder,
  onCancelar,
}: {
  momento: 'entrada' | 'salida'
  procesando: boolean
  onResponder: (coincide: boolean) => void
  onCancelar: () => void
}) {
  const [efectivo, setEfectivo] = useState<number | null>(null)
  const [errorEfectivo, setErrorEfectivo] = useState(false)

  useEffect(() => {
    let activo = true
    obtenerEfectivoEnCaja()
      .then((r) => {
        if (!activo) return
        if ('error' in r) setErrorEfectivo(true)
        else setEfectivo(r.monto)
      })
      .catch(() => activo && setErrorEfectivo(true))
    return () => {
      activo = false
    }
  }, [])

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-slate-900">Control de caja</h2>
        <p className="mt-2 text-sm text-slate-700">
          Contá el dinero del cajón: ¿coincide con lo que indica la caja del sistema?
          {momento === 'salida' ? ' (control de salida)' : ' (control de entrada)'}
        </p>
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Efectivo que debería haber en la caja
          </p>
          {errorEfectivo ? (
            <p className="mt-1 text-sm text-red-600">No se pudo calcular el monto. Consultá la pantalla de Caja.</p>
          ) : efectivo === null ? (
            <p className="mt-1 text-sm text-slate-500">Calculando…</p>
          ) : (
            <p className={`mt-1 text-3xl font-bold ${efectivo >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
              {formatearMoneda(efectivo)}
            </p>
          )}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={procesando}
            onClick={() => onResponder(true)}
            className="rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
          >
            Sí, coincide
          </button>
          <button
            type="button"
            disabled={procesando}
            onClick={() => onResponder(false)}
            className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            No coincide
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Si no coincide, la carga de dinero queda inhabilitada hasta que un administrador la autorice.
        </p>
        <button
          type="button"
          onClick={onCancelar}
          disabled={procesando}
          className="mt-4 w-full text-center text-sm text-slate-500 hover:text-slate-700"
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}
