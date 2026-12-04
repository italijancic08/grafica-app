import { redirigirSiNoEsAdministrador } from '@/lib/auth/roles'
import { listarSolicitudesPendientes } from '@/lib/services/solicitudes-retiro'
import { formatearMoneda, formatearFechaHora } from '@/lib/utils/formato'
import { ETIQUETAS_MEDIO_PAGO } from '@/lib/types/pago'
import {
  listarControlesCajaPendientes,
  listarFichajesFueraDeHorarioPendientes,
} from '@/lib/services/autorizaciones-fichaje'
import AccionesSolicitud from './acciones-solicitud'
import AccionesFichaje from './acciones-fichaje'

export default async function AutorizacionesPage() {
  await redirigirSiNoEsAdministrador()
  const { data: solicitudes, error } = await listarSolicitudesPendientes()
  const { data: fichajes } = await listarFichajesFueraDeHorarioPendientes()
  const { data: controles } = await listarControlesCajaPendientes()

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold text-gray-900">Autorizaciones</h1>
      <p className="mb-6 mt-1 text-sm text-gray-500">
        Retiros de dinero, fichajes fuera de horario y cajas inhabilitadas. Nada de esto avanza hasta que lo autorices.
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

      <h2 className="mb-2 mt-8 text-lg font-semibold text-gray-900">Fichajes fuera de horario</h2>
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <ul className="divide-y divide-gray-200 text-sm">
          {fichajes?.length === 0 && <li className="px-4 py-3 text-gray-500">No hay pedidos de fichaje pendientes.</li>}
          {fichajes?.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-medium text-gray-900">{f.usuario_nombre} · {formatearFechaHora(f.creado_en)}</p>
                <p className="text-gray-600">Motivo: {f.motivo}</p>
              </div>
              <AccionesFichaje tipo="fichaje" id={f.id} />
            </li>
          ))}
        </ul>
      </div>

      <h2 className="mb-2 mt-8 text-lg font-semibold text-gray-900">Cajas inhabilitadas</h2>
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <ul className="divide-y divide-gray-200 text-sm">
          {controles?.length === 0 && <li className="px-4 py-3 text-gray-500">No hay controles de caja pendientes.</li>}
          {controles?.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-medium text-gray-900">{c.usuario_nombre} · {formatearFechaHora(c.creado_en)}</p>
                <p className="text-gray-600">
                  La caja no coincidió al fichar la {c.momento === 'ENTRADA' ? 'entrada' : 'salida'}. La carga de dinero está inhabilitada.
                </p>
              </div>
              <AccionesFichaje tipo="caja" id={c.id} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
