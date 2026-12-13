// EdgeEver Tasks — a standalone Markdown task index plugin.
const TASK_LINE_PATTERN = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX/-])(\]\s*)(.*)$/u;
const DATE_MARKERS = {
  start: "🛫",
  scheduled: "⏳",
  due: "📅",
  completed: "✅",
  created: "➕",
  cancelled: "❌",
};
const LEGACY_CANCELLED_MARKER = "⛔";
const ID_MARKER = "🆔";
const DEPENDS_MARKER = "⛔";
const ON_COMPLETION_MARKER = "🏁";
const RECURRENCE_MARKER = "🔁";
const PRIORITIES = [
  ["🔺", 5, "highest"],
  ["⏫", 4, "high"],
  ["🔼", 3, "medium"],
  ["🔽", 1, "low"],
  ["⏬", 0, "lowest"],
];
const NONE_PRIORITY_RANK = 2;
const STATUS_CHARS = { todo: " ", in_progress: "/", done: "x", cancelled: "-" };
const STATUS_BY_CHAR = { " ": "todo", "/": "in_progress", x: "done", X: "done", "-": "cancelled" };
const STATUS_SORT = { in_progress: 0, todo: 1, done: 2, cancelled: 3 };
const WEEKDAY_INDEX = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5, saturday: 6, sat: 6,
};
const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTH_INDEX = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};
const DISPLAY_LIMIT = 500;
const DASHBOARD_STATE_KEY = "dashboard-state";
const REMINDER_FIRED_KEY = "reminder-fired";
const REMINDER_SNOOZED_KEY = "reminder-snoozed";
const REMINDER_LOOKBACK_MS = 24 * 60 * 60 * 1000;
const REMINDER_MAX_FIRED = 500;
const REMINDER_SNOOZE_MS = 15 * 60 * 1000;
const DEFAULT_SETTINGS = {
  globalFilter: "",
  setDoneDate: true,
  setCancelledDate: true,
  setCreatedDate: false,
  recurrenceInsert: "before",
  taskFormat: "dataview",
};
const DEFAULT_DASHBOARD_STATE = {
  view: "open",
  search: "",
  priority: "all",
  groupBy: "due",
  onDate: null,
};
const VIEWS = ["today", "overdue", "week", "inbox", "open", "recurring", "done", "cancelled", "all"];
const DATE_TOKEN = "\\d{4}-\\d{2}-\\d{2}";
const DATETIME_TOKEN = "\\d{4}-\\d{2}-\\d{2}(?:[ T]\\d{2}:\\d{2})?";
const SIGNIFIER_LOOKAHEAD = `(?=\\s+(?:🛫|⏳|📅|✅|➕|❌|⛔|🆔|🏁|[\\[(])(?:\\s|$)|$)`;
const DATAVIEW_DATE_FIELDS = {
  start: "start",
  scheduled: "scheduled",
  due: "due",
  completed: "completion",
  created: "created",
  cancelled: "cancelled",
};
const PRIORITY_BY_NAME = Object.fromEntries(PRIORITIES.map(([marker, rank, name]) => [name, { rank, name, marker }]));

const copy = {
  en: {
    panelTitle: "Tasks",
    editTitle: "Create or edit task",
    openDashboard: "Open task dashboard",
    insertTask: "Insert task at cursor",
    createOrEdit: "Create or edit task",
    inserted: "Task inserted at the cursor.",
    insertFailed: "Open an editable note before inserting a task.",
    editFailed: "Open an editable note before creating or editing a task.",
    saved: "Task saved.",
    loading: "Scanning notes…",
    empty: "No tasks match these filters.",
    truncated: (shown, total) => `Showing ${shown} of ${total} matching tasks.`,
    search: "Search tasks",
    refresh: "Refresh",
    summary: (visible, total) => `${visible} of ${total} tasks`,
    source: "Source",
    heading: "Heading",
    toggleFailed: "The source note changed. Refresh the task list and try again.",
    scanFailed: "Tasks could not scan the notes.",
    saveFailed: "The task could not be saved. Refresh and try again.",
    recurrenceNeedsDate: "Recurring tasks need a due, scheduled, or start date.",
    descriptionRequired: "Add a task description.",
    views: {
      today: "Today",
      overdue: "Overdue",
      week: "This week",
      inbox: "Inbox",
      open: "Open",
      recurring: "Recurring",
      done: "Done",
      cancelled: "Cancelled",
      all: "All",
    },
    priority: "Priority",
    groupBy: "Group",
    all: "All",
    none: "None",
    priorities: {
      highest: "Highest",
      high: "High",
      medium: "Medium",
      low: "Low",
      lowest: "Lowest",
      none: "None",
    },
    noHeading: "(No heading)",
    untitled: "Untitled",
    groups: {
      none: "No grouping",
      due: "Due date",
      priority: "Priority",
      note: "Note",
      heading: "Heading",
      overdue: "Overdue",
      today: "Today",
      week: "This week",
      later: "Later",
    },
    statuses: {
      todo: "To do",
      in_progress: "In progress",
      done: "Done",
      cancelled: "Cancelled",
    },
    fields: {
      description: "Description",
      status: "Status",
      priority: "Priority",
      due: "Due",
      dueTime: "Due time",
      remind: "Reminder",
      remindPresets: {
        none: "No reminder",
        atDue: "At due time",
        m15: "15 minutes before",
        h1: "1 hour before",
        d1: "1 day before",
        custom: "Custom time",
      },
      scheduled: "Scheduled",
      start: "Start",
      recurrence: "Recurrence",
    },
    notifications: {
      title: "EdgeEver Task Reminder",
      dueSuffix: (due) => ` (Due ${due})`,
      openNote: "Open note",
      snooze15m: "Snooze 15m",
      enable: "Enable notifications",
    },
    dateShortcuts: { today: "Today", tomorrow: "Tomorrow", nextWeek: "Next week", clear: "Clear" },
    calendar: "Calendar",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    allDates: "All dates",
    showAllDates: "Show all dates",
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    emptyOnDate: "No tasks on this date.",
    recurrenceHints: ["every day", "every weekday", "every week", "every month", "every month on the last", "every year"],
    save: "Save",
    cancel: "Cancel",
    edit: "Edit",
    created: "Created",
    recurrence: "Repeats",
  },
  zh: {
    panelTitle: "待办任务",
    editTitle: "创建或编辑任务",
    openDashboard: "打开待办任务面板",
    insertTask: "在光标处插入待办任务",
    createOrEdit: "创建或编辑任务",
    inserted: "已在光标处插入待办任务。",
    insertFailed: "请先打开一篇可编辑的笔记。",
    editFailed: "请先打开一篇可编辑的笔记，再创建或编辑任务。",
    saved: "任务已保存。",
    loading: "正在扫描笔记…",
    empty: "没有符合当前条件的任务。",
    truncated: (shown, total) => `仅显示前 ${shown} / ${total} 项匹配任务。`,
    search: "搜索任务",
    refresh: "刷新",
    summary: (visible, total) => `显示 ${visible} / ${total} 项任务`,
    source: "来源",
    heading: "标题",
    toggleFailed: "来源笔记已发生变化，请刷新任务列表后重试。",
    scanFailed: "无法扫描笔记中的任务。",
    saveFailed: "无法保存任务，请刷新后重试。",
    recurrenceNeedsDate: "重复任务需要设置截止日期、计划日期或开始日期。",
    descriptionRequired: "请填写任务描述。",
    views: {
      today: "今天",
      overdue: "已逾期",
      week: "本周",
      inbox: "收集箱",
      open: "未完成",
      recurring: "重复",
      done: "已完成",
      cancelled: "已取消",
      all: "全部",
    },
    priority: "优先级",
    groupBy: "分组",
    all: "全部",
    none: "无",
    priorities: {
      highest: "最高",
      high: "高",
      medium: "中",
      low: "低",
      lowest: "最低",
      none: "无",
    },
    noHeading: "（无标题）",
    untitled: "无标题",
    groups: {
      none: "不分组",
      due: "截止日期",
      priority: "优先级",
      note: "笔记",
      heading: "标题",
      overdue: "已逾期",
      today: "今天",
      week: "本周",
      later: "更晚",
    },
    statuses: {
      todo: "待办",
      in_progress: "进行中",
      done: "已完成",
      cancelled: "已取消",
    },
    fields: {
      description: "描述",
      status: "状态",
      priority: "优先级",
      due: "截止",
      dueTime: "截止时间",
      remind: "提醒",
      remindPresets: {
        none: "不提醒",
        atDue: "到截止时间提醒",
        m15: "提前 15 分钟",
        h1: "提前 1 小时",
        d1: "提前 1 天",
        custom: "自定义时间",
      },
      scheduled: "计划",
      start: "开始",
      recurrence: "重复",
    },
    notifications: {
      title: "EdgeEver 待办提醒",
      dueSuffix: (due) => `（截止 ${due}）`,
      openNote: "打开笔记",
      snooze15m: "15 分钟后提醒",
      enable: "开启通知",
    },
    dateShortcuts: { today: "今天", tomorrow: "明天", nextWeek: "下周", clear: "清除" },
    calendar: "日历",
    previousMonth: "上个月",
    nextMonth: "下个月",
    allDates: "全部日期",
    showAllDates: "查看全部日期",
    weekdays: ["日", "一", "二", "三", "四", "五", "六"],
    emptyOnDate: "这一天没有任务。",
    recurrenceHints: ["every day", "every weekday", "every week", "every month", "every month on the last", "every year"],
    save: "保存",
    cancel: "取消",
    edit: "编辑",
    created: "创建",
    recurrence: "重复",
  },
  ja: {
    panelTitle: "タスク",
    editTitle: "タスクの作成・編集",
    openDashboard: "タスク一覧を開く",
    insertTask: "カーソル位置にタスクを挿入",
    createOrEdit: "タスクを作成・編集",
    inserted: "カーソル位置にタスクを挿入しました。",
    insertFailed: "編集可能なノートを開いてください。",
    editFailed: "タスクを作成・編集する前に、編集可能なノートを開いてください。",
    saved: "タスクを保存しました。",
    loading: "ノートを検索中…",
    empty: "条件に一致するタスクはありません。",
    truncated: (shown, total) => `一致した ${total} 件のうち ${shown} 件を表示しています。`,
    search: "タスクを検索",
    refresh: "更新",
    summary: (visible, total) => `${total} 件中 ${visible} 件のタスク`,
    source: "元のノート",
    heading: "見出し",
    toggleFailed: "元のノートが変更されました。タスク一覧を更新して再試行してください。",
    scanFailed: "ノート内のタスクを検索できませんでした。",
    saveFailed: "タスクを保存できませんでした。更新して再試行してください。",
    recurrenceNeedsDate: "繰り返しタスクには期限、予定日、開始日のいずれかが必要です。",
    descriptionRequired: "タスクの内容を入力してください。",
    views: { today: "今日", overdue: "期限切れ", week: "今週", inbox: "受信箱", open: "未完了", recurring: "繰り返し", done: "完了", cancelled: "キャンセル", all: "すべて" },
    priority: "優先度",
    groupBy: "グループ",
    all: "すべて",
    none: "なし",
    priorities: { highest: "最高", high: "高", medium: "中", low: "低", lowest: "最低", none: "なし" },
    noHeading: "（見出しなし）",
    untitled: "無題",
    groups: { none: "グループ化しない", due: "期限", priority: "優先度", note: "ノート", heading: "見出し", overdue: "期限切れ", today: "今日", week: "今週", later: "それ以降" },
    statuses: { todo: "未着手", in_progress: "進行中", done: "完了", cancelled: "キャンセル" },
    fields: {
      description: "内容",
      status: "状態",
      priority: "優先度",
      due: "期限",
      dueTime: "期限時刻",
      remind: "リマインダー",
      remindPresets: {
        none: "なし",
        atDue: "期限時刻に通知",
        m15: "15分前",
        h1: "1時間前",
        d1: "1日前",
        custom: "カスタム時刻",
      },
      scheduled: "予定日",
      start: "開始日",
      recurrence: "繰り返し",
    },
    notifications: {
      title: "EdgeEver タスクリマインダー",
      dueSuffix: (due) => `（期限 ${due}）`,
      openNote: "ノートを開く",
      snooze15m: "15分後に再通知",
      enable: "通知を有効化",
    },
    dateShortcuts: { today: "今日", tomorrow: "明日", nextWeek: "来週", clear: "クリア" },
    calendar: "カレンダー",
    previousMonth: "前の月",
    nextMonth: "次の月",
    allDates: "すべての日付",
    showAllDates: "すべての日付を表示",
    weekdays: ["日", "月", "火", "水", "木", "金", "土"],
    emptyOnDate: "この日のタスクはありません。",
    recurrenceHints: ["every day", "every weekday", "every week", "every month", "every month on the last", "every year"],
    save: "保存",
    cancel: "キャンセル",
    edit: "編集",
    created: "作成日",
    recurrence: "繰り返し",
  },
};

