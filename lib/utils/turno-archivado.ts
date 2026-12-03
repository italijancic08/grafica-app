// Un turno pasa solo a "Finalizados" cuando su trabajo ya terminó o se canceló.
// El estado se deduce del trabajo: no hace falta tocar el turno.
const ESTADOS_TRABAJO_CERRADO = [
  'FINALIZADO',
  'PENDIENTE_NOTIFICACION',
  'TERMINADO', // estados viejos, se conservan para trabajos existentes
  'PARA_RETIRAR',
  'RETIRADO',
  'CANCELADO',
  'RECHAZADO',
]

// Estados viejos del turno que ya no se ofrecen (Realizado / Cancelado)
const ESTADOS_TURNO_CERRADO = ['REALIZADO', 'CANCELADO']

export function turnoFinalizado(estadoTurno: string, estadoTrabajo: string): boolean {
  return (
    ESTADOS_TURNO_CERRADO.includes(estadoTurno) ||
    ESTADOS_TRABAJO_CERRADO.includes(estadoTrabajo)
  )
}
