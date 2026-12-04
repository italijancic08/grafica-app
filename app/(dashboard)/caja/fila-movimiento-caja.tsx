'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { actualizarMovimientoCaja, eliminarMovimientoCaja } from '@/lib/services/caja'
import { ETIQUETAS_MEDIO_PAGO, type MedioPago } from '@/lib/types/pago'
import { ETIQUETAS_RUBRO, type Rubro, type MovimientoCaja, type TipoMovimientoCaja } from '@/lib/types/caja'
import { formatearMoneda, diaDelMes } from '@/lib/utils/formato'
import ComprobanteMovimiento from './comprobante-movimiento'

export default function FilaMovimientoCaja({
  movimiento,
  bloqueado = false,
  administrador = false,
}: {
  movimiento: MovimientoCaja
  bloqueado?: boolean
  administrador?: boolean
}) {
  const router = useRouter()
  const [editando, setEditando] = useState(false)

  const [tipo, setTipo] = useState<TipoMovimientoCaja>(movimiento.tipo)
  const [monto, setMonto] = useState(String(movimiento.monto))
  const [concepto, setConcepto] = useState(movimiento.concepto)
  const [medioPago, setMedioPago] = useState<MedioPago>(movimiento.medio_pago ?? 'efectivo')
  const [rubro, setRubro] = useState<Rubro>(movimiento.rubro ?? 'otros_varios')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false)
  const [eliminando, setEliminando] = useState(false)
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null)

  async function handleEliminar() {
    setErrorEliminar(null)
    setEliminando(true)

    try {
      const resultado = await eliminarMovimientoCaja(movimiento.id)

      if (resultado.error) {
        setErrorEliminar(resultado.error)
        setConfirmandoEliminar(false)
        return
      }

      router.refresh()
    } catch (err) {
      console.error(err)
      setErrorEliminar('Ocurrió un error inesperado.')
      setConfirmandoEliminar(false)
    } finally {
      setEliminando(false)
    }
  }

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setCargando(true)

    try {
      const resultado = await actualizarMovimientoCaja(movimiento.id, {
        tipo,
        monto: Number(monto),
        concepto,
        medio_pago: medioPago,
        rubro,
      })

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      setEditando(false)
      router.refresh()
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  if (editando) {
    return (
      <tr>
        <td colSpan={7} className="bg-slate-50 px-4 py-3">
          <form onSubmit={handleGuardar} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tipo</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoMovimientoCaja)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              >
                <option value="egreso">Egreso</option>
                <option value="ingreso">Ingreso</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Rubro</label>
              <select
                value={rubro}
                onChange={(e) => setRubro(e.target.value as Rubro)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              >
                {Object.entries(ETIQUETAS_RUBRO).map(([valor, etiqueta]) => (
                  <option key={valor} value={valor}>{etiqueta}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Forma</label>
              <select
                value={medioPago}
                onChange={(e) => setMedioPago(e.target.value as MedioPago)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              >
                {Object.entries(ETIQUETAS_MEDIO_PAGO).map(([valor, etiqueta]) => (
                  <option key={valor} value={valor}>{etiqueta}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Monto</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Concepto</label>
              <input
                required
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
                className="w-56 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
            <button
              type="submit"
              disabled={cargando}
              className="rounded-xl bg-navy-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 transition-colors"
            >
              {cargando ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              type="button"
              onClick={() => setEditando(false)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            {error && <p className="w-full text-sm text-red-600">{error}</p>}
          </form>
        </td>
      </tr>
    )
  }

  return (
    <tr className="hover:bg-slate-50">
      <td className="px-4 py-2">{diaDelMes(movimiento.fecha)}</td>
      <td className="px-4 py-2">
        <span className={movimiento.tipo === 'ingreso' ? 'text-green-700' : 'text-red-600'}>
          {movimiento.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}
        </span>
      </td>
      <td className="px-4 py-2">{movimiento.rubro ? ETIQUETAS_RUBRO[movimiento.rubro] : '—'}</td>
      <td className="px-4 py-2">
        {movimiento.medio_pago ? ETIQUETAS_MEDIO_PAGO[movimiento.medio_pago] : '—'}
        {(movimiento.medio_pago === 'transferencia' || (movimiento.tipo === 'egreso' && !movimiento.pago_id)) && (
          <ComprobanteMovimiento movimiento={movimiento} />
        )}
      </td>
      <td className="px-4 py-2">{movimiento.concepto}</td>
      <td className="px-4 py-2">{movimiento.trabajos?.numero ?? '—'}</td>
      <td className="px-4 py-2 text-right">
        <span className={`mr-3 font-medium ${movimiento.tipo === 'ingreso' ? 'text-green-700' : 'text-red-600'}`}>
          {movimiento.tipo === 'ingreso' ? '+' : '-'}{formatearMoneda(movimiento.monto)}
        </span>
        {administrador && !bloqueado && (
          confirmandoEliminar ? (
            <span className="inline-flex items-center gap-2 text-xs">
              <span className="text-slate-600">¿Eliminar?</span>
              <button
                type="button"
                onClick={handleEliminar}
                disabled={eliminando}
                className="font-medium text-red-600 hover:underline disabled:opacity-50"
              >
                {eliminando ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmandoEliminar(false)}
                disabled={eliminando}
                className="font-medium text-slate-900 hover:underline disabled:opacity-50"
              >
                Cancelar
              </button>
            </span>
          ) : (
            <>
              <button
                onClick={() => setEditando(true)}
                className="text-xs font-medium text-slate-600 hover:underline"
              >
                Editar
              </button>
              {/* Los movimientos que vienen de un pago se administran desde el trabajo */}
              {!movimiento.pago_id && (
                <button
                  onClick={() => setConfirmandoEliminar(true)}
                  className="ml-3 text-xs font-medium text-red-600 hover:underline"
                >
                  Eliminar
                </button>
              )}
            </>
          )
        )}
        {errorEliminar && <p className="mt-1 text-xs text-red-600">{errorEliminar}</p>}
      </td>
    </tr>
  )
}