const interfaceLocale = () => globalThis.document?.documentElement?.lang || globalThis.navigator?.language || "en";
const language = () => {
  const locale = interfaceLocale().toLocaleLowerCase();
  return locale.startsWith("zh") ? copy.zh : locale.startsWith("ja") ? copy.ja : copy.en;
};

export const localDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const parseLocalDate = (dateKey) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(dateKey ?? "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

export const addCalendarDays = (dateKey, days) => {
  const date = parseLocalDate(dateKey);
  if (!date) return null;
  date.setDate(date.getDate() + days);
  return localDateKey(date);
};

export const isDateKey = (value) => Boolean(parseLocalDate(value));

export const splitDateTime = (raw) => {
  const match = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}))?$/u.exec(String(raw ?? "").trim());
  if (!match) return null;
  const date = match[1];
  if (!parseLocalDate(date)) return null;
  if (match[2] === undefined) return { date, time: null, raw: date };
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (hours > 23 || minutes > 59) return null;
  const time = `${match[2]}:${match[3]}`;
  return { date, time, raw: `${date} ${time}` };
};

export const formatDateTimeValue = (date, time) => {
  const trimmedDate = String(date ?? "").trim();
  if (!isDateKey(trimmedDate)) return null;
  const trimmedTime = String(time ?? "").trim();
  if (!trimmedTime) return trimmedDate;
  const parsed = splitDateTime(`${trimmedDate} ${trimmedTime}`);
  return parsed ? parsed.raw : trimmedDate;
};

export const parseDateTimeMs = (dateKey, time = null, defaultTime = "09:00") => {
  const date = parseLocalDate(dateKey);
  if (!date) return null;
  const effectiveTime = time || defaultTime;
  const match = /^(\d{2}):(\d{2})$/u.exec(effectiveTime ?? "");
  if (!match) return date.getTime();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date.getTime();
};

export const formatLocalDateTimeFromMs = (ms) => {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return null;
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${localDateKey(date)} ${hh}:${mm}`;
};

export const monthKeyFromDate = (dateKey) => {
  const date = parseLocalDate(dateKey);
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export const addCalendarMonths = (monthKey, delta) => {
  const match = /^(\d{4})-(\d{2})$/u.exec(monthKey ?? "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export const monthGrid = (monthKey, { weekStartsOn = 1 } = {}) => {
  const match = /^(\d{4})-(\d{2})$/u.exec(monthKey ?? "");
  if (!match) return [];
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const first = new Date(year, monthIndex, 1);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const start = new Date(year, monthIndex, 1 - offset);
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return {
      date: localDateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex,
      weekday: date.getDay(),
    };
  });
  return cells.slice(35).every((cell) => !cell.inMonth) ? cells.slice(0, 35) : cells;
};

export const formatDisplayDate = (dateKey, locale = interfaceLocale()) => {
  const date = parseLocalDate(dateKey);
  if (!date) return dateKey ?? "";
  return date.toLocaleDateString(locale, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
};

export const formatMonthTitle = (monthKey, locale = interfaceLocale()) => {
  const date = parseLocalDate(`${monthKey}-01`);
  if (!date) return monthKey ?? "";
  return date.toLocaleDateString(locale, { year: "numeric", month: "long" });
};

export const taskDateKeys = (task) => [...new Set([
  task.due,
  task.scheduled,
  task.start,
  task.completedDate,
  task.cancelledDate,
].filter(Boolean))];

export const taskOccursOn = (task, date) => Boolean(date) && taskDateKeys(task).includes(date);

const diffDays = (fromKey, toKey) => {
  const from = parseLocalDate(fromKey);
  const to = parseLocalDate(toKey);
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
};

const takeMatch = (body, pattern) => {
  const match = body.match(pattern);
  if (!match) return { body, value: null };
  return { body: body.replace(pattern, " ").replace(/\s+/gu, " ").trim(), value: match[1] };
};

const parseWeekdays = (text) => [...new Set(text.split(/[,\s]+/u).flatMap((part) => {
  const key = part.trim().toLowerCase();
  return key in WEEKDAY_INDEX ? [WEEKDAY_INDEX[key]] : [];
}))];

export const parseRecurrenceRule = (raw) => {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\s+/gu, " ");
  const whenDone = /\bwhen done$/iu.test(trimmed);
  const text = whenDone ? trimmed.replace(/\s*when done$/iu, "").trim() : trimmed;
  const lower = text.toLowerCase();
  if (!lower.startsWith("every ")) return { raw: trimmed, whenDone, kind: "unknown" };
  const rest = lower.slice(6).trim();
  if (rest === "weekday" || rest === "weekdays") return { raw: trimmed, whenDone, kind: "weekday", interval: 1 };

  const monthName = Object.keys(MONTH_INDEX).find((name) => rest.startsWith(name));
  if (monthName) {
    const tail = rest.slice(monthName.length).trim();
    const last = tail.match(/^on the last$/u);
    const nth = tail.match(/^on the (\d+)(?:st|nd|rd|th)$/u);
    return {
      raw: trimmed,
      whenDone,
      kind: "year-month",
      interval: 1,
      month: MONTH_INDEX[monthName],
      day: last ? "last" : nth ? Number(nth[1]) : 1,
    };
  }

  const singleWeekday = WEEKDAY_NAMES.find((name) => rest === name);
  if (singleWeekday) return { raw: trimmed, whenDone, kind: "week", interval: 1, weekdays: [WEEKDAY_INDEX[singleWeekday]] };

  const counted = rest.match(/^(\d+)\s+(day|days|week|weeks|month|months|year|years)\b(.*)$/u);
  const simple = rest.match(/^(day|days|week|weeks|month|months|year|years)\b(.*)$/u);
  if (!counted && !simple) return { raw: trimmed, whenDone, kind: "unknown" };
  const interval = counted ? Number(counted[1]) : 1;
  const unit = (counted ? counted[2] : simple[1]).replace(/s$/u, "");
  const tail = (counted ? counted[3] : simple[2]).trim();
  if (unit === "day") return { raw: trimmed, whenDone, kind: "day", interval };
  if (unit === "year") return { raw: trimmed, whenDone, kind: "year", interval };
  if (unit === "week") {
    const on = tail.match(/^on\s+(.+)$/u);
    return { raw: trimmed, whenDone, kind: "week", interval, weekdays: on ? parseWeekdays(on[1]) : [] };
  }
  if (unit === "month") {
    const onThe = tail.match(/^on the\s+(.+)$/u);
    if (!onThe) return { raw: trimmed, whenDone, kind: "month", interval };
    const spec = onThe[1];
    if (spec === "last") return { raw: trimmed, whenDone, kind: "month", interval, day: "last" };
    const dayNumber = spec.match(/^(\d+)(?:st|nd|rd|th)$/u);
    if (dayNumber) return { raw: trimmed, whenDone, kind: "month", interval, day: Number(dayNumber[1]) };
    const lastWeekday = spec.match(/^(?:(\d+)(?:st|nd|rd|th)\s+)?last\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/u);
    if (lastWeekday) {
      return { raw: trimmed, whenDone, kind: "month-weekday", interval, weekday: WEEKDAY_INDEX[lastWeekday[2]], nth: lastWeekday[1] ? -Number(lastWeekday[1]) : -1 };
    }
    const nthWeekday = spec.match(/^(\d+)(?:st|nd|rd|th)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/u);
    if (nthWeekday) {
      return { raw: trimmed, whenDone, kind: "month-weekday", interval, weekday: WEEKDAY_INDEX[nthWeekday[2]], nth: Number(nthWeekday[1]) };
    }
    return { raw: trimmed, whenDone, kind: "unknown" };
  }
  return { raw: trimmed, whenDone, kind: "unknown" };
};

const lastDayOfMonth = (year, month) => new Date(year, month + 1, 0).getDate();

const nthWeekdayOfMonth = (year, month, weekday, nth) => {
  if (nth < 0) {
    const last = new Date(year, month + 1, 0);
    const offset = (last.getDay() - weekday + 7) % 7;
    last.setDate(last.getDate() - offset + (nth + 1) * 7);
    return last.getMonth() === month ? last : null;
  }
  const first = new Date(year, month, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  const date = new Date(year, month, 1 + offset + (nth - 1) * 7);
  return date.getMonth() === month ? date : null;
};

export const nextRecurrenceDate = (dateKey, rule) => {
  const date = parseLocalDate(dateKey);
  if (!date || !rule || rule.kind === "unknown") return null;
  if (rule.kind === "day") {
    date.setDate(date.getDate() + rule.interval);
    return localDateKey(date);
  }
  if (rule.kind === "weekday") {
    do date.setDate(date.getDate() + 1);
    while (date.getDay() === 0 || date.getDay() === 6);
    return localDateKey(date);
  }
  if (rule.kind === "week") {
    const weekdays = rule.weekdays?.length ? rule.weekdays : null;
    if (!weekdays) {
      date.setDate(date.getDate() + 7 * rule.interval);
      return localDateKey(date);
    }
    for (let step = 1; step <= 7 * rule.interval + 7; step += 1) {
      const candidate = new Date(date);
      candidate.setDate(date.getDate() + step);
      if (weekdays.includes(candidate.getDay())) return localDateKey(candidate);
    }
    return null;
  }
  if (rule.kind === "month") {
    if (rule.day === "last") {
      const next = new Date(date.getFullYear(), date.getMonth() + rule.interval + 1, 0);
      return localDateKey(next);
    }
    if (typeof rule.day === "number") {
      let year = date.getFullYear();
      let month = date.getMonth() + rule.interval;
      for (let i = 0; i < 36; i += 1) {
        if (rule.day <= lastDayOfMonth(year, month)) return localDateKey(new Date(year, month, rule.day));
        month += rule.interval;
        year += Math.floor(month / 12);
        month %= 12;
      }
      return null;
    }
    const day = date.getDate();
    const next = new Date(date.getFullYear(), date.getMonth() + rule.interval, 1);
    next.setDate(Math.min(day, lastDayOfMonth(next.getFullYear(), next.getMonth())));
    return localDateKey(next);
  }
  if (rule.kind === "month-weekday") {
    let year = date.getFullYear();
    let month = date.getMonth() + rule.interval;
    for (let i = 0; i < 36; i += 1) {
      const candidate = nthWeekdayOfMonth(year, month, rule.weekday, rule.nth);
      if (candidate && localDateKey(candidate) > dateKey) return localDateKey(candidate);
      month += rule.interval;
      year += Math.floor(month / 12);
      month %= 12;
    }
    return null;
  }
  if (rule.kind === "year") {
    const next = new Date(date.getFullYear() + rule.interval, date.getMonth(), date.getDate());
    if (next.getMonth() !== date.getMonth()) next.setDate(0);
    return localDateKey(next);
  }
  if (rule.kind === "year-month") {
    let year = date.getFullYear() + rule.interval;
    for (let i = 0; i < 8; i += 1) {
      const day = rule.day === "last" ? lastDayOfMonth(year, rule.month) : rule.day;
      if (day <= lastDayOfMonth(year, rule.month)) {
        const candidate = localDateKey(new Date(year, rule.month, day));
        if (candidate > dateKey) return candidate;
      }
      year += 1;
    }
    return null;
  }
  return null;
};

export const shiftTaskDates = (task, today = localDateKey()) => {
  const rule = parseRecurrenceRule(task.recurrence);
  const reference = task.due || task.scheduled || task.start;
  if (!rule || !reference) return null;
  const base = rule.whenDone ? today : reference;
  const nextReference = nextRecurrenceDate(base, rule);
  if (!nextReference) return null;
  const delta = diffDays(reference, nextReference);
  const nextDue = task.due ? addCalendarDays(task.due, delta) : null;
  const shifted = {
    due: nextDue,
    scheduled: task.scheduled ? addCalendarDays(task.scheduled, delta) : null,
    start: task.start ? addCalendarDays(task.start, delta) : null,
  };
  if (nextDue && task.dueTime) {
    shifted.dueTime = task.dueTime;
    shifted.dueAt = formatDateTimeValue(nextDue, task.dueTime);
  }
  if (task.remindDate) {
    const nextRemindDate = addCalendarDays(task.remindDate, delta);
    shifted.remindDate = nextRemindDate;
    shifted.remindTime = nextRemindDate ? (task.remindTime ?? null) : null;
    shifted.remind = nextRemindDate ? formatDateTimeValue(nextRemindDate, task.remindTime) : null;
  }
  return shifted;
};

const takeDataviewField = (rest, key) => takeMatch(
  rest,
  new RegExp(`\\s*[\\[(]${key}::\\s*([^\\]\\)]+?)[\\])]`, "iu"),
);

const extractMetadata = (body) => {
  let rest = body;
  const blockLink = takeMatch(rest, /\s+(\^[A-Za-z0-9-]+)\s*$/u);
  rest = blockLink.body;
  const dataview = {};
  for (const [name, key] of Object.entries(DATAVIEW_DATE_FIELDS)) {
    const token = name === "due" ? DATETIME_TOKEN : DATE_TOKEN;
    const taken = takeMatch(rest, new RegExp(`\\s*[\\[(]${key}::\\s*(${token})[\\])]`, "iu"));
    rest = taken.body;
    dataview[name] = taken.value;
  }
  const dataviewRemind = takeMatch(rest, new RegExp(`\\s*[\\[(]remind::\\s*(${DATETIME_TOKEN})[\\])]`, "iu"));
  rest = dataviewRemind.body;
  const dataviewRepeat = takeDataviewField(rest, "repeat");
  rest = dataviewRepeat.body;
  const dataviewId = takeDataviewField(rest, "id");
  rest = dataviewId.body;
  const dataviewDepends = takeDataviewField(rest, "dependsOn");
  rest = dataviewDepends.body;
  const dataviewOnCompletion = takeDataviewField(rest, "onCompletion");
  rest = dataviewOnCompletion.body;
  const dataviewPriority = takeDataviewField(rest, "priority");
  rest = dataviewPriority.body;
  const dates = {};
  for (const [name, marker] of Object.entries(DATE_MARKERS)) {
    const token = name === "due" ? DATETIME_TOKEN : DATE_TOKEN;
    const taken = takeMatch(rest, new RegExp(`\\s*${marker}\\s*(${token})`, "u"));
    rest = taken.body;
    dates[name] = taken.value;
  }
  const legacyCancelled = !dataview.cancelled && !dates.cancelled
    ? takeMatch(rest, new RegExp(`\\s*${LEGACY_CANCELLED_MARKER}\\s*(${DATE_TOKEN})(?!\\S)`, "u"))
    : { body: rest, value: null };
  rest = legacyCancelled.body;
  const id = takeMatch(rest, new RegExp(`\\s*${ID_MARKER}\\s+([A-Za-z0-9_-]+)`, "u"));
  rest = id.body;
  const dependsOn = takeMatch(rest, new RegExp(`\\s*${DEPENDS_MARKER}\\s+([A-Za-z0-9_-]+(?:\\s*,\\s*[A-Za-z0-9_-]+)*)`, "u"));
  rest = dependsOn.body;
  const onCompletion = takeMatch(rest, new RegExp(`\\s*${ON_COMPLETION_MARKER}\\s+(delete|keep)`, "iu"));
  rest = onCompletion.body;
  const recurrence = takeMatch(rest, new RegExp(`\\s*${RECURRENCE_MARKER}\\s+(.+?)${SIGNIFIER_LOOKAHEAD}`, "u"));
  rest = recurrence.body;
  const emojiPriority = PRIORITIES.find(([marker]) => rest.includes(marker));
  if (emojiPriority) rest = rest.replaceAll(emojiPriority[0], " ");
  const priorityName = dataviewPriority.value?.trim().toLowerCase();
  const priority = (priorityName && PRIORITY_BY_NAME[priorityName])
    || (emojiPriority ? { rank: emojiPriority[1], name: emojiPriority[2], marker: emojiPriority[0] } : null);
  const tags = [...rest.matchAll(/(?<!\S)#([^\s#]+)/gu)].map((match) => `#${match[1]}`);
  const parsedDue = splitDateTime(dataview.due ?? dates.due);
  const parsedRemind = splitDateTime(dataviewRemind.value);
  return {
    description: rest.replace(/\s+/gu, " ").trim() || body.trim(),
    start: dataview.start ?? dates.start,
    scheduled: dataview.scheduled ?? dates.scheduled,
    due: parsedDue?.date ?? null,
    dueTime: parsedDue?.time ?? null,
    dueAt: parsedDue?.raw ?? null,
    remind: parsedRemind?.raw ?? null,
    remindDate: parsedRemind?.date ?? null,
    remindTime: parsedRemind?.time ?? null,
    completedDate: dataview.completed ?? dates.completed,
    created: dataview.created ?? dates.created,
    cancelledDate: dataview.cancelled ?? dates.cancelled ?? legacyCancelled.value,
    recurrence: dataviewRepeat.value?.trim() || recurrence.value?.trim() || null,
    id: dataviewId.value?.trim() || id.value,
    dependsOn: (dataviewDepends.value || dependsOn.value)?.replace(/\s+/gu, "") || null,
    onCompletion: (dataviewOnCompletion.value || onCompletion.value)?.trim().toLowerCase() || null,
    blockLink: blockLink.value ?? null,
    tags,
    priority,
  };
};

