/**
 * Automated Functional Verification Suite for FORGE COMEBACK Module
 * Runs in an isolated Node VM sandbox (zero production user data touched).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function loadIntoSandbox(sandbox, relPath) {
    const full = path.join(ROOT, relPath);
    const code = fs.readFileSync(full, 'utf8');
    vm.runInContext(code, sandbox, { filename: relPath });
}

function createSandbox(initialStorage = {}, initialNowMs = new Date('2026-12-22T10:00:00+05:30').getTime()) {
    const storageData = { ...initialStorage };
    const elements = {};
    let currentNow = initialNowMs;

    const RealDate = Date;
    function FakeDate(...args) {
        if (args.length === 0) return new RealDate(currentNow);
        return new RealDate(...args);
    }
    FakeDate.now = () => currentNow;
    FakeDate.parse = RealDate.parse;
    FakeDate.UTC = RealDate.UTC;
    FakeDate.prototype = RealDate.prototype;

    const makeEl = (id) => ({
        id,
        innerHTML: '',
        textContent: '',
        value: '',
        classList: {
            _set: new Set(),
            add(c) { this._set.add(c); },
            remove(c) { this._set.delete(c); },
            contains(c) { return this._set.has(c); }
        }
    });

    elements['view-comeback'] = makeEl('view-comeback');

    const sandbox = {
        console,
        Date: FakeDate,
        setTimeout,
        clearTimeout,
        setInterval: () => 1,
        clearInterval: () => {},
        confirm: () => true,
        showToast: () => {},
        navigator: { onLine: true },
        localStorage: {
            getItem: (k) => (k in storageData ? storageData[k] : null),
            setItem: (k, v) => { storageData[k] = String(v); },
            removeItem: (k) => { delete storageData[k]; },
            clear: () => { Object.keys(storageData).forEach(k => delete storageData[k]); }
        },
        document: {
            getElementById: (id) => elements[id] || null,
            createElement: (tag) => makeEl(`created_${tag}`),
            body: { appendChild: () => {} },
            addEventListener: () => {}
        },
        window: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        module: undefined,
        exports: undefined,
        __setNow: (ms) => { currentNow = ms; },
        __advanceMs: (ms) => { currentNow += ms; },
        __getStorage: () => storageData,
        __getEl: (id) => elements[id]
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);

    loadIntoSandbox(sandbox, 'data/config.js');
    loadIntoSandbox(sandbox, 'data/comeback-data.js');
    loadIntoSandbox(sandbox, 'js/store.js');
    loadIntoSandbox(sandbox, 'js/comeback-recovery.js');
    loadIntoSandbox(sandbox, 'js/comeback-activity.js');
    loadIntoSandbox(sandbox, 'js/comeback-intelligence.js');
    loadIntoSandbox(sandbox, 'js/comeback.js');
    loadIntoSandbox(sandbox, 'js/sync-engine.js');

    // Expose const bindings onto sandbox global object so test assertions can read them
    vm.runInContext(`
        globalThis.__exports = {
            DateUtils,
            Store,
            SyncEngine,
            ComebackRecovery,
            ComebackActivity,
            ComebackEngine,
            COMEBACK_META,
            COMEBACK_WEB_STAGES,
            COMEBACK_JAVA_STAGES,
            COMEBACK_SYSDESIGN_STAGES,
            COMEBACK_AIML_STEPS,
            COMEBACK_GATE_PLAN,
            COMEBACK_RESOURCES
        };
    `, sandbox);

    return { sandbox, api: sandbox.__exports };
}

let passed = 0;
let failed = 0;
function test(name, fn) {
    try {
        fn();
        passed++;
        console.log(`  PASS: ${name}`);
    } catch (err) {
        failed++;
        console.error(`  FAIL: ${name} -> ${err.message}`);
    }
}

console.log('\n=== FORGE COMEBACK FUNCTIONAL TEST SUITE ===\n');

// Create fresh environment
const env = createSandbox();
const { api, sandbox } = env;
api.Store.isReady = true;
api.ComebackEngine.init();

// TEST 1: Navigation across all 15 tabs (13 original + planner + history) + tab persistence across refresh
test('T1: All 15 COMEBACK tabs render cleanly with zero blank screens', () => {
    const expectedTabs = ['overview', 'daily', 'planner', 'history', 'roadmap', 'gate', 'placement', 'java', 'web', 'backend', 'devops', 'sysdesign', 'aiml', 'resources', 'analytics'];
    assert.strictEqual(api.ComebackEngine.TABS.length, 15, `Expected 15 tabs, got ${api.ComebackEngine.TABS.length}`);
    expectedTabs.forEach(tabId => {
        api.ComebackEngine.switchTab(tabId);
        const html = sandbox.__getEl('view-comeback').innerHTML;
        assert.ok(html && html.length > 200, `Tab ${tabId} rendered empty or too short HTML`);
        assert.ok(html.includes(`cb-tab-btn active`), `Tab ${tabId} missing active highlight`);
    });
});

test('T1b: Active tab persists across refresh while main dashboard auto-opens on actual today', () => {
    api.ComebackEngine.switchTab('devops');
    api.ComebackEngine.setDate('2026-12-23');
    const savedStorage = { ...sandbox.__getStorage() };
    const env2 = createSandbox(savedStorage);
    env2.api.ComebackEngine.init();
    assert.strictEqual(env2.api.ComebackEngine.activeTab, 'devops', 'activeTab should persist across refresh');
    assert.strictEqual(env2.api.ComebackEngine.getDate(), '2026-12-22', 'Main dashboard must always auto-open on actual local today');
});

// TEST 2 & 3: Daily Command Center — Complete task -> Refresh -> Uncheck reverses
test('T2: Store.setComebackState persists without throwing TypeError: this.persist is not a function', () => {
    api.ComebackEngine.setDate('2026-12-22');
    const today = '2026-12-22';
    const list = api.ComebackActivity.getChecklistForDate(today);
    assert.ok(list.length > 0, 'Today checklist should generate tasks from timetable');
    const first = list[0];
    assert.strictEqual(first.completed, false);

    // Toggle complete
    api.ComebackEngine.toggleChecklistTask(today, first.id);
    api.Store.flushPendingSave();

    const after = api.ComebackActivity.getChecklistForDate(today).find(x => x.id === first.id);
    assert.strictEqual(after.completed, true, 'Task should be marked complete');
    const m = api.ComebackEngine.getMetrics();
    assert.strictEqual(m.streak, 1, 'Streak should become 1 after completing eligible task');
    assert.strictEqual(m.totalActiveDays, 1, 'Total active days should become 1');

    // Simulate reload from localStorage
    const savedStorage = { ...sandbox.__getStorage() };
    const envReload = createSandbox(savedStorage);
    envReload.api.Store.loadFromLocalStorage ? envReload.api.Store.loadFromLocalStorage() : null;
    // Load local state manually via Store.init()
    return envReload.api.Store.init().then(() => {});
});

// Synchronous reload helper using localStorage JSON directly
function reloadFromStorage(storage) {
    const e = createSandbox({ ...storage });
    const raw = e.sandbox.localStorage.getItem(e.api.Store.localKey);
    if (raw) {
        const parsed = JSON.parse(raw);
        e.api.Store.memoryState = { ...e.api.Store.memoryState, ...parsed };
    }
    e.api.Store.isReady = true;
    e.api.ComebackEngine.init();
    return e;
}

test('T2b: Completed task survives full simulated refresh', () => {
    const today = '2026-12-22';
    const reloaded = reloadFromStorage(sandbox.__getStorage());
    const list = reloaded.api.ComebackActivity.getChecklistForDate(today);
    assert.strictEqual(list[0].completed, true, 'First task must remain completed after refresh');
    assert.strictEqual(reloaded.api.ComebackEngine.getMetrics().streak, 1);
});

test('T3: Unchecking completed task reverses completion, heatmap, and streak', () => {
    const today = '2026-12-22';
    const first = api.ComebackActivity.getChecklistForDate(today)[0];
    api.ComebackEngine.toggleChecklistTask(today, first.id);
    api.Store.flushPendingSave();

    const after = api.ComebackActivity.getChecklistForDate(today).find(x => x.id === first.id);
    assert.strictEqual(after.completed, false, 'Task should be unchecked');
    const m = api.ComebackEngine.getMetrics();
    assert.strictEqual(m.streak, 0, 'Streak should revert to 0 after unchecking only task');
    assert.strictEqual(m.totalActiveDays, 0, 'Active days should revert to 0');
    const actMap = api.ComebackActivity.getDailyActivityMap(today);
    assert.strictEqual((actMap[today]?.completedCount || 0), 0, 'Heatmap completedCount should revert to 0');
});

// TEST 4: Study Timer (Start, Double-start guard, Pause, Resume, Finish, Cancel)
test('T4: Study timer excludes paused time, prevents duplicates, and does NOT auto-complete task', () => {
    const today = '2026-12-22';
    const task = api.ComebackActivity.getChecklistForDate(today)[0];
    assert.strictEqual(task.completed, false);

    // Start timer
    api.ComebackEngine.startChecklistTimer(today, task.id);
    sandbox.__advanceMs(10000); // 10s studying

    // Double-start should be a no-op (not reset elapsed)
    api.ComebackEngine.startChecklistTimer(today, task.id);
    assert.strictEqual(api.ComebackEngine.getActiveTimerElapsedSeconds(), 10, 'Double start must not reset timer');

    // Pause timer & advance 60s while paused
    api.ComebackEngine.pauseBlockTimer();
    sandbox.__advanceMs(60000); // 60s paused — MUST NOT count!
    assert.strictEqual(api.ComebackEngine.getActiveTimerElapsedSeconds(), 10, 'Paused time must NOT count as study time');

    // Resume timer & advance 25s studying
    api.ComebackEngine.resumeBlockTimer();
    sandbox.__advanceMs(25000); // 25s studying
    assert.strictEqual(api.ComebackEngine.getActiveTimerElapsedSeconds(), 35, 'Total study time should be 10 + 25 = 35s');

    // Finish session
    api.ComebackEngine.finishChecklistTimer(today, task.id);
    const st = api.Store.getComebackState();
    assert.strictEqual(st.activeTimer, null, 'Active timer should be cleared after Finish');
    const taskAfter = api.ComebackActivity.getChecklistForDate(today).find(x => x.id === task.id);
    assert.strictEqual(taskAfter.completed, false, 'Finishing timer must NOT auto-complete task');
    assert.strictEqual(taskAfter.actualSeconds, 35, 'Task actualSeconds must equal 35s');
    const matchingSessions = st.sessions.filter(s => s.blockId === task.id);
    assert.strictEqual(matchingSessions.length, 1, 'No duplicate sessions should be created');
    assert.strictEqual(matchingSessions[0].actualSeconds, 35);
    assert.strictEqual(matchingSessions[0].pausedSeconds, 60);
});

test('T4b: Cancel timer discards active session without saving or completing', () => {
    const today = '2026-12-22';
    const task = api.ComebackActivity.getChecklistForDate(today)[1];
    const beforeCount = api.Store.getComebackState().sessions.length;

    api.ComebackEngine.startChecklistTimer(today, task.id);
    sandbox.__advanceMs(15000);
    api.ComebackEngine.cancelActiveTimer();

    const st = api.Store.getComebackState();
    assert.strictEqual(st.activeTimer, null);
    assert.strictEqual(st.sessions.length, beforeCount, 'Cancelled timer must NOT save a session');
    const taskAfter = api.ComebackActivity.getChecklistForDate(today).find(x => x.id === task.id);
    assert.strictEqual(taskAfter.completed, false, 'Cancelled timer must NOT complete task');
});

// TEST 4c: Checklist Custom Task CRUD
test('T4c: Checklist add, edit, reschedule, and delete custom/generated tasks safely', () => {
    const today = '2026-12-22';
    const added = api.ComebackActivity.addCustomChecklistTask(today, {
        title: 'Revise DBMS Normalization',
        category: 'GATE',
        priority: 'HIGH',
        estimatedMinutes: 60,
        scheduledTime: '08:00 PM'
    });
    assert.ok(added && added.id, 'Custom task should be added');

    api.ComebackActivity.updateChecklistTask(today, added.id, {
        title: 'Revise DBMS BCNF & 3NF',
        priority: 'LOW',
        estimatedMinutes: 90
    });
    let list = api.ComebackActivity.getChecklistForDate(today);
    const edited = list.find(x => x.id === added.id);
    assert.strictEqual(edited.title, 'Revise DBMS BCNF & 3NF');
    assert.strictEqual(edited.priority, 'LOW');
    assert.strictEqual(edited.estimatedMinutes, 90);

    // Reschedule to 2026-12-25
    api.ComebackActivity.rescheduleChecklistTask(today, added.id, '2026-12-25');
    const overrides = api.Store.getComebackState().scheduleOverrides['2026-12-25'] || [];
    assert.ok(overrides.some(o => o.id === `resched_${added.id}`), 'Rescheduled task should appear on target date');

    // Delete custom task
    api.ComebackActivity.deleteChecklistTask(today, added.id);
    list = api.ComebackActivity.getChecklistForDate(today);
    assert.ok(!list.some(x => x.id === added.id), 'Deleted custom task should not exist');

    // Delete generated task & verify it doesn't regenerate
    const genTask = list[0];
    api.ComebackActivity.deleteChecklistTask(today, genTask.id);
    const listAfter = api.ComebackActivity.getChecklistForDate(today);
    assert.ok(!listAfter.some(x => x.id === genTask.id), 'Deleted generated task must NOT regenerate on next load');
});

// TEST 5: Heatmap 365 days, future empty, historical detail clean
test('T5: Heatmap renders exactly 365 calendar days, no future dates, clean historical detail', () => {
    const today = '2026-12-22';
    const cells = api.ComebackActivity.getHeatmap365Cells(today);
    const realDays = cells.filter(c => !c.isEmpty);
    assert.strictEqual(realDays.length, 365, `Expected 365 days, got ${realDays.length}`);
    assert.strictEqual(realDays[realDays.length - 1].date, today, 'Last heatmap day must be today');
    assert.ok(realDays.every(c => c.date <= today), 'No future dates allowed in heatmap');

    const oldDetail = api.ComebackActivity.getDayDetail('2026-06-01');
    assert.strictEqual(oldDetail.missedTasks.length, 0, 'Dates before COMEBACK startDate must not show fake missed tasks');
    assert.strictEqual(api.ComebackActivity.getDayDetail('2026-12-29'), null, 'Future day detail must return null');
});

// TEST 6: Streak across consecutive days
test('T6: Consecutive days produce accurate currentStreak, longestStreak, totalActiveDays', () => {
    const today = '2026-12-22';
    const st = api.Store.getComebackState();
    st.sysDesignLogs = {
        '2026-12-20': { minutes: 60, completed: true, notes: 'LLD intro' },
        '2026-12-21': { minutes: 60, completed: true, notes: 'SOLID' },
        '2026-12-22': { minutes: 60, completed: true, notes: 'Patterns' }
    };
    api.Store.setComebackState(st);

    const s = api.ComebackActivity.getStreakAndWeeklyStats(today);
    assert.strictEqual(s.currentStreak, 3, `Expected currentStreak=3, got ${s.currentStreak}`);
    assert.strictEqual(s.longestStreak, 3, `Expected longestStreak=3, got ${s.longestStreak}`);
    assert.strictEqual(s.totalActiveDays, 3, `Expected totalActiveDays=3, got ${s.totalActiveDays}`);
    assert.strictEqual(s.weeklyActiveDays, 3);
});

// TEST 7: Roadmap topic toggle & no duplicate IDs
test('T7: Roadmap has unique topic IDs, toggle updates percentages accurately', () => {
    const all = api.ComebackRecovery.getAllCanonicalTopics();
    const idSet = new Set(all.map(t => t.id));
    assert.strictEqual(idSet.size, all.length, 'Roadmap contains duplicate topic IDs!');

    const beforeM = api.ComebackEngine.getMetrics();
    api.ComebackEngine.toggleTopic('java_1_1');
    const afterM = api.ComebackEngine.getMetrics();
    assert.strictEqual(afterM.completedTopics, beforeM.completedTopics + 1);
    assert.strictEqual(afterM.pendingTopics, beforeM.pendingTopics - 1);

    // Reverse it
    api.ComebackEngine.toggleTopic('java_1_1');
    const revM = api.ComebackEngine.getMetrics();
    assert.strictEqual(revM.completedTopics, beforeM.completedTopics);
});

// TEST 8: 9-Pillar Progress — no cross-pillar contamination
test('T8: Completing a Web topic updates ONLY Web Development pillar', () => {
    const before = api.ComebackEngine.getMetrics().pillars;
    const beforeById = Object.fromEntries(before.map(p => [p.id, p.completed]));

    api.ComebackEngine.toggleTopic('web_1_1');
    const after = api.ComebackEngine.getMetrics().pillars;
    const afterById = Object.fromEntries(after.map(p => [p.id, p.completed]));

    assert.strictEqual(afterById.web, beforeById.web + 1, 'Web pillar should increment by 1');
    ['java', 'backend', 'devops', 'sysdesign', 'dsa', 'gate', 'aiml', 'placement'].forEach(pid => {
        assert.strictEqual(afterById[pid], beforeById[pid], `Pillar ${pid} should NOT change when toggling web_1_1`);
    });
    api.ComebackEngine.toggleTopic('web_1_1');
});

// TEST 9: Offline Queue & Timestamp-Based Conflict Reconciliation
test('T9: SyncEngine deduplicates offline COMEBACK_STATE and protects newer local edits', () => {
    sandbox.navigator.onLine = false;
    api.SyncEngine.pendingQueue = [];

    api.Store.setComebackState({ ...api.Store.getComebackState(), topics: { java_1_1: { completed: false, status: 'NOT_STARTED' } } }, true);
    api.Store.setComebackState({ ...api.Store.getComebackState(), topics: { java_1_1: { completed: true, status: 'COMPLETED', completedAt: '2026-12-22T05:00:00Z' } } }, true);

    const cbMuts = api.SyncEngine.pendingQueue.filter(m => m.type === 'COMEBACK_STATE');
    assert.strictEqual(cbMuts.length, 1, 'Queued COMEBACK_STATE snapshots should deduplicate to 1');

    // Reconcile against an OLDER cloud snapshot — local MUST win!
    const localState = api.Store.getState();
    const olderCloud = {
        comebackState: {
            state_json: {
                topics: { java_1_1: { completed: false, status: 'NOT_STARTED' } },
                updatedAt: '2026-12-21T00:00:00Z'
            },
            client_updated_at: '2026-12-21T00:00:00Z'
        },
        comebackSessions: [
            { id: 'cb_cloud_only', date_key: '2026-12-21', block_id: 'free_sb1', phase_id: 'phase1', day_type: 'free', title: 'Cloud Block', planned_minutes: 120, actual_seconds: 1800, paused_seconds: 0, status: 'COMPLETED', tasks_json: [] }
        ]
    };

    const reconciled = api.SyncEngine.reconcile(olderCloud, localState);
    assert.strictEqual(reconciled.comeback.topics.java_1_1.completed, true, 'Newer local topic completion must NOT be overwritten by older cloud state');
    assert.ok(reconciled.comeback.sessions.some(s => s.id === 'cb_cloud_only'), 'Cloud session should merge without losing local sessions');
    assert.strictEqual(
        new Set(reconciled.comeback.sessions.map(s => s.id)).size,
        reconciled.comeback.sessions.length,
        'Merged sessions must have zero duplicates'
    );
    sandbox.navigator.onLine = true;
});

console.log(`\n=== SUMMARY: ${passed} PASSED, ${failed} FAILED ===\n`);
process.exit(failed > 0 ? 1 : 0);
