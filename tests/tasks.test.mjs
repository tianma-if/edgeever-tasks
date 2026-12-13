import { describe, expect, test } from "bun:test";
import {
  addCalendarDays,
  addCalendarMonths,
  collectDueReminders,
  compareTasks,
  countTasksByDate,
  countTasksForView,
  createTaskController,
  createTaskIndex,
  createTaskSaveEdits,
  createTaskStatusEdit,
  createTaskToggleEdits,
  filterTasks,
  flattenTaskIndex,
  formatTaskLine,
  groupTasks,
  lineBoundsAt,
  localDateKey,
  matchesView,
  monthGrid,
  monthKeyFromDate,
  nextRecurrenceDate,
  openTaskNote,
  parseRecurrenceRule,
  parseTaskLine,
  parseTasksFromNote,
  removeNoteFromTaskIndex,
  replaceNoteInTaskIndex,
  scanAllTasks,
  shiftTaskDates,
  taskDueCategory,
  taskOccursOn,
} from "../main.js";
import taskPlugin from "../main.js";

const applyEdits = (markdown, edits) => {
  const ordered = [...edits].sort((left, right) => left.from - right.from || left.to - right.to);
  return ordered.reduceRight((value, edit) => `${value.slice(0, edit.from)}${edit.insert}${value.slice(edit.to)}`, markdown);
};

const note = (overrides = {}) => ({
  id: "note-1",
  title: "Release plan",
  excerpt: "",
  revision: 3,
  contentHash: "hash-3",
  contentMarkdown: "Intro\n- [ ] Ship release 🔺 📅 2026-09-10\n  * [x] Tell users ✅ 2026-09-11\nNot a task",
  ...overrides,
});

const copy = {
  priorities: { highest: "Highest", high: "High", medium: "Medium", low: "Low", lowest: "Lowest", none: "None" },
  groups: { none: "No grouping", overdue: "Overdue", today: "Today", week: "This week", later: "Later" },
  views: { overdue: "Overdue", today: "Today" },
  none: "None",
};

