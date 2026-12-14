// Duraciones en formato hora:minuto (2:58), nunca en decimales (2.97).

/** Minutos trabajados, contando igual que las horas que se ven en pantalla (sin segundos). */
export function minutosEntre(entrada: string | Date, salida: string | Date) {
  const minuto = (f: string | Date) => Math.floor(new Date(f).getTime() / 60000)
  return Math.max(0, minuto(salida) - minuto(entrada))
}

export function formatearDuracion(minutos: number) {
  const total = Math.max(0, Math.round(minutos))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} h`
}
