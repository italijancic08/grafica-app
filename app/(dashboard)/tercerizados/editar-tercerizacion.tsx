
'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, X } from 'lucide-react'
import { editarTercerizacion } from '@/lib/services/tercerizaciones'
import type { Tercerizacion } from '@/lib/types/tercerizacion'

export default function EditarTercerizacion({
  tercerizacion,
}: {
  tercerizacion: Tercerizacion
}) {
  const router = useRouter()

  const [abierto, setAbierto] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [proveedor, setProveedor] = useState(tercerizacion.proveedor)
  const [fechaEnvio, setFechaEnvio] = useState(tercerizacion.fecha_envio)

  const [fechaReal, setFechaReal] = useState(
    tercerizacion.fecha_real_vuelta ?? ''
  )
  const [costo, setCosto] = useState(
    tercerizacion.costo === null
      ? ''
      : String(tercerizacion.costo)
  )
  const [codigo, setCodigo] = useState(tercerizacion.codigo_seguimiento ?? '')

  function cerrar() {
    setAbierto(false)
    setError(null)
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setCargando(true)
    setError(null)

    try {
      const resultado = await editarTercerizacion(tercerizacion.id, {
        proveedor,
        fecha_envio: fechaEnvio,
        fecha_estimada_vuelta: tercerizacion.fecha_estimada_vuelta,
        fecha_real_vuelta:
          tercerizacion.estado === 'VUELTO'
            ? fechaReal || null
            : null,
        costo: costo.trim() === '' ? null : Number(costo),
        codigo_seguimiento: codigo.trim() === '' ? null : codigo.trim(),
      })

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      cerrar()
      router.refresh()
    } catch {
      setError('No se pudieron guardar los cambios.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
      >
        <Pencil size={13} />
        Editar
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">

            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Editar tercerización
              </h2>

              <button
                type="button"
                onClick={cerrar}
                disabled={cargando}
                aria-label="Cerrar"
                className="rounded-xl p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardar} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Proveedor
                </label>
                <input
                  required
                  minLength={2}
                  value={proveedor}
                  onChange={(e) => setProveedor(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Fecha de envío
                </label>
                <input
                  type="date"
                  required
                  value={fechaEnvio}
                  onChange={(e) => setFechaEnvio(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </div>

              {tercerizacion.estado === 'VUELTO' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Fecha real de regreso
                  </label>
                  <input
                    type="date"
                    value={fechaReal}
                    onChange={(e) => setFechaReal(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Código de seguimiento{' '}
                  <span className="font-normal text-slate-400">(opcional)</span>
                </label>
                <input
                  maxLength={100}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Costo de tercerización
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={costo}
                  onChange={(e) => setCosto(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={cerrar}
                  disabled={cargando}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={cargando}
                  className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
                >
                  {cargando ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
