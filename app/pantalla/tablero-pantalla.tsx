'use client'

import { useCallback, useEffect, useState } from 'react'
import type { DatosPantalla, TrabajoPantalla } from '@/lib/types/pantalla'

const TZ = 'America/Argentina/Cordoba'
const REFRESCO_MS = 20 * 1000 // cada cuánto se consultan los datos
const ROTACION_MS = 12 * 1000 // cada cuánto pasa de página si hay más trabajos que filas
const SIN_CONEXION_MS = 2 * 60 * 1000 // a partir de acá se muestra el aviso de conexión

type Tono = 'vencido' | 'urgente' | 'normal' | 'sin-plazo'

function diasHasta(hoy: string, fecha: string): number {
  const [a1, m1, d1] = hoy.split('-').map(Number)
  const [a2, m2, d2] = fecha.split('-').map(Number)
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000)
}

function describirPlazo(hoy: string, fecha: string | null): { texto: string; tono: Tono } {
  if (!fecha) return { texto: 'SIN PLAZO', tono: 'sin-plazo' }

  const dias = diasHasta(hoy, fecha)
  if (dias < 0) {
    return { texto: `VENCIDO · ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'DÍA' : 'DÍAS'}`, tono: 'vencido' }
  }
  if (dias === 0) return { texto: 'HOY', tono: 'urgente' }
  if (dias === 1) return { texto: 'MAÑANA', tono: 'urgente' }
  if (dias === 2) return { texto: 'EN 2 DÍAS', tono: 'urgente' }

  const [a, m, d] = fecha.split('-').map(Number)
  const diaSemana = new Date(Date.UTC(a, m - 1, d))
    .toLocaleDateString('es-AR', { weekday: 'short', timeZone: 'UTC' })
    .replace('.', '')
  return {
    texto: `${diaSemana} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`.toUpperCase(),
    tono: 'normal',
  }
}

const ESTILO_PLAZO: Record<Tono, string> = {
  vencido: 'bg-red-600 text-white',
  urgente: 'bg-amber-400 text-navy-950',
  normal: 'bg-white/10 text-white',
  'sin-plazo': 'bg-white/5 text-slate-400',
}

const ESTILO_BORDE: Record<Tono, string> = {
  vencido: 'border-red-500',
  urgente: 'border-amber-400',
  normal: 'border-white/15',
  'sin-plazo': 'border-white/10',
}

function FilaTrabajo({ t, hoy }: { t: TrabajoPantalla; hoy: string }) {
  const plazo = describirPlazo(hoy, t.fecha_maxima)
  const porcentaje = t.total === 0 ? 0 : Math.round((t.hechas / t.total) * 100)
  const completo = t.total > 0 && t.hechas === t.total

  return (
    <div
      className={`grid min-h-0 grid-cols-[11vw_1fr_24vw_17vw] items-center gap-[1.5vw] overflow-hidden rounded-[1.2vh] border-l-[0.8vh] bg-navy-900 px-[1.5vw] ${ESTILO_BORDE[plazo.tono]}`}
    >
      <p className="truncate text-[3.6vh] font-bold tabular-nums">{t.numero}</p>

      <div className="min-w-0">
        <p className="truncate text-[3.2vh] font-semibold leading-tight">
          {t.cliente || 'Sin cliente'}
          {t.empresa && <span className="font-normal text-slate-400"> · {t.empresa}</span>}
        </p>
        <p className="truncate text-[2.3vh] leading-tight text-slate-400">{t.descripcion}</p>
      </div>

      <div className="min-w-0">
        {t.total === 0 ? (
          <p className="text-[2.4vh] text-slate-500">Sin tareas cargadas</p>
        ) : (
          <>
            <div className="flex items-center gap-[1vw]">
              <div className="h-[1.8vh] flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${completo ? 'bg-green-500' : 'bg-sky-400'}`}
                  style={{ width: `${porcentaje}%` }}
                />
              </div>
              <span className="shrink-0 text-[2.8vh] font-semibold tabular-nums">
                {t.hechas}/{t.total}
              </span>
            </div>
            <p className="mt-[0.5vh] truncate text-[2.2vh] leading-tight text-slate-300">
              {t.siguiente ? `Sigue: ${t.siguiente}` : 'Todo hecho · listo para finalizar'}
            </p>
          </>
        )}
      </div>

      <div
        className={`rounded-[1vh] px-[0.8vw] py-[1.2vh] text-center text-[2.8vh] font-bold leading-tight ${ESTILO_PLAZO[plazo.tono]}`}
      >
        {plazo.texto}
      </div>
    </div>
  )
}

