import Link from 'next/link'
import { listarConDeuda } from '@/lib/services/trabajos'
import { formatearMoneda } from '@/lib/utils/formato'

export default async function DeudasPage() {
  const { data: trabajos, error } = await listarConDeuda()

  const totalAdeudado = trabajos?.reduce((acc, t) => acc + t.saldo, 0) ?? 0

  // Se agrupa por cliente (o por empresa, si el trabajo no tiene cliente propio)
  const porCliente = new Map<string, {
    href: string
    nombre: string
    telefono: string
    trabajos: number
    total: number
  }>()
  for (const t of trabajos ?? []) {
    const esCliente = Boolean(t.cliente_id)
    const clave = esCliente ? `c-${t.cliente_id}` : `e-${t.empresa_cliente_id}`
    const actual = porCliente.get(clave) ?? {
      href: esCliente ? `/clientes/${t.cliente_id}` : `/clientes/empresas/${t.empresa_cliente_id}`,
      nombre: t.clientes?.nombre_razon_social ?? t.empresas_clientes?.nombre ?? 'Sin nombre',
      telefono: t.clientes?.telefono ?? t.clientes?.whatsapp ?? t.empresas_clientes?.telefono ?? '—',
      trabajos: 0,
      total: 0,
    }
    actual.trabajos += 1
    actual.total += t.saldo
    porCliente.set(clave, actual)
  }
  const deudores = [...porCliente.values()].sort((a, b) => b.total - a.total)

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>

<h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Pendientes de pago</h1>
<p className="text-sm text-slate-500">
  Clientes con saldo pendiente. Entrá a cada uno para ver qué trabajos debe y cuánto de cada uno.
</p>

        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-right">
          <p className="text-xs text-red-700">Total adeudado</p>
          <p className="text-lg font-semibold text-red-700">{formatearMoneda(totalAdeudado)}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Teléfono</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Trabajos con deuda</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Total adeudado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr><td colSpan={4} className="px-4 py-3 text-red-600">{error}</td></tr>
            )}
            {deudores.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-3 text-slate-500">No hay deudas pendientes. 🎉</td></tr>
            )}
            {deudores.map((d) => (
              <tr key={d.href} className="hover:bg-slate-50">
                <td className="px-4 py-2 font-medium">
                  <Link href={d.href} className="hover:underline">{d.nombre}</Link>
                </td>
                <td className="px-4 py-2">{d.telefono}</td>
                <td className="px-4 py-2">{d.trabajos}</td>
                <td className="px-4 py-2 font-medium text-red-600">{formatearMoneda(d.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
