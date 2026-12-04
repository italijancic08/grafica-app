import Link from 'next/link'
import { listarEmpresasClientes } from '@/lib/services/empresas-clientes'
import PestanasClientes from '../pestanas-clientes'
import FormularioEmpresaCliente from './formulario-empresa-cliente'

export default async function EmpresasClientesPage() {
  const { data: empresas, error } = await listarEmpresasClientes()

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Clientes</h1>

      <PestanasClientes activa="empresas" />

      <FormularioEmpresaCliente />

      <div className="mt-6 overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Empresa</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Teléfono</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">CUIT</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Localidad</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Clientes</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr><td colSpan={6} className="px-4 py-3 text-red-600">{error}</td></tr>
            )}
            {empresas?.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-3 text-slate-500">Todavía no hay empresas cargadas.</td></tr>
            )}
            {empresas?.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2 font-medium">{e.nombre}</td>
                <td className="px-4 py-2">{e.telefono ?? '—'}</td>
                <td className="px-4 py-2">{e.cuit ?? '—'}</td>
                <td className="px-4 py-2">{e.localidad ?? '—'}</td>
                <td className="px-4 py-2">{e.clientes?.[0]?.count ?? 0}</td>
                <td className="px-4 py-2 text-right">
                  <Link href={`/clientes/empresas/${e.id}`} className="text-sm font-medium text-slate-900 hover:underline">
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
