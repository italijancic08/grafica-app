import Link from 'next/link'
import { obtenerAlertas } from '@/lib/services/alertas'
import { ETIQUETAS_TIPO_ALERTA, type TipoAlerta } from '@/lib/types/alerta'

const COLOR_POR_TIPO: Record<TipoAlerta, string> = {
  STOCK_BAJO: 'bg-blue-100 text-blue-800',
  TRABAJO_DEMORADO: 'bg-red-100 text-red-800',
  TRABAJO_SIN_NOTIFICAR: 'bg-yellow-100 text-yellow-800',
  TRABAJO_NO_RETIRADO: 'bg-yellow-100 text-yellow-800',
  TERCERIZACION_DEMORADA: 'bg-orange-100 text-orange-800',
  PAGO_SIN_COMPROBANTE: 'bg-purple-100 text-purple-800',
  EGRESO_SIN_COMPROBANTE: 'bg-purple-100 text-purple-800',
}

export default async function AlertasPage() {
  const { data: alertas, error } = await obtenerAlertas()

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-1 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Notificaciones</h1>
      <p className="mb-6 text-sm text-slate-500">
        Se recalculan en el momento: en cuanto resolvés el problema de fondo, la alerta desaparece sola.
      </p>

      {error && <p className="text-sm text-red-600">Error al cargar las alertas: {error}</p>}

      {!error && alertas?.length === 0 && (
        <p className="text-sm text-slate-500">Sin alertas activas. Todo en orden. ✅</p>
      )}

      {!error && alertas && alertas.length > 0 && (
        <div className="divide-y divide-slate-100 rounded-2xl border border-white tarjeta-panel bg-white">
          {alertas.map((a, i) => (
            <Link
              key={i}
              href={a.urlDetalle}
              className="flex items-center gap-3 p-4 text-sm hover:bg-slate-50"
            >
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${COLOR_POR_TIPO[a.tipo]}`}>
                {ETIQUETAS_TIPO_ALERTA[a.tipo]}
              </span>
              <span className="text-slate-700">{a.mensaje}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}