// Latido de actividad: el middleware renueva la cookie de última actividad
// en cada llamada a esta ruta (ver middleware.ts).
export async function POST() {
  return new Response(null, { status: 204 })
}
