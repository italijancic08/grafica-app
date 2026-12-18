import { type NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// La sesión expira tras 3 horas sin actividad.
const COOKIE_ACTIVIDAD = 'ultima_actividad'
const LIMITE_INACTIVIDAD_MS = 3 * 60 * 60 * 1000

export async function middleware(request: NextRequest) {
  // Las tareas programadas (/api/cron/*) no tienen sesión de usuario: cada ruta
  // se protege con su propio secreto (CRON_SECRET), así que no se redirigen al login.
  if (request.nextUrl.pathname.startsWith('/api/cron/')) {
    return NextResponse.next()
  }

  // La pantalla de producción (monitor del taller) no usa sesión: se protege con
  // el token PANTALLA_TOKEN, así no la afecta el cierre por inactividad.
  if (
    request.nextUrl.pathname === '/pantalla' ||
    request.nextUrl.pathname.startsWith('/api/pantalla')
  ) {
    return NextResponse.next()
  }

  // Autorización desde el mail: el administrador entra con un enlace único que
  // vence (no requiere iniciar sesión). El token se valida en la propia página.
  if (request.nextUrl.pathname.startsWith('/autorizar/')) {
    return NextResponse.next()
  }

  let response = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getClaims() valida el JWT localmente (sin viaje de red a Supabase en cada
  // request) y renueva el token si está por vencer. Las páginas y acciones
  // siguen verificando el usuario con getUser() cuando necesitan datos sensibles.
  const { data: claimsData } = await supabase.auth.getClaims()
  const user = claimsData?.claims?.sub ? { id: claimsData.claims.sub } : null

  const esRutaLogin = request.nextUrl.pathname.startsWith('/login')

  // Expiración por inactividad: si pasaron más de 3 horas desde la última
  // actividad registrada, se cierra la sesión.
  const ahora = Date.now()
  const ultima = Number(request.cookies.get(COOKIE_ACTIVIDAD)?.value)
  if (user && Number.isFinite(ultima) && ultima > 0 && ahora - ultima > LIMITE_INACTIVIDAD_MS) {
    await supabase.auth.signOut()
    let destino = response
    if (!esRutaLogin) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.search = '?motivo=inactividad'
      destino = NextResponse.redirect(url)
      response.cookies.getAll().forEach((c) => destino.cookies.set(c))
    }
    destino.cookies.delete(COOKIE_ACTIVIDAD)
    return destino
  }

  // Sin sesión no tiene sentido conservar la marca de actividad. Si quedaba una
  // marca vieja (por ejemplo, tras un cierre por inactividad hecho desde el
  // navegador, que no puede borrar esta cookie), el siguiente inicio de sesión
  // se tomaba como "inactivo" y volvía al login en bucle. Se borra acá, al
  // pasar por /login, antes de que la persona vuelva a ingresar.
  if (!user && request.cookies.has(COOKIE_ACTIVIDAD)) {
    request.cookies.delete(COOKIE_ACTIVIDAD)
    response.cookies.delete(COOKIE_ACTIVIDAD)
  }

  // Si no hay usuario y no está en /login, lo mandamos a /login
  if (!user && !esRutaLogin) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    const redireccion = NextResponse.redirect(url)
    redireccion.cookies.delete(COOKIE_ACTIVIDAD)
    return redireccion
  }

  // Si ya hay usuario y está en /login, lo mandamos al dashboard
  if (user && esRutaLogin) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  // Se renueva la marca de actividad, salvo en precargas automáticas de Next
  // (no son actividad real del usuario).
  const esPrecarga =
    request.headers.has('next-router-prefetch') ||
    request.headers.get('purpose') === 'prefetch'
  if (user && !esPrecarga) {
    response.cookies.set(COOKIE_ACTIVIDAD, String(ahora), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24,
    })
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}