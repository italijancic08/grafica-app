'use client'

import { Suspense, use, useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  ClipboardList,
  Hammer,
  Users,
  FileSpreadsheet,
  CalendarDays,
  Wallet,
  UserCircle,
  Banknote,
  Clock3,
  Truck,
  Receipt,
  WalletCards,
  BarChart3,
  History,
  Settings,
  Bell,
  MessageSquare,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react'

import { cerrarSesion } from '@/lib/services/auth'
import BotonCerrarSesion from './boton-cerrar-sesion'
import { instalarCargaGlobal, useCargando } from '@/lib/utils/carga-global'

const NAV_COMPARTIDA = [
  { nombre: 'Fichaje de personal', href: '/fichaje', icono: Clock3 },
  { nombre: 'Panel', href: '/', icono: LayoutDashboard },
  { nombre: 'Trabajos', href: '/trabajos', icono: ClipboardList },
  { nombre: 'Producción', href: '/produccion', icono: Hammer },
  { nombre: 'Clientes', href: '/clientes', icono: Users },
  { nombre: 'Presupuestos', href: '/presupuestos', icono: FileSpreadsheet },
  { nombre: 'Turnos', href: '/turnos', icono: CalendarDays },
  { nombre: 'Pendientes de pago', href: '/deudas', icono: Wallet },
  { nombre: 'Caja', href: '/caja', icono: Banknote },
  { nombre: 'Mensajes', href: '/mensajes', icono: MessageSquare },
  { nombre: 'Tercerizaciones', href: '/tercerizados', icono: Truck },
  { nombre: 'Recibos', href: '/facturas', icono: Receipt },
]

const NAV_ADMINISTRADOR = [
  { nombre: 'Autorizaciones', href: '/autorizaciones', icono: ShieldCheck },
  { nombre: 'Usuarios', href: '/usuarios', icono: Users },
  { nombre: 'Liquidaciones', href: '/liquidaciones', icono: WalletCards },
  { nombre: 'Reportes', href: '/reportes', icono: BarChart3 },
  { nombre: 'Auditoría', href: '/auditoria', icono: History },
  { nombre: 'Configuración', href: '/configuracion', icono: Settings },
]

const NAV_CUENTA = [
  { nombre: 'Mi cuenta', href: '/mi-cuenta', icono: UserCircle },
  { nombre: 'Notificaciones', href: '/alertas', icono: Bell },
]

// Barra de carga indeterminada (mismo estilo que la del login).
function BarraCarga({ className }: { className: string }) {
  return (
    <div
      role="progressbar"
      aria-label="Cargando"
      className={`pointer-events-none absolute inset-x-0 h-1 overflow-hidden bg-white/10 ${className}`}
    >
      <div className="barra-carga-login h-full w-1/3 rounded-full bg-red-500" />
    </div>
  )
}

type ItemNavegacion = {
  nombre: string
  href: string
  icono: typeof LayoutDashboard
}

// Puntito rojo de notificaciones: espera la promesa sin frenar el resto del menú.
function PuntoAlertas({ alertas }: { alertas: Promise<number> }) {
  const cantidad = use(alertas)
  if (cantidad <= 0) return null
  return (
    <span
      aria-label={`${cantidad} notificaciones`}
      className="size-2.5 shrink-0 rounded-full bg-red-500"
    />
  )
}

export default function Sidebar({
  nombre,
  rol,
  alertas,
}: {
  nombre: string
  rol: string
  alertas: Promise<number>
}) {
  const pathname = usePathname()
  const esAdministrador = rol === 'administrador'
  const [abierto, setAbierto] = useState(false)
  // Pantalla de la que se salió al tocar un enlace: mientras la ruta siga siendo
  // esa, la nueva pantalla todavía está cargando y se muestra la barra.
  const [saliendoDe, setSaliendoDe] = useState<string | null>(null)
  const cargandoGlobal = useCargando()
  const cargando = cargandoGlobal || (saliendoDe !== null && saliendoDe === pathname)

  // Cuenta los pedidos en curso (acciones, búsquedas, recargas...) para la barra.
  useEffect(() => {
    instalarCargaGlobal()
  }, [])

  function alNavegar(href: string) {
    setAbierto(false)
    if (href === pathname) return
    setSaliendoDe(pathname)
    // Red de seguridad: si la navegación no termina, la barra no queda para siempre.
    setTimeout(() => setSaliendoDe((actual) => (actual === pathname ? null : actual)), 15000)
  }

  function esActivo(href: string) {
    if (href === '/') return pathname === '/'

    return pathname === href || pathname.startsWith(`${href}/`)
  }

  function ItemNav({
    nombre,
    href,
    icono: Icono,
  }: ItemNavegacion) {
    const activo = esActivo(href)

    return (
      <Link
        href={href}
        title={nombre}
        onClick={() => alNavegar(href)}
        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
          activo
            ? 'bg-gradient-to-r from-slate-500/40 to-slate-600/25 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]'
            : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
        }`}
      >
        <Icono size={18} strokeWidth={1.75} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">{nombre}</span>
        {href === '/alertas' && (
          <Suspense fallback={null}>
            <PuntoAlertas alertas={alertas} />
          </Suspense>
        )}
      </Link>
    )
  }

  return (
    <>
    {/* Barra superior: solo en celular */}
    <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 bg-navy-900 px-3 md:hidden">
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label="Abrir menú"
        aria-expanded={abierto}
        className="rounded-lg p-2 text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white"
      >
        <Menu size={22} strokeWidth={1.75} />
      </button>

      <Image
        src="/logo.png"
        alt="Logo del negocio"
        width={32}
        height={32}
        className="h-8 w-auto shrink-0 object-contain"
      />

      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium text-white">{nombre}</p>
        <p className="text-xs capitalize text-slate-400">{rol}</p>
      </div>
      {cargando && <BarraCarga className="bottom-0" />}
    </header>

    {/* Fondo oscuro detrás del menú: solo en celular */}
    {abierto && (
      <div
        className="fixed inset-0 z-40 bg-black/50 md:hidden"
        onClick={() => setAbierto(false)}
        aria-hidden="true"
      />
    )}

    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-hidden rounded-r-3xl bg-gradient-to-b from-navy-950 via-navy-900 to-navy-800 px-3 py-5 transition-transform duration-200 md:static md:z-auto md:h-screen md:w-64 md:shrink-0 md:translate-x-0 ${
        abierto ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      {cargando && <BarraCarga className="top-0 z-10" />}
      <button
        type="button"
        onClick={() => setAbierto(false)}
        aria-label="Cerrar menú"
        className="absolute right-2 top-2 rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/[0.07] hover:text-white md:hidden"
      >
        <X size={20} strokeWidth={1.75} />
      </button>
      {/* Curva decorativa detrás del perfil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-10 -right-10 top-24 h-40 rounded-[100%] bg-white/[0.04]"
      />
      <div className="relative mb-5 flex shrink-0 flex-col items-center text-center">
        <Image
          src="/logo.png"
          alt="Logo del negocio"
          width={120}
          height={120}
          priority
          className="mb-3 size-[72px] rounded-full object-contain shadow-lg shadow-black/30"
        />

        <p className="text-base font-semibold text-white">{nombre}</p>

        <p className="text-sm capitalize text-slate-300">{rol}</p>
      </div>

      <div className="relative sidebar-scrollbar-left min-h-0 flex-1 overflow-y-auto">
        <div className="sidebar-scrollbar-content">
          <nav className="space-y-1">
            {NAV_COMPARTIDA.map((item) => (
              <ItemNav key={item.href} {...item} />
            ))}
          </nav>

          {esAdministrador && (
            <>
              <div className="my-4 border-t border-white/10" />

              <nav className="space-y-1">
                {NAV_ADMINISTRADOR.map((item) => (
                  <ItemNav key={item.href} {...item} />
                ))}
              </nav>
            </>
          )}
        </div>
      </div>

      <nav className="relative mt-3 shrink-0 space-y-1 border-t border-white/10 pt-3">
        {NAV_CUENTA.map((item) => (
          <ItemNav key={item.href} {...item} />
        ))}
      </nav>

      <form action={cerrarSesion} className="relative mt-1 shrink-0">
        <BotonCerrarSesion />
      </form>
    </aside>
    </>
  )
}