const dataviewField = (key, value) => `[${key}:: ${value}]`;

export const formatTaskBody = (task, options = {}) => {
  const format = options.taskFormat === "emoji" ? "emoji" : "dataview";
  const chunks = [task.description?.trim() ?? ""];
  const dueValue = task.due ? formatDateTimeValue(task.due, task.dueTime) : null;
  const remindValue = task.remind
    ? (splitDateTime(task.remind)?.raw ?? null)
    : (task.remindDate ? formatDateTimeValue(task.remindDate, task.remindTime) : null);
  if (format === "dataview") {
    if (task.priority?.name) chunks.push(dataviewField("priority", task.priority.name));
    if (task.recurrence) chunks.push(dataviewField("repeat", task.recurrence));
    if (task.created) chunks.push(dataviewField("created", task.created));
    if (task.start) chunks.push(dataviewField("start", task.start));
    if (task.scheduled) chunks.push(dataviewField("scheduled", task.scheduled));
    if (dueValue) chunks.push(dataviewField("due", dueValue));
    if (remindValue) chunks.push(dataviewField("remind", remindValue));
    if (task.completedDate) chunks.push(dataviewField("completion", task.completedDate));
    if (task.cancelledDate) chunks.push(dataviewField("cancelled", task.cancelledDate));
    if (task.id) chunks.push(dataviewField("id", task.id));
    if (task.dependsOn) chunks.push(dataviewField("dependsOn", task.dependsOn));
    if (task.onCompletion) chunks.push(dataviewField("onCompletion", task.onCompletion));
  } else {
    if (task.priority?.marker) chunks.push(task.priority.marker);
    if (task.recurrence) chunks.push(`${RECURRENCE_MARKER} ${task.recurrence}`);
    if (task.created) chunks.push(`${DATE_MARKERS.created} ${task.created}`);
    if (task.start) chunks.push(`${DATE_MARKERS.start} ${task.start}`);
    if (task.scheduled) chunks.push(`${DATE_MARKERS.scheduled} ${task.scheduled}`);
    if (dueValue) chunks.push(`${DATE_MARKERS.due} ${dueValue}`);
    if (remindValue) chunks.push(dataviewField("remind", remindValue));
    if (task.completedDate) chunks.push(`${DATE_MARKERS.completed} ${task.completedDate}`);
    if (task.cancelledDate) chunks.push(`${DATE_MARKERS.cancelled} ${task.cancelledDate}`);
    if (task.id) chunks.push(`${ID_MARKER} ${task.id}`);
    if (task.dependsOn) chunks.push(`${DEPENDS_MARKER} ${task.dependsOn}`);
    if (task.onCompletion) chunks.push(`${ON_COMPLETION_MARKER} ${task.onCompletion}`);
  }
  if (task.blockLink) chunks.push(task.blockLink);
  return chunks.filter((chunk, index) => index === 0 || Boolean(chunk)).join(" ").trim();
};

export const formatTaskLine = (task, options = {}) => {
  const prefix = task.linePrefix ?? "- [";
  const after = task.afterCheckbox ?? "] ";
  const status = task.status ?? (task.completed ? "done" : "todo");
  return `${prefix}${STATUS_CHARS[status] ?? " "}${after}${formatTaskBody(task, options)}`.replace(/[ \t]+$/u, "");
};

export const parseTaskLine = (line, location = {}, options = {}) => {
  const match = line.match(TASK_LINE_PATTERN);
  if (!match) return null;
  if (options.globalFilter && !line.includes(options.globalFilter)) return null;
  const metadata = extractMetadata(match[4]);
  const status = STATUS_BY_CHAR[match[2]] ?? "todo";
  return {
    noteId: location.noteId ?? "",
    noteTitle: location.noteTitle ?? "",
    noteRevision: location.noteRevision ?? 0,
    noteContentHash: location.noteContentHash ?? "",
    from: location.from ?? 0,
    to: (location.from ?? 0) + line.length,
    checkboxOffset: (location.from ?? 0) + match[1].length,
    lineNumber: location.lineNumber ?? 1,
    heading: location.heading ?? "",
    rawLine: line,
    linePrefix: match[1],
    afterCheckbox: match[3],
    status,
    completed: status === "done",
    ...metadata,
  };
};

