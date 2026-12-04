// Horarios de fichaje (hora de Argentina, UTC-3 sin horario de verano).
// Mañana 9 a 12 y tarde 17 a 20, de lunes a viernes.
const OFFSET_ARG_MS = 3 * 60 * 60 * 1000
const MIN = 60 * 1000

export const TOLERANCIA_MIN = 10 // se puede fichar hasta 10 min antes de que empiece el turno

export const TURNOS_FICHAJE = [
  { id: 'manana', etiqueta: 'mañana', inicioHs: 9, finHs: 12 },
  { id: 'tarde', etiqueta: 'tarde', inicioHs: 17, finHs: 20 },
] as const

type Turno = (typeof TURNOS_FICHAJE)[number]

// Instante UTC de una hora argentina de un día dado (día = Date con y/m/d en UTC)
function instante(diaUtc: number, hs: number, min = 0) {
  return new Date(diaUtc + hs * 3600000 + min * MIN + OFFSET_ARG_MS)
}

function inicioDelDiaArg(fecha: Date): number {
  const arg = new Date(fecha.getTime() - OFFSET_ARG_MS)
  return Date.UTC(arg.getUTCFullYear(), arg.getUTCMonth(), arg.getUTCDate())
}

function esDiaHabil(diaUtc: number) {
  const dow = new Date(diaUtc).getUTCDay()
  return dow >= 1 && dow <= 5
}

/** Turno en el que se puede fichar ahora (con la tolerancia), o null si es fuera de horario. */
export function turnoHabilitado(ahora: Date = new Date()): { turno: Turno; inicio: Date; fin: Date } | null {
  const dia = inicioDelDiaArg(ahora)
  if (!esDiaHabil(dia)) return null
  for (const turno of TURNOS_FICHAJE) {
    const inicio = instante(dia, turno.inicioHs)
    const desde = new Date(inicio.getTime() - TOLERANCIA_MIN * MIN)
    const fin = instante(dia, turno.finHs)
    if (ahora >= desde && ahora < fin) return { turno, inicio, fin }
  }
  return null
}

/**
 * Hora a la que se corta automáticamente un fichaje abierto: el próximo fin de
 * turno (12:00 o 20:00) del mismo día. Null si la entrada fue después de las 20.
 */
export function corteDeFichaje(entrada: Date): Date | null {
  const dia = inicioDelDiaArg(entrada)
  for (const turno of TURNOS_FICHAJE) {
    const fin = instante(dia, turno.finHs)
    if (entrada < fin) return fin
  }
  return null
}

/** Inicio del turno `id` en el día argentino de `ahora` (para el control de ingreso). */
export function inicioDeTurno(id: Turno['id'], ahora: Date = new Date()): Date {
  const turno = TURNOS_FICHAJE.find((t) => t.id === id)!
  return instante(inicioDelDiaArg(ahora), turno.inicioHs)
}

export function esDiaHabilArg(ahora: Date = new Date()): boolean {
  return esDiaHabil(inicioDelDiaArg(ahora))
}
