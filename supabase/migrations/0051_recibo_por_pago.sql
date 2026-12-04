-- ============================================================
-- MIGRACIÓN 0051 — Un recibo por cada pago de un trabajo
-- ============================================================
-- Solo AGREGA una columna. No modifica los recibos existentes.
-- pago_id vincula el recibo con el pago que lo generó. Los recibos
-- anteriores (por el total del trabajo) quedan con pago_id nulo.
-- ============================================================

alter table public.facturas
  add column if not exists pago_id uuid references public.pagos(id) on delete set null;

-- Un pago no puede tener dos recibos
create unique index if not exists idx_facturas_pago_unico
  on public.facturas(pago_id) where pago_id is not null;
