import {
  listarLiquidaciones,
} from '@/lib/services/liquidaciones'

import DescargarLiquidacion from './descargar-liquidacion'
import LiquidarPeriodo from './liquidar-periodo'
import { redirigirSiNoEsAdministrador } from '@/lib/auth/roles'

function dinero(valor: number) {
  return new Intl.NumberFormat(
    'es-AR',
    {
      style: 'currency',
      currency: 'ARS',
    }
  ).format(valor)
}

function fecha(fecha: string) {
  return new Intl.DateTimeFormat(
    'es-AR'
  ).format(new Date(`${fecha}T00:00:00-03:00`))
}

export default async function PagaPage() {
  await redirigirSiNoEsAdministrador()

  const resultado =
    await listarLiquidaciones()

  if (resultado.error) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
          Paga
        </h1>

        <p className="mt-4 text-sm text-red-600">
          {resultado.error}
        </p>
      </div>
    )
  }

  const liquidaciones =
    resultado.data ?? []

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
        Paga
      </h1>

      <p className="mt-1 text-sm text-slate-500">
        Liquidaciones de los trabajadores.
      </p>

      <div className="mt-5">
        <LiquidarPeriodo />
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-white bg-white tarjeta-panel">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Período
              </th>

              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Estado
              </th>

              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Horas
              </th>

              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Valor hora
              </th>

              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total
              </th>

              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Excel
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {liquidaciones.map((liquidacion: any) => (
              <tr key={liquidacion.id}>
                <td className="px-4 py-3">
                  {fecha(liquidacion.semana_inicio)}
                  {' → '}
                  {fecha(liquidacion.semana_fin)}
                </td>

                <td className="px-4 py-3">
                  {liquidacion.estado === 'liquidada' ? (
                    <span className="font-medium text-green-600">
                      Liquidada
                    </span>
                  ) : (
                    <span className="font-medium text-orange-600">
                      Pendiente
                    </span>
                  )}
                </td>

                <td className="px-4 py-3">
                  {liquidacion.total_horas} h
                </td>

                <td className="px-4 py-3">
                  {dinero(
                    Number(
                      liquidacion.valor_hora
                    )
                  )}
                </td>

                <td className="px-4 py-3 font-medium">
                  {dinero(
                    Number(
                      liquidacion.total_pagar
                    )
                  )}
                </td>

                <td className="px-4 py-3">
                  <DescargarLiquidacion
                    liquidacionId={
                      liquidacion.id
                    }
                  />
                </td>
              </tr>
            ))}

            {liquidaciones.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-slate-500"
                >
                  Todavía no hay liquidaciones
                  generadas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-5 rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
        La liquidación semanal se genera sola después
        del viernes a las 20:00. Además, podés liquidar
        cuando quieras un período a elección con el
        bloque de arriba. Si hay un fichaje abierto,
        la liquidación queda pendiente hasta registrar
        la salida.
      </div>
    </div>
  )
}