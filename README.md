# Shape Up Tracker

A small, complete template for a full-stack project: a contract-first REST API and an Angular client.

![Project overview with its progress and hill chart](docs/images/overview.png)

Move a task along the hill to show whether it is still being figured out or being built:

![Dragging a task over the hill chart](docs/images/hill-chart.gif)

| Projects and their pitch status | The Shape Up pitch |
| --- | --- |
| ![List of projects](docs/images/projects.png) | ![Pitch of a project](docs/images/pitch.png) |

![Tasks of a use case with assignees, tags and progress](docs/images/tasks.png)

The screenshots use made-up data: [`scripts/demo-data.sql`](scripts/demo-data.sql) loads it on a local setup.

```
db/                          PostgreSQL schema (source of truth for the database)
shapeup-tracker-backend/     Quarkus API, hexagonal architecture
shapeup-tracker-frontend/    Angular 22 + Tailwind CSS 4
docker-compose.yml           The whole stack: PostgreSQL, Keycloak, API, UI
keycloak/                    Keycloak realm `shapeup` (imported on first start)
```

## Run it

Only Docker is needed. Everything is built from source inside the images.

```shell
cp .env.example .env              # choose your users and passwords
docker compose up -d --build      # PostgreSQL, Keycloak, API and UI
```

| What | Where |
| --- | --- |
| UI | http://localhost:4200 (`APP_USER` / `APP_USER_PASSWORD` from `.env`) |
| API | http://localhost:8090 (docs at `/q/swagger-ui`) |
| Keycloak admin | http://localhost:8180 (`KEYCLOAK_ADMIN` from `.env`) |

Stop with `docker compose down`; add `-v` to also wipe the data (database and Keycloak users).
The first start is slow while Maven and npm download dependencies; later builds reuse the cache.

### Credentials (`.env`)

Every credential comes from `.env`, which git ignores; `.env.example` lists them all.

| Variables | What they are |
| --- | --- |
| `DB_USERNAME`, `DB_PASSWORD` | PostgreSQL superuser. Keycloak and the API connect with it. |
| `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD` | Keycloak admin console |
| `APP_USER`, `APP_USER_PASSWORD`, `APP_USER_EMAIL`, `APP_USER_FIRST_NAME`, `APP_USER_LAST_NAME` | Your user in the app |

They are applied **only on the first start**: PostgreSQL reads them when its volume is empty, Keycloak
creates its admin once and imports `keycloak/shapeup-realm.json` (whose `${APP_USER}` placeholders read these
variables) only when the realm does not exist. To change them later, edit `.env` and run:

```shell
scripts/apply-env.sh
```

It changes each credential where it lives (PostgreSQL, the Keycloak admin, your app user) and starts the
services in the order that works: the database, then Keycloak with the new password, then the rest. The stack
may be running or stopped, but do not run `docker compose up` between editing `.env` and running the script. If Keycloak no longer accepts the admin password in `.env`, it asks for the current one.
Changing `KEYCLOAK_ADMIN` renames the existing admin. Renaming `APP_USER` keeps your Keycloak id, so you keep
your projects. `DB_USERNAME` cannot change on an existing database.

Variables exported by your shell win over `.env` in `docker compose`. Tools such as the oh-my-zsh `dotenv`
plugin export `.env` when you enter the folder and keep the old values after you edit it: open a new shell (or
`cd` out and back) after changing `.env`. The script warns when the two differ.

**Ports in use?** The host ports are fixed (4200, 8090, 8180) because the Keycloak realm and the UI
config point at them. Only PostgreSQL's can change: set `DB_PORT` in `.env` (default 5432).

### Developing with live reload

Run only the infrastructure in containers and the apps on your machine:

```shell
docker compose up -d postgres keycloak
cp .env shapeup-tracker-backend/.env                     # the backend dev mode reads its own copy
(cd shapeup-tracker-backend && ./mvnw quarkus:dev)       # API on http://localhost:8090
(cd shapeup-tracker-frontend && npm install && npm start) # UI on http://localhost:4200
```