describe("EdgeEver Tasks", () => {
  test("opens the screenshot task using body text without checkbox syntax", async () => {
    const calls = [];
    const context = { ui: { openNote: async (...args) => { calls.push(args); } } };
    const body = "体验 EdgeEver 双视图与大纲导航 [completion:: 2026-10-09]";
    for (const prefix of ["- [x] ", "  * [ ] ", "> 1. [X] ", "+ [/] ", "2) [-] "]) {
      await openTaskNote(context, parseTaskLine(`${prefix}${body}`, { noteId: "demo" }));
    }
    expect(calls).toEqual(Array(5).fill(["demo", { search: body }]));
  });

  test("preserves body spacing and limits navigation searches to the host API bound", async () => {
    const calls = [];
    const context = { ui: { openNote: async (...args) => { calls.push(args); } } };
    await openTaskNote(context, parseTaskLine("- [ ] Ship  release 📅 2026-10-10", { noteId: "demo" }));
    await openTaskNote(context, parseTaskLine(`- [ ] ${"a".repeat(600)}`, { noteId: "long" }));
    await openTaskNote(context, parseTaskLine("- [ ] ", { noteId: "empty" }));
    expect(calls).toEqual([
      ["demo", { search: "Ship  release 📅 2026-10-10" }],
      ["long", { search: "a".repeat(500) }],
      ["empty", undefined],
    ]);
  });

  test("registers dashboard and edit panels", () => {
    const panels = [];
    const commands = [];
    const dispose = () => {};
    const context = {
      ui: {
        panels: {
          register: (value) => { panels.push(value); return dispose; },
          open: async () => {},
        },
        showNotice: () => {},
      },
      commands: { register: (value) => { commands.push(value); return dispose; } },
      events: { on: () => dispose },
      editor: { insertAtCursor: async () => {}, getDocument: async () => null, getSelection: async () => null },
    };

    const deactivate = taskPlugin.activate(context);
    expect(panels).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "tasks", purpose: "dashboard", presentation: "fullscreen" }),
      expect.objectContaining({ id: "edit-task", purpose: "workflow", presentation: "dialog" }),
    ]));
    expect(commands).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "open-dashboard", menu: false }),
      expect.objectContaining({ id: "insert-task", listed: false }),
      expect.objectContaining({ id: "create-or-edit", listed: false }),
    ]));
    deactivate();
  });

  test("uses the EdgeEver interface language for command and panel titles", () => {
    const originalDocument = globalThis.document;
    globalThis.document = { documentElement: { lang: "ja" } };
    const panels = [];
    const commands = [];
    try {
      const deactivate = taskPlugin.activate({
        ui: { panels: { register: (panel) => { panels.push(panel); return () => {}; } }, showNotice: () => {} },
        commands: { register: (command) => { commands.push(command); return () => {}; } },
        events: { on: () => () => {} },
        editor: { insertAtCursor: async () => {}, getDocument: async () => null, getSelection: async () => null },
      });
      expect(panels[0].title).toBe("タスク");
      expect(commands[0].title).toBe("タスク一覧を開く");
      deactivate();
    } finally {
      if (originalDocument === undefined) delete globalThis.document;
      else globalThis.document = originalDocument;
    }
  });

  test("parses standard Markdown tasks with source offsets and metadata", () => {
    const tasks = parseTasksFromNote(note());
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({
      noteId: "note-1",
      noteTitle: "Release plan",
      from: 6,
      checkboxOffset: 9,
      lineNumber: 2,
      completed: false,
      status: "todo",
      description: "Ship release",
      due: "2026-09-10",
      priority: { rank: 5, name: "highest", marker: "🔺" },
    });
    expect(tasks[1]).toMatchObject({ completed: true, status: "done", description: "Tell users", completedDate: "2026-09-11" });
  });

  test("supports bullets and numbered list markers but ignores arbitrary checkboxes", () => {
    expect(parseTaskLine("+ [ ] plus")).not.toBeNull();
    expect(parseTaskLine("10. [x] numbered")).not.toBeNull();
    expect(parseTaskLine("> - [ ] quoted")).not.toBeNull();
    expect(parseTaskLine("[ ] missing list marker")).toBeNull();
  });

  test("parses in-progress and cancelled statuses", () => {
    expect(parseTaskLine("- [/] Writing")).toMatchObject({ status: "in_progress", completed: false, description: "Writing" });
    expect(parseTaskLine("- [-] Dropped ❌ 2026-09-01")).toMatchObject({
      status: "cancelled",
      cancelledDate: "2026-09-01",
      description: "Dropped",
    });
  });

  test("uses Obsidian cancelled, id, and depends-on markers", () => {
    const task = parseTaskLine("- [ ] Review 🆔 design ⛔ draft");
    expect(task).toMatchObject({ id: "design", dependsOn: "draft", description: "Review" });
    expect(parseTaskLine("- [-] Old style ⛔ 2026-01-02")).toMatchObject({
      cancelledDate: "2026-01-02",
      dependsOn: null,
    });
  });

  test("parses Dataview text fields and still reads emoji lines", () => {
    expect(parseTaskLine("- [ ] Ship [priority:: high] [due:: 2026-09-12] [id:: design]")).toMatchObject({
      description: "Ship",
      due: "2026-09-12",
      id: "design",
      priority: { name: "high" },
    });
    expect(parseTaskLine("- [x] Done (completion:: 2026-09-09) (due:: 2026-09-10)")).toMatchObject({
      due: "2026-09-10",
      completedDate: "2026-09-09",
      description: "Done",
    });
    expect(parseTaskLine("- [ ] Mix [due:: 2026-09-12] ⏳ 2026-09-11")).toMatchObject({
      due: "2026-09-12",
      scheduled: "2026-09-11",
      description: "Mix",
    });
  });

  test("parses recurrence, tags, headings, and block links", () => {
    const tasks = parseTasksFromNote(note({
      contentMarkdown: "# Launch\n- [ ] Ship #work 🔁 every Sunday 📅 2026-09-13 ^abc",
    }));
    expect(tasks[0]).toMatchObject({
      heading: "Launch",
      tags: ["#work"],
      recurrence: "every Sunday",
      due: "2026-09-13",
      blockLink: "^abc",
      description: "Ship #work",
    });
  });

  test("does not turn examples inside fenced code blocks or comments into tasks", () => {
    const tasks = parseTasksFromNote(note({
      contentMarkdown: "```md\n- [ ] example\n```\n<!--\n- [ ] commented\n-->\n%%\n- [ ] percent\n%%\n- [ ] real",
    }));
    expect(tasks.map((task) => task.description)).toEqual(["real"]);
  });

  test("honors a global filter when indexing", () => {
    const tasks = parseTasksFromNote(note({
      contentMarkdown: "- [ ] #task Keep\n- [ ] Ignore",
    }), { globalFilter: "#task" });
    expect(tasks.map((task) => task.description)).toEqual(["#task Keep"]);
  });

  test("creates a one-character status edit against the scanned revision", () => {
    const source = note();
    const task = parseTasksFromNote(source)[0];
    expect(createTaskStatusEdit(source, task, true)).toEqual({ from: 9, to: 10, insert: "x" });
  });

  test("relocates one exact task after unrelated edits and rejects ambiguous matches", () => {
    const task = parseTasksFromNote(note())[0];
    const moved = note({ revision: 4, contentHash: "hash-4", contentMarkdown: `New heading\n${task.rawLine}` });
    expect(createTaskStatusEdit(moved, task, true)).toEqual({ from: 15, to: 16, insert: "x" });
    const duplicated = note({ revision: 5, contentHash: "hash-5", contentMarkdown: `${task.rawLine}\n${task.rawLine}` });
    expect(() => createTaskStatusEdit(duplicated, task, true)).toThrow("TASK_SOURCE_CHANGED");
  });

  test("completing a task writes a done date", () => {
    const source = note({ contentMarkdown: "- [ ] Ship 📅 2026-09-10" });
    const task = parseTasksFromNote(source)[0];
    const markdown = applyEdits(source.contentMarkdown, createTaskToggleEdits(source, task, { today: "2026-09-09", setDoneDate: true }));
    expect(markdown).toBe("- [x] Ship [due:: 2026-09-10] [completion:: 2026-09-09]");
  });

  test("completing a recurring task inserts the next occurrence", () => {
    const source = note({ contentMarkdown: "- [ ] trash 🔁 every Sunday 📅 2021-04-25" });
    const task = parseTasksFromNote(source)[0];
    const markdown = applyEdits(source.contentMarkdown, createTaskToggleEdits(source, task, {
      today: "2021-04-24",
      setDoneDate: true,
      recurrenceInsert: "before",
    }));
    expect(markdown).toBe("- [ ] trash [repeat:: every Sunday] [due:: 2021-05-02]\n- [x] trash [repeat:: every Sunday] [due:: 2021-04-25] [completion:: 2021-04-24]");
  });

  test("reopening a task removes the done date", () => {
    const source = note({ contentMarkdown: "- [x] Ship 📅 2026-09-10 ✅ 2026-09-09" });
    const task = parseTasksFromNote(source)[0];
    const markdown = applyEdits(source.contentMarkdown, createTaskToggleEdits(source, task, { today: "2026-09-09" }));
    expect(markdown).toBe("- [ ] Ship [due:: 2026-09-10]");
  });

  test("saving an edited task preserves id and updates dates", () => {
    const source = note({ contentMarkdown: "- [ ] Review 🆔 design 📅 2026-09-10" });
    const task = parseTasksFromNote(source)[0];
    const markdown = applyEdits(source.contentMarkdown, createTaskSaveEdits(source, task, {
      description: "Review copy",
      due: "2026-09-12",
      priority: { rank: 4, name: "high", marker: "⏫" },
    }));
    expect(markdown).toBe("- [ ] Review copy [priority:: high] [due:: 2026-09-12] [id:: design]");
  });

  test("rejects a recurrence rule without a date", () => {
    const source = note({ contentMarkdown: "- [ ] Repeat" });
    const task = parseTasksFromNote(source)[0];
    expect(() => createTaskSaveEdits(source, task, { recurrence: "every week" })).toThrow("TASK_RECURRENCE_NEEDS_DATE");
  });

  test("pages through note content instead of assuming a single result page", async () => {
    const offsets = [];
    const context = {
      notes: {
        queryContent: async ({ offset }) => {
          offsets.push(offset);
          return offset === 0
            ? { notes: [note()], nextOffset: 200 }
            : { notes: [note({ id: "note-2", contentMarkdown: "- [ ] Second" })], nextOffset: null };
        },
      },
    };
    const tasks = await scanAllTasks(context);
    expect(offsets).toEqual([0, 200]);
    expect(tasks).toHaveLength(3);
  });

  test("updates only the changed note in the in-memory task index", () => {
    const first = note();
    const second = note({ id: "note-2", contentMarkdown: "- [ ] Keep me" });
    const index = createTaskIndex([...parseTasksFromNote(first), ...parseTasksFromNote(second)]);
    const untouchedTasks = index.get("note-2");
    replaceNoteInTaskIndex(index, note({ contentMarkdown: "- [x] Replaced" }));
    expect(index.get("note-2")).toBe(untouchedTasks);
    expect(flattenTaskIndex(index).map((task) => task.description)).toEqual(["Replaced", "Keep me"]);
    removeNoteFromTaskIndex(index, "note-1");
    expect(flattenTaskIndex(index).map((task) => task.description)).toEqual(["Keep me"]);
    replaceNoteInTaskIndex(index, note({ id: "note-2", contentMarkdown: "No tasks here" }));
    expect(index.has("note-2")).toBe(false);
  });

  test("replays note mutations that arrive during the initial scan", async () => {
    let finishScan;
    let queryCount = 0;
    const context = {
      notes: {
        queryContent: () => {
          queryCount += 1;
          return new Promise((resolve) => { finishScan = resolve; });
        },
      },
    };
    const controller = createTaskController(context);
    const refreshing = controller.refresh();
    controller.replaceNote(note({ revision: 4, contentHash: "hash-4", contentMarkdown: "- [ ] Latest" }));
    finishScan({ notes: [note({ contentMarkdown: "- [ ] Stale" })], nextOffset: null });
    await refreshing;
    expect(controller.tasks.map((task) => task.description)).toEqual(["Latest"]);

    controller.replaceNote(note({ revision: 5, contentHash: "hash-5", contentMarkdown: "- [ ] Incremental" }));
    expect(controller.tasks.map((task) => task.description)).toEqual(["Incremental"]);
    expect(queryCount).toBe(1);
    controller.dispose();
  });

  test("parses a large note in linear time", () => {
    const contentMarkdown = Array.from({ length: 10_000 }, (_, index) => `- [ ] Task ${index} 📅 2026-12-31`).join("\n");
    const startedAt = performance.now();
    const tasks = parseTasksFromNote(note({ contentMarkdown }));
    const elapsed = performance.now() - startedAt;
    expect(tasks).toHaveLength(10_000);
    expect(elapsed).toBeLessThan(1_500);
  });
});

