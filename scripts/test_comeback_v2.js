/**
 * Automated QA Suite — FORGE COMEBACK Intelligent Command Center 2.0
 * Runs in an isolated Node VM sandbox (zero production user data touched).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function loadIntoSandbox(sandbox, relPath) {
    const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    vm.runInContext(code, sandbox, { filename: relPath });
}

function createSandbox(initialStorage = {}, initialNowIso = '2026-12-25T10:30:00+05:30') {
    const storageData = { ...initialStorage };
    const elements = {};
    let currentNow = new Date(initialNowIso).getTime();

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
            addEventListener: () => {},
            removeEventListener: () => {},
            visibilityState: 'visible'
        },
        window: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        module: undefined,
        exports: undefined,
        __setNowIso: (iso) => { currentNow = new RealDate(iso).getTime(); },
        __getEl: (id) => elements[id],
        __getStorage: () => storageData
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

    vm.runInContext(`
        globalThis.__exports = {
            DateUtils, Store, SyncEngine, ComebackRecovery, ComebackActivity,
            ComebackClock, ComebackIntelligence, ComebackEngine, COMEBACK_META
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

console.log('\n=== FORGE COMEBACK COMMAND CENTER 2.0 QA SUITE ===\n');

const { sandbox, api } = createSandbox();
api.Store.isReady = true;
api.ComebackEngine.init();

test('V2-01: Automatic local date, weekday, month, year, week, greeting & timezone', () => {
    const parts = api.ComebackClock.getNowParts();
    assert.strictEqual(parts.dateKey, '2026-12-25');
    assert.strictEqual(parts.year, 2026);
    assert.strictEqual(parts.monthNum, 12);
    assert.strictEqual(parts.dayNum, 25);
    assert.ok(parts.weekNumber >= 1 && parts.weekNumber <= 53);
    assert.ok(parts.weekday.length > 0);
    assert.ok(parts.greeting.length > 0);
    assert.ok(parts.timezone.length > 0);
});

test('V2-02: Midnight rollover watcher updates dashboard date automatically without resetting history', () => {
    const yesterday = '2026-12-25';
    const task = api.ComebackActivity.getChecklistForDate(yesterday)[0];
    api.ComebackEngine.toggleChecklistTask(yesterday, task.id);

    // Advance past midnight to 2026-12-26
    sandbox.__setNowIso('2026-12-26T00:05:00+05:30');
    const rolled = api.ComebackClock.checkRollover();
    assert.strictEqual(rolled, true, 'Rollover watcher must detect midnight date change');
    assert.strictEqual(api.ComebackEngine.getDate(), '2026-12-26', 'Dashboard date must advance to 2026-12-26');

    // Historical record on 2026-12-25 must remain intact
    const histTask = api.ComebackActivity.getChecklistForDate(yesterday).find(x => x.id === task.id);
    assert.strictEqual(histTask.completed, true, 'Historical completion must never be reset on midnight rollover');
    const actMap = api.ComebackActivity.getDailyActivityMap('2026-12-26');
    assert.ok(actMap[yesterday].completedCount >= 1, 'Heatmap must keep historical day entry');

    // Reset clock back to Dec 25 for remaining tests
    sandbox.__setNowIso('2026-12-25T10:30:00+05:30');
    api.ComebackClock.checkRollover();
});

test('V2-03: Dashboard always opens on current local date ignoring stale saved selectedDate', () => {
    const storageWithStale = {
        ...sandbox.__getStorage(),
        forge_comeback_ui_state: JSON.stringify({ activeTab: 'daily', selectedDate: '2026-01-01', resourceFilter: 'ALL' })
    };
    const e2 = createSandbox(storageWithStale, '2026-12-25T12:00:00+05:30');
    e2.api.ComebackEngine.init();
    assert.strictEqual(e2.api.ComebackEngine.getDate(), '2026-12-25', 'Stale saved date must not hijack today');
    assert.strictEqual(e2.api.ComebackEngine.activeTab, 'daily', 'activeTab should still restore');
});

test('V2-04: Heatmap highlights Today cell with is-today class', () => {
    api.ComebackEngine.switchTab('overview');
    const html = sandbox.__getEl('view-comeback').innerHTML;
    assert.ok(html.includes('is-today'), 'Heatmap must clearly highlight today cell');
    assert.ok(html.includes('YOUR COMEBACK STARTS TODAY.'), 'Hero headline must render');
    assert.ok(html.includes('FORGE RECOMMENDS'), 'Recommendations panel must render');
});

test('V2-05: Checklist priority change and lock toggle persist cleanly', () => {
    const today = '2026-12-25';
    const task = api.ComebackActivity.getChecklistForDate(today)[0];
    api.ComebackEngine.changeTaskPriority(today, task.id, 'LOW');
    const locked = api.ComebackActivity.toggleChecklistLock(today, task.id);
    assert.strictEqual(locked, true);

    const reloaded = api.ComebackActivity.getChecklistForDate(today).find(x => x.id === task.id);
    assert.strictEqual(reloaded.priority, 'LOW');
    assert.strictEqual(reloaded.locked, true);
});

test('V2-06: Completing a task updates hero %, KPIs, streak, and primary mission', () => {
    const today = '2026-12-25';
    const before = api.ComebackEngine.getMetrics();
    const t2 = api.ComebackActivity.getChecklistForDate(today)[1];
    api.ComebackEngine.toggleChecklistTask(today, t2.id);
    const after = api.ComebackEngine.getMetrics();
    assert.ok(after.todayCompletionPct > before.todayCompletionPct, 'Today completion % must rise');
    assert.ok(after.todayRemainingTasks < before.todayRemainingTasks, 'Remaining tasks must decrease');
    assert.ok(after.streak >= 1, 'Streak must reflect active completion');
});

test('V2-07: Intelligent Planner unifies COMEBACK, Recovery, and FORGE Day tasks without duplicates', () => {
    const today = '2026-12-25';
    api.Store.memoryState.days[today] = {
        tasks: [{ id: 'ft_1', title: 'Mock Interview Prep', category: 'Placement', startTime: '18:00', endTime: '19:00', status: 'PENDING', isStudy: true }],
        status: 'PLANNED',
        generated: true
    };
    const pl = api.ComebackIntelligence.getUnifiedPlanner(today);
    assert.ok(pl.prioritizedToday.length > 0);
    assert.strictEqual(pl.forgeTasks.length, 1);
    assert.strictEqual(pl.forgeTasks[0].title, 'Mock Interview Prep');
    const titles = pl.prioritizedToday.map(x => x.title.toLowerCase());
    assert.strictEqual(new Set(titles).size, titles.length, 'Planner must not duplicate tasks');
    assert.strictEqual(pl.upcomingSchedule.length, 7);
});

test('V2-08: Approaching GATE 2027 exam boosts priority and triggers recommendation', () => {
    const recs = api.ComebackIntelligence.getRecommendations('2026-12-25');
    assert.ok(recs.some(r => r.id === 'rec_gate_urgency'), 'GATE urgency recommendation must trigger when exam is within 60 days');
    const gateScore = api.ComebackIntelligence.scoreTaskPriority(
        { category: 'GATE 2027', priority: 'HIGH', completed: false },
        { today: '2026-12-25', daysToGate: 43, phaseId: 'phase1' }
    );
    const lowScore = api.ComebackIntelligence.scoreTaskPriority(
        { category: 'Misc', priority: 'LOW', completed: false },
        { today: '2026-12-25', daysToGate: 43, phaseId: 'phase1' }
    );
    assert.ok(gateScore > lowScore, 'Exam-related high-priority task must score higher');
});

test('V2-09: Rescheduling the same task twice does not create duplicates', () => {
    const today = '2026-12-25';
    const task = api.ComebackActivity.getChecklistForDate(today)[2];
    api.ComebackActivity.rescheduleChecklistTask(today, task.id, '2026-12-27');
    api.ComebackActivity.rescheduleChecklistTask(today, task.id, '2026-12-27');
    const list = api.Store.getComebackState().scheduleOverrides['2026-12-27'] || [];
    const matches = list.filter(x => x.id === `resched_${task.id}`);
    assert.strictEqual(matches.length, 1, 'Rescheduled task must not duplicate');
});

test('V2-10: Recovery progress counts missed days accurately without fabricating completions', () => {
    const rp = api.ComebackIntelligence.getRecoveryProgress('2026-12-25');
    assert.ok(rp.trackedDays >= 1);
    assert.ok(rp.totalRecoveryItems >= 1);
    assert.strictEqual(rp.completedRecoveryItems, 0, 'Uncompleted recovery items must never be fabricated as complete');
});

test('V2-11: History tab renders past activity and clamps future dates', () => {
    api.ComebackEngine.setHistoryDate('2026-12-30'); // future date
    assert.strictEqual(api.ComebackEngine.historyDate, '2026-12-25', 'History must clamp future dates to today');
    api.ComebackEngine.switchTab('history');
    const html = sandbox.__getEl('view-comeback').innerHTML;
    assert.ok(html.includes('Historical Activity Explorer'));
});

test('V2-12: ForgeSecurityGate lock blocks COMEBACK render & tab switching without wiping state', () => {
    sandbox.ForgeSecurityGate = {
        isComebackUnlocked: false,
        ensureComebackAccess: () => Promise.resolve(false)
    };
    const beforeTopics = JSON.stringify(api.Store.getComebackState().checklist);
    sandbox.__getEl('view-comeback').innerHTML = 'SENTINEL';
    api.ComebackEngine.render();
    assert.strictEqual(sandbox.__getEl('view-comeback').innerHTML, 'SENTINEL', 'Locked COMEBACK must not render private content');
    api.ComebackEngine.switchTab('planner');
    assert.strictEqual(JSON.stringify(api.Store.getComebackState().checklist), beforeTopics, 'State must be preserved while locked');
    delete sandbox.ForgeSecurityGate;
});

test('V2-13: Task detail modal, notifications popover & settings modal render cleanly', () => {
    api.ComebackEngine.toggleNotifications();
    assert.ok(sandbox.__getEl('view-comeback').innerHTML.includes('Alerts & Reminders'));
    api.ComebackEngine.toggleNotifications();
    const today = '2026-12-25';
    const task = api.ComebackActivity.getChecklistForDate(today)[0];
    api.ComebackEngine.openTaskDetails(today, task.id);
    api.ComebackEngine.openSettingsModal();
});

console.log(`\n=== COMMAND CENTER 2.0 QA SUMMARY: ${passed} PASSED, ${failed} FAILED ===\n`);
process.exit(failed > 0 ? 1 : 0);
