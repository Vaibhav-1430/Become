/**
 * FORGE — COMEBACK Phase Resolver, Routine Transition & Recovery Engine
 * - Automatic date-driven Phase 1..4 detection
 * - Automatic Day Type detection (Winter Break / 6th Sem College / Sunday)
 * - Jan 10, 2027 Routine Change handler (configurable, never invents missing college timetable)
 * - Realistic Recovery Engine (never overwrites original roadmap, never auto-completes)
 */

const ComebackRecovery = {
    /**
     * Automatically resolve the active timetable phase for a YYYY-MM-DD date.
     */
    getPhaseForDate(dateStr) {
        const d = dateStr || DateUtils.todayIST();
        const phases = typeof COMEBACK_TIMETABLE_PHASES !== 'undefined' ? COMEBACK_TIMETABLE_PHASES : [];
        if (d <= '2027-01-16') return phases[0] || { id: 'phase1', code: 'PHASE 1', label: 'Dec 19 – Jan 16', subLabel: 'Java + JS → React' };
        if (d <= '2027-02-28') return phases[1] || { id: 'phase2', code: 'PHASE 2', label: 'Jan 17 – Feb 28', subLabel: 'FastAPI → Docker/CI-CD' };
        if (d <= '2027-05-31') return phases[2] || { id: 'phase3', code: 'PHASE 3', label: 'Mar – May', subLabel: 'Placements + AI 01–10' };
        return phases[3] || { id: 'phase4', code: 'PHASE 4', label: 'Jun onward', subLabel: 'AI 11–18 → AURA' };
    },

    /**
     * Automatically resolve day type ('free' | 'college' | 'sunday') unless overridden.
     */
    getDayTypeForDate(dateStr) {
        const d = dateStr || DateUtils.todayIST();
        const st = (typeof Store !== 'undefined' && Store.getComebackState) ? Store.getComebackState() : {};
        if (st.dayTypeOverrides && st.dayTypeOverrides[d]) {
            return st.dayTypeOverrides[d];
        }
        const dayOfWeek = DateUtils.getDayOfWeek(d); // 0 = Sun
        if (dayOfWeek === 0) return 'sunday';
        // PDF Phase timeline: "Jan 2 – 16: 6th sem begins"
        if (d >= '2027-01-02') return 'college';
        return 'free';
    },

    setDayTypeOverride(dateStr, dayType) {
        const st = Store.getComebackState();
        st.dayTypeOverrides = st.dayTypeOverrides || {};
        st.dayTypeOverrides[dateStr] = dayType;
        Store.setComebackState(st);
    },

    /**
     * Handle Jan 10, 2027 scheduled routine change:
     * Gym moves to 6:00 AM, College moves to 9:00 AM.
     * Does NOT invent the missing 6th-semester college timetable.
     */
    getJan10Status(dateStr) {
        const d = dateStr || DateUtils.todayIST();
        const st = Store.getComebackState();
        const cfg = st.jan10Config || { configured: false, gymTime: '06:00', collegeStart: '09:00', collegeEnd: '16:00', dismissedNotice: false };
        const isReached = d >= '2027-01-10';
        const isUpcoming = d >= '2027-01-01' && d < '2027-01-10';
        return {
            isReached,
            isUpcoming,
            needsAttention: (isReached || isUpcoming) && !cfg.configured,
            config: cfg
        };
    },

    saveJan10Config(gymTime, collegeStart, collegeEnd, configured = true) {
        const st = Store.getComebackState();
        st.jan10Config = {
            ...(st.jan10Config || {}),
            gymTime: gymTime || '06:00',
            collegeStart: collegeStart || '09:00',
            collegeEnd: collegeEnd || '16:00',
            configured: !!configured,
            updatedAt: new Date().toISOString()
        };
        Store.setComebackState(st);
    },

    /**
     * Collect all roadmap topics with their canonical start/target dates & completion status.
     */
    getAllCanonicalTopics() {
        const st = Store.getComebackState();
        const topicsMap = st.topics || {};
        const list = [];

        const pushStageList = (stages, trackName, trackId) => {
            (stages || []).forEach(s => {
                (s.topics || []).forEach(t => {
                    const saved = topicsMap[t.id] || {};
                    list.push({
                        id: t.id,
                        trackId,
                        trackName,
                        stageName: s.stage,
                        name: t.name,
                        notes: t.notes || '',
                        startDate: t.startDate || s.startDate,
                        targetDate: t.targetDate || s.endDate,
                        completed: !!saved.completed,
                        status: saved.status || (saved.completed ? 'COMPLETED' : 'NOT_STARTED'),
                        completedAt: saved.completedAt || null,
                        userNotes: saved.notes || '',
                        resourceIds: t.resourceIds || []
                    });
                });
            });
        };

        pushStageList(typeof COMEBACK_JAVA_STAGES !== 'undefined' ? COMEBACK_JAVA_STAGES : [], 'Core Java', 'java');
        pushStageList(typeof COMEBACK_WEB_STAGES !== 'undefined' ? COMEBACK_WEB_STAGES : [], 'Web, Backend & DevOps', 'web');
        pushStageList(typeof COMEBACK_SYSDESIGN_STAGES !== 'undefined' ? COMEBACK_SYSDESIGN_STAGES : [], 'System Design', 'sysdesign');

        (typeof COMEBACK_AIML_STEPS !== 'undefined' ? COMEBACK_AIML_STEPS : []).forEach(step => {
            const saved = topicsMap[step.id] || {};
            list.push({
                id: step.id,
                trackId: 'aiml',
                trackName: 'AI & ML → AURA',
                stageName: step.phase,
                name: step.name,
                notes: step.notes || '',
                startDate: step.startDate,
                targetDate: step.endDate,
                completed: !!saved.completed,
                status: saved.status || (saved.completed ? 'COMPLETED' : 'NOT_STARTED'),
                completedAt: saved.completedAt || null,
                userNotes: saved.notes || '',
                resourceIds: step.resourceIds || []
            });
        });

        (typeof COMEBACK_GATE_PLAN !== 'undefined' ? COMEBACK_GATE_PLAN : []).forEach(gp => {
            const saved = topicsMap[gp.id] || {};
            list.push({
                id: gp.id,
                trackId: 'gate',
                trackName: 'GATE 2027',
                stageName: gp.stage,
                name: gp.topic,
                notes: gp.notes || '',
                startDate: gp.startDate,
                targetDate: gp.endDate,
                completed: !!saved.completed,
                status: saved.status || (saved.completed ? 'COMPLETED' : 'NOT_STARTED'),
                completedAt: saved.completedAt || null,
                userNotes: saved.notes || '',
                resourceIds: gp.resourceIds || []
            });
        });

        return list;
    },

    /**
     * Analyze missed study blocks, overdue topics, urgent deadlines, and build a realistic recovery plan.
     */
    analyzeRecovery(todayStr = null) {
        const today = todayStr || DateUtils.todayIST();
        const st = Store.getComebackState();
        const dailyBlocks = st.dailyBlocks || {};
        const allTopics = this.getAllCanonicalTopics();

        // 1. Missed daily study blocks from Dec 19, 2026 up to yesterday
        const missedBlocks = [];
        const startIso = '2026-12-19';
        if (today > startIso) {
            const cur = DateUtils.parseDate(startIso);
            const end = DateUtils.parseDate(today);
            // Look back up to 14 days so analysis stays focused & actionable
            const minLookback = new Date(end);
            minLookback.setDate(minLookback.getDate() - 14);
            if (cur < minLookback) cur.setTime(minLookback.getTime());

            while (cur < end) {
                const dStr = DateUtils.toDateStr(cur);
                const dType = this.getDayTypeForDate(dStr);
                const phase = this.getPhaseForDate(dStr);
                const tt = COMEBACK_TIMETABLES[dType] || COMEBACK_TIMETABLES.free;

                (tt.blocks || []).forEach(b => {
                    if (!b.isStudy) return;
                    const key = `${dStr}::${b.id}`;
                    const rec = dailyBlocks[key];
                    if (!rec || (rec.status !== 'COMPLETED' && rec.status !== 'SKIPPED')) {
                        missedBlocks.push({
                            dateKey: dStr,
                            blockId: b.id,
                            blockName: b.block,
                            time: b.time,
                            plannedMinutes: b.plannedMinutes || 60,
                            phaseId: phase.id,
                            description: b.phases ? (b.phases[phase.id] || '') : (b.allPhases || ''),
                            track: b.track || 'study'
                        });
                    }
                });
                cur.setDate(cur.getDate() + 1);
            }
        }

        // 2. Overdue topics (targetDate < today and not completed)
        const overdueTopics = allTopics.filter(t => !t.completed && t.targetDate && t.targetDate < today);

        // 3. Urgent upcoming deadlines (next 14 days)
        const plus14 = DateUtils.toDateStr((() => {
            const dt = DateUtils.parseDate(today);
            dt.setDate(dt.getDate() + 14);
            return dt;
        })());
        const urgentTopics = allTopics.filter(t => !t.completed && t.targetDate && t.targetDate >= today && t.targetDate <= plus14);

        // 4. Can be postponed (later phases / > 21 days out)
        const plus21 = DateUtils.toDateStr((() => {
            const dt = DateUtils.parseDate(today);
            dt.setDate(dt.getDate() + 21);
            return dt;
        })());
        const postponableTopics = allTopics.filter(t => !t.completed && t.targetDate && t.targetDate > plus21);

        // 5. Build realistic distributed recovery items (max 2 recovery items per day, preserving fixed gym/meals/sleep)
        const prioritized = [
            ...overdueTopics.map(t => ({
                id: `rec_${t.id}`,
                sourceType: 'TOPIC',
                sourceId: t.id,
                title: `[${t.trackName}] ${t.name}`,
                originalDate: t.targetDate,
                priority: t.trackId === 'gate' || t.targetDate <= '2027-02-28' ? 'URGENT' : 'HIGH',
                estimatedMinutes: 60,
                include: true
            })),
            ...missedBlocks.slice(-6).map(mb => ({
                id: `rec_${mb.dateKey}_${mb.blockId}`,
                sourceType: 'BLOCK',
                sourceId: `${mb.dateKey}::${mb.blockId}`,
                title: `Catch-up (${mb.dateKey}): ${mb.blockName}`,
                detail: mb.description,
                originalDate: mb.dateKey,
                priority: mb.track === 'gate_or_placement' || mb.track === 'sysdesign' ? 'HIGH' : 'MEDIUM',
                estimatedMinutes: Math.min(90, mb.plannedMinutes || 60),
                include: true
            }))
        ];

        // Spread across next 3–7 days (max 2 extra items/day so tomorrow isn't overloaded)
        const recommendedPlan = [];
        let dayOffset = 0;
        let countOnDay = 0;
        prioritized.forEach(item => {
            if (countOnDay >= 2) {
                dayOffset++;
                countOnDay = 0;
            }
            const targetDt = DateUtils.parseDate(today);
            targetDt.setDate(targetDt.getDate() + dayOffset);
            recommendedPlan.push({
                ...item,
                scheduledDate: DateUtils.toDateStr(targetDt),
                slotHint: dayOffset === 0 ? 'Use Study Block 4 / flexible buffer (preserve Gym & Sleep)' : 'Spread into next-day buffer slot'
            });
            countOnDay++;
        });

        const totalMissedMinutes = missedBlocks.reduce((s, b) => s + (b.plannedMinutes || 0), 0);
        const milestoneImpact = overdueTopics.some(t => t.trackId === 'gate')
            ? 'GATE Feb 5 target has overdue items — prioritize DBMS/OS/CN blocks first.'
            : (overdueTopics.length > 0
                ? `${overdueTopics.length} topic(s) past target date. Spreading catch-up over ${Math.max(1, dayOffset + 1)} day(s) keeps Feb 28 Sprint on track.`
                : 'On track — no overdue roadmap topics.');

        return {
            generatedAt: new Date().toISOString(),
            today,
            missedBlocks,
            totalMissedHours: Math.round((totalMissedMinutes / 60) * 10) / 10,
            overdueTopics,
            urgentTopics,
            postponableTopics: postponableTopics.slice(0, 8),
            recommendedPlan,
            milestoneImpact
        };
    },

    /**
     * Save user decision ('ACCEPTED' | 'EDITED' | 'REJECTED') without altering original roadmap dates.
     */
    commitRecoveryPlan(planObj, status = 'ACCEPTED') {
        const st = Store.getComebackState();
        st.recoveryPlans = Array.isArray(st.recoveryPlans) ? st.recoveryPlans : [];
        const record = {
            id: `rp_${Date.now()}`,
            createdAt: new Date().toISOString(),
            status,
            milestoneImpact: planObj.milestoneImpact,
            items: (planObj.recommendedPlan || []).filter(it => it.include !== false)
        };
        st.recoveryPlans.unshift(record);

        if (status === 'ACCEPTED' || status === 'EDITED') {
            st.scheduleOverrides = st.scheduleOverrides || {};
            record.items.forEach(item => {
                const d = item.scheduledDate;
                st.scheduleOverrides[d] = st.scheduleOverrides[d] || [];
                if (!st.scheduleOverrides[d].some(x => x.id === item.id)) {
                    st.scheduleOverrides[d].push({
                        id: item.id,
                        title: item.title,
                        originalDate: item.originalDate,
                        priority: item.priority,
                        estimatedMinutes: item.estimatedMinutes,
                        completed: false
                    });
                }
            });
        }

        Store.setComebackState(st);
        return record;
    }
};
