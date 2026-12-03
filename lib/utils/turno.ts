// Turnos de trabajo (hora de Argentina, UTC-3 sin horario de verano):
// mañana 9 a 12 y tarde 17 a 20, de lunes a viernes.
const TURNOS_INICIO_HS = [9, 17] // en orden creciente
const OFFSET_ARG_MS = 3 * 60 * 60 * 1000

/**
 * Devuelve el instante (ISO, UTC) en que empezó el turno vigente.
 * "Vigente" = el último turno que ya empezó: entre un turno y el siguiente
 * (por ejemplo a las 14:00) sigue siendo el de la mañana. Los fines de semana
 * y antes de las 9 sigue el último turno del día hábil anterior.
 */
export function inicioTurnoVigente(ahora: Date = new Date()): string {
  const arg = new Date(ahora.getTime() - OFFSET_ARG_MS) // getUTC* = hora argentina
  for (let atras = 0; atras <= 7; atras++) {
    const dia = new Date(Date.UTC(arg.getUTCFullYear(), arg.getUTCMonth(), arg.getUTCDate() - atras))
    const dow = dia.getUTCDay()
    if (dow === 0 || dow === 6) continue
    for (const hs of [...TURNOS_INICIO_HS].reverse()) {
      const inicioUtc = dia.getTime() + hs * 3600000 + OFFSET_ARG_MS
      if (inicioUtc <= ahora.getTime()) return new Date(inicioUtc).toISOString()
    }
  }
  return new Date(0).toISOString()
}

export function etiquetaTurno(inicioIso: string): string {
  const arg = new Date(new Date(inicioIso).getTime() - OFFSET_ARG_MS)
  const dd = String(arg.getUTCDate()).padStart(2, '0')
  const mm = String(arg.getUTCMonth() + 1).padStart(2, '0')
  const turno = arg.getUTCHours() < 14 ? 'mañana' : 'tarde'
  return `turno ${turno} del ${dd}/${mm}`
}

/**
 * Instante (ISO, UTC) en que empieza el PRÓXIMO turno (el primero que arranca
 * después de `ahora`). Se usa para que un mensaje interno salte recién cuando
 * entra el turno siguiente.
 */
export function proximoInicioTurno(ahora: Date = new Date()): string {
  const arg = new Date(ahora.getTime() - OFFSET_ARG_MS)
  for (let adelante = 0; adelante <= 7; adelante++) {
    const dia = new Date(Date.UTC(arg.getUTCFullYear(), arg.getUTCMonth(), arg.getUTCDate() + adelante))
    const dow = dia.getUTCDay()
    if (dow === 0 || dow === 6) continue
    for (const hs of TURNOS_INICIO_HS) {
      const inicioUtc = dia.getTime() + hs * 3600000 + OFFSET_ARG_MS
      if (inicioUtc > ahora.getTime()) return new Date(inicioUtc).toISOString()
    }
  }
  return new Date(ahora.getTime() + 3600000).toISOString()
}
