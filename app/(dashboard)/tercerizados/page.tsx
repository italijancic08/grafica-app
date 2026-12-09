import Link from 'next/link'
import { listarTercerizaciones } from '@/lib/services/tercerizaciones'
import { ETIQUETAS_ESTADO_TERCERIZACION, type EstadoTercerizacion } from '@/lib/types/tercerizacion'
import { formatearFecha, formatearMoneda } from '@/lib/utils/formato'
import BotonMarcarVuelta from './boton-marcar-vuelta'
import EditarTercerizacion from './editar-tercerizacion'

type Vista = 'encurso' | 'devueltas'

export default async function TercerizadosPage({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string }>
}) {
  const { ver } = await searchParams
  const vista: Vista = ver === 'devueltas' ? 'devueltas' : 'encurso'

  const { data: tercerizaciones, error } = await listarTercerizaciones()

  const todas = tercerizaciones ?? []
  const enCurso = todas.filter((tc) => tc.estado !== 'VUELTO')
  // Las devueltas más recientes arriba (por fecha real de vuelta)
  const devueltas = todas
    .filter((tc) => tc.estado === 'VUELTO')
    .sort((a, b) => (b.fecha_real_vuelta ?? '').localeCompare(a.fecha_real_vuelta ?? ''))

  const lista = vista === 'devueltas' ? devueltas : enCurso
  const mostrarVuelta = vista === 'devueltas'
  const columnas = mostrarVuelta ? 9 : 8

  const tab = (activo: boolean) =>
    `rounded-xl px-3 py-1.5 text-sm font-medium ${
      activo ? 'bg-navy-900 text-white transition-colors' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
    }`

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Tercerizados</h1>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/tercerizados" className={tab(vista === 'encurso')}>
          En curso ({enCurso.length})
        </Link>
        <Link href="/tercerizados?ver=devueltas" className={tab(vista === 'devueltas')}>
          Devueltas ({devueltas.length})
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Trabajo</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Proveedor</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Código</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Fecha de envío</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Costo</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Estado</th>
              {mostrarVuelta && (
                <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Fecha de vuelta</th>
              )}
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr><td colSpan={columnas} className="px-4 py-3 text-red-600">{error}</td></tr>
            )}
            {!error && lista.length === 0 && (
              <tr>
                <td colSpan={columnas} className="px-4 py-3 text-slate-500">
                  {vista === 'devueltas'
                    ? 'Sin tercerizaciones devueltas.'
                    : 'Sin tercerizaciones en curso.'}
                </td>
              </tr>
            )}
            {lista.map((tc) => (
              <tr key={tc.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 font-medium">
                  <Link href={`/trabajos/${tc.trabajo_id}`} className="hover:underline">
                    {tc.trabajos?.numero}
                  </Link>
                </td>
                <td className="px-4 py-2">{tc.trabajos?.clientes?.nombre_razon_social ?? tc.trabajos?.empresas_clientes?.nombre}</td>
                <td className="px-4 py-2">{tc.proveedor}</td>
                <td className="px-4 py-2 font-mono text-xs">{tc.codigo_seguimiento || '—'}</td>
                <td className="px-4 py-2">{formatearFecha(tc.fecha_envio)}</td>
                <td className="px-4 py-2">{tc.costo ? formatearMoneda(tc.costo) : '—'}</td>
                <td className="px-4 py-2">
                  {ETIQUETAS_ESTADO_TERCERIZACION[tc.estado as EstadoTercerizacion]}
                </td>
                {mostrarVuelta && (
                  <td className="px-4 py-2">{formatearFecha(tc.fecha_real_vuelta)}</td>
                )}
                <td className="px-4 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <EditarTercerizacion tercerizacion={tc} />

                    {tc.estado !== 'VUELTO' && (
                      <BotonMarcarVuelta
                        tercerizacionId={tc.id}
                        trabajoId={tc.trabajo_id}
                      />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}