export const openTaskNote = (context, task) => {
  // The host searches rendered text, where list markers and checkboxes are nodes.
  // Keep the body metadata to distinguish otherwise identical task descriptions.
  const search = (task.rawLine.match(TASK_LINE_PATTERN)?.[4] ?? "").trim().slice(0, 500);
  return context.ui.openNote(task.noteId, search ? { search } : undefined);
};

export const parseTasksFromNote = (note, options = {}) => {
  const tasks = [];
  const markdown = note.contentMarkdown ?? "";
  let from = 0;
  let lineNumber = 1;
  let fence = null;
  let heading = "";
  let htmlComment = false;
  let percentComment = false;
  while (from < markdown.length) {
    const newline = markdown.indexOf("\n", from);
    const rawEnd = newline === -1 ? markdown.length : newline;
    const lineEnd = rawEnd > from && markdown[rawEnd - 1] === "\r" ? rawEnd - 1 : rawEnd;
    const line = markdown.slice(from, lineEnd);
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/u);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (fence === marker) fence = null;
      else if (fence === null) fence = marker;
    } else if (fence === null) {
      const htmlOpen = line.includes("<!--");
      const htmlClose = line.includes("-->");
      const percentTokens = (line.match(/%%/gu) ?? []).length;
      let skip = htmlComment || percentComment;
      if (htmlOpen && htmlClose) skip = true;
      else if (htmlOpen) {
        htmlComment = true;
        skip = true;
      } else if (htmlComment && htmlClose) {
        htmlComment = false;
        skip = true;
      }
      if (percentTokens >= 2) skip = true;
      else if (percentTokens === 1) {
        percentComment = !percentComment;
        skip = true;
      }
      if (!skip) {
        const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/u);
        if (headingMatch) heading = headingMatch[2].trim();
        const task = parseTaskLine(line, {
          noteId: note.id,
          noteTitle: note.title || note.excerpt || language().untitled,
          noteRevision: note.revision,
          noteContentHash: note.contentHash,
          from,
          lineNumber,
          heading,
        }, options);
        if (task) tasks.push(task);
      }
    }
    if (newline === -1) break;
    from = newline + 1;
    lineNumber += 1;
  }
  return tasks;
};

export const lineBoundsAt = (markdown, pos) => {
  const clamped = Math.max(0, Math.min(pos, markdown.length));
  const from = clamped === 0 ? 0 : markdown.lastIndexOf("\n", clamped - 1) + 1;
  const newline = markdown.indexOf("\n", clamped);
  const to = newline === -1 ? markdown.length : newline;
  return { from, to, line: markdown.slice(from, to) };
};

export const locateCurrentTask = (note, scannedTask) => {
  const currentTasks = parseTasksFromNote(note);
  if (note.revision === scannedTask.noteRevision && note.contentHash === scannedTask.noteContentHash) {
    return currentTasks.find((task) => task.from === scannedTask.from && task.rawLine === scannedTask.rawLine) ?? null;
  }
  const exactMatches = currentTasks.filter((task) => task.rawLine === scannedTask.rawLine);
  return exactMatches.length === 1 ? exactMatches[0] : null;
};

const defaultToggleStatus = (status) => (status === "done" || status === "cancelled" ? "todo" : "done");

const withStatusDates = (task, status, options) => {
  const today = options.today ?? localDateKey();
  if (status === "done") {
    return {
      ...task,
      status,
      completed: true,
      completedDate: options.setDoneDate === false ? null : task.completedDate || today,
      cancelledDate: null,
    };
  }
  if (status === "cancelled") {
    return {
      ...task,
      status,
      completed: false,
      completedDate: null,
      cancelledDate: options.setCancelledDate === false ? null : task.cancelledDate || today,
    };
  }
  return { ...task, status, completed: false, completedDate: null, cancelledDate: null };
};

const nextOccurrenceLine = (task, options) => {
  if (!task.recurrence) return null;
  const shifted = shiftTaskDates(task, options.today ?? localDateKey());
  if (!shifted) return null;
  return formatTaskLine({
    ...task,
    ...shifted,
    status: "todo",
    completed: false,
    completedDate: null,
    cancelledDate: null,
    created: options.setCreatedDate ? (options.today ?? localDateKey()) : null,
    id: null,
    dependsOn: null,
  }, options);
};

export const createTaskSaveEdits = (note, scannedTask, nextFields = {}, options = {}) => {
  const current = locateCurrentTask(note, scannedTask);
  if (!current) throw new Error("TASK_SOURCE_CHANGED");
  const nextStatus = nextFields.status ?? current.status;
  const merged = withStatusDates({ ...current, ...nextFields, status: nextStatus }, nextStatus, options);
  if (merged.recurrence && !merged.due && !merged.scheduled && !merged.start) {
    throw new Error("TASK_RECURRENCE_NEEDS_DATE");
  }
  const nextLine = formatTaskLine(merged, options);
  const edits = [];
  if (nextLine !== current.rawLine) edits.push({ from: current.from, to: current.to, insert: nextLine });
  const completing = nextStatus === "done" && current.status !== "done";
  if (completing) {
    const occurrence = nextOccurrenceLine({ ...current, ...merged }, options);
    if (occurrence) {
      const after = options.recurrenceInsert === "after";
      edits.push({
        from: after ? current.to : current.from,
        to: after ? current.to : current.from,
        insert: after ? `\n${occurrence}` : `${occurrence}\n`,
      });
    }
  }
  return edits;
};

export const createTaskToggleEdits = (note, scannedTask, options = {}) => {
  const current = locateCurrentTask(note, scannedTask);
  if (!current) throw new Error("TASK_SOURCE_CHANGED");
  return createTaskSaveEdits(note, scannedTask, { status: options.nextStatus ?? defaultToggleStatus(current.status) }, options);
};

export const createTaskStatusEdit = (note, scannedTask, completed) => {
  const currentTask = locateCurrentTask(note, scannedTask);
  if (!currentTask) throw new Error("TASK_SOURCE_CHANGED");
  return currentTask.completed === completed
    ? null
    : { from: currentTask.checkboxOffset, to: currentTask.checkboxOffset + 1, insert: completed ? "x" : " " };
};

export const scanAllTasks = async (context, options = {}) => {
  const tasks = [];
  let offset = 0;
  do {
    const result = await context.notes.queryContent({ hasTaskItems: true, sort: "updated-desc", limit: 200, offset });
    for (const note of result.notes) tasks.push(...parseTasksFromNote(note, options));
    if (result.nextOffset === null) break;
    offset = result.nextOffset;
  } while (true);
  return tasks;
};

export const createTaskIndex = (tasks = []) => {
  const index = new Map();
  for (const task of tasks) {
    const noteTasks = index.get(task.noteId) ?? [];
    noteTasks.push(task);
    index.set(task.noteId, noteTasks);
  }
  return index;
};

export const replaceNoteInTaskIndex = (index, note, options = {}) => {
  const tasks = parseTasksFromNote(note, options);
  if (tasks.length) index.set(note.id, tasks);
  else index.delete(note.id);
  return index;
};

export const removeNoteFromTaskIndex = (index, noteId) => {
  index.delete(noteId);
  return index;
};

export const flattenTaskIndex = (index) => [...index.values()].flat();

export const taskDueCategory = (task, today, nowMs = Date.now()) => {
  if (!task.due) return "none";
  if (task.due === today) {
    if (task.dueTime && task.status !== "done" && task.status !== "cancelled") {
      const dueMs = parseDateTimeMs(task.due, task.dueTime);
      if (dueMs !== null && dueMs < nowMs) return "overdue";
    }
    return "today";
  }
  if (task.due > today) return "upcoming";
  if (task.status !== "done" && task.status !== "cancelled") return "overdue";
  return "past";
};

export const taskReminderKey = (task) => `${task.noteId}:${task.lineNumber}:${task.description}`;

export const collectDueReminders = (tasks, options = {}) => {
  const nowMs = options.nowMs ?? Date.now();
  const fired = options.fired ?? {};
  const snoozed = options.snoozed ?? {};
  const lookbackMs = options.lookbackMs ?? REMINDER_LOOKBACK_MS;
  const earliestAllowedMs = nowMs - lookbackMs;
  const triggers = [];

  for (const task of tasks) {
    if (task.status === "done" || task.status === "cancelled") continue;
    const key = taskReminderKey(task);
    const snoozeUntil = snoozed[key];
    if (typeof snoozeUntil === "number" && Number.isFinite(snoozeUntil)) {
      if (snoozeUntil <= nowMs && snoozeUntil >= earliestAllowedMs) {
        const triggerKey = `${key}@snooze:${snoozeUntil}`;
        if (!(triggerKey in fired)) {
          triggers.push({ task, reminderKey: key, triggerKey, triggerAtMs: snoozeUntil, isSnoozed: true });
        }
      }
      continue;
    }
    if (!task.remindDate) continue;
    const triggerAtMs = parseDateTimeMs(task.remindDate, task.remindTime, "09:00");
    if (triggerAtMs === null || triggerAtMs > nowMs || triggerAtMs < earliestAllowedMs) continue;
    const triggerKey = `${key}@${triggerAtMs}`;
    if (triggerKey in fired) continue;
    triggers.push({ task, reminderKey: key, triggerKey, triggerAtMs, isSnoozed: false });
  }

  triggers.sort((left, right) => left.triggerAtMs - right.triggerAtMs);
  return triggers;
};

export const compareTasks = (left, right) => {
  const status = (STATUS_SORT[left.status] ?? 9) - (STATUS_SORT[right.status] ?? 9);
  if (status) return status;
  const leftDue = left.dueAt ?? left.due ?? "9999-99-99";
  const rightDue = right.dueAt ?? right.due ?? "9999-99-99";
  if (leftDue !== rightDue) return leftDue.localeCompare(rightDue);
  const leftRank = left.priority?.rank ?? NONE_PRIORITY_RANK;
  const rightRank = right.priority?.rank ?? NONE_PRIORITY_RANK;
  if (leftRank !== rightRank) return rightRank - leftRank;
  const notes = left.noteTitle.localeCompare(right.noteTitle);
  if (notes) return notes;
  return left.lineNumber - right.lineNumber;
};

export const matchesView = (task, view, today) => {
  const open = task.status === "todo" || task.status === "in_progress";
  const dueCat = taskDueCategory(task, today);
  const weekEnd = addCalendarDays(today, 7);
  const date = task.due || task.scheduled;
  if (view === "today") return open && (dueCat === "overdue" || dueCat === "today" || task.scheduled === today);
  if (view === "overdue") return open && dueCat === "overdue";
  if (view === "week") return open && Boolean(date) && (dueCat === "overdue" || (date >= today && date < weekEnd));
  if (view === "inbox") return open && !task.due && !task.scheduled && !task.start;
  if (view === "open") return open;
  if (view === "recurring") return open && Boolean(task.recurrence);
  if (view === "done") return task.status === "done";
  if (view === "cancelled") return task.status === "cancelled";
  return true;
};

export const filterTasks = (tasks, query, today) => {
  const search = query.search?.trim().toLocaleLowerCase() ?? "";
  const onDate = isDateKey(query.onDate) ? query.onDate : null;
  return tasks.filter((task) => {
    if (!matchesView(task, query.view ?? "open", today)) return false;
    if (onDate && !taskOccursOn(task, onDate)) return false;
    if (query.priority && query.priority !== "all") {
      const name = task.priority?.name ?? "none";
      if (name !== query.priority) return false;
    }
    if (!search) return true;
    const haystack = `${task.description} ${task.noteTitle} ${task.heading} ${task.tags.join(" ")} ${task.recurrence ?? ""}`.toLocaleLowerCase();
    return haystack.includes(search);
  }).sort(compareTasks);
};

