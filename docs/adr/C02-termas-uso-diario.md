# ADR-C02 Termas como producto de uso diario (propuesto)

Estado: Propuesto · Fecha: 2026-12-01

Contexto: el motor modela estadías por noche. Las 33 unidades termales se usan por día o por bloque horario, con o sin alojamiento.

Opciones: (a) forzar termas como `room_type` de 33 unidades: rápido pero mezcla métricas de ocupación hotelera y no permite bloques horarios; (b) nuevo tipo de producto `day_product` con inventario por día y bloque, reutilizando el patrón de `room_inventory` (total/sold/held) y la reserva como contenedor de ítems (ADR-0007).

Decisión: (b). Mientras no exista, termas se reservan por solicitud desde el sitio. No se carga nada en el motor.

Consecuencias: requiere migración nueva con RLS, endpoint de disponibilidad diaria y test de no sobreventa concurrente. Confirmar con el cliente si las unidades son pozones individuales, tinas o cupos de piscina, y si hay bloques horarios.
