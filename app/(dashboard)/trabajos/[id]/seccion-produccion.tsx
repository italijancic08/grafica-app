import ChecklistTareas from '../../produccion/checklist-tareas'
import type { TareaTrabajo } from '@/lib/types/tarea-trabajo'
import type { RubroTrabajo } from '@/lib/types/trabajo'

export default function SeccionProduccion({
  trabajoId,
  tareas,
  rubro,
  esPresupuesto,
  editable,
  puedeFinalizar,
}: {
  trabajoId: string
  tareas: TareaTrabajo[]
  rubro: RubroTrabajo | null
  esPresupuesto: boolean
  editable: boolean
  puedeFinalizar: boolean
}) {
  return (
    <div className="rounded-2xl border border-white bg-white p-4 tarjeta-panel">
      <h2 className="mb-1 text-base font-semibold text-slate-900">Producción</h2>
      <p className="mb-4 text-xs text-slate-500">
        {esPresupuesto
          ? 'Podés ir armando la lista de tareas. Se podrán tildar cuando se acepte el presupuesto.'
          : 'Lo que hay que hacer para este trabajo. Tildá cada tarea a medida que se termina.'}
      </p>

      <ChecklistTareas
        trabajoId={trabajoId}
        tareas={tareas}
        rubro={rubro}
        puedeTildar={editable && !esPresupuesto}
        puedeEditar={editable}
        puedeFinalizar={puedeFinalizar}
      />
    </div>
  )
}
