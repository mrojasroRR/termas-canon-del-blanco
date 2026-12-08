# Auditoría integral · 08-dic-2026

Estado registrado antes de auditar (protocolo §17):

| Repo | Rama | Commit | Respaldo |
| --- | --- | --- | --- |
| termas-canon-del-blanco | main | `5f3f0f7e884ddffdb302645786aa6065b1b7b692` | `termas-canon-del-blanco-5f3f0f7.bundle` |
| motor-reservas-github | main | `601cc19b8cd676c4129808a91bd8fe898a6f7780` | `motor-reservas-github-601cc19.bundle` |

Respaldos en la carpeta compartida del proyecto `auditoria-2026-12-08/respaldo/` con `SHA256SUMS`; verificados clonando cada bundle y comparando el commit. Restaurar: `git clone -b main <archivo>.bundle`.

Rama de auditoría: `claude/project-thread-soh3vg`. La auditoría no modificó código. La ola 0 (autorizada el 08-dic-2026) corrige H05 (en código), H06, H14 y H15 en la misma rama, con pruebas.

| Archivo | Contenido |
| --- | --- |
| `01-informe-tecnico.md` | Diagnóstico, motor, pagos, flujos AS-IS/TO-BE, backoffice, comercial, marketing, UX, BI, seguridad, infraestructura |
| `02-matriz-hallazgos.md` / `matriz-hallazgos.csv` | 23 hallazgos P0–P3 con evidencia, causa, solución, criterio de aceptación y pruebas |
| `03-registro-de-pruebas.md` | Pruebas ejecutadas, esperado vs obtenido y evidencia |
| `04-madurez-plan-y-dictamen.md` | Madurez por dimensión, plan, costos, roadmap, checklist, comparativo antes/después de la ola 0 y dictamen |
| `evidencia/` | Scripts y salidas reproducibles (`node evidencia/race.mjs`, `python3 -I evidencia/hallazgos.py`) |
