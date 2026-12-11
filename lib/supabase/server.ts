import { cache } from 'react'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// Un solo cliente por request (React cache). Además, auth.getUser() se
// memoriza durante el request: es una llamada de red a Supabase y el sistema
// la hacía decenas de veces por pantalla (layout, página, roles, servicios).
// Se invalida si el request cambia la sesión (login, logout, cambio de clave).
export const createClient = cache(async () => {
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Se puede ignorar si se llama desde un Server Component
          }
        },
      },
    }
  )

  const auth = supabase.auth
  const getUserOriginal = auth.getUser.bind(auth)
  let memo: ReturnType<typeof getUserOriginal> | null = null

  // getUser() sin token ahora se resuelve con getClaims(): valida la firma del
  // JWT localmente (sin viaje de red a Supabase Auth, ~100-300 ms cada vez) y
  // renueva el token si venció. Solo si no se puede validar localmente se
  // cae al getUser() original. Con token explícito se mantiene el original.
  auth.getUser = ((jwt?: string) => {
    if (jwt) return getUserOriginal(jwt)
    if (!memo) {
      memo = (async () => {
        try {
          const { data, error } = await auth.getClaims()
          const claims = data?.claims
          if (!error && claims?.sub) {
            return {
              data: {
                user: {
                  id: claims.sub,
                  email: (claims as { email?: string }).email,
                  role: claims.role,
                  aud: claims.aud,
                },
              },
              error: null,
            }
          }
          if (!error) return { data: { user: null }, error: null }
        } catch {
          /* se cae al método original */
        }
        return getUserOriginal()
      })() as unknown as ReturnType<typeof getUserOriginal>
    }
    return memo
  }) as typeof auth.getUser

  for (const nombre of ['signOut', 'signInWithPassword', 'updateUser', 'setSession'] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const original = (auth[nombre] as any).bind(auth)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(auth as any)[nombre] = (...args: unknown[]) => {
      memo = null
      return original(...args)
    }
  }

  return supabase
})
