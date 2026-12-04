-- ============================================================
-- MIGRACIÓN 0050 — Fichaje obligatorio, control de caja y autorizaciones
-- ============================================================
-- Solo AGREGA columnas y tablas nuevas. No modifica datos existentes.
--   1. fichajes: marcas de corte automático y de fichaje fuera de horario.
--   2. solicitudes_fichaje_extra: pedido (con motivo) para fichar fuera de
--      horario; lo aprueba el administrador y el fichaje queda sin corte.
--   3. controles_caja: respuesta "¿coincide la caja?" al fichar entrada/salida.
--      Si no coincide queda PENDIENTE y la carga de dinero se inhabilita
--      hasta que un administrador la autorice.
-- ============================================================

alter table public.fichajes
  add column if not exists corte_automatico boolean not null default false,
  add column if not exists aviso_corte_pendiente boolean not null default false,
  add column if not exists fuera_de_horario boolean not null default false,
  add column if not exists motivo_fuera_horario text;

create table if not exists public.solicitudes_fichaje_extra (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  usuario_nombre text not null,
  motivo text not null check (char_length(motivo) between 5 and 300),
  creado_en timestamptz not null default now(),
  estado text not null default 'PENDIENTE'
    check (estado in ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'USADA')),
  resuelto_por uuid,
  resuelto_en timestamptz
);

create index if not exists idx_solicitudes_fichaje_estado
  on public.solicitudes_fichaje_extra(estado, creado_en);

create table if not exists public.controles_caja (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  usuario_nombre text not null,
  fichaje_id uuid references public.fichajes(id) on delete set null,
  momento text not null check (momento in ('ENTRADA', 'SALIDA')),
  coincide boolean not null,
  estado text not null default 'OK'
    check (estado in ('OK', 'PENDIENTE', 'AUTORIZADA')),
  creado_en timestamptz not null default now(),
  resuelto_por uuid,
  resuelto_en timestamptz
);

create index if not exists idx_controles_caja_estado
  on public.controles_caja(estado, creado_en);

alter table public.solicitudes_fichaje_extra enable row level security;
alter table public.controles_caja enable row level security;

create policy "ver solicitudes de fichaje extra"
  on public.solicitudes_fichaje_extra for select to authenticated using (true);
create policy "pedir fichaje fuera de horario"
  on public.solicitudes_fichaje_extra for insert to authenticated
  with check (estado = 'PENDIENTE' and usuario_id = auth.uid());
create policy "resolver fichaje extra solo administrador"
  on public.solicitudes_fichaje_extra for update to authenticated
  using (es_administrador()) with check (es_administrador());

create policy "ver controles de caja"
  on public.controles_caja for select to authenticated using (true);
create policy "registrar control de caja"
  on public.controles_caja for insert to authenticated
  with check (usuario_id = auth.uid());
create policy "autorizar caja solo administrador"
  on public.controles_caja for update to authenticated
  using (es_administrador()) with check (es_administrador());
