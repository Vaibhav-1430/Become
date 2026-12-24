/**
 * FORGE — COMEBACK Command Center 2.0
 * Automatic Local Date/Time Engine + Intelligent Planner + Priority Engine + "FORGE RECOMMENDS"
 *
 * Principles:
 *   - Uses the user's local device timezone (never forces a stale saved date).
 *   - Watches for midnight rollover, tab wake, and timezone changes automatically.
 *   - Unifies real saved FORGE records (COMEBACK checklist, Store day tasks, Roadmap,
 *     DSA stats, GATE exam timeline, schedule overrides) with ZERO dummy data.
 *   - Never overwrites locked tasks or fixed commitments.
 *   - Never fabricates completed activity or duplicate tasks.
 */

const ComebackClock = {
    _watcherTimer: null,
    _lastDateKey: null,
    _lastTimezone: null,
    _onChangeCb: null,
    _boundVisibility: null,
    _boundFocus: null,

    getLocalTimezone() {
        try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
            if (tz && typeof tz === 'string') return tz;
        } catch {}
        return (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.TIMEZONE) ? APP_CONFIG.TIMEZONE : 'Asia/Kolkata';
    },

    /**
     * Format a Date object into local YYYY-MM-DD using the user's device timezone.
     */
    toLocalDateKey(dateInput = new Date()) {
        try {
            if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
                return dateInput.trim();
            }
            const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
            if (isNaN(dt.getTime())) return this.todayLocalFallback();
            const tz = this.getLocalTimezone();
            return dt.toLocaleDateString('en-CA', { timeZone: tz });
        } catch {
            return this.todayLocalFallback();
        }
    },

    todayLocalFallback() {
        const dt = new Date();
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    },

    todayLocal() {
        return this.toLocalDateKey(new Date());
    },

    /**
     * Compute ISO 8601 week number (1..53) for a YYYY-MM-DD date string.
     */
    getWeekNumber(dateStr) {
        const [y, m, d] = String(dateStr).split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        const dayNum = dt.getUTCDay() || 7;
        dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
        return Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
    },

    getGreetingForHour(hour) {
        if (hour < 5) return 'LOCK IN, NIGHT OWL';
        if (hour < 12) return 'GOOD MORNING';
        if (hour < 17) return 'GOOD AFTERNOON';
        if (hour < 21) return 'GOOD EVENING';
        return 'GOOD NIGHT';
    },

    getNowParts(nowDate = new Date()) {
        const tz = this.getLocalTimezone();
        const dateKey = this.toLocalDateKey(nowDate);
        const [y, m, d] = dateKey.split('-').map(Number);
        const localMid = new Date(y, m - 1, d);
        let hour = nowDate.getHours();
        let minute = nowDate.getMinutes();
        let time24 = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
        let time12 = time24;
        try {
            const parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: tz,
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).formatToParts(nowDate);
            const hPart = parts.find(p => p.type === 'hour')?.value;
            const mPart = parts.find(p => p.type === 'minute')?.value;
            if (hPart !== undefined) hour = parseInt(hPart, 10) % 24;
            if (mPart !== undefined) minute = parseInt(mPart, 10);
            time24 = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
            time12 = nowDate.toLocaleTimeString(undefined, {
                timeZone: tz,
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
            });
        } catch {}

        const weekday = localMid.toLocaleDateString(undefined, { weekday: 'long' });
        const monthName = localMid.toLocaleDateString(undefined, { month: 'long' });
        const formattedDate = localMid.toLocaleDateString(undefined, {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });

        return {
            dateKey,
            weekday,
            dayNum: d,
            monthName,
            monthNum: m,
            year: y,
            weekNumber: this.getWeekNumber(dateKey),
            hour,
            minute,
            time24,
            time12,
            formattedDate,
            greeting: this.getGreetingForHour(hour),
            timezone: tz
        };
    },

    checkRollover() {
        const currentDate = this.todayLocal();
        const currentTz = this.getLocalTimezone();
        const changedDate = this._lastDateKey && this._lastDateKey !== currentDate;
        const changedTz = this._lastTimezone && this._lastTimezone !== currentTz;
        const prevDate = this._lastDateKey;
        this._lastDateKey = currentDate;
        this._lastTimezone = currentTz;
        if ((changedDate || changedTz) && typeof this._onChangeCb === 'function') {
            this._onChangeCb({
                newDate: currentDate,
                prevDate,
                newTimezone: currentTz,
                reason: changedDate ? 'MIDNIGHT_ROLLOVER' : 'TIMEZONE_CHANGE'
            });
        }
        return Boolean(changedDate || changedTz);
    },

    startMidnightWatcher(onChange) {
        this.stopMidnightWatcher();
        this._onChangeCb = onChange;
        this._lastDateKey = this.todayLocal();
        this._lastTimezone = this.getLocalTimezone();

        this._watcherTimer = setInterval(() => {
            this.checkRollover();
        }, 30000);

        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            this._boundVisibility = () => {
                if (document.visibilityState === 'visible') this.checkRollover();
            };
            document.addEventListener('visibilitychange', this._boundVisibility);
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            this._boundFocus = () => this.checkRollover();
            window.addEventListener('focus', this._boundFocus);
        }
    },

    stopMidnightWatcher() {
        if (this._watcherTimer) {
            clearInterval(this._watcherTimer);
            this._watcherTimer = null;
        }
        if (this._boundVisibility && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', this._boundVisibility);
            this._boundVisibility = null;
        }
        if (this._boundFocus && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
            window.removeEventListener('focus', this._boundFocus);
            this._boundFocus = null;
        }
    }
};

