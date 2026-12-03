import { redirigirSiNoEsAdministrador } from '@/lib/auth/roles'
import { listarSolicitudesPendientes } from '@/lib/services/solicitudes-retiro'
import { formatearMoneda, formatearFechaHora } from '@/lib/utils/formato'
import { ETIQUETAS_MEDIO_PAGO } from '@/lib/types/pago'
import AccionesSolicitud from './acciones-solicitud'

export default async function AutorizacionesPage() {
  await redirigirSiNoEsAdministrador()
  const { data: solicitudes, error } = await listarSolicitudesPendientes()

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold text-gray-900">Autorizaciones</h1>
      <p className="mb-6 mt-1 text-sm text-gray-500">
        Retiros de dinero pedidos por empleados. Entran a la caja recién cuando los aprobás.
      </p>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Pedido</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Empleado</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Concepto</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Forma</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Monto</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {error && <tr><td colSpan={6} className="px-4 py-3 text-red-600">{error}</td></tr>}
            {solicitudes?.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-3 text-gray-500">No hay retiros pendientes de autorización.</td></tr>
            )}
            {solicitudes?.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2 text-gray-600">{formatearFechaHora(s.creado_en)}</td>
                <td className="px-4 py-2 text-gray-900">{s.solicitante_nombre}</td>
                <td className="px-4 py-2 text-gray-900">{s.concepto}</td>
                <td className="px-4 py-2 text-gray-600">
                  {ETIQUETAS_MEDIO_PAGO[s.medio_pago as keyof typeof ETIQUETAS_MEDIO_PAGO] ?? s.medio_pago}
                </td>
                <td className="px-4 py-2 text-right font-medium text-gray-900">{formatearMoneda(s.monto)}</td>
                <td className="px-4 py-2 text-right"><AccionesSolicitud id={s.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
