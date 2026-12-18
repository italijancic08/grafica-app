// Dispara una alerta (toast) en pantalla desde cualquier componente de cliente.
// La muestra <AvisosAutorizacion /> que vive en el layout del panel.
export type AvisoGlobal = { tipo: 'ok' | 'error'; titulo: string; detalle?: string }

export const EVENTO_AVISO = 'app:aviso'

export function mostrarAviso(aviso: AvisoGlobal) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<AvisoGlobal>(EVENTO_AVISO, { detail: aviso }))
}