If you already run a PostgreSQL on port 5432, set `DB_PORT` (the backend's dev mode reads it too) or skip
the postgres container and run `db/shapeup.sql` in yours to create the empty database. Reset the compose database with `docker compose down -v`.

## Database changes

[Flyway](https://flywaydb.org) applies pending migrations when the backend starts, so updating is just
`docker compose up -d --build`. To change the schema, add a file to
`shapeup-tracker-backend/src/main/resources/db/migration` named `V<next number>__<description>.sql`.
Never edit a migration that has already been applied.

## Users, members and roles

Keycloak (realm `shapeup`) owns identity: sign-in, passwords and accounts. The API only validates the bearer
token. On each visit the backend copies the user's id (`sub`), email and name into its `users` table, so
teammates can be found by email ("just-in-time provisioning").

Access is decided per project, by its members (`project_members`):

| Role | Can |
| --- | --- |
| Viewer | Read everything and export it |
| Editor | Also change the pitch, use cases, tasks and ADRs |
| Owner | Also bet on, shelve and ship the pitch, add and remove members, change roles and delete the project |

The creator of a project is its owner, and a project always keeps at least one owner. Owners add people by
email in the **Members** tab; the person must have signed in once. Any member can leave. Projects you do not
belong to answer 404; actions your role does not allow answer 403. See
[ADR-0001](docs/adr/0001-project-roles-in-the-application-database.md) for why roles live here and not in Keycloak.

The realm creates your user from `APP_USER*` in `.env`, plus a local-only `teammate` / `teammate` for trying
roles: delete it before any real deployment. Keycloak imports the realm only when it does not exist yet; on an existing setup create extra
users in the admin console (http://localhost:8180).

## Pitch

Each project has a Shape Up pitch in its **Pitch** tab: problem, solution, rabbit holes and no-gos, next to the appetite.
Every part is optional, and the tab shows how many are written. The exported document starts with the pitch.

A pitch moves through a lifecycle, shown as a badge next to the project name:

| State | Meaning | Next |
| --- | --- | --- |
| Shaping | Being written | Pitched (once all four parts are written) |
| Pitched | Waiting for a decision | Bet, Shelved, or back to Shaping |
| Bet | The team is building it | Shipped |
| Shipped | Built and released | — |
| Shelved | Not now | Shaping |

Editors shape, pitch and withdraw; only owners bet, shelve and ship. The pitch and the appetite can only change
while shaping, because they are what gets bet on. See [ADR-0002](docs/adr/0002-pitch-lifecycle-as-a-state-machine.md).

## Tags

Use cases and tasks accept up to 10 free tags, typed as a comma separated list. They are stored in lower case.
Click a tag above a list to filter it.

## Architecture decision records

Each project keeps its own ADRs, numbered ADR-001, ADR-002... with status (proposed, accepted, rejected,
deprecated or superseded), date, context, decision and consequences.

## Text formatting

Preconditions, course of action, postconditions and the ADR texts support `#` headings, `-` or `*` bullets and
`1.` numbered lists (indent to nest), both on screen and in the exports.

## Export the documentation

On a project page, **Export PDF** and **Export LaTeX** download all its use cases with their tasks, and its ADRs
(`GET /projects/{id}/export/pdf` and `/export/latex`). The `.tex` file compiles with XeLaTeX or pdfLaTeX, for
example in Overleaf. The PDF is built with XeLaTeX, which the Docker image includes; when running with
`quarkus:dev` install it yourself (Ubuntu: `sudo apt install texlive-xetex texlive-latex-recommended texlive-fonts-recommended lmodern`).

## Tests

```shell
(cd shapeup-tracker-backend && ./mvnw verify)         # needs Docker (Dev Services)
(cd shapeup-tracker-frontend && npm test -- --watch=false)
```

## Architecture

**Backend** — `domain` (rules, no framework) → `application` (use cases behind ports) → `framework/adapters`
(REST and persistence). Dependencies point inward only. The OpenAPI file is the contract; controllers
implement the generated interfaces.

| Layer | Tested with |
| --- | --- |
| Domain models | Plain unit tests |
| Application services | Unit tests with the ports mocked (no framework, no DB) |
| REST + persistence | `@QuarkusTest` against a real PostgreSQL |
| Contract | `OpenApiContractTest` keeps the contract and the domain limits aligned |

Every service asks one class, `ProjectAccess`, what the current user may do in a project, so the rules cannot
drift apart between projects, use cases, tasks, ADRs and exports.

**Frontend** — feature folders (`features/projects`, `use-cases`, `tasks`, `adrs`, `members`) over a `core` layer.

- `core/api`: abstract classes (`ProjectsApi`, …) describe what the UI needs; `Http*Api` classes are the
  adapters. They are bound in one place, `app.config.ts` (dependency inversion).
- Pages load data and own state (signals); forms are presentational and only validate and emit.
- Tests use in-memory API doubles (`core/testing`), so no HTTP and no mocks are needed.
- The backend URL is in `core/api/api-config.ts`. CORS for `http://localhost:4200` is on in the backend dev
  profile; in production set `CORS_ORIGINS`.

## Working test-first

1. Backend: write the failing test (domain → service → controller), then the code. Change `openapi.yaml`
   first for anything that alters the API, then mirror it in `frontend/src/app/core/models`.
2. Frontend: add the API method and its spec in `http-apis.spec.ts`, then a component spec against the
   in-memory double, then the component.
