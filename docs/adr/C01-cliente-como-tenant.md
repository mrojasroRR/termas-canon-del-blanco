# ADR-C01 Cañón del Blanco como tenant de la plataforma existente

Estado: Reemplazado (01-dic-2026: el motor será un proyecto propio de Cañón del Blanco) · Fecha: 2026-12-01

Contexto: existe una plataforma multi-tenant con RLS (`motor-reservas-github`, ADR-0004). Matías pidió no modificarla en esta intervención y guardar lo del cliente en otra carpeta.

Decisión: el cliente se da de alta con un SQL idempotente (`tenant/seed-canon-del-blanco.sql`) que solo inserta datos; nada de código propio del cliente en la plataforma. Lo específico del cliente (sitio, datos, documentos) vive en este repositorio.

Consecuencias: se valida el principio "sin código por cliente". Quedan expuestas dos brechas de la plataforma (marca fija y org por variable de entorno) que pasan a backlog P1.
