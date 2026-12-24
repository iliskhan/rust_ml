# Проверка открытых примеров в изолированном исполнителе

Актуально 2026-10-16, 15:17:10 UTC: SQL007 применена в production
в 15:16:22 UTC. Приём включён (`enabled=true`), конец окна — `infinity`;
продление по дате больше не требуется. Накопленные резервы при переходе
сохранены: 24 создания и 720000 CPU-ms, без обнуления. Лимиты остаются
1000 созданий и 1 CPU-час: закрытый журнал учитывает каждый claim и retry
до execution deadline + 31 день. Legacy-резерв действует 31 день + 210 секунд
после перехода. Это консервативный бюджет приложения, не счётчик биллинга
провайдера. Новое развёртывание Vercel и смена runtime не требовались.
Read-only проверка прежнего trusted snapshot
`snap_It6mVj2cPSWSKzj0OCukNncSEHDK` в 15:17:10 UTC вернула
`expiresAt=null`: у него нет даты истечения. [Приёмка непрерывного режима](../evidence/grading/continuous-2026-10-16/README.md).

**Реальный предел — 120 cases на весь сайт за скользящее окно в 31 день.** Один case
резервирует `case_timeout_ms` = 30000 CPU-ms из `cpu_ms_limit` = 3600000, поэтому
CPU-бюджет заканчивается раньше, чем 1000 созданий. Упражнение edition 1 содержит
в среднем 1,84 case (758 на 412): это около 65 отправок. С дополнительными примерами
edition 2 — в среднем 2,43 case (1001 на 412), около 49 отправок. Повтор после сбоя
инфраструктуры резервирует те же cases ещё раз. SQL010 (ещё не применена в production)
отклоняет отправку, если активные резервы аккаунта вместе с ней превысят половину
CPU-бюджета, то есть 60 cases.

`case_timeout_ms` в `private.practice_grading_settings` не должен быть меньше
`caseTimeoutMs` в `runtimes.json` (сейчас оба 30000): иначе supervisor завершает
каждую job как `infrastructure` уже после резервирования. Меняйте оба значения вместе.

`execution.mjs` создаёт файлы/argv, `vercel-provider.mjs` запускает их в отдельной
Vercel Sandbox и завершает созданную среду. Код ученика на хосте не исполняется.
Авторские тесты
локально исполняют только фиксированные импортированные reference solutions
и контролируемые маленькие ошибки из этого test file.

## Доверенный поток

1. `buildBundle(exercise, language)` в `bundles.mjs` формирует private manifest
   из опубликованного author catalog. Все cases явно `visibility: public`.
   Это серверный зачёт открытых примеров; hidden coverage не заявляется.
2. `bundle_sha256 = SHA256(canonical({grading_tests,runner_spec}))`.
   Canonicalization рекурсивно сортирует ключи JSON objects, сохраняет порядок
   arrays, использует JSON.stringify для primitives. Publication и supervisor
   должны использовать этот же алгоритм и утверждённый manifest, а не hash
   старого author-help bundle. Не обещается универсальная RFC 8785 реализация.
3. Claim возвращает pinned source, runtime digest, bundle hash, tests/spec.
   Supervisor проверяет manifest digest и allowlist runtime digest до запуска.
4. Для каждого case `buildExecution(source, runner_spec, case)` возвращает
   `{files, compile?, run, result_file}`. В sandbox попадают source, текущий
   input, opaque case ID и public adapter. Expected values и final verdict
   отсутствуют. Все языки получают positional values по ordered `parameters[].name`,
   а не по порядку ключей JSONB. Имена соответствуют полям public input;
   JavaScript camelCase aliases сохраняют ту же позицию. Rust
   использует сигнатуру/поля structs из starter. Неизвестный contract отклоняется.
