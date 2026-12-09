-- Índices y función para acelerar las consultas más frecuentes del panel.
-- Es seguro ejecutarla más de una vez (if not exists / or replace).

-- Caja: resumen del mes y alertas de egresos sin comprobante
create index if not exists idx_caja_tipo_medio_fecha
  on caja_movimientos (tipo, medio_pago, fecha);
create index if not exists idx_caja_egresos_sin_comprobante
  on caja_movimientos (fecha)
  where tipo = 'egreso' and comprobante_url is null and pago_id is null;

-- Contadores del layout (tercerizaciones en curso)
create index if not exists idx_tercerizaciones_estado
  on tercerizaciones (estado);

-- Alerta de transferencias sin comprobante
create index if not exists idx_pagos_transferencia_sin_comprobante
  on pagos (trabajo_id)
  where medio_pago = 'transferencia' and comprobante_url is null;

-- Listados de trabajos (orden por fecha de carga y filtro por estado)
create index if not exists idx_trabajos_estado_creado
  on trabajos (estado_operativo, creado_en);

-- Fichajes abiertos (se consultan en cada carga de un empleado)
create index if not exists idx_fichajes_abiertos
  on fichajes (usuario_id)
  where salida is null;

-- Meses con movimientos de caja, sin traer todas las filas de la historia
create or replace function meses_con_movimientos()
returns table (mes text)
language sql
stable
as $$
  select distinct to_char(fecha, 'YYYY-MM') as mes
  from caja_movimientos
  order by 1 desc;
$$;

grant execute on function meses_con_movimientos() to authenticated;
