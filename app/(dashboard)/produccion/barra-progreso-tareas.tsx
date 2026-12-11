export default function BarraProgresoTareas({
  hechas,
  total,
}: {
  hechas: number
  total: number
}) {
  const porcentaje = total === 0 ? 0 : Math.round((hechas / total) * 100)
  const completo = total > 0 && hechas === total

  return (
    <div className="flex items-center gap-3">
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={hechas}
        aria-label="Avance de producción"
      >
        <div
          className={`h-full rounded-full transition-all ${completo ? 'bg-green-500' : 'bg-navy-700'}`}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
      <span className="shrink-0 text-xs font-medium tabular-nums text-slate-600">
        {hechas} de {total}
      </span>
    </div>
  )
}
