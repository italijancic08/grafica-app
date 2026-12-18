'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  descartarAvisoCorte,
  ficharEntrada,
  ficharSalidaTrasCorte,
  solicitarFichajeFueraDeHorario,
} from '@/lib/services/fichaje'
import { cerrarSesion } from '@/lib/services/auth'
import { formatearDuracion } from '@/lib/utils/duracion'
import { formatearMoneda } from '@/lib/utils/formato'
import DialogoControlCaja from './fichaje/dialogo-control-caja'

type ResumenCaja = { sistema: number | null; real: number; diferencia: number | null }

type Estado = {
  usuario: { nombre: string }
  avisoCorte: { id: string; salida: string } | null
  solicitud: { estado: 'PENDIENTE' | 'APROBADA'; motivo: string; minutos: number | null } | null
  turnoActual: { etiqueta: string; fin: string } | null
  cajaBloqueada: boolean
}

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

// Pantalla exclusiva para empleados: sin fichaje de entrada no se puede usar el sistema.
export default function PantallaFichaje({ estado }: { estado: Estado }) {
  const router = useRouter()
  const [dialogo, setDialogo] = useState<'entrada' | 'salida' | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState(estado.avisoCorte)
  const [pidiendo, setPidiendo] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [resultado, setResultado] = useState<{ auditoria: boolean; caja: boolean; control: ResumenCaja | null } | null>(null)

  async function entrada(coincide: boolean, montoReal?: number) {
    setProcesando(true)
    setError(null)
    try {
      const r = await ficharEntrada({ cajaCoincide: coincide, montoReal })
      setDialogo(null)
      if (r.error) {
        setError(r.error)
        return
      }
      if (r.sujetoAAuditoria || r.cajaPendiente) {
        setResultado({ auditoria: Boolean(r.sujetoAAuditoria), caja: Boolean(r.cajaPendiente), control: r.controlCaja ?? null })
      } else {
        router.refresh()
      }
    } finally {
      setProcesando(false)
    }
  }

  async function salidaTrasCorte(coincide: boolean, montoReal?: number) {
    setProcesando(true)
    setError(null)
    try {
      const r = await ficharSalidaTrasCorte({ cajaCoincide: coincide, montoReal })
      setDialogo(null)
      if (r.error) {
        setError(r.error)
        return
      }
      setAviso(null)
      if (r.cajaPendiente) setResultado({ auditoria: false, caja: true, control: r.controlCaja ?? null })
      else router.refresh()
    } finally {
      setProcesando(false)
    }
  }

  async function pedirAutorizacion() {
    setProcesando(true)
    setError(null)
    try {
      const r = await solicitarFichajeFueraDeHorario(motivo)
      if (r.error) setError(r.error)
      else router.refresh()
    } finally {
      setProcesando(false)
    }
  }

  async function entendiAviso() {
    await descartarAvisoCorte()
    setAviso(null)
  }

  // Corte automático sin nada en curso: se ofrece fichar la salida o pedir tiempo extra
  const mostrarPanelCorte =
    Boolean(aviso) &&
    !resultado &&
    !pidiendo &&
    !estado.turnoActual &&
    estado.solicitud?.estado !== 'PENDIENTE' &&
    estado.solicitud?.estado !== 'APROBADA'

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white bg-white p-6 shadow-xl">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Fichaje de entrada y salida de personal</h1>
        <p className="mt-1 text-sm text-slate-500">Hola, {estado.usuario.nombre}.</p>

        {aviso && !mostrarPanelCorte && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-semibold">Tu fichaje se cortó automáticamente a las {hora(aviso.salida)}.</p>
            <button type="button" onClick={entendiAviso} className="mt-2 text-xs font-medium underline">
              Entendido
            </button>
          </div>
        )}

        {resultado ? (
          <div className="mt-5 space-y-3">
            {resultado.auditoria && (
              <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                Fichaje fuera de horario: sujeto a auditoría.
              </p>
            )}
            {resultado.caja && (
              <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
                <p>La caja no coincide: la carga de dinero queda inhabilitada hasta que un administrador la autorice.</p>
                {resultado.control && (
                  <div className="mt-2 space-y-0.5 border-t border-red-200 pt-2 text-slate-800">
                    {resultado.control.sistema !== null && (
                      <p>Según el sistema: <strong>{formatearMoneda(resultado.control.sistema)}</strong></p>
                    )}
                    <p>Monto real: <strong>{formatearMoneda(resultado.control.real)}</strong></p>
                    {resultado.control.diferencia !== null && (
                      <p>
                        {resultado.control.diferencia < 0 ? 'Falta' : 'Sobra'}:{' '}
                        <strong className={resultado.control.diferencia < 0 ? 'text-red-700' : 'text-amber-700'}>
                          {formatearMoneda(Math.abs(resultado.control.diferencia))}
                        </strong>
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => router.refresh()}
              className="w-full rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-700 transition-colors"
            >
              Continuar
            </button>
          </div>
        ) : estado.solicitud?.estado === 'PENDIENTE' ? (
          <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            Tu pedido para fichar fuera de horario está esperando la autorización de un administrador.
            Cuando lo apruebe, volvé a entrar a esta pantalla.
          </p>
        ) : estado.turnoActual || estado.solicitud?.estado === 'APROBADA' ? (
          <div className="mt-5">
            {estado.solicitud?.estado === 'APROBADA' && !estado.turnoActual && (
              <p className="mb-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                Un administrador autorizó {formatearDuracion(estado.solicitud.minutos ?? 0)} de tiempo extra. Corre desde
                que marcás la entrada, se corta solo al cumplirse y queda sujeto a auditoría.
              </p>
            )}
            <button
              type="button"
              onClick={() => setDialogo('entrada')}
              disabled={procesando}
              className="w-full rounded-xl bg-green-600 px-4 py-4 text-base font-semibold text-white hover:bg-green-700 disabled:opacity-50"
            >
              Marcar entrada
            </button>
            {estado.turnoActual && (
              <p className="mt-2 text-xs text-slate-500">
                Turno {estado.turnoActual.etiqueta}: el fichaje se corta solo a las {hora(estado.turnoActual.fin)}.
              </p>
            )}
          </div>
        ) : mostrarPanelCorte && aviso ? (
          <div className="mt-5">
            <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
              Corte automático: tu fichaje se cortó a las {hora(aviso.salida)}.
            </p>
            <button
              type="button"
              onClick={() => setDialogo('salida')}
              disabled={procesando}
              className="mt-4 w-full rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
            >
              Fichar salida
            </button>
            <button
              type="button"
              onClick={() => setPidiendo(true)}
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Solicitar tiempo extra
            </button>
            <p className="mt-2 text-xs text-slate-500">
              Al fichar la salida se hace el control de caja. El tiempo extra necesita la autorización de un administrador.
            </p>
          </div>
        ) : pidiendo ? (
          <div className="mt-5">
            <label className="block text-sm font-medium text-slate-700">
              Motivo por el cual necesitás fichar fuera de horario
            </label>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={300}
              rows={3}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10"
            />
            <p className="mt-1 text-xs text-slate-500">Un administrador tiene que autorizarlo. Queda sujeto a auditoría.</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={pedirAutorizacion}
                disabled={procesando || motivo.trim().length < 5}
                className="flex-1 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 transition-colors"
              >
                {procesando ? 'Enviando…' : 'Enviar pedido'}
              </button>
              <button type="button" onClick={() => setPidiendo(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-700 bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/10">
                Volver
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <p className="text-sm text-slate-700">
              Estás fuera del horario de fichaje (9 a 12 y 17 a 20). Para usar el sistema
              hace falta que un administrador lo autorice.
            </p>
            <button
              type="button"
              onClick={() => setPidiendo(true)}
              className="mt-3 w-full rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-700 transition-colors"
            >
              Fichar fuera de horario
            </button>
          </div>
        )}

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <form action={cerrarSesion} className="mt-6 border-t border-slate-100 pt-4 text-center">
          <button type="submit" className="text-sm text-slate-500 hover:text-slate-700">
            Cerrar sesión
          </button>
        </form>
      </div>

      {dialogo && (
        <DialogoControlCaja
          momento={dialogo}
          procesando={procesando}
          onResponder={dialogo === 'salida' ? salidaTrasCorte : entrada}
          onCancelar={() => setDialogo(null)}
        />
      )}
    </div>
  )
}
