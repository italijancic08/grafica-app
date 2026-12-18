-- ============================================================
-- MIGRACIÓN 0058 — El enlace de autorización dura 1 hora desde que se abre
-- ============================================================
-- Solo AGREGA una columna. El botón del mail ya no lleva un enlace que vence
-- a las 24 h: al tocarlo se abre una "ventana" de 1 hora (ventana_inicio).
-- Si se vuelve a tocar dentro de esa hora se entra al mismo enlace; si ya
-- pasó, se genera otro. El token del mail deja de servir cuando el pedido se
-- resuelve (o a los 7 días).
-- ============================================================
alter table public.tokens_autorizacion
  add column if not exists ventana_inicio timestamptz;
