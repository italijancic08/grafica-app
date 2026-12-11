import { notFound } from 'next/navigation'
import { obtenerTrabajo } from '@/lib/services/trabajos'
import { listarClientes } from '@/lib/services/clientes'
import { listarEmpresasClientes } from '@/lib/services/empresas-clientes'
import { listarPagosDeTrabajo } from '@/lib/services/pagos'
import { listarTercerizacionesDeTrabajo } from '@/lib/services/tercerizaciones'
import { listarComprobantesDeTrabajo } from '@/lib/services/facturas'
import { ETIQUETAS_ESTADO_OPERATIVO, ETIQUETAS_ESTADO_FINANCIERO } from '@/lib/types/trabajo'
import { formatearMoneda, formatearFecha } from '@/lib/utils/formato'
import CambiarEstado from './cambiar-estado'
import MuestraEnviada from './muestra-enviada'
import FotosTrabajo from './fotos-trabajo'
import { listarFotosDeTrabajo } from '@/lib/services/fotos-trabajo'
import { listarTareasDeTrabajo } from '@/lib/services/tareas-trabajo'
import SeccionProduccion from './seccion-produccion'
import { etiquetaEstadoPresupuesto } from '@/lib/utils/estado-presupuesto'
import SeccionPagos from './pagos'
import SeccionTercerizacion from './tercerizar'
import EditarTrabajo from './editar-trabajo'
import SeccionComprobantes from './comprobantes'
import AccionesPresupuesto from './acciones-presupuesto'
import { listarMesesCerrados } from '@/lib/services/caja-mensual'
import { createClient } from '@/lib/supabase/server'
import { esAdministrador } from '@/lib/auth/roles'


export default async function DetalleTrabajoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { data: t, error } = await obtenerTrabajo(id)

  if (error || !t) notFound()


const esPresupuesto = t.estado_operativo === 'PRESUPUESTO'
const esRechazado = t.estado_operativo === 'RECHAZADO'
const esTrabajo = !esPresupuesto && !esRechazado

// Todas las consultas de la ficha salen en paralelo (antes eran ~9 viajes
// a la base de datos uno detrás del otro).
const vacio = { data: [] as never[] }
const consultarGratis = async () => {
  if (!esPresupuesto) return false
  const supabase = await createClient()
  const { data: autorizado, error: errorAutorizacion } =
    await supabase.rpc('cliente_puede_recibir_gratis', {
      p_cliente_id: t.cliente_id,
      p_empresa_id: t.empresa_cliente_id ?? null,
    })

  if (errorAutorizacion) {
    console.error(
      'Error al consultar autorización de trabajos gratuitos:',
      errorAutorizacion.message
    )
  }
  return !errorAutorizacion && autorizado === true
}

const [
  permiteTrabajosGratis,
  { data: clientes },
  { data: empresas },
  { data: pagos },
  { data: tercerizaciones },
  administrador,
  { data: mesesCerrados },
  { data: comprobantes },
  { data: fotos },
  { data: tareas },
] = await Promise.all([
  consultarGratis(),
  // La lista de clientes solo hace falta para poder cambiar el cliente de un presupuesto
  esPresupuesto ? listarClientes() : Promise.resolve(vacio),
  listarEmpresasClientes(),
  // Pagos, tercerizaciones y comprobantes solo existen una vez aceptado el trabajo
  esTrabajo ? listarPagosDeTrabajo(id) : Promise.resolve(vacio),
  esTrabajo ? listarTercerizacionesDeTrabajo(id) : Promise.resolve(vacio),
  esAdministrador(),
  esTrabajo ? listarMesesCerrados() : Promise.resolve(vacio),
  esTrabajo ? listarComprobantesDeTrabajo(id) : Promise.resolve(vacio),
  listarFotosDeTrabajo(id),
  esRechazado ? Promise.resolve(vacio) : listarTareasDeTrabajo(id),
])
  const trabajoCerrado = ['FINALIZADO', 'RETIRADO', 'CANCELADO'].includes(t.estado_operativo)

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-1 flex items-center gap-3">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">{t.numero}</h1>
        {esPresupuesto && (
          <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">
            {etiquetaEstadoPresupuesto(t.fecha_envio_presupuesto)}
          </span>
        )}
        {esRechazado && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
            Rechazado
          </span>
        )}
      </div>
      <p className="mb-6 text-sm text-slate-500">
        {t.clientes
          ? `${t.clientes.nombre_razon_social} · ${t.clientes.telefono ?? ''}`
          : t.empresas_clientes?.nombre}
        {t.clientes && t.empresas_clientes && ` · Por parte de ${t.empresas_clientes.nombre}`}
      </p>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
          <p className="text-xs text-slate-500">Estado</p>
          <p className="text-lg font-semibold">{esPresupuesto ? etiquetaEstadoPresupuesto(t.fecha_envio_presupuesto) : ETIQUETAS_ESTADO_OPERATIVO[t.estado_operativo as keyof typeof ETIQUETAS_ESTADO_OPERATIVO]}</p>
        </div>
        {esTrabajo && (
          <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
            <p className="text-xs text-slate-500">Estado de pago</p>
            <p className="text-lg font-semibold">{ETIQUETAS_ESTADO_FINANCIERO[t.estado_financiero as keyof typeof ETIQUETAS_ESTADO_FINANCIERO]}</p>
          </div>
        )}
        <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
          <p className="text-xs text-slate-500">
            Precio
            {t.descuento_tipo && (
              <span className="ml-1 font-medium text-green-700">
                · {t.descuento_tipo === 'PORCENTAJE' ? `${t.descuento_valor}% off` : `−${formatearMoneda(t.descuento_valor)}`}
              </span>
            )}
          </p>
          <p className="text-lg font-semibold">
            
