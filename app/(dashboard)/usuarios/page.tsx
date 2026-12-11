import { listarUsuarios } from '@/lib/services/usuarios'
import FormularioUsuario from './formulario-usuario'
import { redirigirSiNoEsAdministrador } from '@/lib/auth/roles'
import { createClient } from '@/lib/supabase/server'
import FilaUsuario from './fila-usuario'

export default async function UsuariosPage() {
  await redirigirSiNoEsAdministrador()

  const supabase = await createClient()
  const [{ data: usuarios, error }, { data: { user: usuarioActual } }] = await Promise.all([
    listarUsuarios(),
    supabase.auth.getUser(),
  ])

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Usuarios</h1>

      <FormularioUsuario />

      <div className="mt-8 overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Nombre</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Email</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Rol</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Activo</th>
              <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr><td colSpan={5} className="px-4 py-3 text-red-600">{error}</td></tr>
            )}
            {usuarios?.map((u) => (
              <FilaUsuario
                key={u.id}
                usuario={u}
                esPropio={u.id === usuarioActual?.id}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}