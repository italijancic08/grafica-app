// Aviso antes de finalizar un trabajo con tercerizaciones que no volvieron.
export default function AvisoTercerizaciones({
  onConfirmar,
  onCancelar,
}: {
  onConfirmar: () => void
  onCancelar: () => void
}) {
  return (
    <div role="alert" className="rounded-xl border border-orange-300 bg-orange-50 p-4">
      <p className="text-sm font-medium text-orange-900">Hay tercerizaciones en curso, ¿finalizar?</p>
      <p className="mb-3 mt-1 text-xs text-orange-800">
        Si finalizás, se marcan automáticamente como devueltas con fecha de hoy.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onConfirmar}
          className="rounded-xl bg-navy-900 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-navy-700"
        >
          Sí
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}
