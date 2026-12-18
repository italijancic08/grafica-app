import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { validarTokenAutorizacion } from '@/lib/services/tokens-autorizacion'
import { formatearFechaHora, formatearMoneda } from '@/lib/utils/formato'
import { ETIQUETAS_MEDIO_PAGO } from '@/lib/types/pago'
import AccionesEnlace from './acciones-enlace'

// Página privada por enlace: sin indexar, sin enviar el enlace como "referrer"
// y sin guardarla en caché.
export const metadata: Metadata = {
  title: 'Autorizar pedido',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}
export const dynamic = 'force-dynamic'

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">{children}</div>
    </div>
  )
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm">
      <span className="text-slate-500">{etiqueta}</span>
      <span className="text-right font-medium text-slate-900">{valor}</span>
    </div>
  )
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Marco>
      <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900">{titulo}</h1>
      <p className="mt-4 text-sm text-slate-600">{texto}</p>
    </Marco>
  )
}

export default async function AutorizarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const validacion = await validarTokenAutorizacion(token)

  if (!validacion.ok) {
    if (validacion.motivo === 'vencido') {
      return (
        <Aviso
          titulo="Enlace vencido"
          texto="Pasó 1 hora desde que abriste el enlace. Volvé a tocar el botón del mail para generar otro, o resolvé el pedido desde la sección Autorizaciones."
        />
      )
    }
    if (validacion.motivo === 'usado') {
      return <Aviso titulo="Pedido ya resuelto" texto="Este pedido ya fue autorizado o rechazado, o el enlace ya se usó." />
    }
    return <Aviso titulo="Enlace no válido" texto="Revisá que hayas abierto el enlace completo del mail." />
  }

  const { tipo, entidadId } = validacion.token
  const db = createAdminClient()

  if (tipo === 'retiro') {
    const { data: s } = await db
      .from('solicitudes_retiro')
      .select('solicitante_nombre, monto, concepto, medio_pago, creado_en, estado')
      .eq('id', entidadId)
      .maybeSingle()
    if (!s || s.estado !== 'PENDIENTE') {
      return <Aviso titulo="Pedido ya resuelto" texto="Este retiro ya fue autorizado o rechazado." />
    }
    return (
      <Marco>
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900">Retiro de dinero</h1>
        <p className="mt-1 text-sm text-slate-500">Un empleado pide autorización para este retiro.</p>
        <div className="mt-4">
          <Fila etiqueta="Empleado" valor={s.solicitante_nombre} />
          <Fila etiqueta="Monto" valor={formatearMoneda(s.monto)} />
          <Fila etiqueta="Concepto" valor={s.concepto} />
          <Fila
            etiqueta="Forma"
            valor={ETIQUETAS_MEDIO_PAGO[s.medio_pago as keyof typeof ETIQUETAS_MEDIO_PAGO] ?? s.medio_pago}
          />
          <Fila etiqueta="Pedido" valor={formatearFechaHora(s.creado_en)} />
        </div>
        <AccionesEnlace token={token} tipo="retiro" />
      </Marco>
    )
  }

  if (tipo === 'fichaje') {
    const { data: s } = await db
      .from('solicitudes_fichaje_extra')
      .select('usuario_nombre, motivo, creado_en, estado')
      .eq('id', entidadId)
      .maybeSingle()
    if (!s || s.estado !== 'PENDIENTE') {
      return <Aviso titulo="Pedido ya resuelto" texto="Este pedido de fichaje ya fue autorizado o rechazado." />
    }
    return (
      <Marco>
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900">Fichaje fuera de horario</h1>
        <p className="mt-1 text-sm text-slate-500">Un empleado pide tiempo extra para fichar.</p>
        <div className="mt-4">
          <Fila etiqueta="Empleado" valor={s.usuario_nombre} />
          <Fila etiqueta="Motivo" valor={s.motivo} />
          <Fila etiqueta="Pedido" valor={formatearFechaHora(s.creado_en)} />
        </div>
        <AccionesEnlace token={token} tipo="fichaje" />
      </Marco>
    )
  }

  // Caja inhabilitada
  let { data: c } = await db
    .from('controles_caja')
    .select('usuario_nombre, momento, creado_en, estado, monto_sistema, monto_real')
    .eq('id', entidadId)
    .maybeSingle()
  if (!c) {
    // Si la migración 0057 todavía no se aplicó, se muestra sin los montos.
    const { data: basico } = await db
      .from('controles_caja')
      .select('usuario_nombre, momento, creado_en, estado')
      .eq('id', entidadId)
      .maybeSingle()
    c = basico ? { ...basico, monto_sistema: null, monto_real: null } : null
  }
  if (!c || c.estado !== 'PENDIENTE') {
    return <Aviso titulo="Pedido ya resuelto" texto="Esta caja ya fue autorizada." />
  }
  const tieneMontos = c.monto_sistema !== null && c.monto_real !== null
  const diferencia = tieneMontos ? Number(c.monto_real) - Number(c.monto_sistema) : 0
  return (
    <Marco>
      <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900">Caja inhabilitada</h1>
      <p className="mt-1 text-sm text-slate-500">
        La caja no coincidió al fichar la {c.momento === 'ENTRADA' ? 'entrada' : 'salida'}. Mientras no la autorices, no se puede cargar dinero.
      </p>
      <div className="mt-4">
        <Fila etiqueta="Empleado" valor={c.usuario_nombre} />
        <Fila etiqueta="Fecha" valor={formatearFechaHora(c.creado_en)} />
        {tieneMontos && (
          <>
            <Fila etiqueta="Monto según el sistema" valor={formatearMoneda(Number(c.monto_sistema))} />
            <Fila etiqueta="Monto real contado" valor={formatearMoneda(Number(c.monto_real))} />
            <Fila
              etiqueta={diferencia < 0 ? 'Falta' : 'Sobra'}
              valor={
                <span className={diferencia < 0 ? 'text-red-600' : 'text-amber-600'}>
                  {formatearMoneda(Math.abs(diferencia))}
                </span>
              }
            />
          </>
        )}
      </div>
      <AccionesEnlace token={token} tipo="caja" />
    </Marco>
  )
}
