# Nexo QX

Nexo QX es una aplicación para consultar disponibilidad, comparar tarifas, cotizar y reservar quirófanos en clínicas de Quito. Las cuentas con acceso pueden consultar el catálogo y el calendario. El Dashboard reúne las solicitudes y el seguimiento de las reservas.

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
5. En el servidor, ejecuta `npm run build` y `npm start`. Express sirve la interfaz y la API en el puerto `4000` por defecto. Usa un proxy HTTPS y configura `APP_ORIGIN` con la URL final para habilitar la cookie segura.

En PowerShell, puedes usar `npm.cmd` en lugar de `npm`.

## Acceso al Dashboard

Crea un administrador desde la terminal del servidor o del equipo donde corre Nexo QX.

```bash
npm run admin:create
```

Antes de arrancar, define `JWT_SECRET` en el archivo privado `.env`. Genera un valor nuevo para cada instalación con `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.

El comando pide un correo, un nombre y una contraseña de al menos 12 caracteres. La pantalla de inicio solicita estas credenciales y, al ingresar, abre la aplicación. Los perfiles con permisos de gestión ven **Dashboard** en el menú. En **Mi cuenta** se puede cerrar sesión.

| Rol | Permisos | Crear cuenta |
|---|---|---|
| Administración | Agenda, reservas, Dashboard y configuración | `npm run admin:create` |
| Coordinación | Agenda, reservas y Dashboard | `npm run admin:create -- coordinator` |
| Doctor | Sus reservas, cotización y seguimiento personal | Crear una cuenta |
| Clínica | Solicitudes y decisiones de su institución | Crear una cuenta |
| Consulta | Catálogo y agenda | `npm run admin:create -- viewer` |

Las contraseñas nuevas requieren al menos 12 caracteres, una mayúscula, una minúscula y un carácter especial. Se guardan con bcrypt. Las cuentas existentes conservan su contraseña y se migran a bcrypt al iniciar sesión. El JWT vence a las ocho horas y se revoca en PostgreSQL al cerrar sesión.

Guarda las credenciales de administrador fuera de Git. Cada instalación tiene sus propias cuentas.

En **Roles y permisos**, administración puede seleccionar las pestañas visibles de cada cuenta y guardar los cambios. El rol determina qué opciones se pueden asignar. El Dashboard médico es de consulta y muestra únicamente el flujo de reservas creadas por ese usuario. El Dashboard de clínica se limita a la institución asignada. El catálogo y la disponibilidad para solicitar una reserva se consultan en las pestañas de exploración.

## Registro de médicos y clínicas

En el login, **Crear una cuenta** permite elegir **Doctor** o **Clínica**. El médico registra sus datos y consulta sus solicitudes en **Mis reservas**. Para registrar una cuenta de clínica, selecciona la institución del catálogo y completa el nombre, el correo y la contraseña. No se solicita código. En producción o con un origen público, administración debe comprobar la representación de la clínica y pulsar **Verificar y activar clínica** en **Roles y permisos**. En desarrollo local se habilita el registro directo. Define `CLINIC_APPROVAL=true` para exigir la misma revisión localmente. Revisa también las cuentas existentes antes de publicar.

Al enviar la solicitud, el horario queda bloqueado y la reserva entra **En revisión**. La clínica recibe un aviso y puede aprobarla o rechazarla desde el Dashboard. El médico recibe la decisión en **Notificaciones**. Un rechazo libera el horario.

Cada cuenta tiene su propia bandeja de avisos. Una solicitud del médico avisa al solicitante, a su clínica de destino y a administración. Una decisión clínica avisa al solicitante y a administración. Marcar como leído afecta únicamente a la cuenta que realiza la acción.

## Comparación y seguimiento

1. En **Comparar**, elige el procedimiento y la fecha. En **Ajustar clínicas y duración** puedes cambiar las dos o tres instituciones de la tabla. La recomendación prioriza el menor precio disponible y, en caso de empate, la hora más temprana.
2. Selecciona la foto de una clínica y pulsa **Reservar opción seleccionada**. Revisa servicios y horario antes de enviar. La solicitud aparece **En revisión** en el panel del médico.
3. Con la cuenta de la clínica, entra al **Dashboard**, abre el detalle de la solicitud, elige la acción y confirma el cambio.
4. Vuelve a la cuenta médica para consultar el resultado en **Notificaciones** y el estado en **Dashboard**. En **Mis reservas** puedes abrir la ficha PDF o descargar el evento del calendario.

## Verificación técnica

Usa `npm run typecheck`, `npm test` y `npm run build`. La prueba de integración necesita una base exclusiva con nombre terminado en `_test` en `TEST_DATABASE_URL` y la exportación local `database/02_data.sql`. Sin esa variable se omite la integración. Para probar el navegador, usa otra base vacía de pruebas en la misma variable, instala Chrome y ejecuta `npm run test:browser` después de compilar. Las pruebas escriben datos de ejemplo. Nunca uses una base de trabajo para estas pruebas.

El [informe de auditoría](AUDITORIA.html) se abre localmente en el navegador. Permite buscar por requisito o archivo, filtrar por estado e imprimir los resultados.
