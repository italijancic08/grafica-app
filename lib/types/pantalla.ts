// Datos que viajan del servidor al tablero de la pantalla de producción.
// Se mantiene sin imports de servidor para poder usarse desde el componente cliente.

export interface TrabajoPantalla {
  id: string
  numero: string
  cliente: string
  empresa: string | null
  descripcion: string
  fecha_maxima: string | null // "YYYY-MM-DD"
  fecha_entrada: string
  hechas: number
  total: number
  // Título de la próxima tarea sin completar (la primera por orden)
  siguiente: string | null
}

export interface DatosPantalla {
  // Fecha de hoy en horario de Argentina ("YYYY-MM-DD"), calculada en el servidor
  hoy: string
  generado_en: string
  trabajos: TrabajoPantalla[]
}