5. Provider пишет только фиксированные filenames в новый workspace, выполняет
   fixed argv (SDK использует фиксированную sudo/bash-обёртку), ограничивает
   resources/время/вывод и читает только фиксированный result.json. После
   остановки процессов learner-пользователя проверяются symlink/type/size.
   Nonzero compile или больше 16 KiB её вывода -> `compile_error`, nonzero run -> `runtime_error`.
   Больше 16 KiB вывода при запуске решения или больше 64 KiB в `result.json` ->
   `output_limit`. Доказанный предел времени ->
   `time_limit`: код выхода 152 (SIGXCPU, исчерпан CPU-лимит команды) или ненулевой
   код после полных 10 секунд, отведённых на запуск решения.
   Нехватка памяти внутри процесса ученика (MemoryError, аварийное завершение) ->
   `runtime_error`. Категория `memory_limit` разрешена в SQL и компараторе, но provider
   её сейчас не выдаёт. Процессы ученика, которые остались после пяти проходов
   `pkill`, -> `runtime_error`. Обрыв по более короткому
   остатку времени и общий deadline остаются инфраструктурной ошибкой. Ошибка provision,
   provider/DB/lease -> `infrastructure`. Guest `result.json` не может заявить
   `infrastructure`. Код ученика может сам вызвать категорию неудачи, например
   завершиться с кодом 152 (`time_limit`); зачёта это не даёт.
6. `finishResult(bundle, caseResults)` вне learner sandbox проверяет digest,
   количество cases и bounded values/protocol/ID/shape/numeric tolerance.
   `caseResults` имеет форму `[{raw: string}|{error: trustedCategory}]`.
   Return `{outcome,passed,error,feedback}` соответствует SQL finish arguments.
   Supervisor передаёт DB fencing token/generation и прекращает работу при
   утрате lease. Только provider/supervisor может заявлять infrastructure.

Guest `result.json` считается недоверенным. Его marker может только сообщить
ошибку; `pass`, counts, expected, test selection и неизвестные поля отвергаются.
Парсер также отвергает duplicate JSON keys, нечисловые/nonfinite values,
неверную shape, слишком глубокий/большой результат. Корректность определяется
сравнением actual value с expected вне guest. Ученик знает public fixtures и
может захардкодить их ответы; такой ограниченный зачёт не доказывает обобщение.

Production runtime должен содержать Node, CPython или rustc для соответствующего
языка. Rust использует только std и generated shim, без Cargo/dependency registry.
Граница изоляции — Vercel Sandbox. Provider создаёт непостоянную среду с
`deny-all`, 1 vCPU/2 GiB, отдельным пользователем, CPU/process/output limits,
ограниченным временем жизни и stop/delete. SDK 3.7.0 закреплён в lockfile:
автовосстановление сессии и повтор мутаций запрещены, чтобы не запускать
дополнительные незарезервированные среды.

## Подключение

`api/practice-grade.js` проверяет JWT через Supabase Auth, принимает только
session/key/revision или собственный attempt ID и запускает supervisor через
Vercel `waitUntil`. Результат читается клиентом через own-read RLS; потерянный
ответ повторяется с прежним ключом. Исходный код берётся из сохранённой версии
в БД. Сравнение с ожидаемым ответом происходит в доверенном supervisor.

**Серверное окружение** (значения хранятся только в Vercel):

| Переменная | Что это |
|---|---|
| `PRACTICE_API_DATABASE_URL` | Подключение login `rustml_api`: приём отправки и чтение своей попытки |
| `PRACTICE_WORKER_DATABASE_URL` | Подключение login `rustml_worker`: claim, renew, finish, поиск ожидающих jobs |
| `SUPABASE_PUBLISHABLE_KEY` | Публичный ключ проекта для проверки JWT через Supabase Auth |
| `CRON_SECRET` | 32–1024 символа, защищает `practice-reap` и `practice-recover` |

Оба URL — session pooler ровно такого вида, без query-параметров:
`postgresql://<login>.<project ref>:<пароль>@aws-1-eu-central-1.pooler.supabase.com:5432/postgres`.
TLS и CA задаёт `server-runtime.mjs`, поэтому `?sslmode=require` не нужен и отвергается.
При любом другом виде URL или без ключа `practice-grade` отвечает 503 `grading_unavailable`
на каждый запрос; `practice-recover` без верного worker URL — 503 `recovery_unavailable`.
Без `CRON_SECRET` оба cron-адреса отвечают 503.

Миграция `202610130006_grading_manifests.sql` добавляет immutable editions для
существующих variant IDs, lease fencing и резервирование ограниченной квоты.
Миграции 001–009 уже применены в production; повторно запускать их нельзя. Сама
SQL006 не включает приём отправок. `prepareManifests` сверяет все опубликованные
условия, starter code и открытые примеры перед публикацией 1236 manifests.