export const countTasksByDate = (tasks, query, today) => {
  const counts = new Map();
  for (const task of filterTasks(tasks, { ...query, onDate: null }, today)) {
    for (const key of taskDateKeys(task)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};

export const countTasksForView = (tasks, query, view, today) =>
  filterTasks(tasks, { ...query, view, search: "", priority: "all", onDate: null }, today).length;

export const groupTasks = (tasks, groupBy, today, text) => {
  if (!groupBy || groupBy === "none") return [{ key: "", label: "", tasks }];
  const buckets = new Map();
  for (const task of tasks) {
    let key = "";
    if (groupBy === "priority") key = task.priority?.name ?? "none";
    else if (groupBy === "note") key = task.noteTitle || language().untitled;
    else if (groupBy === "heading") key = task.heading || text.noHeading;
    else if (groupBy === "due") {
      const date = task.due || task.scheduled;
      if (!date) key = "none";
      else if (date < today && task.status !== "done" && task.status !== "cancelled") key = "overdue";
      else if (date === today) key = "today";
      else if (date < addCalendarDays(today, 7)) key = "week";
      else if (date > today) key = "later";
      else key = "none";
    }
    const bucket = buckets.get(key) ?? [];
    bucket.push(task);
    buckets.set(key, bucket);
  }
  const labelFor = (key) => {
    if (groupBy === "priority") return text.priorities[key] ?? key;
    if (groupBy === "due") return key === "none" ? text.none : text.groups[key] ?? text.views[key] ?? key;
    return key;
  };
  const order = groupBy === "priority"
    ? ["highest", "high", "medium", "none", "low", "lowest"]
    : groupBy === "due"
      ? ["overdue", "today", "week", "later", "none"]
      : [...buckets.keys()].sort((left, right) => left.localeCompare(right));
  const keys = [...new Set([...order, ...buckets.keys()])].filter((key) => buckets.has(key));
  return keys.map((key) => ({ key, label: labelFor(key), tasks: buckets.get(key) }));
};

const readPluginSettings = async (context) => {
  if (!context.settings?.get) return { ...DEFAULT_SETTINGS };
  const readBoolean = async (key, fallback) => {
    const value = await context.settings.get(key);
    return value === null || value === undefined ? fallback : value === true || value === "true";
  };
  return {
    globalFilter: String(await context.settings.get("global-filter") ?? "").trim(),
    setDoneDate: await readBoolean("set-done-date", true),
    setCancelledDate: await readBoolean("set-cancelled-date", true),
    setCreatedDate: await readBoolean("set-created-date", false),
    recurrenceInsert: (await context.settings.get("recurrence-insert")) === "after" ? "after" : "before",
    taskFormat: (await context.settings.get("task-format")) === "emoji" ? "emoji" : "dataview",
  };
};

export const createTaskController = (context) => {
  let refreshGeneration = 0;
  const controller = {
    index: new Map(),
    tasks: [],
    settings: { ...DEFAULT_SETTINGS },
    initialized: false,
    loading: false,
    error: null,
    render: null,
    listeners: new Set(),
    pendingMutations: new Map(),
    parseOptions() {
      return { globalFilter: controller.settings.globalFilter };
    },
    onChange(listener) {
      controller.listeners.add(listener);
      return () => controller.listeners.delete(listener);
    },
    publish() {
      controller.tasks = flattenTaskIndex(controller.index);
      controller.render?.();
      for (const listener of controller.listeners) listener(controller.tasks);
    },
    replaceNote(note) {
      if (controller.loading) {
        controller.pendingMutations.set(note.id, note);
        return;
      }
      if (!controller.initialized) return;
      replaceNoteInTaskIndex(controller.index, note, controller.parseOptions());
      controller.publish();
    },
    removeNote(noteId) {
      if (controller.loading) {
        controller.pendingMutations.set(noteId, null);
        return;
      }
      if (!controller.initialized) return;
      removeNoteFromTaskIndex(controller.index, noteId);
      controller.publish();
    },
    async refresh() {
      const generation = ++refreshGeneration;
      controller.pendingMutations.clear();
      controller.loading = true;
      controller.error = null;
      controller.render?.();
      try {
        if (context.settings?.get) controller.settings = await readPluginSettings(context);
        const tasks = await scanAllTasks(context, controller.parseOptions());
        if (generation !== refreshGeneration) return;
        const nextIndex = createTaskIndex(tasks);
        for (const [noteId, note] of controller.pendingMutations) {
          if (note) replaceNoteInTaskIndex(nextIndex, note, controller.parseOptions());
          else removeNoteFromTaskIndex(nextIndex, noteId);
        }
        controller.index = nextIndex;
        controller.tasks = flattenTaskIndex(nextIndex);
        controller.initialized = true;
      } catch (error) {
        if (generation !== refreshGeneration) return;
        controller.error = error;
      } finally {
        if (generation === refreshGeneration) {
          controller.loading = false;
          controller.render?.();
          for (const listener of controller.listeners) listener(controller.tasks);
        }
      }
    },
    dispose() {
      refreshGeneration += 1;
      controller.render = null;
      controller.listeners.clear();
      controller.pendingMutations.clear();
    },
  };
  return controller;
};

const applyMarkdownEdits = (markdown, edits) => {
  const ordered = [...edits].sort((left, right) => left.from - right.from || left.to - right.to);
  return ordered.reduceRight((value, edit) => `${value.slice(0, edit.from)}${edit.insert}${value.slice(edit.to)}`, markdown);
};

const applyTaskEdits = async (context, controller, scannedTask, buildEdits) => {
  const document = await context.editor.getDocument?.().catch(() => null);
  if (document?.noteId === scannedTask.noteId) {
    const liveNote = {
      id: document.noteId,
      title: scannedTask.noteTitle,
      revision: scannedTask.noteRevision,
      contentHash: scannedTask.noteContentHash,
      contentMarkdown: document.contentMarkdown,
    };
    const edits = buildEdits(liveNote);
    if (!edits.length) return;
    await context.editor.editMarkdown(edits);
    controller.replaceNote({ ...liveNote, contentMarkdown: applyMarkdownEdits(liveNote.contentMarkdown, edits) });
    return;
  }
  const note = await context.notes.get(scannedTask.noteId);
  const edits = buildEdits(note);
  if (!edits.length) return;
  const updated = await context.notes.editMarkdown(scannedTask.noteId, {
    expectedRevision: note.revision,
    expectedContentHash: note.contentHash,
    edits,
  });
  controller.replaceNote(updated);
};

const createOption = (value, label) => {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  return option;
};

const createFilter = (labelText, options) => {
  const label = document.createElement("label");
  label.className = "edgeever-tasks__filter";
  const text = document.createElement("span");
  text.textContent = labelText;
  const select = document.createElement("select");
  for (const [value, optionLabel] of options) select.append(createOption(value, optionLabel));
  label.append(text, select);
  return { label, select };
};

const snapshotTask = (task) => ({
  noteId: task.noteId,
  noteTitle: task.noteTitle,
  noteRevision: task.noteRevision,
  noteContentHash: task.noteContentHash,
  from: task.from,
  to: task.to,
  rawLine: task.rawLine,
  lineNumber: task.lineNumber,
});

const openEditPanel = (context, state) => context.ui.panels.open("edit-task", { state });

const weekdayLabels = (labels, weekStartsOn) => labels.slice(weekStartsOn).concat(labels.slice(0, weekStartsOn));

const createCalendar = (text, { weekStartsOn, locale, onSelect, onMonth }) => {
  const root = document.createElement("section");
  root.className = "edgeever-tasks__calendar";
  root.setAttribute("aria-label", text.calendar);
  const header = document.createElement("div");
  header.className = "edgeever-tasks__calendar-header";
  const prev = document.createElement("button");
  prev.type = "button";
  prev.className = "edgeever-tasks__calendar-nav";
  prev.setAttribute("aria-label", text.previousMonth);
  prev.textContent = "‹";
  const title = document.createElement("h3");
  title.className = "edgeever-tasks__calendar-title";
  const next = document.createElement("button");
  next.type = "button";
  next.className = "edgeever-tasks__calendar-nav";
  next.setAttribute("aria-label", text.nextMonth);
  next.textContent = "›";
  header.append(prev, title, next);
  const actions = document.createElement("div");
  actions.className = "edgeever-tasks__calendar-actions";
  const todayButton = document.createElement("button");
  todayButton.type = "button";
  todayButton.className = "edgeever-tasks-edit__chip";
  todayButton.textContent = text.dateShortcuts.today;
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "edgeever-tasks-edit__chip";
  clear.textContent = text.allDates;
  actions.append(todayButton, clear);
  const weekdays = document.createElement("div");
  weekdays.className = "edgeever-tasks__calendar-weekdays";
  weekdays.setAttribute("aria-hidden", "true");
  for (const label of weekdayLabels(text.weekdays, weekStartsOn)) {
    const cell = document.createElement("span");
    cell.className = "edgeever-tasks__calendar-weekday";
    cell.textContent = label;
    weekdays.append(cell);
  }
  const grid = document.createElement("div");
  grid.className = "edgeever-tasks__calendar-grid";
  grid.setAttribute("role", "grid");
  root.append(header, actions, weekdays, grid);
  let month = null;
  let today = null;
  prev.addEventListener("click", () => {
    const value = addCalendarMonths(month, -1);
    if (value) onMonth(value);
  });
  next.addEventListener("click", () => {
    const value = addCalendarMonths(month, 1);
    if (value) onMonth(value);
  });
  todayButton.addEventListener("click", () => onSelect(today));
  clear.addEventListener("click", () => onSelect(null));
  const update = (nextState) => {
    month = nextState.month;
    today = nextState.today;
    title.textContent = formatMonthTitle(month, locale);
    todayButton.classList.toggle("is-active", nextState.onDate === today);
    clear.classList.toggle("is-active", !nextState.onDate);
    grid.replaceChildren();
    for (const cell of monthGrid(month, { weekStartsOn })) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "edgeever-tasks__calendar-day";
      button.textContent = String(cell.day);
      button.dataset.date = cell.date;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", formatDisplayDate(cell.date, locale));
      if (!cell.inMonth) button.classList.add("is-outside");
      if (cell.date === today) {
        button.classList.add("is-today");
        button.setAttribute("aria-current", "date");
      }
      if (cell.date === nextState.onDate) {
        button.classList.add("is-selected");
        button.setAttribute("aria-pressed", "true");
      } else {
        button.setAttribute("aria-pressed", "false");
      }
      const count = nextState.counts.get(cell.date) ?? 0;
      if (count) {
        button.classList.add("has-tasks");
        button.title = `${formatDisplayDate(cell.date, locale)} · ${count}`;
      }
      button.addEventListener("click", () => {
        onSelect(cell.date === nextState.onDate ? null : cell.date);
      });
      grid.append(button);
    }
  };
  return { root, update };
};

const mountDashboard = (container, context, controller, mountContext) => {
  const text = language();
  const locale = interfaceLocale();
  const weekStartsOn = text === copy.zh || text === copy.ja ? 1 : 0;
  const hasShell = typeof mountContext?.shell?.set === "function";
  const state = { ...DEFAULT_DASHBOARD_STATE };
  let visibleMonth = null;
  const root = document.createElement("section");
  root.className = "edgeever-tasks";
  const list = document.createElement("div");
  list.className = "edgeever-tasks__list";
  let summary;
  let message;
  let empty;
  let emptyText;
  let emptyAction;
  let search;
  let priorityFilter;
  let groupFilter;
  let views;
  let viewButtons;
  let refresh;
  const calendar = createCalendar(text, {
    weekStartsOn,
    locale,
    onSelect(date) {
      state.onDate = date;
      if (date) visibleMonth = monthKeyFromDate(date);
      persistState();
      render();
    },
    onMonth(month) {
      visibleMonth = month;
      render();
    },
  });
  message = document.createElement("p");
  message.className = "edgeever-tasks__message";
  empty = document.createElement("div");
  empty.className = "edgeever-tasks__empty";
  empty.hidden = true;
  emptyText = document.createElement("p");
  emptyText.className = "edgeever-tasks__empty-text";
  emptyAction = document.createElement("button");
  emptyAction.type = "button";
  emptyAction.className = "edgeever-tasks__empty-action";
  emptyAction.textContent = text.showAllDates;
  emptyAction.addEventListener("click", () => {
    state.onDate = null;
    persistState();
    render();
  });
  empty.append(emptyText, emptyAction);
  const main = document.createElement("div");
  main.className = "edgeever-tasks__main";
  main.append(message, empty, list);
  const body = document.createElement("div");
  body.className = "edgeever-tasks__body";
  body.append(calendar.root, main);
  if (hasShell) {
    root.classList.add("edgeever-tasks--host-chrome");
    root.append(body);
  } else {
    const header = document.createElement("header");
    header.className = "edgeever-tasks__header";
    const headingBlock = document.createElement("div");
    const heading = document.createElement("h2");
    heading.textContent = text.panelTitle;
    summary = document.createElement("p");
    summary.className = "edgeever-tasks__summary";
    headingBlock.append(heading, summary);
    refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "edgeever-tasks__refresh";
    refresh.textContent = text.refresh;
    header.append(headingBlock, refresh);
    views = document.createElement("div");
    views.className = "edgeever-tasks__views";
    views.setAttribute("role", "tablist");
    viewButtons = new Map();
    for (const view of VIEWS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "edgeever-tasks__view";
      button.dataset.view = view;
      button.setAttribute("role", "tab");
      views.append(button);
      viewButtons.set(view, button);
    }
    const toolbar = document.createElement("div");
    toolbar.className = "edgeever-tasks__toolbar";
    search = document.createElement("input");
    search.type = "search";
    search.placeholder = text.search;
    search.setAttribute("aria-label", text.search);
    priorityFilter = createFilter(text.priority, [
      ["all", text.all],
      ...["highest", "high", "medium", "none", "low", "lowest"].map((name) => [name, text.priorities[name]]),
    ]);
    groupFilter = createFilter(text.groupBy, [
      ["due", text.groups.due],
      ["priority", text.groups.priority],
      ["note", text.groups.note],
      ["heading", text.groups.heading],
      ["none", text.groups.none],
    ]);
    groupFilter.select.value = state.groupBy;
    toolbar.append(search, priorityFilter.label, groupFilter.label);
    root.append(header, views, toolbar, body);
  }
  container.append(root);

  const persistState = () => {
    void context.storage?.set(DASHBOARD_STATE_KEY, {
      view: state.view,
      search: state.search,
      priority: state.priority,
      groupBy: state.groupBy,
      onDate: state.onDate,
    });
  };

  const toggleTask = async (task) => {
    try {
      await applyTaskEdits(context, controller, task, (note) => createTaskToggleEdits(note, task, {
        ...controller.settings,
        today: localDateKey(),
      }));
    } catch {
      context.ui.showNotice(text.toggleFailed);
      throw new Error("TASK_TOGGLE_FAILED");
    }
  };

  const bannerMessage = (visible) => {
    if (controller.loading) return text.loading;
    if (controller.error) return text.scanFailed;
    if (visible.length > DISPLAY_LIMIT) return text.truncated(DISPLAY_LIMIT, visible.length);
    return "";
  };

  const emptyMessage = (visible) => {
    if (controller.loading || controller.error || visible.length > 0) return "";
    return isDateKey(state.onDate) ? text.emptyOnDate : text.empty;
  };

  let notificationPermission = "unsupported";
  if (typeof context.ui?.notifications?.permission === "function") {
    void context.ui.notifications.permission().then((permission) => {
      notificationPermission = permission;
      render();
    }).catch(() => {});
  }

  const publishChrome = (visible, today) => {
    if (!hasShell) return;
    const headerActions = [];
    if (notificationPermission === "default" && typeof context.ui?.notifications?.requestPermission === "function") {
      headerActions.push({ id: "enable-notifications", label: text.notifications.enable });
    }
    headerActions.push({ id: "refresh", label: text.refresh });
    mountContext.shell.set({
      header: {
        title: text.panelTitle,
        description: visible.length > DISPLAY_LIMIT
          ? text.truncated(DISPLAY_LIMIT, visible.length)
          : text.summary(visible.length, controller.tasks.length),
        actions: headerActions,
      },
      toolbar: [
        {
          type: "tabs",
          key: "view",
          value: state.view,
          options: VIEWS.map((view) => ({
            value: view,
            label: `${text.views[view]} · ${countTasksForView(controller.tasks, state, view, today)}`,
          })),
        },
        { type: "search", key: "search", placeholder: text.search, value: state.search },
        {
          type: "select",
          key: "priority",
          label: text.priority,
          value: state.priority,
          options: [["all", text.all], ...["highest", "high", "medium", "none", "low", "lowest"].map((name) => [name, text.priorities[name]])].map(([value, label]) => ({ value, label })),
        },
        {
          type: "select",
          key: "groupBy",
          label: text.groupBy,
          value: state.groupBy,
          options: [
            ["due", text.groups.due],
            ["priority", text.groups.priority],
            ["note", text.groups.note],
            ["heading", text.groups.heading],
            ["none", text.groups.none],
          ].map(([value, label]) => ({ value, label })),
        },
      ],
      empty: null,
      onAction(id) {
        if (id === "refresh") void controller.refresh();
        if (id === "enable-notifications" && typeof context.ui?.notifications?.requestPermission === "function") {
          void context.ui.notifications.requestPermission().then((permission) => {
            notificationPermission = permission;
            render();
          }).catch(() => {});
        }
      },
      onChange(key, value) {
        if (key === "view" && VIEWS.includes(value)) {
          state.view = value;
          state.onDate = null;
        } else if (key === "search") state.search = value;
        else if (key === "priority") state.priority = value;
        else if (key === "groupBy") state.groupBy = value;
        else return;
        persistState();
        render();
      },
    });
  };

  const render = () => {
    const today = localDateKey();
    if (!hasShell) {
      state.search = search.value;
      state.priority = priorityFilter.select.value;
      state.groupBy = groupFilter.select.value;
    }
    if (!visibleMonth) visibleMonth = monthKeyFromDate(state.onDate ?? today);
    const visible = filterTasks(controller.tasks, state, today);
    calendar.update({
      month: visibleMonth,
      onDate: state.onDate,
      today,
      counts: countTasksByDate(controller.tasks, state, today),
    });
    const banner = bannerMessage(visible);
    const emptyCopy = emptyMessage(visible);
    message.textContent = banner;
    message.hidden = !banner;
    emptyText.textContent = emptyCopy;
    empty.hidden = !emptyCopy;
    emptyAction.hidden = !emptyCopy || !isDateKey(state.onDate);
    main.classList.toggle("is-empty", Boolean(emptyCopy));
    list.hidden = visible.length === 0;
    if (!hasShell) {
      summary.textContent = text.summary(visible.length, controller.tasks.length);
      for (const [view, button] of viewButtons) {
        const count = countTasksForView(controller.tasks, state, view, today);
        button.textContent = `${text.views[view]} · ${count}`;
        button.setAttribute("aria-selected", String(view === state.view));
        button.classList.toggle("is-active", view === state.view);
      }
    }
    publishChrome(visible, today);
    const shown = visible.slice(0, DISPLAY_LIMIT);
    list.replaceChildren();
    const groups = groupTasks(shown, state.groupBy, today, text);
    for (const group of groups) {
      const section = document.createElement("section");
      section.className = "edgeever-tasks__group";
      if (group.label) {
        const title = document.createElement("h3");
        title.className = "edgeever-tasks__group-title";
        title.textContent = `${group.label} · ${group.tasks.length}`;
        section.append(title);
      }
      for (const task of group.tasks) {
        const row = document.createElement("article");
        row.className = `edgeever-tasks__row is-${task.status}`;
        row.tabIndex = 0;
        const checkbox = document.createElement("button");
        checkbox.type = "button";
        checkbox.className = "edgeever-tasks__checkbox";
        checkbox.setAttribute("role", "checkbox");
        checkbox.setAttribute("aria-checked", task.status === "done" ? "true" : task.status === "in_progress" ? "mixed" : "false");
        checkbox.setAttribute("aria-label", task.status === "done" || task.status === "cancelled" ? text.statuses.todo : text.statuses.done);
        checkbox.textContent = task.status === "done" ? "✓" : task.status === "cancelled" ? "–" : task.status === "in_progress" ? "▶" : "";
        checkbox.addEventListener("click", async (event) => {
          event.stopPropagation();
          checkbox.disabled = true;
          try {
            await toggleTask(task);
          } catch {
            checkbox.disabled = false;
          }
        });
        const content = document.createElement("button");
        content.type = "button";
        content.className = "edgeever-tasks__content";
        const description = document.createElement("span");
        description.className = "edgeever-tasks__description";
        description.textContent = task.description;
        const metadata = document.createElement("span");
        metadata.className = "edgeever-tasks__metadata";
        const source = document.createElement("span");
        source.textContent = `${text.source}: ${task.noteTitle}`;
        metadata.append(source);
        if (task.heading) {
          const headingMeta = document.createElement("span");
          headingMeta.textContent = `${text.heading}: ${task.heading}`;
          metadata.append(headingMeta);
        }
        if (task.status === "in_progress" || task.status === "cancelled") {
          const statusMeta = document.createElement("span");
          statusMeta.textContent = text.statuses[task.status];
          metadata.append(statusMeta);
        }
        if (task.due) {
          const due = document.createElement("span");
          due.className = taskDueCategory(task, today) === "overdue" ? "is-overdue" : "";
          due.textContent = `${text.fields.due} ${task.dueAt ?? task.due}`;
          metadata.append(due);
        }
        if (task.remind) {
          const remind = document.createElement("span");
          remind.textContent = `${text.fields.remind} ${task.remind}`;
          metadata.append(remind);
        }
        if (task.scheduled) {
          const scheduled = document.createElement("span");
          scheduled.textContent = `${text.fields.scheduled} ${task.scheduled}`;
          metadata.append(scheduled);
        }
        if (task.start) {
          const start = document.createElement("span");
          start.textContent = `${text.fields.start} ${task.start}`;
          metadata.append(start);
        }
        if (task.priority) {
          const priority = document.createElement("span");
          priority.textContent = `${text.priority} ${text.priorities[task.priority.name]}`;
          metadata.append(priority);
        }
        if (task.recurrence) {
          const recurrence = document.createElement("span");
          recurrence.textContent = `${text.fields.recurrence} ${task.recurrence}`;
          metadata.append(recurrence);
        }
        if (task.completedDate) {
          const done = document.createElement("span");
          done.textContent = `${text.statuses.done} ${task.completedDate}`;
          metadata.append(done);
        }
        if (task.cancelledDate) {
          const cancelled = document.createElement("span");
          cancelled.textContent = `${text.statuses.cancelled} ${task.cancelledDate}`;
          metadata.append(cancelled);
        }
        content.append(description, metadata);
        content.addEventListener("click", () => {
          void openTaskNote(context, task)
            .catch(() => context.ui.showNotice(text.toggleFailed));
        });
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "edgeever-tasks__edit";
        edit.textContent = text.edit;
        edit.addEventListener("click", (event) => {
          event.stopPropagation();
          void openEditPanel(context, { mode: "edit", task: snapshotTask(task) });
        });
        row.append(checkbox, content, edit);
        row.addEventListener("keydown", (event) => {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            if (event.key === " ") void toggleTask(task).catch(() => {});
            else void openTaskNote(context, task).catch(() => context.ui.showNotice(text.toggleFailed));
          } else if (event.key === "e") {
            event.preventDefault();
            void openEditPanel(context, { mode: "edit", task: snapshotTask(task) });
          }
        });
        section.append(row);
      }
      list.append(section);
    }
  };

  controller.render = render;
  if (!hasShell) {
    search.addEventListener("input", () => {
      persistState();
      render();
    });
    priorityFilter.select.addEventListener("change", () => {
      persistState();
      render();
    });
    groupFilter.select.addEventListener("change", () => {
      persistState();
      render();
    });
    views.addEventListener("click", (event) => {
      const button = event.target.closest("[data-view]");
      if (!button) return;
      state.view = button.dataset.view;
      state.onDate = null;
      persistState();
      render();
    });
    refresh.addEventListener("click", () => void controller.refresh());
  }
  void context.storage?.get(DASHBOARD_STATE_KEY).then((stored) => {
    if (!stored || typeof stored !== "object") return;
    if (VIEWS.includes(stored.view)) state.view = stored.view;
    if (typeof stored.search === "string") {
      state.search = stored.search;
      if (search) search.value = stored.search;
    }
    if (typeof stored.priority === "string") {
      state.priority = stored.priority;
      if (priorityFilter) priorityFilter.select.value = stored.priority;
    }
    if (typeof stored.groupBy === "string") {
      state.groupBy = stored.groupBy;
      if (groupFilter) groupFilter.select.value = stored.groupBy;
    }
    if (typeof stored.onDate === "string" && isDateKey(stored.onDate)) {
      state.onDate = stored.onDate;
      visibleMonth = monthKeyFromDate(stored.onDate);
    }
    render();
  });
  render();
  if (!controller.initialized) void controller.refresh();
  return () => {
    if (controller.render === render) controller.render = null;
    root.remove();
  };
};

