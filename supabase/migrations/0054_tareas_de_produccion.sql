-- ============================================================
-- MIGRACIÓN 0054 — Tareas de producción de cada trabajo
-- ============================================================
-- Solo AGREGA (no modifica ni borra datos existentes):
--   tabla trabajo_tareas: lista de cosas por hacer de cada
--   presupuesto/trabajo, que se van tildando durante la producción.
-- ============================================================

create table if not exists public.trabajo_tareas (
  id uuid primary key default gen_random_uuid(),
  trabajo_id uuid not null references public.trabajos(id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  orden integer not null default 0,
  completada boolean not null default false,
  completada_en timestamptz,
  completada_por uuid references public.usuarios(id) on delete set null,
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid()
);

create index if not exists idx_trabajo_tareas_trabajo
  on public.trabajo_tareas(trabajo_id, orden);

alter table public.trabajo_tareas enable row level security;

create policy "usuarios autenticados pueden gestionar tareas de trabajos"
  on public.trabajo_tareas for all to authenticated
  using (true) with check (true);

-- ============================================================
-- FIN DE LA MIGRACIÓN 0054
-- ============================================================
