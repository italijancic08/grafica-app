'use server'

import { createClient } from '@/lib/supabase/server'
import { esAdministrador } from '@/lib/auth/roles'

// La caja está inhabilitada mientras haya un control "no coincide" sin autorizar.
export async function cajaInhabilitada(): Promise<boolean> {
  const supabase = await createClient()
  const { count } = await supabase
    .from('controles_caja')
    .select('id', { count: 'exact', head: true })
    .eq('estado', 'PENDIENTE')
  return (count ?? 0) > 0
}

// Para usar al inicio de cualquier carga de dinero. Los administradores no se bloquean.
export async function errorSiCajaInhabilitada(): Promise<{ error: string } | null> {
  if (await esAdministrador()) return null
  if (await cajaInhabilitada()) {
    return {
      error: 'La caja está inhabilitada porque el control de caja no coincidió. Un administrador tiene que autorizarla para cargar dinero.',
    }
  }
  return null
}
