import type { RubroTrabajo } from '@/lib/types/trabajo'

// Tareas típicas que se ofrecen como botones al cargar un trabajo.
// Las de todos los rubros, más las que aplican solo a algunos.
const TAREAS_COMUNES = [
  'Diseño',
  'Impresión',
  'Corte',
  'Despuntillado',
  'Sublimación',
  'Armado',
  'Colocación',
]

const TAREAS_POR_RUBRO: Partial<Record<RubroTrabajo, string[]>> = {
  calcomanias_rotuladas: ['Posicionador'],
}

export function tareasRapidasParaRubro(rubro: RubroTrabajo | '' | null | undefined): string[] {
  return [...TAREAS_COMUNES, ...(rubro ? (TAREAS_POR_RUBRO[rubro] ?? []) : [])]
}

export const MAX_TAREAS_POR_TRABAJO = 30
export const MAX_LARGO_TAREA = 120