export default function TableroPantalla({
  token,
  inicial,
  filasPorPagina,
}: {
  token: string
  inicial: DatosPantalla | null
  filasPorPagina: number
}) {
  const [datos, setDatos] = useState<DatosPantalla | null>(inicial)
  const [ultimaOk, setUltimaOk] = useState<number>(() => Date.now())
  const [ahora, setAhora] = useState<number | null>(null)
  const [pagina, setPagina] = useState(0)
  const [tokenRechazado, setTokenRechazado] = useState(false)

  // Consulta los datos. Si falla (sin red, servidor caído), se queda con lo último
  // que tenía y reintenta en el próximo ciclo: nunca muestra una pantalla de error.
  const cargar = useCallback(async () => {
    const control = new AbortController()
    const corte = setTimeout(() => control.abort(), 10_000)
    try {
      const res = await fetch('/api/pantalla', {
        headers: { 'x-pantalla-key': token },
        cache: 'no-store',
        signal: control.signal,
      })
      if (res.status === 401) {
        setTokenRechazado(true)
        return
      }
      if (!res.ok) return
      setDatos((await res.json()) as DatosPantalla)
      setUltimaOk(Date.now())
      setTokenRechazado(false)
    } catch {
      /* sin conexión: se reintenta en el próximo ciclo */
    } finally {
      clearTimeout(corte)
    }
  }, [token])

  // Actualización periódica (y apenas vuelve internet)
  useEffect(() => {
    const id = setInterval(cargar, REFRESCO_MS)
    window.addEventListener('online', cargar)
    return () => {
      clearInterval(id)
      window.removeEventListener('online', cargar)
    }
  }, [cargar])

  // Reloj
  useEffect(() => {
    setAhora(Date.now())
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  // Cambio de página automático
  useEffect(() => {
    const id = setInterval(() => setPagina((p) => p + 1), ROTACION_MS)
    return () => clearInterval(id)
  }, [])

  // Recarga completa una vez por noche (4:00 hs de Argentina = 07:00 UTC) para tomar
  // versiones nuevas de la app y liberar memoria. Solo recarga si hay conexión: en
  // modo kiosco, recargar sin internet dejaría la pantalla de error del navegador.
  useEffect(() => {
    let reintento: ReturnType<typeof setTimeout> | undefined

    async function recargarSiHayConexion() {
      try {
        const res = await fetch('/api/pantalla', { headers: { 'x-pantalla-key': token }, cache: 'no-store' })
        if (res.ok) {
          window.location.reload()
          return
        }
      } catch {
        /* sin conexión */
      }
      reintento = setTimeout(recargarSiHayConexion, 60_000)
    }

    const ahoraD = new Date()
    const proxima = new Date(
      Date.UTC(ahoraD.getUTCFullYear(), ahoraD.getUTCMonth(), ahoraD.getUTCDate(), 7, 0, 0)
    )
    if (proxima.getTime() <= ahoraD.getTime()) proxima.setUTCDate(proxima.getUTCDate() + 1)

    const id = setTimeout(recargarSiHayConexion, proxima.getTime() - ahoraD.getTime())
    return () => {
      clearTimeout(id)
      if (reintento) clearTimeout(reintento)
    }
  }, [token])

  // Evita que la pantalla se apague (donde el navegador lo permite)
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null
    let cancelado = false

    async function pedir() {
      try {
        if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
        const s = await navigator.wakeLock.request('screen')
        if (cancelado) {
          void s.release()
          return
        }
        sentinel = s
      } catch {
        /* no soportado o denegado: se depende de la configuración de energía del equipo */
      }
    }

    void pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => {
      cancelado = true
      document.removeEventListener('visibilitychange', pedir)
      void sentinel?.release()
    }
  }, [])

  const trabajos = datos?.trabajos ?? []
  const totalPaginas = Math.max(1, Math.ceil(trabajos.length / filasPorPagina))
  const paginaActual = pagina % totalPaginas
  const visibles = trabajos.slice(paginaActual * filasPorPagina, (paginaActual + 1) * filasPorPagina)

  const sinConexion = ahora !== null && ahora - ultimaOk > SIN_CONEXION_MS
  const horaActualizado = new Date(ultimaOk).toLocaleTimeString('es-AR', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="flex h-screen w-screen cursor-none select-none flex-col overflow-hidden bg-navy-950 text-white">
      <header className="flex items-center justify-between px-[2vw] py-[1.6vh]">
        <div className="flex items-baseline gap-[2vw]">
          <h1 className="border-l-[0.8vh] border-red-600 pl-[1vw] text-[5vh] font-bold leading-none">
            Producción
          </h1>
          <p className="text-[3vh] text-slate-400">
            {trabajos.length} {trabajos.length === 1 ? 'trabajo' : 'trabajos'}
          </p>
        </div>

        <div className="text-right leading-tight">
          <p className="text-[5vh] font-bold tabular-nums">
            {ahora !== null
              ? new Date(ahora).toLocaleTimeString('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
              : ''}
          </p>
          <p className="text-[2.2vh] text-slate-400 first-letter:uppercase">
            {ahora !== null
              ? new Date(ahora).toLocaleDateString('es-AR', {
                  timeZone: TZ,
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })
              : ''}
          </p>
        </div>
      </header>

      {(sinConexion || tokenRechazado) && (
        <div className="mx-[2vw] mb-[1vh] rounded-[1vh] bg-red-600 px-[1.5vw] py-[0.8vh] text-center text-[2.4vh] font-semibold">
          {tokenRechazado
            ? 'Esta pantalla ya no tiene acceso. Pedir una URL nueva a un administrador.'
            : `Sin conexión · última actualización ${horaActualizado}`}
        </div>
      )}

      {trabajos.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-[4vh] text-slate-400">
          {datos ? 'No hay trabajos en producción' : 'Cargando…'}
        </div>
      ) : (
        <main
          className="grid flex-1 gap-[1vh] px-[2vw] pb-[1vh]"
          style={{ gridTemplateRows: `repeat(${filasPorPagina}, minmax(0, 1fr))` }}
        >
          {visibles.map((t) => (
            <FilaTrabajo key={t.id} t={t} hoy={datos!.hoy} />
          ))}
        </main>
      )}

      <footer className="flex items-center justify-between px-[2vw] pb-[1.2vh] text-[2vh] text-slate-500">
        <span>Actualizado {horaActualizado}</span>
        {totalPaginas > 1 && (
          <span className="flex items-center gap-[0.6vw]">
            Página {paginaActual + 1} de {totalPaginas}
            {Array.from({ length: totalPaginas }, (_, i) => (
              <span
                key={i}
                className={`inline-block h-[1.2vh] w-[1.2vh] rounded-full ${i === paginaActual ? 'bg-white' : 'bg-white/20'}`}
              />
            ))}
          </span>
        )}
      </footer>
    </div>
  )
}
