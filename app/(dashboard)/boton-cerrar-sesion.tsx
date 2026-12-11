'use client'

import { useFormStatus } from 'react-dom'
import { LogOut, Loader2 } from 'lucide-react'

// Muestra "Cerrando sesión…" al instante en cuanto se toca el botón.
export default function BotonCerrarSesion() {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      title="Cerrar sesión"
      disabled={pending}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white disabled:opacity-70"
    >
      {pending ? (
        <Loader2 size={18} strokeWidth={1.75} className="shrink-0 animate-spin" />
      ) : (
        <LogOut size={18} strokeWidth={1.75} className="shrink-0" />
      )}
      <span>{pending ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
    </button>
  )
}