`runtimes.json` содержит allowlist по JSON-ключу
`[language, runtime_digest, snapshot_id ?? null, toolchain_sha256 ?? null]`.
Старые pinned editions сохраняют свой runtime при добавлении новых snapshots.
Для подготовленного snapshot manifest дополнительно фиксирует `snapshot_id`
и SHA256 артефакта toolchain. OCI digest идентифицирует базовый образ, а ID
snapshot — сохранённую среду Vercel: он не является криптографическим хешем её
содержимого. Snapshot создаётся только из доверенной подготовки без кода ученика.

Allowlist содержит три проверенных runtime на одном trusted snapshot; доказательства
в `evidence/grading/runtime-2026-10-13.json`. Реальные Python/JavaScript/Rust,
изоляция, лимиты и удаление временных VM проверены на Hobby без карты.
SQL006 применена в Supabase 2026-10-13; повторно её не выполнять.
Опубликованы 1236 immutable manifests; созданы минимальные DB logins
`rustml_api`/`rustml_worker`, их TLS-подключения и запреты проверены.
Production-env и hosted-приёмка завершены 2026-10-16; admission включён.
Реальные Python/JavaScript/Rust, wrong values, persistence, SQL fencing,
isolation и production cron проверены; [текущий evidence](../evidence/grading/production-2026-10-16/README.md). Пароли этих
logins передаются только серверному окружению; owner/service-role ключи там
не используются. Frontend активируется через `VITE_PRACTICE_GRADER_URL`.
Неизвестный исход создания или гибель serverless функции ограничены TTL среды.
`api/practice-reap.js` — ежедневная резервная очистка: только project-scoped
непостоянные `rustml-case-UUID` с полными ownership tags и возрастом более
10 минут. Она повторно проверяет метаданные, не возобновляет среды и сохраняет
snapshots. Защищена отдельным `CRON_SECRET` (не менее 32 символов); без него
возвращает 503. Hobby cron работает раз в день, поэтому немедленную остановку
обеспечивают TTL и обычный finally cleanup. Обычный cleanup проверен на семи VM;
production cron прошёл hosted-приёмку 2026-10-16: eligible 1 / deleted 1 / failed 0, snapshot сохранён.
Оба пути очистки сохраняют snapshots (`deleteOrphanSnapshots: false`): среды
отдельных cases непостоянны и собственных snapshots не создают.

## Проверка

```text
node --test learning-lab/tests/practice-grader.test.ts
node --test learning-lab/tests/practice-grader-provider.test.ts learning-lab/tests/practice-grader-supervisor.test.ts learning-lab/tests/practice-grading.test.ts
PRACTICE_VERIFY_ALL_LANGUAGES=1 node --test learning-lab/tests/practice-grader.test.ts
```

## Исправления ревью 23 октября 2026: SQL применён, API ожидает развёртывания

SQL008/009 применены в production 2026-10-23 в 14:44:22 UTC одной транзакцией.
Проверка полных fingerprints 17 таблиц, policies, RLS и настроек квот подтвердила
их сохранность; worker-only helper и security-invoker view действуют.
[Квитанция](../evidence/review-fixes-2026-10-23/server-sql008-009.json).
Повторно запускать SQL008 нельзя. API/cron и manifests edition 2
ещё не опубликованы: нужен вход владельца в Vercel и Supabase. Двухфакторный вход Vercel
владелец решил не включать (25.12.2026), выкладка его не ждёт. Подготовленный 23 октября набор из 851 manifest устарел:
с дополнительными примерами и допусками декабря от edition 1 отличаются 1076 из 1236
manifests, остальные 160 не меняются. Набор нужно собрать заново перед публикацией.

Новые manifests содержат упорядоченные имена аргументов всех языков и структурированные
авторские numeric tolerances. Их следует опубликовать новой `edition` (например, 2)
через `prepareManifests(rows, runtimesByLanguage(allowlist), 2)` после проверки immutable
каталога; `runtimesByLanguage` в `publication.mjs` переводит `runtimes.json` в вид по языкам. Старые manifests,
attempt hashes и история не переписываются. SQL008 добавляет только закрытый
worker helper: старые JS/Python editions получают порядок из immutable опубликованного
Python starter того же exercise/release; learner source никогда не задаёт сигнатуру.
Применить SQL008 нужно **до** развёртывания нового API. Rust editions уже содержали имена.
Старые pinned допуски сохраняются; исправленные допуски относятся к новой edition.

