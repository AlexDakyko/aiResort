# aiResort: модель сущностей и пользовательские потоки

**Статус:** Draft for review  
**Версия:** 0.1  
**Обновлено:** 2 декабря 2026
**Источник требований:** [MVP Requirements](./mvp-requirements.md)  
**Связанные документы:** [MVP Architecture](./architecture-mvp.md), [NFR](./non-functional-requirements.md)

В репозитории до этой версии не было ER-диаграммы или завершённых диаграмм пользовательских потоков. Здесь зафиксировано проектное предложение, которое нужно согласовать до миграций БД и реализации экранов/API.

## 1. Предлагаемая ER-модель

```mermaid
erDiagram
    USER_ACCOUNT {
        uuid id PK
        string login UK
        string role "PATIENT | SUPER_ADMIN | ACCOUNTANT"
        string password_hash
        boolean phone_verified
        string status
        datetime created_at
    }

    AUTH_SESSION {
        uuid id PK
        uuid user_account_id FK
        string session_token_hash UK
        datetime created_at
        datetime expires_at
        datetime revoked_at
    }

    PATIENT {
        uuid id PK
        string full_name
        string phone_number
        date check_in_date
        date check_out_date
        string status
    }

    ROOM {
        uuid id PK
        string building
        string room_number
    }

    PATIENT_STAY {
        uuid id PK
        uuid patient_id FK
        uuid room_id FK
        date starts_on
        date ends_on
    }

    PROCEDURE {
        uuid id PK
        string name
        text description
        text benefit
        int duration_minutes
        int recommended_sessions
        string billing_type
        decimal price_per_session
        string status
    }

    SPECIALIST {
        uuid id PK
        string full_name
        text activity_direction
        int experience_years
        text education
        uuid location_id FK
        string status
    }

    SPECIALIST_PROCEDURE {
        uuid specialist_id PK, FK
        uuid procedure_id PK, FK
    }

    LOCATION {
        uuid id PK
        string building
        int floor
        string room_number
        string label
    }

    AVAILABILITY_WINDOW {
        uuid id PK
        uuid specialist_id FK
        int weekday
        time starts_at_local
        time ends_at_local
        string timezone
    }

    AVAILABILITY_BREAK {
        uuid id PK
        uuid specialist_id FK
        int weekday
        time starts_at_local
        time ends_at_local
        string timezone
        date effective_from
        date effective_to
    }

    AVAILABILITY_EXCEPTION {
        uuid id PK
        uuid specialist_id FK
        datetime starts_at_utc
        datetime ends_at_utc
        string type "CLOSED | EXTRA_HOURS"
        uuid created_by_account_id FK
        datetime created_at
    }

    BOOKING {
        uuid id PK
        uuid patient_id FK
        uuid procedure_id FK
        uuid specialist_id FK
        uuid location_id FK
        uuid created_by_account_id FK
        decimal price_per_session_snapshot
        datetime hold_expires_at
        string payment_location_snapshot
        datetime created_at
    }

    BOOKING_SESSION {
        uuid id PK
        uuid booking_id FK
        uuid patient_id FK
        uuid specialist_id FK
        datetime starts_at_utc
        datetime ends_at_utc
        string status
        datetime cancelled_at
    }

    PAYMENT_CONFIRMATION {
        uuid id PK
        uuid booking_id FK, UK
        uuid confirmed_by_account_id FK
        decimal amount
        string currency "BYN"
        string payment_method
        string payment_method_details
        string receipt_reference
        datetime confirmed_at
        uuid reversed_by_account_id FK
        datetime reversed_at
    }

    MEDIA_ASSET {
        uuid id PK
        uuid procedure_id FK
        uuid specialist_id FK
        string storage_key
        string media_type
        int display_order
    }

    PHONE_VERIFICATION {
        uuid id PK
        uuid patient_id FK
        string code_hash
        datetime expires_at
        int attempts
        datetime consumed_at
    }

    NOTIFICATION {
        uuid id PK
        uuid recipient_account_id FK
        uuid booking_id FK
        string type
        json payload
        datetime read_at
        datetime created_at
    }

    OUTBOX_EVENT {
        uuid id PK
        uuid booking_id FK
        string event_type
        json payload
        datetime occurred_at
        datetime processed_at
        int attempts
    }

    AUDIT_EVENT {
        uuid id PK
        uuid actor_account_id FK
        string action
        string entity_type
        uuid entity_id
        datetime occurred_at
        json safe_metadata
    }

    USER_ACCOUNT o|--o| PATIENT : "patient account link"
    USER_ACCOUNT ||--o{ AUTH_SESSION : authenticates
    PATIENT ||--o{ PATIENT_STAY : occupies
    ROOM ||--o{ PATIENT_STAY : contains
    SPECIALIST ||--o{ SPECIALIST_PROCEDURE : qualified_for
    PROCEDURE ||--o{ SPECIALIST_PROCEDURE : performed_by
    LOCATION ||--o{ SPECIALIST : assigned_location
    SPECIALIST ||--o{ AVAILABILITY_WINDOW : has
    SPECIALIST ||--o{ AVAILABILITY_BREAK : has
    SPECIALIST ||--o{ AVAILABILITY_EXCEPTION : has
    PATIENT ||--o{ BOOKING : owns
    PROCEDURE ||--o{ BOOKING : booked_as
    SPECIALIST ||--o{ BOOKING : delivered_by
    LOCATION ||--o{ BOOKING : occurs_at
    USER_ACCOUNT ||--o{ BOOKING : creates
    BOOKING ||--|{ BOOKING_SESSION : contains
    PATIENT ||--o{ BOOKING_SESSION : "interval guard"
    SPECIALIST ||--o{ BOOKING_SESSION : "interval guard"
    BOOKING ||--o| PAYMENT_CONFIRMATION : payment
    USER_ACCOUNT ||--o{ PAYMENT_CONFIRMATION : confirms
    PROCEDURE o|--o{ MEDIA_ASSET : illustrates
    SPECIALIST o|--o{ MEDIA_ASSET : portrait
    PATIENT ||--o{ PHONE_VERIFICATION : verifies
    USER_ACCOUNT ||--o{ NOTIFICATION : receives
    BOOKING o|--o{ NOTIFICATION : about
    BOOKING o|--o{ OUTBOX_EVENT : emits
    USER_ACCOUNT ||--o{ AUDIT_EVENT : performs
```

