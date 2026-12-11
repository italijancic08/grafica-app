-- Índices extra para consultas que se hacen en cada carga del panel.
-- Es seguro ejecutarla más de una vez (if not exists).

-- Mensajes ya leídos por usuario (se consulta en cada carga del layout)
create index if not exists idx_mensajes_leidos_usuario
  on mensajes_internos_leidos (usuario_id);

-- Tareas de un trabajo en su orden (checklist y pantalla Producción)
create index if not exists idx_trabajo_tareas_trabajo_orden
  on trabajo_tareas (trabajo_id, orden);
