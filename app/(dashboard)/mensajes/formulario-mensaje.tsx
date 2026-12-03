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
      if (r?.error) {
        setError(r.error)
        return
      }
      setTexto('')
      setOk('Mensaje guardado. Le va a aparecer al próximo turno cuando entre al sistema.')
    })
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <label className="mb-1 block text-sm font-medium text-gray-700">
        Mensaje para el próximo turno
      </label>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={500}
        rows={4}
        placeholder="Ej: Quedó pendiente llamar al cliente de la orden 123."
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none"
      />
      <div className="mt-1 flex items-center justify-between text-xs text-gray-500">
        <span>{texto.length}/500</span>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {ok && <p className="mt-2 text-sm text-green-700">{ok}</p>}
      <button
        type="button"
        onClick={enviar}
        disabled={pendiente || !texto.trim()}
        className="mt-3 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60"
      >
        {pendiente ? 'Enviando…' : 'Enviar mensaje'}
      </button>
    </div>
  )
}
