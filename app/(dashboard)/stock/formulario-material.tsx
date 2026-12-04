'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { crearMaterial } from '@/lib/services/materiales'
import { formatearMoneda } from '@/lib/utils/formato'

export default function FormularioMaterial() {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState('')
  const [unidadMedida, setUnidadMedida] = useState('')
  const [cantidadActual, setCantidadActual] = useState('0')
  const [stockMinimo, setStockMinimo] = useState('0')
  const [precioBobina, setPrecioBobina] = useState('')
  const [rendimientoBobina, setRendimientoBobina] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const costoUnitarioCalculado = useMemo(() => {
    const precio = Number(precioBobina)
    const rendimiento = Number(rendimientoBobina)
    if (!precio || !rendimiento) return null
    return precio / rendimiento
  }, [precioBobina, rendimientoBobina])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    setCargando(true)

    try {
      const resultado = await crearMaterial({
        nombre,
        unidad_medida: unidadMedida,
        cantidad_actual: Number(cantidadActual),
        stock_minimo: Number(stockMinimo),
        costo_unitario: costoUnitarioCalculado ?? 0,
      })

      if ("error" in resultado && resultado.error) {
        setError(resultado.error)
        return
      }

      setNombre('')
      setUnidadMedida('')
      setCantidadActual('0')
      setStockMinimo('0')
      setPrecioBobina('')
      setRendimientoBobina('')
      setAbierto(false)
      router.refresh()
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  if (!abierto) {
    return (
      <button
        onClick={() => setAbierto(true)}
        className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 transition-colors"
      >
        + Nuevo material
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Nombre</label>
          <input
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Unidad (m2, kg, unidad...)</label>
          <input
            required
            value={unidadMedida}
            onChange={(e) => setUnidadMedida(e.target.value)}
            className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Stock inicial</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={cantidadActual}
            onChange={(e) => setCantidadActual(e.target.value)}
            className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Stock mínimo</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={stockMinimo}
            onChange={(e) => setStockMinimo(e.target.value)}
            className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="mb-2 text-xs font-medium text-slate-700">Costo (opcional, se calcula a partir de la bobina)</p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Precio de la bobina completa</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={precioBobina}
              onChange={(e) => setPrecioBobina(e.target.value)}
              placeholder="Ej: 45000"
              className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Rinde (m2) por bobina
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={rendimientoBobina}
              onChange={(e) => setRendimientoBobina(e.target.value)}
              placeholder="Ej: 30"
              className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>
          {costoUnitarioCalculado !== null && (
            <div className="text-sm">
              <span className="text-slate-600">Costo por m2: </span>
              <span className="font-semibold text-slate-900">{formatearMoneda(costoUnitarioCalculado)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={cargando}
          className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
        >
          {cargando ? 'Guardando...' : 'Guardar'}
        </button>
        <button
          type="button"
          onClick={() => setAbierto(false)}
          className="rounded-xl border border-slate-200 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Cancelar
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  )
}
