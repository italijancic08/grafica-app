'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { registrarPago, registrarPagoMixto, adjuntarComprobantePago } from '@/lib/services/pagos'
import { formatearMoneda } from '@/lib/utils/formato'
import { subirComprobantePago } from '@/lib/utils/subir-comprobante-pago'
import { ETIQUETAS_MEDIO_PAGO, ETIQUETAS_TIPO_TARJETA, type MedioPago, type TipoTarjeta, type Pago } from '@/lib/types/pago'
import FilaPago from './fila-pago'

export default function SeccionPagos({
  trabajoId,
  clienteId,
  saldo,
  pagos,
  mesesCerrados = [],
  administrador = false,
}: {
  trabajoId: string
  clienteId: string | null
  saldo: number
  pagos: Pago[]
  mesesCerrados?: string[]
  administrador?: boolean
}) {
  const router = useRouter()
  const [importe, setImporte] = useState('')
  const [importeEfectivo, setImporteEfectivo] = useState('')
  const [importeTransferencia, setImporteTransferencia] = useState('')
  const [medioPago, setMedioPago] = useState<MedioPago>('efectivo')
  const [tipoTarjeta, setTipoTarjeta] = useState<TipoTarjeta>('debito')
  const [otroDetalle, setOtroDetalle] = useState('')
  const [observacion, setObservacion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [claveArchivo, setClaveArchivo] = useState(0)

  const cantidadSinComprobante = pagos.filter(
    (p) => p.medio_pago === 'transferencia' && !p.comprobante_url && !p.comprobante_exento
  ).length

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setCargando(true)

    const detalleMedioPago =
      medioPago === 'tarjeta' ? tipoTarjeta :
      medioPago === 'otro' ? otroDetalle :
      undefined

    try {
      // id del pago por transferencia (el que lleva comprobante)
      let idPagoTransferencia: string | undefined

      if (medioPago === 'mixto') {
        // Se guardan dos pagos: uno en efectivo y otro por transferencia
        const mixto = await registrarPagoMixto({
          trabajo_id: trabajoId,
          cliente_id: clienteId,
          importe_efectivo: Number(importeEfectivo),
          importe_transferencia: Number(importeTransferencia),
          observacion,
        })

        if (mixto.error) {
          setError(mixto.error)
          router.refresh()
          return
        }

        idPagoTransferencia = mixto.data?.transferencia.id
      } else {
        const resultado = await registrarPago({
          trabajo_id: trabajoId,
          cliente_id: clienteId,
          importe: Number(importe),
          medio_pago: medioPago,
          detalle_medio_pago: detalleMedioPago,
          observacion,
        })

        if (resultado.error) {
          setError(resultado.error)
          return
        }

        if (medioPago === 'transferencia') idPagoTransferencia = resultado.data?.id
      }

      // El comprobante es opcional: si falla la subida, el pago ya quedó
      // registrado y se puede adjuntar después desde la lista de pagos.
      let avisoComprobante: string | null = null
      if (archivo && idPagoTransferencia) {
        const subida = await subirComprobantePago(trabajoId, idPagoTransferencia, archivo)
        if (subida.error || !subida.ruta) {
          avisoComprobante = subida.error ?? 'No se pudo subir el archivo.'
        } else {
          const adjuntado = await adjuntarComprobantePago(idPagoTransferencia, subida.ruta)
          if (adjuntado.error) avisoComprobante = adjuntado.error
        }
      }

      setImporte('')
      setImporteEfectivo('')
      setImporteTransferencia('')
      setObservacion('')
      setOtroDetalle('')
      setArchivo(null)
      setClaveArchivo((n) => n + 1)
      if (avisoComprobante) {
        setError(`El pago se registró, pero no se pudo adjuntar el comprobante: ${avisoComprobante} Podés adjuntarlo desde la lista de pagos.`)
      }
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
      <h2 className="mb-3 text-sm font-semibold text-slate-900">Pagos</h2>

      {cantidadSinComprobante > 0 && (
        <p className="mb-3 rounded-xl bg-yellow-50 p-3 text-sm text-yellow-800">
          ⚠️ {cantidadSinComprobante === 1
            ? 'Hay 1 transferencia sin comprobante cargado.'
            : `Hay ${cantidadSinComprobante} transferencias sin comprobante cargado.`}{' '}
          Podés adjuntarlo desde la lista de pagos.
        </p>
      )}

      {saldo > 0 ? (
        <form onSubmit={handleSubmit} className="mb-4 flex flex-wrap items-end gap-3">
          {medioPago !== 'mixto' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Importe</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={importe}
                onChange={(e) => setImporte(e.target.value)}
                placeholder={`Máx. ${saldo}`}
                className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Medio de pago</label>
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

          {medioPago === 'mixto' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Efectivo</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={importeEfectivo}
                  onChange={(e) => setImporteEfectivo(e.target.value)}
                  className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Transferencia</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={importeTransferencia}
                  onChange={(e) => setImporteTransferencia(e.target.value)}
                  className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </div>
              <p className="pb-2 text-sm text-slate-600">
                Total:{' '}
                <span className="font-semibold">
                  {formatearMoneda((Number(importeEfectivo) || 0) + (Number(importeTransferencia) || 0))}
                </span>{' '}
                (máx. {formatearMoneda(saldo)})
              </p>
            </>
          )}

          {medioPago === 'tarjeta' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tipo</label>
              <select
                value={tipoTarjeta}
                onChange={(e) => setTipoTarjeta(e.target.value as TipoTarjeta)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              >
                {Object.entries(ETIQUETAS_TIPO_TARJETA).map(([valor, etiqueta]) => (
                  <option key={valor} value={valor}>{etiqueta}</option>
                ))}
              </select>
            </div>
          )}

          {medioPago === 'otro' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Especificar</label>
              <input
                required
                value={otroDetalle}
                onChange={(e) => setOtroDetalle(e.target.value)}
                placeholder="Ej: cheque, criptomoneda..."
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Observación</label>
            <input
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              placeholder={medioPago === 'mixto' ? 'Opcional' : undefined}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>

          {(medioPago === 'transferencia' || medioPago === 'mixto') && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Comprobante <span className="font-normal text-slate-400">(opcional)</span>
              </label>
              <input
                key={claveArchivo}
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                className="block w-56 text-xs text-slate-600 file:mr-2 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-2 file:py-1 file:text-xs file:font-medium file:text-slate-700"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
          >
            {cargando ? 'Registrando...' : 'Registrar pago'}
          </button>
          {error && <p className="w-full text-sm text-red-600">{error}</p>}
        </form>
      ) : (
        <p className="mb-4 text-sm text-green-700">Este trabajo ya está pagado en su totalidad.</p>
      )}

      <table className="min-w-full divide-y divide-slate-100 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Fecha</th>
            <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Importe</th>
            <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Medio</th>
            <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Observación</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {pagos.length === 0 && (
            <tr><td colSpan={4} className="px-3 py-2 text-slate-500">Sin pagos registrados.</td></tr>
          )}
          {pagos.map((p) => (
            <FilaPago
              key={p.id}
              pago={p}
              bloqueado={mesesCerrados.includes(p.fecha.slice(0, 7))}
              administrador={administrador}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}