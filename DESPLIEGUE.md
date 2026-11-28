# Despliegue de Nexo QX en Linux

Node.js 24 sirve React y la API en el mismo dominio. systemd mantiene el proceso en ejecución. Caddy ofrece HTTPS y protege el sitio completo, incluida la API de reservas. En una red interna también puedes limitar el acceso mediante una VPN.

Reemplaza `nexo.midominio.com` por el dominio que uses en DNS, `APP_ORIGIN` y Caddy.

## 1. Copiar y compilar la aplicación

Instala Node.js 24 con npm para la cuenta del servicio. Guarda la ruta de `node` para configurar systemd. [Descargas de Node.js](https://nodejs.org/en/download)

```bash
node --version
npm --version
command -v node
```

Sube el código por SSH o clónalo desde un repositorio privado. Ejecuta los comandos desde la carpeta que contiene `package.json`. Crea el usuario `nexoqx` una vez por servidor.

```bash
sudo useradd --system --user-group --home-dir /opt/nexo-qx --shell /usr/sbin/nologin nexoqx
sudo install -d -o nexoqx -g nexoqx -m 0750 /opt/nexo-qx /opt/nexo-qx/database
sudo cp -R backend frontend shared package.json package-lock.json tsconfig.json vite.config.ts /opt/nexo-qx/
sudo install -m 0644 database/01_schema.sql /opt/nexo-qx/database/01_schema.sql
sudo chown -R nexoqx:nexoqx /opt/nexo-qx/backend /opt/nexo-qx/frontend /opt/nexo-qx/shared

cd /opt/nexo-qx
sudo -H -u nexoqx node --version
sudo -H -u nexoqx npm ci --include=dev
sudo -H -u nexoqx npm run build
```

## 2. Vincular PostgreSQL

Usa una base dedicada y un rol con acceso a sus tablas. Si la base es compartida, asigna un esquema propio a Nexo QX y configura el `search_path` del rol. La aplicación consulta las tablas sin indicar el esquema. [Configuración por rol y base en PostgreSQL](https://www.postgresql.org/docs/current/sql-alterrole.html)

Si PostgreSQL está en el mismo servidor Linux y quieres empezar con una base nueva, estos comandos crean el rol y la base. `\password` solicita la contraseña de forma interactiva.

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1
```

```sql
CREATE ROLE nexoqx_app LOGIN;
\password nexoqx_app
CREATE DATABASE nexo_qx OWNER nexoqx_app;
\q
```

Para usar un esquema dedicado, conecta `psql` a la base compartida y ejecuta estos comandos con el rol `nexoqx_app` ya creado. Cambia `base_compartida` por su nombre real.

```sql
GRANT CONNECT ON DATABASE base_compartida TO nexoqx_app;
CREATE SCHEMA nexo_qx AUTHORIZATION nexoqx_app;
ALTER ROLE nexoqx_app IN DATABASE base_compartida SET search_path TO nexo_qx;
```

Crea el archivo de configuración en el servidor y déjalo accesible para la cuenta del servicio.

```bash
sudo touch /opt/nexo-qx/.env
sudo chown root:nexoqx /opt/nexo-qx/.env
sudo chmod 0640 /opt/nexo-qx/.env
sudoedit /opt/nexo-qx/.env
```

Con PostgreSQL en el mismo servidor, escribe lo siguiente y completa las credenciales de tu rol.

```dotenv
APP_ORIGIN=https://nexo.midominio.com
HOST=127.0.0.1
PORT=4000
DEMO_SEED=false
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=nexo_qx
PGUSER=nexoqx_app
PGPASSWORD='CLAVE_DEL_ROL'
```

Para un PostgreSQL remoto, conserva `APP_ORIGIN`, `HOST`, `PORT` y `DEMO_SEED`. Usa `DATABASE_URL` con el nombre DNS de PostgreSQL y la configuración TLS del proveedor. Si escribes la URL a mano, codifica los caracteres reservados de la contraseña, como `@`, `#` y `%`.

```dotenv
DATABASE_URL='postgresql://nexoqx_app:CLAVE_CODIFICADA@db.midominio.com:5432/nexo_qx?sslmode=verify-full'
```

Si PostgreSQL usa una CA privada, configura Node para que confíe en el certificado del proveedor. Permite la conexión desde el servidor de la aplicación mediante una red privada, una VPN o una regla de firewall limitada a ese servidor. Si PostgreSQL corre en una PC con Windows, usa la dirección de esa PC en la red privada. `127.0.0.1` apunta al servidor donde corre Node. [TLS en node-postgres](https://node-postgres.com/features/ssl)

Comprueba la conexión desde Linux como la cuenta del servicio.

```bash
cd /opt/nexo-qx
sudo -H -u nexoqx npm run db:check
```

Verifica que el nombre devuelto por `db:check` sea el esperado. Para un esquema dedicado dentro de una base compartida, comprueba también que `SELECT current_schema();` devuelva `nexo_qx` al conectarte con el rol de la aplicación.

Ejecuta `db:init` para crear las tablas en una base o un esquema vacío. Si ya existe el esquema de Nexo QX, pasa a la cuenta de administrador. La agenda arranca vacía con `DEMO_SEED=false` y una base recién inicializada.

```bash
sudo -H -u nexoqx npm run db:init
```

Si aún no tienes un administrador de NEXO QX, créalo con correo, nombre y una contraseña de entre 12 y 256 caracteres. Su cuenta sirve para `/login` y el Dashboard.

```bash
sudo -H -u nexoqx npm run admin:create
```

## 3. Ejecutar Node como servicio

Crea `/etc/systemd/system/nexo-qx.service` con `sudoedit`. Sustituye `/usr/local/bin/node` por la ruta obtenida con `command -v node` si es distinta. La aplicación lee su `.env` desde `WorkingDirectory`. [Configuración de servicios systemd](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html)

```ini
[Unit]
Description=NEXO QX
After=network-online.target
Wants=network-online.target

[Service]
User=nexoqx
Group=nexoqx
WorkingDirectory=/opt/nexo-qx
Environment=NODE_ENV=production
ExecStart=/usr/local/bin/node --import tsx backend/index.ts
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now nexo-qx
sudo systemctl status nexo-qx --no-pager
curl --fail --silent --show-error --output /dev/null http://127.0.0.1:4000/api/planner
```

Si falla la consulta de agenda, revisa `sudo journalctl -u nexo-qx -n 50 --no-pager` y ejecuta de nuevo `npm run db:check` como `nexoqx` desde `/opt/nexo-qx`.

## 4. Configurar HTTPS y acceso al sitio

Instala Caddy 2.8 o posterior. Crea un registro DNS para el dominio que apunte al servidor y permite el tráfico hacia Caddy en los puertos TCP 80 y 443 para el HTTPS automático. Mantén Node en `127.0.0.1:4000` y PostgreSQL en su red privada. [Instalar Caddy](https://caddyserver.com/docs/install) · [HTTPS automático](https://caddyserver.com/docs/automatic-https)

Genera un hash con `caddy hash-password` para cada usuario autorizado. Usa credenciales de Caddy independientes de las de `/login`. [Autenticación en Caddy](https://caddyserver.com/docs/caddyfile/directives/basic_auth)

```bash
caddy version
caddy hash-password
sudoedit /etc/caddy/Caddyfile
```

Añade el bloque para tu dominio. Sustituye `HASH_GENERADO` por el resultado del comando y agrega una línea por usuario.

```caddyfile
nexo.midominio.com {
    basic_auth {
        operaciones HASH_GENERADO
    }

    reverse_proxy 127.0.0.1:4000 {
        header_up -Authorization
    }
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

Desde otro equipo, comprueba que una petición sin credenciales recibe `401` y que la misma petición autenticada devuelve `200`. El segundo comando solicita la contraseña de Caddy.

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://nexo.midominio.com/api/planner
curl -sS -o /dev/null -w '%{http_code}\n' --user operaciones https://nexo.midominio.com/api/planner
```

Abre `https://nexo.midominio.com` en el navegador. Introduce las credenciales de Caddy para acceder al sitio y las de NEXO QX en `/login` para abrir el Dashboard. Si cambias `APP_ORIGIN` o las credenciales de PostgreSQL, reinicia Node con `sudo systemctl restart nexo-qx`.
