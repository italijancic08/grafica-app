import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Rol } from '@/lib/types/usuario'

// Perfil (nombre y rol) del usuario autenticado: UNA sola consulta por request.
// Antes el layout leía "usuarios" y roles.ts la volvía a leer solo para el rol.
// Se lee con el cliente admin (el id sale del JWT ya validado) para que el
// nombre y el rol se vean aunque las políticas RLS no dejen leer la propia fila.
export const obtenerPerfilActual = cache(
  async (): Promise<{ id: string; nombre: string; rol: Rol } | null> => {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return null

    const { data } = await createAdminClient()
      .from('usuarios')
      .select('nombre, rol')
      .eq('id', user.id)
      .single()

    if (!data) return null
    return { id: user.id, nombre: data.nombre as string, rol: data.rol as Rol }
  }
)

export const obtenerRolDelUsuario = cache(async (): Promise<Rol | null> => {
  return (await obtenerPerfilActual())?.rol ?? null
})

export async function esAdministrador(): Promise<boolean> {
  return (await obtenerRolDelUsuario()) === 'administrador'
}

// Para páginas: si no es administrador, lo manda al panel.
export async function redirigirSiNoEsAdministrador() {
  if (!(await esAdministrador())) {
    redirect('/')
  }
}

// Para acciones del servidor: devuelve { error } si no es administrador,
// o null si tiene permiso. Uso:
//   const sinPermiso = await errorSiNoEsAdministrador()
//   if (sinPermiso) return sinPermiso
export async function errorSiNoEsAdministrador(
  mensaje = 'Solo un administrador puede realizar esta acción.'
): Promise<{ error: string } | null> {
  if (await esAdministrador()) return null
  return { error: mensaje }
}
