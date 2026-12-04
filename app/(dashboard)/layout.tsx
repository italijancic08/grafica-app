import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import Sidebar from './sidebar'
import AlertaTercerizaciones from './alerta-tercerizaciones'
import GuardiaInactividad from './guardia-inactividad'
import MensajesPendientes from './mensajes-pendientes'
import { listarMensajesPendientes } from '@/lib/services/mensajes'
import { contarSolicitudesPendientes } from '@/lib/services/solicitudes-retiro'
import Link from 'next/link'
import PantallaFichaje from './pantalla-fichaje'
import { obtenerEstadoFichaje } from '@/lib/services/fichaje'
import { cajaInhabilitada } from '@/lib/services/control-caja'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Se lee con el cliente admin (solo el perfil del usuario ya autenticado) para
  // que el nombre y el rol se vean aunque las políticas RLS de "usuarios"
  // no permitan a un empleado leer su propia fila.
  let perfil: { nombre: string; rol: string } | null = null
  if (user) {
    const { data } = await createAdminClient()
      .from('usuarios')
      .select('nombre, rol')
      .eq('id', user.id)
      .single()
    perfil = data
  }

  // Los empleados necesitan fichar la entrada para usar el sistema.
  // Los administradores no tienen esta restricción.
  if (user && perfil && perfil.rol !== 'administrador') {
    const estadoFichaje = await obtenerEstadoFichaje()
    if (!('error' in estadoFichaje) && !estadoFichaje.abierto) {
      return (
        <>
          <GuardiaInactividad />
          <PantallaFichaje estado={estadoFichaje} />
        </>
      )
    }
  }

  // Trabajos tercerizados que todavía no volvieron (para el aviso de arriba)
  let tercerizacionesEnCurso = 0
  if (user) {
    const { count } = await supabase
      .from('tercerizaciones')
      .select('id', { count: 'exact', head: true })
      .neq('estado', 'VUELTO')
    tercerizacionesEnCurso = count ?? 0
  }

  const cajaBloqueada = user && perfil?.rol !== 'administrador' ? await cajaInhabilitada() : false
  const retirosPendientes = user ? await contarSolicitudesPendientes() : 0
  const mensajesPendientes = user ? await listarMensajesPendientes() : []

  return (
    <div className="flex min-h-screen bg-gray-50">
      <GuardiaInactividad />
      <MensajesPendientes mensajes={mensajesPendientes} />
      <div className="md:sticky md:top-0 md:h-screen md:shrink-0">
        <Sidebar nombre={perfil?.nombre ?? 'Usuario'} rol={perfil?.rol ?? ''} />
      </div>
      <main className="min-w-0 flex-1 pt-14 md:pt-0">
        {tercerizacionesEnCurso > 0 && (
          <AlertaTercerizaciones cantidad={tercerizacionesEnCurso} />
        )}
        {cajaBloqueada && (
          <div className="border-b border-red-300 bg-red-600 px-4 py-2.5 text-sm font-semibold text-white">
            CAJA INHABILITADA: el control de caja no coincidió. No se puede cargar dinero hasta que un administrador lo autorice.
          </div>
        )}
        {retirosPendientes > 0 && (
          <Link
            href="/autorizaciones"
            className="block border-b border-red-300 bg-red-100 px-4 py-2.5 text-sm text-red-900 hover:bg-red-200"
          >
            <span className="font-bold">AUTORIZACIONES PENDIENTES:</span>{' '}
            {retirosPendientes} {retirosPendientes === 1 ? 'pedido espera' : 'pedidos esperan'} tu aprobación.
          </Link>
        )}
        {children}
      </main>
    </div>
  )
}