import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  CanvasError,
  createCanvas,
  joinSession,
} from "@github/copilot-sdk/extension";
import declaration from "./extension.json" with { type: "json" };
import {
  normalizeScreenState,
  roleForScreen,
  roles,
  states,
  viewports,
} from "./state.mjs";

const canvasId = "airesort-ux-mockups";
const copilotHome = process.env.COPILOT_HOME?.trim()
  ? process.env.COPILOT_HOME
  : path.join(os.homedir(), ".copilot");
const stateDir = path.join(copilotHome, "extension-data", canvasId);
const stateFile = path.join(stateDir, "review-state.json");
const servers = new Map();
const instanceStates = new Map();

const defaults = {
  role: "patient",
  viewport: "mobile",
  state: "loaded",
  screen: "P-01",
  note: "",
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function ensureStateDir() {
  fs.mkdirSync(stateDir, { recursive: true });
}

function loadState() {
  try {
    if (!fs.existsSync(stateFile)) return { ...defaults };
    const parsed = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    if (parsed.format !== "airesort-ux-review" || parsed.version !== 1) {
      throw new Error("Unsupported review state format");
    }
    const state =
      parsed.state && typeof parsed.state === "object" && !Array.isArray(parsed.state)
        ? { ...defaults, ...parsed.state }
        : null;
    if (
      !state ||
      !roles.includes(state.role) ||
      !viewports.includes(state.viewport) ||
      !states.includes(state.state) ||
      !/^(G-[0-9]{2}|P-[0-9]{2}|SA-[0-9]{2}|A-[0-9]{2})$/.test(state.screen) ||
      typeof state.note !== "string" ||
      state.note.length > 4000
    ) {
      throw new Error("Invalid review state shape");
    }
    return normalizeScreenState(state);
  } catch (error) {
    throw new CanvasError(
      "review_state_invalid",
      `Не удалось прочитать сохранённое состояние макетов: ${error.message}`,
    );
  }
}

function saveState(instanceId, state) {
  ensureStateDir();
  const payload = JSON.stringify(
    { format: "airesort-ux-review", version: 1, state },
    null,
    2,
  );
  const temp = path.join(
    stateDir,
    `.review-state-${process.pid}-${crypto.randomUUID()}.tmp`,
  );
  fs.writeFileSync(temp, payload, "utf8");
  try {
    fs.renameSync(temp, stateFile);
  } catch (error) {
    fs.writeFileSync(stateFile, payload, "utf8");
    if (fs.existsSync(temp)) fs.rmSync(temp, { force: true });
  }
  instanceStates.set(instanceId, { ...state });
}

function getInstanceState(instanceId) {
  if (!instanceStates.has(instanceId)) {
    instanceStates.set(instanceId, loadState());
  }
  return instanceStates.get(instanceId);
}

function htmlPage(instanceId) {
  const state = getInstanceState(instanceId);
  const initialJson = JSON.stringify(state)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>aiResort — UX mockups P1-19.3</title>
  <style>
    :root { color-scheme:light; --ink:#183028; --muted:#66756f; --green:#2f7d62; --pale:#edf7f1; --line:#dbe4df; --red:#a43f3f; --amber:#8b6817; --surface:#fff; }
    * { box-sizing:border-box; }
    body { margin:0; color:var(--ink); background:#eef3f0; font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif; }
    button,select,textarea { font:inherit; }
    button,select,textarea { border:1px solid #bdc9c3; border-radius:8px; background:#fff; color:var(--ink); padding:8px 10px; }
    button { cursor:pointer; }
    button:focus-visible,select:focus-visible,textarea:focus-visible,a:focus-visible { outline:3px solid #77ae97; outline-offset:2px; }
    .toolbar { display:flex; flex-wrap:wrap; gap:8px 12px; align-items:end; padding:12px 16px; background:#fff; border-bottom:1px solid var(--line); position:sticky; top:0; z-index:3; }
    .toolbar strong { margin-right:auto; align-self:center; font-size:16px; }
    .control { display:grid; gap:3px; color:var(--muted); font-size:12px; }
    .control select { min-width:125px; color:var(--ink); font-size:14px; }
    .viewport-buttons { display:flex; gap:6px; }
    .viewport-buttons button[aria-pressed="true"] { border-color:var(--green); background:var(--green); color:white; }
    main { display:grid; gap:14px; padding:16px; }
    .stage { display:flex; justify-content:center; }
    .frame { width:min(360px,100%); min-height:620px; overflow:hidden; background:var(--surface); border:1px solid var(--line); border-radius:16px; box-shadow:0 12px 32px rgba(24,48,40,.10); }
    .frame.desktop { width:min(1240px,100%); }
    .appbar { display:flex; min-height:60px; align-items:center; gap:12px; padding:10px 16px; border-bottom:1px solid var(--line); }
    .brand { margin-right:auto; font-size:17px; font-weight:750; }
    .role-label { color:var(--muted); font-size:12px; }
    .menu-toggle { display:none; }
    .frame:not(.desktop) .menu-toggle { display:inline-block; }
    .patient-nav { display:none; gap:6px; padding:8px 16px; border-bottom:1px solid var(--line); }
    .shell { display:flex; min-height:500px; }
    .sidebar { display:none; flex:0 0 220px; padding:12px 8px; border-right:1px solid var(--line); }
    .content { flex:1; min-width:0; padding:20px; }
    .content h1 { margin:0; font-size:24px; line-height:1.2; }
    .intro { max-width:76ch; margin:8px 0 18px; color:var(--muted); }
    .proposal { margin:0 0 14px; padding:9px 11px; border:1px solid #d5c28a; border-radius:9px; background:#fff9e8; color:#5f4b12; font-size:12px; }
    .navitem { display:block; width:100%; margin:2px 0; padding:9px 11px; border:0; background:transparent; color:var(--muted); text-align:left; text-decoration:none; }
    .navitem.active { background:var(--pale); color:var(--green); font-weight:700; }
    .mobile-menu { display:none; padding:8px; border-bottom:1px solid var(--line); background:#fff; }
    .mobile-menu.open { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px; }
    .bottom-nav { display:none; min-height:60px; align-items:center; justify-content:space-around; border-top:1px solid var(--line); background:#fff; }
    .bottom-nav .navitem { width:auto; margin:0; text-align:center; }
    .cards { display:grid; gap:10px; grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr)); }
    .card { min-width:0; padding:13px; border:1px solid var(--line); border-radius:11px; background:#fff; }
    .card h2 { margin:0 0 8px; font-size:15px; }
    .card p { margin:5px 0; color:var(--muted); overflow-wrap:anywhere; }
    .field-list { display:grid; gap:10px; max-width:680px; }
    .field { display:grid; gap:4px; color:var(--muted); font-size:12px; }
    .field-value { width:100%; min-height:40px; padding:9px 10px; border:1px solid var(--line); border-radius:8px; color:var(--ink); background:#fff; font:inherit; font-size:14px; }
    .validation-message { margin:2px 0 0; color:var(--muted); font-size:12px; }
    .validation-message.error { color:var(--red); }
    .validation-message.success { color:var(--green); }
    .schedule-modes { display:flex; flex-wrap:wrap; gap:6px; margin:12px 0; }
    .schedule-modes button[aria-pressed="true"] { border-color:var(--green); background:var(--green); color:#fff; }
    .calendar-grid { width:100%; margin:12px 0; border-collapse:collapse; table-layout:fixed; }
    .calendar-grid th,.calendar-grid td { padding:5px 3px; border:1px solid var(--line); text-align:center; font-size:11px; overflow-wrap:anywhere; }
    .calendar-grid th:first-child,.calendar-grid td:first-child { width:52px; font-weight:700; }
    .calendar-grid .wide-day { display:none; }
    .calendar-grid .available { background:var(--pale); }
    .calendar-grid .unavailable { background:#fff1f1; }
    .primary { width:100%; margin-top:14px; padding:11px 14px; border:0; border-radius:9px; background:var(--green); color:#fff; font-weight:700; }
    .links { display:flex; flex-wrap:wrap; gap:8px; margin-top:16px; }
    .links button { color:var(--green); }
    .state-panel { display:grid; min-height:250px; place-content:center; gap:8px; padding:24px; border:1px dashed var(--line); border-radius:12px; text-align:center; }
    .state-panel h2 { margin:0; font-size:18px; }
    .state-panel p { margin:0; color:var(--muted); }
    .state-panel.error { border-color:#e4baba; color:var(--red); }
    .state-panel.success { border-color:#acd1bd; background:#f4fbf6; color:var(--green); }
    .state-panel.empty { color:var(--muted); }
    .spinner { width:28px; height:28px; margin:0 auto 4px; border:3px solid var(--line); border-top-color:var(--green); border-radius:50%; animation:spin .8s linear infinite; }
    .skeleton { height:14px; max-width:360px; margin:8px auto; border-radius:8px; background:linear-gradient(90deg,#edf1ef,#dfe8e3,#edf1ef); background-size:200% 100%; animation:shimmer 1.2s infinite; }
    .note { width:min(100%,900px); margin:0 auto; padding:14px; border:1px solid var(--line); border-radius:12px; background:#fff; }
    .note h2 { margin:0 0 8px; font-size:16px; }
    .note p { margin:0 0 8px; color:var(--muted); font-size:12px; }
    .note textarea { width:100%; min-height:80px; resize:vertical; }
    .note-footer { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-top:8px; }
    .note-footer button { background:var(--green); color:#fff; border-color:var(--green); }
    .notice { min-height:20px; color:var(--muted); font-size:12px; }
    @keyframes spin { to { transform:rotate(360deg); } }
    @keyframes shimmer { to { background-position:-200% 0; } }
    @media (min-width:760px) {
      .frame.desktop .sidebar { display:block; }
      .frame.desktop .patient-nav { display:flex; }
      .frame.desktop .bottom-nav { display:none; }
      .frame.desktop .calendar-grid .wide-day { display:table-cell; }
    }
    @media (max-width:759px) {
      .frame:not(.desktop) .bottom-nav { display:flex; }
      .frame.desktop .menu-toggle { display:inline-block; }
      .frame.desktop .shell { display:block; }
      .frame.desktop .sidebar { display:none; }
      .frame.desktop .patient-nav { display:none; }
      .content { padding:16px; }
      .content h1 { font-size:21px; }
    }
    @media (max-width:540px) {
      .toolbar { padding:10px; }
      .toolbar strong { width:100%; }
      .control { flex:1 1 135px; }
      .control select { width:100%; min-width:0; }
      .viewport-buttons { flex:1 1 100%; }
      .viewport-buttons button { flex:1; }
      main { padding:8px; }
      .frame { border-radius:10px; }
      .role-label { display:none; }
      .content { padding:13px; }
    }
    @media (prefers-reduced-motion:reduce) {
      *,*::before,*::after { animation-duration:.01ms !important; animation-iteration-count:1 !important; scroll-behavior:auto !important; }
    }
  </style>
</head>
<body>
  <header class="toolbar" aria-label="Настройки просмотра макетов">
    <strong>aiResort · P1-19.3</strong>
    <label class="control">Роль
      <select id="roleSelect">
        <option value="patient">Пациент</option>
        <option value="superadmin">Суперадминистратор</option>
        <option value="accountant">Бухгалтер</option>
      </select>
    </label>
    <label class="control">Экран
      <select id="screenSelect" aria-label="Экран макета"></select>
    </label>
    <div class="viewport-buttons" aria-label="Ширина макета">
      <button id="mobileBtn" type="button">360 px</button>
      <button id="desktopBtn" type="button">Широкий экран</button>
    </div>
    <label class="control">Состояние
      <select id="stateSelect">
        <option value="loaded">Данные</option>
        <option value="loading">Загрузка</option>
        <option value="empty">Пусто</option>
        <option value="error">Ошибка</option>
        <option value="success">Успех</option>
      </select>
    </label>
  </header>
  <main>
    <div class="stage">
      <section id="frame" class="frame" aria-label="Wireframe-превью">
        <header class="appbar">
          <span class="brand">aiResort</span>
          <span id="roleLabel" class="role-label"></span>
          <button id="menuToggle" class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobileMenu">Разделы</button>
          <button type="button" aria-label="Меню аккаунта">Аккаунт</button>
        </header>
        <nav id="patientNav" class="patient-nav" aria-label="Разделы пациента"></nav>
        <nav id="mobileMenu" class="mobile-menu" aria-label="Разделы сотрудников"></nav>
        <div class="shell">
          <aside id="sidebar" class="sidebar" aria-label="Основная навигация"></aside>
          <div id="content" class="content"></div>
        </div>
        <nav id="bottomNav" class="bottom-nav" aria-label="Мобильная навигация пациента"></nav>
      </section>
    </div>
    <section class="note" aria-labelledby="noteTitle">
      <h2 id="noteTitle">Заметка для review P1-19.4</h2>
      <p>Локальная заметка к макетам; не является утверждением дизайна.</p>
      <textarea id="reviewNote" maxlength="4000" aria-label="Заметка по макетам"></textarea>
      <div class="note-footer">
        <button id="saveNote" type="button">Сохранить заметку</button>
        <span id="notice" class="notice" role="status" aria-live="polite"></span>
      </div>
    </section>
  </main>
  <script>
    const initial = ${initialJson};
    const roles = {
      patient: { label:"Пациент", start:"P-01", nav:[["P-01","Расписание"],["P-03","Процедуры"],["P-10","Уведомления"]] },
      superadmin: { label:"Суперадминистратор", start:"SA-01", nav:[["SA-01","Расписание"],["SA-02","Пациенты"],["SA-07","Процедуры"],["SA-09","Специалисты"],["SA-11","Сотрудники"],["SA-13","Касса"],["SA-14","Календарь"],["SA-15","Уведомления"]] },
      accountant: { label:"Бухгалтер", start:"A-02", nav:[["A-01","Календарь"],["A-02","Брони"],["A-05","Уведомления"]] }
    };
    const screens = [
      {id:"G-01",role:"general",title:"Вход",summary:"Вход по логину и паролю; роль назначает сервер.",fields:["Логин","Пароль"],action:"Войти",links:["G-02","G-04"]},
      {id:"G-02",role:"general",title:"Регистрация пациента",summary:"Данные для создания аккаунта и привязки к существующей карточке после SMS-проверки.",fields:["Имя","Фамилия","Телефон","Номер комнаты (необязательно)","Логин","Пароль","Повторите пароль"],action:"Получить SMS-код",links:["G-03"]},
      {id:"G-03",role:"general",title:"Проверка SMS-кода",summary:"Код действует 5 минут; после 3 неверных попыток проверка завершается.",fields:["SMS-код"],records:["Осталось попыток: 3","Повторная отправка: доступна через 2 минуты"],action:"Подтвердить код",links:["G-01"]},
      {id:"G-04",role:"general",title:"Восстановление аккаунта",summary:"Проверка личности без раскрытия наличия пациентской карточки.",fields:["Телефон","Фамилия латиницей","Имя латиницей"],action:"Продолжить",links:["G-05"]},
      {id:"G-05",role:"general",title:"Ожидание решения",summary:"Нейтральное подтверждение: SMS проверена, запрос ожидает решения Суперадминистратора.",records:["Запрос принят к рассмотрению","Статус: ожидает решения"],action:"Вернуться ко входу",links:["G-01"]},
      {id:"G-06",role:"general",title:"Активация приглашения",summary:"Роль из приглашения; публичного выбора роли нет.",fields:["SMS-код","Логин","Пароль"],records:["Роль приглашения: Бухгалтер"],action:"Активировать приглашение",links:["G-03"]},
      {id:"G-07",role:"general",title:"Ошибки доступа и привязки",summary:"Безопасное объяснение следующего шага без данных другого пациента.",records:["Код истёк или превышено число попыток","Не удалось подтвердить привязку","Доступ ограничен для этой роли"],action:"Вернуться ко входу",links:["G-01","G-04"]},
      {id:"P-01",role:"patient",title:"Личное расписание",summary:"Расписание на день с переключением видов День/Неделя/Месяц.",scheduleViews:{day:["10:30 · Массаж|Корпус 1 · кабинет 204 · 30 минут","15:00 · Грязелечение|Корпус 2 · кабинет 12 · 45 минут"],week:["Пн, 4 декабря · 10:30 · Массаж","Вт, 5 декабря · 12:00 · Грязелечение","Ср, 6 декабря · Нет назначений"],month:["4 декабря · 2 процедуры","5 декабря · 1 процедура","6 декабря · Нет назначений"]},records:["Бронь · Грязелечение|5 декабря · 12:00 · 3 сеанса · 180 BYN","Оплатить в кассе до 5 декабря, 18:00 Europe/Minsk"],action:"Открыть расписание",links:["P-02","P-03","P-10"]},
      {id:"P-02",role:"patient",title:"Детали назначения",summary:"Только просмотр; пациент не меняет назначенное расписание.",records:["Статус: назначено","Процедура: массаж · 30 минут","4 декабря · 10:30 · Корпус 1, кабинет 204","Специалист: А. Иванова"],action:"К расписанию",links:["P-01"]},
      {id:"P-03",role:"patient",title:"Каталог процедур",summary:"Дополнительные процедуры с ценой, длительностью и рекомендуемым числом сеансов.",records:["Грязелечение|60 BYN за сеанс · 45 минут · рекомендуется 3 сеанса","Массаж|40 BYN за сеанс · 30 минут · рекомендуется 5 сеансов","Для выбранной процедуры доступны специалисты и места проведения"],action:"Открыть процедуру",links:["P-04","P-05"]},
      {id:"P-04",role:"patient",title:"Детали процедуры",summary:"Описание и польза услуги, параметры курса, изображения процедуры и оборудования.",records:["Грязелечение|Описание и польза процедуры","60 BYN за сеанс · 45 минут","Рекомендуется: 3 сеанса · Фото процедуры и оборудования"],action:"Выбрать специалиста",links:["P-05"]},
      {id:"P-05",role:"patient",title:"Специалисты процедуры",summary:"Полные ФИО, специализация, стаж и место проведения процедуры.",records:["Анна Сергеевна Иванова|Фото · физиотерапевт · стаж 12 лет · корпус 1, кабинет 204","Сергей Петрович Петров|Фото · врач-физиотерапевт · медицинское образование · корпус 2, кабинет 12"],action:"Открыть профиль",links:["P-06"]},
      {id:"P-06",role:"patient",title:"Профиль специалиста",summary:"Профессиональная информация и постоянное место проведения процедуры.",records:["А. Иванова · физиотерапевт","Стаж 12 лет · медицинское образование","Корпус 1 · кабинет 204 · процедура: грязелечение"],action:"Перейти к календарю",links:["P-07"]},
      {id:"P-07",role:"patient",title:"Календарь и выбор сеансов",summary:"Шахматка выбранного специалиста: даты по горизонтали, время по вертикали. На мобильном показаны три даты, на широком экране — неделя.",slotGrid:true,records:["Специалист: Анна Сергеевна Иванова · корпус 1, кабинет 204","Выбрано: 1 из 3 сеансов · сумма пересчитывается сервером"],action:"Проверить бронь",links:["P-08"]},
      {id:"P-08",role:"patient",title:"Проверка брони",summary:"Каждый сеанс и дата выбираются отдельно; сумма рассчитывается до отправки.",fields:["Дата сеанса 1","Время сеанса 1","Дата сеанса 2","Время сеанса 2","Дата сеанса 3","Время сеанса 3"],records:["Грязелечение · специалист Анна Сергеевна Иванова","По 45 минут на каждый сеанс","Итого: 180 BYN · бронь временная до закрытия следующего рабочего дня оплаты"],action:"Создать бронь",links:["P-07","P-09"]},
      {id:"P-09",role:"patient",title:"Активная бронь и оплата",summary:"Неизменяемый срок оплаты, сумма и назначенная касса; отмена доступна пока бронь активна.",records:["3 сеанса · 180 BYN","Касса санатория · корпус 1, первый этаж","Оплатить до 5 декабря, 18:00 · Europe/Minsk","Срок зафиксирован при создании брони"],action:"Отменить бронь",links:["P-01"]},
      {id:"P-10",role:"patient",title:"Уведомления",summary:"Только собственные уведомления и ссылки на связанные назначения или брони.",records:["Подтверждена оплата брони · сегодня, 09:30","Изменено расписание процедуры · вчера, 16:10"],action:"Открыть уведомление",links:["P-02","P-09"]},
      {id:"SA-01",role:"superadmin",title:"Календарь расписания",summary:"Расписания специалистов, рабочие интервалы и текстовые статусы слотов.",records:["А. Иванова · 09:00 Свободно · 09:30 Назначено","С. Петров · 10:00 Забронировано · 10:30 Свободно","Дата и специалист выбираются до просмотра интервалов"],action:"Начать назначение",links:["SA-02","SA-05"]},
      {id:"SA-02",role:"superadmin",title:"Поиск пациента",summary:"Поиск по имени, телефону или комнате; общий номер комнаты требует явного выбора карточки.",fields:["Имя, телефон или номер комнаты"],records:["Иванова Анна · комната 204 · +375 ** ***-12-34","Петров Сергей · комната 204 · +375 ** ***-56-78"],action:"Выбрать карточку",links:["SA-03","SA-04"]},
      {id:"SA-03",role:"superadmin",title:"Карточка пациента",summary:"Идентификационные данные, период пребывания и текущее расписание.",records:["Анна Иванова · комната 204","Пребывание: 1–14 декабря","Ближайшее назначение: массаж · 4 декабря, 10:30"],action:"Назначить бесплатную процедуру",links:["SA-05","SA-06"]},
      {id:"SA-04",role:"superadmin",title:"Создание или изменение карточки",summary:"Данные пациента и период пребывания; комната необязательна.",fields:["Имя и фамилия","Телефон","Номер комнаты (необязательно)","Дата заезда","Дата выезда"],action:"Сохранить карточку",links:["SA-03"]},
      {id:"SA-05",role:"superadmin",title:"Назначение бесплатной процедуры",summary:"Выбор пациента, бесплатной процедуры, специалиста, места, количества и свободного времени.",fields:["Пациент","Бесплатная процедура","Специалист и место","Количество и длительность сеансов","Свободные интервалы"],records:["Проверки: период пребывания · пересечение пациента · занятость специалиста"],action:"Сохранить назначение",links:["SA-01","SA-03"]},
      {id:"SA-06",role:"superadmin",title:"Детали назначения и отмена",summary:"Отмена выбранных активных сеансов с обязательной причиной; возврат выполняется вне системы.",records:["Назначение и затрагиваемые сеансы","Отмена освободит выбранные слоты","Оплаченные сеансы: возврат вне aiResort"],fields:["Причина отмены (обязательно)"],action:"Подтвердить отмену",links:["SA-01","SA-03"]},
      {id:"SA-07",role:"superadmin",title:"Каталог процедур",summary:"Список процедур, цены, длительность, тип оплаты и доступность.",records:["Грязелечение · платная · 60 BYN · активна","Массаж · бесплатная · 30 минут · активна"],action:"Создать или изменить процедуру",links:["SA-08"]},
      {id:"SA-08",role:"superadmin",title:"Создание или изменение процедуры",summary:"Название, описание, польза, длительность, цена, рекомендуемое число сеансов и медиа.",fields:["Название и описание","Польза процедуры","Бесплатная / платная","Цена за сеанс в BYN","Длительность и рекомендуемое число сеансов","Фото процедуры и оборудования"],action:"Сохранить процедуру",links:["SA-07"]},
      {id:"SA-09",role:"superadmin",title:"Каталог и профиль специалиста",summary:"Профессиональные данные, процедуры, постоянное место и доступность специалиста.",records:["А. Иванова · физиотерапевт · стаж 12 лет","Медицинское образование · корпус 1, кабинет 204","Процедуры: грязелечение, массаж"],action:"Открыть расписание специалиста",links:["SA-10"]},
      {id:"SA-10",role:"superadmin",title:"Расписание и доступность специалиста",summary:"Рабочие окна, перерывы, отпуска и временные закрытия дат/интервалов.",records:["Понедельник–пятница · 09:00–17:00","Перерыв · 13:00–14:00","Временные закрытия и отпуск блокируют слоты"],action:"Сохранить доступность",links:["SA-09"]},
      {id:"SA-11",role:"superadmin",title:"Сотрудники и приглашения",summary:"Роль задаёт Суперадминистратор; сотрудник активирует приглашение через SMS.",records:["Бухгалтер · приглашение ожидает активации","Суперадминистратор · активен"],fields:["Телефон сотрудника","Назначенная роль"],action:"Отправить приглашение",links:["SA-12"]},
      {id:"SA-12",role:"superadmin",title:"Запросы восстановления аккаунта",summary:"Проверенные по SMS запросы ожидают решения; неподдерживаемые действия не добавляются.",records:["Анна И. · телефон проверен · запрос ожидает решения","Решение доступно только уполномоченному Суперадминистратору"],action:"Одобрить выбранный запрос",links:["SA-11"]},
      {id:"SA-13",role:"superadmin",title:"Настройки кассы",summary:"Касса по умолчанию, адрес, часы работы и часовой пояс санатория.",fields:["Название кассы","Адрес","Часы работы","Часовой пояс"],records:["Europe/Minsk · изменения применяются к новым броням"],action:"Сохранить настройки кассы",links:["SA-14"]},
      {id:"SA-14",role:"superadmin",title:"Операционный календарь",summary:"Календарь текущего и следующего года, праздники и часы оплаты.",records:["2026 · рабочие и нерабочие дни","2027 · подготовка национальных праздников","Сентябрьское напоминание о календаре следующего года"],action:"Сохранить календарь",links:["SA-13"]},
      {id:"SA-15",role:"superadmin",title:"Уведомления",summary:"Уведомления Суперадминистратора и ссылки на операционные объекты.",records:["Подготовить календарь следующего года · сентябрь","Изменение расписания специалиста · сегодня"],action:"Открыть уведомление",links:["SA-01","SA-14"]},
      {id:"A-01",role:"accountant",title:"Календарь оплаты специалистов",summary:"Слоты по дате и специалисту; доступные сведения о брони и сроке оплаты.",records:["А. Иванова · 10:00 · свободно","С. Петров · 10:30 · бронь до 18:00","Текстовые статусы не зависят только от цвета"],action:"Открыть бронь",links:["A-02","A-03"]},
      {id:"A-02",role:"accountant",title:"Очередь и история броней",summary:"Активные и завершённые брони, пациент, сеансы, сумма, касса и фиксированный срок.",records:["Анна И. · грязелечение · 3 сеанса · 180 BYN","Касса: корпус 1 · срок до 5 декабря, 18:00","Статус: ожидает подтверждения"],action:"Открыть детали брони",links:["A-03"]},
      {id:"A-03",role:"accountant",title:"Подтверждение оплаты",summary:"Фактическая сумма должна совпасть с серверной; OTHER требует пояснения.",records:["Ожидаемая сумма: 180 BYN · исходный дедлайн виден","Способ: CASH / CARD / OTHER","Квитанция: необязательная"],fields:["Фактически полученная сумма","Способ оплаты","Пояснение для OTHER","Номер или ссылка на квитанцию (необязательно)"],action:"Подтвердить оплату",links:["A-02","A-04"]},
      {id:"A-04",role:"accountant",title:"История и исправление оплаты",summary:"Исходная запись сохраняется; исправление аудируется и не продлевает срок.",records:["Исходное подтверждение и автор","Время и причина исправления","До исходного дедлайна: RESERVED; после: EXPIRED"],action:"Исправить подтверждение",links:["A-02"]},
      {id:"A-05",role:"accountant",title:"Уведомления",summary:"Новые платные брони и поддерживаемые события оплаты.",records:["Новая бронь ожидает подтверждения · сегодня, 09:30","Оплата подтверждена · сегодня, 10:15"],action:"Открыть бронь",links:["A-02","A-03"]}
    ];
    const screenById = Object.fromEntries(screens.map((screen) => [screen.id, screen]));
    const roleSelect = document.querySelector("#roleSelect");
    const screenSelect = document.querySelector("#screenSelect");
    const stateSelect = document.querySelector("#stateSelect");
    const mobileBtn = document.querySelector("#mobileBtn");
    const desktopBtn = document.querySelector("#desktopBtn");
    const frame = document.querySelector("#frame");
    const content = document.querySelector("#content");
    const sidebar = document.querySelector("#sidebar");
    const patientNav = document.querySelector("#patientNav");
    const bottomNav = document.querySelector("#bottomNav");
    const mobileMenu = document.querySelector("#mobileMenu");
    const menuToggle = document.querySelector("#menuToggle");
    const roleLabel = document.querySelector("#roleLabel");
    const reviewNote = document.querySelector("#reviewNote");
    const notice = document.querySelector("#notice");
    let activeScreen = initial.screen;
    let scheduleViewMode = "day";
    let lastAppliedState = "";

    function currentScreen() {
      const screen = screenById[activeScreen];
      return screen && (screen.role === "general" || screen.role === roleSelect.value)
        ? screen
        : screenById[roles[roleSelect.value].start];
    }

    function buildLinkButton(id) {
      const target = screenById[id];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "navitem";
      button.textContent = target ? target.id + " · " + target.title : id;
      button.addEventListener("click", () => selectScreen(id));
      return button;
    }

    function renderNavigation() {
      const role = roleSelect.value;
      const config = roles[role];
      const screen = currentScreen();
      roleLabel.textContent = screen.role === "general" ? "Доступ" : config.label;
      sidebar.replaceChildren();
      patientNav.replaceChildren();
      bottomNav.replaceChildren();
      mobileMenu.replaceChildren();
      if (role === "patient") {
        for (const [id, label] of config.nav) {
          for (const nav of [patientNav, bottomNav]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "navitem" + (screen.id === id ? " active" : "");
            button.textContent = label;
            button.setAttribute("aria-current", screen.id === id ? "page" : "false");
            button.addEventListener("click", () => selectScreen(id));
            nav.append(button);
          }
        }
      } else {
        for (const [id, label] of config.nav) {
          for (const nav of [sidebar, mobileMenu]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "navitem" + (screen.id === id ? " active" : "");
            button.textContent = label;
            button.setAttribute("aria-current", screen.id === id ? "page" : "false");
            button.addEventListener("click", () => {
              selectScreen(id);
              mobileMenu.classList.remove("open");
              menuToggle.setAttribute("aria-expanded", "false");
            });
            nav.append(button);
          }
        }
      }
    }

    function renderScreenOptions() {
      const role = roleSelect.value;
      const groups = [
        {label:"Общие экраны", screens:screens.filter((screen) => screen.role === "general")},
        {label:"Экраны роли", screens:screens.filter((screen) => screen.role === role)}
      ];
      screenSelect.replaceChildren();
      for (const group of groups) {
        const optgroup = document.createElement("optgroup");
        optgroup.label = group.label;
        for (const screen of group.screens) {
          const option = document.createElement("option");
          option.value = screen.id;
          option.textContent = screen.id + " · " + screen.title;
          optgroup.append(option);
        }
        screenSelect.append(optgroup);
      }
      screenSelect.value = currentScreen().id;
      activeScreen = screenSelect.value;
    }

    function appendTextCard(container, text) {
      const card = document.createElement("article");
      card.className = "card";
      const [heading, ...details] = text.split("|");
      const title = document.createElement("h2");
      title.textContent = heading;
      card.append(title);
      for (const detail of details) {
        const paragraph = document.createElement("p");
        paragraph.textContent = detail;
        card.append(paragraph);
      }
      container.append(card);
    }

    function renderFields(fields) {
      const list = document.createElement("div");
      list.className = "field-list";
      for (const label of fields) {
        const field = document.createElement("div");
        field.className = "field";
        const name = document.createElement("span");
        name.textContent = label;
        const placeholder = document.createElement("div");
        placeholder.className = "field-value";
        placeholder.textContent = "Поле ввода";
        field.append(name, placeholder);
        list.append(field);
      }
      return list;
    }

    function renderPatientRegistrationFields() {
      const list = document.createElement("div");
      list.className = "field-list";
      const values = {};
      const definitions = [
        ["Имя", "text", "given-name"],
        ["Фамилия", "text", "family-name"],
        ["Телефон", "tel", "tel"],
        ["Номер комнаты (необязательно)", "text", "off"],
        ["Логин", "text", "username"],
        ["Пароль", "password", "new-password"],
        ["Повторите пароль", "password", "new-password"],
      ];
      let passwordInput;
      let confirmationInput;
      for (const [label, type, autocomplete] of definitions) {
        const field = document.createElement("label");
        field.className = "field";
        field.textContent = label;
        const input = document.createElement("input");
        input.className = "field-value";
        input.type = type;
        input.autocomplete = autocomplete;
        input.setAttribute("aria-label", label);
        field.append(input);
        list.append(field);
        if (label === "Пароль") passwordInput = input;
        if (label === "Повторите пароль") confirmationInput = input;
      }

      const validation = document.createElement("p");
      validation.className = "validation-message";
      validation.setAttribute("role", "status");
      validation.setAttribute("aria-live", "polite");
      validation.textContent = "Повторите пароль для проверки.";
      list.append(validation);

      function passwordsMatch(showRequiredMessage) {
        const password = passwordInput.value;
        const confirmation = confirmationInput.value;
        const match = password.length > 0 && password === confirmation;
        const incomplete = !password || !confirmation;
        confirmationInput.setAttribute("aria-invalid", String(!match && !incomplete));
        confirmationInput.setCustomValidity(
          !match && !incomplete ? "Пароли должны совпадать." : "",
        );
        validation.className = "validation-message";
        if (match) {
          validation.textContent = "Пароли совпадают.";
          validation.classList.add("success");
        } else if (incomplete && !showRequiredMessage) {
          validation.textContent = "Повторите пароль для проверки.";
        } else {
          validation.textContent = incomplete
            ? "Введите пароль и повторите его."
            : "Пароли не совпадают.";
          validation.classList.add("error");
        }
        return match;
      }

      passwordInput.addEventListener("input", () => passwordsMatch(false));
      confirmationInput.addEventListener("input", () => passwordsMatch(false));
      return { element: list, passwordsMatch };
    }

    function renderPatientScheduleViews(screen) {
      const section = document.createElement("section");
      const controls = document.createElement("div");
      controls.className = "schedule-modes";
      controls.setAttribute("role", "group");
      controls.setAttribute("aria-label", "Период расписания");
      for (const [mode, label] of [["day", "День"], ["week", "Неделя"], ["month", "Месяц"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.setAttribute("aria-pressed", String(scheduleViewMode === mode));
        button.addEventListener("click", () => {
          scheduleViewMode = mode;
          render();
        });
        controls.append(button);
      }
      section.append(controls);
      const cards = document.createElement("div");
      cards.className = "cards";
      for (const record of screen.scheduleViews[scheduleViewMode]) {
        appendTextCard(cards, record);
      }
      section.append(cards);
      return section;
    }

    function renderPatientSlotGrid() {
      const table = document.createElement("table");
      table.className = "calendar-grid";
      const caption = document.createElement("caption");
      caption.textContent = "Свободные и недоступные слоты выбранного специалиста";
      table.append(caption);

      const dates = ["4 дек", "5 дек", "6 дек", "7 дек", "8 дек", "9 дек", "10 дек"];
      const slots = [
        ["09:00", ["Свободно", "Недоступно", "Свободно", "Свободно", "Назначено", "Свободно", "Свободно"]],
        ["10:00", ["Назначено", "Свободно", "Свободно", "Недоступно", "Свободно", "Свободно", "Свободно"]],
        ["11:00", ["Свободно", "Свободно", "Забронировано", "Свободно", "Свободно", "Назначено", "Свободно"]],
      ];
      const head = table.createTHead().insertRow();
      const timeHeading = document.createElement("th");
      timeHeading.scope = "col";
      timeHeading.textContent = "Время";
      head.append(timeHeading);
      dates.forEach((date, index) => {
        const heading = document.createElement("th");
        heading.scope = "col";
        heading.textContent = date;
        if (index >= 3) heading.className = "wide-day";
        head.append(heading);
      });

      const body = table.createTBody();
      for (const [time, statuses] of slots) {
        const row = body.insertRow();
        const timeCell = row.insertCell();
        timeCell.textContent = time;
        statuses.forEach((status, index) => {
          const cell = row.insertCell();
          cell.textContent = status;
          cell.className = status === "Свободно" ? "available" : "unavailable";
          if (index >= 3) cell.classList.add("wide-day");
          cell.setAttribute("aria-label", time + ", " + dates[index] + ": " + status);
        });
      }
      return table;
    }

    function renderState(screen, state) {
      const panel = document.createElement("section");
      panel.className = "state-panel " + state;
      if (state === "loading") {
        const spinner = document.createElement("span");
        spinner.className = "spinner";
        spinner.setAttribute("aria-hidden", "true");
        panel.append(spinner);
        const title = document.createElement("h2");
        title.textContent = "Загружаем " + screen.title.toLocaleLowerCase("ru") + "…";
        panel.append(title);
        for (let index = 0; index < 3; index += 1) {
          const skeleton = document.createElement("span");
          skeleton.className = "skeleton";
          skeleton.setAttribute("aria-hidden", "true");
          panel.append(skeleton);
        }
      } else if (state === "empty") {
        const title = document.createElement("h2");
        title.textContent = screen.role === "general" ? "Пока нечего показать" : "Нет данных для этого раздела";
        const detail = document.createElement("p");
        detail.textContent = screen.role === "general"
          ? "После выполнения шага здесь появится следующий экран."
          : "Измените условия поиска или вернитесь к разделу; чужие данные не отображаются.";
        panel.append(title, detail);
      } else if (state === "error") {
        const title = document.createElement("h2");
        title.textContent = "Не удалось загрузить данные";
        const detail = document.createElement("p");
        detail.textContent = "Проверьте соединение и повторите запрос. Введённые данные не потеряны.";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = "Показать состояние загрузки";
        retry.addEventListener("click", () => setState("loading"));
        panel.append(title, detail, retry);
      } else {
        const title = document.createElement("h2");
        title.textContent = "Действие выполнено";
        const detail = document.createElement("p");
        detail.textContent = screen.action + ". Макет демонстрирует состояние; API не подключён.";
        panel.append(title, detail);
      }
      return panel;
    }

    function render() {
      const screen = currentScreen();
      activeScreen = screen.id;
      renderNavigation();
      renderScreenOptions();
      content.replaceChildren();

      const title = document.createElement("h1");
      title.textContent = screen.id + " · " + screen.title;
      const intro = document.createElement("p");
      intro.className = "intro";
      intro.textContent = screen.summary;
      content.append(title, intro);

      const selectedState = stateSelect.value;
      let registration = null;
      if (selectedState !== "loaded") {
        content.append(renderState(screen, selectedState));
      } else {
        if (screen.id === "G-02") {
          registration = renderPatientRegistrationFields();
          content.append(registration.element);
        } else if (screen.scheduleViews) {
          content.append(renderPatientScheduleViews(screen));
        } else if (screen.fields?.length) {
          content.append(renderFields(screen.fields));
        }
        if (screen.slotGrid) content.append(renderPatientSlotGrid());
        if (screen.records?.length) {
          const cards = document.createElement("div");
          cards.className = "cards";
          for (const record of screen.records) appendTextCard(cards, record);
          content.append(cards);
        }
        const primary = document.createElement("button");
        primary.type = "button";
        primary.className = "primary";
        primary.textContent = screen.action;
        primary.addEventListener("click", () => {
          if (registration && !registration.passwordsMatch(true)) return;
          if (screen.links?.length) selectScreen(screen.links[0]);
          else setState("success");
        });
        content.append(primary);
      }

      if (screen.links?.length) {
        const heading = document.createElement("h2");
        heading.textContent = "Переходы по сценарию";
        heading.style.marginTop = "20px";
        const links = document.createElement("div");
        links.className = "links";
        for (const id of screen.links) links.append(buildLinkButton(id));
        content.append(heading, links);
      }
    }

    async function persistAction(name, input) {
      try {
        const response = await fetch("/action", {
          method:"POST",
          headers:{"content-type":"application/json"},
          body:JSON.stringify({name,input})
        });
        const result = await response.json();
        if (!response.ok || !result.ok) {
          throw new Error(result.error ?? "Не удалось сохранить состояние макета");
        }
        if (result.state) applyState(result.state);
        notice.textContent = "Сохранено локально.";
      } catch (error) {
        notice.textContent = "Ошибка: " + error.message;
      }
    }

    function applyState(state) {
      if (!state || typeof state !== "object") return;
      const fingerprint = JSON.stringify(state);
      if (fingerprint === lastAppliedState) return;
      lastAppliedState = fingerprint;
      if (["patient","superadmin","accountant"].includes(state.role)) {
        roleSelect.value = state.role;
        activeScreen = state.screen && screenById[state.screen]
          ? state.screen
          : roles[state.role].start;
      }
      if (["mobile","desktop"].includes(state.viewport)) {
        initial.viewport = state.viewport;
        frame.classList.toggle("desktop", state.viewport === "desktop");
        mobileBtn.setAttribute("aria-pressed", String(state.viewport === "mobile"));
        desktopBtn.setAttribute("aria-pressed", String(state.viewport === "desktop"));
      }
      if (["loaded","loading","empty","error","success"].includes(state.state)) {
        stateSelect.value = state.state;
      }
      if (typeof state.note === "string" && document.activeElement !== reviewNote) {
        reviewNote.value = state.note;
      }
      render();
    }

    async function pollState() {
      try {
        const response = await fetch("/state", {cache:"no-store"});
        if (!response.ok) return;
        const result = await response.json();
        if (result.state) applyState(result.state);
      } catch (_) {
        // The canvas stays usable while a transient state request fails.
      }
    }

    function selectScreen(id) {
      const screen = screenById[id];
      if (!screen) return;
      if (screen.role !== "general") roleSelect.value = screen.role;
      activeScreen = id;
      render();
      void persistAction("set_screen", {screen:id});
    }

    function setState(value) {
      stateSelect.value = value;
      render();
      void persistAction("set_state", {state:value});
    }

    roleSelect.addEventListener("change", () => {
      activeScreen = roles[roleSelect.value].start;
      render();
      void persistAction("set_role", {role:roleSelect.value});
    });
    screenSelect.addEventListener("change", () => selectScreen(screenSelect.value));
    stateSelect.addEventListener("change", () => setState(stateSelect.value));
    mobileBtn.addEventListener("click", () => {
      initial.viewport = "mobile";
      frame.classList.remove("desktop");
      mobileBtn.setAttribute("aria-pressed", "true");
      desktopBtn.setAttribute("aria-pressed", "false");
      render();
      void persistAction("set_viewport", {viewport:"mobile"});
    });
    desktopBtn.addEventListener("click", () => {
      initial.viewport = "desktop";
      frame.classList.add("desktop");
      mobileBtn.setAttribute("aria-pressed", "false");
      desktopBtn.setAttribute("aria-pressed", "true");
      render();
      void persistAction("set_viewport", {viewport:"desktop"});
    });
    menuToggle.addEventListener("click", () => {
      const isOpen = mobileMenu.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
    document.querySelector("#saveNote").addEventListener("click", () => {
      void persistAction("set_review_note", {note:reviewNote.value});
    });

    roleSelect.value = initial.role;
    stateSelect.value = initial.state;
    reviewNote.value = initial.note;
    initial.viewport = initial.viewport === "desktop" ? "desktop" : "mobile";
    frame.classList.toggle("desktop", initial.viewport === "desktop");
    mobileBtn.setAttribute("aria-pressed", String(initial.viewport === "mobile"));
    desktopBtn.setAttribute("aria-pressed", String(initial.viewport === "desktop"));
    render();
    window.setInterval(pollState, 750);
  </script>
</body>
</html>`;
}

const actionHandlers = {
  set_role: async ({ instanceId, input }) => {
    if (!roles.includes(input.role)) {
      throw new CanvasError("invalid_role", "Неизвестная роль");
    }
    const state = getInstanceState(instanceId);
    state.role = input.role;
    state.screen = {
      patient: "P-01",
      superadmin: "SA-01",
      accountant: "A-02",
    }[input.role];
    saveState(instanceId, state);
    return { ok: true, role: state.role, state };
  },
  set_screen: async ({ instanceId, input }) => {
    if (typeof input.screen !== "string" ||
        !/^(G-[0-9]{2}|P-[0-9]{2}|SA-[0-9]{2}|A-[0-9]{2})$/.test(input.screen)) {
      throw new CanvasError("invalid_screen", "Неизвестный экран макета");
    }
    const state = getInstanceState(instanceId);
    state.screen = input.screen;
    const screenRole = roleForScreen(input.screen);
    if (screenRole) state.role = screenRole;
    saveState(instanceId, state);
    return { ok: true, screen: state.screen, state };
  },
  set_viewport: async ({ instanceId, input }) => {
    if (!viewports.includes(input.viewport)) {
      throw new CanvasError("invalid_viewport", "Неизвестная ширина макета");
    }
    const state = getInstanceState(instanceId);
    state.viewport = input.viewport;
    saveState(instanceId, state);
    return { ok: true, viewport: state.viewport, state };
  },
  set_state: async ({ instanceId, input }) => {
    if (!states.includes(input.state)) {
      throw new CanvasError("invalid_state", "Неизвестное состояние макета");
    }
    const state = getInstanceState(instanceId);
    state.state = input.state;
    saveState(instanceId, state);
    return { ok: true, state };
  },
  set_review_note: async ({ instanceId, input }) => {
    if (typeof input.note !== "string" || input.note.length > 4000) {
      throw new CanvasError("invalid_note", "Замечание должно быть текстом длиной не более 4000 символов");
    }
    const state = getInstanceState(instanceId);
    state.note = input.note;
    saveState(instanceId, state);
    return { ok: true, note: state.note, state };
  },
};

const canvases = declaration.canvases.map((canvas) =>
  createCanvas({
    ...canvas,
    actions: (canvas.actions ?? []).map((action) => ({
      ...action,
      handler: actionHandlers[action.name],
    })),
    open: async ({ instanceId }) => {
      const existing = servers.get(instanceId);
      if (existing) return { url: existing.url, title: "aiResort UX Mockups" };

      const server = http.createServer((request, response) => {
        if (request.url === "/" && request.method === "GET") {
          try {
            const html = htmlPage(instanceId);
            response.writeHead(200, {
              "content-type": "text/html; charset=utf-8",
              "cache-control": "no-store",
            });
            response.end(html);
          } catch (error) {
            response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
            response.end(`Не удалось открыть макеты: ${error.message}`);
          }
          return;
        }
        if (request.url === "/state" && request.method === "GET") {
          response.writeHead(200, {
            "content-type": "application/json",
            "cache-control": "no-store",
          });
          response.end(JSON.stringify({ ok: true, state: getInstanceState(instanceId) }));
          return;
        }
        if (request.url === "/action" && request.method === "POST") {
          let body = "";
          request.on("data", (chunk) => {
            body += chunk;
            if (body.length > 8192) request.destroy();
          });
          request.on("end", async () => {
            try {
              const payload = JSON.parse(body);
              if (!actionHandlers[payload.name]) {
                throw new Error("Unknown action");
              }
              const actionResult = await actionHandlers[payload.name]({
                instanceId,
                input: payload.input ?? {},
              });
              response.writeHead(200, { "content-type": "application/json" });
              response.end(JSON.stringify(actionResult));
            } catch (error) {
              response.writeHead(400, { "content-type": "application/json" });
              response.end(JSON.stringify({
                ok: false,
                error: escapeHtml(error.message ?? "Invalid request"),
              }));
            }
          });
          return;
        }
        response.writeHead(404);
        response.end("Not found");
      });

      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });
      const address = server.address();
      const record = {
        server,
        url: `http://127.0.0.1:${address.port}/`,
      };
      servers.set(instanceId, record);
      return { url: record.url, title: "aiResort UX Mockups" };
    },
    onClose: async ({ instanceId }) => {
      const existing = servers.get(instanceId);
      if (!existing) return;
      servers.delete(instanceId);
      instanceStates.delete(instanceId);
      await new Promise((resolve) => existing.server.close(resolve));
    },
  }),
);

await joinSession({ canvases });
