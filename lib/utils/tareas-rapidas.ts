// Tareas rápidas que se ofrecen como botones. Son las mismas para todos los rubros.
const TAREAS_RAPIDAS = [
  'Diseño',
  'Impresión',
  'Corte',
  'Despuntillado',
  'Sublimación',
  'Armado',
  'Empaquetado',
  'Colocación',
  'Ploteo',
]

// Recibe el rubro porque otras pantallas todavía lo envían, pero ya no se usa.
export function tareasRapidasParaRubro(_rubro?: unknown): string[] {
  return TAREAS_RAPIDAS
}

export const MAX_TAREAS_POR_TRABAJO = 30
export const MAX_LARGO_TAREA = 120
