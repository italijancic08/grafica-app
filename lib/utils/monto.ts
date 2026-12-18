// Convierte lo que escribe una persona ("10000", "10.000", "10.000,50", "$ 10000,5")
// en un número. Devuelve null si no es un monto válido (>= 0).
export function parsearMonto(texto: string): number | null {
  let t = texto.replace(/[\s$]/g, '')
  if (!t) return null

  if (t.includes(',')) {
    // Formato argentino: el punto separa miles y la coma los decimales
    t = t.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    // "10.000" o "1.250.000": son miles
    t = t.replace(/\./g, '')
  }

  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) && n <= 1_000_000_000 ? n : null
}
