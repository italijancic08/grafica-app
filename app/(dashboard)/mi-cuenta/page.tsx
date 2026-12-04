import { createClient } from '@/lib/supabase/server'
import FormularioCambiarContrasena from './formulario-cambiar-contrasena'

export default async function MiCuentaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: perfil } = await supabase
    .from('usuarios')
    .select('nombre, rol')
    .eq('id', user?.id)
    .single()

  return (
    <div className="p-8">
      <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Mi cuenta</h1>

      <div className="max-w-sm space-y-3 rounded-2xl border border-white p-4 text-sm tarjeta-panel bg-white">
        <div>
          <p className="text-xs font-medium text-slate-500">Nombre</p>
          <p className="text-slate-900">{perfil?.nombre ?? '—'}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">Email</p>
          <p className="text-slate-900">{user?.email ?? '—'}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">Rol</p>
          <p className="capitalize text-slate-900">{perfil?.rol ?? '—'}</p>
        </div>
      </div>

      <FormularioCambiarContrasena />
    </div>
  )
}