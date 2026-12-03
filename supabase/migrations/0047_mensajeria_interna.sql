-- ============================================================
-- MIGRACIÓN 0047 — Mensajería interna entre turnos
-- ============================================================
-- Solo AGREGA tablas nuevas. No modifica datos existentes.
--   1. mensajes_internos: mensaje que se muestra cuando empieza el
--      siguiente turno (visible_desde) hasta que vence (vence_en).
--   2. mensajes_internos_leidos: quién ya lo vio y lo confirmó.
-- ============================================================

create table if not exists public.mensajes_internos (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(texto) between 1 and 500),
  autor_id uuid not null default auth.uid(),
  autor_nombre text not null,
  creado_en timestamptz not null default now(),
  visible_desde timestamptz not null,
  vence_en timestamptz not null
);

create index if not exists idx_mensajes_internos_visible
  on public.mensajes_internos(visible_desde, vence_en);

create table if not exists public.mensajes_internos_leidos (
  mensaje_id uuid not null references public.mensajes_internos(id) on delete cascade,
  usuario_id uuid not null default auth.uid(),
  leido_en timestamptz not null default now(),
  primary key (mensaje_id, usuario_id)
);

alter table public.mensajes_internos enable row level security;
alter table public.mensajes_internos_leidos enable row level security;

create policy "usuarios autenticados gestionan mensajes internos"
  on public.mensajes_internos for all to authenticated
  using (true) with check (true);

create policy "usuarios autenticados gestionan mensajes leidos"
  on public.mensajes_internos_leidos for all to authenticated
  using (true) with check (true);
