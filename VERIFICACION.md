# Registro de pruebas

## 27 de noviembre de 2026

- Compilación de Vite y comprobación de TypeScript completadas en Windows.
- Cinco pruebas aprobadas con PostgreSQL 18 en una base temporal. `db:check` confirmó la conexión y `db:init` creó las tablas.
- Una base nueva quedó con la agenda vacía. La API rechazó la programación de demostración con `DEMO_SEED=false`.
- La versión compilada respondió en local y la API consultó la agenda de la base de trabajo.

## 23 de noviembre de 2026

- Prueba de integración con PostgreSQL 19 en una base temporal. Se comprobaron los conteos de la exportación y se repitió la importación para verificar que no duplicara filas.
- Se comprobó el acceso restringido al Dashboard, el inicio y el cierre de sesión, la cookie `HttpOnly` y el rechazo de cambios desde otro origen.
- Las pruebas cubrieron la creación de reservas, el rechazo de cruces de horario y la liberación del intervalo al cancelar.
- Una solicitud revisada y aprobada apareció una sola vez en el Dashboard.
- El servidor respondió a las rutas principales, las fichas de clínicas y el manifiesto de la aplicación.

Las pruebas escriben sus datos en bases temporales. Queda pendiente probar la instalación de la PWA en un dispositivo Android.
