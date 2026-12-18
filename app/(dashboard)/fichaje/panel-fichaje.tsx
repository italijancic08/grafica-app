'use client'

import { useEffect, useState } from 'react'
import {
  ficharEntrada,
  ficharSalida,
  obtenerFichajeAbierto,
} from '@/lib/services/fichaje'
import { formatearFechaHoraArgentina } from '@/lib/utils/semana-fichaje'
import { formatearMoneda } from '@/lib/utils/formato'
import DialogoControlCaja from './dialogo-control-caja'

type ResumenCaja = { sistema: number | null; real: number; diferencia: number | null }

function textoDiferencia(c: ResumenCaja | null | undefined) {
  if (!c) return ''
  let t = ` Monto real: ${formatearMoneda(c.real)}.`
  if (c.sistema !== null && c.diferencia !== null) {
    t += ` Según el sistema: ${formatearMoneda(c.sistema)}. ${c.diferencia < 0 ? 'Falta' : 'Sobra'}: ${formatearMoneda(Math.abs(c.diferencia))}.`
  }
  return t
}

export default function PanelFichaje() {
  const [abierto, setAbierto] =
    useState<any>(null)

  const [cargando, setCargando] =
    useState(true)

  const [procesando, setProcesando] =
    useState(false)

  const [error, setError] =
    useState<string | null>(null)

  const [mensaje, setMensaje] =
    useState<string | null>(null)

  const [dialogo, setDialogo] =
    useState<'entrada' | 'salida' | null>(null)

  async function cargarEstado() {
    const resultado =
      await obtenerFichajeAbierto()

    if (resultado.error) {
      setError(resultado.error)
    } else {
      setAbierto(resultado.data ?? null)
    }

    setCargando(false)
  }

  useEffect(() => {
    cargarEstado()
  }, [])

  async function entrada(coincide: boolean, montoReal?: number) {
    setProcesando(true)
    setError(null)
    setMensaje(null)

    try {
      const resultado =
        await ficharEntrada({ cajaCoincide: coincide, montoReal })

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      setMensaje(
        'Entrada registrada correctamente.' +
          (resultado.sujetoAAuditoria ? ' Fichaje fuera de horario: sujeto a auditoría.' : '') +
          (resultado.cajaPendiente
            ? ' La caja no coincide: la carga de dinero queda inhabilitada hasta que un administrador la autorice.' +
              textoDiferencia(resultado.controlCaja)
            : '')
      )

      await cargarEstado()
    } finally {
      setProcesando(false)
    }
  }

  async function salida(coincide: boolean, montoReal?: number) {
    setProcesando(true)
    setError(null)
    setMensaje(null)

    try {
      const resultado =
        await ficharSalida({ cajaCoincide: coincide, montoReal })

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      setMensaje(
        'Salida registrada correctamente.' +
          (resultado.cajaPendiente
            ? ' La caja no coincide: la carga de dinero queda inhabilitada hasta que un administrador la autorice.' +
              textoDiferencia(resultado.controlCaja)
            : '')
      )

      await cargarEstado()
    } finally {
      setProcesando(false)
    }
  }

  if (cargando) {
    return (
      <div className="mt-6 rounded-2xl border border-white bg-white p-6 tarjeta-panel">
        <p className="text-sm text-slate-500">
          Cargando fichaje...
        </p>
      </div>
    )
  }

  return (
    <div className="mt-6 rounded-2xl border border-white bg-white p-6 tarjeta-panel">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm text-slate-500">
            Estado actual
          </p>

          {abierto ? (
            <>
              <p className="mt-1 text-lg font-semibold text-green-700">
                Jornada en curso
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Entrada registrada:{' '}
                {formatearFechaHoraArgentina(abierto.entrada)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                Sin jornada activa
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Todavía no registraste tu entrada.
              </p>
            </>
          )}
        </div>

        <div className="flex gap-3">
          {!abierto ? (
            <button
              type="button"
              onClick={() => setDialogo('entrada')}
              disabled={procesando}
              className="rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
            >
              {procesando
                ? 'Registrando...'
                : 'Fichar entrada'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDialogo('salida')}
              disabled={procesando}
              className="rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {procesando
                ? 'Registrando...'
                : 'Fichar salida'}
            </button>
          )}
        </div>
      </div>

      {dialogo && (
        <DialogoControlCaja
          momento={dialogo}
          procesando={procesando}
          onResponder={async (coincide, montoReal) => {
            const cual = dialogo
            setDialogo(null)
            if (cual === 'entrada') await entrada(coincide, montoReal)
            else await salida(coincide, montoReal)
          }}
          onCancelar={() => setDialogo(null)}
        />
      )}

      {mensaje && (
        <p className="mt-4 text-sm text-green-600">
          {mensaje}
        </p>
      )}

      {error && (
        <p className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}