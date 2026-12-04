import Link from 'next/link'
import { listarTrabajos } from '@/lib/services/trabajos'
import { ESTADOS_EN_LISTA_DE_TRABAJOS } from '@/lib/utils/estados-trabajo'
import { ETIQUETAS_ESTADO_OPERATIVO } from '@/lib/types/trabajo'
import { formatearFecha } from '@/lib/utils/formato'
import { filtrarTrabajosPorBusqueda } from '@/lib/utils/buscar-trabajos'
import BuscadorFiltrosTrabajos from './buscador-filtros-trabajos'

export default async function TrabajosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; q?: string }>
}) {
  const { estado, q } = await searchParams
  const busqueda = (q ?? '').trim()
  // Si el parámetro no es un estado válido de la lista, se muestran todos
  const estadoFiltro = ESTADOS_EN_LISTA_DE_TRABAJOS.find((e) => e === estado) ?? null

  // Se ven solo los trabajos en curso, los más viejos arriba (por fecha de carga).
  // Los presupuestos se ven en /presupuestos; los finalizados, en el historial del cliente.
  const { data: todos, error } = await listarTrabajos(ESTADOS_EN_LISTA_DE_TRABAJOS, true)

  // La búsqueda se aplica primero; los contadores de estado reflejan sus resultados
  const coincidentes = busqueda && todos ? filtrarTrabajosPorBusqueda(todos, busqueda) : todos
  const trabajos = estadoFiltro
    ? coincidentes?.filter((t) => t.estado_operativo === estadoFiltro)
    : coincidentes

  const conteos: Record<string, number> = {}
  for (const e of ESTADOS_EN_LISTA_DE_TRABAJOS) {
    conteos[e] = coincidentes?.filter((t) => t.estado_operativo === e).length ?? 0
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Trabajos</h1>
        <Link
          href="/trabajos/nuevo"
          className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 transition-colors"
        >
          + Nuevo presupuesto
        </Link>
      </div>

      <BuscadorFiltrosTrabajos
        estadoActivo={estadoFiltro}
        conteos={conteos}
        total={coincidentes?.length ?? 0}
      />

      {(busqueda || estadoFiltro) && trabajos && (
        <p className="mb-3 text-sm text-slate-500">
          {trabajos.length} {trabajos.length === 1 ? 'resultado' : 'resultados'}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Orden Nº</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Fecha de ingreso</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Descripción</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr>
                <td colSpan={5} className="px-4 py-3 text-red-600">{error}</td>
              </tr>
            )}
            {trabajos?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-3 text-slate-500">
                  {estadoFiltro || busqueda
                    ? 'No hay trabajos que coincidan con la búsqueda o los filtros.'
                    : 'No hay trabajos en curso.'}
                </td>
              </tr>
            )}
            {trabajos?.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 font-medium">
                  <Link href={`/trabajos/${t.id}`} className="hover:underline">{t.numero}</Link>
                </td>
                <td className="px-4 py-2">{formatearFecha(t.fecha_entrada)}</td>
                <td className="px-4 py-2">
                  {t.clientes?.nombre_razon_social ?? t.empresas_clientes?.nombre}
                  {t.clientes && t.empresas_clientes && (
                    <span className="block text-xs text-slate-400">por parte de {t.empresas_clientes.nombre}</span>
                  )}
                </td>
                <td className="px-4 py-2 max-w-xs truncate">{t.descripcion}</td>
                <td className="px-4 py-2">{ETIQUETAS_ESTADO_OPERATIVO[t.estado_operativo as keyof typeof ETIQUETAS_ESTADO_OPERATIVO]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}