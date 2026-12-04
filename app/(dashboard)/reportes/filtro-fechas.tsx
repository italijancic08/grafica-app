'use client'

import { useRouter, useSearchParams } from 'next/navigation'

export default function FiltroFechas({ desde, hasta }: { desde: string; hasta: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  function actualizar(clave: 'desde' | 'hasta', valor: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set(clave, valor)
    router.push(`/reportes?${params.toString()}`)
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Desde</label>
        <input
          type="date"
          defaultValue={desde}
          onChange={(e) => actualizar('desde', e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Hasta</label>
        <input
          type="date"
          defaultValue={hasta}
          onChange={(e) => actualizar('hasta', e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>
    </div>
  )
}