const fieldBlock = (labelText, control) => {
  const label = document.createElement("label");
  label.className = "edgeever-tasks-edit__field";
  const caption = document.createElement("span");
  caption.textContent = labelText;
  label.append(caption, control);
  return label;
};

const REMIND_PRESET_OFFSETS = {
  "at-due": 0,
  "15m": 15 * 60 * 1000,
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
};

const detectRemindPreset = (task) => {
  if (!task?.remindDate) return "none";
  if (task.due) {
    const dueMs = parseDateTimeMs(task.due, task.dueTime, "09:00");
    const remindMs = parseDateTimeMs(task.remindDate, task.remindTime, "09:00");
    if (dueMs !== null && remindMs !== null) {
      const diff = dueMs - remindMs;
      for (const [preset, offsetMs] of Object.entries(REMIND_PRESET_OFFSETS)) {
        if (diff === offsetMs) return preset;
      }
    }
  }
  return "custom";
};

const resolveRemindFromForm = (form) => {
  const preset = form.remindPreset.value;
  if (preset === "none") return { remind: null, remindDate: null, remindTime: null };
  if (preset === "custom") {
    const remindDate = form.remindDate.value || null;
    if (!remindDate) return { remind: null, remindDate: null, remindTime: null };
    const remindTime = form.remindTime.value || "09:00";
    return {
      remindDate,
      remindTime,
      remind: formatDateTimeValue(remindDate, remindTime),
    };
  }
  const offsetMs = REMIND_PRESET_OFFSETS[preset];
  const dueDate = form.due.value || null;
  if (!dueDate || offsetMs === undefined) return { remind: null, remindDate: null, remindTime: null };
  const dueMs = parseDateTimeMs(dueDate, form.dueTime.value || null, "09:00");
  if (dueMs === null) return { remind: null, remindDate: null, remindTime: null };
  const raw = formatLocalDateTimeFromMs(dueMs - offsetMs);
  const parsed = splitDateTime(raw);
  return {
    remind: parsed?.raw ?? null,
    remindDate: parsed?.date ?? null,
    remindTime: parsed?.time ?? null,
  };
};

