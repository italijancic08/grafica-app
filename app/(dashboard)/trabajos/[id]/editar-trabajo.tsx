'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { actualizarTrabajo } from '@/lib/services/trabajos'
import type { Cliente } from '@/lib/types/cliente'
import { ETIQUETAS_RUBRO_TRABAJO, type EstadoOperativo, type RubroTrabajo, type TipoDescuento } from '@/lib/types/trabajo'
import { formatearMoneda } from '@/lib/utils/formato'
import SelectorCliente from '../../clientes/selector-cliente'
import SelectorEmpresa from '../../clientes/selector-empresa'
import CamposDescuento from '../campos-descuento'
import type { EmpresaCliente } from '@/lib/types/empresa-cliente'

export default function EditarTrabajo({
  trabajoId,
  estado,
  clienteId,
  clientes,
  empresaClienteId,
  empresas,
  descripcion,
  rubro,
  fechaMaxima,
  precioFinal,
  precioBase,
  descuentoTipo,
  descuentoValor,
  anchoCm,
  largoCm,
}: {
  trabajoId: string
  estado: EstadoOperativo
  clienteId: string | null
  clientes: Cliente[]
  empresaClienteId: string | null
  empresas: EmpresaCliente[]
  descripcion: string
  rubro: RubroTrabajo | null
  fechaMaxima: string | null
  precioFinal: number
  precioBase: number
  descuentoTipo: TipoDescuento | null
  descuentoValor: number
  anchoCm: number | null
  largoCm: number | null
}) {
  const router = useRouter()
  const esPresupuesto = estado === 'PRESUPUESTO'
  const puedeEditar = estado !== 'RECHAZADO'

  const textoDescuento = descuentoTipo
    ? `${descuentoTipo === 'PORCENTAJE' ? `${descuentoValor}%` : formatearMoneda(descuentoValor)} de descuento sobre ${formatearMoneda(precioBase)}`
    : null

  const [editando, setEditando] = useState(false)

  const [clienteForm, setClienteForm] = useState(clienteId ?? '')
  const [empresaForm, setEmpresaForm] = useState(empresaClienteId ?? '')
  const [descripcionForm, setDescripcionForm] = useState(descripcion)
  const [rubroForm, setRubroForm] = useState<RubroTrabajo | ''>(rubro ?? '')
  const [fechaMaximaForm, setFechaMaximaForm] = useState(fechaMaxima ?? '')
  // precioFinalForm guarda el precio ANTES del descuento
  const [precioFinalForm, setPrecioFinalForm] = useState(precioBase > 0 ? String(precioBase) : '')
  const [descuentoTipoForm, setDescuentoTipoForm] = useState<TipoDescuento | ''>(descuentoTipo ?? '')
  const [descuentoValorForm, setDescuentoValorForm] = useState(descuentoValor > 0 ? String(descuentoValor) : '')
  const [anchoForm, setAnchoForm] = useState(anchoCm ? String(anchoCm) : '')
  const [largoForm, setLargoForm] = useState(largoCm ? String(largoCm) : '')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const m2 = Number(anchoForm) > 0 && Number(largoForm) > 0
    ? (Number(anchoForm) / 100) * (Number(largoForm) / 100)
    : null

  function handleCancelar() {
    setClienteForm(clienteId ?? '')
    setEmpresaForm(empresaClienteId ?? '')
    setDescripcionForm(descripcion)
    setRubroForm(rubro ?? '')
    setFechaMaximaForm(fechaMaxima ?? '')
    setPrecioFinalForm(precioBase > 0 ? String(precioBase) : '')
    setDescuentoTipoForm(descuentoTipo ?? '')
    setDescuentoValorForm(descuentoValor > 0 ? String(descuentoValor) : '')
    setAnchoForm(anchoCm ? String(anchoCm) : '')
    setLargoForm(largoCm ? String(largoCm) : '')
    setError(null)
    setEditando(false)
  }

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (esPresupuesto && !clienteForm && !empresaForm) {
      setError('Seleccioná un cliente o una empresa')
      return
    }

    setCargando(true)

    try {
      const resultado = await actualizarTrabajo(trabajoId, {
        cliente_id: esPresupuesto ? clienteForm : undefined,
        empresa_cliente_id: empresaForm,
        descripcion: descripcionForm,
        rubro: rubroForm || undefined,
        fecha_maxima: fechaMaximaForm,
        precio_base: Number(precioFinalForm || 0),
        descuento_tipo: descuentoTipoForm || undefined,
        descuento_valor: descuentoValorForm ? Number(descuentoValorForm) : undefined,
        ancho_cm: anchoForm ? Number(anchoForm) : undefined,
        largo_cm: largoForm ? Number(largoForm) : undefined,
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
      <div className="mb-6 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          {esPresupuesto ? 'Editar presupuesto' : 'Editar trabajo'}
        </h2>
        <form onSubmit={handleGuardar} className="space-y-3">
          {esPresupuesto && (
            <div className="max-w-xl">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Cliente
                <span className="ml-1 font-normal text-slate-400">(opcional si elegís una empresa)</span>
              </label>
              <SelectorCliente clientes={clientes} clienteId={clienteForm} onChange={setClienteForm} />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Ingresa por parte de</label>
            <SelectorEmpresa
              empresas={empresas}
              valor={empresaForm}
              onChange={setEmpresaForm}
              etiquetaVacia={clienteForm ? 'El cliente (a su nombre)' : 'Seleccionar empresa...'}
              destacadaId={clientes.find((c) => c.id === clienteForm)?.empresa_cliente_id ?? undefined}
              permitirCrear
              className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm sm:w-80 bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Rubro</label>
            <select
              required={!esPresupuesto}
              value={rubroForm}
              onChange={(e) => setRubroForm(e.target.value as RubroTrabajo)}
              className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm sm:w-80 bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            >
              <option value="">{esPresupuesto ? 'Sin definir' : 'Seleccionar rubro...'}</option>
              {Object.entries(ETIQUETAS_RUBRO_TRABAJO).map(([valor, etiqueta]) => (
                <option key={valor} value={valor}>{etiqueta}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Descripción</label>
            <textarea
              required
              value={descripcionForm}
              onChange={(e) => setDescripcionForm(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Plazo de entrega</label>
              <input
                type="date"
                value={fechaMaximaForm}
                onChange={(e) => setFechaMaximaForm(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Precio
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required={!esPresupuesto}
                value={precioFinalForm}
                onChange={(e) => setPrecioFinalForm(e.target.value)}
                className="w-36 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Ancho (cm)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={anchoForm}
                onChange={(e) => setAnchoForm(e.target.value)}
                className="w-24 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Largo (cm)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={largoForm}
                onChange={(e) => setLargoForm(e.target.value)}
                className="w-24 rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
              />
            </div>
            {m2 !== null && <p className="pb-2 text-sm text-slate-500">= {m2.toFixed(2)} m²</p>}
          </div>

          <CamposDescuento
            compacto
            precioBase={precioFinalForm}
            tipo={descuentoTipoForm}
            valor={descuentoValorForm}
            onTipoChange={setDescuentoTipoForm}
            onValorChange={setDescuentoValorForm}
          />

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={cargando}
              className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
            >
              {cargando ? 'Guardando...' : 'Guardar cambios'}
            </button>
            <button
              type="button"
              onClick={handleCancelar}
              disabled={cargando}
              className="rounded-xl border border-slate-200 px-4 py-1.5 text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="mb-6 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          Descripción
          <span className="ml-2 font-normal text-slate-500">
            · {rubro ? ETIQUETAS_RUBRO_TRABAJO[rubro] : 'Rubro sin definir'}
          </span>
        </h2>
        {puedeEditar && (
          <button
            onClick={() => setEditando(true)}
            className="text-xs font-medium text-slate-600 hover:underline"
          >
            Editar
          </button>
        )}
      </div>
      <p className="text-sm text-slate-700">{descripcion}</p>
      <p className="mt-2 text-xs text-slate-400">
        {esPresupuesto ? 'Precio' : 'Precio final'}:{' '}
        {precioFinal > 0 ? formatearMoneda(precioFinal) : 'Sin definir'}
        {textoDescuento ? ` (${textoDescuento})` : ''}
        {anchoCm && largoCm ? ` · Medidas: ${anchoCm} × ${largoCm} cm` : ''}
        {empresaClienteId
          ? ` · Por parte de: ${empresas.find((e) => e.id === empresaClienteId)?.nombre ?? ''}`
          : ''}
      </p>
    </div>
  )
}