import Link from 'next/link'
import { listarClientes } from '@/lib/services/clientes'
import FormularioClienteRapido from './formulario-cliente-rapido'
import BuscadorClientes from './buscador-clientes'

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q } = await searchParams
  const { data: clientes, error } = await listarClientes(q)

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Clientes</h1>

      <div className="mb-4 flex items-center justify-between gap-4">
        <BuscadorClientes />
      </div>

      <FormularioClienteRapido />

      <div className="mt-6 overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Nombre / Razón social</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Empresa</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Teléfono</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">CUIT/DNI</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Localidad</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr><td colSpan={6} className="px-4 py-3 text-red-600">{error}</td></tr>
            )}
            {clientes?.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-3 text-slate-500">No se encontraron clientes.</td></tr>
            )}
            {clientes?.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2">{c.nombre_razon_social}</td>
                <td className="px-4 py-2">{c.empresas_clientes?.nombre ?? '—'}</td>
                <td className="px-4 py-2">{c.telefono ?? '—'}</td>
                <td className="px-4 py-2">{c.cuit_cuil ?? '—'}</td>
                <td className="px-4 py-2">{c.localidad ?? '—'}</td>
                <td className="px-4 py-2 text-right">
                  <Link href={`/clientes/${c.id}`} className="text-sm font-medium text-slate-900 hover:underline">
                    Ver ficha
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}