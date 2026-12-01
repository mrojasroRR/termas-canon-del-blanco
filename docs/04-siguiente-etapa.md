# Siguiente etapa: precio del piloto, marketing y agentes

Versión 1.0 · 01-dic-2026 · Estado: **planificado, no construido**.

Este documento deja por escrito lo acordado con Matías el 01-dic-2026 para que no se pierda. Nada de esto está construido todavía. Se construye después de que el motor quede operativo con base de datos real y Webpay (ver el reporte "Precio y costos del motor").

Montos en pesos chilenos, netos, más IVA.

## 1. Precio del piloto (acordado)

| Concepto | Monto |
| --- | --- |
| Entrada, pago único (implementación, carga de datos, capacitación) | **$2.100.000 + IVA** |
| Mensualidad (plataforma, hosting, soporte y mejoras) | **$149.000 + IVA** |
| Comisión sobre la venta hecha por el motor | **3 %** |

Además, el cliente paga a Transbank cerca de un **4 %** por cada venta con Webpay. Ese costo es del cliente, no nuestro, y lo cobra Transbank directamente.

**El argumento de venta:** vender por el motor le cuesta al cliente cerca de **7 %** (3 % nuestro + 4 % Transbank). Vender por Booking le cuesta entre **15 % y 20 %**. Cada venta que pasa de Booking al sitio propio le deja al cliente entre 8 y 13 puntos más.

Ejemplo con $3.000.000 de venta mensual por el sitio:

| | Por el motor | Por Booking (15–20 %) |
| --- | --- | --- |
| Comisión por venta | $90.000 (3 %) + $120.000 Transbank (4 %) | $450.000 a $600.000 |
| Mensualidad | $149.000 | — |
| **Total al mes** | **$359.000** | **$450.000 a $600.000** |

Lo que recibimos nosotros en ese ejemplo: $149.000 + $90.000 = **$239.000 al mes**. En el año 1: $2.100.000 + 12 × $239.000 = **$4.968.000**.

Se descartó cobrar 5 % de comisión: sumado al 4 % de Transbank queda en 9 %, demasiado cerca de Booking para que el argumento funcione.

## 2. Marketing: cómo se cobra y cómo se controla

**No cobramos un porcentaje de la inversión en publicidad.** Ese modelo premia gastar más, no vender más.

- El cliente y nosotros acordamos un **presupuesto mensual fijo** de publicidad. Lo paga el cliente directo a Google y Meta.
- El presupuesto **solo sube** si el retorno (ROAS: ventas atribuidas ÷ inversión) supera una meta escrita, por ejemplo **4 a 1** ($4 de venta por cada $1 invertido), durante el período que se acuerde.
- Si no se cumple la meta, el presupuesto se mantiene o baja.

**Pendiente de decidir:** cómo se cobra la gestión de las campañas. Hay dos opciones:

1. Un cargo fijo aparte, del orden de **$120.000 al mes**.
2. Incluida en la mensualidad durante el piloto, y cobrada aparte después.

## 3. Vista de marketing en el panel

Se agrega al Centro de Dirección (hoy esa vista existe con datos simulados):

1. **Conexión real** con Google Ads, Meta (Facebook e Instagram) y Google Analytics 4.
2. **Atribución de cada reserva pagada con Webpay a su campaña**: el sitio guarda de dónde llegó la persona (enlace de la campaña, identificador de clic de Google o de Meta) y lo amarra a la reserva cuando se paga. Así cada peso vendido queda asociado a la campaña que lo trajo.
3. **Seguimiento del presupuesto mensual**: cuánto se ha gastado, cuánto queda, ritmo del gasto contra el mes, y el ROAS frente a la meta escrita.
4. **Sugerencias de gasto**: qué campañas rinden y cuáles no, calculadas con reglas, no inventadas.
5. **Reporte mensual para el cliente**: inversión, reservas, ventas, ROAS y qué se hará el mes siguiente.

## 4. Agente de marketing

