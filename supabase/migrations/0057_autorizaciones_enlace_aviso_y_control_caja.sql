-- ============================================================
-- MIGRACIÓN 0057 — Autorización desde el mail, avisos y control de caja con monto real
-- ============================================================
-- Solo AGREGA columnas, una tabla y dos triggers. No modifica datos existentes.
--   1. controles_caja: monto del sistema y monto real contado (para mostrar
--      cuánto falta o sobra cuando la caja no coincide).
--   2. aviso_pendiente en las tres tablas de autorizaciones: marca que el
--      empleado todavía no vio si su pedido fue aceptado/rechazado
--      (el aviso se muestra una sola vez).
--   3. tokens_autorizacion: enlaces únicos, con vencimiento, que se mandan en
--      el mail al administrador. Se guarda solo el HASH del token.
--      Sin políticas RLS a propósito: únicamente se accede con la Secret key
--      (servidor), nunca desde el navegador.
--   4. Triggers que impiden cargar dinero (pagos y movimientos de caja) a un
--      usuario NO administrador mientras la caja esté inhabilitada. Es la
--      última barrera: cubre cualquier camino, manual o automático.
-- ============================================================

-- 1) Monto real en el control de caja ------------------------------------
alter table public.controles_caja
  add column if not exists monto_sistema numeric(14,2),
  add column if not exists monto_real numeric(14,2);

-- 2) Avisos de resolución (se muestran una sola vez) ---------------------
alter table public.solicitudes_retiro
  add column if not exists aviso_pendiente boolean not null default false;
alter table public.solicitudes_fichaje_extra
  add column if not exists aviso_pendiente boolean not null default false;
alter table public.controles_caja
  add column if not exists aviso_pendiente boolean not null default false;

-- 3) Enlaces únicos para autorizar desde el mail -------------------------
create table if not exists public.tokens_autorizacion (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  tipo text not null check (tipo in ('retiro', 'fichaje', 'caja')),
  entidad_id uuid not null,
  creado_en timestamptz not null default now(),
  expira_en timestamptz not null,
  usado_en timestamptz
);

create index if not exists idx_tokens_autorizacion_entidad
  on public.tokens_autorizacion(entidad_id);

alter table public.tokens_autorizacion enable row level security;
-- (sin políticas: nadie con la clave pública puede leer ni escribir esta tabla)

-- 4) Caja inhabilitada: bloqueo también en la base de datos --------------
create or replace function public.bloquear_carga_si_caja_inhabilitada()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Sin usuario (tareas del sistema con la Secret key): no se bloquea.
  if auth.uid() is null then
    return new;
  end if;

  -- Los administradores no se bloquean.
  if es_administrador() then
    return new;
  end if;

  if exists (select 1 from public.controles_caja where estado = 'PENDIENTE') then
    raise exception 'La caja está inhabilitada porque el control de caja no coincidió. Un administrador tiene que autorizarla para cargar dinero.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_bloquear_caja_movimientos on public.caja_movimientos;
create trigger trg_bloquear_caja_movimientos
  before insert or update of monto, medio_pago on public.caja_movimientos
  for each row execute function public.bloquear_carga_si_caja_inhabilitada();

drop trigger if exists trg_bloquear_caja_pagos on public.pagos;
create trigger trg_bloquear_caja_pagos
  before insert or update of importe, medio_pago on public.pagos
  for each row execute function public.bloquear_carga_si_caja_inhabilitada();
