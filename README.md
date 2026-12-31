# YGO Tournament Manager

Gestor de torneos suizos de Yu-Gi-Oh!: registro de jugadores, emparejamientos automáticos o manuales, carga de resultados, tabla de clasificaciones con desempates (OTP, GW%, OGW%), vista de juez para administrar rondas, reloj de ronda con notificaciones, ranking de resultados mensuales, y dos utilidades independientes (contador de life points y "Angelechy").

Frontend en **Angular 19** (standalone components, signals, SSR) y **Tailwind CSS**; backend en **C#** (ASP.NET Core, .NET 10) en `api/`.

## Desarrollo

Hacen falta los dos procesos, cada uno en su terminal:

```bash
dotnet run --project api/FortalezaTcg.Api   # http://localhost:5080
```

```bash
cd frontend
npm install
npm start                                   # http://localhost:4200
```

### Local y desplegado

El frontend lee la dirección del backend (`API_URL`) de un archivo `.env` según el comando:

| Archivo | Se usa en | Valor |
| --- | --- | --- |
| `frontend/.env.development` | `npm start` | `http://localhost:5080` |
| `frontend/.env.production` | `npm run build` | dirección pública del backend |

Para cambios personales crea `.env.development.local` o `.env.production.local` (no van a git). Una variable de
entorno `API_URL` manda sobre todos ellos. El backend distingue los entornos con `appsettings.json` y
`appsettings.Development.json`; en ambos usa el mismo Firebase, así que **lo que pruebes en local se ve en la web
publicada**. Para trabajar en memoria, descomenta la línea de `appsettings.Development.json`.

### Cliente de la API

El frontend no escribe a mano ni rutas ni tipos: al compilar el backend se actualiza `api/openapi.json`, y
`npm start` / `npm run build` generan de ahí `src/app/core/api/schema.ts`. Tras cambiar un endpoint, compila el
backend y ejecuta `npm run generate:api`; si algo del frontend ya no encaja, TypeScript lo marca. `openapi.json`
sí va a git, porque el despliegue del frontend lo necesita.

```bash
dotnet test api   # pruebas del backend, sin red
```

Los comandos `npm` de abajo se ejecutan desde `frontend/`.

## Resultados mensuales

Cualquiera ve el ranking; para anotar puntos hay que iniciar sesión. Cada mes aparece solo al anotar sus primeros
puntos. Hasta el primer cambio guardado se muestra `api/FortalezaTcg.Api/Data/initial-results.json` (diciembre de 2026).

Se guardan en el nodo `resultados` de Firebase, que las reglas mantienen **cerrado**: si se abriera, cualquiera podría
cambiarlos sin pasar por el login. El backend entra con el secreto de la base de datos, en la variable de entorno
`Firebase__Secret` (consola de Firebase → Configuración del proyecto → Cuentas de servicio → Secretos de la base de
datos). Sin él, la vista responde "El servicio no está disponible". Nunca lo subas a git.

Los usuarios están en `Auth:Users` de `appsettings.json`, con la contraseña cifrada. Para cambiar una:

```bash
dotnet run --project api/FortalezaTcg.Api -- hash-password "nueva contraseña"
```

y pega el resultado ahí o, mejor, en la variable de entorno `Auth__Users__Admin` de Render, que manda sobre el archivo.

## Build de producción

```bash
npm run build
```

Genera `frontend/dist/angular-app/browser` (sitio estático prerenderizado, una página por ruta) y `frontend/dist/angular-app/server` (servidor Node opcional para SSR bajo demanda).

## Despliegue

Cada push a `main` ejecuta `.github/workflows/deploy.yml`: pruebas → imagen del backend en GitHub Container
Registry → Render → espera a que responda la versión nueva → frontend en GitHub Pages. Si algo falla, la web
publicada no cambia. Los pull requests no lo ejecutan: prueba y compila en local antes de unirlos.

El backend corre en el plan gratuito de Render: 750 horas al mes (alcanza para un servicio) y se duerme tras
15 minutos sin tráfico, por lo que la primera visita puede tardar cerca de un minuto. Debe haber **una sola
instancia**: los cambios se serializan y se avisan en vivo desde la memoria del proceso.

### Configuración inicial (una vez)

1. Sube los cambios a `main`. El workflow publica la imagen y se detiene en "Deploy the image to Render".
2. En GitHub: tu perfil → Packages → `fortaleza-tcg-api` → Package settings → cambia la visibilidad a **Public**.
3. En [Render](https://dashboard.render.com): New → Blueprint → elige este repositorio (lee `render.yaml`).
4. Si la dirección del servicio no es la de `frontend/.env.production`, corrígela ahí.
5. En Render: el servicio → Settings → **Deploy Hook**, cópialo. En GitHub: Settings → Secrets and variables →
   Actions → New repository secret, con nombre `RENDER_DEPLOY_HOOK`.
6. Vuelve a ejecutar el workflow desde la pestaña Actions.

Si el frontend se publica en otro dominio, agrégalo a `Cors:Origins` en `appsettings.json`.

## Estructura

- `api/FortalezaTcg.Api/` — backend:
  - `Domain/` — reglas puras: emparejamiento suizo, clasificaciones, cambios del torneo y juegos de Dinámicas.
  - `Services/` — estado y orquestación; `Infrastructure/` — Firebase, YGOPRODeck y eventos en vivo; `Endpoints/` — rutas HTTP.

- `frontend/src/app/core/` — modelos, cliente de la API y servicios (`TournamentService`, `ClockService`, etc.), independientes de la UI.
- `frontend/src/app/ui/` — librería de componentes/directivas de UI reutilizables (botón, card, diálogos, tabs, tabla, etc.).
- `frontend/src/app/features/tournament/` — componentes propios del torneo (registro, emparejamientos, tabla de posiciones, controles).
- `frontend/src/app/pages/` — las páginas enrutadas: torneo (`/`), juez (`/judge`), resultados mensuales (`/resultados`, y `/resultados/editar` con usuario), life points (`/life-points`), Angelechy (`/angelechy`) y Dinámicas (`/dinamicas`).
- `frontend/src/app/layout/` — cabecera, menú de navegación y reloj de ronda, compartidos por toda la app.

La persistencia del torneo y del reloj de ronda la hace el backend contra Firebase Realtime Database (nodos `torneo` y `reloj`, vía REST), y avisa de cada cambio a todos los dispositivos por `/api/events` (server-sent events); los contadores de life points/Angelechy usan `localStorage`.
