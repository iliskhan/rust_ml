# Облачные черновики практики

В рабочем проекте `phnjcmahugetofwvnbto` миграции 001–009 уже применены, серверная
проверка решений включена с 2026-10-16: **не запускайте их там повторно**.
`202612240010_grading_admission.sql` пока только в репозитории: она проверена локально
в PGlite и **не применена в production**, это отдельный шаг владельца. В новом Supabase
PostgreSQL 15+ проекте применяйте файлы `migrations/*.sql` по порядку от migration owner.
Схема `private` не должна входить в exposed schemas Data API.
[Текущее состояние публикации](../docs/practice-deployment.md).

Реализованный API использует Supabase Auth + PostgREST и шесть узких public RPC:
`practice_start`, `practice_save_draft`, `practice_open_help`, `practice_choose_language`,
`practice_sync_learning` и `practice_submit` (последний всегда отвечает `grading_unavailable`).
PostgREST проверяет JWT, SQL получает владельца только из `auth.uid()`; клиент
не передаёт `user_id`. RPC вызывает закрытую операцию с фиксированным search_path.
Это упрощает предложенную в документах Edge-прослойку: собственная Edge Function
для этих операций не требуется. Пользовательский код не исполняется в Auth, SQL,
браузерном cloud client или Edge runtime.

В браузере задаются только project URL и publishable/anon key. GitHub provider
должен быть включён в Auth; callback провайдера задаётся по настройкам Supabase,
а redirect allowlist должна содержать точный frontend origin/path. Клиент
использует OAuth PKCE, хранит session в localStorage и обновляет access token.
Выход очищает локальные Auth tokens даже при сетевой ошибке. Email OTP требует
настроенного Auth email template с кодом и SMTP для доставки реальным адресатам.
Серверный ключ, пароль БД, JWT signing secret нельзя вводить в приложение.

`catalog()` связывает локальный `2026-10-v1`, exercise ID и язык с UUID через
`practice_releases.release_key` и `practice_exercises.exercise_key`. Seed содержит
все 136 тем, 276 requirement-групп, 412 упражнений и 1236 языковых вариантов.
Из них 140 обязательных pass-групп guided и 136 независимых A/B-групп. Авторский
каталог содержит 758 публичных fixtures; это не hidden grading tests.

Сохранение — явный CAS: session + ожидаемая revision + source. Конфликт не
перезаписывает облако. UI должен предложить загрузку/сравнение обеих версий.
Help RPC принимает `hint:1`, `hint:2`, …, `explanation` и `solution`, записывая receipt перед
возвратом текста. История сохраняется между устройствами. API не выдаёт таблицу
private bundles; ссылки на открытые авторские решения в текущем учебном UI не
являются скрытыми тестами и не доказывают самостоятельность.

**Проверка решений** идёт не через Data API: `/api/practice-grade` вызывает закрытую
`private.submit_practice`, а supervisor — `claim_practice_job(uuid)`, `renew_practice_job`
и `finish_practice_job`. В новом проекте приём выключен (`enabled=false` в
`private.practice_grading_settings`). Учебные bundles остаются без проверочных данных
(grading tests пусты, runner_spec.enabled=false, runtime digest варианта пуст);
проверяемые примеры и runtime закрепляют отдельные immutable grading manifests SQL006.
Лимиты SQL007: одна незавершённая проверка, 2 отправки за минуту и 10 за 24 часа на
аккаунт, 20 незавершённых jobs на весь сайт; бюджет описан в [grader/README.md](../grader/README.md).

## Что меняет SQL010

- Решение считается показанным (`assistance = 'solution'`), если ученик открыл эталон с тем
  же текстом в любом упражнении выпуска: большинство переносов A/B повторяют эталон
  основного задания. Учитываются и receipts, и синхронизированные события помощи.
- Приём учитывает бюджет уже принятых, но ещё не взятых в работу jobs. При отправке
  активные резервы аккаунта вместе с ней не должны превышать половину CPU-бюджета (60 cases).
- Если бюджет закончился после приёма, claim завершает попытку как `error/infrastructure`
  и возвращает null. Раньше она оставалась в очереди и блокировала ученика до 31 дня.
- Попытки с ошибкой инфраструктуры не расходуют лимит 10 за 24 часа.
- Черновики одного аккаунта ограничены 8 MiB в сумме, отказ — `draft_storage_limit`.
- Прямое изменение `preferred_language` закрыто: язык задают события `practice_sync_learning`.
  Права ролей API на sequence этих событий отозваны.
- Роль `practice_api` теряет EXECUTE на `start_practice`, `choose_practice_language`,
  `save_practice_draft` и `open_practice_help`: серверный API вызывает только `submit_practice`
  и `practice_attempt_for_owner`. Браузерные public RPC работают как раньше.

Старые попытки, черновики, receipts и резервы SQL010 не переписывает.

## Проверка

Все миграции и проверки на PostgreSQL WASM (PGlite закреплён в devDependencies);
из папки `learning-lab`:

```powershell
pnpm test:sql
node --test tests/practice-cloud.test.ts
```

Каждый `supabase/tests/*-smoke.mjs` запускается и отдельно; первым аргументом можно
передать путь к другой сборке PGlite. Smoke использует auth.uid stub,
не проверяет hosted Auth/JWT, SMTP/OAuth, PostgREST embedding, многопроцессные гонки
и deployment. Успех этого теста не заменяет проверку на выделенном Supabase проекте.
