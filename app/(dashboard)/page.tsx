import Link from 'next/link'
import {
  ClipboardList,
  Users,
  UserCog,
  PackageCheck,
  Wallet,
  WalletCards,
  Banknote,
  FileSpreadsheet,
  Bell,
  Settings,
  CalendarDays,
  CalendarPlus,
  Clock3,
  Receipt,
  BarChart3,
  History,
  LayoutGrid,
  FileText,
  Coins,
  Wrench,
  Layers,
  MessageSquare,
  Send,
  Zap,
  ChevronRight,
  ShieldCheck,
  UserCircle,
} from 'lucide-react'

import { obtenerResumenDashboard } from '@/lib/services/dashboard'
import { obtenerUmbralCajaBaja } from '@/lib/services/configuracion'
import { listarTrabajos, listarTurnos } from '@/lib/services/trabajos'
import { turnoFinalizado } from '@/lib/utils/turno-archivado'
import { esAdministrador } from '@/lib/auth/roles'

import {
  formatearMoneda,
  formatearFecha,
  fechaHoyArgentina,
} from '@/lib/utils/formato'

import BuscadorClientesDashboard from './buscador-clientes-dashboard'
import AlertaTercerizaciones from './alerta-tercerizaciones'

type Modulo = {
  nombre: string
  href: string
  icono: typeof ClipboardList
}

// Accesos para administrador y empleado. Incluye todo lo que aparece en el
// menú lateral (Mensajes, Mi cuenta, Notificaciones...) además de "Para retirar".
const MODULOS: Modulo[] = [
  { nombre: 'Trabajos', href: '/trabajos', icono: Wrench },
  { nombre: 'Clientes', href: '/clientes', icono: Users },
  { nombre: 'Presupuestos', href: '/presupuestos', icono: FileSpreadsheet },
  { nombre: 'Turnos', href: '/turnos', icono: CalendarDays },
  { nombre: 'Para retirar', href: '/para-retirar', icono: PackageCheck },
  { nombre: 'Pendientes de pago', href: '/deudas', icono: Wallet },
  { nombre: 'Caja', href: '/caja', icono: Banknote },
  { nombre: 'Fichaje', href: '/fichaje', icono: Clock3 },
  { nombre: 'Tercerizaciones', href: '/tercerizados', icono: Layers },
  { nombre: 'Recibos', href: '/facturas', icono: Receipt },
  { nombre: 'Mensajes', href: '/mensajes', icono: MessageSquare },
  { nombre: 'Notificaciones', href: '/alertas', icono: Bell },
  { nombre: 'Mi cuenta', href: '/mi-cuenta', icono: UserCircle },
]

// Accesos solo para administrador
const MODULOS_ADMINISTRADOR: Modulo[] = [
  { nombre: 'Autorizaciones', href: '/autorizaciones', icono: ShieldCheck },
  { nombre: 'Usuarios', href: '/usuarios', icono: UserCog },
  { nombre: 'Liquidaciones', href: '/liquidaciones', icono: WalletCards },
  { nombre: 'Reportes', href: '/reportes', icono: BarChart3 },
  { nombre: 'Auditoría', href: '/auditoria', icono: History },
  { nombre: 'Configuración', href: '/configuracion', icono: Settings },
]

const GRILLA_ACCESOS =
  'grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 2xl:grid-cols-5'

const TARJETA =
  'tarjeta-panel relative min-w-0 overflow-hidden rounded-2xl border border-white bg-white p-5'

function AccesoDirecto({ nombre, href, icono: Icono }: Modulo) {
  return (
    <Link
      href={href}
      className="tarjeta-panel flex min-w-0 items-center gap-3 rounded-xl bg-gradient-to-b from-navy-800 to-navy-900 px-4 py-4 text-sm font-medium text-white transition-all hover:-translate-y-0.5 hover:from-navy-700 hover:to-navy-800"
    >
      <Icono size={20} strokeWidth={1.75} className="shrink-0 text-slate-200" />
      <span className="min-w-0 flex-1 truncate">{nombre}</span>
      <ChevronRight size={16} className="shrink-0 text-slate-400" />
    </Link>
  )
}

