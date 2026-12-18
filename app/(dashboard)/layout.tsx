import { Suspense } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { obtenerPerfilActual } from '@/lib/auth/roles'
import Sidebar from './sidebar'
import AlertaTercerizaciones from './alerta-tercerizaciones'
import GuardiaInactividad from './guardia-inactividad'
import MensajesPendientes from './mensajes-pendientes'
import PantallaFichaje from './pantalla-fichaje'
import AvisosAutorizacion from './avisos-autorizacion'
import CorteAutomatico from './corte-automatico'
import { listarMensajesPendientes } from '@/lib/services/mensajes'
import { contarSolicitudesPendientes } from '@/lib/services/solicitudes-retiro'
import { obtenerEstadoFichaje } from '@/lib/services/fichaje'
import { cajaInhabilitada } from '@/lib/services/control-caja'
import { obtenerAlertas } from '@/lib/services/alertas'

// Avisos de arriba (tercerizaciones, caja inhabilitada, autorizaciones).
// Cargan por su cuenta: la página ya no espera a estas consultas para mostrarse.
async function AvisosGlobales({ esAdmin }: { esAdmin: boolean }) {
  const supabase = await createClient()
  const [tercerizaciones, cajaBloqueada, retirosPendientes] = await Promise.all([
    supabase
      .from('tercerizaciones')
      .select('id', { count: 'exact', head: true })
      .neq('estado', 'VUELTO'),
    esAdmin ? Promise.resolve(false) : cajaInhabilitada(),
    contarSolicitudesPendientes(),
  ])
  const tercerizacionesEnCurso = tercerizaciones.count ?? 0

  return (
    <>
      {tercerizacionesEnCurso > 0 && (
        <AlertaTercerizaciones cantidad={tercerizacionesEnCurso} donde="global" />
      )}
      {cajaBloqueada && (
        <div className="mx-4 mt-4 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white sm:mx-6">
          CAJA INHABILITADA: el control de caja no coincidió. No se puede cargar dinero hasta que un administrador lo autorice.
        </div>
      )}
      {retirosPendientes > 0 && (
        <Link
          href="/autorizaciones"
          className="mx-4 mt-4 block rounded-xl border border-red-300 bg-red-100 px-4 py-2.5 text-sm text-red-900 hover:bg-red-200 sm:mx-6"
        >
          <span className="font-bold">AUTORIZACIONES PENDIENTES:</span>{' '}
          {retirosPendientes} {retirosPendientes === 1 ? 'pedido espera' : 'pedidos esperan'} tu aprobación.
        </Link>
      )}
    </>
  )
}

async function MensajesPendientesCarga() {
  const mensajes = await listarMensajesPendientes()
  return <MensajesPendientes mensajes={mensajes} />
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Una sola consulta de perfil por request (nombre + rol), compartida con roles.ts.
  const perfil = await obtenerPerfilActual()
  const esAdmin = perfil?.rol === 'administrador'

  // Los empleados necesitan fichar la entrada para usar el sistema (los
  // administradores no). Es lo único que bloquea la pantalla.
  let horaDeCorte: string | null = null
  if (perfil && !esAdmin) {
    const estadoFichaje = await obtenerEstadoFichaje()
    if (estadoFichaje && !('error' in estadoFichaje) && !estadoFichaje.abierto) {
      return (
        <>
          <GuardiaInactividad />
          <AvisosAutorizacion sondear />
          <PantallaFichaje estado={estadoFichaje} />
        </>
      )
    }
    if (estadoFichaje && !('error' in estadoFichaje)) {
      horaDeCorte = estadoFichaje.abierto?.corte ?? null
    }
  }

  // El contador de notificaciones del menú llega como promesa: el menú y la
  // página se muestran al instante y el puntito aparece cuando está listo.
  const alertas = obtenerAlertas().then((r) => r?.data?.length ?? 0).catch(() => 0)

  return (
    <div className="flex min-h-screen bg-[#f4f6fb]">
      <GuardiaInactividad />
      <AvisosAutorizacion sondear={!esAdmin} />
      {horaDeCorte && <CorteAutomatico hasta={horaDeCorte} />}
      <Suspense fallback={null}>
        <MensajesPendientesCarga />
      </Suspense>
      <div className="md:sticky md:top-0 md:h-screen md:shrink-0">
        <Sidebar nombre={perfil?.nombre ?? 'Usuario'} rol={perfil?.rol ?? ''} alertas={alertas} />
      </div>
      <main className="min-w-0 flex-1 pt-14 md:pt-0">
        <Suspense fallback={null}>
          <AvisosGlobales esAdmin={esAdmin} />
        </Suspense>
        {children}
      </main>
    </div>
  )
}
