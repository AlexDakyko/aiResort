# aiResort

An Expo and React Native project for web, Android, and iOS.

## Development

```powershell
npm start
npm run web
npm run android
npm run ios
```

## Web build

```powershell
npm run build:web
```

## Tests

```powershell
npm test
npm run test:coverage
```

The current 100% coverage gate applies to `src/domain/` and the Fastify API
factory/server modules. It is not yet a project-wide coverage gate.

## API development

```powershell
npm run api:dev
npm run build:api
npm run api:start
```

## Project documentation

- [Project vision](docs/project-vision.md)
- [MVP requirements](docs/mvp-requirements.md)
- [Non-functional requirements](docs/non-functional-requirements.md)
- [Architecture proposal](docs/architecture-mvp.md)
- [Entity model and user flows](docs/domain-model-and-user-flows.md)
- [Prioritized implementation backlog](docs/implementation-backlog.md)
- [Master task list](docs/task-list.md)
- [UX screen inventory](docs/ux-screen-inventory.md)
- [UX navigation and primary actions](docs/ux-navigation-and-actions.md)
- [API guide](docs/api.md) and [OpenAPI contract](docs/openapi.yaml)
- [CI/CD policy](docs/ci-cd.md)
- [Project handoff and next steps](ToDo.md)

## Current development status

The project currently has a demonstration React Native web prototype, domain logic,
Fastify health-endpoint foundation, project documentation, CI checks, and an
OpenAPI draft. The demo UI is not an approved production design.

Implementation is gated by requirements and mockup approval. PostgreSQL migrations,
production authentication, persistent API workflows, and production UI stories
remain pending. See [ToDo.md](ToDo.md) and the numbered [implementation backlog](docs/implementation-backlog.md#10-нумерованный-план-задач-и-подзадач).