{t.precio_final > 0 || esTrabajo || permiteTrabajosGratis
  ? formatearMoneda(t.precio_final)
  : 'Sin definir'}

          </p>
        </div>
        {esTrabajo && (
          <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
            <p className="text-xs text-slate-500">Saldo</p>
            <p className={`text-lg font-semibold ${t.saldo > 0 ? 'text-red-600' : ''}`}>
              {formatearMoneda(t.saldo)}
            </p>
          </div>
        )}
      </div>

      <EditarTrabajo
        trabajoId={t.id}
        estado={t.estado_operativo}
        clienteId={t.cliente_id}
        clientes={clientes ?? []}
        empresaClienteId={t.empresa_cliente_id ?? null}
        empresas={empresas ?? []}
        descripcion={t.descripcion}
        rubro={t.rubro}
        fechaMaxima={t.fecha_maxima}
        precioFinal={t.precio_final}
        precioBase={t.precio_base ?? t.precio_final}
        descuentoTipo={t.descuento_tipo ?? null}
        descuentoValor={t.descuento_valor ?? 0}
        anchoCm={t.ancho_cm ?? null}
        largoCm={t.largo_cm ?? null}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <div>
          <span className="text-slate-500">{esTrabajo ? 'Fecha de entrada:' : 'Fecha del presupuesto:'}</span>{' '}
          {formatearFecha(t.fecha_entrada)}
        </div>
        <div><span className="text-slate-500">Plazo de entrega:</span> {formatearFecha(t.fecha_maxima)}</div>
        {esTrabajo && (
          <>
            <div><span className="text-slate-500">Fecha de finalización:</span> {formatearFecha(t.fecha_finalizacion)}</div>
            <div><span className="text-slate-500">Fecha de notificación:</span> {formatearFecha(t.fecha_notificacion ?? null)}</div>
            {t.fecha_retiro && (
              <div><span className="text-slate-500">Fecha de retiro:</span> {formatearFecha(t.fecha_retiro)}</div>
            )}
          </>
        )}
      </div>

      <FotosTrabajo
        trabajoId={t.id}
        fotos={fotos ?? []}
        editable={!esRechazado && !['FINALIZADO', 'RETIRADO', 'CANCELADO'].includes(t.estado_operativo)}
      />

      {!esRechazado && (
        <div className="mb-6">
          <SeccionProduccion
            trabajoId={t.id}
            tareas={tareas ?? []}
            rubro={t.rubro ?? null}
            esPresupuesto={esPresupuesto}
            editable={!trabajoCerrado}
            puedeFinalizar={esTrabajo && !trabajoCerrado && t.estado_operativo !== 'PENDIENTE_NOTIFICACION'}
          />
        </div>
      )}

      {esPresupuesto && (
        <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
          
<AccionesPresupuesto
  trabajoId={t.id}
  precioFinal={t.precio_final}
  tieneRubro={!!t.rubro}
  permiteTrabajosGratis={permiteTrabajosGratis}
  fechaEnvio={t.fecha_envio_presupuesto ?? null}
/>

        </div>
      )}

      {esRechazado && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Este presupuesto fue rechazado y se descartó. Ya no admite cambios.
        </div>
      )}

      {esTrabajo && (
        <>
          <div className="mb-6">
            <MuestraEnviada
              trabajoId={t.id}
              fechaMuestra={t.fecha_muestra_enviada ?? null}
              editable={!['FINALIZADO', 'RETIRADO', 'CANCELADO'].includes(t.estado_operativo)}
            />
          </div>

          <div className="mb-6">
            <SeccionPagos
              trabajoId={t.id}
              clienteId={t.cliente_id}
              saldo={t.saldo}
              pagos={pagos ?? []}
              mesesCerrados={mesesCerrados ?? []}
              administrador={administrador}
            />
          </div>

          <div className="mb-6">
            <SeccionTercerizacion trabajoId={t.id} tercerizaciones={tercerizaciones ?? []} />
          </div>

          <SeccionComprobantes comprobantes={comprobantes ?? []} />

          <div className="rounded-2xl border border-white p-4 tarjeta-panel bg-white">
            <CambiarEstado trabajoId={t.id} estadoActual={t.estado_operativo} requiereTurno={!!t.requiere_turno} />
          </div>
        </>
      )}
    </div>
  )
}