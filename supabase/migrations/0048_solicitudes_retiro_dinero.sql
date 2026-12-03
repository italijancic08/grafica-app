-- ============================================================
-- MIGRACIÓN 0048 — Retiros de dinero con autorización del administrador
-- ============================================================
-- Solo AGREGA una tabla nueva. No modifica datos existentes.
-- Cuando un empleado carga un "Retiro de dinero", se guarda acá como
-- PENDIENTE; recién al aprobarlo el administrador pasa a la caja.
-- ============================================================

create table if not exists public.solicitudes_retiro (
  id uuid primary key default gen_random_uuid(),
  movimiento_id uuid not null unique,          -- id que tendrá el movimiento de caja
  monto numeric(12,2) not null check (monto > 0),
  concepto text not null,
  medio_pago text not null,
  rubro text not null default 'retiro_dinero',
  comprobante_url text,
  solicitante_id uuid not null default auth.uid(),
  solicitante_nombre text not null,
  creado_en timestamptz not null default now(),
  estado text not null default 'PENDIENTE'
    check (estado in ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
  resuelto_por uuid,
  resuelto_en timestamptz,
  motivo_rechazo text
);

create index if not exists idx_solicitudes_retiro_estado
  on public.solicitudes_retiro(estado, creado_en);

alter table public.solicitudes_retiro enable row level security;

-- Todos los usuarios autenticados ven las solicitudes (la caja es compartida)
create policy "ver solicitudes de retiro"
  on public.solicitudes_retiro for select to authenticated
  using (true);

-- Cualquiera puede pedir un retiro, pero siempre queda PENDIENTE y a su nombre
create policy "pedir retiro"
  on public.solicitudes_retiro for insert to authenticated
  with check (estado = 'PENDIENTE' and solicitante_id = auth.uid());

-- Solo el administrador aprueba o rechaza (usa es_administrador() de la migración 0002)
create policy "resolver retiro solo administrador"
  on public.solicitudes_retiro for update to authenticated
  using (es_administrador()) with check (es_administrador());
