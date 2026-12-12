# Project_Aweeoppoe Hub V2

Hub bilingüe para enlaces, mods de My Hero Ultra Rumble y contacto. La interfaz funciona en GitHub Pages. Incluye doce fondos optimizados, cuatro canciones, favoritos locales, QR y una aplicación web instalable en navegadores compatibles.

## Probar

Desde la raíz ejecuta `python -m http.server 8000` y abre http://localhost:8000. El audio se activa desde el reproductor. Los ajustes de movimiento del sistema y el ahorro de datos desactivan el vídeo. Los favoritos, el idioma y el volumen se guardan en el navegador. El modo sin conexión conserva la interfaz y las imágenes visitadas. La reproducción multimedia requiere conexión.

## Editar

- `data/config.js` reúne redes, correo, canciones, fondos y publicaciones. Cada mod tiene un nombre y el identificador público de la publicación de Patreon.
- Cada fondo tiene una miniatura, una portada WebP y un MP4 con el mismo número en `assets/thumbs`, `assets/posters` y `assets/video`. La posición en `scenes` comienza en cero. Los colores están en `js/app.js`.
- Las canciones usan sus archivos originales. Las ilustraciones del reproductor proceden de la galería de fondos.
- El QR y los metadatos sociales apuntan al dominio público. Regenera `assets/qr.png` y actualiza los metadatos si cambias de dominio.
- Para publicar la V2, integra la rama en la fuente de GitHub Pages después de revisarla. Los archivos originales siguen disponibles en el historial de Git. Antes de publicar comprueba los permisos de distribución de canciones e ilustraciones. Los iconos Lucide incluyen su licencia en assets.

## Comunidad opcional

El directorio `backend` contiene un Worker de Cloudflare y el esquema D1 para visitas, clics, libro de visitas y comentarios por mod con moderación. El recuento de visitas mide cargas de página. Los eventos públicos son aproximados. La configuración incluye un límite de cuatro envíos de comentarios por minuto y dirección IP en cada ubicación de Cloudflare.

1. En tu cuenta de Cloudflare, crea una base D1 y un Worker. Desde `backend`, copia `wrangler.example.toml` a `wrangler.toml` y escribe el ID de D1 y el origen HTTPS exacto del hub.
2. Aplica `npx wrangler d1 execute aweeoppoe-community --remote --file schema.sql`. Define el secreto con `npx wrangler secret put ADMIN_TOKEN` y despliega con `npx wrangler deploy`. Guarda el secreto en tu gestor de contraseñas.
3. Escribe la URL pública del Worker en el campo `api` de `data/config.js`. Aparecerá Comunidad. El candado abre la moderación. Los visitantes ven los comentarios después de su aprobación. El token solo se introduce en ese formulario y se envía por HTTPS al Worker.
4. Para el estado opcional de Discord, habilita voluntariamente tu presencia en Lanyard y coloca tu identificador en `discordPresence`. La actividad musical de Spotify aparece cuando se comparte mediante Discord y el servicio la devuelve. El campo `spotify` permite enlazar tu perfil público.

## Procedencia

Los mods enlazan a las publicaciones del creador en [Patreon](https://patreon.com/Project_Aweeoppoe). Fondos, música, avatar y destinos sociales proceden del repositorio original. La licencia de Lucide corresponde solo a sus iconos.

## Catálogo y perfil V2.1

Las imágenes de las seis fichas proceden de las vistas previas públicas de las publicaciones enlazadas en Patreon. Los archivos de los mods permanecen en sus publicaciones originales. Las fechas corresponden a la publicación y edición; el campo opcional `version` en data/catalog.js permite indicar una versión confirmada. Los campos profile y releases de data/config.js controlan el distintivo, el estado y las novedades.

Las portadas corresponden a No Dogs Allowed (Deezer), Volume One y Come and Get Your Love (Apple Music). Para el mashup se usa la imagen incorporada a su MP3. Los metadatos de las pistas comerciales identifican a los titulares, pero el repositorio no contiene autorizaciones de redistribución. Tampoco se encontró una licencia explícita de los fondos. Conservar la documentación del titular antes de ampliar o redistribuir la biblioteca.

Ejecuta `node scripts/check-links.mjs` para comprobar los recursos internos. El flujo Check hub links repite el control en GitHub.

## Publicación de ajustes y sincronización

Ajustes → Publicar para todos permite enviar la apariencia con el token de moderación. Cada revisión se aplica al abrir la página y en las pestañas visibles cada minuto, una vez cerrado el diálogo de ajustes. Las preferencias de audio, idioma, accesibilidad, ahorro de datos y favoritos son locales.

Para una instalación nueva, aplica también backend/upgrade.sql en D1. El Worker consulta cada seis horas las últimas 30 publicaciones públicas de Patreon y conserva los registros que anuncian archivos PAK, ZIP, RAR o 7Z. Las vistas previas proceden de Patreon. Los registros existentes se actualizan por identificador. La retirada de publicaciones antiguas requiere revisión manual. Las seis fichas originales siguen disponibles localmente. El endpoint de administración POST /admin/sync permite adelantar la sincronización con el token privado.