- **Cada día** revisa las piezas de publicidad activas: gasto, clics, reservas atribuidas y ROAS de cada una.
- Sugiere **pausar** las que no rinden y **mover presupuesto** a las que sí.
- **Al inicio solo sugiere y espera aprobación.** Matías aprueba o descarta cada sugerencia, y queda registrado en la bitácora. No cambia campañas por su cuenta.
- Más adelante, cuando sus sugerencias hayan demostrado ser buenas, se le puede dar autonomía con límites (por ejemplo, pausar sin pedir permiso pero nunca subir el gasto). Esa decisión se toma después y se registra por escrito.

## 5. Agente de TI

| Frecuencia | Qué revisa |
| --- | --- |
| **Cada 5 minutos** | Que el sitio y el panel respondan. Se usa una herramienta gratuita de monitoreo (por ejemplo UptimeRobot, plan gratis con revisión cada 5 minutos). Si el sitio cae, avisa de inmediato. |
| **Cada día** | Que los pagos y las reservas cuadren: cada pago aprobado por Transbank tiene su reserva confirmada, y cada reserva confirmada tiene su pago. Cualquier diferencia se reporta. |
| **Cada semana** | Revisión de fondo: seguridad (accesos, alertas, dependencias con fallas conocidas), actualizaciones pendientes y velocidad del sitio. |

El agente de TI tampoco cambia nada en producción sin aprobación.

## 6. Reporte semanal de los agentes

**Todos los lunes en la mañana**, cada agente entrega su reporte:

- Trabajo hecho en la semana.
- Hallazgos.
- Correcciones hechas o propuestas.
- Plan para la semana que empieza.
- El de marketing agrega: **gasto, reservas atribuidas y ROAS** de la semana.

Se entrega en el chat del proyecto. Opcionalmente, también por correo y en el panel.

## 7. Esfuerzo estimado

Estimación gruesa, para construir con IA como en las etapas anteriores. "Horas equivalentes" es lo que tomaría a un programador; "horas de Matías" es revisión, pruebas y trámites.

| Parte | Horas equivalentes | Horas de Matías |
| --- | --- | --- |
| Vista de marketing: conectores, atribución, presupuesto, sugerencias, reporte mensual | 60 | 12 |
| Agente de marketing (revisión diaria, sugerencias con aprobación) | 24 | 4 |
| Agente de TI (monitor, cuadratura diaria, revisión semanal) | 22 | 4 |
| Reportes semanales de los lunes | 10 | 2 |
| **Total** | **≈ 116** | **≈ 22** |

Calendario: **3 a 4 semanas** una vez que el motor esté operativo con pagos reales. Lo que más puede atrasar no es la programación sino las aprobaciones externas (token de Google Ads, verificación de Meta).

Parte de los conectores ya está contada en el reporte de precios (48 h de "Conectores GA4, Google Ads y Meta"). Si esa parte se hace en la etapa operativa, esta etapa baja a unas 70 horas equivalentes.

## 8. Lo que debe hacer Matías (o el cliente con él)

Estos pasos requieren una persona con su RUT o el del cliente; no los puede hacer la IA.

1. **Transbank:** afiliación a Webpay Plus a nombre del cliente (RUT y cuenta del negocio). Negociar la tasa al afiliar.
2. **Google Ads:** cuenta de administrador (MCC), vincular la cuenta del cliente y **solicitar el token de desarrollador** (Google lo aprueba y puede tardar semanas).
3. **Meta:** Business Manager del cliente verificado, cuenta publicitaria, píxel y permiso para la API de conversiones.
4. **Google Analytics 4:** propiedad del sitio y acceso de lectura para una cuenta de servicio.
5. **Acuerdo con el cliente:** presupuesto mensual de publicidad y la meta de ROAS, por escrito.
6. **Correo** donde llegarán los reportes, si se quieren también por correo.

## 9. Decisiones abiertas

| Tema | Opciones | Quién decide |
| --- | --- | --- |
| Cobro por gestión de marketing | Cargo fijo (~$120.000/mes) o incluido durante el piloto | Matías |
| Meta de ROAS | 4 a 1 u otra, y por cuántos meses se mide antes de subir el presupuesto | Matías con el cliente |
| Entrega de reportes | Solo chat del proyecto, o también correo y panel | Matías |
| Autonomía del agente de marketing | Cuándo y con qué límites | Matías, después del piloto |

Antes de construir esta etapa se registra un ADR con la arquitectura de los agentes y la atribución.
