# Tablón de obra

Tablón de tareas para equipos de obra, con plan semanal, frenos y causas de retraso.

- `index.html`, `app.js`: el tablón. `acceso.js`: acceso y conexión con Supabase.
- `tele.html`, `tele.js`: vista para tele, solo lectura. Usa `vendor/supabase-tele.js`, la misma librería adaptada a navegadores antiguos.
- `supabase/functions/accesos`: función que crea accesos con códigos de un solo uso.
- `supabase/functions/telegram`: avisos por Telegram. La clave del bot está en los secretos de Supabase, no aquí.
- `vendor/supabase.js`: supabase-js 2.120.1 (licencia MIT).

Las tareas y los usuarios están en Supabase, no en este repositorio. La clave de `acceso.js` es la pública: los permisos los aplica la base de datos (solo los miembros leen y escriben).

Se publica con GitHub Pages desde la rama `main`, carpeta raíz.

Antes de publicar cambios: `python3 version.py`, que iguala la versión de las páginas y su código.
