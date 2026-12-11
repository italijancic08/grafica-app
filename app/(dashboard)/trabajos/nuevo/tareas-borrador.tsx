'use client'

import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { RubroTrabajo } from '@/lib/types/trabajo'
import { MAX_LARGO_TAREA, MAX_TAREAS_POR_TRABAJO, tareasRapidasParaRubro } from '@/lib/utils/tareas-rapidas'

// Lista de tareas que se arma antes de guardar el presupuesto (todavía no existe en la base).
export default function TareasBorrador({
  tareas,
  onChange,
  rubro,
}: {
  tareas: string[]
  onChange: (tareas: string[]) => void
  rubro: RubroTrabajo | ''
}) {
  const [nueva, setNueva] = useState('')

  const rapidas = tareasRapidasParaRubro(rubro).filter(
    (r) => !tareas.some((t) => t.toLowerCase() === r.toLowerCase())
  )
  const lleno = tareas.length >= MAX_TAREAS_POR_TRABAJO

  function agregar(texto: string) {
    const limpio = texto.trim().replace(/\s+/g, ' ')
    if (!limpio || lleno) return
    if (tareas.some((t) => t.toLowerCase() === limpio.toLowerCase())) return
    onChange([...tareas, limpio])
  }

  function agregarDelCampo() {
    agregar(nueva)
    setNueva('')
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-medium text-slate-800">
        Producción <span className="font-normal text-slate-400">(tareas, opcional)</span>
      </p>
      <p className="mb-3 text-xs text-slate-500">
        Lo que hay que hacer para este trabajo. Después se van tildando desde la ficha o desde Producción.
      </p>

      {tareas.length > 0 && (
        <ul className="mb-3 space-y-1">
          {tareas.map((t, i) => (
            <li key={`${t}-${i}`} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm">
              <span className="size-4 shrink-0 rounded border-2 border-slate-300 bg-white" aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words">{t}</span>
              <button
                type="button"
                onClick={() => onChange(tareas.filter((_, j) => j !== i))}
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                aria-label={`Quitar ${t}`}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input
          value={nueva}
          maxLength={MAX_LARGO_TAREA}
          disabled={lleno}
          onChange={(e) => setNueva(e.target.value)}
          // Enter agrega la tarea; no debe enviar el formulario completo
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              agregarDelCampo()
            }
          }}
          placeholder="Agregar tarea..."
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
        <button
          type="button"
          onClick={agregarDelCampo}
          disabled={!nueva.trim() || lleno}
          className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <Plus size={16} /> Agregar
        </button>
      </div>

      {rapidas.length > 0 && !lleno && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400">Rápidas:</span>
          {rapidas.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => agregar(r)}
              className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-navy-700 hover:text-navy-900"
            >
              + {r}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
