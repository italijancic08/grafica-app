import { listarClientes } from '@/lib/services/clientes'
import { listarEmpresasClientes } from '@/lib/services/empresas-clientes'
import FormularioTrabajo from './formulario-trabajo'

export default async function NuevoTrabajoPage() {
  const { data: clientes } = await listarClientes()
  const { data: empresas } = await listarEmpresasClientes()

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Nuevo presupuesto</h1>
      <FormularioTrabajo clientes={clientes ?? []} empresas={empresas ?? []} />
    </div>
  )
}