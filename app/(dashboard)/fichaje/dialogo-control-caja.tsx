'use client'

import { useEffect, useState } from 'react'
import { obtenerEfectivoEnCaja } from '@/lib/services/control-caja'
import { formatearMoneda } from '@/lib/utils/formato'
import { parsearMonto } from '@/lib/utils/monto'

// Alerta de control de caja: se muestra al fichar entrada y salida.
// Si la caja no coincide, pide el monto real que hay en el cajón y muestra
// cuánto falta (o sobra) respecto de lo que indica el sistema.
export default function DialogoControlCaja({
  momento,
  procesando,
  onResponder,
  onCancelar,
}: {
  momento: 'entrada' | 'salida'
  procesando: boolean
  onResponder: (coincide: boolean, montoReal?: number) => void
  onCancelar: () => void
}) {
  const [efectivo, setEfectivo] = useState<number | null>(null)
  const [errorEfectivo, setErrorEfectivo] = useState(false)
  const [pidiendoMonto, setPidiendoMonto] = useState(false)
  const [texto, setTexto] = useState('')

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

  const montoReal = parsearMonto(texto)
  const diferencia = montoReal !== null && efectivo !== null ? Math.round((montoReal - efectivo) * 100) / 100 : null
  const igualAlSistema = diferencia === 0
  const puedeConfirmar = montoReal !== null && !igualAlSistema && !procesando

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-slate-900">Control de caja</h2>
        <p className="mt-2 text-sm text-slate-700">
          {pidiendoMonto
            ? 'Contá el dinero del cajón e ingresá el monto real que hay.'
            : 'Contá el dinero del cajón: ¿coincide con lo que indica la caja del sistema?'}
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

        {pidiendoMonto ? (
          <div className="mt-4">
            <label htmlFor="monto-real" className="block text-sm font-medium text-slate-700">
              Monto real que hay en la caja
            </label>
            <div className="mt-1 flex items-center rounded-xl border border-slate-200 bg-white focus-within:border-navy-700 focus-within:ring-2 focus-within:ring-navy-700/10">
              <span className="pl-3 text-slate-500">$</span>
              <input
                id="monto-real"
                type="text"
                inputMode="decimal"
                autoFocus
                autoComplete="off"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                disabled={procesando}
                placeholder="Ej: 10000"
                className="w-full rounded-xl bg-transparent px-2 py-2 text-lg font-semibold text-slate-900 focus:outline-none"
              />
            </div>

            {texto.trim() !== '' && montoReal === null && (
              <p className="mt-2 text-sm text-red-600">Ingresá un monto válido, por ejemplo 10000 o 10.000,50.</p>
            )}

            {montoReal !== null && (
              <div className="mt-3 space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                {efectivo !== null && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Según el sistema</span>
                    <span className="font-medium text-slate-900">{formatearMoneda(efectivo)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">Monto real</span>
                  <span className="font-medium text-slate-900">{formatearMoneda(montoReal)}</span>
                </div>
                {diferencia !== null && !igualAlSistema && (
                  <div className="flex justify-between border-t border-slate-200 pt-1">
                    <span className="font-medium text-slate-700">{diferencia < 0 ? 'Falta' : 'Sobra'}</span>
                    <span className={`font-bold ${diferencia < 0 ? 'text-red-600' : 'text-amber-600'}`}>
                      {formatearMoneda(Math.abs(diferencia))}
                    </span>
                  </div>
                )}
                {igualAlSistema && (
                  <p className="border-t border-slate-200 pt-1 text-green-700">
                    Es igual al monto del sistema: la caja coincide. Volvé y elegí &quot;Sí, coincide&quot;.
                  </p>
                )}
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={procesando}
                onClick={() => {
                  setPidiendoMonto(false)
                  setTexto('')
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={!puedeConfirmar}
                onClick={() => montoReal !== null && onResponder(false, montoReal)}
                className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Confirmar monto
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              La carga de dinero queda inhabilitada hasta que un administrador la autorice.
            </p>
          </div>
        ) : (
          <>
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
                onClick={() => setPidiendoMonto(true)}
                className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                No coincide
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Si no coincide, te vamos a pedir el monto real y la carga de dinero queda inhabilitada hasta que un administrador la autorice.
            </p>
          </>
        )}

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
