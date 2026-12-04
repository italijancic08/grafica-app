'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { actualizarUmbralCajaBaja } from '@/lib/services/configuracion'

export default function FormularioUmbral({ umbralActual }: { umbralActual: number }) {
  const router = useRouter()
  const [monto, setMonto] = useState(String(umbralActual))
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [cargando, setCargando] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setGuardado(false)
    setCargando(true)

    try {
      const resultado = await actualizarUmbralCajaBaja({ monto: Number(monto) })

      if ("error" in resultado && resultado.error) {
        setError(resultado.error)
        return
      }

      setGuardado(true)
      router.refresh()
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-3 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">
          Avisar cuando la caja física esté por debajo de
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">$</span>
          <input
            type="number"
            min={0}
            step={100}
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {guardado && !error && <p className="text-sm text-green-700">Umbral guardado.</p>}

      <button
        type="submit"
        disabled={cargando}
        className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
      >
        {cargando ? 'Guardando...' : 'Guardar'}
      </button>
    </form>
  )
}