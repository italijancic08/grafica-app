import PanelFichaje from './panel-fichaje'
import { listarFichajesSemana } from '@/lib/services/fichaje'
import {
  formatearFechaHoraArgentina,
} from '@/lib/utils/semana-fichaje'

export default async function FichajePage() {
  const resultado =
    await listarFichajesSemana()

  const fichajes = resultado.data ?? []

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
        Fichaje de entrada y salida de personal
      </h1>

      <p className="mt-1 text-sm text-slate-500">
        Registrá tu entrada y salida de cada jornada.
      </p>

      <PanelFichaje />

      <div className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Fichajes de la semana
        </h2>

        <div className="overflow-hidden rounded-2xl border border-white bg-white tarjeta-panel">
          <table className="min-w-full divide-y divide-slate-100 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Empleado
                </th>

                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Entrada
                </th>

                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Salida
                </th>

                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Horas
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {fichajes.map((fichaje: any) => (
                <tr key={fichaje.id}>
                  <td className="px-4 py-3">
                    {fichaje.usuarios?.nombre ?? '-'}
                  </td>

                  <td className="px-4 py-3">
                    {formatearFechaHoraArgentina(
                      fichaje.entrada
                    )}
                  </td>

                  <td className="px-4 py-3">
                    {fichaje.salida
                      ? formatearFechaHoraArgentina(
                          fichaje.salida
                        )
                      : (
                        <span className="font-medium text-orange-600">
                          En curso
                        </span>
                      )}
                  </td>

                  <td className="px-4 py-3">
                    {fichaje.horas_trabajadas != null
                      ? `${fichaje.horas_trabajadas} h`
                      : '-'}
                  </td>
                </tr>
              ))}

              {fichajes.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Todavía no hay fichajes
                    registrados esta semana.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
        <strong>Ciclo laboral:</strong>{' '}
        lunes a sábado a las 12:00.
        <br />
        El sábado por la mañana puede utilizarse
        para finalizar jornadas iniciadas el viernes.
      </div>
    </div>
  )
}