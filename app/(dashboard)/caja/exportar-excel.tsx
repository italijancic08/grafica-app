'use client'

import { generarYDescargarExcelCaja } from '@/lib/utils/excel-caja'
import type { MovimientoCaja } from '@/lib/types/caja'

export default function ExportarExcel({
  movimientos,
  mesFiltro,
  totalIngresos,
  totalEgresos,
  cajaFisica,
}: {
  movimientos: MovimientoCaja[]
  mesFiltro: string
  totalIngresos: number
  totalEgresos: number
  cajaFisica: number
}) {
  function handleExportar() {
    void generarYDescargarExcelCaja(movimientos, mesFiltro, { totalIngresos, totalEgresos, cajaFisica })
  }

  return (
    <button
      onClick={handleExportar}
      disabled={movimientos.length === 0}
      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
    >
      Descargar Excel
    </button>
  )
}