### Правила целостности, которые схема обязана поддержать

1. `USER_ACCOUNT.role` — одна активная роль на аккаунт. Пациентский аккаунт связан максимум с одной карточкой пациента; карточка одновременно связана максимум с одним активным аккаунтом.
2. `AUTH_SESSION` хранит только hash opaque session token; raw token передаётся только в `Secure`/`HttpOnly` cookie и никогда не попадает в логи.
3. Одна комната может иметь несколько одновременных `PATIENT_STAY`; поиск по комнате всегда возвращает список пациентов, не единственную запись.
4. `SPECIALIST_PROCEDURE` разрешает many-to-many связь специалиста и процедуры.
5. `MEDIA_ASSET` должен иметь ровно одного владельца — процедуру либо специалиста. Хранилище и CDN должны удовлетворять NFR размещения данных.
6. `BOOKING` — агрегат одной пациентской заявки на платную процедуру или одного административного назначения бесплатной процедуры; `BOOKING_SESSION` — каноническая строка расписания с индивидуальными границами и статусом.
7. Все сеансы одной временной брони используют единый `hold_expires_at`. Отмена пациента применяется ко всей временной брони; административная отмена выбранных активных сеансов сохраняется на уровне сеанса.
8. `PAYMENT_CONFIRMATION` хранит подтверждение фактической офлайн-оплаты, а не онлайн-транзакцию. Актор обязан иметь роль `ACCOUNTANT`. Ошибочная отметка не удаляется: её исправление с актором и временем сохраняется в аудите.
9. `BOOKING_SESSION.patient_id` и `specialist_id` дублируют владельца и исполнителя агрегата намеренно: это позволяет PostgreSQL запретить пересечения интервальными exclusion constraints без небезопасного `SELECT` перед `INSERT`. Согласованность этих FK с родительским `BOOKING` должна обеспечиваться составным FK/ограничением в миграции.
10. Активные интервалы специалиста и пациента не пересекаются. Предлагаемая PostgreSQL-защита — два exclusion constraints по полуоткрытому интервалу `[starts_at_utc, ends_at_utc)` и equality по `specialist_id`/`patient_id`, с предикатом только для активных статусов. Для комбинирования UUID equality и range overlap может потребоваться `btree_gist`; его доступность нужно проверить у выбранного провайдера.
11. При изменении цены в справочнике старые записи сохраняют `price_per_session_snapshot`.
12. Статус `UNAVAILABLE` вычисляется для представления расписания из брони/сеанса другого пациента; это не сохраняемый статус записи.
13. `PAYMENT_CONFIRMATION` не может подтверждать уже отменённую или истёкшую бронь.
14. `OUTBOX_EVENT` записывается в той же транзакции, что и бизнес-переход; отправка уведомления повторяема и идемпотентна.
15. Отмена Суперадминистратором требует причины, атомарно освобождает выбранные сеансы и записывает аудит. Возврат по оплаченной брони выполняется вне системы и не отслеживается в MVP.

Названия сущностей, обязательность MFA, возможность нескольких аккаунтов на одного пациента, модель room/building и ведение журналов требуют утверждения. Диаграмма — не готовая миграция.

## 2. User flow: пациент выбирает и оплачивает процедуру

