'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Truck, X } from 'lucide-react'

const CLAVE_CERRADA = 'alerta-tercerizaciones-cerrada'

// Aviso arriba mientras haya trabajos tercerizados que no volvieron.
// Se puede cerrar; vuelve a aparecer al abrir el sistema en una pestaña nueva.
//
// - donde="global": lo pone el layout en todas las páginas, menos en el Panel.
// - donde="panel": lo pone el Panel debajo de su encabezado.
export default function AlertaTercerizaciones({
  cantidad,
  donde = 'global',
}: {
  cantidad: number
  donde?: 'global' | 'panel'
}) {
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      if (sessionStorage.getItem(CLAVE_CERRADA) !== '1') setVisible(true)
    } catch {
      setVisible(true)
    }
  }, [])

  function cerrar() {
    setVisible(false)
    try {
      sessionStorage.setItem(CLAVE_CERRADA, '1')
    } catch {
      // si el navegador no permite guardar, el aviso solo se cierra por ahora
    }
  }

  if (!visible) return null
  if (donde === 'global' && pathname === '/') return null

  return (
    <div
      role="alert"
      className={`flex items-center gap-3 rounded-xl border border-amber-300/80 bg-amber-100/90 px-4 py-2.5 text-sm text-amber-950 ${
        donde === 'global' ? 'mx-4 mt-4 sm:mx-6' : ''
      }`}
    >
      <Truck size={20} strokeWidth={1.75} className="shrink-0 text-amber-800" />
      <p className="min-w-0 flex-1">
        <span className="font-bold">HAY TERCERIZACIONES:</span>{' '}
        {cantidad} {cantidad === 1 ? 'trabajo tercerizado en curso' : 'trabajos tercerizados en curso'}.
      </p>
      <Link
        href="/tercerizados"
        className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-4 py-1 text-sm font-semibold text-amber-950 transition-colors hover:bg-white"
      >
        Ver
      </Link>
      <button
        type="button"
        onClick={cerrar}
        aria-label="Cerrar aviso"
        className="shrink-0 rounded-lg p-1.5 text-amber-900 transition-colors hover:bg-amber-200"
      >
        <X size={16} />
      </button>
    </div>
  )
}