const fillTaskForm = (form, task) => {
  form.description.value = task?.description ?? "";
  form.status.value = task?.status ?? "todo";
  form.priority.value = task?.priority?.name ?? "none";
  form.due.value = task?.due ?? "";
  form.dueTime.value = task?.dueTime ?? "";
  form.remindPreset.value = detectRemindPreset(task);
  form.remindDate.value = task?.remindDate ?? task?.due ?? "";
  form.remindTime.value = task?.remindTime ?? task?.dueTime ?? "09:00";
  form.scheduled.value = task?.scheduled ?? "";
  form.start.value = task?.start ?? "";
  form.recurrence.value = task?.recurrence ?? "";
};

const readTaskForm = (form, base = {}) => {
  const priorityName = form.priority.value;
  const priority = PRIORITIES.find(([, , name]) => name === priorityName);
  const due = form.due.value || null;
  const dueTime = due && form.dueTime.value ? form.dueTime.value : null;
  const remind = resolveRemindFromForm(form);
  return {
    ...base,
    description: form.description.value.trim(),
    status: form.status.value,
    priority: priority ? { rank: priority[1], name: priority[2], marker: priority[0] } : null,
    due,
    dueTime,
    dueAt: due ? formatDateTimeValue(due, dueTime) : null,
    ...remind,
    scheduled: form.scheduled.value || null,
    start: form.start.value || null,
    recurrence: form.recurrence.value.trim() || null,
  };
};

const mountEditor = (container, context, controller, mountContext) => {
  const text = language();
  const state = mountContext.state && typeof mountContext.state === "object" ? mountContext.state : { mode: "create" };
  const scanned = state.task ?? null;
  const parsed = scanned?.rawLine ? parseTaskLine(scanned.rawLine, scanned, controller.parseOptions()) : null;
  const root = document.createElement("form");
  root.className = "edgeever-tasks-edit";
  root.noValidate = true;
  const error = document.createElement("p");
  error.className = "edgeever-tasks-edit__error";
  error.hidden = true;
  const description = document.createElement("textarea");
  description.rows = 3;
  description.required = true;
  const status = document.createElement("select");
  for (const value of ["todo", "in_progress", "done", "cancelled"]) status.append(createOption(value, text.statuses[value]));
  const priority = document.createElement("select");
  priority.append(createOption("none", text.priorities.none));
  for (const [, , name] of PRIORITIES) priority.append(createOption(name, text.priorities[name]));
  const due = document.createElement("input");
  due.type = "date";
  const dueTime = document.createElement("input");
  dueTime.type = "time";
  dueTime.setAttribute("aria-label", text.fields.dueTime);
  const remindPreset = document.createElement("select");
  for (const [value, label] of [
    ["none", text.fields.remindPresets.none],
    ["at-due", text.fields.remindPresets.atDue],
    ["15m", text.fields.remindPresets.m15],
    ["1h", text.fields.remindPresets.h1],
    ["1d", text.fields.remindPresets.d1],
    ["custom", text.fields.remindPresets.custom],
  ]) remindPreset.append(createOption(value, label));
  const remindDate = document.createElement("input");
  remindDate.type = "date";
  const remindTime = document.createElement("input");
  remindTime.type = "time";
  const scheduled = document.createElement("input");
  scheduled.type = "date";
  const start = document.createElement("input");
  start.type = "date";
  const recurrence = document.createElement("input");
  recurrence.type = "text";
  recurrence.placeholder = "every week";
  const form = { description, status, priority, due, dueTime, remindPreset, remindDate, remindTime, scheduled, start, recurrence };
  fillTaskForm(form, parsed);

  const dateRow = (input, extraControls = [], onClearExtra = null) => {
    const wrap = document.createElement("div");
    wrap.className = "edgeever-tasks-edit__date";
    wrap.append(input, ...extraControls);
    const shortcuts = [
      ["today", 0],
      ["tomorrow", 1],
      ["nextWeek", 7],
    ];
    for (const [key, days] of shortcuts) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "edgeever-tasks-edit__chip";
      button.textContent = text.dateShortcuts[key];
      button.addEventListener("click", () => {
        input.value = addCalendarDays(localDateKey(), days);
      });
      wrap.append(button);
    }
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "edgeever-tasks-edit__chip";
    clear.textContent = text.dateShortcuts.clear;
    clear.addEventListener("click", () => {
      input.value = "";
      onClearExtra?.();
    });
    wrap.append(clear);
    return wrap;
  };

  const remindCustomRow = document.createElement("div");
  remindCustomRow.className = "edgeever-tasks-edit__date";
  remindCustomRow.append(remindDate, remindTime);
  const syncRemindVisibility = () => {
    remindCustomRow.hidden = remindPreset.value !== "custom";
  };
  remindPreset.addEventListener("change", () => {
    if (remindPreset.value === "custom" && !remindDate.value) {
      remindDate.value = due.value || localDateKey();
      if (!remindTime.value) remindTime.value = dueTime.value || "09:00";
    }
    syncRemindVisibility();
  });
  syncRemindVisibility();
  const remindWrap = document.createElement("div");
  remindWrap.className = "edgeever-tasks-edit__remind";
  remindWrap.append(remindPreset, remindCustomRow);

  const hints = document.createElement("div");
  hints.className = "edgeever-tasks-edit__hints";
  for (const hint of text.recurrenceHints) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "edgeever-tasks-edit__chip";
    chip.textContent = hint;
    chip.addEventListener("click", () => {
      recurrence.value = hint;
    });
    hints.append(chip);
  }

  const hasShell = typeof mountContext?.shell?.set === "function";
  let save;
  if (!hasShell) {
    const actions = document.createElement("div");
    actions.className = "edgeever-tasks-edit__actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = text.cancel;
    save = document.createElement("button");
    save.type = "submit";
    save.className = "edgeever-tasks-edit__save";
    save.textContent = text.save;
    actions.append(cancel, save);
    cancel.addEventListener("click", () => void mountContext.requestClose());
    root.append(
      fieldBlock(text.fields.description, description),
      fieldBlock(text.fields.status, status),
      fieldBlock(text.fields.priority, priority),
      fieldBlock(text.fields.due, dateRow(due, [dueTime], () => { dueTime.value = ""; })),
      fieldBlock(text.fields.remind, remindWrap),
      fieldBlock(text.fields.scheduled, dateRow(scheduled)),
      fieldBlock(text.fields.start, dateRow(start)),
      fieldBlock(text.fields.recurrence, recurrence),
      hints,
      error,
      actions,
    );
  } else {
    root.append(
      fieldBlock(text.fields.description, description),
      fieldBlock(text.fields.status, status),
      fieldBlock(text.fields.priority, priority),
      fieldBlock(text.fields.due, dateRow(due, [dueTime], () => { dueTime.value = ""; })),
      fieldBlock(text.fields.remind, remindWrap),
      fieldBlock(text.fields.scheduled, dateRow(scheduled)),
      fieldBlock(text.fields.start, dateRow(start)),
      fieldBlock(text.fields.recurrence, recurrence),
      hints,
      error,
    );
  }
  container.append(root);
  description.focus();

  const showError = (message) => {
    error.hidden = !message;
    error.textContent = message ?? "";
  };

  const submit = async () => {
    const fields = readTaskForm(form, parsed ?? {});
    if (!fields.description) {
      showError(text.descriptionRequired);
      return;
    }
    if (fields.recurrence && !fields.due && !fields.scheduled && !fields.start) {
      showError(text.recurrenceNeedsDate);
      return;
    }
    if (controller.settings.setCreatedDate && state.mode === "create") fields.created = localDateKey();
    if (save) save.disabled = true;
    mountContext.shell?.set?.({
      header: {
        title: text.editTitle,
        description: null,
        actions: [
          { id: "cancel", label: text.cancel, variant: "ghost" },
          { id: "save", label: text.save, variant: "primary", disabled: true },
        ],
      },
      onAction,
    });
    try {
      if (scanned) {
        await applyTaskEdits(context, controller, scanned, (note) => createTaskSaveEdits(note, scanned, fields, {
          ...controller.settings,
          today: localDateKey(),
        }));
      } else {
        const line = formatTaskLine({ ...fields, linePrefix: "- [", afterCheckbox: "] " }, controller.settings);
        await context.editor.insertAtCursor(line);
      }
      context.ui.showNotice(text.saved);
      await mountContext.requestClose();
    } catch (cause) {
      if (save) save.disabled = false;
      showError(cause?.message === "TASK_RECURRENCE_NEEDS_DATE" ? text.recurrenceNeedsDate : text.saveFailed);
      publishEditorChrome();
    }
  };

  const onAction = (id) => {
    if (id === "cancel") void mountContext.requestClose();
    if (id === "save") void submit();
  };

  const publishEditorChrome = () => {
    if (!hasShell) return;
    mountContext.shell.set({
      header: {
        title: text.editTitle,
        description: null,
        actions: [
          { id: "cancel", label: text.cancel, variant: "ghost" },
          { id: "save", label: text.save, variant: "primary" },
        ],
      },
      onAction,
    });
  };

  publishEditorChrome();
  root.addEventListener("submit", async (event) => {
    event.preventDefault();
    await submit();
  });

  return () => root.remove();
};

