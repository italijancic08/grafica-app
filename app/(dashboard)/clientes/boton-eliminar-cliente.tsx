'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { eliminarCliente, resumenHistorialCliente } from '@/lib/services/clientes'

export default function BotonEliminarCliente({ id, nombre }: { id: string; nombre: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function eliminar() {
    setError(null)
    startTransition(async () => {
      const resumen = await resumenHistorialCliente(id)
      if (resumen.error) {
        setError(resumen.error)
        return
      }

      const partes: string[] = []
      if (resumen.trabajos) {
        partes.push(`${resumen.trabajos} ${resumen.trabajos === 1 ? 'trabajo o presupuesto' : 'trabajos o presupuestos'}`)
      }
      if (resumen.pagos) partes.push(`${resumen.pagos} ${resumen.pagos === 1 ? 'pago' : 'pagos'}`)
      if (resumen.facturas) partes.push(`${resumen.facturas} ${resumen.facturas === 1 ? 'recibo' : 'recibos'}`)

      const mensaje = partes.length
        ? `¿Eliminar a ${nombre}?\n\nTiene ${partes.join(', ')} cargados. Se van a eliminar junto con el cliente.\n` +
          `Los movimientos de caja se conservan.\n\nEsta acción no se puede deshacer.`
        : `¿Eliminar a ${nombre}? Esta acción no se puede deshacer.`

      if (!window.confirm(mensaje)) return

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