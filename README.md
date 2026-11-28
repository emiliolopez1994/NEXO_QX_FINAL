# Nexo QX

Nexo QX reúne la disponibilidad, la cotización y la reserva de quirófanos de cuatro clínicas de Quito. El Dashboard permite revisar solicitudes y llevar el seguimiento de las reservas. La aplicación usa React, Node.js y PostgreSQL.

## Desarrollo en Windows

Usa Node.js 22.13 o superior y PostgreSQL 14 o superior. Abre PowerShell en la carpeta donde está `package.json`.

```powershell
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Si PostgreSQL 18 está en tu equipo y el servicio está detenido, puedes iniciarlo desde PowerShell como administrador.

```powershell
Start-Service -Name postgresql-x64-18
```

### Conexión con PostgreSQL

Para una instalación nueva, crea en pgAdmin una base dedicada con codificación UTF8. El usuario de la aplicación debe poder crear las tablas. El entorno local de este proyecto usa `nexo_qx3`. Para conectarte a otra base, cambia `PGDATABASE` en `.env`.

| Variable | Valor en local |
|---|---|
| `PGHOST` | `127.0.0.1` cuando PostgreSQL corre en el mismo equipo |
| `PGPORT` | `5432` si usas el puerto predeterminado |
| `PGDATABASE` | Nombre de la base de Nexo QX |
| `PGUSER` y `PGPASSWORD` | Credenciales del usuario de PostgreSQL |

Para una base remota, usa el host y el puerto del servidor. `DATABASE_URL` tiene prioridad sobre los datos de conexión anteriores. Si usas una cadena de conexión, codifica los caracteres reservados de la contraseña y aplica la configuración TLS del proveedor. Guarda las credenciales en `.env`, que está excluido de Git. [TLS en node-postgres](https://node-postgres.com/features/ssl)

Revisa la base y el usuario que devuelve `db:check` antes de ejecutar los siguientes comandos. `db:init` crea las tablas e índices que falten. Una base existente debe tener un esquema compatible.

```powershell
npm.cmd run db:check
npm.cmd run db:init
npm.cmd run dev
```

Abre [http://localhost:5173](http://localhost:5173). Vite reenvía `/api` al servidor Node en el puerto configurado en `PORT`. El valor predeterminado es 4000. Si fijas `APP_ORIGIN`, usa esa misma dirección en el navegador.

### Acceso al Dashboard

La pantalla de inicio abre Explorar. El menú muestra el Dashboard después de iniciar sesión con una cuenta administradora de Nexo QX. Para crear la primera cuenta, abre otra terminal en la carpeta del proyecto.

```powershell
npm.cmd run admin:create
```

Introduce un correo, tu nombre y una contraseña de al menos 12 caracteres. Son las credenciales de la aplicación. En la misma dirección donde abriste Nexo QX, entra en `/login` o pulsa **Acceso de administrador** al pie del menú. Después de iniciar sesión, puedes abrir `/dashboard`. Para cerrar sesión, vuelve a `/login` y pulsa **Cerrar sesión**.

Para guardar cambios desde el Dashboard, configura `APP_ORIGIN` con la dirección que usas en el navegador, por ejemplo `http://127.0.0.1:5173`, y reinicia el servidor.

## Ejecutar la versión compilada

```powershell
npm.cmd run build
npm.cmd start
```

Node sirve React y la API en [http://localhost:4000](http://localhost:4000). Si usas otro `PORT`, abre ese puerto en el navegador. Si configuraste `APP_ORIGIN`, debe corresponder a la dirección de la instancia compilada.

Para un servidor Linux, consulta la [guía de despliegue](DESPLIEGUE.md). La API de agenda admite consultas y cambios sin una cuenta de Dashboard. Para usar datos reales, protege todo el sitio y la API con un control de acceso como el de la guía.

## Datos iniciales e histórico

Una base nueva arranca con la agenda vacía si mantienes `DEMO_SEED=false`. Usa `DEMO_SEED=true` solo en una base de demostración donde quieras generar horarios ficticios.

El esquema está en `database/01_schema.sql`. Los archivos de datos históricos se guardan aparte. Si tienes una copia privada de `database/02_data.sql`, puedes ejecutar `npm.cmd run db:import` después de `db:init` en una base nueva.

La exportación se hizo por tablas el 23 de noviembre de 2026. Incluye 12 reservas, 94 intervalos ocupados y 4 avisos. Ocho reservas tienen la marca `seed` y quedan fuera de los indicadores de solicitudes. Los conteos y la referencia de origen están en `database/exportacion.json`.

Para guardar una copia de tu base, ejecuta el comando con su nombre real. El respaldo incluye las cuentas y sesiones de esa base, así que guárdalo en privado.

```powershell
pg_dump -U postgres -d nexo_qx3 --no-owner --no-privileges -f nexo_qx_respaldo.sql
```

Si PowerShell no encuentra `pg_dump` o `psql`, usa los ejecutables en la carpeta `bin` de tu instalación de PostgreSQL.

## Código y rutas

- `frontend/` contiene la interfaz y los recursos de las clínicas.
- `backend/` contiene la API, el inicio de sesión y los servicios de reservas y seguimiento.
- `shared/` contiene las clínicas, las tarifas, la disponibilidad y el cálculo de precios.
- `database/` contiene el esquema y la exportación histórica.
- `tests/` contiene las pruebas unitarias y de integración.

| Clínica | Ruta |
|---|---|
| Hemovida | `/clinicas/hemovida` |
| CITIMED | `/clinicas/alameda` |
| Hospital Metropolitano | `/clinicas/rio` |
| Hospital Vozandes | `/clinicas/austral` |

Las fichas de especialidades de Hemovida usan `/clinicas/hemovida/especialidades/:especialidad`.

## Pruebas

```powershell
npm.cmd run build
npm.cmd run typecheck
npm.cmd test
```

Para la prueba de integración, coloca tu copia privada de `database/02_data.sql` y configura `TEST_DATABASE_URL` con una base vacía y desechable cuyo nombre termine en `_test`. La prueba importa registros y crea reservas en esa base.

```powershell
$env:TEST_DATABASE_URL='postgresql://postgres:TU_CLAVE@localhost:5432/nexo_qx_test'
npm.cmd test
Remove-Item Env:TEST_DATABASE_URL
```

Consulta el [registro de pruebas](VERIFICACION.md).

## Problemas frecuentes

- **Error de contraseña**. Revisa `PGUSER` y `PGPASSWORD` en `.env`.
- **`ECONNREFUSED`**. Comprueba que PostgreSQL esté en ejecución y que el host y el puerto sean correctos.
- **La base no existe**. Crea la base indicada en `PGDATABASE` y vuelve a ejecutar `db:check`.
- **Origen no permitido**. Abre la dirección configurada en `APP_ORIGIN`.
- **El Dashboard no aparece**. Entra por `/login` con la cuenta de Nexo QX. Si cambiaste `.env`, reinicia el servidor para que lea los valores nuevos.
- **Puerto ocupado**. Cierra la instancia anterior antes de volver a ejecutar `npm.cmd run dev`.
