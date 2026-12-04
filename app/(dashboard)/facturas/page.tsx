import { listarTodasLasFacturas } from '@/lib/services/facturas'
import { esAdministrador } from '@/lib/auth/roles'
import ListaFacturas from './lista-facturas'

export default async function FacturasPage() {
  const { data: facturas, error } = await listarTodasLasFacturas()
  const administrador = await esAdministrador()

  return (
    <div className="p-8">
      <h1 className="mb-1 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Recibos</h1>
      <p className="mb-6 text-sm text-slate-500">Todos los recibos generados, de todos los trabajos.</p>

      {error && <p className="text-sm text-red-600">Error al cargar los recibos: {error}</p>}
      {!error && <ListaFacturas facturas={facturas ?? []} administrador={administrador} />}
    </div>
  )
}