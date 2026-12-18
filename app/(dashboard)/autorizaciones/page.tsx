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
  const [{ data: solicitudes, error }, { data: fichajes }, { data: controles }] = await Promise.all([
    listarSolicitudesPendientes(),
    listarFichajesFueraDeHorarioPendientes(),
    listarControlesCajaPendientes(),
  ])

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Autorizaciones</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        Retiros de dinero, fichajes fuera de horario y cajas inhabilitadas. Nada de esto avanza hasta que lo autorices.
      </p>

      <div className="overflow-hidden rounded-2xl border border-white bg-white tarjeta-panel">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Pedido</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Empleado</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Concepto</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Forma</th>
              <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Monto</th>
              <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {error && <tr><td colSpan={6} className="px-4 py-3 text-red-600">{error}</td></tr>}
            {solicitudes?.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-3 text-slate-500">No hay retiros pendientes de autorización.</td></tr>
            )}
            {solicitudes?.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2 text-slate-600">{formatearFechaHora(s.creado_en)}</td>
                <td className="px-4 py-2 text-slate-900">{s.solicitante_nombre}</td>
                <td className="px-4 py-2 text-slate-900">{s.concepto}</td>
                <td className="px-4 py-2 text-slate-600">
                  {ETIQUETAS_MEDIO_PAGO[s.medio_pago as keyof typeof ETIQUETAS_MEDIO_PAGO] ?? s.medio_pago}
                </td>
                <td className="px-4 py-2 text-right font-medium text-slate-900">{formatearMoneda(s.monto)}</td>
                <td className="px-4 py-2 text-right"><AccionesSolicitud id={s.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">Fichajes fuera de horario</h2>
      <div className="overflow-hidden rounded-2xl border border-white bg-white tarjeta-panel">
        <ul className="divide-y divide-slate-100 text-sm">
          {fichajes?.length === 0 && <li className="px-4 py-3 text-slate-500">No hay pedidos de fichaje pendientes.</li>}
          {fichajes?.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-medium text-slate-900">{f.usuario_nombre} · {formatearFechaHora(f.creado_en)}</p>
                <p className="text-slate-600">Motivo: {f.motivo}</p>
              </div>
              <AccionesFichaje tipo="fichaje" id={f.id} />
            </li>
          ))}
        </ul>
      </div>

      <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">Cajas inhabilitadas</h2>
      <div className="overflow-hidden rounded-2xl border border-white bg-white tarjeta-panel">
        <ul className="divide-y divide-slate-100 text-sm">
          {controles?.length === 0 && <li className="px-4 py-3 text-slate-500">No hay controles de caja pendientes.</li>}
          {controles?.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-medium text-slate-900">{c.usuario_nombre} · {formatearFechaHora(c.creado_en)}</p>
                <p className="text-slate-600">
                  La caja no coincidió al fichar la {c.momento === 'ENTRADA' ? 'entrada' : 'salida'}. La carga de dinero está inhabilitada.
                </p>
                {c.monto_sistema !== null && c.monto_real !== null && (
                  <p className="mt-1 text-slate-700">
                    Sistema: <strong>{formatearMoneda(Number(c.monto_sistema))}</strong> · Real:{' '}
                    <strong>{formatearMoneda(Number(c.monto_real))}</strong> ·{' '}
                    {Number(c.monto_real) < Number(c.monto_sistema) ? 'Falta' : 'Sobra'}:{' '}
                    <strong className={Number(c.monto_real) < Number(c.monto_sistema) ? 'text-red-600' : 'text-amber-600'}>
                      {formatearMoneda(Math.abs(Number(c.monto_real) - Number(c.monto_sistema)))}
                    </strong>
                  </p>
                )}
              </div>
              <AccionesFichaje tipo="caja" id={c.id} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