describe("recurrence and views", () => {
  test("advances weekly, weekday, and monthly recurrences", () => {
    expect(nextRecurrenceDate("2021-04-25", parseRecurrenceRule("every Sunday"))).toBe("2021-05-02");
    expect(nextRecurrenceDate("2026-09-11", parseRecurrenceRule("every weekday"))).toBe("2026-09-14");
    expect(nextRecurrenceDate("2021-10-31", parseRecurrenceRule("every month"))).toBe("2021-11-30");
    expect(nextRecurrenceDate("2022-01-31", parseRecurrenceRule("every month on the last"))).toBe("2022-02-28");
    expect(nextRecurrenceDate("2022-01-31", parseRecurrenceRule("every month on the 31st"))).toBe("2022-03-31");
  });

  test("shifts sibling dates by the same delta and honors when done", () => {
    const task = parseTaskLine("- [ ] Mow 🔁 every 2 weeks ⏳ 2021-10-28 📅 2021-10-30");
    expect(shiftTaskDates(task, "2021-10-30")).toEqual({ due: "2021-11-13", scheduled: "2021-11-11", start: null });
    const whenDone = parseTaskLine("- [ ] Sweep 🔁 every week when done ⏳ 2021-02-06");
    expect(shiftTaskDates(whenDone, "2022-02-13")).toEqual({ due: null, scheduled: "2022-02-20", start: null });
  });

  test("round-trips a formatted task line", () => {
    const emoji = "- [ ] Ship #work 🔺 🔁 every week 📅 2026-09-10 🆔 abc ^link";
    expect(formatTaskLine(parseTaskLine(emoji), { taskFormat: "emoji" })).toBe(emoji);
    const dataview = "- [ ] Ship #work [priority:: highest] [repeat:: every week] [due:: 2026-09-10] [id:: abc] ^link";
    expect(formatTaskLine(parseTaskLine(dataview))).toBe(dataview);
  });

  test("sorts unprioritized tasks between medium and low", () => {
    const tasks = [
      parseTaskLine("- [ ] low 🔽"),
      parseTaskLine("- [ ] none"),
      parseTaskLine("- [ ] medium 🔼"),
    ].sort(compareTasks);
    expect(tasks.map((task) => task.description)).toEqual(["medium", "none", "low"]);
  });

  test("today and inbox views hide completed and dated tasks correctly", () => {
    const today = "2026-09-09";
    const openToday = parseTaskLine("- [ ] Due today 📅 2026-09-09");
    const overdue = parseTaskLine("- [ ] Late 📅 2026-09-01");
    const inbox = parseTaskLine("- [ ] Capture this");
    const done = parseTaskLine("- [x] Finished 📅 2026-09-09 ✅ 2026-09-09");
    expect(matchesView(openToday, "today", today)).toBe(true);
    expect(matchesView(overdue, "today", today)).toBe(true);
    expect(matchesView(inbox, "today", today)).toBe(false);
    expect(matchesView(inbox, "inbox", today)).toBe(true);
    expect(matchesView(done, "today", today)).toBe(false);
    expect(taskDueCategory(done, today)).toBe("today");
    expect(taskDueCategory(overdue, today)).toBe("overdue");
  });

  test("filters by search and groups by due bucket", () => {
    const today = "2026-09-09";
    const tasks = [
      parseTaskLine("- [ ] Late docs 📅 2026-09-01"),
      parseTaskLine("- [ ] Ship docs 📅 2026-09-09"),
      parseTaskLine("- [ ] Later 📅 2026-10-01"),
    ];
    const visible = filterTasks(tasks, { view: "open", search: "docs", priority: "all" }, today);
    expect(visible.map((task) => task.description)).toEqual(["Late docs", "Ship docs"]);
    const grouped = groupTasks(visible, "due", today, copy);
    expect(grouped.map((group) => group.key)).toEqual(["overdue", "today"]);
    const scheduledToday = groupTasks([parseTaskLine("- [/] Announce ⏳ 2026-09-09")], "due", today, copy);
    expect(scheduledToday.map((group) => group.key)).toEqual(["today"]);
  });

  test("lineBoundsAt finds the current editor line", () => {
    const markdown = "alpha\n- [ ] beta\ngamma";
    expect(lineBoundsAt(markdown, 10)).toEqual({ from: 6, to: 16, line: "- [ ] beta" });
    expect(addCalendarDays("2026-09-09", 1)).toBe("2026-09-10");
    expect(localDateKey(new Date(2026, 8, 9))).toBe("2026-09-09");
  });

  test("filters tasks to a selected calendar date", () => {
    const today = "2026-09-10";
    const tasks = [
      parseTaskLine("- [ ] Due today 📅 2026-09-10"),
      parseTaskLine("- [/] Scheduled today ⏳ 2026-09-10"),
      parseTaskLine("- [ ] Starts today 🛫 2026-09-10"),
      parseTaskLine("- [ ] Tomorrow 📅 2026-09-11"),
      parseTaskLine("- [x] Finished ✅ 2026-09-10"),
      parseTaskLine("- [-] Dropped ❌ 2026-09-10"),
    ];
    expect(taskOccursOn(tasks[0], "2026-09-10")).toBe(true);
    expect(taskOccursOn(tasks[3], "2026-09-10")).toBe(false);
    expect(filterTasks(tasks, { view: "open", onDate: "2026-09-10" }, today).map((task) => task.description))
      .toEqual(["Scheduled today", "Due today", "Starts today"]);
    expect(filterTasks(tasks, { view: "done", onDate: "2026-09-10" }, today).map((task) => task.description))
      .toEqual(["Finished"]);
    expect(filterTasks(tasks, { view: "cancelled", onDate: "2026-09-10" }, today).map((task) => task.description))
      .toEqual(["Dropped"]);
    expect(filterTasks(tasks, { view: "open", onDate: "2026-09-11" }, today).map((task) => task.description))
      .toEqual(["Tomorrow"]);
  });

  test("calendar month grid and per-day counts follow the current view", () => {
    expect(monthKeyFromDate("2026-09-10")).toBe("2026-09");
    expect(addCalendarMonths("2026-09", 1)).toBe("2026-10");
    expect(addCalendarMonths("2026-01", -1)).toBe("2025-12");
    const mondayFirst = monthGrid("2026-09", { weekStartsOn: 1 });
    expect(mondayFirst).toHaveLength(35);
    expect(mondayFirst[0]).toMatchObject({ date: "2026-08-31", inMonth: false });
    expect(mondayFirst.find((cell) => cell.date === "2026-09-01")).toMatchObject({ day: 1, inMonth: true, weekday: 2 });
    const sundayFirst = monthGrid("2026-09", { weekStartsOn: 0 });
    expect(sundayFirst[0].date).toBe("2026-08-30");
    const tasks = [
      parseTaskLine("- [ ] Due today 📅 2026-09-10"),
      parseTaskLine("- [ ] Tomorrow 📅 2026-09-11"),
      parseTaskLine("- [x] Finished ✅ 2026-09-10"),
    ];
    const counts = countTasksByDate(tasks, { view: "open", onDate: "2026-09-11" }, "2026-09-10");
    expect(counts.get("2026-09-10")).toBe(1);
    expect(counts.get("2026-09-11")).toBe(1);
    expect(counts.has("2026-09-12")).toBe(false);
  });

  test("view counts ignore the selected calendar date", () => {
    const today = "2026-09-12";
    const tasks = [
      parseTaskLine("- [ ] Due today 📅 2026-09-10"),
      parseTaskLine("- [ ] Tomorrow 📅 2026-09-11"),
      parseTaskLine("- [x] Finished ✅ 2026-09-10"),
    ];
    const query = { view: "done", search: "nope", priority: "high", onDate: today };
    expect(countTasksForView(tasks, query, "open", today)).toBe(2);
    expect(countTasksForView(tasks, query, "done", today)).toBe(1);
    expect(countTasksForView(tasks, query, "all", today)).toBe(3);
    expect(filterTasks(tasks, { view: "done", onDate: today }, today)).toHaveLength(0);
  });

  test("parses and round-trips due times and reminder fields", () => {
    const line = "- [ ] Submit weekly report [priority:: high] [due:: 2026-12-15 18:00] [remind:: 2026-12-15 17:45]";
    const parsed = parseTaskLine(line, { noteId: "note-1", lineNumber: 3 });
    expect(parsed).toMatchObject({
      description: "Submit weekly report",
      due: "2026-12-15",
      dueTime: "18:00",
      dueAt: "2026-12-15 18:00",
      remind: "2026-12-15 17:45",
      remindDate: "2026-12-15",
      remindTime: "17:45",
    });
    expect(formatTaskLine(parsed, { taskFormat: "dataview" })).toBe(line);

    const beforeDue = new Date(2026, 11, 15, 17, 30, 0).getTime();
    const afterDue = new Date(2026, 11, 15, 18, 5, 0).getTime();
    expect(taskDueCategory(parsed, "2026-12-15", beforeDue)).toBe("today");
    expect(taskDueCategory(parsed, "2026-12-15", afterDue)).toBe("overdue");
  });

  test("collects due and snoozed reminders without refiring sent triggers", () => {
    const task = parseTaskLine("- [ ] Call client [due:: 2026-12-15 10:00] [remind:: 2026-12-15 09:45]", {
      noteId: "note-1",
      lineNumber: 2,
    });
    const doneTask = parseTaskLine("- [x] Done [remind:: 2026-12-15 09:00]", { noteId: "note-1", lineNumber: 3 });
    const nowMs = new Date(2026, 11, 15, 9, 50, 0).getTime();

    const first = collectDueReminders([task, doneTask], { nowMs });
    expect(first).toHaveLength(1);
    expect(first[0].task.description).toBe("Call client");

    const second = collectDueReminders([task, doneTask], {
      nowMs,
      fired: { [first[0].triggerKey]: nowMs },
    });
    expect(second).toHaveLength(0);

    const snoozeUntil = nowMs + 15 * 60 * 1000;
    const snoozed = collectDueReminders([task], {
      nowMs: snoozeUntil + 1000,
      fired: { [first[0].triggerKey]: nowMs },
      snoozed: { [first[0].reminderKey]: snoozeUntil },
    });
    expect(snoozed).toHaveLength(1);
    expect(snoozed[0].isSnoozed).toBe(true);
  });

  test("registers sidebar badge, editor hooks, and updates badge after scanning", async () => {
    const sidebarUpdates = [];
    let sidebarDisposed = false;
    const editorActions = [];
    const inlineFieldActions = [];
    const queries = [];
    const context = {
      ui: {
        panels: { register: () => () => {}, open: async () => {} },
        sidebar: {
          registerItem: (item) => {
            sidebarUpdates.push({ type: "register", ...item });
            return {
              update: (patch) => sidebarUpdates.push({ type: "update", ...patch }),
              dispose: () => { sidebarDisposed = true; },
            };
          },
        },
        showNotice: () => {},
      },
      commands: { register: () => () => {} },
      events: { on: () => () => {} },
      editor: {
        insertAtCursor: async () => {},
        getDocument: async () => null,
        getSelection: async () => null,
        registerAction: (action) => { editorActions.push(action); return () => {}; },
        registerInlineFieldAction: (action) => { inlineFieldActions.push(action); return () => {}; },
      },
      notes: {
        queryContent: async (query) => {
          queries.push(query);
          return {
            notes: [note({ contentMarkdown: "- [ ] Overdue [due:: 2020-01-01]\n- [ ] Open task" })],
            totalCount: 1,
            nextOffset: null,
          };
        },
      },
    };

    const deactivate = taskPlugin.activate(context);
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(queries[0]).toMatchObject({ hasTaskItems: true });
    expect(sidebarUpdates[0]).toMatchObject({ type: "register", id: "tasks", icon: "list-todo" });
    expect(sidebarUpdates[sidebarUpdates.length - 1]).toMatchObject({ type: "update", badge: 1, badgeTone: "danger" });
    expect(editorActions[0]).toMatchObject({ id: "edit-task", scope: "task-item", icon: "calendar-clock" });
    expect(inlineFieldActions[0].keys).toContain("remind");

    deactivate();
    expect(sidebarDisposed).toBe(true);
  });

  test("skips eager startup scanning on older hosts without sidebar or notification APIs", async () => {
    let queryCalls = 0;
    const deactivate = taskPlugin.activate({
      ui: {
        panels: { register: () => () => {}, open: async () => {} },
        showNotice: () => {},
      },
      commands: { register: () => () => {} },
      events: { on: () => () => {} },
      editor: { insertAtCursor: async () => {}, getDocument: async () => null, getSelection: async () => null },
      notes: {
        queryContent: async () => {
          queryCalls += 1;
          return { notes: [], totalCount: 0, nextOffset: null };
        },
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(queryCalls).toBe(0);
    deactivate();
  });
});
