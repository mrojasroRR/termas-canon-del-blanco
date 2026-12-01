-- Alta del cliente Termas Cañón del Blanco como organización (tenant) en la plataforma
-- motor-reservas-github, SIN cambios de código. Idempotente. Ejecutar con DATABASE_ADMIN_URL:
--   psql "$DATABASE_ADMIN_URL" -v ON_ERROR_STOP=1 -f seed-canon-del-blanco.sql
--
-- Inventario real informado por Matías (01-dic-2026): 5 habitaciones triples en lodge,
-- 4 cabañas para 2, 1 cabaña para 4. Las 33 unidades de termas NO se cargan aquí:
-- el modelo actual es por noche y las termas son uso diario (ver ADR-C02).
--
-- TARIFAS: VALORES DE PRUEBA, NO PUBLICABLES. El cliente no ha entregado tarifario.
-- Reemplazar la tabla "tarifa" antes de publicar precios.
BEGIN;

INSERT INTO organizations (id, name, slug) VALUES
  ('33333333-3333-4333-8333-333333333333', 'Termas Cañón del Blanco', 'canon-del-blanco')
ON CONFLICT (id) DO UPDATE SET name = excluded.name, slug = excluded.slug;

INSERT INTO properties (id, organization_id, name) VALUES
  ('33333333-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'Termas Cañón del Blanco')
ON CONFLICT (id) DO UPDATE SET name = excluded.name;

INSERT INTO room_types (id, organization_id, property_id, code, name, description,
                        base_occupancy, max_occupancy, units, sort_order) VALUES
  ('33333333-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333', '33333333-0000-4000-8000-000000000001',
   'LODGE3', 'Habitación triple del lodge', 'Habitación para tres personas en el lodge', 2, 3, 5, 1),
  ('33333333-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333', '33333333-0000-4000-8000-000000000001',
   'CAB2', 'Cabaña para dos', 'Cabaña independiente para dos personas', 2, 2, 4, 2),
  ('33333333-0000-4000-8000-0000000000a3', '33333333-3333-4333-8333-333333333333', '33333333-0000-4000-8000-000000000001',
   'CAB4', 'Cabaña para cuatro', 'Cabaña independiente para cuatro personas', 2, 4, 1, 3)
ON CONFLICT (id) DO UPDATE SET name = excluded.name, description = excluded.description,
  base_occupancy = excluded.base_occupancy, max_occupancy = excluded.max_occupancy, units = excluded.units;

INSERT INTO rate_plans (id, organization_id, property_id, code, name, meal_plan, refundable, min_stay, sort_order, inclusions) VALUES
  ('33333333-0000-4000-8000-0000000000b1', '33333333-3333-4333-8333-333333333333', '33333333-0000-4000-8000-000000000001',
   'SA', 'Sólo alojamiento + termas', 'RO', true, 1, 1,
   ARRAY['Acceso a termas durante la estadía (por confirmar con el cliente)']::text[])
ON CONFLICT (id) DO UPDATE SET name = excluded.name, inclusions = excluded.inclusions;

-- Tarifas de PRUEBA (CLP, por unidad y noche en ocupación base; extra = persona adicional).
WITH tarifa(room_type_id, base, extra) AS (VALUES
  ('33333333-0000-4000-8000-0000000000a1'::uuid, 1, 1),
  ('33333333-0000-4000-8000-0000000000a2'::uuid, 1, 0),
  ('33333333-0000-4000-8000-0000000000a3'::uuid, 1, 1)),
d AS (SELECT generate_series(current_date, current_date + 365, '1 day')::date AS night)
INSERT INTO rate_calendar (organization_id, rate_plan_id, room_type_id, night, price_amount, extra_person_amount)
SELECT '33333333-3333-4333-8333-333333333333', '33333333-0000-4000-8000-0000000000b1', t.room_type_id, d.night,
       t.base, t.extra
FROM d CROSS JOIN tarifa t
ON CONFLICT (rate_plan_id, room_type_id, night) DO NOTHING;

-- Inventario disponible 365 días (sin ventas: la ocupación real vendrá del cliente).
INSERT INTO room_inventory (organization_id, room_type_id, night, total)
SELECT rt.organization_id, rt.id, d::date, rt.units
FROM room_types rt CROSS JOIN generate_series(current_date, current_date + 365, '1 day') d
WHERE rt.property_id = '33333333-0000-4000-8000-000000000001'
ON CONFLICT (room_type_id, night) DO UPDATE SET total = excluded.total;

COMMIT;
