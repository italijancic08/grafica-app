import Link from 'next/link'
import { listarLiquidaciones } from '@/lib/services/liquidaciones'
import { redirigirSiNoEsAdministrador } from '@/lib/auth/roles'
import { formatearFecha, formatearMoneda } from '@/lib/utils/formato'
import { formatearDuracion } from '@/lib/utils/duracion'
import LiquidarPeriodo from './liquidar-periodo'

type Detalle = {
  id: string
  horas: number
  importe: number
  usuarios: { nombre: string } | null
}

export default async function LiquidacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>
}) {
  await redirigirSiNoEsAdministrador()

  const { periodo } = await searchParams
  const { data, error } = await listarLiquidaciones()
  const periodos = data ?? []
  // Se muestra el período elegido o, al entrar, el último generado.
  const actual =
    periodos.find((p) => p.id === periodo) ??
    [...periodos].sort((a, b) => b.generado_en.localeCompare(a.generado_en))[0]
  const empleados = ((actual?.liquidaciones_empleados ?? []) as Detalle[]).toSorted((a, b) =>
    (a.usuarios?.nombre ?? '').localeCompare(b.usuarios?.nombre ?? '')
  )

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
        Liquidaciones
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Horas trabajadas y total a pagar. Los períodos guardados se borran a los 10 días (se pueden volver a generar).
      </p>

      <div className="mt-5">
        <LiquidarPeriodo />
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {!error && periodos.length === 0 && (
        <p className="mt-6 text-sm text-slate-500">No hay períodos guardados. Generá uno arriba.</p>
      )}

      {actual && (
        <>
          <div className="mt-6 flex flex-wrap gap-2">
            {periodos.map((p) => (
              <Link
                key={p.id}
                href={`/liquidaciones?periodo=${p.id}`}
                className={`rounded-xl border px-3 py-1.5 text-sm font-medium ${
                  p.id === actual.id
                    ? 'border-navy-900 bg-navy-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Período {formatearFecha(p.semana_inicio)} - {formatearFecha(p.semana_fin)}
              </Link>
            ))}
          </div>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-white bg-white tarjeta-panel">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Empleado</th>
                  <th className="px-4 py-3 text-right">Horas trabajadas</th>
                  <th className="px-4 py-3 text-right">A pagar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {empleados.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 text-slate-900">{e.usuarios?.nombre ?? '-'}</td>
                    <td className="px-4 py-3 text-right">{formatearDuracion(Number(e.horas) * 60)}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatearMoneda(Number(e.importe))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-semibold text-slate-900">
                <tr>
                  <td className="px-4 py-3">Total</td>
                  <td className="px-4 py-3 text-right">{formatearDuracion(Number(actual.total_horas) * 60)}</td>
                  <td className="px-4 py-3 text-right">{formatearMoneda(Number(actual.total_pagar))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Valor hora usado: {formatearMoneda(Number(actual.valor_hora))}
          </p>
        </>
      )}
    </div>
  )
}
