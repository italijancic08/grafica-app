'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { crearTercerizacion } from '@/lib/services/tercerizaciones'
import { ETIQUETAS_ESTADO_TERCERIZACION, type Tercerizacion } from '@/lib/types/tercerizacion'
import { formatearFecha, formatearMoneda } from '@/lib/utils/formato'
import EditarTercerizacion from '../../tercerizados/editar-tercerizacion'

export default function SeccionTercerizacion({
  trabajoId,
  tercerizaciones,
}: {
  trabajoId: string
  tercerizaciones: Tercerizacion[]
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [proveedor, setProveedor] = useState('')
  const [costo, setCosto] = useState('')
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setCargando(true)

    try {
      const resultado = await crearTercerizacion({
        trabajo_id: trabajoId,
        proveedor,
        costo: costo ? Number(costo) : undefined,
        codigo_seguimiento: codigo || undefined,
      })

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      setProveedor('')
      setCosto('')
      setCodigo('')
      setAbierto(false)
      router.refresh()
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Tercerización</h2>
        {!abierto && (
          <button
            onClick={() => setAbierto(true)}
            className="text-sm font-medium text-slate-900 hover:underline"
          >
            + Enviar a tercerizar
          </button>
        )}
      </div>

      {abierto && (
        <form onSubmit={handleSubmit} className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Proveedor</label>
            <input
              required
              value={proveedor}
              onChange={(e) => setProveedor(e.target.value)}
              className="rounded-xl border border-slate-200 px-2 py-1 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Código de seguimiento</label>
            <input
              maxLength={100}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              className="rounded-xl border border-slate-200 px-2 py-1 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Costo</label>
            <input
              type="number"
              step="0.01"
              value={costo}
              onChange={(e) => setCosto(e.target.value)}
              className="w-24 rounded-xl border border-slate-200 px-2 py-1 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>
          <button
            type="submit"
            disabled={cargando}
            className="rounded-xl bg-navy-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 transition-colors"
          >
            {cargando ? 'Enviando...' : 'Confirmar envío'}
          </button>
          <button
            type="button"
            onClick={() => setAbierto(false)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            Cancelar
          </button>
          {error && <p className="w-full text-sm text-red-600">{error}</p>}
        </form>
      )}

      {tercerizaciones.length > 0 && (
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Proveedor</th>
              <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Código</th>
              <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Fecha de envío</th>
              <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Vuelta real</th>
              <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Costo</th>
              
<th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Estado</th>
<th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Acciones</th>

            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {tercerizaciones.map((tc) => (
              <tr key={tc.id}>
                <td className="px-3 py-1.5">{tc.proveedor}</td>
                <td className="px-3 py-1.5 font-mono text-xs">{tc.codigo_seguimiento || '—'}</td>
                <td className="px-3 py-1.5">{formatearFecha(tc.fecha_envio)}</td>
                <td className="px-3 py-1.5">{formatearFecha(tc.fecha_real_vuelta)}</td>
                <td className="px-3 py-1.5">{tc.costo ? formatearMoneda(tc.costo) : '—'}</td>
                
<td className="px-3 py-1.5">
  {ETIQUETAS_ESTADO_TERCERIZACION[tc.estado]}
</td>
<td className="px-3 py-1.5">
  <EditarTercerizacion tercerizacion={tc} />
</td>

              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}