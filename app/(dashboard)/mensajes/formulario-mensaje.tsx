'use client'

import { useState, useTransition } from 'react'
import { enviarMensajeInterno } from '@/lib/services/mensajes'

export default function FormularioMensaje() {
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function enviar() {
    setError(null)
    setOk(null)
    startTransition(async () => {
      const r = await enviarMensajeInterno(texto)
      if (r.error) {
        setError(r.error)
        return
      }
      setTexto('')
      setOk('Mensaje guardado. Le va a aparecer al próximo turno cuando entre al sistema.')
    })
  }

  return (
    <div className="rounded-2xl border border-white bg-white p-4 tarjeta-panel">
      <label className="mb-1 block text-sm font-medium text-slate-700">
        Mensaje para el próximo turno
      </label>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={500}
        rows={4}
        placeholder="Ej: Quedó pendiente llamar al cliente de la orden 123."
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
      />
      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
        <span>{texto.length}/500</span>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {ok && <p className="mt-2 text-sm text-green-700">{ok}</p>}
      <button
        type="button"
        onClick={enviar}
        disabled={pendiente || !texto.trim()}
        className="mt-3 rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-60 transition-colors"
      >
        {pendiente ? 'Enviando…' : 'Enviar mensaje'}
      </button>
    </div>
  )
}