function TituloSeccion({
  icono: Icono,
  children,
  color = 'text-violet-600',
}: {
  icono: typeof Zap
  children: React.ReactNode
  color?: string
}) {
  return (
    <div className="mb-3 mt-8 flex items-center gap-3">
      <Icono size={22} strokeWidth={1.75} className={color} />
      <h2 className="text-lg font-bold text-slate-900">{children}</h2>
      <div className="h-px flex-1 bg-slate-200" />
    </div>
  )
}

function IconoTarjeta({
  icono: Icono,
  fondo,
  color,
}: {
  icono: typeof Zap
  fondo: string
  color: string
}) {
  return (
    <div
      className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${fondo}`}
    >
      <Icono size={24} strokeWidth={1.75} className={color} />
    </div>
  )
}

function diasEntreFechas(fechaInicial: string, fechaFinal: string) {
  const [anioInicial, mesInicial, diaInicial] = fechaInicial
    .split('-')
    .map(Number)

  const [anioFinal, mesFinal, diaFinal] = fechaFinal
    .split('-')
    .map(Number)

  const inicial = Date.UTC(anioInicial, mesInicial - 1, diaInicial)
  const final = Date.UTC(anioFinal, mesFinal - 1, diaFinal)

  return Math.round((final - inicial) / 86400000)
}

function fechaHoraArgentina() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())

  const parte = (tipo: string) =>
    partes.find((item) => item.type === tipo)?.value ?? ''

  return `${parte('year')}-${parte('month')}-${parte('day')}T${parte('hour')}:${parte('minute')}`
}

export default async function DashboardPage() {
  const [
    resumen,
    umbral,
    resultadoPresupuestos,
    resultadoTurnos,
  ] = await Promise.all([
    obtenerResumenDashboard(),
    obtenerUmbralCajaBaja(),
    listarTrabajos(['PRESUPUESTO']),
    listarTurnos(),
  ])

  const administrador = await esAdministrador()

  const presupuestosSinPrecio = resultadoPresupuestos.error
    ? []
    : (resultadoPresupuestos.data ?? []).filter(
        (trabajo) => Number(trabajo.precio_final ?? 0) <= 0
      )

  const hoy = fechaHoyArgentina()
  const ahora = fechaHoraArgentina()

  const turnosFuturos = resultadoTurnos.error
    ? []
    : (resultadoTurnos.data ?? [])
        .filter((turno) => {
          if (!turno.fecha || !turno.hora) return false

          if (turnoFinalizado(turno.estado, turno.trabajos.estado_operativo)) {
            return false
          }

          return `${turno.fecha}T${turno.hora.slice(0, 5)}` >= ahora
        })
        .sort((a, b) => {
          const fechaA = `${a.fecha}T${a.hora}`
          const fechaB = `${b.fecha}T${b.hora}`

          return fechaA.localeCompare(fechaB)
        })

  const proximoTurno = turnosFuturos[0] ?? null

  const diasRestantes = proximoTurno?.fecha
    ? diasEntreFechas(hoy, proximoTurno.fecha)
    : null

  const cajaBaja = resumen.cajaMes.cajaFisica < umbral

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Encabezado */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <LayoutGrid
            size={34}
            strokeWidth={1.5}
            className="hidden shrink-0 text-slate-800 sm:block"
          />

          <div className="border-l-4 border-red-600 pl-3 leading-tight">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Panel de control
            </h1>
            <p className="text-sm text-slate-500">Resumen general del sistema</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="tarjeta-panel flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700">
            <CalendarDays size={18} strokeWidth={1.75} />
            <span>
              Fecha: <strong className="font-semibold">{formatearFecha(hoy)}</strong>
            </span>
          </div>

          <Link
            href="/documentos"
            className="tarjeta-panel flex items-center gap-2 rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
          >
            <FileText size={18} strokeWidth={1.75} />
            Documentos
          </Link>

          <Link
            href="/alertas"
            aria-label={`Notificaciones: ${resumen.alertasActivas}`}
            className="relative rounded-full p-2 text-slate-800 transition-colors hover:bg-slate-200/60"
          >
            <Bell size={26} strokeWidth={1.5} />
            {resumen.alertasActivas > 0 && (
              <span className="absolute right-0 top-0 flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-5 text-white">
                {resumen.alertasActivas > 99 ? '99+' : resumen.alertasActivas}
              </span>
            )}
          </Link>
        </div>
      </div>

      {resumen.tercerizacionesEnCurso > 0 && (
        <div className="mb-5">
          <AlertaTercerizaciones
            cantidad={resumen.tercerizacionesEnCurso}
            donde="panel"
          />
        </div>
      )}

      {/* Tarjetas principales */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Balance del mes (administrador) / Dinero en caja (empleado) */}
        <Link
          href="/caja"
          className={`${TARJETA} bg-gradient-to-br from-emerald-50 via-white to-white !border-emerald-200 transition-shadow hover:shadow-lg`}
        >
          <div className="flex items-center gap-3">
            <IconoTarjeta icono={Coins} fondo="bg-emerald-100" color="text-emerald-600" />
            <p className="font-semibold text-slate-900">
              {administrador ? 'Balance del mes' : 'Dinero en caja'}
            </p>
          </div>

          <p
            className={`mt-3 text-4xl font-bold tracking-tight ${
              (administrador ? resumen.cajaMes.balance >= 0 : !cajaBaja)
                ? 'text-emerald-600'
                : 'text-red-600'
            }`}
          >
            {formatearMoneda(
              administrador
                ? resumen.cajaMes.balance
                : resumen.cajaMes.cajaFisica
            )}
          </p>

          {administrador && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-100/70 px-3 py-1.5 text-sm">
              <span className="text-slate-600">Caja física:</span>
              <strong
                className={cajaBaja ? 'text-red-600' : 'text-emerald-600'}
              >
                {formatearMoneda(resumen.cajaMes.cajaFisica)}
              </strong>
            </div>
          )}

          {cajaBaja && (
            <p className="mt-2 text-xs font-medium text-red-600">
              Poco dinero en la caja
            </p>
          )}
        </Link>

        {/* Pendientes de pago */}
        <Link
          href="/deudas"
          className={`${TARJETA} bg-gradient-to-br from-rose-50 via-white to-white transition-shadow hover:shadow-lg`}
        >
          <div className="flex items-center gap-3">
            <IconoTarjeta icono={Wallet} fondo="bg-rose-100" color="text-rose-600" />
            <p className="font-semibold text-slate-900">Pendientes de pago</p>
          </div>

          <p className="mt-3 text-5xl font-bold text-slate-900">
            {resumen.deudas.cantidad}
          </p>

          <div className="mt-2 inline-flex rounded-lg bg-rose-100/80 px-3 py-1 text-sm font-semibold text-red-600">
            {formatearMoneda(resumen.deudas.totalAdeudado)}
          </div>
        </Link>

        {/* Presupuestos pendientes */}
        <Link
          href="/presupuestos"
          className={`${TARJETA} bg-gradient-to-br from-rose-50/60 via-white to-white transition-shadow hover:shadow-lg`}
        >
          <div className="flex items-center gap-3">
            <IconoTarjeta icono={FileText} fondo="bg-rose-100" color="text-rose-600" />
            <p className="font-semibold text-slate-900">Presupuestos pendientes</p>
          </div>

          <p
            className={`mt-3 text-5xl font-bold ${
              presupuestosSinPrecio.length > 0
                ? 'text-red-600'
                : 'text-slate-900'
            }`}
          >
            {presupuestosSinPrecio.length}
          </p>
        </Link>

        {/* Trabajos en producción */}
        <Link
          href="/trabajos"
          className={`${TARJETA} bg-gradient-to-br from-sky-50 via-white to-white transition-shadow hover:shadow-lg`}
        >
          <div className="flex items-center gap-3">
            <IconoTarjeta icono={Wrench} fondo="bg-sky-100" color="text-sky-600" />
            <p className="font-semibold text-slate-900">Trabajos en producción</p>
          </div>

          <p className="mt-3 text-5xl font-bold text-slate-900">
            {resumen.trabajosEnProduccion}
          </p>
        </Link>

        {/* Tercerizaciones */}
        <Link
          href="/tercerizados"
          className={`${TARJETA} bg-gradient-to-br from-violet-50 via-white to-white transition-shadow hover:shadow-lg`}
        >
          <div className="flex items-center gap-3">
            <IconoTarjeta icono={Layers} fondo="bg-violet-100" color="text-violet-600" />
            <p className="font-semibold text-slate-900">Tercerizaciones</p>
          </div>

          <p className="mt-3 text-5xl font-bold text-slate-900">
            {resumen.tercerizacionesEnCurso}
          </p>
        </Link>

        {/* Buscador de clientes */}
        <div className={`${TARJETA} flex flex-col justify-center`}>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-sky-100">
              <Users size={20} strokeWidth={1.75} className="text-sky-600" />
            </div>

            <h2 className="text-lg font-bold text-slate-900">Clientes</h2>
          </div>

          <BuscadorClientesDashboard />
        </div>
      </div>

      {/* Próximo turno y mensajes */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={`${TARJETA} flex flex-wrap items-center justify-between gap-4`}>
          <div className="flex min-w-0 items-center gap-4">
            <IconoTarjeta icono={CalendarDays} fondo="bg-slate-100" color="text-slate-700" />

            <div className="min-w-0">
              <p className="font-semibold text-slate-900">Próximo turno</p>

              {proximoTurno ? (
                <>
                  <p className="text-sm text-slate-600">
                    {formatearFecha(proximoTurno.fecha)}
                    {' · '}
                    {proximoTurno.hora?.slice(0, 5)}
                    {' · '}
                    {proximoTurno.trabajos.clientes?.nombre_razon_social ??
                      'Cliente sin nombre'}
                  </p>

                  {diasRestantes === 0 ? (
                    <p className="text-xs font-semibold text-red-600">
                      ¡El turno es hoy!
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-emerald-600">
                      {diasRestantes === 1
                        ? 'Falta 1 día'
                        : `Faltan ${diasRestantes} días`}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500">No hay turnos próximos</p>
              )}
            </div>
          </div>

          <Link
            href="/turnos"
            className="tarjeta-panel inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
          >
            <CalendarPlus size={18} strokeWidth={1.75} />
            Cargar turnos
          </Link>
        </div>

        <div className={`${TARJETA} flex flex-wrap items-center justify-between gap-4`}>
          <div className="flex min-w-0 items-center gap-4">
            <IconoTarjeta icono={MessageSquare} fondo="bg-slate-100" color="text-slate-700" />

            <div className="min-w-0">
              <p className="font-semibold text-slate-900">Mensajes</p>
              <p className="text-sm text-slate-500">
                Comunicate rápido con tus compañeros
              </p>
            </div>
          </div>

          <Link
            href="/mensajes"
            className="tarjeta-panel inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
          >
            <Send size={18} strokeWidth={1.75} />
            Enviar mensaje
          </Link>
        </div>
      </div>

      {/* Accesos rápidos */}
      <TituloSeccion icono={Zap}>Accesos rápidos</TituloSeccion>

      <div className={GRILLA_ACCESOS}>
        {MODULOS.map((modulo) => (
          <AccesoDirecto key={modulo.href} {...modulo} />
        ))}
      </div>

      {administrador && (
        <>
          <TituloSeccion icono={ShieldCheck} color="text-slate-600">
            Administración
          </TituloSeccion>

          <div className={GRILLA_ACCESOS}>
            {MODULOS_ADMINISTRADOR.map((modulo) => (
              <AccesoDirecto key={modulo.href} {...modulo} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
