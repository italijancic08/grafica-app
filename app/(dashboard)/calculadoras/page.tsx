import { listarMateriales } from '@/lib/services/materiales'
import SelectorCalculadoras from './selector-calculadoras'

export default async function CalculadorasPage() {
  const { data: materiales } = await listarMateriales()

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-6 border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Calculadoras</h1>
      <SelectorCalculadoras materiales={materiales ?? []} />
    </div>
  )
}