# Textos legales de Yayika (versión 3.0, 25 de diciembre de 2026)

> **Borrador para revisión de abogado.** No sustituye la revisión de un abogado local de cada país antes de publicar. Los marcadores `[[POR COMPLETAR: …]]` y `[[CONFIRMAR: …]]` (resaltados en las páginas) deben resolverse antes de fusionar, porque fusionar a `main` publica en yayika.com.

- `legal/<idioma>/*.md`: textos maestros en es (rector), en, pt, fr y de.
- `legal/generar.py`: genera las páginas `*.html` (es sin sufijo; `-en`, `-pt`, `-fr`, `-de`). Requiere `pandoc`. Después, `node qa/check-web.js`.

| Documento | Páginas |
|---|---|
| terminos | terminos |
| privacidad (aviso único) | aviso-privacidad, privacidad |
| aviso-simplificado (casillas de consentimiento) | consentimiento |
| salud-del-consumidor (WA, NV, CT y solicitudes de autoridades) | salud-del-consumidor |
| deslinde-salud | deslinde-responsabilidades |
| ia (Laura) | politica-ia |
| comunidad (incluye contenido y procedimiento DSA) | politica-comunidad, politica-contenido |
| vendedoras | terminos-vendedoras |
| pagos-y-reembolsos | politica-pagos |
| cookies | politica-cookies |
| menores | politica-menores |
| propiedad-intelectual | politica-propiedad-intelectual |
| afiliadas | terminos-afiliadas |
| aviso-legal | aviso-legal |
| anexo-regional (derechos por país) | anexo-regional |