После обычной проверки тот же удерживаемый `waitUntil` выполняет один bounded sweep
`practice_due_attempts`: максимум 20 IDs, два worker, общий invocation deadline.
Если проверка вернулась в очередь, перед sweep есть пауза 5,5 секунды: SQL разрешает
повтор через 5 секунд, и этот sweep повторяет её один раз.
Workers вызывают исходный supervisor без повторного drain; каждый claim по-прежнему
резервирует квоту и проверяет lease/fencing. Submit, отклонённый из-за заполненной
очереди валидной собственной сессии, также планирует этот sweep. После трёх попыток
существующий SQL claim переводит брошенную job в terminal error без нового запуска.

`/api/practice-recover` независимо восстанавливает очередь: GET с серверным
`Authorization: Bearer CRON_SECRET`, fail-closed без секрета, в ответе только пять
счётчиков. В Vercel Hobby настроен ежедневный резервный cron; после гибели всех
активных workers и без новых submit восстановление может ждать до следующего дня
(с учётом задержки scheduler), а полный drain — нескольких запусков. Для регулярного
восстановления crash в течение минут нужен отдельно настроенный серверный scheduler
с тем же защищённым endpoint; платный план этим изменением не подключается.
Новый API, manifests и cron production пока не развёрнуты; hosted-приёмка ожидает их.

Адресная SQL-проверка входит в `pnpm test:sql`; отдельно:
`node learning-lab/supabase/tests/review-grading-smoke.mjs`.
Она проверяет настоящий JSONB roundtrip и private SQL claim, legacy/new editions,
immutable history, helper ACL и terminal recovery; sandbox provider остаётся mock.

Opt-in toolchains задаются `PRACTICE_PYTHON` и `PRACTICE_RUSTC`.
Общий CI flag `PRACTICE_VERIFY_ALL_LANGUAGES=1` включает оба языка;
отсутствующий runtime при включённом flag завершает тест ошибкой.
Совместимый узкий flag `PRACTICE_GRADER_ALL_LANGUAGES=1` также поддерживается.
Файл `.test.ts` входит в существующий `node --test tests/*.test.ts`.
Он регистрирует ESM suite через небольшой typed import; `.d.mts` описывает
отсутствие exported API. Strict TypeScript проекта не отключается.
Проверяются все 412 exercises / 1236 adapters и все открытые примеры (опубликованные и дополнительные),
JavaScript/Python/Rust references, controlled syntax/type/wrong/throw cases,
trusted comparator и категоризация transport ошибок. Эти проверки не
подтверждают provider isolation или hosted worker deployment.

## Исправления декабря 2026: в репозитории, не развёрнуты

- `202612240010_grading_admission.sql` проверена только локально в PGlite и **не применена
  в production**; порядок и состав — в [описании миграций](../supabase/README.md). Она
  совместима и с развёрнутым, и с новым API: оба считают пустой claim состоянием `idle`.
- Supervisor не делает claim, если до конца вызова осталось меньше 60 секунд: claim
  резервирует бюджет и расходует одно из трёх поколений.
- После `infrastructure` или `compile_error` остальные cases не запускаются: итог уже известен.
  Python сообщает `compile_error` в `result.json`, JavaScript и Rust — кодом компиляции.
- Job получает не больше 195 секунд из 210 до `claim_deadline_at`: SQL не продлевает аренду
  дальше этого срока, а без живой аренды `finish_practice_job` отвечает `stale_lease`.
- Решение JavaScript может содержать `export`, `module.exports` или `require`; функция без `return`
  даёт `null`, то есть неверный ответ, а не ошибку выполнения.
- Аренда считается потерянной при ответе `renewed=false` или после трёх неудачных
  запросов продления подряд. Один сбой соединения больше не прерывает проверку.
- `time_limit` и правило 10 секунд проверены на mocks. Что настоящая Sandbox возвращает
  ненулевой код после собственного timeout, должна подтвердить hosted-приёмка нового API.
- `rustc` вызывается с `--error-format=short -Awarnings`, чтобы предупреждения не занимали
  лимит вывода 16 KiB. Список аргументов закреплён и в `execution.mjs`, и в `vercel-provider.mjs`:
  меняйте оба, иначе provider отвергнет каждую Rust-проверку.
- Серверный код проверяет TypeScript: `node node_modules/typescript/bin/tsc -p tsconfig.server.json`.
