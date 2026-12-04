import {
  obtenerResumenPeriodo, obtenerVentasPorRubro, obtenerRankingClientes, obtenerProductividad,
} from '@/lib/services/reportes'
import { ETIQUETAS_RUBRO_TRABAJO, type RubroTrabajo } from '@/lib/types/trabajo'
import { formatearMoneda, fechaHoyArgentina } from '@/lib/utils/formato'
import FiltroFechas from './filtro-fechas'
import { redirigirSiNoEsAdministrador } from '@/lib/auth/roles'

function primerYUltimoDiaDelMesActual() {
  const hoy = fechaHoyArgentina()
  const [anio, mes] = hoy.split('-').map(Number)
  const primerDia = `${anio}-${String(mes).padStart(2, '0')}-01`
  const ultimoDiaNum = new Date(anio, mes, 0).getDate()
  const ultimoDia = `${anio}-${String(mes).padStart(2, '0')}-${String(ultimoDiaNum).padStart(2, '0')}`
  return { primerDia, ultimoDia }
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>
}) {
  await redirigirSiNoEsAdministrador()

  const params = await searchParams
  const { primerDia, ultimoDia } = primerYUltimoDiaDelMesActual()
  const desde = params.desde ?? primerDia
  const hasta = params.hasta ?? ultimoDia
  const filtros = { desde, hasta }

  const [resResumen, resRubro, resRanking, resProductividad] = await Promise.all([
    obtenerResumenPeriodo(filtros),
    obtenerVentasPorRubro(filtros),
    obtenerRankingClientes(filtros),
    obtenerProductividad(filtros),
  ])
  const resumen = 'data' in resResumen ? resResumen.data : undefined
  const ventasPorRubro = 'data' in resRubro ? resRubro.data : undefined
  const ranking = 'data' in resRanking ? resRanking.data : undefined
  const productividad = 'data' in resProductividad ? resProductividad.data : undefined
  const errorResumen = 'error' in resResumen ? resResumen.error : undefined
  const errorRubro = 'error' in resRubro ? resRubro.error : undefined
  const errorRanking = 'error' in resRanking ? resRanking.error : undefined
  const errorProductividad = 'error' in resProductividad ? resProductividad.error : undefined

  const errorGeneral = errorResumen ?? errorRubro ?? errorRanking ?? errorProductividad
  const totalRubro = ventasPorRubro?.[0]?.total ?? 0
  const maxRubro = Math.max(totalRubro, 1)

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-1 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Reportes</h1>
      <p className="mb-6 text-sm text-slate-500">Ventas, cobros y productividad en el período seleccionado.</p>

      <FiltroFechas desde={desde} hasta={hasta} />

      {errorGeneral && <p className="mt-6 text-sm text-red-600">{errorGeneral}</p>}

      {!errorGeneral && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-xs font-medium text-slate-600">Total facturado</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{formatearMoneda(resumen?.totalFacturado ?? 0)}</p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-xs font-medium text-slate-600">Total cobrado</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{formatearMoneda(resumen?.totalCobrado ?? 0)}</p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-xs font-medium text-slate-600">Trabajos ingresados</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{resumen?.cantidadTrabajos ?? 0}</p>
            </div>
          </div>

          <div className="mt-8">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Ventas por rubro</h2>
            {ventasPorRubro?.length === 0 && <p className="text-sm text-slate-500">Sin trabajos en este período.</p>}
            {ventasPorRubro && ventasPorRubro.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-white p-4 tarjeta-panel bg-white">
                {ventasPorRubro.map((f) => (
                  <div key={f.rubro} className="text-sm">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-slate-700">
                        {ETIQUETAS_RUBRO_TRABAJO[f.rubro as RubroTrabajo] ?? f.rubro}
                        <span className="ml-1 text-xs text-slate-400">({f.cantidad})</span>
                      </span>
                      <span className="font-medium text-slate-900">{formatearMoneda(f.total)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-slate-800"
                        style={{ width: `${(f.total / maxRubro) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Ranking de clientes</h2>
              {ranking?.length === 0 && <p className="text-sm text-slate-500">Sin trabajos en este período.</p>}
              {ranking && ranking.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
                  <table className="min-w-full divide-y divide-slate-100 text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</th>
                        <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Trabajos</th>
                        <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {ranking.map((c, i) => (
                        <tr key={i}>
                          <td className="px-4 py-2">{c.nombre}</td>
                          <td className="px-4 py-2 text-right">{c.cantidad}</td>
                          <td className="px-4 py-2 text-right font-medium">{formatearMoneda(c.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Productividad</h2>
              {productividad && productividad.total === 0 && (
                <p className="text-sm text-slate-500">Sin trabajos retirados con plazo de entrega en este período.</p>
              )}
              {productividad && productividad.total > 0 && (
                <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
                  <div className="mb-3 flex items-baseline justify-between">
                    <p className="text-2xl font-semibold text-slate-900">{productividad.porcentajeATiempo}%</p>
                    <p className="text-xs text-slate-500">entregados a tiempo</p>
                  </div>
                  <div className="mb-3 h-2 overflow-hidden rounded-full bg-red-100">
                    <div className="h-2 bg-green-600" style={{ width: `${productividad.porcentajeATiempo}%` }} />
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-slate-500">A tiempo</p>
                      <p className="font-medium text-green-700">{productividad.aTiempo}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Demorados</p>
                      <p className="font-medium text-red-600">{productividad.demorados}</p>
                    </div>
                  </div>
                  {productividad.demorados > 0 && (
                    <p className="mt-3 text-xs text-slate-500">
                      Promedio de demora: {productividad.promedioDiasDemora} día{productividad.promedioDiasDemora === 1 ? '' : 's'}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}