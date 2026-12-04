import { obtenerEmpresa } from '@/lib/services/empresa'
import {
  obtenerUmbralCajaBaja,
  obtenerValorHora,
} from '@/lib/services/configuracion'

import FormularioEmpresa from './formulario-empresa'
import FormularioUmbral from './formulario-umbral'
import FormularioValorHora from './formulario-valor-hora'
import { redirigirSiNoEsAdministrador } from '@/lib/auth/roles'

export default async function ConfiguracionPage() {
  await redirigirSiNoEsAdministrador()

  const { data: empresa } =
    await obtenerEmpresa()

  const umbralActual =
    await obtenerUmbralCajaBaja()

  const valorHora =
    await obtenerValorHora()

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-1 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
        Configuración
      </h1>

      <p className="mb-6 text-sm text-slate-500">
        Configuración general del sistema,
        empresa, caja y trabajadores.
      </p>

      <FormularioEmpresa
        empresa={empresa ?? null}
      />

      <h2 className="mb-1 mt-8 text-lg font-semibold text-slate-900">
        Fichaje y pagos
      </h2>

      <p className="mb-4 text-sm text-slate-500">
        Configurá cuánto se paga por cada hora
        trabajada.
      </p>

      <FormularioValorHora
        valorActual={valorHora}
      />

      <h2 className="mb-1 mt-8 text-lg font-semibold text-slate-900">
        Alertas de caja
      </h2>

      <FormularioUmbral
        umbralActual={umbralActual}
      />
    </div>
  )
}