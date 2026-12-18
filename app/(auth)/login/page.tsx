'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('motivo') === 'inactividad') {
      setError('Tu sesión se cerró por 3 horas de inactividad. Volvé a iniciar sesión.')
    }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setCargando(true)

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setCargando(false)
      setError('Email o contraseña incorrectos.')
      return
    }

    // Una sola navegación (antes push + refresh renderizaban el panel dos
    // veces). El botón y la barra de carga quedan activos hasta que carga el panel.
    router.replace('/')

    // Red de seguridad: si por algún motivo la navegación no termina, no se
    // deja la pantalla cargando para siempre.
    setTimeout(() => {
      setCargando(false)
      setError('No se pudo completar el ingreso. Probá de nuevo.')
    }, 20000)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-4">
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white p-8 shadow-xl">
        {/* Barra de carga arriba del recuadro (como en el login de Google) */}
        {cargando && (
          <div
            role="progressbar"
            aria-label="Ingresando"
            className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-red-100"
          >
            <div className="barra-carga-login h-full w-1/3 rounded-full bg-red-600" />
          </div>
        )}
        <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
          Iniciar sesión
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-xl bg-navy-900 py-2 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
          >
            {cargando ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>
      </div>
    </div>
  )
}