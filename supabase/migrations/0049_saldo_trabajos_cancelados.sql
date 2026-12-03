-- ============================================================
-- MIGRACIÓN 0049 — Los trabajos cancelados ya no generan deuda
-- ============================================================
-- No modifica datos: solo recrea la vista trabajos_con_saldo (misma
-- definición que la 0044) cambiando el cálculo del saldo:
--   * trabajo CANCELADO: nunca queda deuda. Si el cliente ya había
--     pagado algo, ese importe se mantiene como saldo a favor.
-- ============================================================

drop view if exists public.trabajos_con_saldo;

create view public.trabajos_con_saldo as
select
  t.*,
  coalesce(p.total_pagado, 0) as total_pagado,
  case
    when t.estado_operativo = 'CANCELADO'
      then least(t.precio_final - coalesce(p.total_pagado, 0), 0)
    else t.precio_final - coalesce(p.total_pagado, 0)
  end as saldo,
  case
    when t.precio_final = 0
         and t.estado_operativo not in ('PRESUPUESTO', 'RECHAZADO')
      then 'PAGADO'
    when coalesce(p.total_pagado, 0) = 0
      then 'SIN_PAGAR'
    when coalesce(p.total_pagado, 0) >= t.precio_final
      then 'PAGADO'
    else 'PAGO_PARCIAL'
  end as estado_financiero
from public.trabajos t
left join (
  select trabajo_id, sum(importe) as total_pagado
  from public.pagos
  group by trabajo_id
) p on p.trabajo_id = t.id;

grant select on public.trabajos_con_saldo to authenticated;
