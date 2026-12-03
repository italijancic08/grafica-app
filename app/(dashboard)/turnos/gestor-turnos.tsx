'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  actualizarTurno,
  crearInstalador,
  crearTurno,
  eliminarInstalador,
} from '@/lib/services/trabajos'
import type { EstadoOperativo } from '@/lib/types/trabajo'
import { formatearMoneda, formatearFecha } from '@/lib/utils/formato'
import { turnoFinalizado } from '@/lib/utils/turno-archivado'

type Instalador = {
  id: string
  nombre: string
}

type Turno = {
  id: string
  trabajo_id: string
  fecha: string | null
  hora: string | null
  estado: string
  instalador_id: string | null
  instaladores: {
    id: string
    nombre: string
  } | null
  trabajos: {
    id: string
    numero: string
    descripcion: string
    precio_final: number
    estado_operativo: EstadoOperativo
    clientes: {
      nombre_razon_social: string
      telefono: string | null
    } | null
  }
}

const ESTADOS_TURNO = [
  { valor: 'PENDIENTE', etiqueta: 'Pendiente' },
  { valor: 'CONFIRMADO', etiqueta: 'Confirmado' },
]

type TrabajoDisponible = { id: string; numero: string; descripcion: string; cliente: string }

export default function GestorTurnos({
  turnos,
  instaladores,
  trabajosDisponibles,
}: {
  turnos: Turno[]
  instaladores: Instalador[]
  trabajosDisponibles: TrabajoDisponible[]
}) {
  const router = useRouter()

  const [nuevoInstalador, setNuevoInstalador] = useState('')
  const [guardandoInstalador, setGuardandoInstalador] =
    useState(false)
  const [error, setError] = useState('')
  const [guardandoId, setGuardandoId] = useState('')
  const [creandoTurno, setCreandoTurno] = useState(false)
  const [pestana, setPestana] = useState<'activos' | 'finalizados'>('activos')

  const turnosActivos = turnos.filter((t) => !turnoFinalizado(t.estado, t.trabajos.estado_operativo))
  const turnosFinalizados = turnos
    .filter((t) => turnoFinalizado(t.estado, t.trabajos.estado_operativo))
    .sort((a, b) => `${b.fecha ?? ''}${b.hora ?? ''}`.localeCompare(`${a.fecha ?? ''}${a.hora ?? ''}`))

  async function agregarInstalador(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()
    setError('')
    setGuardandoInstalador(true)

    try {
      const resultado = await crearInstalador(nuevoInstalador)

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      setNuevoInstalador('')
      router.refresh()
    } catch {
      setError('No se pudo agregar el instalador.')
    } finally {
      setGuardandoInstalador(false)
    }
  }

  async function quitarInstalador(instalador: Instalador) {
    if (!window.confirm(`¿Eliminar a ${instalador.nombre}? Los turnos anteriores conservan su nombre.`)) return
    setError('')
    const resultado = await eliminarInstalador(instalador.id)
    if (resultado.error) {
      setError(resultado.error)
      return
    }
    router.refresh()
  }

  async function agregarTurno(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setCreandoTurno(true)
    const formulario = e.currentTarget
    const form = new FormData(formulario)

    try {
      const resultado = await crearTurno({
        trabajo_id: String(form.get('trabajo_id') ?? ''),
        fecha: String(form.get('fecha') ?? ''),
        hora: String(form.get('hora') ?? ''),
        instalador_id: String(form.get('instalador_id') ?? ''),
      })
      if (resultado.error) {
        setError(resultado.error)
        return
      }
      formulario.reset()
      router.refresh()
    } catch {
      setError('No se pudo crear el turno.')
    } finally {
      setCreandoTurno(false)
    }
  }

  async function guardarTurno(
    e: React.FormEvent<HTMLFormElement>,
    turno: Turno
  ) {
    e.preventDefault()
    setError('')
    setGuardandoId(turno.id)

    const form = new FormData(e.currentTarget)

    try {
      const resultado = await actualizarTurno({
        id: turno.id,
        trabajo_id: turno.trabajos.id,
        fecha: String(form.get('fecha') ?? ''),
        hora: String(form.get('hora') ?? ''),
        instalador_id: String(
          form.get('instalador_id') ?? ''
        ),
        estado: String(form.get('estado') ?? turno.estado),
      })

      if (resultado.error) {
        setError(resultado.error)
        return
      }

      router.refresh()
    } catch {
      setError('No se pudieron guardar los cambios del turno.')
    } finally {
      setGuardandoId('')
    }
  }

  return (
    <div className="space-y-6">
      {/* Instaladores */}
      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">
          Instaladores
        </h2>

        <div className="mb-3 flex flex-wrap gap-2">
          {instaladores.map((instalador) => (
            <span
              key={instalador.id}
              className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700"
            >
              {instalador.nombre}
              <button
                type="button"
                onClick={() => quitarInstalador(instalador)}
                aria-label={`Eliminar a ${instalador.nombre}`}
                className="ml-2 text-gray-400 hover:text-red-600"
              >
                ✕
              </button>
            </span>
          ))}

          {instaladores.length === 0 && (
            <p className="text-sm text-gray-500">
              Todavía no hay instaladores cargados.
            </p>
          )}
        </div>

        <form
          onSubmit={agregarInstalador}
          className="flex max-w-lg gap-2"
        >
          <input
            value={nuevoInstalador}
            onChange={(e) => setNuevoInstalador(e.target.value)}
            placeholder="Nombre del instalador"
            className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
            required
          />

          <button
            type="submit"
            disabled={guardandoInstalador}
            className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {guardandoInstalador ? 'Agregando…' : 'Agregar'}
          </button>
        </form>
      </section>

      {/* Nuevo turno */}
      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Nuevo turno</h2>
        <form onSubmit={agregarTurno} className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1.2fr_auto] md:items-end">
          <label className="text-xs text-gray-500">
            Trabajo
            <select name="trabajo_id" required defaultValue="" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-900">
              <option value="" disabled>Elegí un trabajo…</option>
              {trabajosDisponibles.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.numero} · {t.cliente || 'Sin cliente'} · {t.descripcion.slice(0, 40)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-gray-500">
            Fecha
            <input type="date" name="fecha" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-900" />
          </label>
          <label className="text-xs text-gray-500">
            Hora
            <input type="time" name="hora" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-900" />
          </label>
          <label className="text-xs text-gray-500">
            Instalador
            <select name="instalador_id" defaultValue="" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-900">
              <option value="">Sin asignar</option>
              {instaladores.map((i) => (
                <option key={i.id} value={i.id}>{i.nombre}</option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={creandoTurno || trabajosDisponibles.length === 0}
            className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {creandoTurno ? 'Creando…' : 'Crear turno'}
          </button>
        </form>
        {trabajosDisponibles.length === 0 && (
          <p className="mt-2 text-xs text-gray-500">No hay trabajos en curso sin turno.</p>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Listado de turnos */}
      <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <div className="flex gap-2 border-b border-gray-200 px-4 py-3">
          {([
            ['activos', `Activos (${turnosActivos.length})`],
            ['finalizados', `Finalizados (${turnosFinalizados.length})`],
          ] as const).map(([clave, etiqueta]) => (
            <button
              key={clave}
              type="button"
              onClick={() => setPestana(clave)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                pestana === clave ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {etiqueta}
            </button>
          ))}
        </div>

        {pestana === 'finalizados' ? (
          turnosFinalizados.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">Todavía no hay turnos finalizados.</p>
          ) : (
            <div className="divide-y divide-gray-200">
              {turnosFinalizados.map((turno) => (
                <div key={turno.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 p-4 text-sm">
                  <Link href={`/trabajos/${turno.trabajos.id}`} className="font-semibold text-gray-900 hover:underline">
                    {turno.trabajos.numero}
                  </Link>
                  <span className="text-gray-700">{turno.trabajos.clientes?.nombre_razon_social ?? 'Cliente sin nombre'}</span>
                  <span className="text-gray-500">{turno.trabajos.descripcion}</span>
                  <span className="text-gray-500">
                    {turno.fecha ? `${formatearFecha(turno.fecha)}${turno.hora ? ` ${turno.hora.slice(0, 5)}` : ''}` : 'Sin fecha'}
                  </span>
                  <span className="text-gray-500">{turno.instaladores?.nombre ?? 'Sin instalador'}</span>
                  {turno.trabajos.estado_operativo === 'CANCELADO' && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Cancelado</span>
                  )}
                </div>
              ))}
            </div>
          )
        ) : turnosActivos.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            No hay turnos activos. Creá uno arriba, o aparecerán acá los presupuestos
            marcados como trabajos con turno cuando sean aceptados.
          </p>
        ) : (
          <div className="divide-y divide-gray-200">
            {turnosActivos.map((turno) => (
              <form
                key={turno.id}
                onSubmit={(e) => guardarTurno(e, turno)}
                className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto] lg:items-center"
              >
                {/* Cliente y trabajo */}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/trabajos/${turno.trabajos.id}`}
                      className="text-sm font-semibold text-gray-900 hover:underline"
                    >
                      {turno.trabajos.numero}
                    </Link>

                    {turno.trabajos.estado_operativo === 'A_COORDINAR' && (
                      <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">
                        A coordinar
                      </span>
                    )}

                    {turno.trabajos.estado_operativo === 'TURNO_AGENDADO' && (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                        Turno agendado
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-sm text-gray-700">
                    {turno.trabajos.clientes?.nombre_razon_social ??
                      'Cliente sin nombre'}
                  </p>

                  {turno.trabajos.clientes?.telefono && (
                    <p className="mt-1 text-xs text-gray-500">
                      Teléfono: {turno.trabajos.clientes.telefono}
                    </p>
                  )}

                  <p className="mt-2 text-sm text-gray-500">
                    {turno.trabajos.descripcion}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Precio:{' '}
                    {formatearMoneda(
                      turno.trabajos.precio_final
                    )}
                  </p>
                </div>

                {/* Datos del turno y estado del trabajo */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <label className="text-xs text-gray-500">
                    Día
                    <input
                      name="fecha"
                      type="date"
                      defaultValue={turno.fecha ?? ''}
                      className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-800"
                    />
                  </label>

                  <label className="text-xs text-gray-500">
                    Hora
                    <input
                      name="hora"
                      type="time"
                      defaultValue={turno.hora?.slice(0, 5) ?? ''}
                      className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-800"
                    />
                  </label>

                  <label className="text-xs text-gray-500">
                    Instalador
                    <select
                      name="instalador_id"
                      defaultValue={turno.instalador_id ?? ''}
                      className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-800"
                    >
                      <option value="">Sin asignar</option>

                      {instaladores.map((instalador) => (
                        <option
                          key={instalador.id}
                          value={instalador.id}
                        >
                          {instalador.nombre}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs text-gray-500">
                    Estado del turno
                    <select
                      name="estado"
                      defaultValue={turno.estado}
                      className="mt-1 w-full rounded-md border border-gray-300 px-2 py-2 text-sm text-gray-800"
                    >
                      {ESTADOS_TURNO.map((estado) => (
                        <option key={estado.valor} value={estado.valor}>
                          {estado.etiqueta}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Guardar cambios */}
                <button
                  type="submit"
                  disabled={guardandoId === turno.id}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  {guardandoId === turno.id
                    ? 'Guardando…'
                    : 'Guardar'}
                </button>
              </form>
            ))}
          </div>
        )}
      </section>

      <p className="text-xs text-gray-500">
        El turno se marca Pendiente o Confirmado. Cuando el trabajo se finaliza o se
        cancela desde su ficha, el turno pasa solo a Finalizados.
      </p>
    </div>
  )
}
