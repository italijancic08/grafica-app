'use client'

import { useState } from 'react'
import { actualizarValorHora } from '@/lib/services/configuracion'

export default function FormularioValorHora({
  valorActual,
}: {
  valorActual: number
}) {
  const [valor, setValor] = useState(
    String(valorActual)
  )

  const [guardando, setGuardando] =
    useState(false)

  const [mensaje, setMensaje] =
    useState<string | null>(null)

  const [error, setError] =
    useState<string | null>(null)

  async function guardar() {
    setMensaje(null)
    setError(null)
    setGuardando(true)

    try {
      const resultado =
        await actualizarValorHora(
          Number(valor)
        )

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      setMensaje(
        'Valor por hora actualizado correctamente.'
      )
    } catch (err) {
      console.error(err)
      setError(
        'Ocurrió un error inesperado.'
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="rounded-2xl border border-white bg-white p-5 tarjeta-panel">
      <h3 className="text-sm font-semibold text-slate-900">
        Valor por hora de los trabajadores
      </h3>

      <p className="mt-1 text-sm text-slate-500">
        Este valor se utiliza automáticamente para
        calcular las liquidaciones semanales.
      </p>

      <div className="mt-4 flex max-w-md items-end gap-3">
        <div className="flex-1">
          <label
            htmlFor="valor-hora"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Valor por hora
          </label>

          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
              $
            </span>

            <input
              id="valor-hora"
              type="number"
              min="0"
              step="0.01"
              value={valor}
              onChange={(e) =>
                setValor(e.target.value)
              }
              className="w-full rounded-xl border border-slate-200 py-2 pl-7 pr-3 text-sm outline-none bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={guardar}
          disabled={guardando}
          className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
        >
          {guardando
            ? 'Guardando...'
            : 'Guardar'}
        </button>
      </div>

      {mensaje && (
        <p className="mt-3 text-sm text-green-600">
          {mensaje}
        </p>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}