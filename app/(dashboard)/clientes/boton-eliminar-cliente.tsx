'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { eliminarCliente } from '@/lib/services/clientes'

export default function BotonEliminarCliente({ id, nombre }: { id: string; nombre: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function eliminar() {
    if (!window.confirm(`¿Eliminar a ${nombre}? Esta acción no se puede deshacer.`)) return
    setError(null)
    startTransition(async () => {
      const r = await eliminarCliente(id)
      if (r.error) setError(r.error)
      else router.push('/clientes')
    })
  }

  return (
    <div>
      <button
        type="button"
        onClick={eliminar}
        disabled={pendiente}
        className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {pendiente ? 'Eliminando…' : 'Eliminar cliente'}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
