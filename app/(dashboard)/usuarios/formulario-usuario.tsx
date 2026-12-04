'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { crearUsuario } from '@/lib/services/usuarios'
import type { Rol } from '@/lib/types/usuario'

export default function FormularioUsuario() {
  const router = useRouter()
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rol, setRol] = useState<Rol>('empleado')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setCargando(true)

    const resultado = await crearUsuario({ nombre, email, password, rol })

    setCargando(false)

    if (resultado.error) {
      setError(resultado.error)
      return
    }

    setNombre('')
    setEmail('')
    setPassword('')
    setRol('empleado')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Nombre</label>
        <input
          required
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Contraseña</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Rol</label>
        <select
          value={rol}
          onChange={(e) => setRol(e.target.value as Rol)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
        >
          <option value="empleado">Empleado</option>
          <option value="administrador">Administrador</option>
        </select>
      </div>

      <button
        type="submit"
        disabled={cargando}
        className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
      >
        {cargando ? 'Creando...' : 'Crear usuario'}
      </button>

      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  )
}