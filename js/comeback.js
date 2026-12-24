/**
 * FORGE — COMEBACK Command Center 2.0
 * Automatic local date/time engine, Intelligent Planner & FORGE RECOMMENDS,
 * interactive daily checklist, 365-day heatmap, real study-block timers
 * (paused time excluded), and non-destructive Recovery Engine.
 */

const ComebackEngine = {
    activeTab: 'overview',
    selectedDate: null,
    historyDate: null,
    selectedHeatmapDate: null,
    _timerInterval: null,
    _pendingRecoveryPlan: null,
    _editingTaskId: null,
    _reschedulingTaskId: null,
    _notificationsOpen: false,
    _detailTaskRef: null,
    resourceFilter: 'ALL',
    UI_STATE_KEY: 'forge_comeback_ui_state',

    TABS: [
        { id: 'overview', label: 'Overview', icon: '⚡' },
        { id: 'daily', label: 'Daily Command Center', icon: '🗓️' },
        { id: 'planner', label: 'Intelligent Planner', icon: '🧭' },
        { id: 'history', label: 'History', icon: '🕰️' },
        { id: 'roadmap', label: 'Master Roadmap', icon: '🗺️' },
        { id: 'gate', label: 'GATE 2027', icon: '🎓' },
        { id: 'placement', label: 'Placement Hub', icon: '🏆' },
        { id: 'java', label: 'Core Java', icon: '☕' },
        { id: 'web', label: 'Web Development', icon: '🌐' },
        { id: 'backend', label: 'Backend Development', icon: '⚡' },
        { id: 'devops', label: 'DevOps', icon: '🐳' },
        { id: 'sysdesign', label: 'System Design', icon: '🏗️' },
        { id: 'aiml', label: 'AI & ML → AURA', icon: '🧬' },
        { id: 'resources', label: 'Resources', icon: '📚' },
        { id: 'analytics', label: 'Analytics', icon: '📊' }
    ],

    getTodayLocal() {
        if (typeof ComebackClock !== 'undefined' && typeof ComebackClock.todayLocal === 'function') {
            return ComebackClock.todayLocal();
        }
        return DateUtils.todayIST();
    },

    getClockParts() {
        if (typeof ComebackClock !== 'undefined' && typeof ComebackClock.getNowParts === 'function') {
            return ComebackClock.getNowParts(new Date());
        }
        const d = this.getTodayLocal();
        return {
            dateKey: d,
            weekday: DateUtils.getWeekdayName(d),
            formattedDate: DateUtils.formatDateLong(d),
            weekNumber: 1,
            time12: '',
            greeting: DateUtils.getGreeting(),
            timezone: (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.TIMEZONE) || 'Asia/Kolkata'
        };
    },

    _loadUiState() {
        try {
            if (typeof localStorage === 'undefined') return;
            const raw = localStorage.getItem(this.UI_STATE_KEY);
            if (!raw) return;
            const saved = JSON.parse(raw);
            if (saved && saved.activeTab && this.TABS.some(t => t.id === saved.activeTab)) {
                this.activeTab = saved.activeTab;
            }
            // Note: Main dashboard ALWAYS opens on actual current local date (never stale saved selectedDate)
            if (saved && typeof saved.resourceFilter === 'string') {
                this.resourceFilter = saved.resourceFilter;
            }
        } catch (e) {
            // Ignore corrupt UI state preference
        }
    },

    _saveUiState() {
        try {
            if (typeof localStorage === 'undefined') return;
            localStorage.setItem(this.UI_STATE_KEY, JSON.stringify({
                activeTab: this.activeTab,
                resourceFilter: this.resourceFilter
            }));
        } catch (e) {
            // Ignore storage quota errors for UI prefs
        }
    },

    init() {
        this._loadUiState();
        const today = this.getTodayLocal();
        // Main COMEBACK dashboard always opens on the actual current local date
        this.selectedDate = today;
        if (!this.historyDate) this.historyDate = today;
        this.ensureTimerTick();

        if (typeof ComebackClock !== 'undefined' && typeof ComebackClock.startMidnightWatcher === 'function') {
            ComebackClock.startMidnightWatcher((info) => {
                this.selectedDate = info.newDate;
                if (typeof showToast === 'function') {
                    showToast(
                        info.reason === 'MIDNIGHT_ROLLOVER'
                            ? `New day detected (${info.newDate}). COMEBACK updated automatically.`
                            : `Timezone updated (${info.newTimezone}). Local dates refreshed.`,
                        'info'
                    );
                }
                this.render();
            });
        }
    },

    getDate() {
        if (!this.selectedDate) this.selectedDate = this.getTodayLocal();
        return this.selectedDate;
    },

    setHistoryDate(dateStr) {
        if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
        const today = this.getTodayLocal();
        this.historyDate = dateStr > today ? today : dateStr;
        this.render();
    },

    jumpHistoryDate(deltaDays) {
        const cur = this.historyDate || this.getTodayLocal();
        const dt = DateUtils.parseDate(cur);
        dt.setDate(dt.getDate() + Number(deltaDays || 0));
        this.setHistoryDate(DateUtils.toDateStr(dt));
    },

    resetToToday() {
        const today = this.getTodayLocal();
        this.selectedDate = today;
        this.historyDate = today;
        this.render();
    },

    switchTab(tabId) {
        if (!this.TABS.some(t => t.id === tabId)) return;
        if (typeof ForgeSecurityGate !== 'undefined' && !ForgeSecurityGate.isComebackUnlocked) {
            ForgeSecurityGate.ensureComebackAccess().then((allowed) => {
                if (allowed) {
                    this.activeTab = tabId;
                    this._editingTaskId = null;
                    this._reschedulingTaskId = null;
                    this._notificationsOpen = false;
                    if (tabId === 'overview' || tabId === 'daily' || tabId === 'planner') {
                        this.selectedDate = this.getTodayLocal();
                    }
                    this._saveUiState();
                    this.render();
                }
            });
            return;
        }
        this.activeTab = tabId;
        this._editingTaskId = null;
        this._reschedulingTaskId = null;
        this._notificationsOpen = false;
        if (tabId === 'overview' || tabId === 'daily' || tabId === 'planner') {
            this.selectedDate = this.getTodayLocal();
        }
        this._saveUiState();
        this.render();
    },

    setDate(dateStr) {
        if (!dateStr) return;
        this.selectedDate = dateStr;
        this._editingTaskId = null;
        this._reschedulingTaskId = null;
        this.render();
    },

    // =========================================================================
    // AUTHENTIC METRICS & PROGRESS CALCULATIONS (Zero Fake Data)
    // =========================================================================
    getMetrics() {
        const today = this.getTodayLocal();
        const clock = this.getClockParts();
        const st = Store.getComebackState();
        const allTopics = ComebackRecovery.getAllCanonicalTopics();
        const totalTopics = allTopics.length;
        const completedTopics = allTopics.filter(t => t.completed).length;
        const pendingTopics = totalTopics - completedTopics;
        const overallPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

        const phase = ComebackRecovery.getPhaseForDate(today);
        const dayType = ComebackRecovery.getDayTypeForDate(today);

        // Current learning stage (first incomplete stage/topic for current phase)
        const nextIncomplete = allTopics.find(t => !t.completed);
        const currentStageLabel = nextIncomplete ? `${nextIncomplete.trackName} · ${nextIncomplete.stageName}` : 'All Roadmap Topics Completed';

        // Study hours from actual COMEBACK sessions + completed dailyBlocks
        const sessions = Array.isArray(st.sessions) ? st.sessions : [];
        let totalSeconds = 0;
        let weekSeconds = 0;
        const nowDt = DateUtils.parseDate(today);
        const weekAgoDt = new Date(nowDt);
        weekAgoDt.setDate(weekAgoDt.getDate() - 6);
        const weekStartStr = DateUtils.toDateStr(weekAgoDt);

        const activeDaysSet = new Set();
        sessions.forEach(s => {
            const sec = Number(s.actualSeconds || 0);
            totalSeconds += sec;
            if (s.dateKey >= weekStartStr && s.dateKey <= today) {
                weekSeconds += sec;
            }
            if (sec > 0 || s.status === 'COMPLETED') {
                activeDaysSet.add(s.dateKey);
            }
        });

        // Include live active timer elapsed DELTA (avoid double-counting already logged session seconds)
        const activeElapsed = this.getActiveTimerElapsedSeconds();
        if (st.activeTimer && activeElapsed > 0) {
            const matchId = st.activeTimer.isChecklistTask
                ? `cb_chk_${st.activeTimer.dateKey}_${st.activeTimer.blockId}`
                : `cb_${st.activeTimer.dateKey}_${st.activeTimer.blockId}`;
            const existingSess = sessions.find(s => s.id === matchId);
            const alreadyCounted = existingSess ? Number(existingSess.actualSeconds || 0) : 0;
            const deltaSec = Math.max(0, activeElapsed - alreadyCounted);
            totalSeconds += deltaSec;
            if (st.activeTimer.dateKey >= weekStartStr && st.activeTimer.dateKey <= today) {
                weekSeconds += deltaSec;
            }
        }

        // Genuine Streak & Weekly Consistency from ComebackActivity (no fake data)
        const actStats = (typeof ComebackActivity !== 'undefined')
            ? ComebackActivity.getStreakAndWeeklyStats(today)
            : { currentStreak: 0, longestStreak: 0, totalActiveDays: 0, weeklyConsistencyPct: 0, weeklyActiveDays: 0, weeklyCompletedTasks: 0, weeklyPlannedTasks: 0, weeklyHours: 0, avgDailyMinutes: 0, dailyBars: [] };

        // Today's completion percentage (combined checklist + study blocks)
        const todayChecklist = (typeof ComebackActivity !== 'undefined') ? ComebackActivity.getChecklistForDate(today) : [];
        const todayDoneChecklist = todayChecklist.filter(t => t.completed).length;
        const tt = COMEBACK_TIMETABLES[dayType] || COMEBACK_TIMETABLES.free;
        const todayStudyBlocks = (tt.blocks || []).filter(b => b.isStudy);
        const todayDoneBlocks = todayStudyBlocks.filter(b => {
            const rec = (st.dailyBlocks || {})[`${today}::${b.id}`];
            return rec && rec.status === 'COMPLETED';
        }).length;
        const todayTotalItems = todayChecklist.length > 0 ? todayChecklist.length : todayStudyBlocks.length;
        const todayDoneItems = todayChecklist.length > 0 ? todayDoneChecklist : todayDoneBlocks;
        const todayCompletionPct = todayTotalItems > 0 ? Math.round((todayDoneItems / todayTotalItems) * 100) : 0;

        // Upcoming deadlines
        const upcomingDeadlines = allTopics
            .filter(t => !t.completed && t.targetDate && t.targetDate >= today)
            .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
            .slice(0, 4);

        const nextMilestone = upcomingDeadlines[0]
            ? `${upcomingDeadlines[0].name} (${upcomingDeadlines[0].targetDate})`
            : (nextIncomplete ? nextIncomplete.name : 'AURA Capstone Complete');

        // 9-Pillar Progress Breakdown (all computed from real saved data, with completed/total counts)
        const calcTrackStats = (filterFn) => {
            const subset = allTopics.filter(filterFn);
            const total = subset.length;
            const completed = subset.filter(t => t.completed).length;
            return { pct: total > 0 ? Math.round((completed / total) * 100) : 0, completed, total };
        };

        const dsaStats = (typeof DSAEngine !== 'undefined' && DSAEngine.getStats) ? DSAEngine.getStats() : { percent: 0, solved: 0, total: 443 };
        const placementDone = (st.placementTasks || []).filter(t => t.status === 'COMPLETED').length + (st.placementMocks || []).length;
        const placementTarget = (typeof COMEBACK_PLACEMENT_TRACKS !== 'undefined' ? COMEBACK_PLACEMENT_TRACKS.length : 10);
        const placementPct = Math.min(100, Math.round((placementDone / placementTarget) * 100));

        const gatePyqAttempted = Object.values(st.gatePyqs || {}).reduce((s, r) => s + Number(r.attempted || 0), 0);
        const gatePlan = calcTrackStats(t => t.trackId === 'gate');
        const gatePyqPct = Math.min(100, Math.round((gatePyqAttempted / COMEBACK_GATE_TOTAL_PYQS) * 100));
        const gatePct = gatePyqAttempted > 0 ? Math.round((gatePlan.pct + gatePyqPct) / 2) : gatePlan.pct;

        const javaS = calcTrackStats(t => t.trackId === 'java');
        const webS = calcTrackStats(t => t.trackId === 'web' && (t.id === 'web_1_1' || t.id === 'web_2_1'));
        const backendS = calcTrackStats(t => t.trackId === 'web' && ['web_3_1', 'web_3_2', 'web_4_1', 'web_5_1', 'web_6_1', 'web_7_1'].includes(t.id));
        const devopsS = calcTrackStats(t => t.trackId === 'web' && ['web_8_1', 'web_9_1', 'web_9_2'].includes(t.id));
        const sdS = calcTrackStats(t => t.trackId === 'sysdesign');
        const aimlS = calcTrackStats(t => t.trackId === 'aiml');

        const pillars = [
            { id: 'java', name: 'Core Java', pct: javaS.pct, completed: javaS.completed, total: javaS.total, icon: '☕', tab: 'java' },
            { id: 'web', name: 'Web Development', pct: webS.pct, completed: webS.completed, total: webS.total, icon: '🌐', tab: 'web' },
            { id: 'backend', name: 'Backend Development', pct: backendS.pct, completed: backendS.completed, total: backendS.total, icon: '⚡', tab: 'backend' },
            { id: 'devops', name: 'DevOps', pct: devopsS.pct, completed: devopsS.completed, total: devopsS.total, icon: '🐳', tab: 'devops' },
            { id: 'sysdesign', name: 'System Design', pct: sdS.pct, completed: sdS.completed, total: sdS.total, icon: '🏗️', tab: 'sysdesign' },
            { id: 'dsa', name: 'DSA (Striver A2Z)', pct: dsaStats.percent || 0, completed: dsaStats.solved || 0, total: dsaStats.total || 443, icon: '🧠', view: 'dsa' },
            { id: 'gate', name: 'GATE 2027', pct: gatePct, completed: gatePlan.completed, total: gatePlan.total, icon: '🎓', tab: 'gate' },
            { id: 'aiml', name: 'AI & ML → AURA', pct: aimlS.pct, completed: aimlS.completed, total: aimlS.total, icon: '🧬', tab: 'aiml' },
            { id: 'placement', name: 'Placement Prep', pct: placementPct, completed: placementDone, total: placementTarget, icon: '🏆', tab: 'placement' }
        ];

        // Authentic intelligence, monthly & recovery stats
        const monthlyStats = (typeof ComebackActivity !== 'undefined' && ComebackActivity.getMonthlyStats)
            ? ComebackActivity.getMonthlyStats(today)
            : { monthPrefix: today.slice(0, 7), monthCompleted: 0, monthPlanned: 0, monthHours: 0, monthActiveDays: 0, monthDaysElapsed: 1, monthConsistencyPct: 0 };
        const recoveryStats = (typeof ComebackIntelligence !== 'undefined' && ComebackIntelligence.getRecoveryProgress)
            ? ComebackIntelligence.getRecoveryProgress(today)
            : { missedDays: 0, trackedDays: 0, totalRecoveryItems: 0, completedRecoveryItems: 0, recoveryPct: 0, plansCount: 0 };
        const primaryMission = (typeof ComebackIntelligence !== 'undefined' && ComebackIntelligence.getPrimaryMission)
            ? ComebackIntelligence.getPrimaryMission(today)
            : null;
        const recommendations = (typeof ComebackIntelligence !== 'undefined' && ComebackIntelligence.getRecommendations)
            ? ComebackIntelligence.getRecommendations(today)
            : [];
        const notifications = (typeof ComebackIntelligence !== 'undefined' && ComebackIntelligence.getNotifications)
            ? ComebackIntelligence.getNotifications(today)
            : [];

        return {
            today,
            clock,
            phase,
            dayType,
            overallPct,
            totalTopics,
            completedTopics,
            pendingTopics,
            currentStageLabel,
            totalHours: Math.round((totalSeconds / 3600) * 10) / 10,
            weekHours: Math.round((weekSeconds / 3600) * 10) / 10,
            streak: actStats.currentStreak,
            longestStreak: actStats.longestStreak,
            totalActiveDays: actStats.totalActiveDays,
            weeklyConsistencyPct: actStats.weeklyConsistencyPct,
            actStats,
            monthlyStats,
            recoveryStats,
            primaryMission,
            recommendations,
            notifications,
            todayCompletionPct,
            todayDoneBlocks: todayDoneItems,
            todayStudyBlocksCount: todayTotalItems,
            todayRemainingTasks: Math.max(0, todayTotalItems - todayDoneItems),
            upcomingDeadlines,
            nextMilestone,
            pillars
        };
    },

    // =========================================================================
    // TOPIC, RESOURCE & CHECKLIST MUTATIONS (Persistent)
    // =========================================================================
    toggleTopic(topicId) {
        const st = Store.getComebackState();
        st.topics = st.topics || {};
        const prev = st.topics[topicId] || {};
        const nextCompleted = !prev.completed;
        st.topics[topicId] = {
            ...prev,
            completed: nextCompleted,
            status: nextCompleted ? 'COMPLETED' : 'NOT_STARTED',
            completedAt: nextCompleted ? new Date().toISOString() : null
        };
        if (typeof ComebackActivity !== 'undefined' && ComebackActivity.syncLinkedTopicToChecklist) {
            ComebackActivity.syncLinkedTopicToChecklist(topicId, nextCompleted);
        }
        Store.setComebackState(st);
        this.render();
    },

    setTopicStatus(topicId, status) {
        const st = Store.getComebackState();
        st.topics = st.topics || {};
        const prev = st.topics[topicId] || {};
        const completed = status === 'COMPLETED';
        st.topics[topicId] = {
            ...prev,
            status,
            completed,
            completedAt: completed ? (prev.completedAt || new Date().toISOString()) : null
        };
        if (typeof ComebackActivity !== 'undefined' && ComebackActivity.syncLinkedTopicToChecklist) {
            ComebackActivity.syncLinkedTopicToChecklist(topicId, completed);
        }
        Store.setComebackState(st);
        this.render();
    },

    saveTopicNotes(topicId, notes) {
        const st = Store.getComebackState();
        st.topics = st.topics || {};
        st.topics[topicId] = { ...(st.topics[topicId] || {}), notes: notes || '' };
        Store.setComebackState(st);
        if (typeof showToast === 'function') showToast('Topic notes saved', 'success');
    },

    setResourceStatus(resId, status) {
        const st = Store.getComebackState();
        st.resources = st.resources || {};
        st.resources[resId] = { ...(st.resources[resId] || {}), status };
        Store.setComebackState(st);
        this.render();
    },

    // =========================================================================
    // REAL STUDY BLOCK TIMERS (Paused Time Excluded)
    // =========================================================================
    getActiveTimerElapsedSeconds() {
        const st = Store.getComebackState();
        const t = st.activeTimer;
        if (!t) return 0;
        let sec = Number(t.accumulatedSeconds || 0);
        if (!t.isPaused && t.startedAtMs) {
            sec += Math.max(0, Math.floor((Date.now() - t.startedAtMs) / 1000));
        }
        return sec;
    },

    ensureTimerTick() {
        if (this._timerInterval) return;
        this._timerInterval = setInterval(() => {
            const liveClock = document.getElementById('cbLiveClockText');
            if (liveClock) {
                const cp = this.getClockParts();
                liveClock.textContent = cp.time12 || cp.time24 || '';
            }
            const st = Store.getComebackState();
            if (!st.activeTimer || st.activeTimer.isPaused) return;
            const clockEl = document.getElementById(`cbTimerClock_${st.activeTimer.dateKey}_${st.activeTimer.blockId}`);
            if (clockEl) {
                clockEl.textContent = this.formatDuration(this.getActiveTimerElapsedSeconds());
            }
            const bannerClock = document.getElementById('cbActiveTimerBannerClock');
            if (bannerClock) {
                bannerClock.textContent = this.formatDuration(this.getActiveTimerElapsedSeconds());
            }
        }, 1000);
    },

    formatDuration(totalSec) {
        const s = Math.max(0, Math.floor(totalSec || 0));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const rem = s % 60;
        const pad = n => String(n).padStart(2, '0');
        return `${pad(h)}:${pad(m)}:${pad(rem)}`;
    },

    startBlockTimer(dateKey, blockId, title = null) {
        const st = Store.getComebackState();
        // Prevent double-starting the exact same already-running timer
        if (st.activeTimer && !st.activeTimer.isChecklistTask && st.activeTimer.dateKey === dateKey && st.activeTimer.blockId === blockId) {
            if (st.activeTimer.isPaused) {
                this.resumeBlockTimer();
            }
            return;
        }
        // If another timer is running, pause it first and save its elapsed seconds
        if (st.activeTimer && (st.activeTimer.blockId !== blockId || st.activeTimer.dateKey !== dateKey)) {
            this.pauseBlockTimer(true);
        }
        const refreshed = Store.getComebackState();
        const key = `${dateKey}::${blockId}`;
        const existingRec = (refreshed.dailyBlocks || {})[key] || {};
        refreshed.activeTimer = {
            dateKey,
            blockId,
            isChecklistTask: false,
            title: title || existingRec.title || blockId,
            startedAtMs: Date.now(),
            accumulatedSeconds: Number(existingRec.actualSeconds || 0),
            pausedSeconds: Number(existingRec.pausedSeconds || 0),
            isPaused: false,
            pausedAtMs: null
        };
        refreshed.dailyBlocks = refreshed.dailyBlocks || {};
        refreshed.dailyBlocks[key] = {
            ...existingRec,
            status: 'IN_PROGRESS',
            startedAt: existingRec.startedAt || new Date().toISOString()
        };
        Store.setComebackState(refreshed);
        this.ensureTimerTick();
        this.render();
    },

    pauseBlockTimer(silent = false) {
        const st = Store.getComebackState();
        const t = st.activeTimer;
        if (!t || t.isPaused) return;
        const added = t.startedAtMs ? Math.max(0, Math.floor((Date.now() - t.startedAtMs) / 1000)) : 0;
        t.accumulatedSeconds = Number(t.accumulatedSeconds || 0) + added;
        t.isPaused = true;
        t.pausedAtMs = Date.now();
        t.startedAtMs = null;

        if (t.isChecklistTask) {
            const list = (typeof ComebackActivity !== 'undefined') ? ComebackActivity.getChecklistForDate(t.dateKey) : [];
            const task = list.find(x => x.id === t.blockId);
            if (task) {
                task.actualSeconds = t.accumulatedSeconds;
                task.pausedSeconds = Number(t.pausedSeconds || 0);
                st.checklist = st.checklist || {};
                st.checklist[t.dateKey] = list;
            }
        } else {
            const key = `${t.dateKey}::${t.blockId}`;
            st.dailyBlocks = st.dailyBlocks || {};
            st.dailyBlocks[key] = { ...(st.dailyBlocks[key] || {}), actualSeconds: t.accumulatedSeconds, status: 'PAUSED' };
        }
        Store.setComebackState(st);
        if (!silent) this.render();
    },

    resumeBlockTimer() {
        const st = Store.getComebackState();
        const t = st.activeTimer;
        if (!t || !t.isPaused) return;
        const pausedAdd = t.pausedAtMs ? Math.max(0, Math.floor((Date.now() - t.pausedAtMs) / 1000)) : 0;
        t.pausedSeconds = Number(t.pausedSeconds || 0) + pausedAdd;
        t.isPaused = false;
        t.pausedAtMs = null;
        t.startedAtMs = Date.now();

        if (t.isChecklistTask) {
            const list = (typeof ComebackActivity !== 'undefined') ? ComebackActivity.getChecklistForDate(t.dateKey) : [];
            const task = list.find(x => x.id === t.blockId);
            if (task) {
                task.pausedSeconds = t.pausedSeconds;
                st.checklist = st.checklist || {};
                st.checklist[t.dateKey] = list;
            }
        } else {
            const key = `${t.dateKey}::${t.blockId}`;
            st.dailyBlocks = st.dailyBlocks || {};
            st.dailyBlocks[key] = { ...(st.dailyBlocks[key] || {}), pausedSeconds: t.pausedSeconds, status: 'IN_PROGRESS' };
        }
        Store.setComebackState(st);
        this.render();
    },

    cancelActiveTimer() {
        const st = Store.getComebackState();
        const t = st.activeTimer;
        if (!t) return;
        if (!t.isChecklistTask) {
            const key = `${t.dateKey}::${t.blockId}`;
            if (st.dailyBlocks && st.dailyBlocks[key] && st.dailyBlocks[key].status === 'IN_PROGRESS') {
                st.dailyBlocks[key].status = st.dailyBlocks[key].actualSeconds > 0 ? 'PAUSED' : 'NOT_STARTED';
            }
        }
        st.activeTimer = null;
        Store.setComebackState(st);
        if (typeof showToast === 'function') showToast('Active timer cancelled (session not saved)', 'info');
        this.render();
    },

    finishBlockTimer(dateKey, blockId, plannedMinutes, title) {
        const st = Store.getComebackState();
        const t = st.activeTimer;
        if (!t || t.isChecklistTask || t.dateKey !== dateKey || t.blockId !== blockId) return;
        const elapsed = this.getActiveTimerElapsedSeconds();
        const paused = Number(t.pausedSeconds || 0);
        st.activeTimer = null;

        const key = `${dateKey}::${blockId}`;
        const prevRec = (st.dailyBlocks || {})[key] || {};
        st.dailyBlocks = st.dailyBlocks || {};
        st.dailyBlocks[key] = {
            ...prevRec,
            status: prevRec.status === 'COMPLETED' ? 'COMPLETED' : 'PAUSED',
            actualSeconds: elapsed,
            pausedSeconds: paused
        };
        Store.setComebackState(st, false);

        const phase = ComebackRecovery.getPhaseForDate(dateKey);
        const dayType = ComebackRecovery.getDayTypeForDate(dateKey);
        Store.logComebackSession({
            id: `cb_${dateKey}_${blockId}`,
            dateKey,
            blockId,
            phaseId: phase.id,
            dayType,
            title: title || t.title || blockId,
            plannedMinutes: Number(plannedMinutes || 0),
            actualSeconds: elapsed,
            pausedSeconds: paused,
            status: 'LOGGED',
            notes: prevRec.notes || '',
            tasks: prevRec.tasks || [],
            startedAt: prevRec.startedAt || new Date(Date.now() - elapsed * 1000).toISOString(),
            completedAt: new Date().toISOString()
        });
        if (typeof showToast === 'function') {
            showToast(`Study duration saved (${this.formatDuration(elapsed)}). Click Complete when finished.`, 'info');
        }
        this.render();
    },

    completeBlock(dateKey, blockId, plannedMinutes, title) {
        const st = Store.getComebackState();
        const key = `${dateKey}::${blockId}`;
        let actualSeconds = Number((st.dailyBlocks || {})[key]?.actualSeconds || 0);
        let pausedSeconds = Number((st.dailyBlocks || {})[key]?.pausedSeconds || 0);

        if (st.activeTimer && st.activeTimer.dateKey === dateKey && st.activeTimer.blockId === blockId) {
            actualSeconds = this.getActiveTimerElapsedSeconds();
            pausedSeconds = Number(st.activeTimer.pausedSeconds || 0);
            st.activeTimer = null;
        }

        const phase = ComebackRecovery.getPhaseForDate(dateKey);
        const dayType = ComebackRecovery.getDayTypeForDate(dateKey);
        const prevRec = (st.dailyBlocks || {})[key] || {};

        st.dailyBlocks = st.dailyBlocks || {};
        st.dailyBlocks[key] = {
            ...prevRec,
            status: 'COMPLETED',
            actualSeconds,
            pausedSeconds,
            phaseId: phase.id,
            dayType,
            completedAt: new Date().toISOString()
        };
        Store.setComebackState(st, false);

        Store.logComebackSession({
            id: `cb_${dateKey}_${blockId}`,
            dateKey,
            blockId,
            phaseId: phase.id,
            dayType,
            title,
            plannedMinutes: Number(plannedMinutes || 0),
            actualSeconds,
            pausedSeconds,
            status: 'COMPLETED',
            notes: prevRec.notes || '',
            tasks: prevRec.tasks || [],
            startedAt: prevRec.startedAt || new Date().toISOString(),
            completedAt: new Date().toISOString()
        });

        // If System Design block, also record daily System Design log
        if (blockId.endsWith('_sd')) {
            const refreshed = Store.getComebackState();
            refreshed.sysDesignLogs = refreshed.sysDesignLogs || {};
            refreshed.sysDesignLogs[dateKey] = {
                minutes: Math.max(Math.round(actualSeconds / 60), plannedMinutes || 45),
                completed: true,
                notes: prevRec.notes || ''
            };
            Store.setComebackState(refreshed);
        }

        if (typeof showToast === 'function') showToast(`Completed: ${title}`, 'success');
        this.render();
    },

    skipBlock(dateKey, blockId) {
        const st = Store.getComebackState();
        if (st.activeTimer && st.activeTimer.dateKey === dateKey && st.activeTimer.blockId === blockId) {
            st.activeTimer = null;
        }
        const key = `${dateKey}::${blockId}`;
        st.dailyBlocks = st.dailyBlocks || {};
        st.dailyBlocks[key] = { ...(st.dailyBlocks[key] || {}), status: 'SKIPPED' };
        Store.setComebackState(st);
        this.render();
    },

    rescheduleBlockToTomorrow(dateKey, blockId, title, plannedMinutes) {
        const dt = DateUtils.parseDate(dateKey);
        dt.setDate(dt.getDate() + 1);
        const tomorrow = DateUtils.toDateStr(dt);
        const st = Store.getComebackState();
        st.scheduleOverrides = st.scheduleOverrides || {};
        st.scheduleOverrides[tomorrow] = st.scheduleOverrides[tomorrow] || [];
        st.scheduleOverrides[tomorrow].push({
            id: `resched_${dateKey}_${blockId}_${Date.now()}`,
            title: `Rescheduled (${dateKey}): ${title}`,
            originalDate: dateKey,
            priority: 'MEDIUM',
            estimatedMinutes: plannedMinutes || 60,
            completed: false
        });
        st.dailyBlocks = st.dailyBlocks || {};
        st.dailyBlocks[`${dateKey}::${blockId}`] = { ...(st.dailyBlocks[`${dateKey}::${blockId}`] || {}), status: 'RESCHEDULED' };
        Store.setComebackState(st);
        if (typeof showToast === 'function') showToast(`Rescheduled to ${tomorrow} (original roadmap unchanged)`, 'info');
        this.render();
    },

    saveBlockNotes(dateKey, blockId, notes) {
        const st = Store.getComebackState();
        const key = `${dateKey}::${blockId}`;
        st.dailyBlocks = st.dailyBlocks || {};
        st.dailyBlocks[key] = { ...(st.dailyBlocks[key] || {}), notes: notes || '' };
        Store.setComebackState(st);
        if (typeof showToast === 'function') showToast('Block notes saved', 'success');
    },

    addBlockSubtask(dateKey, blockId) {
        const input = document.getElementById(`cbSubtaskInput_${dateKey}_${blockId}`);
        const text = (input?.value || '').trim();
        if (!text) return;
        const st = Store.getComebackState();
        const key = `${dateKey}::${blockId}`;
        st.dailyBlocks = st.dailyBlocks || {};
        const rec = st.dailyBlocks[key] || {};
        rec.tasks = Array.isArray(rec.tasks) ? rec.tasks : [];
        rec.tasks.push({ id: `st_${Date.now()}`, text, done: false });
        st.dailyBlocks[key] = rec;
        Store.setComebackState(st);
        this.render();
    },

    toggleBlockSubtask(dateKey, blockId, idx) {
        const st = Store.getComebackState();
        const key = `${dateKey}::${blockId}`;
        const rec = (st.dailyBlocks || {})[key];
        if (!rec || !Array.isArray(rec.tasks) || !rec.tasks[idx]) return;
        rec.tasks[idx].done = !rec.tasks[idx].done;
        Store.setComebackState(st);
        this.render();
    },

    toggleOverrideItem(dateKey, idx) {
        const st = Store.getComebackState();
        const arr = (st.scheduleOverrides || {})[dateKey];
        if (!arr || !arr[idx]) return;
        arr[idx].completed = !arr[idx].completed;
        Store.setComebackState(st);
        this.render();
    },

    // =========================================================================
    // RECOVERY MODAL WORKFLOW
    // =========================================================================
    openRecoveryModal() {
        const plan = ComebackRecovery.analyzeRecovery(this.getDate());
        this._pendingRecoveryPlan = plan;
        let modal = document.getElementById('cbRecoveryModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'cbRecoveryModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        this.renderRecoveryModal();
        modal.classList.add('active');
    },

    closeRecoveryModal() {
        const modal = document.getElementById('cbRecoveryModal');
        if (modal) modal.classList.remove('active');
    },

    toggleRecoveryItemInclude(idx) {
        if (!this._pendingRecoveryPlan) return;
        const item = this._pendingRecoveryPlan.recommendedPlan[idx];
        if (item) item.include = !item.include;
        this.renderRecoveryModal();
    },

    updateRecoveryItemDate(idx, newDate) {
        if (!this._pendingRecoveryPlan || !newDate) return;
        const item = this._pendingRecoveryPlan.recommendedPlan[idx];
        if (item) item.scheduledDate = newDate;
    },

    acceptRecoveryPlan(edited = false) {
        if (!this._pendingRecoveryPlan) return;
        ComebackRecovery.commitRecoveryPlan(this._pendingRecoveryPlan, edited ? 'EDITED' : 'ACCEPTED');
        this.closeRecoveryModal();
        if (typeof showToast === 'function') showToast('Recovery plan saved to Adjusted Schedule (original roadmap preserved)', 'success');
        this.render();
    },

    rejectRecoveryPlan() {
        if (!this._pendingRecoveryPlan) return;
        ComebackRecovery.commitRecoveryPlan(this._pendingRecoveryPlan, 'REJECTED');
        this.closeRecoveryModal();
        if (typeof showToast === 'function') showToast('Recovery plan dismissed', 'info');
        this.render();
    },

    renderRecoveryModal() {
        const modal = document.getElementById('cbRecoveryModal');
        const p = this._pendingRecoveryPlan;
        if (!modal || !p) return;

        modal.innerHTML = `
            <div class="modal-window" style="width: min(840px, 95vw);">
                <div class="modal-header">
                    <div>
                        <span class="wizard-modal-eyebrow">COMEBACK RECOVERY ENGINE</span>
                        <h3 style="margin:2px 0 0 0;color:#fff;">🛡️ Recover My Schedule</h3>
                    </div>
                    <button type="button" class="btn-close-modal" onclick="ComebackEngine.closeRecoveryModal()">×</button>
                </div>
                <div class="modal-body" style="padding: 18px; max-height: 68vh; overflow-y: auto;">
                    <div class="cb-recovery-summary-grid">
                        <div class="cb-rec-stat"><small>Missed Blocks (14d)</small><strong>${p.missedBlocks.length} (${p.totalMissedHours}h)</strong></div>
                        <div class="cb-rec-stat"><small>Overdue Topics</small><strong style="color:#f59e0b;">${p.overdueTopics.length}</strong></div>
                        <div class="cb-rec-stat"><small>Urgent (Next 14d)</small><strong style="color:#2dd4bf;">${p.urgentTopics.length}</strong></div>
                        <div class="cb-rec-stat"><small>Can Postpone (&gt;21d)</small><strong>${p.postponableTopics.length}</strong></div>
                    </div>

                    <div class="cb-impact-banner">
                        <b>Milestone Impact:</b> ${this.escapeHtml(p.milestoneImpact)}
                        <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Fixed commitments (Gym 4:00–5:30 PM, meals, sleep, college) are preserved. Original roadmap dates are never overwritten.</div>
                    </div>

                    <h4 style="margin:14px 0 8px 0;color:#fff;font-size:14px;">Recommended Distributed Recovery Plan (Edit dates or uncheck before accepting)</h4>
                    ${p.recommendedPlan.length === 0 ? `<div class="yt-empty-state">You are completely caught up! No overdue topics or missed blocks.</div>` : `
                        <div class="cb-rec-list">
                            ${p.recommendedPlan.map((it, i) => `
                                <div class="cb-rec-row">
                                    <input type="checkbox" ${it.include ? 'checked' : ''} onchange="ComebackEngine.toggleRecoveryItemInclude(${i})">
                                    <div style="flex:1;min-width:0;">
                                        <div style="font-size:13px;font-weight:700;color:#fff;">${this.escapeHtml(it.title)}</div>
                                        <div style="font-size:11.5px;color:var(--text-muted);">Original: ${it.originalDate} · Priority: <b style="color:var(--gold);">${it.priority}</b> · ~${it.estimatedMinutes}m</div>
                                    </div>
                                    <input type="date" class="form-input" style="width:auto;padding:4px 8px;font-size:12px;" value="${it.scheduledDate}" onchange="ComebackEngine.updateRecoveryItemDate(${i}, this.value)">
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
                <div class="modal-footer" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                    <button type="button" class="action-btn-ghost danger" style="width:auto;" onclick="ComebackEngine.rejectRecoveryPlan()">Reject Plan</button>
                    <div style="display:flex;gap:8px;">
                        <button type="button" class="action-btn-ghost" style="width:auto;" onclick="ComebackEngine.acceptRecoveryPlan(true)">Save Edited Plan</button>
                        <button type="button" class="btn-primary" onclick="ComebackEngine.acceptRecoveryPlan(false)">Accept Recovery Plan ✓</button>
                    </div>
                </div>
            </div>
        `;
    },

    // =========================================================================
    // GATE, SYSTEM DESIGN & PLACEMENT MUTATIONS
    // =========================================================================
    updateGatePyq(subjectId, field, delta) {
        const st = Store.getComebackState();
        st.gatePyqs = st.gatePyqs || {};
        const rec = st.gatePyqs[subjectId] || { attempted: 0, correct: 0, incorrect: 0, revised: false, notes: '' };
        if (field === 'revised') {
            rec.revised = !rec.revised;
        } else {
            rec[field] = Math.max(0, Number(rec[field] || 0) + delta);
            if (field === 'correct' || field === 'incorrect') {
                rec.attempted = Number(rec.correct || 0) + Number(rec.incorrect || 0);
            }
        }
        st.gatePyqs[subjectId] = rec;
        Store.setComebackState(st);
        this.render();
    },

    addGateMock() {
        const title = (document.getElementById('cbGateMockTitle')?.value || '').trim();
        const score = parseFloat(document.getElementById('cbGateMockScore')?.value || '0');
        const maxMarks = parseFloat(document.getElementById('cbGateMockMax')?.value || '100');
        if (!title) return;
        const st = Store.getComebackState();
        st.gateMocks = Array.isArray(st.gateMocks) ? st.gateMocks : [];
        st.gateMocks.unshift({
            id: `gm_${Date.now()}`,
            date: DateUtils.todayIST(),
            title,
            score: isNaN(score) ? 0 : score,
            maxMarks: isNaN(maxMarks) || maxMarks <= 0 ? 100 : maxMarks,
            accuracy: maxMarks > 0 ? Math.round((score / maxMarks) * 100) : 0
        });
        Store.setComebackState(st);
        this.render();
    },

    logSysDesignToday() {
        const today = DateUtils.todayIST();
        const mins = parseInt(document.getElementById('cbSdMinsInput')?.value || '45', 10);
        const notes = (document.getElementById('cbSdNotesInput')?.value || '').trim();
        const st = Store.getComebackState();
        st.sysDesignLogs = st.sysDesignLogs || {};
        st.sysDesignLogs[today] = { minutes: Math.max(1, mins || 45), completed: true, notes };
        Store.setComebackState(st);
        if (typeof showToast === 'function') showToast('Daily System Design commitment logged!', 'success');
        this.render();
    },

    addPlacementTask() {
        const title = (document.getElementById('cbPlTaskTitle')?.value || '').trim();
        const company = document.getElementById('cbPlTaskCompany')?.value || 'Josh Technology Group';
        const trackId = document.getElementById('cbPlTaskTrack')?.value || 'pl_core_java';
        if (!title) return;
        const st = Store.getComebackState();
        st.placementTasks = Array.isArray(st.placementTasks) ? st.placementTasks : [];
        st.placementTasks.unshift({
            id: `pt_${Date.now()}`,
            title,
            company,
            trackId,
            status: 'PENDING',
            date: DateUtils.todayIST()
        });
        Store.setComebackState(st);
        this.render();
    },

    togglePlacementTask(id) {
        const st = Store.getComebackState();
        const t = (st.placementTasks || []).find(x => x.id === id);
        if (t) {
            t.status = t.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
            Store.setComebackState(st);
            this.render();
        }
    },

    addPlacementMock() {
        const company = document.getElementById('cbPlMockCompany')?.value || 'Josh Technology Group';
        const score = parseFloat(document.getElementById('cbPlMockScore')?.value || '0');
        const maxScore = parseFloat(document.getElementById('cbPlMockMax')?.value || '100');
        const feedback = (document.getElementById('cbPlMockFeedback')?.value || '').trim();
        const st = Store.getComebackState();
        st.placementMocks = Array.isArray(st.placementMocks) ? st.placementMocks : [];
        st.placementMocks.unshift({
            id: `pm_${Date.now()}`,
            company,
            date: DateUtils.todayIST(),
            score: isNaN(score) ? 0 : score,
            maxScore: isNaN(maxScore) || maxScore <= 0 ? 100 : maxScore,
            feedback
        });
        Store.setComebackState(st);
        this.render();
    },

    saveJan10Routine() {
        const gym = document.getElementById('cbJan10Gym')?.value || '06:00';
        const colStart = document.getElementById('cbJan10ColStart')?.value || '09:00';
        const colEnd = document.getElementById('cbJan10ColEnd')?.value || '16:00';
        ComebackRecovery.saveJan10Config(gym, colStart, colEnd, true);
        if (typeof showToast === 'function') showToast('Jan 10 routine transition saved', 'success');
        this.render();
    },

    // =========================================================================
    // CHECKLIST & HEATMAP INTERACTIONS
    // =========================================================================
    toggleChecklistTask(dateKey, taskId) {
        if (typeof ComebackActivity !== 'undefined') {
            ComebackActivity.toggleChecklistTask(dateKey, taskId);
        }
        this.render();
    },

    startChecklistTimer(dateKey, taskId) {
        const list = ComebackActivity.getChecklistForDate(dateKey);
        const task = list.find(t => t.id === taskId);
        if (!task) return;
        const st = Store.getComebackState();
        // Prevent double-starting the exact same already-running timer
        if (st.activeTimer && st.activeTimer.isChecklistTask && st.activeTimer.dateKey === dateKey && st.activeTimer.blockId === taskId) {
            if (st.activeTimer.isPaused) {
                this.resumeBlockTimer();
            }
            return;
        }
        if (st.activeTimer && (st.activeTimer.blockId !== taskId || st.activeTimer.dateKey !== dateKey)) {
            this.pauseBlockTimer(true);
        }
        const refreshed = Store.getComebackState();
        refreshed.activeTimer = {
            dateKey,
            blockId: taskId,
            isChecklistTask: true,
            title: task.title,
            startedAtMs: Date.now(),
            accumulatedSeconds: Number(task.actualSeconds || 0),
            pausedSeconds: Number(task.pausedSeconds || 0),
            isPaused: false,
            pausedAtMs: null
        };
        Store.setComebackState(refreshed);
        this.ensureTimerTick();
        this.render();
    },

    addCustomChecklistTask(dateKey) {
        const title = (document.getElementById(`cbNewTaskTitle_${dateKey}`)?.value || '').trim();
        if (!title) {
            if (typeof showToast === 'function') showToast('Please enter a task title', 'warning');
            return;
        }
        const category = document.getElementById(`cbNewTaskCat_${dateKey}`)?.value || 'Custom';
        const priority = document.getElementById(`cbNewTaskPrio_${dateKey}`)?.value || 'MEDIUM';
        const estimatedMinutes = parseInt(document.getElementById(`cbNewTaskMins_${dateKey}`)?.value || '45', 10);
        const scheduledTime = (document.getElementById(`cbNewTaskTime_${dateKey}`)?.value || 'Flexible').trim();
        ComebackActivity.addCustomChecklistTask(dateKey, { title, category, priority, estimatedMinutes, scheduledTime });
        if (typeof showToast === 'function') showToast('Custom task added', 'success');
        this.render();
    },

    startEditChecklistTask(taskId) {
        this._editingTaskId = taskId;
        this._reschedulingTaskId = null;
        this.render();
    },

    cancelEditChecklistTask() {
        this._editingTaskId = null;
        this.render();
    },

    saveEditChecklistTask(dateKey, taskId) {
        const title = (document.getElementById(`cbEditTitle_${taskId}`)?.value || '').trim();
        const category = (document.getElementById(`cbEditCat_${taskId}`)?.value || '').trim();
        const priority = document.getElementById(`cbEditPrio_${taskId}`)?.value || 'MEDIUM';
        const estimatedMinutes = parseInt(document.getElementById(`cbEditMins_${taskId}`)?.value || '45', 10);
        const scheduledTime = (document.getElementById(`cbEditTime_${taskId}`)?.value || '').trim();
        if (!title) {
            if (typeof showToast === 'function') showToast('Task title cannot be empty', 'warning');
            return;
        }
        ComebackActivity.updateChecklistTask(dateKey, taskId, { title, category, priority, estimatedMinutes, scheduledTime });
        this._editingTaskId = null;
        if (typeof showToast === 'function') showToast('Task updated', 'success');
        this.render();
    },

    deleteChecklistTask(dateKey, taskId) {
        if (typeof confirm === 'function' && !confirm('Delete this task from your checklist?')) return;
        ComebackActivity.deleteChecklistTask(dateKey, taskId);
        if (this._editingTaskId === taskId) this._editingTaskId = null;
        if (this._reschedulingTaskId === taskId) this._reschedulingTaskId = null;
        if (typeof showToast === 'function') showToast('Task deleted', 'info');
        this.render();
    },

    openRescheduleChecklistTask(taskId) {
        this._reschedulingTaskId = this._reschedulingTaskId === taskId ? null : taskId;
        this._editingTaskId = null;
        this.render();
    },

    cancelRescheduleChecklistTask() {
        this._reschedulingTaskId = null;
        this.render();
    },

    confirmRescheduleChecklistTask(dateKey, taskId) {
        const targetDate = document.getElementById(`cbReschedDate_${taskId}`)?.value || null;
        if (!targetDate || targetDate === dateKey) {
            if (typeof showToast === 'function') showToast('Choose a different target date', 'warning');
            return;
        }
        ComebackActivity.rescheduleChecklistTask(dateKey, taskId, targetDate);
        this._reschedulingTaskId = null;
        this.render();
    },

    finishChecklistTimer(dateKey, taskId) {
        const st = Store.getComebackState();
        const t = st.activeTimer;
        if (!t || t.dateKey !== dateKey || t.blockId !== taskId) return;
        const elapsed = this.getActiveTimerElapsedSeconds();
        const paused = Number(t.pausedSeconds || 0);
        st.activeTimer = null;

        // Save actual study duration on checklist task WITHOUT auto-completing it
        const list = ComebackActivity.getChecklistForDate(dateKey);
        const task = list.find(x => x.id === taskId);
        if (task) {
            task.actualSeconds = elapsed;
            st.checklist = st.checklist || {};
            st.checklist[dateKey] = list;
        }
        Store.setComebackState(st, false);

        const phase = ComebackRecovery.getPhaseForDate(dateKey);
        const dayType = ComebackRecovery.getDayTypeForDate(dateKey);
        // Deterministic session ID prevents duplicate study sessions
        Store.logComebackSession({
            id: `cb_chk_${dateKey}_${taskId}`,
            dateKey,
            blockId: taskId,
            phaseId: phase.id,
            dayType,
            title: task ? task.title : taskId,
            plannedMinutes: task ? Number(task.estimatedMinutes || 60) : 60,
            actualSeconds: elapsed,
            pausedSeconds: paused,
            status: 'LOGGED',
            notes: task ? (task.notes || '') : '',
            tasks: [],
            startedAt: new Date(Date.now() - elapsed * 1000).toISOString(),
            completedAt: new Date().toISOString()
        });
        if (typeof showToast === 'function') {
            showToast(`Study duration saved (${this.formatDuration(elapsed)}). Check the box when task is complete.`, 'info');
        }
        this.render();
    },

    saveChecklistNote(dateKey, taskId, note) {
        if (typeof ComebackActivity !== 'undefined') {
            ComebackActivity.saveChecklistNote(dateKey, taskId, note);
        }
    },

    rescheduleChecklistTask(dateKey, taskId) {
        if (typeof ComebackActivity !== 'undefined') {
            ComebackActivity.rescheduleChecklistTask(dateKey, taskId);
        }
        this.render();
    },

    changeTaskPriority(dateKey, taskId, priority) {
        if (typeof ComebackActivity !== 'undefined' && ComebackActivity.setChecklistPriority) {
            ComebackActivity.setChecklistPriority(dateKey, taskId, priority);
            if (typeof showToast === 'function') showToast(`Priority set to ${priority}`, 'info');
        }
        this.render();
    },

    toggleTaskLock(dateKey, taskId) {
        if (typeof ComebackActivity !== 'undefined' && ComebackActivity.toggleChecklistLock) {
            const locked = ComebackActivity.toggleChecklistLock(dateKey, taskId);
            if (typeof showToast === 'function') showToast(locked ? 'Task locked (protected from auto-reschedule)' : 'Task unlocked', 'info');
        }
        this.render();
    },

    toggleNotifications() {
        this._notificationsOpen = !this._notificationsOpen;
        this.render();
    },

    handleRecAction(actionType, targetTab, targetView) {
        this._notificationsOpen = false;
        if (actionType === 'recovery') {
            this.openRecoveryModal();
            return;
        }
        if (targetView && typeof App !== 'undefined' && typeof App.switchView === 'function') {
            App.switchView(targetView);
            return;
        }
        if (targetTab) {
            this.switchTab(targetTab);
        }
    },

    openTaskDetails(dateKey, taskId) {
        const list = (typeof ComebackActivity !== 'undefined') ? ComebackActivity.getChecklistForDate(dateKey) : [];
        const task = list.find(t => t.id === taskId);
        if (!task) return;
        this._detailTaskRef = { dateKey, taskId };

        const allTopics = ComebackRecovery.getAllCanonicalTopics();
        const linked = task.linkedTopicId ? allTopics.find(x => x.id === task.linkedTopicId) : null;
        const st = Store.getComebackState();
        const isTimerOn = st.activeTimer && st.activeTimer.dateKey === dateKey && st.activeTimer.blockId === taskId;
        const elapsed = isTimerOn ? this.getActiveTimerElapsedSeconds() : Number(task.actualSeconds || 0);
        const sessions = (st.sessions || []).filter(s => s.blockId === taskId || (s.dateKey === dateKey && s.blockId === task.blockId));

        let modal = document.getElementById('cbTaskDetailModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'cbTaskDetailModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        modal.innerHTML = `
            <div class="modal-window" style="width:min(580px,95vw);">
                <div class="modal-header">
                    <div>
                        <span class="wizard-modal-eyebrow">TASK DETAILS · ${dateKey}</span>
                        <h3 style="margin:2px 0 0 0;color:#fff;">${this.escapeHtml(task.title)}</h3>
                    </div>
                    <button type="button" class="btn-close-modal" onclick="ComebackEngine.closeTaskDetails()">×</button>
                </div>
                <div class="modal-body" style="padding:18px;max-height:66vh;overflow-y:auto;">
                    <div class="cb-detail-chips">
                        <span class="track-chip gold">${this.escapeHtml(task.category)}</span>
                        <span class="track-chip ${task.priority === 'HIGH' ? 'warn' : ''}">${task.priority}</span>
                        <span class="track-chip ${task.completed ? 'teal' : ''}">${task.completed ? 'Completed' : 'Pending'}</span>
                        <span class="track-chip">🕒 ${this.escapeHtml(task.scheduledTime)} (~${task.estimatedMinutes}m)</span>
                        ${task.locked ? `<span class="track-chip" style="border-color:rgba(168,85,247,0.5);color:#d8b4fe;">🔒 Locked</span>` : ''}
                    </div>
                    <div class="cb-detail-grid">
                        <div class="cb-rec-stat"><small>Actual Studied</small><strong>${this.formatDuration(elapsed)}</strong></div>
                        <div class="cb-rec-stat"><small>Paused Time</small><strong>${this.formatDuration(task.pausedSeconds || 0)}</strong></div>
                        <div class="cb-rec-stat"><small>Sessions Logged</small><strong>${sessions.length}</strong></div>
                    </div>
                    ${linked ? `
                        <div class="cb-impact-banner" style="margin-top:12px;">
                            <b>Linked Roadmap Milestone:</b> ${this.escapeHtml(linked.name)}
                            <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">${this.escapeHtml(linked.trackName)} · ${this.escapeHtml(linked.stageName)} · Target ${linked.targetDate} · Status: <b>${linked.completed ? 'Completed' : 'Pending'}</b></div>
                        </div>
                    ` : ''}
                    <div style="margin-top:14px;">
                        <label style="display:block;font-size:11.5px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Notes</label>
                        <textarea id="cbDetailNoteInput" class="form-input" rows="3" placeholder="Add study notes, blockers, or key takeaways...">${this.escapeHtml(task.notes || '')}</textarea>
                    </div>
                </div>
                <div class="modal-footer" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="action-btn-ghost cb-xs" style="width:auto;" onclick="ComebackEngine.toggleChecklistTask('${dateKey}','${this.escapeJs(task.id)}'); ComebackEngine.closeTaskDetails();">${task.completed ? '↩ Mark Incomplete' : '✓ Mark Complete'}</button>
                    <div style="display:flex;gap:8px;">
                        <button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.saveTaskDetailNote('${dateKey}','${this.escapeJs(task.id)}')">Save Notes</button>
                        <button type="button" class="action-btn-ghost cb-xs" style="width:auto;" onclick="ComebackEngine.closeTaskDetails()">Close</button>
                    </div>
                </div>
            </div>
        `;
        modal.classList.add('active');
    },

    saveTaskDetailNote(dateKey, taskId) {
        const val = document.getElementById('cbDetailNoteInput')?.value || '';
        this.saveChecklistNote(dateKey, taskId, val);
        this.closeTaskDetails();
        this.render();
    },

    closeTaskDetails() {
        const modal = document.getElementById('cbTaskDetailModal');
        if (modal) modal.classList.remove('active');
        this._detailTaskRef = null;
    },

    openSettingsModal() {
        const st = Store.getComebackState();
        const prefs = st.preferences || {};
        const clock = this.getClockParts();
        const syncStatus = (typeof SyncEngine !== 'undefined' && typeof SyncEngine.getSyncStatus === 'function')
            ? SyncEngine.getSyncStatus()
            : { status: 'LOCAL', pendingCount: 0, isOnline: true };

        let modal = document.getElementById('cbSettingsModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'cbSettingsModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        modal.innerHTML = `
            <div class="modal-window" style="width:min(520px,95vw);">
                <div class="modal-header">
                    <div>
                        <span class="wizard-modal-eyebrow">COMEBACK 2.0</span>
                        <h3 style="margin:2px 0 0 0;color:#fff;">Command Center Settings</h3>
                    </div>
                    <button type="button" class="btn-close-modal" onclick="document.getElementById('cbSettingsModal').classList.remove('active')">×</button>
                </div>
                <div class="modal-body" style="padding:18px;">
                    <div class="cb-detail-grid" style="margin-bottom:14px;">
                        <div class="cb-rec-stat"><small>Device Timezone</small><strong style="font-size:13px;">${this.escapeHtml(clock.timezone)}</strong></div>
                        <div class="cb-rec-stat"><small>Local Date</small><strong style="font-size:13px;">${clock.dateKey} (W${clock.weekNumber})</strong></div>
                        <div class="cb-rec-stat"><small>Sync State</small><strong style="font-size:13px;">${syncStatus.status} (${syncStatus.pendingCount})</strong></div>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:12px;">
                        <label style="font-size:12.5px;color:var(--text-secondary);">
                            Daily Study Target (Hours)
                            <input type="number" id="cbSetDailyGoalHours" class="form-input" style="margin-top:6px;" min="1" max="16" step="0.5" value="${Number(prefs.dailyGoalHours || 6)}">
                        </label>
                        <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-secondary);cursor:pointer;">
                            <input type="checkbox" id="cbSetShowClock" ${prefs.showLiveClock === false ? '' : 'checked'}>
                            Show live local time in Command Center header
                        </label>
                    </div>
                </div>
                <div class="modal-footer" style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="button" class="action-btn-ghost cb-xs" style="width:auto;" onclick="document.getElementById('cbSettingsModal').classList.remove('active')">Cancel</button>
                    <button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.saveSettings()">Save Settings</button>
                </div>
            </div>
        `;
        modal.classList.add('active');
    },

    saveSettings() {
        const goal = Math.min(16, Math.max(1, parseFloat(document.getElementById('cbSetDailyGoalHours')?.value || '6') || 6));
        const showLiveClock = Boolean(document.getElementById('cbSetShowClock')?.checked);
        const st = Store.getComebackState();
        st.preferences = { ...(st.preferences || {}), dailyGoalHours: goal, showLiveClock };
        Store.setComebackState(st);
        const modal = document.getElementById('cbSettingsModal');
        if (modal) modal.classList.remove('active');
        if (typeof showToast === 'function') showToast('COMEBACK settings saved', 'success');
        this.render();
    },

    selectHeatmapDate(dateStr) {
        this.selectedHeatmapDate = this.selectedHeatmapDate === dateStr ? null : dateStr;
        this.render();
    },

    hoverHeatmapCell(dateStr, completed, planned, studySec, level) {
        const tip = document.getElementById('cbHeatmapTooltip');
        if (!tip) return;
        const hrs = Math.floor(studySec / 3600);
        const mins = Math.round((studySec % 3600) / 60);
        const timeText = studySec > 0
            ? `${hrs > 0 ? `${hrs} hour${hrs > 1 ? 's' : ''} ` : ''}${mins} minute${mins !== 1 ? 's' : ''} studied`
            : '0 minutes studied';
        tip.innerHTML = `
            <span><b>${DateUtils.formatDateLong(dateStr)}</b> · ${completed} task${completed !== 1 ? 's' : ''} completed · ${planned} tasks planned · ${timeText}</span>
            <span class="track-chip gold">Level ${level}</span>
        `;
    },

    // =========================================================================
    // MAIN RENDERER & 11 TAB VIEWS
    // =========================================================================
    render() {
        const container = document.getElementById('view-comeback');
        if (!container) return;
        if (typeof ForgeSecurityGate !== 'undefined' && !ForgeSecurityGate.isComebackUnlocked) {
            // Preserve state completely — do not render private COMEBACK content while locked
            return;
        }

        const m = this.getMetrics();
        const st = Store.getComebackState();
        const jan10 = ComebackRecovery.getJan10Status(m.today);

        const jan10Banner = jan10.needsAttention ? `
            <div class="cb-jan10-banner">
                <div>
                    <b>⏰ Scheduled Routine Transition (From Jan 10, 2027)</b>
                    <p style="margin:3px 0 0 0;font-size:12.5px;color:var(--text-secondary);">
                        Gym moves to <b>6:00 AM</b> and College moves to <b>9:00 AM</b>. Detailed 6th-semester college timetable is pending — keeping current night-owl schedule until you configure actual college hours.
                    </p>
                </div>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <input type="time" id="cbJan10Gym" class="form-input" style="width:auto;padding:4px 8px;font-size:12px;" value="${jan10.config.gymTime || '06:00'}" title="Gym Time">
                    <input type="time" id="cbJan10ColStart" class="form-input" style="width:auto;padding:4px 8px;font-size:12px;" value="${jan10.config.collegeStart || '09:00'}" title="College Start">
                    <input type="time" id="cbJan10ColEnd" class="form-input" style="width:auto;padding:4px 8px;font-size:12px;" value="${jan10.config.collegeEnd || '16:00'}" title="College End">
                    <button type="button" class="btn-primary" style="padding:6px 12px;font-size:12px;" onclick="ComebackEngine.saveJan10Routine()">Save College Hours</button>
                </div>
            </div>
        ` : '';

        const activeTimerBanner = st.activeTimer ? `
            <div class="cb-active-timer-bar">
                <span>⏱️ Active Study: <b>${this.escapeHtml(st.activeTimer.title || st.activeTimer.blockId)}</b> (${st.activeTimer.dateKey})</span>
                <span id="cbActiveTimerBannerClock" class="cb-timer-clock">${this.formatDuration(this.getActiveTimerElapsedSeconds())}</span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${st.activeTimer.isPaused
                        ? `<button type="button" class="btn-primary" style="padding:4px 10px;font-size:11.5px;" onclick="ComebackEngine.resumeBlockTimer()">▶ Resume</button>`
                        : `<button type="button" class="action-btn-ghost" style="width:auto;padding:4px 10px;font-size:11.5px;" onclick="ComebackEngine.pauseBlockTimer()">⏸ Pause</button>`
                    }
                    <button type="button" class="action-btn-ghost danger" style="width:auto;padding:4px 10px;font-size:11.5px;" onclick="ComebackEngine.cancelActiveTimer()">✕ Cancel</button>
                    <button type="button" class="action-btn-ghost" style="width:auto;padding:4px 10px;font-size:11.5px;" onclick="ComebackEngine.switchTab('daily')">Open Block →</button>
                </div>
            </div>
        ` : '';

        // Surface offline / sync errors transparently while keeping local data safe
        let syncBanner = '';
        if (typeof SyncEngine !== 'undefined' && typeof SyncEngine.getSyncStatus === 'function') {
            const syncInfo = SyncEngine.getSyncStatus();
            if (!syncInfo.isOnline || syncInfo.status === 'OFFLINE') {
                syncBanner = `<div class="cb-impact-banner" style="border-color:rgba(245,158,11,0.45);"><b>Offline Mode:</b> Changes are saved locally and queued (${syncInfo.pendingCount} pending) for automatic sync when you reconnect.</div>`;
            } else if (syncInfo.status === 'ERROR') {
                syncBanner = `<div class="cb-impact-banner" style="border-color:rgba(239,68,68,0.45);"><b>Cloud Sync Issue:</b> Supabase sync encountered an error. Your local changes are preserved (${syncInfo.pendingCount} queued).</div>`;
            }
        }

        let tabContent = '';
        if (this.activeTab === 'overview') tabContent = this.renderOverview(m);
        else if (this.activeTab === 'daily') tabContent = this.renderDailyCommand();
        else if (this.activeTab === 'planner') tabContent = this.renderPlannerTab(m);
        else if (this.activeTab === 'history') tabContent = this.renderHistoryTab(m);
        else if (this.activeTab === 'roadmap') tabContent = this.renderMasterRoadmap();
        else if (this.activeTab === 'gate') tabContent = this.renderGateTab();
        else if (this.activeTab === 'placement') tabContent = this.renderPlacementTab();
        else if (this.activeTab === 'java') tabContent = this.renderStageRoadmapTab(COMEBACK_JAVA_STAGES, 'Core Java — Zero to Placement (8 Stages)', 'Target: March 2027 campus placements — Josh Technology Group & Three Meadows Software Pvt. Ltd.');
        else if (this.activeTab === 'web') tabContent = this.renderWebOnlyTab();
        else if (this.activeTab === 'backend') tabContent = this.renderBackendTab();
        else if (this.activeTab === 'devops') tabContent = this.renderDevopsTab();
        else if (this.activeTab === 'sysdesign') tabContent = this.renderSysDesignTab();
        else if (this.activeTab === 'aiml') tabContent = this.renderAiMlTab();
        else if (this.activeTab === 'resources') tabContent = this.renderResourcesTab();
        else if (this.activeTab === 'analytics') tabContent = this.renderAnalyticsTab(m);

        const showClock = st.preferences?.showLiveClock !== false;
        const notifCount = (m.notifications || []).length;

        container.innerHTML = `
            <div class="cb-topbar-2">
                <div class="cb-topbar-left">
                    <div class="cb-greeting-line">
                        <span class="cb-greeting-tag">${this.escapeHtml(m.clock.greeting || 'WELCOME BACK')}</span>
                        <span class="cb-date-pill">📅 ${this.escapeHtml(m.clock.formattedDate || m.today)} · W${m.clock.weekNumber || 1}</span>
                        ${showClock && m.clock.time12 ? `<span class="cb-clock-pill">🕒 <span id="cbLiveClockText">${this.escapeHtml(m.clock.time12)}</span></span>` : ''}
                    </div>
                    <div class="cb-title-row">
                        <h2 class="cb-main-title">COMEBACK</h2>
                        <span class="cb-phase-badge">${m.phase.code} · ${this.escapeHtml(m.phase.subLabel)}</span>
                    </div>
                </div>
                <div class="cb-topbar-right">
                    <div class="cb-mini-stat-pill is-emerald" title="Today's Progress">
                        <span>✓</span> <b>${m.todayCompletionPct}%</b>
                    </div>
                    <div class="cb-mini-stat-pill is-gold" title="Current Streak">
                        <span>🔥</span> <b>${m.streak}d</b>
                    </div>
                    <div class="cb-notif-wrap">
                        <button type="button" class="cb-icon-btn" onclick="ComebackEngine.toggleNotifications()" title="Notifications" aria-label="Notifications">
                            🔔${notifCount > 0 ? `<span class="cb-notif-badge">${notifCount}</span>` : ''}
                        </button>
                        ${this._notificationsOpen ? `
                            <div class="cb-notif-popover">
                                <div class="cb-notif-head">
                                    <b>Alerts & Reminders</b>
                                    <button type="button" class="cb-xs action-btn-ghost" style="width:auto;" onclick="ComebackEngine.toggleNotifications()">Close</button>
                                </div>
                                ${notifCount === 0 ? `<div class="cb-notif-empty">All clear — no urgent alerts right now.</div>` : m.notifications.map(n => `
                                    <button type="button" class="cb-notif-item" onclick="ComebackEngine.handleRecAction('${n.actionType || ''}','${n.tab || ''}','')">
                                        <span class="cb-notif-ico">${n.icon}</span>
                                        <span style="text-align:left;min-width:0;">
                                            <b>${this.escapeHtml(n.title)}</b>
                                            <small>${this.escapeHtml(n.detail)}</small>
                                        </span>
                                    </button>
                                `).join('')}
                            </div>
                        ` : ''}
                    </div>
                    <button type="button" class="cb-icon-btn" onclick="ComebackEngine.openSettingsModal()" title="COMEBACK Settings" aria-label="Settings">⚙️</button>
                </div>
            </div>

            ${syncBanner}
            ${jan10Banner}
            ${activeTimerBanner}

            <div class="cb-tabs-nav" role="tablist">
                ${this.TABS.map(t => `
                    <button type="button" class="cb-tab-btn ${this.activeTab === t.id ? 'active' : ''}" onclick="ComebackEngine.switchTab('${t.id}')">
                        <span>${t.icon}</span>
                        <span>${t.label}</span>
                    </button>
                `).join('')}
            </div>

            <div class="cb-tab-body cb-fade-in">
                ${tabContent}
            </div>
        `;
    },

    renderRecommendationsPanel(recs) {
        const list = Array.isArray(recs) ? recs : [];
        return `
            <div class="cb-section-card cb-recs-card">
                <div class="cb-section-head">
                    <div>
                        <span class="cb-eyebrow" style="color:#d8b4fe;">INTELLIGENT PRIORITY ENGINE</span>
                        <h3 style="margin-top:2px;">FORGE RECOMMENDS</h3>
                    </div>
                    <span>Based strictly on your saved records</span>
                </div>
                <div class="cb-recs-grid">
                    ${list.map(r => `
                        <div class="cb-rec-item sev-${r.severity || 'medium'}">
                            <div class="cb-rec-item-top">
                                <span class="cb-rec-ico">${r.icon || '⚡'}</span>
                                <div style="flex:1;min-width:0;">
                                    <div class="cb-rec-title">${this.escapeHtml(r.title)}</div>
                                    <div class="cb-rec-reason">${this.escapeHtml(r.reason)}</div>
                                </div>
                            </div>
                            <button type="button" class="action-btn-ghost cb-xs cb-rec-btn" style="width:auto;" onclick="ComebackEngine.handleRecAction('${r.actionType || ''}','${r.targetTab || ''}','${r.targetView || ''}')">
                                ${this.escapeHtml(r.actionLabel || 'Open')} →
                            </button>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    },

    renderOverview(m) {
        const pm = m.primaryMission;
        const rec = m.recoveryStats || { missedDays: 0, trackedDays: 0, totalRecoveryItems: 0, completedRecoveryItems: 0, recoveryPct: 0 };
        const mo = m.monthlyStats || { monthPrefix: m.today.slice(0, 7), monthCompleted: 0, monthActiveDays: 0, monthDaysElapsed: 1, monthConsistencyPct: 0, monthHours: 0 };
        const dailyGoalH = Number(Store.getComebackState().preferences?.dailyGoalHours || 6);

        return `
            <div class="cb-hero-2">
                <div class="cb-hero-2-main">
                    <span class="cb-eyebrow">COMMAND CENTER · ${this.escapeHtml(m.clock.weekday || '').toUpperCase()}</span>
                    <h1 class="cb-hero-headline">YOUR COMEBACK STARTS TODAY.</h1>
                    <p class="cb-hero-mission">
                        ${pm
                            ? `${pm.allTodayDone ? '✅ All today’s tasks done! Next up:' : '🎯 Primary Mission:'} <b>${this.escapeHtml(pm.title)}</b> <span class="track-chip gold" style="margin-left:6px;">${this.escapeHtml(pm.category || 'Study')}</span>`
                            : 'Complete one focused task today to launch your streak.'}
                    </p>
                    <div class="cb-hero-cta-row">
                        <button type="button" class="btn-primary cb-btn-glow" onclick="ComebackEngine.switchTab('daily')">▶ Start Today's Comeback</button>
                        <button type="button" class="action-btn-ghost cb-btn-recover" onclick="ComebackEngine.openRecoveryModal()">🛡️ Recover Schedule</button>
                        <button type="button" class="action-btn-ghost" style="width:auto;" onclick="ComebackEngine.switchTab('planner')">🧭 Intelligent Planner</button>
                    </div>
                </div>
                <div class="cb-hero-2-stats">
                    <div class="cb-hero-progress-wrap">
                        <div class="cb-hero-progress-meta">
                            <span>Today's Completion</span>
                            <b style="color:${m.todayCompletionPct >= 100 ? '#10b981' : 'var(--gold)'};">${m.todayCompletionPct}%</b>
                        </div>
                        <div class="cb-hero-bar"><div class="cb-hero-bar-fill" style="width:${m.todayCompletionPct}%"></div></div>
                    </div>
                    <div class="cb-hero-mini-grid">
                        <div><small>Remaining</small><strong>${m.todayRemainingTasks}</strong></div>
                        <div><small>Next Deadline</small><strong style="font-size:12px;">${m.upcomingDeadlines[0]?.targetDate || '—'}</strong></div>
                        <div><small>Daily Goal</small><strong>${dailyGoalH}h</strong></div>
                    </div>
                </div>
            </div>

            <div class="cb-kpi-grid">
                <div class="cb-kpi-card highlight">
                    <small>Overall Roadmap Progress</small>
                    <strong>${m.overallPct}%</strong>
                    <div class="track-mini-progress" style="margin-top:4px;"><div class="track-mini-fill" style="width:${m.overallPct}%"></div></div>
                    <span>${m.completedTopics} completed · ${m.pendingTopics} pending</span>
                </div>
                <div class="cb-kpi-card is-emerald">
                    <small>Today's Completion</small>
                    <strong>${m.todayCompletionPct}%</strong>
                    <span>${m.todayDoneBlocks}/${m.todayStudyBlocksCount} tasks (${m.dayType})</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Current Study Hours</small>
                    <strong>${m.totalHours}h total</strong>
                    <span>${m.weekHours}h this week · ${mo.monthHours}h this month</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Weekly Consistency</small>
                    <strong>${m.weeklyConsistencyPct}%</strong>
                    <span>${m.actStats.weeklyActiveDays}/7 active · ${mo.monthConsistencyPct}% monthly</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Current Streak</small>
                    <strong>${m.streak}d streak</strong>
                    <span>Best ${m.longestStreak}d · ${m.totalActiveDays} active days</span>
                </div>
                <div class="cb-kpi-card is-purple">
                    <small>Next Milestone</small>
                    <strong style="font-size:13.5px;line-height:1.3;">${this.escapeHtml(m.nextMilestone)}</strong>
                    <span>Stage: ${this.escapeHtml(m.currentStageLabel)}</span>
                </div>
            </div>

            ${this.renderRecommendationsPanel(m.recommendations)}

            <div class="cb-section-card cb-recovery-status-card">
                <div class="cb-section-head">
                    <div>
                        <h3>Streak & Recovery Health</h3>
                        <span>Realistic tracking — missed days are never auto-completed</span>
                    </div>
                    <button type="button" class="action-btn-ghost cb-xs cb-btn-recover" onclick="ComebackEngine.openRecoveryModal()">Open Recovery Engine →</button>
                </div>
                <div class="cb-heatmap-stats-row" style="margin-bottom:10px;">
                    <div class="cb-hm-stat"><small>Current Streak</small><strong>${m.streak} days</strong></div>
                    <div class="cb-hm-stat"><small>Longest Streak</small><strong>${m.longestStreak} days</strong></div>
                    <div class="cb-hm-stat"><small>Monthly Consistency</small><strong>${mo.monthConsistencyPct}%</strong></div>
                    <div class="cb-hm-stat"><small>Missed Days (14d)</small><strong style="color:${rec.missedDays > 0 ? '#f59e0b' : '#10b981'};">${rec.missedDays}</strong></div>
                    <div class="cb-hm-stat"><small>Recovery Progress</small><strong style="color:#d8b4fe;">${rec.recoveryPct}%</strong></div>
                </div>
                <div class="track-mini-progress"><div class="track-mini-fill is-purple" style="width:${rec.recoveryPct}%"></div></div>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">
                    ${rec.totalRecoveryItems > 0
                        ? `${rec.completedRecoveryItems} of ${rec.totalRecoveryItems} scheduled recovery task(s) completed.`
                        : 'No recovery buffer items queued right now. Stay consistent one day at a time.'}
                </div>
            </div>

            ${this.renderChecklistSection(m.today)}

            ${this.renderHeatmapAndWeeklySection(m)}

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>9-Pillar Progress Overview</h3>
                    <span>Computed directly from saved progress (no synthetic metrics)</span>
                </div>
                <div class="cb-pillars-grid">
                    ${m.pillars.map(p => `
                        <div class="cb-pillar-card" onclick="${p.tab ? `ComebackEngine.switchTab('${p.tab}')` : `App.switchView('${p.view}')`}">
                            <div class="cb-pillar-top">
                                <span>${p.icon} ${p.name}</span>
                                <b>${p.pct}%</b>
                            </div>
                            <div class="track-mini-progress"><div class="track-mini-fill" style="width:${p.pct}%"></div></div>
                            <div class="cb-pillar-sub">
                                <span>${p.completed} completed</span>
                                <span>${p.total} total</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Upcoming Deadlines</h3>
                    <span>GATE 2027: ${COMEBACK_META.gateExamDates.label}</span>
                </div>
                ${m.upcomingDeadlines.length === 0 ? `<div class="yt-empty-state">No pending deadlines.</div>` : `
                    <div class="cb-deadlines-list">
                        ${m.upcomingDeadlines.map(d => `
                            <div class="cb-deadline-row">
                                <div>
                                    <b>${this.escapeHtml(d.name)}</b>
                                    <div style="font-size:11.5px;color:var(--text-muted);">${this.escapeHtml(d.trackName)} · ${this.escapeHtml(d.stageName)}</div>
                                </div>
                                <span class="track-chip gold">Due ${d.targetDate}</span>
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>
        `;
    },

    renderPlannerTab(m) {
        if (typeof ComebackIntelligence === 'undefined') return `<div class="yt-empty-state">Intelligent Planner unavailable.</div>`;
        const pl = ComebackIntelligence.getUnifiedPlanner(m.today);
        return `
            ${this.renderRecommendationsPanel(m.recommendations)}

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Upcoming Examinations & Key Windows</h3>
                    <span>Auto-prioritized by live date proximity</span>
                </div>
                <div class="cb-pillars-grid">
                    ${pl.exams.map(ex => `
                        <div class="cb-pillar-card" style="border-color:${ex.urgency === 'CRITICAL' ? 'rgba(248,113,113,0.5)' : 'rgba(168,85,247,0.4)'};">
                            <div class="cb-pillar-top">
                                <span>${ex.id.includes('gate') ? '🎓' : '🏆'} ${this.escapeHtml(ex.name)}</span>
                                <b style="color:${ex.urgency === 'CRITICAL' ? '#f87171' : '#d8b4fe'};">${ex.daysLeft >= 0 ? `${ex.daysLeft}d` : 'Active'}</b>
                            </div>
                            <div style="font-size:12px;color:var(--text-secondary);margin-top:6px;">${this.escapeHtml(ex.label)}</div>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Today's Prioritized Queue (${pl.today})</h3>
                    <span>${pl.pendingTasks.length} pending · locked & urgent items prioritized</span>
                </div>
                <div class="cb-deadlines-list">
                    ${pl.prioritizedToday.length === 0 ? `<div class="yt-empty-state">No tasks scheduled today.</div>` : pl.prioritizedToday.map(t => `
                        <div class="cb-deadline-row ${t.completed ? 'is-dim' : ''}">
                            <div style="min-width:0;flex:1;">
                                <b>${t.locked ? '🔒 ' : ''}${this.escapeHtml(t.title)}</b>
                                <div style="font-size:11.5px;color:var(--text-muted);">${this.escapeHtml(t.category)} · ${this.escapeHtml(t.scheduledTime)} · ~${t.estimatedMinutes}m · Source: ${t.source}</div>
                            </div>
                            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                                <span class="track-chip ${t.priority === 'HIGH' ? 'warn' : 'gold'}">${t.priority}</span>
                                <span class="track-chip ${t.completed ? 'teal' : ''}">${t.completed ? 'Done' : `Score ${t.priorityScore}`}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
                ${pl.forgeTasks.length > 0 ? `
                    <div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08);">
                        <b style="font-size:12.5px;color:var(--gold);">Unified FORGE Daily Tasks (${pl.forgeTasks.length})</b>
                        <div class="cb-deadlines-list" style="margin-top:8px;">
                            ${pl.forgeTasks.map(ft => `
                                <div class="cb-deadline-row">
                                    <span><b>${ft.locked ? '🔒 ' : ''}${this.escapeHtml(ft.title)}</b> <small style="color:var(--text-muted);">(${this.escapeHtml(ft.category)} · ${this.escapeHtml(ft.scheduledTime)})</small></span>
                                    <span class="track-chip ${ft.completed ? 'teal' : ''}">${ft.completed ? 'Completed' : 'Pending'}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Upcoming 7-Day Schedule</h3>
                    <span>Timetable + recovery buffers + roadmap target dates</span>
                </div>
                <div style="overflow-x:auto;">
                    <table class="internship-table">
                        <thead><tr><th>Date</th><th>Phase</th><th>Day Type</th><th>Study Blocks</th><th>Buffer Tasks</th><th>Due Topics</th></tr></thead>
                        <tbody>
                            ${pl.upcomingSchedule.map(day => `
                                <tr>
                                    <td><b>${this.escapeHtml(day.label)}</b> <small style="color:var(--text-muted);">(${day.date})</small></td>
                                    <td>${day.phaseCode}</td>
                                    <td>${day.dayType}</td>
                                    <td>${day.studyBlocks}</td>
                                    <td>${day.bufferTasks}</td>
                                    <td>${day.dueTopics.length > 0 ? day.dueTopics.map(dt => this.escapeHtml(dt.name)).join(', ') : '—'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="cb-two-col-grid">
                <div class="cb-section-card">
                    <div class="cb-section-head">
                        <h3>Overdue Roadmap Topics (${pl.overdueTopics.length})</h3>
                        <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.openRecoveryModal()">Recover →</button>
                    </div>
                    ${pl.overdueTopics.length === 0 ? `<div class="yt-empty-state">Zero overdue roadmap topics!</div>` : `
                        <div class="cb-deadlines-list">
                            ${pl.overdueTopics.slice(0, 8).map(t => `
                                <div class="cb-deadline-row">
                                    <div><b>${this.escapeHtml(t.name)}</b><div style="font-size:11px;color:var(--text-muted);">${this.escapeHtml(t.trackName)}</div></div>
                                    <span class="track-chip warn">Due ${t.targetDate}</span>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
                <div class="cb-section-card">
                    <div class="cb-section-head"><h3>Upcoming Milestones</h3></div>
                    ${pl.upcomingMilestones.length === 0 ? `<div class="yt-empty-state">No upcoming milestones.</div>` : `
                        <div class="cb-deadlines-list">
                            ${pl.upcomingMilestones.map(t => `
                                <div class="cb-deadline-row">
                                    <div><b>${this.escapeHtml(t.name)}</b><div style="font-size:11px;color:var(--text-muted);">${this.escapeHtml(t.trackName)}</div></div>
                                    <span class="track-chip" style="border-color:rgba(168,85,247,0.45);color:#d8b4fe;">${t.targetDate}</span>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
            </div>
        `;
    },

    renderHistoryTab(m) {
        const hd = this.historyDate || m.today;
        const detail = (typeof ComebackActivity !== 'undefined') ? ComebackActivity.getDayDetail(hd) : null;
        return `
            <div class="cb-section-card">
                <div class="cb-section-head">
                    <div>
                        <h3>Historical Activity Explorer</h3>
                        <span>Browse past records without altering Today's live Command Center (${m.today})</span>
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                        <button type="button" class="action-btn-ghost cb-xs" style="width:auto;" onclick="ComebackEngine.jumpHistoryDate(-1)">← Prev</button>
                        <input type="date" class="form-input" style="width:auto;padding:5px 10px;font-size:12.5px;" max="${m.today}" value="${hd}" onchange="ComebackEngine.setHistoryDate(this.value)">
                        <button type="button" class="action-btn-ghost cb-xs" style="width:auto;" onclick="ComebackEngine.jumpHistoryDate(1)" ${hd >= m.today ? 'disabled' : ''}>Next →</button>
                        <button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.resetToToday()">Today</button>
                    </div>
                </div>
                ${detail ? `
                    <div class="cb-heatmap-stats-row">
                        <div class="cb-hm-stat"><small>Date</small><strong style="font-size:14px;">${detail.date}</strong></div>
                        <div class="cb-hm-stat"><small>Completed</small><strong style="color:#10b981;">${detail.completedCount}</strong></div>
                        <div class="cb-hm-stat"><small>Study Time</small><strong>${this.formatDuration(detail.studySeconds)}</strong></div>
                        <div class="cb-hm-stat"><small>Activity Level</small><strong style="color:#d8b4fe;">Level ${detail.level}</strong></div>
                    </div>
                    <div class="cb-two-col-grid">
                        <div>
                            <b style="color:#10b981;">Completed Activity (${detail.completedItems.length})</b>
                            <ul style="margin:6px 0 0 18px;color:var(--text-secondary);font-size:12.5px;">
                                ${detail.completedItems.map(it => `<li>${this.escapeHtml(it.title)} <small style="color:var(--text-muted);">(${this.escapeHtml(it.type)})</small></li>`).join('') || '<li>No completed items recorded.</li>'}
                            </ul>
                        </div>
                        <div>
                            <b style="color:var(--gold);">Timed Sessions (${detail.sessions.length})</b>
                            <ul style="margin:6px 0 0 18px;color:var(--text-secondary);font-size:12.5px;">
                                ${detail.sessions.map(s => `<li>${this.escapeHtml(s.title)} — ${this.formatDuration(s.actualSeconds)}</li>`).join('') || '<li>No timed sessions recorded.</li>'}
                            </ul>
                        </div>
                    </div>
                ` : `<div class="yt-empty-state">Future dates do not have historical activity.</div>`}
            </div>
            ${hd >= (COMEBACK_META?.startDate || '2026-12-19') ? this.renderChecklistSection(hd) : ''}
        `;
    },

    renderChecklistSection(dateStr) {
        if (typeof ComebackActivity === 'undefined') return '';
        const list = ComebackActivity.getChecklistForDate(dateStr);
        const st = Store.getComebackState();
        const completedCount = list.filter(t => t.completed).length;
        const totalCount = list.length;
        const remainingCount = totalCount - completedCount;
        const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
        const overdueTopics = (typeof ComebackRecovery !== 'undefined')
            ? ComebackRecovery.getAllCanonicalTopics().filter(t => !t.completed && t.targetDate && t.targetDate < dateStr).length
            : 0;
        const plannedMin = list.reduce((s, t) => s + Number(t.estimatedMinutes || 0), 0);
        const actualSec = list.reduce((s, t) => {
            const isTimerOn = st.activeTimer && st.activeTimer.dateKey === dateStr && st.activeTimer.blockId === t.id;
            return s + (isTimerOn ? this.getActiveTimerElapsedSeconds() : Number(t.actualSeconds || 0));
        }, 0);

        return `
            <div class="cb-section-card">
                <div class="cb-section-head">
                    <div>
                        <h3>TODAY'S COMEBACK CHECKLIST</h3>
                        <span style="display:block;margin-top:2px;">Complete your commitments. One task at a time.</span>
                    </div>
                    <span class="track-chip gold">${dateStr}</span>
                </div>

                <div class="cb-checklist-progress-box">
                    <div class="cb-checklist-progress-top">
                        <b>TODAY'S PROGRESS: ${completedCount} / ${totalCount} Tasks Completed</b>
                        <b style="color:var(--gold);">${pct}% Complete</b>
                    </div>
                    <div class="track-mini-progress"><div class="track-mini-fill" style="width:${pct}%"></div></div>
                    <div class="cb-checklist-metrics-strip">
                        <span>✅ Completed: <b>${completedCount}</b></span>
                        <span>⏳ Remaining: <b>${remainingCount}</b></span>
                        <span>⚠️ Overdue Roadmap: <b>${overdueTopics}</b></span>
                        <span>🕒 Planned: <b>${Math.round(plannedMin / 60 * 10) / 10}h</b></span>
                        <span>⏱️ Actual Studied: <b>${this.formatDuration(actualSec)}</b></span>
                    </div>
                </div>

                <div class="cb-checklist-add-bar">
                    <input type="text" id="cbNewTaskTitle_${dateStr}" class="form-input" style="flex:2;min-width:180px;padding:6px 10px;font-size:12.5px;" placeholder="Add custom task for ${dateStr}...">
                    <input type="text" id="cbNewTaskCat_${dateStr}" class="form-input" style="width:115px;padding:6px 8px;font-size:12px;" value="Custom" placeholder="Category">
                    <select id="cbNewTaskPrio_${dateStr}" class="form-input" style="width:95px;padding:6px 6px;font-size:12px;">
                        <option value="HIGH">HIGH</option>
                        <option value="MEDIUM" selected>MEDIUM</option>
                        <option value="LOW">LOW</option>
                    </select>
                    <input type="number" id="cbNewTaskMins_${dateStr}" class="form-input" style="width:74px;padding:6px 6px;font-size:12px;" value="45" min="5" max="480" title="Estimated minutes">
                    <input type="text" id="cbNewTaskTime_${dateStr}" class="form-input" style="width:115px;padding:6px 8px;font-size:12px;" value="Flexible" placeholder="Time slot">
                    <button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.addCustomChecklistTask('${dateStr}')">＋ Add Task</button>
                </div>

                <div class="cb-checklist-stack">
                    ${list.length === 0 ? `<div class="yt-empty-state">No tasks scheduled for ${dateStr}. Add a custom task above.</div>` : list.map(t => {
                        const isTimerOn = st.activeTimer && st.activeTimer.dateKey === dateStr && st.activeTimer.blockId === t.id;
                        const elapsed = isTimerOn ? this.getActiveTimerElapsedSeconds() : Number(t.actualSeconds || 0);
                        const isEditing = this._editingTaskId === t.id;
                        const isRescheduling = this._reschedulingTaskId === t.id;
                        const defaultTomorrow = (() => {
                            const dt = DateUtils.parseDate(dateStr);
                            dt.setDate(dt.getDate() + 1);
                            return DateUtils.toDateStr(dt);
                        })();
                        return `
                            <div class="cb-task-card ${t.completed ? 'is-completed' : ''}">
                                ${isEditing ? `
                                    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
                                        <input type="text" id="cbEditTitle_${t.id}" class="form-input" style="flex:2;min-width:180px;padding:5px 8px;font-size:12.5px;" value="${this.escapeHtml(t.title)}">
                                        <input type="text" id="cbEditCat_${t.id}" class="form-input" style="width:115px;padding:5px 8px;font-size:12px;" value="${this.escapeHtml(t.category)}">
                                        <select id="cbEditPrio_${t.id}" class="form-input" style="width:95px;padding:5px 6px;font-size:12px;">
                                            <option value="HIGH" ${t.priority === 'HIGH' ? 'selected' : ''}>HIGH</option>
                                            <option value="MEDIUM" ${t.priority === 'MEDIUM' ? 'selected' : ''}>MEDIUM</option>
                                            <option value="LOW" ${t.priority === 'LOW' ? 'selected' : ''}>LOW</option>
                                        </select>
                                        <input type="number" id="cbEditMins_${t.id}" class="form-input" style="width:74px;padding:5px 6px;font-size:12px;" value="${t.estimatedMinutes}" min="5" max="480">
                                        <input type="text" id="cbEditTime_${t.id}" class="form-input" style="width:115px;padding:5px 8px;font-size:12px;" value="${this.escapeHtml(t.scheduledTime)}">
                                        <button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.saveEditChecklistTask('${dateStr}','${this.escapeJs(t.id)}')">Save</button>
                                        <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.cancelEditChecklistTask()">Cancel</button>
                                    </div>
                                ` : `
                                    <div class="cb-task-card-top">
                                        <input type="checkbox" class="cb-task-checkbox" ${t.completed ? 'checked' : ''} onchange="ComebackEngine.toggleChecklistTask('${dateStr}','${this.escapeJs(t.id)}')">
                                        <div class="cb-task-card-info">
                                            <div class="cb-task-card-title">${this.escapeHtml(t.title)}</div>
                                            <div class="cb-task-card-badges">
                                                <span class="track-chip gold">${this.escapeHtml(t.category)}</span>
                                                <span class="track-chip">🕒 ${this.escapeHtml(t.scheduledTime)}</span>
                                                <span class="track-chip">~${t.estimatedMinutes}m</span>
                                                <span class="track-chip ${t.priority === 'HIGH' ? 'warn' : ''}">${t.priority}</span>
                                                <span class="track-chip ${t.completed ? 'teal' : ''}">${t.completed ? 'Completed' : (t.rescheduledTo ? `Rescheduled → ${t.rescheduledTo}` : 'Pending')}</span>
                                                ${(elapsed > 0 || isTimerOn) ? `<span id="cbTimerClock_${dateStr}_${t.id}" class="cb-timer-clock">${this.formatDuration(elapsed)}</span>` : ''}
                                            </div>
                                        </div>
                                    </div>
                                `}
                                ${isRescheduling ? `
                                    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0 4px 0;padding:8px;background:rgba(255,255,255,0.04);border-radius:8px;">
                                        <label style="font-size:12px;color:var(--text-secondary);">Reschedule to:</label>
                                        <input type="date" id="cbReschedDate_${t.id}" class="form-input" style="width:auto;padding:4px 8px;font-size:12px;" value="${defaultTomorrow}">
                                        <button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.confirmRescheduleChecklistTask('${dateStr}','${this.escapeJs(t.id)}')">Confirm Move</button>
                                        <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.cancelRescheduleChecklistTask()">Cancel</button>
                                    </div>
                                ` : ''}
                                <div class="cb-task-card-actions">
                                    <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.toggleChecklistTask('${dateStr}','${this.escapeJs(t.id)}')">
                                        ${t.completed ? '↩ Mark Incomplete' : '✓ Mark Complete'}
                                    </button>
                                    ${!isTimerOn
                                        ? `<button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.startChecklistTimer('${dateStr}','${this.escapeJs(t.id)}')">▶ Start Timer</button>`
                                        : (st.activeTimer.isPaused
                                            ? `<button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.resumeBlockTimer()">▶ Resume</button>
                                               <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.finishChecklistTimer('${dateStr}','${this.escapeJs(t.id)}')">⏹ Finish</button>
                                               <button type="button" class="action-btn-ghost danger cb-xs" onclick="ComebackEngine.cancelActiveTimer()">✕ Cancel</button>`
                                            : `<button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.pauseBlockTimer()">⏸ Pause</button>
                                               <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.finishChecklistTimer('${dateStr}','${this.escapeJs(t.id)}')">⏹ Finish</button>
                                               <button type="button" class="action-btn-ghost danger cb-xs" onclick="ComebackEngine.cancelActiveTimer()">✕ Cancel</button>`)
                                    }
                                    <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.openTaskDetails('${dateStr}','${this.escapeJs(t.id)}')">ℹ Details</button>
                                    <select class="cb-prio-select prio-${String(t.priority || 'MEDIUM').toLowerCase()}" title="Change Priority" onchange="ComebackEngine.changeTaskPriority('${dateStr}','${this.escapeJs(t.id)}',this.value)">
                                        <option value="HIGH" ${t.priority === 'HIGH' ? 'selected' : ''}>HIGH</option>
                                        <option value="MEDIUM" ${t.priority === 'MEDIUM' ? 'selected' : ''}>MEDIUM</option>
                                        <option value="LOW" ${t.priority === 'LOW' ? 'selected' : ''}>LOW</option>
                                    </select>
                                    <button type="button" class="action-btn-ghost cb-xs" title="${t.locked ? 'Unlock task' : 'Lock task (prevent auto-reschedule)'}" onclick="ComebackEngine.toggleTaskLock('${dateStr}','${this.escapeJs(t.id)}')">${t.locked ? '🔒' : '🔓'}</button>
                                    <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.startEditChecklistTask('${this.escapeJs(t.id)}')">✎ Edit</button>
                                    <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.openRescheduleChecklistTask('${this.escapeJs(t.id)}')">↪ Reschedule</button>
                                    <button type="button" class="action-btn-ghost danger cb-xs" onclick="ComebackEngine.deleteChecklistTask('${dateStr}','${this.escapeJs(t.id)}')">🗑 Delete</button>
                                    <input type="text" class="form-input" style="flex:1;min-width:140px;padding:4px 8px;font-size:11.5px;" placeholder="Add note..." value="${this.escapeHtml(t.notes || '')}" onchange="ComebackEngine.saveChecklistNote('${dateStr}','${this.escapeJs(t.id)}',this.value)">
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    },

    renderHeatmapAndWeeklySection(m) {
        if (typeof ComebackActivity === 'undefined') return '';
        const cells = ComebackActivity.getHeatmap365Cells(m.today);
        const wk = m.actStats || { currentStreak: 0, longestStreak: 0, totalActiveDays: 0, weeklyConsistencyPct: 0, weeklyActiveDays: 0, weeklyCompletedTasks: 0, weeklyPlannedTasks: 0, weeklyHours: 0, avgDailyMinutes: 0, dailyBars: [] };

        // Compute month labels per week column (every 7 cells)
        const monthCols = [];
        let lastMonth = '';
        for (let i = 0; i < cells.length; i += 7) {
            const firstReal = cells.slice(i, i + 7).find(c => !c.isEmpty);
            const lbl = firstReal && firstReal.monthShort !== lastMonth ? firstReal.monthShort : '';
            if (firstReal && firstReal.monthShort !== lastMonth) lastMonth = firstReal.monthShort;
            monthCols.push(lbl);
        }

        const dayDetail = this.selectedHeatmapDate ? ComebackActivity.getDayDetail(this.selectedHeatmapDate) : null;
        const maxBar = Math.max(1, ...((wk.dailyBars || []).map(b => Math.max(b.completed, b.minutes > 0 ? 1 : 0))));

        return `
            <div class="cb-section-card cb-heatmap-section">
                <div class="cb-section-head">
                    <div>
                        <h3>MY COMEBACK ACTIVITY</h3>
                        <span style="display:block;margin-top:2px;">Every day you show up is a step forward. (Last 365 days)</span>
                    </div>
                </div>

                <div class="cb-heatmap-stats-row">
                    <div class="cb-hm-stat"><small>Current Streak</small><strong>${wk.currentStreak} days</strong></div>
                    <div class="cb-hm-stat"><small>Longest Streak</small><strong>${wk.longestStreak} days</strong></div>
                    <div class="cb-hm-stat"><small>Total Active Days</small><strong>${wk.totalActiveDays}</strong></div>
                    <div class="cb-hm-stat"><small>Weekly Consistency</small><strong>${wk.weeklyConsistencyPct}%</strong></div>
                </div>

                <div class="cb-heatmap-scroll">
                    <div class="cb-heatmap-inner">
                        <div class="cb-heatmap-months">
                            ${monthCols.map(mc => `<span>${mc}</span>`).join('')}
                        </div>
                        <div class="cb-heatmap-body">
                            <div class="cb-heatmap-weekdays">
                                <span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span>
                            </div>
                            <div class="cb-heatmap-grid">
                                ${cells.map(c => c.isEmpty
                                    ? `<div class="cb-hm-cell is-empty"></div>`
                                    : `<button type="button"
                                            class="cb-hm-cell cb-hm-lvl-${c.level} ${this.selectedHeatmapDate === c.date ? 'is-selected' : ''} ${c.date === m.today ? 'is-today' : ''}"
                                            title="${c.date}${c.date === m.today ? ' (Today)' : ''}: ${c.completed} completed / ${c.planned} planned"
                                            onmouseenter="ComebackEngine.hoverHeatmapCell('${c.date}',${c.completed},${c.planned},${c.studySeconds},${c.level})"
                                            onclick="ComebackEngine.selectHeatmapDate('${c.date}')"></button>`
                                ).join('')}
                            </div>
                        </div>
                    </div>
                </div>

                <div id="cbHeatmapTooltip" class="cb-heatmap-tooltip">
                    <span>Hover or tap any day cell to inspect tasks completed, planned, and actual study time.</span>
                    <span class="cb-heatmap-legend">
                        Less
                        <span class="cb-hm-cell cb-hm-lvl-0" style="cursor:default;"></span>
                        <span class="cb-hm-cell cb-hm-lvl-1" style="cursor:default;"></span>
                        <span class="cb-hm-cell cb-hm-lvl-2" style="cursor:default;"></span>
                        <span class="cb-hm-cell cb-hm-lvl-3" style="cursor:default;"></span>
                        <span class="cb-hm-cell cb-hm-lvl-4" style="cursor:default;"></span>
                        More
                    </span>
                </div>

                ${dayDetail ? `
                    <div class="cb-day-detail-panel">
                        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
                            <b style="color:#fff;">📅 ${dayDetail.formattedDate} (${dayDetail.date})</b>
                            <div style="display:flex;gap:8px;align-items:center;">
                                <span class="track-chip teal">${dayDetail.completedCount} completed · ${this.formatDuration(dayDetail.studySeconds)} studied</span>
                                <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.selectHeatmapDate('${dayDetail.date}')">Close</button>
                            </div>
                        </div>
                        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;font-size:12.5px;">
                            <div>
                                <b style="color:#2dd4bf;">Completed Tasks (${dayDetail.completedItems.length})</b>
                                <ul style="margin:6px 0 0 16px;padding:0;color:var(--text-secondary);">
                                    ${dayDetail.completedItems.map(it => `<li>${this.escapeHtml(it.title)}</li>`).join('') || '<li>None recorded</li>'}
                                </ul>
                            </div>
                            <div>
                                <b style="color:#f59e0b;">Missed / Pending (${dayDetail.missedTasks.length})</b>
                                <ul style="margin:6px 0 0 16px;padding:0;color:var(--text-secondary);">
                                    ${dayDetail.missedTasks.slice(0, 5).map(mt => `<li>${this.escapeHtml(mt.title)}</li>`).join('') || '<li>None</li>'}
                                </ul>
                            </div>
                            <div>
                                <b style="color:var(--gold);">Study Sessions & Notes (${dayDetail.sessions.length})</b>
                                <ul style="margin:6px 0 0 16px;padding:0;color:var(--text-secondary);">
                                    ${dayDetail.sessions.map(s => `<li>${this.escapeHtml(s.title)} — ${this.formatDuration(s.actualSeconds)}</li>`).join('') || '<li>No timed sessions</li>'}
                                    ${dayDetail.notes.map(n => `<li>📝 ${this.escapeHtml(n)}</li>`).join('')}
                                </ul>
                            </div>
                        </div>
                    </div>
                ` : ''}

                <div style="margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.08);">
                    <div class="cb-section-head" style="margin-bottom:6px;">
                        <h4 style="margin:0;color:#fff;font-size:14px;">Weekly Consistency Summary (Last 7 Days)</h4>
                        <span>${wk.weeklyActiveDays}/7 active days · ${wk.weeklyCompletedTasks}/${wk.weeklyPlannedTasks} tasks · ${wk.weeklyHours}h total · ${wk.avgDailyMinutes}m/day avg</span>
                    </div>
                    <div class="cb-weekly-chart">
                        ${(wk.dailyBars || []).map(b => {
                            const hPct = b.completed > 0 ? Math.max(16, Math.round((b.completed / maxBar) * 85)) : 5;
                            return `
                                <div class="cb-wk-bar-col" title="${b.date}: ${b.completed} tasks, ${b.minutes}m">
                                    <span class="cb-wk-bar-val">${b.completed}</span>
                                    <div class="cb-wk-bar-fill ${b.completed === 0 ? 'is-zero' : ''}" style="height:${hPct}px;"></div>
                                    <span class="cb-wk-bar-lbl">${b.label}</span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            </div>
        `;
    },

    renderDailyCommand() {
        const d = this.getDate();
        const phase = ComebackRecovery.getPhaseForDate(d);
        const dayType = ComebackRecovery.getDayTypeForDate(d);
        const tt = COMEBACK_TIMETABLES[dayType] || COMEBACK_TIMETABLES.free;
        const st = Store.getComebackState();
        const overrides = (st.scheduleOverrides || {})[d] || [];

        return `
            ${this.renderChecklistSection(d)}

            <div class="cb-daily-toolbar">
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <label style="font-size:12px;color:var(--text-muted);">Date:</label>
                    <input type="date" class="form-input" style="width:auto;padding:5px 10px;" value="${d}" onchange="ComebackEngine.setDate(this.value)">
                    <span class="track-chip gold">${phase.code} (${phase.label}) · ${phase.subLabel}</span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${['free', 'college', 'sunday'].map(dt => `
                        <button type="button" class="cb-pill-btn ${dayType === dt ? 'active' : ''}" onclick="ComebackRecovery.setDayTypeOverride('${d}','${dt}'); ComebackEngine.render();">
                            ${dt === 'free' ? 'Winter Break / Free' : (dt === 'college' ? '6th Sem College' : 'Sunday Revision / Mock')}
                        </button>
                    `).join('')}
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>${tt.title}</h3>
                    <span>${tt.subtitle}</span>
                </div>
                <div class="cb-blocks-stack">
                    ${(tt.blocks || []).map(b => {
                        const key = `${d}::${b.id}`;
                        const rec = (st.dailyBlocks || {})[key] || {};
                        const isTimerOn = st.activeTimer && st.activeTimer.dateKey === d && st.activeTimer.blockId === b.id;
                        const elapsed = isTimerOn ? this.getActiveTimerElapsedSeconds() : Number(rec.actualSeconds || 0);
                        const desc = b.phases ? (b.phases[phase.id] || '') : (b.allPhases || '');
                        const status = rec.status || 'NOT_STARTED';
                        const subtasks = Array.isArray(rec.tasks) ? rec.tasks : [];

                        return `
                            <div class="cb-block-card ${b.isSystemDesign ? 'is-sd' : ''} ${status === 'COMPLETED' ? 'is-done' : ''}">
                                <div class="cb-block-top">
                                    <div>
                                        <span class="cb-block-time">${b.time}</span>
                                        <h4 class="cb-block-title">${b.block}</h4>
                                    </div>
                                    <div class="cb-block-status-wrap">
                                        ${b.isStudy ? `<span id="cbTimerClock_${d}_${b.id}" class="cb-timer-clock">${this.formatDuration(elapsed)}</span>` : ''}
                                        <span class="track-chip ${status === 'COMPLETED' ? 'teal' : (status === 'IN_PROGRESS' ? 'gold' : '')}">${status}</span>
                                    </div>
                                </div>
                                <p class="cb-block-desc">${this.escapeHtml(desc)}</p>
                                ${b.isStudy ? `
                                    <div class="cb-block-controls">
                                        ${!isTimerOn
                                            ? `<button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.startBlockTimer('${d}','${b.id}','${this.escapeJs(b.block)}')">▶ Start</button>`
                                            : (st.activeTimer.isPaused
                                                ? `<button type="button" class="btn-primary cb-xs" onclick="ComebackEngine.resumeBlockTimer()">▶ Resume</button>
                                                   <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.finishBlockTimer('${d}','${b.id}',${b.plannedMinutes || 60},'${this.escapeJs(b.block)}')">⏹ Save Session</button>
                                                   <button type="button" class="action-btn-ghost danger cb-xs" onclick="ComebackEngine.cancelActiveTimer()">✕ Cancel</button>`
                                                : `<button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.pauseBlockTimer()">⏸ Pause</button>
                                                   <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.finishBlockTimer('${d}','${b.id}',${b.plannedMinutes || 60},'${this.escapeJs(b.block)}')">⏹ Save Session</button>
                                                   <button type="button" class="action-btn-ghost danger cb-xs" onclick="ComebackEngine.cancelActiveTimer()">✕ Cancel</button>`)
                                        }
                                        <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.completeBlock('${d}','${b.id}',${b.plannedMinutes || 60},'${this.escapeJs(b.block)}')">✓ Complete</button>
                                        <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.skipBlock('${d}','${b.id}')">⏭ Skip</button>
                                        <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.rescheduleBlockToTomorrow('${d}','${b.id}','${this.escapeJs(b.block)}',${b.plannedMinutes || 60})">↪ Tomorrow</button>
                                    </div>
                                    <div class="cb-block-subtasks">
                                        ${subtasks.map((stItem, idx) => `
                                            <label class="cb-subtask-item ${stItem.done ? 'done' : ''}">
                                                <input type="checkbox" ${stItem.done ? 'checked' : ''} onchange="ComebackEngine.toggleBlockSubtask('${d}','${b.id}',${idx})">
                                                <span>${this.escapeHtml(stItem.text)}</span>
                                            </label>
                                        `).join('')}
                                        <div style="display:flex;gap:6px;margin-top:6px;">
                                            <input type="text" id="cbSubtaskInput_${d}_${b.id}" class="form-input" style="padding:4px 8px;font-size:12px;" placeholder="Add task inside this block...">
                                            <button type="button" class="action-btn-ghost cb-xs" onclick="ComebackEngine.addBlockSubtask('${d}','${b.id}')">＋ Task</button>
                                        </div>
                                        <textarea class="form-input" rows="1" style="margin-top:6px;font-size:12px;" placeholder="Block notes..." onchange="ComebackEngine.saveBlockNotes('${d}','${b.id}',this.value)">${this.escapeHtml(rec.notes || '')}</textarea>
                                    </div>
                                ` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>

            ${overrides.length > 0 ? `
                <div class="cb-section-card">
                    <div class="cb-section-head">
                        <h3>Adjusted Recovery & Rescheduled Tasks (${d})</h3>
                        <span>Separate from canonical roadmap</span>
                    </div>
                    <div class="track-checklist">
                        ${overrides.map((ov, idx) => `
                            <label class="track-check-row ${ov.completed ? 'is-done' : ''}">
                                <input type="checkbox" ${ov.completed ? 'checked' : ''} onchange="ComebackEngine.toggleOverrideItem('${d}',${idx})">
                                <span><b>${this.escapeHtml(ov.title)}</b> <small style="color:var(--text-muted);">(from ${ov.originalDate} · ${ov.estimatedMinutes}m)</small></span>
                            </label>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
        `;
    },

    renderMasterRoadmap() {
        return `
            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Master Calendar (Dec 19, 2026 to late 2027)</h3>
                    <span>Click any phase to open its detailed roadmap</span>
                </div>
                <div class="cb-timeline-horizontal">
                    ${COMEBACK_CALENDAR_PHASES.map(cp => `
                        <div class="cb-phase-card ${cp.isExam ? 'is-exam' : ''}" onclick="ComebackEngine.switchTab('${cp.id === 'cal_gate' ? 'gate' : (cp.id === 'cal_phase1' ? 'java' : (cp.id === 'cal_phase2' ? 'placement' : 'aiml'))}')">
                            <span class="track-chip ${cp.isExam ? 'warn' : 'gold'}">${cp.dates}</span>
                            <h4>${cp.title}</h4>
                            <p>${cp.mainFocus}</p>
                            <small><b>Also running:</b> ${cp.alsoRunning}</small>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Phase Timeline Breakdown</h3>
                    <span>Exact PDF timeline</span>
                </div>
                <div style="overflow-x:auto;">
                    <table class="internship-table">
                        <thead><tr><th>Dates</th><th>Focus</th><th>Alongside</th></tr></thead>
                        <tbody>
                            ${COMEBACK_PHASE_TIMELINE.map(r => `
                                <tr>
                                    <td><b style="color:${r.isExam ? '#fbbf24' : 'var(--gold)'};">${r.dates}</b></td>
                                    <td>${r.focus}</td>
                                    <td style="color:var(--text-secondary);">${r.alongside}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    renderGateTab() {
        const st = Store.getComebackState();
        const today = DateUtils.todayIST();
        const daysToExam = Math.ceil((DateUtils.parseDate(COMEBACK_META.gateExamDates.start) - DateUtils.parseDate(today)) / 86400000);
        const totalAttempted = Object.values(st.gatePyqs || {}).reduce((s, r) => s + Number(r.attempted || 0), 0);
        const totalCorrect = Object.values(st.gatePyqs || {}).reduce((s, r) => s + Number(r.correct || 0), 0);

        return `
            <div class="cb-kpi-grid">
                <div class="cb-kpi-card highlight">
                    <small>GATE 2027 Exam (Tentative)</small>
                    <strong>${daysToExam >= 0 ? `${daysToExam} days` : 'Completed'}</strong>
                    <span>${COMEBACK_META.gateExamDates.label} · Finish by Feb 5</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Total PYQs Attempted</small>
                    <strong>${totalAttempted} / ${COMEBACK_GATE_TOTAL_PYQS}</strong>
                    <span>${totalCorrect} correct (${totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0}% accuracy)</span>
                </div>
                <div class="cb-kpi-card">
                    <small>General Aptitude Note</small>
                    <strong style="font-size:15px;">15 Marks / 100</strong>
                    <span>Excluded from 1,155 PYQ dataset</span>
                </div>
            </div>

            <div class="cb-impact-banner">${COMEBACK_GATE_GA_NOTE}</div>

            ${this.renderStageRoadmapTab(
                [{ id: 'gate_plan_grp', stage: 'GATE CS Study Plan (Dec 19 – Feb 5 & Post-Exam)', when: 'Dec 19 – Feb 5', topics: COMEBACK_GATE_PLAN.map(g => ({ id: g.id, name: g.topic, notes: g.notes, startDate: g.startDate, targetDate: g.endDate, resourceIds: g.resourceIds })) }],
                'GATE CS Study Plan',
                'Target: Finish every subject and revision by February 5, 2027 (exam dates tentative).'
            )}

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>GATE CSE Weightage & PYQ Tracker (14 Subjects · 1,155 PYQs)</h3>
                    <span>Test365 21 papers (2014–2026) · Ordered by PDF study priority</span>
                </div>
                <div style="overflow-x:auto;">
                    <table class="internship-table">
                        <thead><tr><th>Order</th><th>Subject</th><th>PYQs</th><th>Share</th><th>Attempted</th><th>Correct / Wrong</th><th>Revised</th></tr></thead>
                        <tbody>
                            ${COMEBACK_GATE_SUBJECTS.map(s => {
                                const rec = (st.gatePyqs || {})[s.id] || { attempted: 0, correct: 0, incorrect: 0, revised: false };
                                return `
                                    <tr>
                                        <td><b>${s.order}</b></td>
                                        <td>${s.name}</td>
                                        <td>${s.pyqs}</td>
                                        <td>${s.share}%</td>
                                        <td>${rec.attempted} / ${s.pyqs}</td>
                                        <td>
                                            <div style="display:flex;gap:4px;align-items:center;">
                                                <button type="button" class="cb-xs action-btn-ghost" onclick="ComebackEngine.updateGatePyq('${s.id}','correct',1)">+✓ (${rec.correct})</button>
                                                <button type="button" class="cb-xs action-btn-ghost danger" onclick="ComebackEngine.updateGatePyq('${s.id}','incorrect',1)">+✕ (${rec.incorrect})</button>
                                            </div>
                                        </td>
                                        <td><input type="checkbox" ${rec.revised ? 'checked' : ''} onchange="ComebackEngine.updateGatePyq('${s.id}','revised',0)"></td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>GATE Mock Test Records</h3>
                    <button type="button" class="action-btn-ghost cb-xs" onclick="App.switchView('mistakes')">Open Mistake Bank →</button>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                    <input type="text" id="cbGateMockTitle" class="form-input" style="flex:2;min-width:180px;" placeholder="Mock name (e.g. Full Mock #1)">
                    <input type="number" id="cbGateMockScore" class="form-input" style="width:100px;" placeholder="Score">
                    <input type="number" id="cbGateMockMax" class="form-input" style="width:100px;" value="100" placeholder="Max">
                    <button type="button" class="btn-primary" onclick="ComebackEngine.addGateMock()">Log Mock</button>
                </div>
                ${(st.gateMocks || []).map(gm => `
                    <div class="cb-deadline-row"><span><b>${this.escapeHtml(gm.title)}</b> (${gm.date})</span><span class="track-chip teal">${gm.score}/${gm.maxMarks} (${gm.accuracy}%)</span></div>
                `).join('') || `<div class="yt-empty-state">No GATE mocks logged yet.</div>`}
            </div>
        `;
    },

    renderPlacementTab() {
        const st = Store.getComebackState();
        return `
            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Placement Hub — March 1 – May 31, 2027</h3>
                    <span>Josh Technology Group & Three Meadows Software Pvt. Ltd.</span>
                </div>
                <div class="cb-pillars-grid">
                    ${COMEBACK_PLACEMENT_TRACKS.map(tr => `
                        <div class="cb-pillar-card">
                            <div class="cb-pillar-top"><span>🎯 ${tr.name}</span></div>
                            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${tr.detail}</div>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head"><h3>Interview Preparation Tasks</h3></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                    <input type="text" id="cbPlTaskTitle" class="form-input" style="flex:2;min-width:180px;" placeholder="e.g. Solve 25 Java output MCQs">
                    <select id="cbPlTaskCompany" class="form-input" style="width:auto;">
                        <option>Josh Technology Group</option>
                        <option>Three Meadows Software Pvt. Ltd.</option>
                    </select>
                    <select id="cbPlTaskTrack" class="form-input" style="width:auto;">
                        ${COMEBACK_PLACEMENT_TRACKS.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}
                    </select>
                    <button type="button" class="btn-primary" onclick="ComebackEngine.addPlacementTask()">Add Task</button>
                </div>
                <div class="track-checklist">
                    ${(st.placementTasks || []).map(pt => `
                        <label class="track-check-row ${pt.status === 'COMPLETED' ? 'is-done' : ''}">
                            <input type="checkbox" ${pt.status === 'COMPLETED' ? 'checked' : ''} onchange="ComebackEngine.togglePlacementTask('${pt.id}')">
                            <span><b>${this.escapeHtml(pt.title)}</b> <small style="color:var(--text-muted);">(${pt.company} · ${pt.date})</small></span>
                        </label>
                    `).join('') || `<div class="yt-empty-state">No placement tasks recorded yet.</div>`}
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head"><h3>Company-Style Mock Interviews</h3></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                    <select id="cbPlMockCompany" class="form-input" style="width:auto;">
                        <option>Josh Technology Group</option>
                        <option>Three Meadows Software Pvt. Ltd.</option>
                    </select>
                    <input type="number" id="cbPlMockScore" class="form-input" style="width:90px;" placeholder="Score">
                    <input type="number" id="cbPlMockMax" class="form-input" style="width:90px;" value="100" placeholder="Max">
                    <input type="text" id="cbPlMockFeedback" class="form-input" style="flex:2;min-width:180px;" placeholder="Interview feedback & weak areas...">
                    <button type="button" class="btn-primary" onclick="ComebackEngine.addPlacementMock()">Log Mock</button>
                </div>
                ${(st.placementMocks || []).map(pm => `
                    <div class="cb-deadline-row">
                        <div><b>${this.escapeHtml(pm.company)}</b> (${pm.date})<div style="font-size:12px;color:var(--text-muted);">${this.escapeHtml(pm.feedback)}</div></div>
                        <span class="track-chip gold">${pm.score}/${pm.maxScore}</span>
                    </div>
                `).join('') || `<div class="yt-empty-state">No mock interviews recorded yet.</div>`}
            </div>
        `;
    },

    renderWebOnlyTab() {
        const stages = (COMEBACK_WEB_STAGES || []).filter(s => s.category === 'web');
        return this.renderStageRoadmapTab(stages, 'Web Development (JavaScript + React)', 'Phase 1: Dec 19 – Jan 16 · Chai aur Javascript → Chai aur React.');
    },

    renderBackendTab() {
        const stages = (COMEBACK_WEB_STAGES || []).filter(s => s.category === 'backend');
        return this.renderStageRoadmapTab(stages, 'Backend Development (FastAPI + REST + CRUD + PostgreSQL + Auth)', 'Phase 2: Jan 17 – Feb 6 · Production APIs, relational databases, and JWT authentication.');
    },

    renderDevopsTab() {
        const stages = (COMEBACK_WEB_STAGES || []).filter(s => s.category === 'devops');
        return `
            ${this.renderStageRoadmapTab(stages, 'DevOps (Docker + Multi-Stage + CI/CD + Deployment)', 'Phase 2: Feb 7 – Feb 28 · Containerize and deploy React + FastAPI + PostgreSQL.')}
            <div class="cb-impact-banner">
                <b>Final Deliverable (Target: February 28, 2027):</b> One deployed project containing React frontend + FastAPI backend + PostgreSQL database + Docker + CI/CD pipeline.
            </div>
        `;
    },

    renderWebTab() {
        return `
            ${this.renderStageRoadmapTab(COMEBACK_WEB_STAGES, 'Web, Backend & DevOps Roadmap (9 Stages)', 'Frontend: JavaScript + React · Backend: Python + FastAPI + PostgreSQL · DevOps: Docker + CI/CD. Finish by Feb 28.')}
            <div class="cb-impact-banner">
                <b>Final Deliverable (Target: February 28, 2027):</b> One deployed project containing React frontend + FastAPI backend + PostgreSQL database + Docker + CI/CD pipeline.
            </div>
        `;
    },

    renderSysDesignTab() {
        const st = Store.getComebackState();
        const today = DateUtils.todayIST();
        const todayLog = (st.sysDesignLogs || {})[today];
        const loggedDays = Object.keys(st.sysDesignLogs || {}).length;

        return `
            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Daily System Design Commitment (45–60 min from Dec 19)</h3>
                    <span>${loggedDays} day(s) logged</span>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                    <input type="number" id="cbSdMinsInput" class="form-input" style="width:110px;" value="${todayLog?.minutes || 60}" min="15" max="180">
                    <input type="text" id="cbSdNotesInput" class="form-input" style="flex:1;min-width:200px;" value="${this.escapeHtml(todayLog?.notes || '')}" placeholder="Today's LLD / HLD / AI System Design notes...">
                    <button type="button" class="btn-primary" onclick="ComebackEngine.logSysDesignToday()">${todayLog?.completed ? 'Update Today ✓' : 'Log Today’s Session'}</button>
                </div>
            </div>
            ${this.renderStageRoadmapTab(COMEBACK_SYSDESIGN_STAGES, 'System Design Roadmap (LLD + HLD + AI System Design)', '1:45–2:45 AM on free days/Sundays (60 min) and 1:45–2:30 AM on college days (45 min).')}
        `;
    },

    renderAiMlTab() {
        const phase2 = COMEBACK_AIML_STEPS.filter(s => s.step <= '10');
        const phase3 = COMEBACK_AIML_STEPS.filter(s => s.step > '10');
        const toStage = (title, items) => ({
            id: title,
            stage: title,
            when: '',
            topics: items.map(s => ({ id: s.id, name: s.name, notes: s.notes, startDate: s.startDate, targetDate: s.endDate, resourceIds: s.resourceIds }))
        });
        return this.renderStageRoadmapTab(
            [toStage('Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', phase2), toStage('Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', phase3)],
            'AI & ML — 18-Step Roadmap → AURA',
            'Starts March 1, 2027. Steps are never marked complete automatically just because target dates pass.'
        );
    },

    renderStageRoadmapTab(stages, title, subtitle) {
        const st = Store.getComebackState();
        const topicsMap = st.topics || {};
        const resById = {};
        (COMEBACK_RESOURCES || []).forEach(r => { resById[r.id] = r; });

        return `
            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>${title}</h3>
                    <span>${subtitle}</span>
                </div>
                ${(stages || []).map(stage => `
                    <div class="cb-stage-group">
                        <div class="cb-stage-group-head">
                            <b>${stage.stage}</b>
                            ${stage.when ? `<span class="track-chip gold">${stage.when}</span>` : ''}
                        </div>
                        <div class="cb-topic-rows">
                            ${(stage.topics || []).map(t => {
                                const saved = topicsMap[t.id] || {};
                                const status = saved.status || (saved.completed ? 'COMPLETED' : 'NOT_STARTED');
                                const links = (t.resourceIds || []).map(rid => resById[rid]).filter(Boolean);
                                return `
                                    <div class="cb-topic-row ${saved.completed ? 'is-done' : ''}">
                                        <div class="cb-topic-main">
                                            <input type="checkbox" ${saved.completed ? 'checked' : ''} onchange="ComebackEngine.toggleTopic('${t.id}')">
                                            <div style="flex:1;min-width:0;">
                                                <div class="cb-topic-title">${this.escapeHtml(t.name)}</div>
                                                <div class="cb-topic-meta">
                                                    <span>${this.escapeHtml(t.notes || '')}</span>
                                                    <span>· ${t.startDate} → ${t.targetDate}</span>
                                                    ${saved.completedAt ? `<span style="color:#2dd4bf;">· Done ${saved.completedAt.slice(0, 10)}</span>` : ''}
                                                </div>
                                                ${links.length > 0 ? `
                                                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                                                        ${links.map(l => `<a href="${l.url}" target="_blank" rel="noopener" class="track-doc-link">▶ ${this.escapeHtml(l.title)} ↗</a>`).join('')}
                                                    </div>
                                                ` : ''}
                                                <input type="text" class="form-input" style="margin-top:6px;padding:4px 8px;font-size:11.5px;" placeholder="Personal notes..." value="${this.escapeHtml(saved.notes || '')}" onchange="ComebackEngine.saveTopicNotes('${t.id}', this.value)">
                                            </div>
                                            <select class="status-select ${status.toLowerCase()}" onchange="ComebackEngine.setTopicStatus('${t.id}', this.value)">
                                                <option value="NOT_STARTED" ${status === 'NOT_STARTED' ? 'selected' : ''}>Not Started</option>
                                                <option value="IN_PROGRESS" ${status === 'IN_PROGRESS' ? 'selected' : ''}>In Progress</option>
                                                <option value="COMPLETED" ${status === 'COMPLETED' ? 'selected' : ''}>Completed ✓</option>
                                                <option value="REVISIT" ${status === 'REVISIT' ? 'selected' : ''}>Revisit</option>
                                            </select>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    renderResourcesTab() {
        const st = Store.getComebackState();
        const cats = ['ALL', ...Array.from(new Set(COMEBACK_RESOURCES.map(r => r.category)))];
        const list = this.resourceFilter === 'ALL' ? COMEBACK_RESOURCES : COMEBACK_RESOURCES.filter(r => r.category === this.resourceFilter);

        return `
            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>All 20 Master Resource Links (PDF Page 8)</h3>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${cats.map(c => `<button type="button" class="cb-pill-btn ${this.resourceFilter === c ? 'active' : ''}" onclick="ComebackEngine.resourceFilter='${this.escapeJs(c)}';ComebackEngine._saveUiState();ComebackEngine.render();">${c}</button>`).join('')}
                    </div>
                </div>
                <div class="cb-resources-grid">
                    ${list.map(r => {
                        const rState = (st.resources || {})[r.id] || { status: 'NOT_STARTED' };
                        return `
                            <div class="cb-resource-card">
                                <div class="cb-res-top">
                                    <span class="track-chip gold">#${r.num} · ${r.category}</span>
                                    <span class="track-chip">${r.platform}</span>
                                </div>
                                <h4>${this.escapeHtml(r.title)}</h4>
                                <div style="font-size:12px;color:var(--text-muted);">${r.stage} · ${this.escapeHtml(r.topic)}</div>
                                <div class="cb-res-footer">
                                    <a href="${r.url}" target="_blank" rel="noopener" class="btn-primary cb-xs" style="text-decoration:none;">▶ Open Resource ↗</a>
                                    <select class="status-select ${rState.status.toLowerCase()}" onchange="ComebackEngine.setResourceStatus('${r.id}', this.value)">
                                        <option value="NOT_STARTED" ${rState.status === 'NOT_STARTED' ? 'selected' : ''}>Not Started</option>
                                        <option value="IN_PROGRESS" ${rState.status === 'IN_PROGRESS' ? 'selected' : ''}>In Progress</option>
                                        <option value="COMPLETED" ${rState.status === 'COMPLETED' ? 'selected' : ''}>Completed ✓</option>
                                    </select>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    },

    renderAnalyticsTab(m) {
        const st = Store.getComebackState();
        const sessions = Array.isArray(st.sessions) ? st.sessions : [];
        const totalPlannedMin = sessions.reduce((s, x) => s + Number(x.plannedMinutes || 0), 0);
        const totalActualSec = sessions.reduce((s, x) => s + Number(x.actualSeconds || 0), 0);
        const totalActualMin = Math.round(totalActualSec / 60);
        const avgSessionMin = sessions.length > 0 ? Math.round(totalActualMin / sessions.length) : 0;
        const wk = m.actStats || { currentStreak: 0, longestStreak: 0, totalActiveDays: 0, weeklyConsistencyPct: 0, weeklyActiveDays: 0, weeklyCompletedTasks: 0, weeklyPlannedTasks: 0, weeklyHours: 0, avgDailyMinutes: 0 };
        const mo = (typeof ComebackActivity !== 'undefined' && ComebackActivity.getMonthlyStats)
            ? ComebackActivity.getMonthlyStats(m.today)
            : { monthPrefix: m.today.slice(0, 7), monthCompleted: 0, monthPlanned: 0, monthHours: 0, monthActiveDays: 0, monthDaysElapsed: 1, monthConsistencyPct: 0 };

        return `
            <div class="cb-kpi-grid">
                <div class="cb-kpi-card highlight">
                    <small>Roadmap Progress</small>
                    <strong>${m.overallPct}%</strong>
                    <span>${m.completedTopics} completed · ${m.pendingTopics} pending</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Daily Completion</small>
                    <strong>${m.todayCompletionPct}%</strong>
                    <span>${m.todayDoneBlocks} / ${m.todayStudyBlocksCount} tasks today</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Weekly Completion</small>
                    <strong>${wk.weeklyConsistencyPct}%</strong>
                    <span>${wk.weeklyCompletedTasks} / ${wk.weeklyPlannedTasks} tasks · ${wk.weeklyActiveDays}/7 days</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Monthly (${mo.monthPrefix})</small>
                    <strong>${mo.monthCompleted} tasks</strong>
                    <span>${mo.monthHours}h · ${mo.monthActiveDays}/${mo.monthDaysElapsed} active days (${mo.monthConsistencyPct}%)</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Total Study Hours</small>
                    <strong>${m.totalHours}h</strong>
                    <span>${wk.weeklyHours}h this week</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Average Study Duration</small>
                    <strong>${avgSessionMin}m / session</strong>
                    <span>${wk.avgDailyMinutes}m / day (7d avg)</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Streaks & Active Days</small>
                    <strong>${wk.currentStreak}d current</strong>
                    <span>Best ${wk.longestStreak}d · ${wk.totalActiveDays} active day(s)</span>
                </div>
                <div class="cb-kpi-card">
                    <small>Planned vs Actual</small>
                    <strong>${totalActualMin}m / ${totalPlannedMin}m</strong>
                    <span>${sessions.length} session(s) · paused time excluded</span>
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>9-Pillar Progress Breakdown</h3>
                    <span>Computed strictly from saved records</span>
                </div>
                <div class="cb-pillars-grid">
                    ${m.pillars.map(p => `
                        <div class="cb-pillar-card" onclick="${p.tab ? `ComebackEngine.switchTab('${p.tab}')` : `App.switchView('${p.view}')`}">
                            <div class="cb-pillar-top">
                                <span>${p.icon} ${p.name}</span>
                                <b>${p.pct}%</b>
                            </div>
                            <div class="track-mini-progress"><div class="track-mini-fill" style="width:${p.pct}%"></div></div>
                            <div class="cb-pillar-sub">
                                <span>${p.completed} completed</span>
                                <span>${Math.max(0, p.total - p.completed)} pending</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="cb-section-card">
                <div class="cb-section-head">
                    <h3>Recent Study Block Sessions</h3>
                    <span>${(st.recoveryPlans || []).length} recovery plan(s) · ${Object.keys(st.sysDesignLogs || {}).length} System Design day(s)</span>
                </div>
                ${sessions.length === 0 ? `<div class="yt-empty-state">No study blocks completed yet. Start a timer in the Daily Command Center to record authentic study analytics.</div>` : `
                    <div style="overflow-x:auto;">
                        <table class="internship-table">
                            <thead><tr><th>Date</th><th>Block / Task</th><th>Phase</th><th>Planned</th><th>Actual</th><th>Paused</th><th>Status</th></tr></thead>
                            <tbody>
                                ${sessions.slice(0, 30).map(s => `
                                    <tr>
                                        <td>${s.dateKey}</td>
                                        <td>${this.escapeHtml(s.title)}</td>
                                        <td>${s.phaseId} (${s.dayType})</td>
                                        <td>${s.plannedMinutes}m</td>
                                        <td>${this.formatDuration(s.actualSeconds)}</td>
                                        <td>${this.formatDuration(s.pausedSeconds || 0)}</td>
                                        <td><span class="track-chip teal">${s.status}</span></td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `}
            </div>
        `;
    },

    escapeHtml(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },
    escapeJs(str) {
        return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ');
    }
};
