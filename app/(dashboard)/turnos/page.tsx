import { listarInstaladoresActivos, listarTrabajosSinTurno, listarTurnos } from '@/lib/services/trabajos'
import GestorTurnos from './gestor-turnos'

export default async function TurnosPage() {
  const [resultadoTurnos, resultadoInstaladores, resultadoDisponibles] = await Promise.all([
    listarTurnos(),
    listarInstaladoresActivos(),
    listarTrabajosSinTurno(),
  ])

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Turnos</h1>
        <p className="mt-1 text-sm text-slate-500">Administrá las instalaciones y trabajos que requieren coordinación con el cliente.</p>
      </div>
      {resultadoTurnos.error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          No se pudieron cargar los turnos. Verificá que hayas ejecutado la migración 0023_turnos.sql. Detalle: {resultadoTurnos.error}
        </div>
      ) : (
        <GestorTurnos turnos={resultadoTurnos.data ?? []} instaladores={resultadoInstaladores.data ?? []} trabajosDisponibles={resultadoDisponibles.data ?? []} />
      )}
    </div>
  )
}
