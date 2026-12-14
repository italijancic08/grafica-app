import { listarTodasLasFacturas } from '@/lib/services/facturas'
import { listarMesesConMovimientos } from '@/lib/services/caja'

import ListaFacturas from '../facturas/lista-facturas'
import DescargarExcelMes from './descargar-excel-mes'

export default async function DocumentosPage() {
  const [
    { data: facturas, error: errorFacturas },
    { data: meses, error: errorMeses },
  ] = await Promise.all([
    listarTodasLasFacturas(),
    listarMesesConMovimientos(),
  ])

  return (
    <div className="p-8">
      <h1 className="mb-1 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
        Documentos
      </h1>

      <p className="mb-6 text-sm text-slate-500">
        Comprobantes y planillas de caja.
      </p>

      <h2 className="mb-2 text-sm font-semibold text-slate-900">
        Comprobantes
      </h2>

      {errorFacturas && (
        <p className="mb-6 text-sm text-red-600">
          Error al cargar los recibos:{' '}
          {errorFacturas}
        </p>
      )}

      {!errorFacturas && (
        <div className="mb-8">
          <ListaFacturas
            facturas={facturas ?? []}
          />
        </div>
      )}

      <h2 className="mb-2 text-sm font-semibold text-slate-900">
        Excel de caja por mes
      </h2>

      {errorMeses && (
        <p className="text-sm text-red-600">
          Error al cargar los meses:{' '}
          {errorMeses}
        </p>
      )}

      {!errorMeses &&
        (meses?.length ?? 0) === 0 && (
          <p className="text-sm text-slate-500">
            Todavía no hay movimientos de caja
            cargados.
          </p>
        )}

      {!errorMeses &&
        meses &&
        meses.length > 0 && (
          <div className="rounded-2xl border border-white px-4 tarjeta-panel bg-white">
            {meses.map((mes) => (
              <DescargarExcelMes
                key={mes}
                mes={mes}
              />
            ))}
          </div>
        )}
    </div>
  )
}