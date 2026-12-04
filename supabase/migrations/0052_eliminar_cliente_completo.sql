-- MIGRACIÓN 0052 — Eliminar un cliente junto con todo su historial
--
-- Borra, en una sola transacción: tercerizaciones, recibos/facturas,
-- presupuestos, pagos y trabajos del cliente, y por último el cliente.
-- Los movimientos de caja y de stock NO se borran: solo se desvinculan
-- del trabajo/pago (para no alterar la contabilidad ni meses ya cerrados).
-- SECURITY INVOKER: se aplican las políticas RLS de quien la llama, por lo
-- que solo un administrador logra borrar pagos.
create or replace function public.eliminar_cliente_completo(p_cliente_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_trabajos uuid[];
  v_borrados int;
begin
  select coalesce(array_agg(id), '{}')
    into v_trabajos
    from trabajos
   where cliente_id = p_cliente_id;

  -- Conservar la caja y el stock: solo se desvinculan
  update caja_movimientos
     set pago_id = null
   where pago_id in (
     select id from pagos
      where cliente_id = p_cliente_id or trabajo_id = any(v_trabajos)
   );

  update caja_movimientos
     set trabajo_id = null
   where trabajo_id = any(v_trabajos);

  update movimientos_stock
     set trabajo_id = null
   where trabajo_id = any(v_trabajos);

  -- Historial del cliente
  delete from tercerizaciones where trabajo_id = any(v_trabajos);

  delete from facturas
   where cliente_id = p_cliente_id or trabajo_id = any(v_trabajos);

  delete from presupuestos
   where cliente_id = p_cliente_id or trabajo_id = any(v_trabajos);

  delete from pagos
   where cliente_id = p_cliente_id or trabajo_id = any(v_trabajos);

  -- Turnos y fotos del trabajo se borran solos (on delete cascade)
  delete from trabajos where id = any(v_trabajos);

  delete from clientes where id = p_cliente_id;
  get diagnostics v_borrados = row_count;

  if v_borrados = 0 then
    raise exception 'No se pudo eliminar el cliente (inexistente o sin permiso)';
  end if;

  return true;
end;
$$;