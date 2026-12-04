'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { ETIQUETAS_ACCION, ETIQUETAS_ENTIDAD } from '@/lib/types/auditoria'
import type { Usuario } from '@/lib/types/usuario'

export default function FiltrosAuditoria({ usuarios }: { usuarios: Usuario[] }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  function actualizarFiltro(clave: string, valor: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (valor) params.set(clave, valor)
    else params.delete(clave)
    router.push(`/auditoria?${params.toString()}`)
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Usuario</label>
        <select
          defaultValue={searchParams.get('usuario') ?? ''}
          onChange={(e) => actualizarFiltro('usuario', e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        >
          <option value="">Todos</option>
          {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Acción</label>
        <select
          defaultValue={searchParams.get('accion') ?? ''}
          onChange={(e) => actualizarFiltro('accion', e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        >
          <option value="">Todas</option>
          {Object.entries(ETIQUETAS_ACCION).map(([valor, etiqueta]) => (
            <option key={valor} value={valor}>{etiqueta}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Entidad</label>
        <select
          defaultValue={searchParams.get('entidad') ?? ''}
          onChange={(e) => actualizarFiltro('entidad', e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        >
          <option value="">Todas</option>
          {Object.entries(ETIQUETAS_ENTIDAD).map(([valor, etiqueta]) => (
            <option key={valor} value={valor}>{etiqueta}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Desde</label>
        <input
          type="date"
          defaultValue={searchParams.get('desde') ?? ''}
          onChange={(e) => actualizarFiltro('desde', e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Hasta</label>
        <input
          type="date"
          defaultValue={searchParams.get('hasta') ?? ''}
          onChange={(e) => actualizarFiltro('hasta', e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>
    </div>
  )
}