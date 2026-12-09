// Se muestra al instante mientras carga cada pantalla del panel,
// para que la navegación se sienta inmediata.
export default function Cargando() {
  return (
    <div className="animate-pulse p-4 sm:p-6 lg:p-8" aria-busy="true" aria-live="polite">
      <div className="mb-6 h-8 w-56 rounded-lg bg-slate-200" />
      <div className="mb-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3">
        <div className="h-24 rounded-2xl bg-slate-200/70" />
        <div className="h-24 rounded-2xl bg-slate-200/70" />
        <div className="h-24 rounded-2xl bg-slate-200/70" />
      </div>
      <div className="space-y-2 rounded-2xl bg-white p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-9 rounded-lg bg-slate-100" />
        ))}
      </div>
      <span className="sr-only">Cargando…</span>
    </div>
  )
}
