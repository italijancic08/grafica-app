'use client'

import { useState, useTransition } from 'react'
import { MessageSquare } from 'lucide-react'
import { marcarMensajesLeidos } from '@/lib/services/mensajes'

type Mensaje = { id: string; texto: string; autor_nombre: string; creado_en: string }

// Ventana que aparece al entrar con los mensajes que dejó el turno anterior.
export default function MensajesPendientes({ mensajes }: { mensajes: Mensaje[] }) {
  const [visible, setVisible] = useState(mensajes.length > 0)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  if (!visible) return null

  function confirmar() {
    setError(null)
    startTransition(async () => {
      const r = await marcarMensajesLeidos(mensajes.map((m) => m.id))
      if (r.error) setError(r.error)
      else setVisible(false)
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-2 text-slate-900">
          <MessageSquare size={20} />
          <h2 className="text-lg font-semibold">Mensajes del turno anterior</h2>
        </div>
        <ul className="max-h-72 space-y-3 overflow-y-auto">
          {mensajes.map((m) => (
            <li key={m.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="whitespace-pre-wrap text-slate-900">{m.texto}</p>
              <p className="mt-1 text-xs text-slate-500">— {m.autor_nombre}</p>
            </li>
          ))}
        </ul>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button
          type="button"
          onClick={confirmar}
          disabled={pendiente}
          className="mt-4 w-full rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-60 transition-colors"
        >
          {pendiente ? 'Confirmando…' : 'Entendido'}
        </button>
      </div>
    </div>
  )
}