```mermaid
flowchart TD
    A[Вход пациента] --> B[Главная: своё расписание]
    B --> C[Каталог дополнительных процедур]
    C --> D[Подробности: описание, польза, фото]
    D --> E[Специалисты этой процедуры]
    E --> F[Профиль специалиста и место]
    F --> G[Календарь: неделя и временные слоты]
    G --> H{Выбран свободный слот?}
    H -- Нет --> G
    H -- Да --> I[Подтвердить выбранные сеансы]
    I --> J{Серверная проверка доступности}
    J -- Конфликт --> K[Показать причину и обновить календарь]
    K --> G
    J -- Свободно --> L[Создать бронь: транзакция, дедлайн по календарю оплаты]
    L --> M[Уведомить Админа-Бухгалтера]
    M --> N[Показать серую бронь и таймер пациенту]
    N --> O{Действие до истечения срока}
    O -- Пациент отменяет --> P[Отменить все сеансы и освободить слоты]
    O -- Таймер истёк --> Q[Worker истекает бронь и освобождает слоты]
    O -- Пациент внёс оплату на месте --> R[Бухгалтер открывает бронь]
    R --> S{Бронь ещё активна?}
    S -- Нет --> Q
    S -- Да --> T[Бухгалтер подтверждает офлайн-оплату]
    T --> U[Атомарно записать подтверждение оплаты и статус сеансов]
    U --> V[Уведомить пациента]
    V --> W[Показать пациенту успешное назначение зелёным]
```

При ошибочно подтверждённой оплате Бухгалтер выполняет отдельное исправление без удаления исходной записи. Сеансы возвращаются в `RESERVED` только до исходного `hold_expires_at`; после дедлайна они становятся `EXPIRED` и освобождаются. Суперадминистратор может отдельно отменить активные сеансы с обязательной причиной; возврат денег по оплаченным сеансам оформляется вне системы.

## 3. User flow: Суперадминистратор назначает процедуру

```mermaid
flowchart TD
    A[Вход Суперадминистратора] --> B[Поиск пациента: ФИО, телефон или комната]
    B --> C{Найдено несколько проживающих?}
    C -- Да --> D[Список: ФИО, маскированный телефон, период пребывания]
    C -- Нет --> E[Одна найденная карточка]
    D --> F[Явно выбрать пациента]
    E --> G[Проверить и открыть карточку]
    F --> G
    G --> H[Выбрать процедуру]
    H --> I{Процедура бесплатная?}
    I -- Нет --> P[Платную процедуру пациент бронирует самостоятельно]
    I -- Да --> Q[Выбрать подходящего специалиста]
    Q --> R[Посмотреть календарь, место и рабочие слоты]
    R --> S[Выбрать один или несколько сеансов]
    S --> T{Пациент в периоде пребывания и нет конфликтов?}
    T -- Нет --> U[Показать конкретную ошибку]
    U --> R
    T -- Да --> V[Сохранить назначение атомарно]
    V --> W[Пациент видит назначение в личном кабинете]
```

## 4. User flow: бухгалтер подтверждает оплату

```mermaid
flowchart TD
    A[Уведомление о новой платной брони] --> B[Очередь/календарь бухгалтера]
    B --> C[Открыть бронь: пациент, сеансы, сумма, таймер]
    C --> D{Оплата получена на месте?}
    D -- Нет --> E[Оставить бронь ожидающей]
    E --> F{Срок истёк или пациент отменил?}
    F -- Нет --> C
    F -- Да --> G[Бронь истекла/отменена; слоты свободны]
    D -- Да --> H{Серверный срок ещё действует?}
    H -- Нет --> G
    H -- Да --> I[Подтвердить фактическую оплату]
    I --> J{Транзакция успешна?}
    J -- Нет --> K[Показать ошибку; бронь не менять]
    J -- Да --> L[Создать запись оплаты, обновить статусы, audit event]
    L --> M[Слоты заняты и красные в календаре бухгалтера]
    L --> N[Уведомить пациента]
    N --> O[Пациент видит зелёный статус успешного назначения]
```

## 5. User flow: Суперадминистратор приглашает сотрудника

```mermaid
flowchart TD
    A[Суперадминистратор открывает управление сотрудниками] --> B[Вводит ФИО и телефон]
    B --> C[Выбирает роль: Суперадминистратор или бухгалтер]
    C --> D[Система отправляет одноразовый SMS-код]
    D --> E[Сотрудник вводит код и задаёт логин/пароль]
    E --> F{Приглашение действительно и код верен?}
    F -- Нет --> G[Показать безопасную ошибку; не создавать аккаунт]
    F -- Да --> H[Создать аккаунт с ролью из приглашения]
    H --> I[Установить серверную сессию]
```

Сотрудник не выбирает роль самостоятельно. Публичная регистрация создаёт только аккаунт пациента. Первый Суперадминистратор создаётся одноразовой защищённой CLI-командой на сервере, без публичного endpoint и пароля по умолчанию.

## 6. Связанные потоки и крайние случаи

- Гонка двух пациентов за один слот: оба проходят клиентскую проверку, но только одна транзакция сервера может создать активную запись.
- Повторное нажатие «Подтвердить оплату»: операция должна быть идемпотентной либо возвращать `409 Conflict` без повторной фиксации суммы.
- Одновременная отмена и подтверждение: сервер сериализует изменение состояния; ровно один переход выигрывает, второй получает понятный конфликт.
- Worker недоступен: сервер всё равно проверяет `hold_expires_at` во время подтверждения и запросов свободных слотов; просроченные брони не считаются свободными до транзакционного истечения/очистки.
- Несколько сеансов в одной заявке: все слоты проверяются и удерживаются атомарно; частичная бронь недопустима.
