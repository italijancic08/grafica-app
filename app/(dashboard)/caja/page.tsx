import { listarMovimientosDelMes } from '@/lib/services/caja'
import { obtenerCierreDelMes } from '@/lib/services/caja-mensual'
import { formatearMoneda, mesActualArgentina, nombreMesAnio } from '@/lib/utils/formato'
import FormularioMovimientoCaja from './formulario-movimiento'
import SelectorMes from './selector-mes'
import FilaMovimientoCaja from './fila-movimiento-caja'
import CierreMensualControl from './cierre-mensual'
import ExportarExcel from './exportar-excel'
import { esAdministrador } from '@/lib/auth/roles'
import { listarSolicitudesRecientes } from '@/lib/services/solicitudes-retiro'
import { inicioTurnoVigente, etiquetaTurno } from '@/lib/utils/turno'

export default async function CajaPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>
}) {
  const { mes } = await searchParams
  const administrador = await esAdministrador()
  // Los empleados solo ven el mes y el turno vigentes; el administrador ve todo el mes elegido.
  const mesFiltro = administrador ? (mes ?? mesActualArgentina()) : mesActualArgentina()
  const inicioTurno = inicioTurnoVigente()
  const [anioNum, mesNum] = mesFiltro.split('-').map(Number)
  const esMesActualOFuturo = mesFiltro >= mesActualArgentina()
  const esMesFuturo = mesFiltro > mesActualArgentina()

  const [{ data: movimientos, error }, solicitudesRetiro, { data: cierre }] = await Promise.all([
    listarMovimientosDelMes(mesFiltro),
    listarSolicitudesRecientes(),
    obtenerCierreDelMes(mesNum, anioNum),
  ])
  const bloqueado = (cierre?.cerrado ?? false) || esMesFuturo

  // Historial visible: para empleados, solo lo cargado desde que empezó el turno vigente
  const movimientosVisibles = administrador
    ? movimientos
    : movimientos?.filter((m) => new Date(m.fecha).getTime() >= new Date(inicioTurno).getTime())

  const totalIngresos = movimientos?.filter((m) => m.tipo === 'ingreso').reduce((acc, m) => acc + m.monto, 0) ?? 0
  const totalEgresos = movimientos?.filter((m) => m.tipo === 'egreso').reduce((acc, m) => acc + m.monto, 0) ?? 0

  const ingresosEfectivo = movimientos
    ?.filter((m) => m.tipo === 'ingreso' && m.medio_pago === 'efectivo')
    .reduce((acc, m) => acc + m.monto, 0) ?? 0
  const egresosEfectivo = movimientos
    ?.filter((m) => m.tipo === 'egreso' && m.medio_pago === 'efectivo')
    .reduce((acc, m) => acc + m.monto, 0) ?? 0
  const cajaFisica = ingresosEfectivo - egresosEfectivo

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Caja</h1>
        <div className="flex flex-wrap items-center gap-2">
          {administrador && (
            <ExportarExcel
              key={mesFiltro}
              movimientos={movimientos ?? []}
              mesFiltro={mesFiltro}
              totalIngresos={totalIngresos}
              totalEgresos={totalEgresos}
              cajaFisica={cajaFisica}
            />
          )}
          {administrador && <SelectorMes mesActual={mesFiltro} />}
        </div>
      </div>
      <p className="mb-6 text-sm text-slate-500">Caja de {nombreMesAnio(mesFiltro)}
        {!administrador && ` · Historial: ${etiquetaTurno(inicioTurno)}`}
      </p>

      <div className={`mb-6 grid grid-cols-1 gap-4 ${administrador ? 'sm:grid-cols-3' : 'sm:max-w-xs'}`}>
        {administrador && (
          <>
            <div className="rounded-xl border border-green-200 bg-green-50 p-4">
              <p className="text-xs text-green-700">Ingresos (todas las formas)</p>
              <p className="text-lg font-semibold text-green-700">{formatearMoneda(totalIngresos)}</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-xs text-red-700">Egresos (todas las formas)</p>
              <p className="text-lg font-semibold text-red-700">{formatearMoneda(totalEgresos)}</p>
            </div>
          </>
        )}
        <div className="rounded-2xl border border-white bg-white p-4 tarjeta-panel">
          <p className="text-xs text-slate-600">Caja física (solo efectivo)</p>
          <p className={`text-lg font-semibold ${cajaFisica >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
            {formatearMoneda(cajaFisica)}
          </p>
        </div>
      </div>

      {administrador && (
        <div className="mb-6">
          <CierreMensualControl
            mes={mesNum}
            anio={anioNum}
            cierre={cierre ?? null}
            cajaFisica={cajaFisica}
            esMesActualOFuturo={esMesActualOFuturo}
          />
        </div>
      )}

      <FormularioMovimientoCaja bloqueado={bloqueado} administrador={administrador} />

      {solicitudesRetiro.length > 0 && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="mb-2 font-medium text-amber-900">Retiros de dinero esperando autorización</p>
          <ul className="space-y-1 text-amber-900">
            {solicitudesRetiro.map((s) => (
              <li key={s.id}>
                {formatearMoneda(s.monto)} · {s.concepto} · {s.solicitante_nombre} ·{' '}
                {s.estado === 'PENDIENTE'
                  ? 'pendiente'
                  : `rechazado${s.motivo_rechazo ? `: ${s.motivo_rechazo}` : ''}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Día</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Tipo</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Rubro</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Forma</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Concepto</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Trabajo</th>
              <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Monto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr><td colSpan={7} className="px-4 py-3 text-red-600">{error}</td></tr>
            )}
            {movimientosVisibles?.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-3 text-slate-500">{administrador ? 'Sin movimientos en este mes.' : 'Sin movimientos en este turno.'}</td></tr>
            )}
            {movimientosVisibles?.map((m) => (
              <FilaMovimientoCaja key={m.id} movimiento={m} bloqueado={bloqueado} administrador={administrador} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}