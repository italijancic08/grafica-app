'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  agregarTarea,
  alternarTarea,
  eliminarTarea,
  moverTarea,
  renombrarTarea,
} from '@/lib/services/tareas-trabajo'
import type { TareaTrabajo } from '@/lib/types/tarea-trabajo'
import type { RubroTrabajo } from '@/lib/types/trabajo'
import { MAX_LARGO_TAREA, MAX_TAREAS_POR_TRABAJO, tareasRapidasParaRubro } from '@/lib/utils/tareas-rapidas'
import { formatearFecha } from '@/lib/utils/formato'
import BarraProgresoTareas from './barra-progreso-tareas'
import FinalizarDesdeTareas from './finalizar-desde-tareas'

// Lista de tareas de un trabajo, estilo "misiones": se tildan y se tachan.
// - compacto: solo tildar (se usa en las tarjetas de la pantalla Producción).
// - completo: además agregar, renombrar, ordenar y borrar (ficha del trabajo).
export default function ChecklistTareas({
  trabajoId,
  tareas,
  rubro = null,
  puedeTildar,
  puedeEditar,
  compacto = false,
  puedeFinalizar = false,
}: {
  trabajoId: string
  tareas: TareaTrabajo[]
  rubro?: RubroTrabajo | null
  puedeTildar: boolean
  puedeEditar: boolean
  compacto?: boolean
  puedeFinalizar?: boolean
}) {
  const [items, setItems] = useState(tareas)
  const [nueva, setNueva] = useState('')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [tituloEditado, setTituloEditado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Tareas que ya se muestran pero todavía se están guardando
  const [pendientes, setPendientes] = useState<string[]>([])

  // Si el servidor trae datos nuevos (refresh), se reemplazan los locales
  const [tareasPrevias, setTareasPrevias] = useState(tareas)
  if (tareas !== tareasPrevias) {
    setTareasPrevias(tareas)
    setItems(tareas)
    // Las que ya llegaron del servidor dejan de estar pendientes
    setPendientes((prev) => prev.filter((p) => !tareas.some((t) => t.titulo.toLowerCase() === p.toLowerCase())))
  }

  const hechas = items.filter((t) => t.completada).length
  const total = items.length + pendientes.length
  const todoListo = total > 0 && hechas === total
  const titulos = [...items.map((t) => t.titulo), ...pendientes].map((t) => t.toLowerCase())

  const rapidas = tareasRapidasParaRubro(rubro).filter(
    (r) => !titulos.includes(r.toLowerCase())
  )

  async function ejecutar(accion: () => Promise<{ error?: string }>, alError?: () => void) {
    setError(null)
    setOcupado(true)
    try {
      const resultado = await accion()
      if (resultado.error) {
        setError(resultado.error)
        alError?.()
        return false
      }
      // Las acciones ya revalidan la pantalla: un router.refresh() extra
      // la renderizaba por segunda vez.
      return true
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
      alError?.()
      return false
    } finally {
      setOcupado(false)
    }
  }

  function tildar(tarea: TareaTrabajo) {
    if (!puedeTildar) return
    const completada = !tarea.completada
    const poner = (valor: boolean) =>
      setItems((prev) => prev.map((t) => (t.id === tarea.id ? { ...t, completada: valor } : t)))

    // Se marca al instante y no se bloquea nada: se pueden tildar varias
    // tareas seguidas. Si el servidor falla, solo esa tarea vuelve atrás.
    setError(null)
    poner(completada)
    alternarTarea(tarea.id, trabajoId, completada)
      .then((r) => {
        if (r.error) {
          setError(r.error)
          poner(!completada)
        }
      })
      .catch((err) => {
        console.error(err)
        setError('Ocurrió un error inesperado.')
        poner(!completada)
      })
  }

  async function agregar(titulo: string) {
    const texto = titulo.trim().replace(/\s+/g, ' ')
    if (!texto || total >= MAX_TAREAS_POR_TRABAJO) return
    if (titulos.includes(texto.toLowerCase())) {
      setError('Esa tarea ya está en la lista.')
      return
    }

    // Se muestra al instante y se guarda por detrás, sin bloquear los botones
    setError(null)
    setNueva('')
    setPendientes((prev) => [...prev, texto])

    try {
      const resultado = await agregarTarea(trabajoId, texto)
      if (!resultado.error) return
      setError(`No se pudo agregar "${texto}": ${resultado.error}`)
    } catch (err) {
      console.error(err)
      setError(`No se pudo agregar "${texto}".`)
    }
    setPendientes((prev) => prev.filter((p) => p !== texto))
  }

  async function guardarEdicion(tareaId: string) {
    const ok = await ejecutar(() => renombrarTarea(tareaId, trabajoId, tituloEditado))
    if (ok) setEditandoId(null)
  }

  if (items.length === 0 && compacto) {
    return <p className="text-sm text-slate-400">Sin tareas cargadas.</p>
  }

  return (
    <div>
      {total > 0 && (
        <div className="mb-3">
          <BarraProgresoTareas hechas={hechas} total={total} />
        </div>
      )}

      {total === 0 && (
        <p className="mb-3 text-sm text-slate-500">
          Todavía no hay tareas. Agregá lo que hay que hacer para este trabajo.
        </p>
      )}

      <ul className="space-y-1">
        {items.map((t, i) => {
          const editando = editandoId === t.id

          return (
            <li
              key={t.id}
              className={`group flex items-center gap-2 rounded-xl px-2 py-1.5 ${
                t.completada ? 'bg-slate-50' : 'hover:bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => tildar(t)}
                disabled={!puedeTildar}
                role="checkbox"
                aria-checked={t.completada}
                aria-label={`${t.completada ? 'Destildar' : 'Tildar'}: ${t.titulo}`}
                className={`flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors disabled:cursor-not-allowed ${
                  t.completada
                    ? 'border-green-500 bg-green-500 text-white'
                    : 'border-slate-300 bg-white text-transparent hover:border-navy-700'
                } ${!puedeTildar ? 'opacity-50' : ''}`}
              >
                <Check size={14} strokeWidth={3} />
              </button>

              {editando ? (
                <form
                  className="flex min-w-0 flex-1 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    guardarEdicion(t.id)
                  }}
                >
                  <input
                    autoFocus
                    value={tituloEditado}
                    maxLength={MAX_LARGO_TAREA}
                    onChange={(e) => setTituloEditado(e.target.value)}
                    onKeyDown={(e) => e.key === 'Escape' && setEditandoId(null)}
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                  />
                  <button type="submit" disabled={ocupado} className="rounded-lg p-1 text-green-700 hover:bg-green-50" aria-label="Guardar">
                    <Check size={16} />
                  </button>
                  <button type="button" onClick={() => setEditandoId(null)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Cancelar">
                    <X size={16} />
                  </button>
                </form>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block break-words text-sm ${
                        t.completada ? 'text-slate-400 line-through' : 'font-medium text-slate-800'
                      }`}
                    >
                      {t.titulo}
                    </span>
                    {t.completada && !compacto && t.completada_en && (
                      <span className="block text-xs text-slate-400">
                        Hecha el {formatearFecha(t.completada_en)}
                        {t.completada_por_nombre ? ` por ${t.completada_por_nombre}` : ''}
                      </span>
                    )}
                  </div>

                  {puedeEditar && !compacto && (
                    <div className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      <button type="button" disabled={ocupado || i === 0} onClick={() => ejecutar(() => moverTarea(t.id, trabajoId, 'arriba'))} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30" aria-label="Subir">
                        <ArrowUp size={15} />
                      </button>
                      <button type="button" disabled={ocupado || i === items.length - 1} onClick={() => ejecutar(() => moverTarea(t.id, trabajoId, 'abajo'))} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30" aria-label="Bajar">
                        <ArrowDown size={15} />
                      </button>
                      <button type="button" disabled={ocupado} onClick={() => { setEditandoId(t.id); setTituloEditado(t.titulo) }} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Editar">
                        <Pencil size={15} />
                      </button>
                      <button type="button" disabled={ocupado} onClick={() => ejecutar(() => eliminarTarea(t.id, trabajoId))} className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Eliminar">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </li>
          )
        })}

        {pendientes.map((p) => (
          <li key={p} className="flex items-center gap-2 px-2 py-1.5">
            <span className="size-6 shrink-0 rounded-lg border-2 border-slate-300 bg-white" aria-hidden="true" />
            <span className="min-w-0 flex-1 break-words text-sm font-medium text-slate-800">{p}</span>
          </li>
        ))}
      </ul>

      {todoListo && (
        <p className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-sm font-medium text-green-700">
          ✓ Todas las tareas están hechas.
        </p>
      )}

      {todoListo && puedeFinalizar && <FinalizarDesdeTareas trabajoId={trabajoId} />}

      {puedeEditar && !compacto && (
        <div className="mt-4">
          {total < MAX_TAREAS_POR_TRABAJO ? (
            <>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  agregar(nueva)
                }}
              >
                <input
                  value={nueva}
                  maxLength={MAX_LARGO_TAREA}
                  onChange={(e) => setNueva(e.target.value)}
                  placeholder="Agregar tarea..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
                />
                <button
                  type="submit"
                  disabled={!nueva.trim()}
                  className="flex items-center gap-1 rounded-xl bg-navy-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-700 disabled:opacity-50"
                >
                  <Plus size={16} /> Agregar
                </button>
              </form>

              {rapidas.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-400">Rápidas:</span>
                  {rapidas.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => agregar(r)}
                      className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-navy-700 hover:text-navy-900 disabled:opacity-50"
                    >
                      + {r}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">Llegaste al máximo de {MAX_TAREAS_POR_TRABAJO} tareas.</p>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
