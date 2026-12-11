export interface TareaTrabajo {
  id: string
  trabajo_id: string
  titulo: string
  orden: number
  completada: boolean
  completada_en: string | null
  // Nombre de quien la tildó (si se pudo obtener)
  completada_por_nombre?: string | null
}
