'use client'

import { useRouter } from 'next/navigation'

export default function SelectorMes({ mesActual }: { mesActual: string }) {
  const router = useRouter()

  function handleChange(mes: string) {
    router.push(`/caja?mes=${mes}`)
  }

  return (
    <input
      type="month"
      defaultValue={mesActual}
      onChange={(e) => handleChange(e.target.value)}
      className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
    />
  )
}