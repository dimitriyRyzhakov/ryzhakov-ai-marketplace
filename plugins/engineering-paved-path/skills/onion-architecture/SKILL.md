---
name: onion-architecture
description: Onion architecture for TypeScript/Node backends — rings, the inward-only dependency rule, ports and adapters, and where HTTP routes, Zod parsing, database queries, transactions, external SDK calls and DI wiring belong. Use when adding or changing a backend module, endpoint, service, repository, adapter, port or job; moving backend files; reviewing backend imports; deciding where backend code goes; or when asked "where should this live" for server code, "onion", "layers", "clean architecture", "ports and adapters", "архітектура бекенду", "де це покласти на сервері". Not for Fastify or Zod API details — those are in fastify-best-practices and zod.
---

# Onion architecture

Goal: business rules never depend on the web framework, the ORM, the database or an SDK, so each
can change or be faked in a test without touching the core. Code samples: [examples.md](examples.md).
Sources and rationale: [references.md](references.md) (humans only).

Not here: route/plugin API details → `fastify-best-practices`. Schema-writing details → `zod`.

## The model

Rings, inner → outer. **Source imports point inward only.** An inner ring declares the interface
(a **port**) it needs; an outer ring implements it (an **adapter**); the composition root wires them.

| Ring | Holds | May import |
|---|---|---|
| **Domain** | contracts/types, invariants, pure rules and calculations | zod, other Domain files |
| **Application** | use cases: orchestrate Domain + ports, decide transaction boundaries, throw application errors | Domain, ports |
| **Infrastructure** | ports implemented with the ORM, DB driver, SDKs, git, fs, jobs, SSE | Domain, ports, any library |
| **Presentation** | HTTP: parse request, call one use case, map to DTO | Application, Domain |
| **Composition root** | creates concrete classes and wires ports to adapters | everything |

## Mapping rings to your project

Read the project's `CLAUDE.md` / `AGENTS.md` (root and package) first; they win on conflict.
A common file-role mapping for a module-per-feature backend:

| Ring | Typical home |
|---|---|
| Domain | `contracts/*` (Zod schemas as domain types), `modules/<m>/domain.ts`, `modules/<m>/constants.ts`, `errors.ts` |
| Application | `modules/<m>/service.ts`, orchestrators, `modules/<m>/ports.ts` (repository + narrow dependency interfaces), a shared `ports.ts` for external systems (LLM, Git, GitHub, secrets, auth) |
| Infrastructure | `modules/<m>/repository.ts`, `adapters/<x>/**`, `db/**`, jobs, SSE, logging |
| Presentation | `modules/<m>/routes.ts`, DTO mappers in `modules/<m>/helpers.ts` |
| Composition root | `container.ts`, `app.ts`, `server.ts`, `modules/index.ts` |

If the project already has a different layout, map its folders onto the rings instead of moving
them. A pure library package (no I/O) is entirely Domain plus the adapters it ships.

## Rules

### CRITICAL — dependency direction
- NEVER import outward. Domain imports nothing from the app; Application never imports
  Infrastructure or Presentation; Infrastructure never imports routes or services.
- `adapters/**` NEVER imports `modules/**`. A constant both need moves inward (contracts or the
  module's `constants.ts` exposed through a port), not outward.
- A pure core package imports only its schema library and shared contracts. Its only side effects go
  through injected ports. The app adapts to the core, never the reverse.
- A module NEVER imports another module's repository or internals. Reuse via its service, a shared
  repository exposed by the container, or a `modules/_shared/` folder.
- Needing an outward import means a port is missing: declare the interface inward, implement outward.

### CRITICAL — containment of tools
- **ORM / DB driver**: ORM imports, schema files and inferred row types appear ONLY in repositories
  and `db/`. The driver only in the DB client file. A repository returns contract/domain types through
  a mapper (`rowToX`); row types never cross into services or routes.
- **SDKs** (GitHub, LLM, git, parsers, CLIs) ONLY inside `adapters/<x>/`, behind a port. Wrap their
  errors in an application error type before they leave the adapter.
- **Web framework** types (request, reply, instance) ONLY in routes, the app factory and plugins.
  Services never see a request or reply — pass parsed values.

### HIGH — thin routes, parse at the edge
- A route: a schema for params / query / body, request context, ONE service call, DTO mapping.
  No DB handle, no loops of writes, no business `if`s.
- Parse, don't validate: Zod parses every inbound edge — HTTP in routes; third-party API responses and
  JSON columns in adapters/repositories. Inner rings trust the typed value; no re-parsing in services.
- If contracts are copied between packages (server and client), change every copy in the same change.
  New fields read from existing stored data are optional / nullable.
- Errors: throw application error subclasses (`NotFoundError`, `ValidationError`, …) from any ring;
  one error handler builds the response envelope. Never build error replies in routes.

### HIGH — ports and DI
- Ports live in the ring that uses them: module-local → `modules/<m>/ports.ts`; external systems
  shared across modules → one shared ports file. Name by capability (`DiffSource`, `PullStore`),
  not technology (`DrizzlePullRepo` is the adapter's name).
- New services take an explicit deps object of ports (`{ repo: PullStore; git: GitClient }`), built
  in the composition root. NEVER pass the whole container into new code (service locator). Existing
  services: narrow the deps when you touch them.
- Only the composition root calls `new` on adapters/repositories.
- A function under `adapters/` that does no I/O (e.g. string → parsed diff) is Domain code in the
  wrong folder: move it inward, don't wrap it in a port.

### MEDIUM — transactions, jobs, tests
- The use case decides the transaction boundary; the ORM implements it. Expose a `UnitOfWork.run(fn)`
  port (or repo methods accepting a `tx`). Keep only DB work inside a transaction — no LLM, HTTP or
  git calls (pool starvation).
- Job handlers are presentation-like entry points: parse payload, call a use case. Never rethrow from
  a fire-and-forget path.
- Test by ring: Domain + Application → hermetic unit tests with in-memory port fakes;
  repositories → integration tests against a real database; routes → in-process HTTP injection.
  If a service test needs a database, a port is missing.

### MEDIUM — right-size
- A module with no business rules needs no `domain.ts`; no port with one implementation and no test
  fake. Add the ring when the second consumer or the first fake appears.
- Don't create `domain/ application/ infrastructure/` folders inside every module unless the project
  already does — rings can be mapped by file role.

## Placement — decide in order

1. **Pure rule / calculation / invariant?** → `domain.ts` or contracts, or the pure core package.
2. **Orchestrates steps, decides what happens?** → `service.ts` (use case).
3. **Talks SQL?** → `repository.ts` behind a port in `ports.ts`.
4. **Talks to an external API, LLM, git, fs, a CLI?** → `adapters/<x>/` behind a port.
5. **HTTP shape, status, DTO?** → `routes.ts` / `helpers.ts` mapper.
6. **Wiring, `new`, choosing an implementation?** → composition root.

## Review checklist

- [ ] Each new file's ring is obvious from its name/path.
- [ ] No ORM / schema / row-type import outside repositories and `db/`.
- [ ] No SDK import outside `adapters/`; no `modules` import inside `adapters/`.
- [ ] Routes: schema, one service call, DTO out; no DB handle.
- [ ] New service takes a deps object of ports, wired in the composition root.
- [ ] Multi-write use case has an explicit transaction boundary with no network calls inside.
- [ ] A pure core package gains no I/O and no app import.
- [ ] The project's architecture lint (e.g. dependency-cruiser, eslint-plugin-boundaries) and typecheck pass.
