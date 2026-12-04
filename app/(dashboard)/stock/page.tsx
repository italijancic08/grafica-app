import { listarMateriales } from '@/lib/services/materiales'
import FormularioMaterial from './formulario-material'
import FilaMaterial from './fila-material'
import { esAdministrador } from '@/lib/auth/roles'

export default async function StockPage() {
  const administrador = await esAdministrador()
  const { data: materiales, error } = await listarMateriales()

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Stock</h1>
      </div>

      {administrador && <FormularioMaterial />}

      <div className="mt-6 overflow-hidden rounded-2xl border border-white tarjeta-panel bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Material</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Unidad</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Stock actual</th>
              <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Stock mínimo</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {error && (
              <tr><td colSpan={5} className="px-4 py-3 text-red-600">{error}</td></tr>
            )}
            {materiales?.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-3 text-slate-500">Sin materiales cargados.</td></tr>
            )}
            {materiales?.map((m) => (
              <FilaMaterial key={m.id} material={m} administrador={administrador} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}