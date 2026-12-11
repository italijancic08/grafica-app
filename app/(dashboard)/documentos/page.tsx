import { listarTodasLasFacturas } from '@/lib/services/facturas'
import { listarMesesConMovimientos } from '@/lib/services/caja'
import {
  listarLiquidaciones,
} from '@/lib/services/liquidaciones'

import ListaFacturas from '../facturas/lista-facturas'
import DescargarExcelMes from './descargar-excel-mes'
import DescargarLiquidacionDocumento from './descargar-liquidacion-documento'
import { esAdministrador } from '@/lib/auth/roles'

export default async function DocumentosPage() {
  const administrador = await esAdministrador()
  const [
    { data: facturas, error: errorFacturas },
    { data: meses, error: errorMeses },
    { data: liquidaciones, error: errorLiquidaciones },
  ] = await Promise.all([
    listarTodasLasFacturas(),
    listarMesesConMovimientos(),
    administrador
      ? listarLiquidaciones()
      : Promise.resolve({ data: undefined, error: undefined }),
  ])

  return (
    <div className="p-8">
      <h1 className="mb-1 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
        Documentos
      </h1>

      <p className="mb-6 text-sm text-slate-500">
        Comprobantes, planillas de caja y
        liquidaciones de trabajadores.
      </p>

      {administrador && (
        <>
      <h2 className="mb-2 text-sm font-semibold text-slate-900">
        Liquidaciones de trabajadores
      </h2>

      {errorLiquidaciones && (
        <p className="mb-6 text-sm text-red-600">
          {errorLiquidaciones}
        </p>
      )}

      {!errorLiquidaciones &&
        (liquidaciones?.length ?? 0) === 0 && (
          <p className="mb-8 text-sm text-slate-500">
            Todavía no hay liquidaciones generadas.
          </p>
        )}

      {!errorLiquidaciones &&
        liquidaciones &&
        liquidaciones.length > 0 && (
          <div className="mb-8 rounded-2xl border border-white px-4 tarjeta-panel bg-white">
            {liquidaciones.map(
              (liquidacion: any) => (
                <div
                  key={liquidacion.id}
                  className="flex items-center justify-between border-b border-slate-200 py-3 text-sm last:border-0"
                >
                  <div>
                    <p className="font-medium text-slate-800">
                      Liquidación{' '}
                      {liquidacion.semana_inicio}
                      {' → '}
                      {liquidacion.semana_fin}
                    </p>

                    <p className="text-xs text-slate-500">
                      {liquidacion.total_horas} horas · $
                      {Number(
                        liquidacion.total_pagar
                      ).toFixed(2)}
                    </p>
                  </div>

                  <DescargarLiquidacionDocumento
                    liquidacionId={
                      liquidacion.id
                    }
                  />
                </div>
              )
            )}
          </div>
        )}
        </>
      )}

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