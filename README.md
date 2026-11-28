# Nexo QX

Nexo QX es una aplicación para consultar disponibilidad, comparar tarifas, cotizar y reservar quirófanos en clínicas de Quito. El público puede consultar el catálogo y ver el calendario. El Dashboard de administración reúne las solicitudes y el seguimiento de las reservas.

## Funciones

- Explorar clínicas y especialidades, comparar tarifas y cotizar procedimientos.
- Consultar horarios y reservar un quirófano. El sistema valida los cruces de horario y contempla el tiempo de preparación.
- Revisar solicitudes, actualizar estados y consultar el historial desde el Dashboard.

## Tecnologías

| Componente | Herramientas |
|---|---|
| Interfaz | React, TypeScript y Vite |
| API | Node.js 22.13 o superior y Express |
| Base de datos | PostgreSQL 14 o superior y el cliente `pg` |

## Instalación y despliegue

1. Instala Node.js y PostgreSQL. Desde la carpeta del proyecto, ejecuta `npm ci`.
2. Crea un archivo `.env` junto a `package.json`. Configura `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` y `PGPASSWORD` con los datos de tu servidor. También puedes usar `DATABASE_URL`.
3. Ejecuta `npm run db:check` para verificar la conexión y `npm run db:init` para aplicar el esquema.
4. Para desarrollo, ejecuta `npm run dev` y abre [localhost:5173](http://localhost:5173).
5. En el servidor, ejecuta `npm run build` y `npm start`. Express sirve la interfaz y la API en el puerto `4000` por defecto. Configura `APP_ORIGIN` con la URL final. Para desplegar con datos reales, coloca el sitio y la API detrás de un proxy HTTPS con control de acceso.

En PowerShell, puedes usar `npm.cmd` en lugar de `npm`.

## Acceso al Dashboard

Crea un administrador desde la terminal del servidor o del equipo donde corre Nexo QX.

```bash
npm run admin:create
```

El comando pide un correo, un nombre y una contraseña de al menos 12 caracteres. Usa **el correo y la contraseña que acabas de crear** en la ruta `/login` de tu instalación. También puedes entrar desde **Acceso de administrador**, al pie del menú. Al iniciar sesión, se abre `/dashboard` y aparece la opción **Dashboard** en el menú.

Guarda las credenciales de administrador fuera de Git. Cada instalación tiene sus propias cuentas.
