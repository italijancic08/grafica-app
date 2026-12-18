'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle, X } from 'lucide-react'
import { consultarAvisosResolucion } from '@/lib/services/avisos-resolucion'
import { EVENTO_AVISO, type AvisoGlobal } from '@/lib/utils/aviso-global'
import { sinBarra } from '@/lib/utils/carga-global'

type Item = AvisoGlobal & { clave: string; fijo: boolean }

const SONDEO_MS = 20 * 1000

// Alertas en pantalla:
//  - Para el empleado: cuando un administrador acepta o rechaza un pedido suyo
//    (retiro, fichaje fuera de horario, caja). Cada aviso sale UNA sola vez y
//    queda en pantalla hasta que se cierra.
//  - Para cualquiera: confirmaciones cortas (ej. el administrador autorizó algo
//    desde el panel), que se cierran solas.
export default function AvisosAutorizacion({ sondear }: { sondear: boolean }) {
  const [items, setItems] = useState<Item[]>([])
  const vistos = useRef(new Set<string>())

  const agregar = useCallback((aviso: AvisoGlobal, clave: string, fijo: boolean) => {
    if (vistos.current.has(clave)) return
    vistos.current.add(clave)
    setItems((prev) => [...prev, { ...aviso, clave, fijo }])
    if (!fijo) {
      setTimeout(() => setItems((prev) => prev.filter((i) => i.clave !== clave)), 6000)
    }
  }, [])

  // Confirmaciones locales (mostrarAviso)
  useEffect(() => {
    let n = 0
    function alRecibir(e: Event) {
      const aviso = (e as CustomEvent<AvisoGlobal>).detail
      if (aviso) agregar(aviso, `local-${Date.now()}-${n++}`, false)
    }
    window.addEventListener(EVENTO_AVISO, alRecibir)
    return () => window.removeEventListener(EVENTO_AVISO, alRecibir)
  }, [agregar])

  // Resoluciones de pedidos del propio empleado
  useEffect(() => {
    if (!sondear) return
    let activo = true

    async function revisar() {
      if (document.visibilityState === 'hidden') return
      try {
        const avisos = await sinBarra(() => consultarAvisosResolucion())
        if (!activo) return
        for (const a of avisos) {
          agregar(
            { tipo: a.aprobado ? 'ok' : 'error', titulo: a.titulo, detalle: a.detalle },
            a.id,
            true
          )
        }
      } catch {
        /* sin conexión: se vuelve a intentar en el próximo ciclo */
      }
    }

    revisar()
    const intervalo = setInterval(revisar, SONDEO_MS)
    document.addEventListener('visibilitychange', revisar)
    return () => {
      activo = false
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', revisar)
    }
  }, [sondear, agregar])

  if (items.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {items.map((i) => (
        <div
          key={i.clave}
          role="alert"
          className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-lg ${
            i.tipo === 'ok'
              ? 'border-green-200 bg-green-50 text-green-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {i.tipo === 'ok' ? (
            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-green-600" />
          ) : (
            <XCircle size={20} className="mt-0.5 shrink-0 text-red-600" />
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{i.titulo}</p>
            {i.detalle && <p className="mt-0.5 whitespace-pre-line">{i.detalle}</p>}
          </div>
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => setItems((prev) => prev.filter((x) => x.clave !== i.clave))}
            className="shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}
