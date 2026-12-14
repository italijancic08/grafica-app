'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  cambiarEstadoTrabajo,
  finalizarTrabajo,
  notificarCliente,
} from '@/lib/services/trabajos'
import { contarTercerizacionesEnCurso } from '@/lib/services/tercerizaciones'
import AvisoTercerizaciones from './aviso-tercerizaciones'
import { TRANSICIONES_VALIDAS } from '@/lib/utils/estados-trabajo'
import { ETIQUETAS_ESTADO_OPERATIVO, type EstadoOperativo } from '@/lib/types/trabajo'

type Resultado = {
  error?: string
  avisoComprobante?: string
  [clave: string]: unknown
}

export default function CambiarEstado({
  trabajoId,
  estadoActual,
}: {
  trabajoId: string
  estadoActual: EstadoOperativo
  requiereTurno?: boolean
}) {
  const router = useRouter()
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [avisoComprobante, setAvisoComprobante] = useState<string | null>(null)
  const [preguntandoNotificacion, setPreguntandoNotificacion] = useState(false)
  const [avisandoTercerizaciones, setAvisandoTercerizaciones] = useState(false)
  const [devolverTercerizaciones, setDevolverTercerizaciones] = useState(false)

  const opciones = TRANSICIONES_VALIDAS[estadoActual]
  const pendienteNotificacion = estadoActual === 'PENDIENTE_NOTIFICACION'

  async function ejecutar(accion: () => Promise<Resultado>) {
    setError(null)
    setAvisoComprobante(null)
    setCargando(true)

    try {
      const resultado = await accion()

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      if (resultado.avisoComprobante) {
        setAvisoComprobante(resultado.avisoComprobante)
      }

      setPreguntandoNotificacion(false)
      router.refresh()
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  async function empezarFinalizacion() {
    setError(null)
    setPreguntandoNotificacion(false)
    setDevolverTercerizaciones(false)
    setCargando(true)

    try {
      const resultado = await contarTercerizacionesEnCurso(trabajoId)

      if (resultado.error !== undefined) setError(resultado.error)
      else if (resultado.cantidad > 0) setAvisandoTercerizaciones(true)
      else setPreguntandoNotificacion(true)
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  function alApretarEstado(estado: EstadoOperativo) {
    if (estado === 'FINALIZADO') {
      empezarFinalizacion()
      return
    }

    setAvisandoTercerizaciones(false)
    setPreguntandoNotificacion(false)

    ejecutar(() => cambiarEstadoTrabajo(trabajoId, estado))
  }

  const hayAcciones = pendienteNotificacion || opciones.length > 0

  return (
    <div>
      {!hayAcciones && (
        <p className="text-sm text-slate-500">Este trabajo no admite más cambios de estado.</p>
      )}

      {hayAcciones && (
        <>
          <p className="mb-2 text-sm font-medium text-slate-700">
            {pendienteNotificacion ? 'El cliente todavía no fue notificado:' : 'Cambiar estado a:'}
          </p>

          <div className="flex flex-wrap gap-2">
            {pendienteNotificacion && (
              <button
                onClick={() => ejecutar(() => notificarCliente(trabajoId))}
                disabled={cargando}
                className="rounded-xl bg-navy-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
              >
                {cargando ? 'Guardando...' : 'Notificar al cliente'}
              </button>
            )}

            {opciones.map((estado) => (
              <button
                key={estado}
                onClick={() => alApretarEstado(estado)}
                disabled={cargando}
                className={`rounded-xl px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
                  estado === 'CANCELADO'
                    ? 'border border-red-300 text-red-700 hover:bg-red-50'
                    : 'bg-navy-900 text-white hover:bg-navy-700 transition-colors'
                }`}
              >
                {estado === 'CANCELADO' ? 'Cancelar trabajo' : ETIQUETAS_ESTADO_OPERATIVO[estado]}
              </button>
            ))}
          </div>
        </>
      )}

      {avisandoTercerizaciones && (
        <div className="mt-4">
          <AvisoTercerizaciones
            onConfirmar={() => {
              setAvisandoTercerizaciones(false)
              setDevolverTercerizaciones(true)
              setPreguntandoNotificacion(true)
            }}
            onCancelar={() => setAvisandoTercerizaciones(false)}
          />
        </div>
      )}

      {preguntandoNotificacion && (
        <div className="mt-4 rounded-xl border border-yellow-300 bg-yellow-50 p-4">
          <p className="mb-3 text-sm font-medium text-yellow-900">¿Notificaste al cliente?</p>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => ejecutar(() => finalizarTrabajo(trabajoId, true, devolverTercerizaciones))}
              disabled={cargando}
              className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
            >
              {cargando ? 'Guardando...' : 'Sí'}
            </button>
            <button
              onClick={() => ejecutar(() => finalizarTrabajo(trabajoId, false, devolverTercerizaciones))}
              disabled={cargando}
              className="rounded-xl bg-yellow-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-yellow-800 disabled:opacity-50"
            >
              No
            </button>
            <button
              onClick={() => setPreguntandoNotificacion(false)}
              disabled={cargando}
              className="rounded-xl border border-slate-200 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
          </div>

          <p className="mt-3 text-xs text-yellow-800">
            Con &quot;Sí&quot; el trabajo queda finalizado, se guarda la fecha de notificación y se genera
            el recibo. Con &quot;No&quot; queda como &quot;Pendiente de notificación&quot; y sigue en la lista de trabajos.
          </p>
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {avisoComprobante && (
        <p className="mt-2 text-sm text-yellow-700">
          ⚠️ El cambio se guardó, pero no se pudo generar el recibo: {avisoComprobante}
        </p>
      )}
    </div>
  )
}