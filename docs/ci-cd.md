# aiResort: CI/CD и контроль качества

**Статус:** Draft v0.1  
**Обновлено:** 1 декабря 2026  
**Связанные документы:** [NFR](./non-functional-requirements.md), [архитектура MVP](./architecture-mvp.md), [backlog](./implementation-backlog.md), [OpenAPI](./openapi.yaml)

## 1. Цели и обязательные правила

- Проверять каждый pull request автоматически, до merge в `master`.
- Использовать только синтетические данные и не выдавать production secrets/PPI тестовым workflow.
- Блокировать merge при ошибках lint, type-check, build, OpenAPI validation и тестов; coverage gate расширять до 100% для всего first-party production-кода по мере его появления.
- После merge автоматически выпускать проверенный артефакт в staging, когда будет утверждён provider/runner в РБ.
- Выпускать production только после успешных проверок и ручного подтверждения через защищённое GitHub Environment.
- Не запускать deploy из fork pull requests; production credentials доступны только deploy job после approval.

## 2. Текущий CI и разрыв до целевого CI

В `.github/workflows/ci.yml` добавлена начальная CI-проверка:

1. `npm ci`;
2. `npm run lint`;
3. `npx tsc --noEmit`;
4. `npm run test:coverage` — unit/API tests и 100% statement/branch/function/line coverage для `src/domain/`, `server/src/app.ts` и `server/src/server.ts`;
5. OpenAPI lint для `docs/openapi.yaml`;
6. `npm run build:web`;
7. `npm run build:api`.

**Текущее ограничение:** выбранный стек — Jest/`jest-expo`, PostgreSQL integration tests и Playwright E2E. Jest bootstrap установлен для Expo SDK 58. Fastify app factory, liveness endpoint и запуск сервера проверяются через `Fastify.inject`; текущий 100% gate ограничен доменными и API foundation-модулями и не покрывает весь проект. PostgreSQL и browser E2E tests будут добавлены вместе с соответствующими backend, database и UI stories. До production-поставки необходимо закрыть `OPS-01`: расширить тесты на весь first-party production-код и включить глобальный порог 100% statement/branch/function/line coverage.

## 3. Целевой PR pipeline

```text
pull request
  -> install locked dependencies
  -> lint + TypeScript check
  -> unit tests + coverage threshold (100% all four metrics)
  -> API/contract tests against OpenAPI
  -> integration tests against disposable PostgreSQL
  -> UI/E2E tests at 360 px and desktop viewport
  -> OpenAPI validation
  -> production web build
  -> dependency/security checks
  -> required checks pass -> review/merge
```

Для чисто документальных или инфраструктурных историй неприменимые тестовые уровни явно обосновываются в story/PR, как определено в backlog. Функциональные истории требуют всех применимых уровней.

## 4. Environments и CD

| Environment | Trigger | Secrets/data | Gate |
|---|---|---|---|
| CI/PR | Каждый pull request | Только синтетические данные; production credentials отсутствуют | Все required checks |
| Staging | Merge в `master` | Отдельные staging secrets, синтетические/обезличенные данные; весь storage и runtime сначала проверяются на физическое размещение в РБ | Автоматический deploy после CI |
| Production | Ручной запуск deploy workflow или release tag | Production credentials доступны только защищённому deploy job; production PII не попадает в workflow artifact/log | Protected GitHub Environment с required reviewer; зелёный CI; backup/rollback plan |

Поскольку конкретный инфраструктурный provider пока не выбран, deploy-команды, runner, registry и секреты для staging/production пока не добавлены. Нельзя создавать фиктивный deploy job без целевого окружения. После выбора provider отдельная story должна добавить deployment workflow, health check, migration gate и проверенный rollback.

## 5. Миграции и production-релиз

1. Проверить новую миграцию на пустой PostgreSQL и на предыдущей схеме.
2. До production migration проверить backup, обратимый план или безопасный roll-forward; destructive migration требует отдельного approval.
3. Сначала развернуть совместимый API, затем применить миграцию по согласованному порядку.
4. После deploy проверить readiness/health, основные метрики и журнал ошибок.
5. При сбое остановить rollout; применить проверенный rollback/roll-forward plan. Не удалять данные для восстановления.
6. Все database backups и копии с PII физически остаются в Республике Беларусь.

## 6. Безопасность workflow

- `permissions` по умолчанию минимальны; build workflow получает read-only `contents`.
- Не запускать fork PR-код с production credentials.
- Не использовать production database snapshots для unit, API, integration или UI тестов.
- Не печатать request body, телефон, ФИО, cookie/token, SMS-коды или платёжные данные в CI logs.
- Production environment требует защищённой ветки и reviewer approval.
- Внешние GitHub Actions следует pin-ить на проверенный major/minor, а перед production — на commit SHA; список используемых actions периодически пересматривается.

## 7. Definition of done для CI/CD

- PR pipeline проходит на чистом checkout и lockfile.
- Каждый функциональный first-party production модуль имеет нужные тесты и глобальное покрытие 100% statements, branches, functions и lines.
- OpenAPI валидируется на каждом PR.
- Staging deploy проходит health checks и не использует production secrets.
- Production approval и deploy доказуемо защищены GitHub Environment.
- Provider, backups, logs, media, SMS и artifact flows прошли locality review до использования реальных персональных данных.
