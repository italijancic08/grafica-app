-- ============================================================
-- MIGRACIÓN 0056 — Tiempo extra con límite
-- ============================================================
-- Solo AGREGA columnas. No modifica datos existentes.
--   1. solicitudes_fichaje_extra.minutos_autorizados: lo que habilita el admin.
--   2. fichajes.corte_programado: hora a la que se corta un fichaje extra.
-- ============================================================

alter table public.solicitudes_fichaje_extra
  add column if not exists minutos_autorizados integer
    check (minutos_autorizados between 1 and 720);

alter table public.fichajes
  add column if not exists corte_programado timestamptz;
