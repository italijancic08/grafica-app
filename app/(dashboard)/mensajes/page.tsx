import { listarMensajesEnviados } from '@/lib/services/mensajes'
import { formatearFechaHora } from '@/lib/utils/formato'
import FormularioMensaje from './formulario-mensaje'

export default async function MensajesPage() {
  const { data: mensajes, error } = await listarMensajesEnviados()

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Mensajería interna</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        Dejá un aviso para el siguiente turno: le salta cuando entra al sistema.
      </p>

      <div className="max-w-xl">
        <FormularioMensaje />
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold text-slate-900">Últimos mensajes</h2>
      <div className="max-w-xl space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {mensajes?.length === 0 && <p className="text-sm text-slate-500">Todavía no hay mensajes.</p>}
        {mensajes?.map((m) => {
          const leidoPor = Array.isArray(m.mensajes_internos_leidos) ? m.mensajes_internos_leidos.length : 0
          const yaVisible = new Date(m.visible_desde).getTime() <= Date.now()
          return (
            <div key={m.id} className="rounded-2xl border border-white bg-white p-3 text-sm tarjeta-panel">
              <p className="whitespace-pre-wrap text-slate-900">{m.texto}</p>
              <p className="mt-1 text-xs text-slate-500">
                {m.autor_nombre} · {formatearFechaHora(m.creado_en)} ·{' '}
                {yaVisible
                  ? `confirmado por ${leidoPor} ${leidoPor === 1 ? 'persona' : 'personas'}`
                  : `se mostrará desde ${formatearFechaHora(m.visible_desde)}`}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
