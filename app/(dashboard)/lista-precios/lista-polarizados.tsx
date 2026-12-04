
'use client'

import { useMemo, useState } from 'react'
import { ChevronDown, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { formatearMoneda } from '@/lib/utils/formato'
import {
  guardarPolarizado,
  borrarPolarizado,
  type DatosPolarizado,
  type Polarizado,
} from '@/lib/services/polarizados'

const VACIO: DatosPolarizado = {
  titulo: '',
  vehiculo: '',
  categoria: '',
  efectivo: 0,
  recargoTarjeta: 0.6,
}

export default function ListaPolarizados({
  iniciales,
  administrador,
  error,
}: {
  iniciales: Polarizado[]
  administrador: boolean
  error?: string
}) {
  const router = useRouter()
  const [items, setItems] = useState(iniciales)
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState<string | null | undefined>(undefined)
  const [form, setForm] = useState<DatosPolarizado>(VACIO)
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  const secciones = useMemo(() => {
    const q = busqueda.trim().toLowerCase()

    return items
      .filter(i =>
        !q ||
        [i.titulo, i.vehiculo, i.categoria].some(v =>
          (v ?? '').toLowerCase().includes(q)
        )
      )
      .reduce<Array<{ titulo: string; items: Polarizado[] }>>(
        (grupos, item) => {
          let grupo = grupos.find(g => g.titulo === item.titulo)

          if (!grupo) {
            grupo = { titulo: item.titulo, items: [] }
            grupos.push(grupo)
          }

          grupo.items.push(item)
          return grupos
        },
        []
      )
  }, [items, busqueda])

  function abrir(item?: Polarizado) {
    setEditando(item?.id ?? null)
    setForm(item ? {
      titulo: item.titulo,
      vehiculo: item.vehiculo,
      categoria: item.categoria ?? '',
      efectivo: item.efectivo,
      recargoTarjeta: item.recargoTarjeta,
    } : { ...VACIO })
    setErrorForm('')
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setErrorForm('')

    try {
      const resultado = await guardarPolarizado(editando ?? null, form)

      if ('error' in resultado && resultado.error) {
        setErrorForm(resultado.error)
        return
      }

      window.location.reload()
    } catch {
      setErrorForm('No se pudo guardar el artículo.')
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(item: Polarizado) {
    if (!window.confirm(`¿Eliminar «${item.vehiculo}»?`)) return

    setGuardando(true)

    try {
      const resultado = await borrarPolarizado(item.id)

      if ('error' in resultado && resultado.error) {
        window.alert(resultado.error)
        return
      }

      setItems(prev => prev.filter(i => i.id !== item.id))
      router.refresh()
    } catch {
      window.alert('No se pudo eliminar el artículo.')
    } finally {
      setGuardando(false)
    }
  }

  if (error) {
    return (
      <div>
        <h1 className="mb-2 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
          Lista de precios polarizados
        </h1>
        <p className="text-sm text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mb-1 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
            Lista de precios polarizados
          </h1>
          <p className="text-sm text-slate-500">
            {items.length} artículos.
          </p>
        </div>

        {administrador && (
          <button
            onClick={() => abrir()}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 transition-colors"
          >
            <Plus size={16} /> Nuevo artículo
          </button>
        )}
      </div>

      <div className="relative mb-6">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por vehículo, categoría o rubro..."
          className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm sm:max-w-md bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>

      {!secciones.length && (
        <p className="text-sm text-slate-500">
          No se encontraron artículos.
        </p>
      )}

      <div className="space-y-3">
        {secciones.map(grupo => (
          <details
            key={grupo.titulo}
            open={busqueda.trim() ? true : undefined}
            className="group rounded-2xl border border-white tarjeta-panel bg-white"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
              <span className="text-sm font-semibold text-slate-900">
                {grupo.titulo}
              </span>
              <span className="flex items-center gap-2 text-xs text-slate-400">
                {grupo.items.length} artículos
                <ChevronDown
                  size={16}
                  className="transition-transform group-open:rotate-180"
                />
              </span>
            </summary>

            <div className="overflow-x-auto border-t border-slate-200">
              <table className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Vehículo / servicio</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Categoría / tono</th>
                    <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Efectivo</th>
                    <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Tarjeta</th>
                    {administrador && (
                      <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Acciones</th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 bg-white">
                  {grupo.items.map(item => (
                    <tr key={item.id} className="align-top">
                      <td className="px-4 py-2 font-medium text-slate-900">
                        {item.vehiculo}
                      </td>
                      <td className="px-4 py-2 text-slate-600">
                        {item.categoria || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right font-medium text-slate-900">
                        {formatearMoneda(item.efectivo)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right font-medium text-slate-900">
                        {formatearMoneda(
                          Math.round(item.efectivo * (1 + item.recargoTarjeta))
                        )}
                      </td>

                      {administrador && (
                        <td className="whitespace-nowrap px-4 py-2 text-right">
                          <button
                            title="Editar"
                            onClick={() => abrir(item)}
                            className="mr-2 rounded p-1 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            title="Eliminar"
                            disabled={guardando}
                            onClick={() => eliminar(item)}
                            className="rounded p-1 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </div>

      {administrador && editando !== undefined && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                {editando === null ? 'Nuevo artículo' : 'Editar artículo'}
              </h2>
              <button
                aria-label="Cerrar"
                disabled={guardando}
                onClick={() => setEditando(undefined)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardar} className="space-y-3">
              {([
                ['titulo', 'Rubro', true],
                ['vehiculo', 'Vehículo / servicio', true],
                ['categoria', 'Categoría / tono', false],
              ] as const).map(([campo, etiqueta, obligatorio]) => (
                <label key={campo} className="block text-sm font-medium text-slate-700">
                  {etiqueta}
                  <input
                    required={obligatorio}
                    maxLength={200}
                    value={form[campo]}
                    onChange={e => setForm(prev => ({
                      ...prev,
                      [campo]: e.target.value,
                    }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                  />
                </label>
              ))}

              <label className="block text-sm font-medium text-slate-700">
                Precio en efectivo ($)
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={form.efectivo}
                  onChange={e => setForm(prev => ({
                    ...prev,
                    efectivo: Number(e.target.value),
                  }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Recargo de tarjeta (%)
                <input
                  type="number"
                  required
                  min="0"
                  max="500"
                  step="1"
                  value={form.recargoTarjeta * 100}
                  onChange={e => setForm(prev => ({
                    ...prev,
                    recargoTarjeta: Number(e.target.value) / 100,
                  }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
              </label>

              <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                Precio con tarjeta: {formatearMoneda(
                  Math.round(form.efectivo * (1 + form.recargoTarjeta))
                )}
              </p>

              {errorForm && (
                <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-700">
                  {errorForm}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => setEditando(undefined)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 transition-colors"
                >
                  {guardando ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