const findTaskAtCursor = async (context, options) => {
  const document = await context.editor.getDocument();
  if (!document) return null;
  const selection = await context.editor.getSelection();
  const pos = selection?.from ?? 0;
  const bounds = lineBoundsAt(document.contentMarkdown, pos);
  const task = parseTaskLine(bounds.line, {
    noteId: document.noteId,
    from: bounds.from,
    noteRevision: 0,
    noteContentHash: "",
  }, options);
  return task ? { ...task, noteId: document.noteId } : { mode: "create", noteId: document.noteId };
};

const sanitizeTimestampMap = (value) => {
  if (!value || typeof value !== "object") return {};
  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "number" && Number.isFinite(entry)) clean[key] = entry;
  }
  return clean;
};

const startReminderMonitor = (context, controller, text) => {
  if (typeof context.ui?.notifications?.send !== "function") return () => {};
  let disposed = false;
  let fired = {};
  let snoozed = {};
  let stateReady = false;

  const persistFired = () => {
    const entries = Object.entries(fired);
    if (entries.length > REMINDER_MAX_FIRED) {
      entries.sort((left, right) => left[1] - right[1]);
      fired = Object.fromEntries(entries.slice(entries.length - REMINDER_MAX_FIRED));
    }
    void context.storage?.set(REMINDER_FIRED_KEY, fired).catch(() => {});
  };

  const persistSnoozed = () => {
    void context.storage?.set(REMINDER_SNOOZED_KEY, snoozed).catch(() => {});
  };

  const checkReminders = () => {
    if (disposed || !stateReady) return;
    const nowMs = Date.now();
    const triggers = collectDueReminders(controller.tasks, { nowMs, fired, snoozed });
    if (triggers.length === 0) return;

    let snoozedChanged = false;
    for (const trigger of triggers) {
      fired[trigger.triggerKey] = nowMs;
      if (trigger.isSnoozed && trigger.reminderKey in snoozed) {
        delete snoozed[trigger.reminderKey];
        snoozedChanged = true;
      }
      const dueLabel = trigger.task.dueAt ?? trigger.task.due;
      const body = `${trigger.task.description || text.untitled}${dueLabel ? text.notifications.dueSuffix(dueLabel) : ""}`;
      void context.ui.notifications.send({
        title: text.notifications.title,
        body,
        subtitle: dueLabel ? `${text.fields.due} ${dueLabel}` : undefined,
        noteId: trigger.task.noteId,
        actions: [
          { id: "open", label: text.notifications.openNote, variant: "primary" },
          { id: "snooze", label: text.notifications.snooze15m },
        ],
        onClick: () => openTaskNote(context, trigger.task),
        onAction: (actionId) => {
          if (actionId === "open") return openTaskNote(context, trigger.task);
          if (actionId === "snooze") {
            snoozed[trigger.reminderKey] = Date.now() + REMINDER_SNOOZE_MS;
            persistSnoozed();
          }
        },
      }).catch(() => {});
    }
    persistFired();
    if (snoozedChanged) persistSnoozed();
  };

  void Promise.all([
    context.storage?.get(REMINDER_FIRED_KEY).catch(() => null),
    context.storage?.get(REMINDER_SNOOZED_KEY).catch(() => null),
  ]).then(([storedFired, storedSnoozed]) => {
    if (disposed) return;
    fired = sanitizeTimestampMap(storedFired);
    snoozed = sanitizeTimestampMap(storedSnoozed);
    stateReady = true;
    checkReminders();
  });

  const unsubController = controller.onChange(() => checkReminders());
  const intervalId = typeof globalThis.setInterval === "function"
    ? globalThis.setInterval(checkReminders, 30_000)
    : null;
  const onFocus = () => checkReminders();
  const onVisibilityChange = () => {
    if (globalThis.document?.visibilityState === "visible") checkReminders();
  };
  globalThis.window?.addEventListener?.("focus", onFocus);
  globalThis.document?.addEventListener?.("visibilitychange", onVisibilityChange);

  return () => {
    disposed = true;
    unsubController();
    if (intervalId !== null && typeof globalThis.clearInterval === "function") {
      globalThis.clearInterval(intervalId);
    }
    globalThis.window?.removeEventListener?.("focus", onFocus);
    globalThis.document?.removeEventListener?.("visibilitychange", onVisibilityChange);
  };
};

export default {
  activate(context) {
    const text = language();
    const controller = createTaskController(context);
    const openCurrentTaskEditor = async () => {
      try {
        const found = await findTaskAtCursor(context, controller.parseOptions());
        if (!found) {
          context.ui.showNotice(text.editFailed);
          return;
        }
        if (found.rawLine) await openEditPanel(context, { mode: "edit", task: snapshotTask(found) });
        else await openEditPanel(context, { mode: "create" });
      } catch {
        context.ui.showNotice(text.editFailed);
      }
    };
    const disposeDashboard = context.ui.panels.register({
      id: "tasks",
      title: text.panelTitle,
      purpose: "dashboard",
      presentation: "fullscreen",
      mount(container, mountContext) { return mountDashboard(container, context, controller, mountContext); },
    });
    const disposeEditor = context.ui.panels.register({
      id: "edit-task",
      title: text.editTitle,
      purpose: "workflow",
      presentation: "dialog",
      mount(container, mountContext) { return mountEditor(container, context, controller, mountContext); },
    });
    const disposeOpen = context.commands.register({
      id: "open-dashboard",
      title: text.openDashboard,
      menu: false,
      run: () => context.ui.panels.open("tasks"),
    });
    const disposeInsert = context.commands.register({
      id: "insert-task",
      title: text.insertTask,
      listed: false,
      async run() {
        try {
          await context.editor.insertAtCursor("- [ ] ");
          context.ui.showNotice(text.inserted);
        } catch {
          context.ui.showNotice(text.insertFailed);
        }
      },
    });
    const disposeCreateOrEdit = context.commands.register({
      id: "create-or-edit",
      title: text.createOrEdit,
      listed: false,
      run: openCurrentTaskEditor,
    });
    const disposers = [
      disposeDashboard,
      disposeEditor,
      disposeOpen,
      disposeInsert,
      disposeCreateOrEdit,
    ];
    if (typeof context.ui?.sidebar?.registerItem === "function") {
      const sidebarHandle = context.ui.sidebar.registerItem({
        id: "tasks",
        label: text.panelTitle,
        icon: "list-todo",
        badge: null,
        badgeTone: "default",
        onClick: () => context.ui.panels.open("tasks"),
      });
      const updateSidebarBadge = (tasks) => {
        const today = localDateKey();
        const nowMs = Date.now();
        let openCount = 0;
        let overdueCount = 0;
        for (const task of tasks) {
          if (task.status !== "todo" && task.status !== "in_progress") continue;
          openCount += 1;
          if (taskDueCategory(task, today, nowMs) === "overdue") overdueCount += 1;
        }
        sidebarHandle.update({
          badge: overdueCount > 0 ? overdueCount : openCount > 0 ? openCount : null,
          badgeTone: overdueCount > 0 ? "danger" : "default",
        });
      };
      disposers.push(
        controller.onChange(updateSidebarBadge),
        () => sidebarHandle.dispose(),
      );
    }
    if (typeof context.editor?.registerAction === "function") {
      disposers.push(
        context.editor.registerAction({
          id: "edit-task",
          title: text.createOrEdit,
          icon: "calendar-clock",
          scope: "task-item",
          run: openCurrentTaskEditor,
        }),
      );
    }
    if (typeof context.editor?.registerInlineFieldAction === "function") {
      disposers.push(
        context.editor.registerInlineFieldAction({
          id: "task-fields",
          keys: ["due", "remind", "scheduled", "start", "priority", "repeat"],
          onClick: openCurrentTaskEditor,
        }),
      );
    }
    const supportsBackgroundHostApis = typeof context.ui?.sidebar?.registerItem === "function"
      || typeof context.ui?.notifications?.send === "function";
    disposers.push(
      startReminderMonitor(context, controller, text),
      context.events.on("note.created", ({ note }) => controller.replaceNote(note)),
      context.events.on("note.updated", ({ note }) => controller.replaceNote(note)),
      context.events.on("note.deleted", ({ noteId }) => controller.removeNote(noteId)),
      context.events.on("workspace.synced", () => {
        if (controller.initialized && typeof context.notes?.queryContent === "function") void controller.refresh();
      }),
      context.events.on("settings.changed", () => {
        const previous = controller.settings.globalFilter;
        void readPluginSettings(context).then((settings) => {
          controller.settings = settings;
          if (controller.initialized && settings.globalFilter !== previous) void controller.refresh();
        });
      }),
    );
    if (supportsBackgroundHostApis && typeof context.notes?.queryContent === "function") {
      void controller.refresh();
    }
    return () => {
      controller.dispose();
      for (const dispose of disposers.reverse()) dispose();
    };
  },
};