const ComebackIntelligence = {
    /**
     * Deterministic task priority score for intelligent ordering (higher = do sooner).
     * Never modifies locked/fixed task definitions.
     */
    scoreTaskPriority(task, ctx = {}) {
        const today = ctx.today || ComebackClock.todayLocal();
        const daysToGate = ctx.daysToGate !== undefined ? ctx.daysToGate : 999;
        let score = 0;

        // Completed tasks sink to bottom visually while staying recorded
        if (task.completed) return -1000;

        // User-defined priority weight
        const prioMap = { URGENT: 45, HIGH: 30, MEDIUM: 15, LOW: 5 };
        score += prioMap[String(task.priority || 'MEDIUM').toUpperCase()] || 15;

        // Locked tasks get a stability boost so user commitments surface clearly
        if (task.locked) score += 20;

        // Rescheduled / previously missed boost
        if (task.isOverdue || task.originalDate) score += 25;

        // Upcoming exam proximity boost (GATE 2027)
        const cat = String(task.category || '').toLowerCase();
        if (cat.includes('gate') && daysToGate >= 0 && daysToGate <= 45) {
            score += Math.max(10, 45 - daysToGate);
        }

        // Core placement / DSA / System Design weighting
        if (cat.includes('dsa')) score += 14;
        if (cat.includes('system design')) score += 12;
        if (cat.includes('mock') || cat.includes('placement')) score += 18;

        // Deadline proximity from linked roadmap topic
        if (task.targetDate) {
            const daysLeft = DateUtils.daysBetween(today, task.targetDate);
            if (daysLeft < 0) score += 35; // overdue roadmap topic
            else if (daysLeft <= 3) score += 28;
            else if (daysLeft <= 7) score += 18;
            else if (daysLeft <= 14) score += 10;
        }

        // Current phase alignment boost
        if (ctx.phaseId && task.phaseId === ctx.phaseId) {
            score += 8;
        }

        return score;
    },

    getUpcomingExams(todayStr = null) {
        const today = todayStr || ComebackClock.todayLocal();
        const exams = [];
        if (typeof COMEBACK_META !== 'undefined' && COMEBACK_META.gateExamDates?.start) {
            const daysLeft = DateUtils.daysBetween(today, COMEBACK_META.gateExamDates.start);
            exams.push({
                id: 'exam_gate_2027',
                name: 'GATE 2027 (Computer Science)',
                date: COMEBACK_META.gateExamDates.start,
                label: COMEBACK_META.gateExamDates.label,
                targetFinishDate: COMEBACK_META.gateExamDates.targetFinishDate,
                daysLeft,
                isPast: daysLeft < 0,
                urgency: daysLeft < 0 ? 'DONE' : (daysLeft <= 14 ? 'CRITICAL' : (daysLeft <= 45 ? 'HIGH' : 'UPCOMING'))
            });
        }
        if (typeof COMEBACK_META !== 'undefined' && COMEBACK_META.placementTargets?.periodStart) {
            const daysLeft = DateUtils.daysBetween(today, COMEBACK_META.placementTargets.periodStart);
            exams.push({
                id: 'exam_placements_2027',
                name: 'Campus Placements (Josh Tech & Three Meadows)',
                date: COMEBACK_META.placementTargets.periodStart,
                label: COMEBACK_META.placementTargets.periodLabel,
                daysLeft,
                isPast: daysLeft < 0,
                urgency: daysLeft < 0 ? 'ACTIVE' : (daysLeft <= 30 ? 'HIGH' : 'UPCOMING')
            });
        }
        return exams;
    },

    /**
     * Build unified Intelligent Planner dataset combining real FORGE & COMEBACK records.
     * Prevents duplicates and preserves locked/fixed tasks.
     */
    getUnifiedPlanner(todayStr = null) {
        const today = todayStr || ComebackClock.todayLocal();
        const st = Store.getComebackState();
        const phase = ComebackRecovery.getPhaseForDate(today);
        const allTopics = ComebackRecovery.getAllCanonicalTopics();
        const topicById = {};
        allTopics.forEach(t => { topicById[t.id] = t; });

        const exams = this.getUpcomingExams(today);
        const gateExam = exams.find(e => e.id === 'exam_gate_2027');
        const daysToGate = gateExam ? gateExam.daysLeft : 999;

        const ctx = { today, phaseId: phase.id, daysToGate };

        // 1. COMEBACK Checklist tasks for today
        const cbChecklist = (typeof ComebackActivity !== 'undefined')
            ? ComebackActivity.getChecklistForDate(today)
            : [];

        const seenTitles = new Set();
        const todayTasks = [];

        cbChecklist.forEach(t => {
            const linked = t.linkedTopicId ? topicById[t.linkedTopicId] : null;
            const normKey = `${String(t.title || '').trim().toLowerCase()}`;
            if (seenTitles.has(normKey)) return;
            seenTitles.add(normKey);
            const enriched = {
                ...t,
                source: 'COMEBACK',
                targetDate: linked ? linked.targetDate : null,
                phaseId: phase.id,
                isOverdue: Boolean(linked && !t.completed && linked.targetDate && linked.targetDate < today)
            };
            enriched.priorityScore = this.scoreTaskPriority(enriched, ctx);
            todayTasks.push(enriched);
        });

        // 2. Rescheduled / Recovery Buffer tasks scheduled for today (deduplicated)
        const todayOverrides = (st.scheduleOverrides || {})[today] || [];
        todayOverrides.forEach((ov, idx) => {
            if (!ov || !ov.title) return;
            const normKey = String(ov.title).trim().toLowerCase();
            if (seenTitles.has(normKey)) return;
            seenTitles.add(normKey);
            const enriched = {
                id: ov.id || `ov_${today}_${idx}`,
                overrideIdx: idx,
                title: ov.title,
                category: 'Recovery Buffer',
                scheduledTime: 'Flexible',
                estimatedMinutes: Number(ov.estimatedMinutes || 45),
                priority: ov.priority || 'MEDIUM',
                completed: !!ov.completed,
                originalDate: ov.originalDate,
                source: 'RECOVERY',
                isOverdue: Boolean(ov.originalDate && ov.originalDate < today && !ov.completed)
            };
            enriched.priorityScore = this.scoreTaskPriority(enriched, ctx);
            todayTasks.push(enriched);
        });

        // 3. General FORGE Today's Tasks from Store.getDayData(today) (read-only unified view, zero duplication)
        let forgeTasks = [];
        try {
            if (typeof Store !== 'undefined' && typeof Store.getDayData === 'function') {
                const dayData = Store.getDayData(today);
                const rawTasks = Array.isArray(dayData?.tasks) ? dayData.tasks : [];
                forgeTasks = rawTasks.filter(ft => ft && ft.title && ft.isStudy !== false).map(ft => {
                    const completed = String(ft.status || '').toUpperCase() === 'COMPLETED';
                    const timeStr = ft.startTime && ft.endTime ? `${ft.startTime} – ${ft.endTime}` : (ft.startTime || 'Scheduled');
                    const enriched = {
                        id: `forge_${ft.id}`,
                        forgeTaskId: ft.id,
                        title: ft.title,
                        category: ft.category || 'FORGE Plan',
                        scheduledTime: timeStr,
                        estimatedMinutes: 60,
                        priority: 'MEDIUM',
                        completed,
                        locked: Boolean(ft.isFixed || ft.isBlock),
                        source: 'FORGE_DAY'
                    };
                    enriched.priorityScore = this.scoreTaskPriority(enriched, ctx);
                    return enriched;
                });
            }
        } catch {}

        // Sort today's tasks intelligently (locked/high-score incomplete first, completed last)
        const prioritizedToday = [...todayTasks].sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return (b.priorityScore || 0) - (a.priorityScore || 0);
        });

        // 4. Upcoming 7-day schedule
        const upcomingSchedule = [];
        for (let i = 1; i <= 7; i++) {
            const dt = DateUtils.parseDate(today);
            dt.setDate(dt.getDate() + i);
            const dStr = DateUtils.toDateStr(dt);
            const dPhase = ComebackRecovery.getPhaseForDate(dStr);
            const dType = ComebackRecovery.getDayTypeForDate(dStr);
            const tt = (typeof COMEBACK_TIMETABLES !== 'undefined' ? COMEBACK_TIMETABLES[dType] : null) || { blocks: [] };
            const studyCount = (tt.blocks || []).filter(b => b.isStudy).length;
            const bufferCount = ((st.scheduleOverrides || {})[dStr] || []).filter(x => !x.completed).length;
            const dueTopics = allTopics.filter(t => !t.completed && t.targetDate === dStr);
            upcomingSchedule.push({
                date: dStr,
                label: dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }),
                phaseCode: dPhase.code,
                dayType: dType,
                studyBlocks: studyCount,
                bufferTasks: bufferCount,
                dueTopics: dueTopics.map(t => ({ id: t.id, name: t.name, trackName: t.trackName }))
            });
        }

        // 5. Overdue roadmap topics
        const overdueTopics = allTopics
            .filter(t => !t.completed && t.targetDate && t.targetDate < today)
            .sort((a, b) => a.targetDate.localeCompare(b.targetDate));

        // 6. Pending tasks today
        const pendingTasks = prioritizedToday.filter(t => !t.completed);

        // 7. Upcoming milestones (next 8 incomplete roadmap deadlines >= today)
        const upcomingMilestones = allTopics
            .filter(t => !t.completed && t.targetDate && t.targetDate >= today)
            .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
            .slice(0, 8);

        return {
            today,
            phase,
            prioritizedToday,
            forgeTasks,
            pendingTasks,
            upcomingSchedule,
            overdueTopics,
            exams,
            upcomingMilestones
        };
    },

    getPrimaryMission(todayStr = null) {
        const planner = this.getUnifiedPlanner(todayStr);
        if (planner.pendingTasks.length > 0) {
            return planner.pendingTasks[0];
        }
        if (planner.overdueTopics.length > 0) {
            const t = planner.overdueTopics[0];
            return {
                title: `[Catch-up] ${t.name}`,
                category: t.trackName,
                estimatedMinutes: 60,
                priority: 'HIGH',
                scheduledTime: 'Today Buffer',
                isOverdue: true,
                linkedTopicId: t.id
            };
        }
        if (planner.upcomingMilestones.length > 0) {
            const m = planner.upcomingMilestones[0];
            return {
                title: m.name,
                category: m.trackName,
                estimatedMinutes: 60,
                priority: 'MEDIUM',
                scheduledTime: `Due ${m.targetDate}`,
                linkedTopicId: m.id,
                allTodayDone: true
            };
        }
        return null;
    },

    /**
     * "FORGE RECOMMENDS" — Authentic, data-driven recommendations derived strictly from stored records.
     */
    getRecommendations(todayStr = null) {
        const today = todayStr || ComebackClock.todayLocal();
        const allTopics = ComebackRecovery.getAllCanonicalTopics();
        const recs = [];

        const wk = (typeof ComebackActivity !== 'undefined')
            ? ComebackActivity.getStreakAndWeeklyStats(today)
            : { currentStreak: 0, longestStreak: 0, totalActiveDays: 0, weeklyConsistencyPct: 0, weeklyActiveDays: 0 };

        const todayChecklist = (typeof ComebackActivity !== 'undefined')
            ? ComebackActivity.getChecklistForDate(today)
            : [];
        const todayDone = todayChecklist.filter(t => t.completed).length;

        // 1. Prerequisite check: pending Core Java basics before React
        const javaPending = allTopics.filter(t => t.trackId === 'java' && !t.completed && t.targetDate && t.targetDate <= '2027-01-12');
        const reactTopic = allTopics.find(t => t.id === 'web_2_1');
        if (javaPending.length > 0 && reactTopic && !reactTopic.completed) {
            recs.push({
                id: 'rec_java_before_react',
                severity: 'high',
                icon: '☕',
                title: `Complete ${javaPending[0].name} before advancing deeper into React.`,
                reason: `${javaPending.length} foundational Java topic(s) remain pending for Phase 1 placements.`,
                actionLabel: 'Open Core Java',
                targetTab: 'java'
            });
        }

        // 2. Approaching GATE 2027 exam with incomplete syllabus
        const exams = this.getUpcomingExams(today);
        const gateExam = exams.find(e => e.id === 'exam_gate_2027');
        const gatePending = allTopics.filter(t => t.trackId === 'gate' && !t.completed);
        if (gateExam && gateExam.daysLeft >= 0 && gateExam.daysLeft <= 60 && gatePending.length > 0) {
            recs.push({
                id: 'rec_gate_urgency',
                severity: gateExam.daysLeft <= 21 ? 'critical' : 'high',
                icon: '🎓',
                title: `GATE 2027 is in ${gateExam.daysLeft} day(s). Prioritize the ${gatePending.length} incomplete syllabus block(s).`,
                reason: `Next pending: ${gatePending[0].name} (target ${gatePending[0].targetDate}).`,
                actionLabel: 'Open GATE 2027',
                targetTab: 'gate'
            });
        }

        // 3. Overdue roadmap topics
        const overdue = allTopics.filter(t => !t.completed && t.targetDate && t.targetDate < today);
        if (overdue.length > 0) {
            recs.push({
                id: 'rec_overdue_topics',
                severity: 'warning',
                icon: '🛡️',
                title: `You have ${overdue.length} overdue roadmap topic(s) requiring recovery.`,
                reason: `Earliest overdue: ${overdue[0].name} (${overdue[0].targetDate}). Use non-destructive recovery to spread catch-up.`,
                actionLabel: 'Recover Schedule',
                actionType: 'recovery'
            });
        }

        // 4. Real DSA progress insight
        if (typeof DSAEngine !== 'undefined' && typeof DSAEngine.getStats === 'function') {
            const dsa = DSAEngine.getStats();
            const remaining = Math.max(0, (dsa.total || 0) - (dsa.solved || 0));
            if (remaining > 0 && dsa.percent < 100) {
                recs.push({
                    id: 'rec_dsa_consistency',
                    severity: 'medium',
                    icon: '🧠',
                    title: `DSA is at ${dsa.percent || 0}% (${dsa.solved || 0}/${dsa.total || 443} solved).`,
                    reason: `Consistent daily Striver A2Z reps lock in both GATE PDS/Algo and placement rounds.`,
                    actionLabel: 'Open DSA',
                    targetView: 'dsa'
                });
            }
        }

        // 5. Streak protection alert
        if (wk.currentStreak > 0 && todayDone === 0) {
            recs.push({
                id: 'rec_streak_protect',
                severity: 'high',
                icon: '🔥',
                title: `Protect your ${wk.currentStreak}-day streak today.`,
                reason: `Complete at least 1 scheduled task before midnight (${ComebackClock.getLocalTimezone()}) to keep it alive.`,
                actionLabel: 'Go to Today',
                targetTab: 'daily'
            });
        }

        // 6. Weekly consistency check
        if (wk.totalActiveDays > 0 && wk.weeklyConsistencyPct < 60) {
            recs.push({
                id: 'rec_weekly_consistency',
                severity: 'warning',
                icon: '📉',
                title: `Weekly consistency is at ${wk.weeklyConsistencyPct}% (${wk.weeklyActiveDays}/7 active days).`,
                reason: `Aim for 1 focused high-priority block daily rather than overloading catch-up days.`,
                actionLabel: 'Open Planner',
                targetTab: 'planner'
            });
        }

        // 7. Clean onboarding state if user has zero recorded completions yet
        if (recs.length === 0) {
            recs.push({
                id: 'rec_start_today',
                severity: 'medium',
                icon: '⚡',
                title: 'Start with one focused study block today.',
                reason: 'Complete any task in your Daily Command Center to begin tracking authentic streaks, heatmap activity, and analytics.',
                actionLabel: 'Start Daily Plan',
                targetTab: 'daily'
            });
        }

        return recs.slice(0, 5);
    },

    getRecoveryProgress(todayStr = null) {
        const today = todayStr || ComebackClock.todayLocal();
        const st = Store.getComebackState();
        const actMap = (typeof ComebackActivity !== 'undefined')
            ? ComebackActivity.getDailyActivityMap(today)
            : {};

        // Count missed days in the last 14 days (starting from max(startDate, today - 13) through yesterday)
        const startIso = (typeof COMEBACK_META !== 'undefined' && COMEBACK_META.startDate) ? COMEBACK_META.startDate : today;
        let missedDays = 0;
        let trackedDays = 0;
        for (let i = 1; i <= 14; i++) {
            const dt = DateUtils.parseDate(today);
            dt.setDate(dt.getDate() - i);
            const dStr = DateUtils.toDateStr(dt);
            if (dStr < startIso) continue;
            trackedDays++;
            const dayAct = actMap[dStr];
            if (!dayAct || dayAct.completedCount <= 0) missedDays++;
        }

        // Track actual recovery buffer items scheduled across all dates
        let totalRecoveryItems = 0;
        let completedRecoveryItems = 0;
        Object.values(st.scheduleOverrides || {}).forEach(arr => {
            if (!Array.isArray(arr)) return;
            arr.forEach(item => {
                totalRecoveryItems++;
                if (item && item.completed) completedRecoveryItems++;
            });
        });

        const recoveryPct = totalRecoveryItems > 0
            ? Math.round((completedRecoveryItems / totalRecoveryItems) * 100)
            : 0;

        return {
            missedDays,
            trackedDays,
            totalRecoveryItems,
            completedRecoveryItems,
            recoveryPct,
            plansCount: Array.isArray(st.recoveryPlans) ? st.recoveryPlans.length : 0
        };
    },

    getNotifications(todayStr = null) {
        const today = todayStr || ComebackClock.todayLocal();
        const notes = [];
        const allTopics = ComebackRecovery.getAllCanonicalTopics();
        const overdue = allTopics.filter(t => !t.completed && t.targetDate && t.targetDate < today);
        if (overdue.length > 0) {
            notes.push({
                id: 'notif_overdue',
                icon: '⚠️',
                title: `${overdue.length} overdue roadmap topic(s)`,
                detail: `Next: ${overdue[0].name}`,
                tab: 'planner'
            });
        }

        const exams = this.getUpcomingExams(today);
        const gate = exams.find(e => e.id === 'exam_gate_2027');
        if (gate && gate.daysLeft >= 0 && gate.daysLeft <= 60) {
            notes.push({
                id: 'notif_gate',
                icon: '🎓',
                title: `GATE 2027 in ${gate.daysLeft} day(s)`,
                detail: `Target syllabus finish: ${gate.targetFinishDate}`,
                tab: 'gate'
            });
        }

        const jan10 = ComebackRecovery.getJan10Status(today);
        if (jan10.needsAttention) {
            notes.push({
                id: 'notif_jan10',
                icon: '⏰',
                title: 'Jan 10 routine transition pending',
                detail: 'Configure 6:00 AM gym & 9:00 AM college hours.',
                tab: 'daily'
            });
        }

        const rec = this.getRecoveryProgress(today);
        if (rec.missedDays > 0) {
            notes.push({
                id: 'notif_missed',
                icon: '🛡️',
                title: `${rec.missedDays} missed day(s) in recent window`,
                detail: 'Open Recover My Schedule to spread catch-up safely.',
                actionType: 'recovery'
            });
        }

        if (typeof SyncEngine !== 'undefined' && typeof SyncEngine.getSyncStatus === 'function') {
            const s = SyncEngine.getSyncStatus();
            if (!s.isOnline || s.status === 'OFFLINE') {
                notes.push({
                    id: 'notif_offline',
                    icon: '📡',
                    title: 'Offline mode active',
                    detail: `${s.pendingCount} pending change(s) queued safely locally.`,
                    tab: 'overview'
                });
            } else if (s.status === 'ERROR') {
                notes.push({
                    id: 'notif_sync_err',
                    icon: '☁️',
                    title: 'Cloud sync needs attention',
                    detail: `${s.pendingCount} pending change(s) preserved locally.`,
                    tab: 'overview'
                });
            }
        }

        return notes;
    }
};

if (typeof window !== 'undefined') {
    window.ComebackClock = ComebackClock;
    window.ComebackIntelligence = ComebackIntelligence;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ComebackClock, ComebackIntelligence };
}
