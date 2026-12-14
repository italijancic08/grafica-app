'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { liquidarPeriodo } from '@/lib/services/liquidaciones'
import { fechaHoyArgentina } from '@/lib/utils/formato'

const CAMPO =
  'rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10'

export default function LiquidarPeriodo() {
  const router = useRouter()
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState(fechaHoyArgentina())
  const [cargando, setCargando] = useState(false)
  const [aviso, setAviso] = useState<{ error: boolean; texto: string } | null>(null)

  async function liquidar() {
    setAviso(null)
    setCargando(true)
    try {
      const r = await liquidarPeriodo(desde, hasta)
      if (r.error) {
        setAviso({ error: true, texto: r.error })
        return
      }
      setAviso({
        error: false,
        texto: r.abiertos
          ? `Período guardado. Hay ${r.abiertos} fichaje(s) en curso que todavía no suman: volvé a generarlo cuando se cierren.`
          : 'Período guardado.',
      })
      router.push(`/liquidaciones?periodo=${r.id}`)
      router.refresh()
    } catch (err) {
      console.error(err)
      setAviso({ error: true, texto: 'Ocurrió un error inesperado.' })
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="rounded-2xl border border-white bg-white p-4 tarjeta-panel">
      <h2 className="mb-3 text-sm font-semibold text-slate-900">Liquidar un período</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-slate-700">
          <span className="mb-1 block">Desde</span>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={CAMPO} />
        </label>
        <label className="text-xs font-medium text-slate-700">
          <span className="mb-1 block">Hasta</span>
          <input type="date" value={hasta} max={fechaHoyArgentina()} onChange={(e) => setHasta(e.target.value)} className={CAMPO} />
        </label>
        <button
          type="button"
          onClick={liquidar}
          disabled={cargando || !desde || !hasta}
          className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-navy-700 disabled:opacity-50"
        >
          {cargando ? 'Calculando...' : 'Generar período'}
        </button>
      </div>
      {aviso && (
        <p className={`mt-3 rounded-xl p-3 text-sm ${aviso.error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-800'}`}>
          {aviso.texto}
        </p>
      )}
    </div>
  )
}
