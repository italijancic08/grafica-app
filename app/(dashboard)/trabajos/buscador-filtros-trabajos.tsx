'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { ESTADOS_EN_LISTA_DE_TRABAJOS, ESTADOS_PRINCIPALES } from '@/lib/utils/estados-trabajo'
import { ETIQUETAS_ESTADO_OPERATIVO } from '@/lib/types/trabajo'

export default function BuscadorFiltrosTrabajos({
  estadoActivo,
  conteos,
  total,
}: {
  estadoActivo: string | null
  conteos: Record<string, number>
  total: number
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const qActual = searchParams.get('q') ?? ''

  const [valor, setValor] = useState(qActual)
  const [abierto, setAbierto] = useState(false)

  // Busca automáticamente 300 ms después de dejar de escribir
  useEffect(() => {
    if (valor.trim() === qActual) return
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (valor.trim()) params.set('q', valor.trim())
      else params.delete('q')
      const qs = params.toString()
      router.replace(qs ? `/trabajos?${qs}` : '/trabajos')
    }, 300)
    return () => clearTimeout(timer)
  }, [valor, qActual, searchParams, router])

  // Los links de estado conservan la búsqueda actual
  function hrefEstado(estado: string | null) {
    const params = new URLSearchParams()
    if (qActual) params.set('q', qActual)
    if (estado) params.set('estado', estado)
    const qs = params.toString()
    return qs ? `/trabajos?${qs}` : '/trabajos'
  }

  const pastilla = (activo: boolean) =>
    `rounded-xl px-3 py-1.5 text-sm font-medium ${
      activo ? 'bg-navy-900 text-white transition-colors' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
    }`

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 focus-within:border-slate-500 sm:max-w-md">
          <Search size={16} className="shrink-0 text-slate-500" />
          <input
            type="search"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="Buscar por número, cliente, teléfono, descripción..."
            aria-label="Buscar trabajos"
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {valor && (
            <button
              type="button"
              onClick={() => setValor('')}
              aria-label="Borrar búsqueda"
              className="shrink-0 text-slate-400 hover:text-slate-700"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
            abierto || estadoActivo
              ? 'border-slate-900 text-slate-900'
              : 'border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <SlidersHorizontal size={16} />
          Filtros
          {estadoActivo && <span className="h-2 w-2 rounded-full bg-navy-900 transition-colors" />}
          <ChevronDown size={16} className={`transition-transform ${abierto ? 'rotate-180' : ''}`} />
        </button>

        {(qActual || estadoActivo) && (
          <Link href="/trabajos" onClick={() => setValor('')} className="text-sm text-slate-500 hover:text-slate-900 hover:underline">
            Limpiar
          </Link>
        )}
      </div>

      {abierto && (
        <div className="mt-3 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
          <p className="mb-2 text-xs font-medium text-slate-700">Estado</p>
          <div className="flex flex-wrap gap-2">
            <Link href={hrefEstado(null)} className={pastilla(!estadoActivo)}>
              Todos ({total})
            </Link>
            {ESTADOS_EN_LISTA_DE_TRABAJOS.filter(
              (e) => ESTADOS_PRINCIPALES.includes(e) || (conteos[e] ?? 0) > 0
            ).map((e) => (
              <Link key={e} href={hrefEstado(e)} className={pastilla(estadoActivo === e)}>
                {ETIQUETAS_ESTADO_OPERATIVO[e]} ({conteos[e] ?? 0})
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}