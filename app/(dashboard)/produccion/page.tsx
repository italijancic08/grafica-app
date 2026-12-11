import Link from 'next/link'
import { listarProduccion } from '@/lib/services/tareas-trabajo'
import { formatearFecha, fechaHoyArgentina } from '@/lib/utils/formato'
import type { RubroTrabajo } from '@/lib/types/trabajo'
import ChecklistTareas from './checklist-tareas'

// Suma días a una fecha "YYYY-MM-DD" sin pasar por UTC
function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number)
  const f = new Date(a, m - 1, d + dias)
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`
}

export default async function ProduccionPage() {
  const { data, error } = await listarProduccion()
  const hoy = fechaHoyArgentina()
  const enDosDias = sumarDias(hoy, 2)

  // Más urgentes primero: plazo más cercano arriba; sin plazo, al final (los más viejos antes)
  const trabajos = [...(data ?? [])].sort((a, b) => {
    if (a.fecha_maxima && b.fecha_maxima) return a.fecha_maxima.localeCompare(b.fecha_maxima)
    if (a.fecha_maxima) return -1
    if (b.fecha_maxima) return 1
    return a.fecha_entrada.localeCompare(b.fecha_entrada)
  })

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
          Producción
        </h1>
        {data && (
          <p className="text-sm text-slate-500">
            {trabajos.length} {trabajos.length === 1 ? 'trabajo en producción' : 'trabajos en producción'}
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {data && trabajos.length === 0 && (
        <div className="rounded-2xl border border-white bg-white p-6 text-sm text-slate-500 tarjeta-panel">
          No hay trabajos en producción. Los tercerizados vuelven a aparecer acá cuando regresan del proveedor.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {trabajos.map((t) => {
          const vencido = !!t.fecha_maxima && t.fecha_maxima < hoy
          const porVencer = !!t.fecha_maxima && !vencido && t.fecha_maxima <= enDosDias

          return (
            <div key={t.id} className="flex flex-col rounded-2xl border border-white bg-white p-4 tarjeta-panel">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/trabajos/${t.id}`} className="font-semibold text-slate-900 hover:underline">
                    {t.numero}
                  </Link>
                  <p className="truncate text-sm text-slate-600">{t.cliente}</p>
                  {t.empresa && <p className="truncate text-xs text-slate-400">por parte de {t.empresa}</p>}
                </div>

                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    vencido
                      ? 'bg-red-100 text-red-700'
                      : porVencer
                        ? 'bg-yellow-100 text-yellow-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {t.fecha_maxima
                    ? `${vencido ? 'Venció' : 'Entrega'} ${formatearFecha(t.fecha_maxima)}`
                    : 'Sin plazo'}
                </span>
              </div>

              <p className="mb-4 line-clamp-2 text-sm text-slate-500">{t.descripcion}</p>

              <div className="mt-auto">
                {t.tareas.length === 0 ? (
                  <Link
                    href={`/trabajos/${t.id}`}
                    className="block rounded-xl border border-dashed border-slate-300 px-3 py-2 text-center text-sm text-slate-500 transition-colors hover:border-navy-700 hover:text-navy-900"
                  >
                    Sin tareas cargadas · Agregar
                  </Link>
                ) : (
                  <ChecklistTareas
                    trabajoId={t.id}
                    tareas={t.tareas}
                    rubro={t.rubro as RubroTrabajo | null}
                    puedeTildar
                    puedeEditar={false}
                    compacto
                    puedeFinalizar
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
