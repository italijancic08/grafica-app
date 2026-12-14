'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { finalizarTrabajo } from '@/lib/services/trabajos'
import { contarTercerizacionesEnCurso } from '@/lib/services/tercerizaciones'
import AvisoTercerizaciones from '../trabajos/[id]/aviso-tercerizaciones'

// Botón que aparece cuando todas las tareas están hechas.
export default function FinalizarDesdeTareas({ trabajoId }: { trabajoId: string }) {
  const router = useRouter()
  const [preguntando, setPreguntando] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [avisandoTercerizaciones, setAvisandoTercerizaciones] = useState(false)
  const [devolverTercerizaciones, setDevolverTercerizaciones] = useState(false)

  async function empezarFinalizacion() {
    setError(null)
    setDevolverTercerizaciones(false)
    setCargando(true)
    try {
      const resultado = await contarTercerizacionesEnCurso(trabajoId)
      if (resultado.error !== undefined) setError(resultado.error)
      else if (resultado.cantidad > 0) setAvisandoTercerizaciones(true)
      else setPreguntando(true)
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  async function finalizar(notificado: boolean) {
    setError(null)
    setCargando(true)
    try {
      const resultado = await finalizarTrabajo(trabajoId, notificado, devolverTercerizaciones)
      if (resultado.error) setError(resultado.error)
      else router.refresh()
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error inesperado.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="mt-3">
      {avisandoTercerizaciones ? (
        <AvisoTercerizaciones
          onConfirmar={() => {
            setAvisandoTercerizaciones(false)
            setDevolverTercerizaciones(true)
            setPreguntando(true)
          }}
          onCancelar={() => setAvisandoTercerizaciones(false)}
        />
      ) : !preguntando ? (
        <button
          type="button"
          disabled={cargando}
          onClick={empezarFinalizacion}
          className="w-full rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
        >
          Pasar a finalizado
        </button>
      ) : (
        <div className="rounded-xl border border-yellow-300 bg-yellow-50 p-3">
          <p className="mb-2 text-sm font-medium text-yellow-900">¿Notificaste al cliente?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={cargando} onClick={() => finalizar(true)} className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50">
              {cargando ? 'Guardando...' : 'Sí'}
            </button>
            <button type="button" disabled={cargando} onClick={() => finalizar(false)} className="rounded-xl bg-yellow-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-yellow-800 disabled:opacity-50">
              No
            </button>
            <button type="button" disabled={cargando} onClick={() => setPreguntando(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-50">
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
