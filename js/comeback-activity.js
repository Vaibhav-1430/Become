/**
 * FORGE — COMEBACK Activity Heatmap, Streak Engine & Daily Checklist Generator
 * - Real 365-day GitHub-style contribution heatmap (no fake activity, no future dates)
 * - Genuine local-date streak calculation (current, longest, total active days, weekly consistency)
 * - Roadmap & timetable-driven TODAY'S COMEBACK CHECKLIST with timer integration
 */

const ComebackActivity = {
    /**
     * Convert an ISO timestamp or date string into local YYYY-MM-DD (Asia/Kolkata).
     */
    toLocalDateKey(isoOrDate) {
        if (!isoOrDate) return '';
        if (typeof ComebackClock !== 'undefined' && typeof ComebackClock.toLocalDateKey === 'function') {
            return ComebackClock.toLocalDateKey(isoOrDate);
        }
        const s = String(isoOrDate).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        try {
            const dt = new Date(s);
            if (isNaN(dt.getTime())) return '';
            return dt.toLocaleDateString('en-CA', { timeZone: (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.TIMEZONE) || 'Asia/Kolkata' });
        } catch {
            return '';
        }
    },

    /**
     * Find the active (or next incomplete) roadmap topic for a track on a given date.
     */
    findActiveTopicForTrack(trackId, dateStr) {
        const all = ComebackRecovery.getAllCanonicalTopics().filter(t => t.trackId === trackId);
        // 1. Incomplete topic whose date window covers dateStr
        const inWindow = all.find(t => !t.completed && t.startDate <= dateStr && t.targetDate >= dateStr);
        if (inWindow) return inWindow;
        // 2. First incomplete topic in that track
        const nextInc = all.find(t => !t.completed);
        if (nextInc) return nextInc;
        return all[all.length - 1] || null;
    },

    /**
     * Generate TODAY'S COMEBACK CHECKLIST deterministically from:
     * - Master Study Timetable (phase + dayType)
     * - PDF-derived Roadmap topics for that date
     * Merges with saved completion state without deleting unchecked tasks.
     */
    getChecklistForDate(dateStr) {
        const d = dateStr || DateUtils.todayIST();
        const st = Store.getComebackState();
        st.checklist = st.checklist || {};
        const savedList = Array.isArray(st.checklist[d]) ? st.checklist[d] : [];
        const savedById = {};
        savedList.forEach(item => { savedById[item.id] = item; });

        const phase = ComebackRecovery.getPhaseForDate(d);
        const dayType = ComebackRecovery.getDayTypeForDate(d);
        const tt = COMEBACK_TIMETABLES[dayType] || COMEBACK_TIMETABLES.free;

        const generated = [];
        const studyBlocks = (tt.blocks || []).filter(b => b.isStudy);

        studyBlocks.forEach(b => {
            const phaseDesc = b.phases ? (b.phases[phase.id] || '') : (b.allPhases || '');
            let category = 'Study';
            let title = phaseDesc;
            let linkedTopicId = null;
            let priority = 'MEDIUM';

            if (b.track === 'dsa') {
                category = 'DSA';
                title = phase.id === 'phase1'
                    ? 'DSA: Solve 2 Striver A2Z problems from Step 7 Recursion in C++ (with dry runs)'
                    : phaseDesc;
                priority = 'HIGH';
            } else if (b.track === 'java_or_aiml') {
                if (phase.id === 'phase1' || phase.id === 'phase2') {
                    category = 'Core Java';
                    const t = this.findActiveTopicForTrack('java', d);
                    title = t ? `Core Java: ${t.name}` : phaseDesc;
                    linkedTopicId = t ? t.id : null;
                } else {
                    category = 'AI & ML';
                    const t = this.findActiveTopicForTrack('aiml', d);
                    title = t ? `AI & ML: ${t.name} (lectures + code)` : phaseDesc;
                    linkedTopicId = t ? t.id : null;
                }
            } else if (b.track === 'web_or_aiml') {
                if (phase.id === 'phase1' || phase.id === 'phase2') {
                    category = d >= '2027-02-07' ? 'DevOps' : (d >= '2027-01-17' ? 'Backend' : 'Web Dev');
                    const t = this.findActiveTopicForTrack('web', d);
                    title = t ? `${category}: ${t.name}` : phaseDesc;
                    linkedTopicId = t ? t.id : null;
                } else {
                    category = 'AI & ML';
                    const t = this.findActiveTopicForTrack('aiml', d);
                    title = t ? `AI & ML Hands-On: ${t.name}` : phaseDesc;
                    linkedTopicId = t ? t.id : null;
                }
            } else if (b.track === 'sysdesign') {
                category = 'System Design';
                const t = this.findActiveTopicForTrack('sysdesign', d);
                title = t ? `System Design: ${t.name}` : phaseDesc;
                linkedTopicId = t ? t.id : null;
                priority = 'HIGH';
            } else if (b.track === 'gate_or_placement') {
                if (d <= '2027-02-05') {
                    category = 'GATE 2027';
                    const t = this.findActiveTopicForTrack('gate', d);
                    title = t ? `GATE CS: ${t.name} + PYQs` : phaseDesc;
                    linkedTopicId = t ? t.id : null;
                    priority = 'HIGH';
                } else {
                    category = 'Placement';
                    title = phaseDesc;
                }
            } else if (b.track === 'revision') {
                category = 'Sunday Revision';
                title = phaseDesc;
            } else if (b.track === 'mock') {
                category = 'Sunday Mock';
                title = phaseDesc;
                priority = 'HIGH';
            } else if (b.track === 'project') {
                category = 'Sunday Project';
                title = phaseDesc;
            } else if (b.track === 'mistakes_plan') {
                category = 'Mistake Bank';
                title = phaseDesc;
            }

            const id = `chk_${d}_${b.id}`;
            const prev = savedById[id] || {};
            if (prev.deleted) return; // Safely respect user-deleted generated task
            generated.push({
                id,
                blockId: b.id,
                title: prev.title || title,
                category: prev.category || category,
                scheduledTime: prev.scheduledTime || b.time,
                estimatedMinutes: prev.estimatedMinutes !== undefined ? Number(prev.estimatedMinutes) : (b.plannedMinutes || 60),
                priority: prev.priority || priority,
                linkedTopicId: prev.linkedTopicId !== undefined ? prev.linkedTopicId : linkedTopicId,
                completed: !!prev.completed,
                status: prev.completed ? 'COMPLETED' : (prev.status || 'PENDING'),
                completedAt: prev.completedAt || null,
                notes: prev.notes || '',
                actualSeconds: Number(prev.actualSeconds || 0),
                pausedSeconds: Number(prev.pausedSeconds || 0),
                rescheduledTo: prev.rescheduledTo || null,
                locked: Boolean(prev.locked),
                isCustom: false
            });
        });

        // Include any custom/rescheduled items already saved for this date
        savedList.forEach(item => {
            if (item && !item.deleted && !generated.some(g => g.id === item.id)) {
                generated.push(item);
            }
        });

        return generated;
    },

    /**
     * Save checklist state for a date.
     */
    saveChecklistForDate(dateStr, list) {
        const st = Store.getComebackState();
        st.checklist = st.checklist || {};
        st.checklist[dateStr] = list;
        Store.setComebackState(st);
    },

    addCustomChecklistTask(dateStr, taskData) {
        const d = dateStr || DateUtils.todayIST();
        const title = String(taskData?.title || '').trim();
        if (!title) return null;
        const st = Store.getComebackState();
        st.checklist = st.checklist || {};
        const current = Array.isArray(st.checklist[d]) ? [...st.checklist[d]] : [];
        const newTask = {
            id: `chk_custom_${d}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            blockId: null,
            title,
            category: taskData.category || 'Custom',
            scheduledTime: taskData.scheduledTime || 'Flexible',
            estimatedMinutes: Math.max(5, Number(taskData.estimatedMinutes) || 45),
            priority: taskData.priority || 'MEDIUM',
            linkedTopicId: taskData.linkedTopicId || null,
            completed: false,
            status: 'PENDING',
            completedAt: null,
            notes: '',
            actualSeconds: 0,
            pausedSeconds: 0,
            rescheduledTo: null,
            isCustom: true
        };
        current.push(newTask);
        st.checklist[d] = current;
        Store.setComebackState(st);
        return newTask;
    },

    updateChecklistTask(dateStr, taskId, updates) {
        const d = dateStr || DateUtils.todayIST();
        const list = this.getChecklistForDate(d);
        const task = list.find(t => t.id === taskId);
        if (!task) return false;
        if (updates.title !== undefined && String(updates.title).trim()) task.title = String(updates.title).trim();
        if (updates.category !== undefined && String(updates.category).trim()) task.category = String(updates.category).trim();
        if (updates.priority !== undefined) task.priority = updates.priority;
        if (updates.estimatedMinutes !== undefined) task.estimatedMinutes = Math.max(5, Number(updates.estimatedMinutes) || task.estimatedMinutes);
        if (updates.scheduledTime !== undefined) task.scheduledTime = String(updates.scheduledTime).trim() || task.scheduledTime;
        if (updates.locked !== undefined) task.locked = Boolean(updates.locked);
        this.saveChecklistForDate(d, list);
        return true;
    },

    setChecklistPriority(dateStr, taskId, priority) {
        const valid = ['HIGH', 'MEDIUM', 'LOW'];
        const normalized = valid.includes(String(priority || '').toUpperCase()) ? String(priority).toUpperCase() : 'MEDIUM';
        return this.updateChecklistTask(dateStr, taskId, { priority: normalized });
    },

    toggleChecklistLock(dateStr, taskId) {
        const d = dateStr || (typeof ComebackClock !== 'undefined' ? ComebackClock.todayLocal() : DateUtils.todayIST());
        const list = this.getChecklistForDate(d);
        const task = list.find(t => t.id === taskId);
        if (!task) return null;
        task.locked = !task.locked;
        this.saveChecklistForDate(d, list);
        return task.locked;
    },

    deleteChecklistTask(dateStr, taskId) {
        const d = dateStr || DateUtils.todayIST();
        const st = Store.getComebackState();
        st.checklist = st.checklist || {};
        const saved = Array.isArray(st.checklist[d]) ? [...st.checklist[d]] : [];
        const isGenerated = /^chk_\d{4}-\d{2}-\d{2}_/.test(taskId) && !taskId.startsWith('chk_custom_');
        if (isGenerated) {
            const idx = saved.findIndex(t => t.id === taskId);
            if (idx >= 0) saved[idx] = { ...saved[idx], deleted: true };
            else saved.push({ id: taskId, deleted: true });
        } else {
            const idx = saved.findIndex(t => t.id === taskId);
            if (idx >= 0) saved.splice(idx, 1);
        }
        // Cancel active timer if it was running on the deleted task
        if (st.activeTimer && st.activeTimer.dateKey === d && st.activeTimer.blockId === taskId) {
            st.activeTimer = null;
        }
        st.checklist[d] = saved;
        Store.setComebackState(st);
        return true;
    },

    /**
     * Keep linked checklist task in sync when a roadmap topic is toggled from a roadmap tab.
     */
    syncLinkedTopicToChecklist(topicId, completed) {
        const st = Store.getComebackState();
        if (!st.checklist || typeof st.checklist !== 'object') return false;
        let changed = false;
        Object.keys(st.checklist).forEach(d => {
            const items = st.checklist[d];
            if (!Array.isArray(items)) return;
            items.forEach(item => {
                if (item && item.linkedTopicId === topicId && !!item.completed !== !!completed) {
                    item.completed = !!completed;
                    item.status = completed ? 'COMPLETED' : 'PENDING';
                    item.completedAt = completed ? new Date().toISOString() : null;
                    changed = true;
                }
            });
        });
        return changed;
    },

    toggleChecklistTask(dateStr, taskId) {
        const list = this.getChecklistForDate(dateStr);
        const task = list.find(t => t.id === taskId);
        if (!task) return;

        task.completed = !task.completed;
        task.status = task.completed ? 'COMPLETED' : 'PENDING';
        task.completedAt = task.completed ? new Date().toISOString() : null;

        // Also update linked roadmap topic completion status if linked
        const st = Store.getComebackState();
        st.checklist = st.checklist || {};
        st.checklist[dateStr] = list;

        if (task.linkedTopicId) {
            st.topics = st.topics || {};
            const prevTop = st.topics[task.linkedTopicId] || {};
            st.topics[task.linkedTopicId] = {
                ...prevTop,
                completed: task.completed,
                status: task.completed ? 'COMPLETED' : 'NOT_STARTED',
                completedAt: task.completed ? new Date().toISOString() : null
            };
        }

        Store.setComebackState(st);
    },

    saveChecklistNote(dateStr, taskId, note) {
        const list = this.getChecklistForDate(dateStr);
        const task = list.find(t => t.id === taskId);
        if (!task) return;
        task.notes = note || '';
        this.saveChecklistForDate(dateStr, list);
        if (typeof showToast === 'function') showToast('Task note saved', 'success');
    },

    rescheduleChecklistTask(dateStr, taskId, targetDateStr = null) {
        const list = this.getChecklistForDate(dateStr);
        const task = list.find(t => t.id === taskId);
        if (!task) return;

        let targetDate = targetDateStr;
        if (!targetDate) {
            const dt = DateUtils.parseDate(dateStr);
            dt.setDate(dt.getDate() + 1);
            targetDate = DateUtils.toDateStr(dt);
        }
        if (targetDate === dateStr) return;

        const st = Store.getComebackState();
        st.scheduleOverrides = st.scheduleOverrides || {};
        st.scheduleOverrides[targetDate] = st.scheduleOverrides[targetDate] || [];
        if (!st.scheduleOverrides[targetDate].some(x => x.id === `resched_${taskId}`)) {
            st.scheduleOverrides[targetDate].push({
                id: `resched_${taskId}`,
                title: `[${task.category}] ${task.title}`,
                originalDate: dateStr,
                priority: task.priority,
                estimatedMinutes: task.estimatedMinutes,
                completed: false
            });
        }
        task.rescheduledTo = targetDate;
        task.status = 'RESCHEDULED';
        st.checklist = st.checklist || {};
        st.checklist[dateStr] = list;
        Store.setComebackState(st);
        if (typeof showToast === 'function') showToast(`Task scheduled into ${targetDate} buffer (original roadmap unchanged)`, 'info');
    },

    /**
     * Calculate genuine activity map across all recorded dates <= todayStr.
     * Never counts future dates, never counts incomplete/abandoned tasks or mere timer starts.
     */
    getDailyActivityMap(todayStr = null) {
        const today = todayStr || DateUtils.todayIST();
        const st = Store.getComebackState();
        const map = {}; // dateStr -> { completedCount, plannedCount, studySeconds, completedItems: [], sessions: [], notes: [] }

        const ensureDay = (d) => {
            if (!d || d > today) return null;
            if (!map[d]) {
                map[d] = {
                    date: d,
                    completedCount: 0,
                    plannedCount: 0,
                    studySeconds: 0,
                    completedIds: new Set(),
                    completedItems: [],
                    sessions: [],
                    notes: []
                };
            }
            return map[d];
        };

        // 1. Completed checklist tasks
        Object.entries(st.checklist || {}).forEach(([d, items]) => {
            const day = ensureDay(d);
            if (!day || !Array.isArray(items)) return;
            const visibleItems = items.filter(it => it && !it.deleted);
            day.plannedCount = Math.max(day.plannedCount, visibleItems.length);
            visibleItems.forEach(item => {
                if (item.completed) {
                    const key = `chk:${item.id}`;
                    if (!day.completedIds.has(key)) {
                        day.completedIds.add(key);
                        day.completedCount++;
                        day.completedItems.push({ type: 'Checklist', title: item.title, category: item.category });
                    }
                    if (item.notes) day.notes.push(item.notes);
                }
            });
        });

        // 1b. Completed rescheduled / override tasks
        Object.entries(st.scheduleOverrides || {}).forEach(([d, items]) => {
            const day = ensureDay(d);
            if (!day || !Array.isArray(items)) return;
            items.forEach(ov => {
                if (ov && ov.completed) {
                    const key = `ov:${ov.id}`;
                    if (!day.completedIds.has(key)) {
                        day.completedIds.add(key);
                        day.completedCount++;
                        day.completedItems.push({ type: 'Rescheduled', title: ov.title, category: ov.priority || 'Recovery' });
                    }
                }
            });
        });

        // 2. Completed timetable blocks
        Object.entries(st.dailyBlocks || {}).forEach(([key, rec]) => {
            const [d, blockId] = key.split('::');
            const day = ensureDay(d);
            if (!day || !rec) return;
            if (rec.status === 'COMPLETED') {
                const uid = `blk:${blockId}`;
                if (!day.completedIds.has(uid)) {
                    day.completedIds.add(uid);
                    day.completedCount++;
                    day.completedItems.push({ type: 'Timetable Block', title: blockId, category: rec.phaseId || 'Study' });
                }
                if (rec.notes) day.notes.push(rec.notes);
            }
        });

        // 3. Completed roadmap topics (attributed to their local completion date)
        Object.entries(st.topics || {}).forEach(([topicId, rec]) => {
            if (!rec || !rec.completed || !rec.completedAt) return;
            const d = this.toLocalDateKey(rec.completedAt);
            const day = ensureDay(d);
            if (!day) return;
            const uid = `top:${topicId}`;
            if (!day.completedIds.has(uid)) {
                day.completedIds.add(uid);
                day.completedCount++;
                day.completedItems.push({ type: 'Roadmap Topic', title: topicId, category: 'Roadmap' });
            }
            if (rec.notes) day.notes.push(rec.notes);
        });

        // 4. Daily System Design logs
        Object.entries(st.sysDesignLogs || {}).forEach(([d, rec]) => {
            const day = ensureDay(d);
            if (!day || !rec || !rec.completed) return;
            const uid = `sd:${d}`;
            if (!day.completedIds.has(uid)) {
                day.completedIds.add(uid);
                day.completedCount++;
                day.completedItems.push({ type: 'System Design', title: `Daily System Design (${rec.minutes || 45}m)`, category: 'System Design' });
            }
            if (rec.notes) day.notes.push(rec.notes);
        });

        // 5. Recorded study sessions (actual study duration only; paused time already excluded)
        (st.sessions || []).forEach(s => {
            const day = ensureDay(s.dateKey);
            if (!day) return;
            const sec = Number(s.actualSeconds || 0);
            if (sec > 0) {
                day.studySeconds += sec;
                day.sessions.push(s);
            }
        });

        return map;
    },

    getActivityLevel(completedCount) {
        if (!completedCount || completedCount <= 0) return 0;
        if (completedCount === 1) return 1;
        if (completedCount === 2) return 2;
        if (completedCount <= 4) return 3;
        return 4;
    },

    /**
     * Genuine Streak & Weekly Consistency stats (local calendar dates, no future dates).
     */
    getStreakAndWeeklyStats(todayStr = null) {
        const today = todayStr || DateUtils.todayIST();
        const actMap = this.getDailyActivityMap(today);
        const allDates = Object.keys(actMap).filter(d => d <= today && actMap[d].completedCount > 0).sort();

        const totalActiveDays = allDates.length;

        // Current streak (consecutive days ending today, or yesterday if today is still in progress)
        let currentStreak = 0;
        const curDt = DateUtils.parseDate(today);
        for (let i = 0; i < 400; i++) {
            const dStr = DateUtils.toDateStr(curDt);
            const active = actMap[dStr] && actMap[dStr].completedCount > 0;
            if (active) {
                currentStreak++;
                curDt.setDate(curDt.getDate() - 1);
            } else {
                if (i === 0) {
                    curDt.setDate(curDt.getDate() - 1);
                    continue;
                }
                break;
            }
        }

        // Longest streak across all active dates
        let longestStreak = 0;
        let run = 0;
        let prevDate = null;
        allDates.forEach(dStr => {
            if (!prevDate) {
                run = 1;
            } else {
                const diff = Math.round((DateUtils.parseDate(dStr) - DateUtils.parseDate(prevDate)) / 86400000);
                run = diff === 1 ? run + 1 : 1;
            }
            if (run > longestStreak) longestStreak = run;
            prevDate = dStr;
        });

        // Weekly stats (last 7 days ending today)
        let weeklyActiveDays = 0;
        let weeklyCompletedTasks = 0;
        let weeklyPlannedTasks = 0;
        let weeklySeconds = 0;
        const dailyBars = [];

        for (let i = 6; i >= 0; i--) {
            const dt = DateUtils.parseDate(today);
            dt.setDate(dt.getDate() - i);
            const dStr = DateUtils.toDateStr(dt);
            const dayAct = actMap[dStr];
            const completed = dayAct ? dayAct.completedCount : 0;
            const sec = dayAct ? dayAct.studySeconds : 0;
            const dayType = ComebackRecovery.getDayTypeForDate(dStr);
            const defaultPlanned = (COMEBACK_TIMETABLES[dayType]?.blocks || []).filter(b => b.isStudy).length;
            const planned = Math.max(defaultPlanned, dayAct?.plannedCount || 0);

            if (completed > 0) weeklyActiveDays++;
            weeklyCompletedTasks += completed;
            weeklyPlannedTasks += planned;
            weeklySeconds += sec;

            dailyBars.push({
                date: dStr,
                label: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
                completed,
                planned,
                minutes: Math.round(sec / 60)
            });
        }

        const weeklyConsistencyPct = Math.round((weeklyActiveDays / 7) * 100);
        const weeklyHours = Math.round((weeklySeconds / 3600) * 10) / 10;
        const avgDailyMinutes = Math.round((weeklySeconds / 7) / 60);

        return {
            currentStreak,
            longestStreak,
            totalActiveDays,
            weeklyConsistencyPct,
            weeklyActiveDays,
            weeklyCompletedTasks,
            weeklyPlannedTasks,
            weeklyHours,
            avgDailyMinutes,
            dailyBars
        };
    },

    /**
     * Build the 365-day calendar cells ending on todayStr, grouped into Sunday-Saturday weeks.
     */
    getHeatmap365Cells(todayStr = null) {
        const today = todayStr || DateUtils.todayIST();
        const actMap = this.getDailyActivityMap(today);
        const endDt = DateUtils.parseDate(today);
        const startDt = new Date(endDt);
        startDt.setDate(startDt.getDate() - 364);

        const cells = [];
        // Pad leading empty slots so column 0 aligns with Sunday (0..6)
        const startDow = startDt.getDay();
        for (let p = 0; p < startDow; p++) {
            cells.push({ isEmpty: true });
        }

        const cur = new Date(startDt);
        while (cur <= endDt) {
            const dStr = DateUtils.toDateStr(cur);
            const dayType = ComebackRecovery.getDayTypeForDate(dStr);
            const defaultPlanned = (COMEBACK_TIMETABLES[dayType]?.blocks || []).filter(b => b.isStudy).length;
            const act = actMap[dStr];
            const completed = act ? act.completedCount : 0;
            const planned = Math.max(defaultPlanned, act?.plannedCount || 0);
            const studySeconds = act ? act.studySeconds : 0;

            cells.push({
                isEmpty: false,
                date: dStr,
                dayOfMonth: cur.getDate(),
                monthShort: cur.toLocaleDateString('en-US', { month: 'short' }),
                completed,
                planned,
                studySeconds,
                level: this.getActivityLevel(completed),
                completedItems: act ? act.completedItems : [],
                sessions: act ? act.sessions : [],
                notes: act ? act.notes : []
            });
            cur.setDate(cur.getDate() + 1);
        }

        return cells;
    },

    getMonthlyStats(todayStr = null) {
        const today = todayStr || DateUtils.todayIST();
        const actMap = this.getDailyActivityMap(today);
        const monthPrefix = today.slice(0, 7); // YYYY-MM
        let monthCompleted = 0;
        let monthPlanned = 0;
        let monthSeconds = 0;
        let monthActiveDays = 0;

        Object.entries(actMap).forEach(([d, act]) => {
            if (d.startsWith(monthPrefix) && d <= today) {
                monthCompleted += act.completedCount || 0;
                monthPlanned += act.plannedCount || 0;
                monthSeconds += act.studySeconds || 0;
                if (act.completedCount > 0) monthActiveDays++;
            }
        });

        const monthDaysElapsed = Math.max(1, parseInt(today.slice(8, 10), 10) || 1);
        return {
            monthPrefix,
            monthCompleted,
            monthPlanned,
            monthHours: Math.round((monthSeconds / 3600) * 10) / 10,
            monthActiveDays,
            monthDaysElapsed,
            monthConsistencyPct: Math.round((monthActiveDays / monthDaysElapsed) * 100)
        };
    },

    getDayDetail(dateStr) {
        const today = DateUtils.todayIST();
        if (!dateStr || dateStr > today) return null;
        const st = Store.getComebackState();
        const actMap = this.getDailyActivityMap(today);
        const act = actMap[dateStr] || { completedCount: 0, plannedCount: 0, studySeconds: 0, completedItems: [], sessions: [], notes: [] };
        const hasSavedChecklist = Array.isArray((st.checklist || {})[dateStr]);
        const isAfterStart = typeof COMEBACK_META !== 'undefined' && dateStr >= COMEBACK_META.startDate;
        const checklist = (hasSavedChecklist || isAfterStart) ? this.getChecklistForDate(dateStr) : [];
        const missed = checklist.filter(t => !t.completed);

        return {
            date: dateStr,
            formattedDate: DateUtils.formatDateLong(dateStr),
            completedCount: act.completedCount,
            plannedCount: Math.max(checklist.length, act.plannedCount),
            studySeconds: act.studySeconds,
            level: this.getActivityLevel(act.completedCount),
            completedItems: act.completedItems,
            missedTasks: missed,
            sessions: act.sessions,
            notes: act.notes
        };
    }
};
