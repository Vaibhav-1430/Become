/**
 * FORGE (ForgeOS) — AI & ML -> AURA Engine (18-Step Roadmap)
 * Mirrors the Development Command Center architecture:
 * Overall Progress %, Stage Overview, Interactive Module Sheets with 5 tabs:
 *   Overview & Syllabus | Video Playlist | Practical Tasks | Interview Relevance | Personal Notes
 * Non-locking progression, Revision count, "Mark Known / Skip", and Ctrl+K search.
 */

const AiMlEngine = {
    currentModuleId: null,
    currentTab: 'overview',
    searchQuery: '',

    getModule(id) {
        return (typeof AIML_MODULES !== 'undefined' ? AIML_MODULES : []).find(m => m.id === id) || null;
    },

    getState() {
        return Store.getAiMlState();
    },

    computeModuleStats(mod) {
        const st = this.getState();
        const modState = st.modules[mod.id] || {};
        const skipped = !!modState.skipped;

        const syllabusTotal = (mod.syllabus || []).length;
        const syllabusDone = (mod.syllabus || []).filter((_, i) => !!(modState.syllabus || {})[i]).length;

        const tasksTotal = (mod.tasks || []).length;
        const tasksDone = (mod.tasks || []).filter((_, i) => !!(modState.tasks || {})[i]).length;

        const ytStats = (typeof YouTubePlaylists !== 'undefined')
            ? YouTubePlaylists.getSubjectStats(`aiml:${mod.id}`)
            : { total: 0, watched: 0, pct: 0 };

        const totalChecks = syllabusTotal + tasksTotal;
        const doneChecks = syllabusDone + tasksDone;
        const pct = skipped ? 100 : (totalChecks > 0 ? Math.round((doneChecks / totalChecks) * 100) : 0);
        const revisit = !!modState.revisit;

        return {
            pct,
            skipped,
            revisit,
            syllabusTotal,
            syllabusDone,
            tasksTotal,
            tasksDone,
            ytTotal: ytStats.total,
            ytWatched: ytStats.watched,
            ytPct: ytStats.pct
        };
    },

    getOverallStats() {
        const mods = typeof AIML_MODULES !== 'undefined' ? AIML_MODULES : [];
        let sumPct = 0;
        let completedModules = 0;
        let revisionCount = 0;
        let totalSyllabusDone = 0;
        let totalSyllabus = 0;
        let totalTasksDone = 0;
        let totalTasks = 0;
        let totalYtDone = 0;
        let totalYt = 0;

        mods.forEach(m => {
            const s = this.computeModuleStats(m);
            sumPct += s.pct;
            if (s.pct === 100) completedModules++;
            if (s.revisit) revisionCount++;
            totalSyllabusDone += s.syllabusDone;
            totalSyllabus += s.syllabusTotal;
            totalTasksDone += s.tasksDone;
            totalTasks += s.tasksTotal;
            totalYtDone += s.ytWatched;
            totalYt += s.ytTotal;
        });

        const overallPct = mods.length > 0 ? Math.round(sumPct / mods.length) : 0;
        return {
            overallPct,
            completedModules,
            totalModules: mods.length,
            revisionCount,
            totalSyllabusDone,
            totalSyllabus,
            totalTasksDone,
            totalTasks,
            totalYtDone,
            totalYt
        };
    },

    render() {
        const container = document.getElementById('view-aiml');
        if (!container) return;
        const stats = this.getOverallStats();

        const stagesHtml = (typeof AIML_STAGES !== 'undefined' ? AIML_STAGES : []).map(stage => {
            const stageMods = stage.modules.map(id => this.getModule(id)).filter(Boolean);
            const stagePct = stageMods.length > 0
                ? Math.round(stageMods.reduce((acc, m) => acc + this.computeModuleStats(m).pct, 0) / stageMods.length)
                : 0;

            return `
                <div class="track-stage-block">
                    <div class="track-stage-header">
                        <div>
                            <h3 class="track-stage-title">${stage.title}</h3>
                            <p class="track-stage-sub">${stage.subtitle}</p>
                        </div>
                        <div class="track-stage-badge">${stagePct}% avg</div>
                    </div>
                    <div class="track-modules-grid">
                        ${stageMods.map(m => {
                            const ms = this.computeModuleStats(m);
                            const statusCls = ms.skipped ? 'is-skipped' : (ms.pct === 100 ? 'is-done' : (ms.pct > 0 ? 'is-active' : ''));
                            const plBadge = (m.defaultPlaylists?.length || ms.ytTotal > 0)
                                ? `<span class="track-chip teal">🎥 ${ms.ytTotal > 0 ? `${ms.ytWatched}/${ms.ytTotal}` : `${m.defaultPlaylists.length} playlist${m.defaultPlaylists.length > 1 ? 's' : ''}`}</span>`
                                : '';
                            return `
                                <div class="track-module-card ${m.isCapstone ? 'is-capstone' : ''} ${statusCls}" onclick="AiMlEngine.openModule('${m.id}', 'overview')">
                                    <div class="track-module-top">
                                        <span class="track-module-num">${m.id}</span>
                                        <span class="track-module-icon">${m.icon}</span>
                                        ${ms.skipped ? `<span class="track-chip gold">Known / Skipped</span>` : (ms.revisit ? `<span class="track-chip warn">Revise</span>` : '')}
                                    </div>
                                    <h4 class="track-module-name">${m.name}</h4>
                                    <p class="track-module-desc">${m.summary}</p>
                                    <div class="track-module-chips">
                                        <span class="track-chip">📋 ${ms.syllabusDone}/${ms.syllabusTotal}</span>
                                        <span class="track-chip">🛠 ${ms.tasksDone}/${ms.tasksTotal}</span>
                                        ${plBadge}
                                    </div>
                                    <div class="track-mini-progress">
                                        <div class="track-mini-fill" style="width: ${ms.pct}%"></div>
                                    </div>
                                    <div class="track-module-footer">
                                        <span>${ms.pct}% complete</span>
                                        <span class="track-open-link">Open Module →</span>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="hero-banner track-hero">
                <div class="hero-content">
                    <div class="dev-hero-eyebrow">🧬 FORGE DEEP AI & ML ENGINEERING TRACK</div>
                    <h3>AI & ML → AURA (18-Step Roadmap)</h3>
                    <p>Master AI from Python & Math basics through Deep Learning, PyTorch, Transformers, RAG, Fine-Tuning, Agentic AI (LangGraph), Voice & Multimodal systems — culminating in your flagship <b>AURA</b> capstone.</p>
                </div>
                <div class="progress-ring-box">
                    <div class="ring-wrapper">
                        <div class="dev-circle-stat">
                            <strong>${stats.overallPct}%</strong>
                            <small>${stats.completedModules}/${stats.totalModules} modules</small>
                        </div>
                    </div>
                </div>
            </div>

            <div class="dev-quick-bar">
                <div class="dev-quick-metrics">
                    <div class="dev-metric-pill"><span>📋 Syllabus:</span> <b>${stats.totalSyllabusDone}/${stats.totalSyllabus}</b></div>
                    <div class="dev-metric-pill"><span>🛠 Tasks:</span> <b>${stats.totalTasksDone}/${stats.totalTasks}</b></div>
                    <div class="dev-metric-pill"><span>🎥 Videos:</span> <b>${stats.totalYtDone}/${stats.totalYt}</b></div>
                    <div class="dev-metric-pill accent"><span>🔁 Revision:</span> <b>${stats.revisionCount}</b></div>
                </div>
                <div class="dev-quick-actions">
                    <button class="btn-primary" onclick="AiMlEngine.openSearchModal()">🔍 Search AI & ML (Ctrl+K)</button>
                </div>
            </div>

            <div class="dev-overall-bar-card">
                <div class="dev-overall-bar-header">
                    <span><b>Overall AI & ML → AURA Progression</b> (Starts at 0% · Basics-First)</span>
                    <span style="font-size: 11px; color: var(--teal);">Non-Locking · Fast-Track Known Topics</span>
                </div>
                <div class="dev-overall-bar-track">
                    <div class="dev-overall-bar-fill" style="width: ${stats.overallPct}%"></div>
                </div>
            </div>

            ${stagesHtml}
        `;

        if (this.currentModuleId) {
            this.renderModalContent();
        }
    },

    openModule(id, tab = 'overview') {
        this.currentModuleId = id;
        this.currentTab = tab;
        const mod = this.getModule(id);
        if (!mod) return;

        // Seed curated default playlists cleanly
        if (typeof YouTubePlaylists !== 'undefined') {
            YouTubePlaylists.seedDefaults(`aiml:${mod.id}`, mod.defaultPlaylists || []);
            YouTubePlaylists.registerRefreshCallback(`aiml:${mod.id}`, () => {
                this.render();
            });
        }

        let modal = document.getElementById('aimlModuleModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'aimlModuleModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        this.renderModalContent();
        modal.classList.add('active');
    },

    closeModule() {
        const modal = document.getElementById('aimlModuleModal');
        if (modal) modal.classList.remove('active');
        this.currentModuleId = null;
    },

    switchTab(tab) {
        this.currentTab = tab;
        this.renderModalContent();
    },

    toggleSyllabus(modId, idx) {
        const st = this.getState();
        st.modules[modId] = st.modules[modId] || { syllabus: {}, tasks: {}, notes: '', skipped: false, revisit: false };
        st.modules[modId].syllabus = st.modules[modId].syllabus || {};
        st.modules[modId].syllabus[idx] = !st.modules[modId].syllabus[idx];
        Store.setAiMlState(st);
        this.render();
    },

    toggleTask(modId, idx) {
        const st = this.getState();
        st.modules[modId] = st.modules[modId] || { syllabus: {}, tasks: {}, notes: '', skipped: false, revisit: false };
        st.modules[modId].tasks = st.modules[modId].tasks || {};
        st.modules[modId].tasks[idx] = !st.modules[modId].tasks[idx];
        Store.setAiMlState(st);
        this.render();
    },

    toggleSkip(modId) {
        const st = this.getState();
        st.modules[modId] = st.modules[modId] || { syllabus: {}, tasks: {}, notes: '', skipped: false, revisit: false };
        st.modules[modId].skipped = !st.modules[modId].skipped;
        Store.setAiMlState(st);
        if (typeof showToast === 'function') {
            showToast(st.modules[modId].skipped ? 'Module marked Known / Skipped (100%)' : 'Module restored to active tracking', 'info');
        }
        this.render();
    },

    toggleRevisit(modId) {
        const st = this.getState();
        st.modules[modId] = st.modules[modId] || { syllabus: {}, tasks: {}, notes: '', skipped: false, revisit: false };
        st.modules[modId].revisit = !st.modules[modId].revisit;
        Store.setAiMlState(st);
        this.render();
    },

    saveNotes(modId) {
        const val = document.getElementById('aimlNotesTextarea')?.value || '';
        const st = this.getState();
        st.modules[modId] = st.modules[modId] || { syllabus: {}, tasks: {}, notes: '', skipped: false, revisit: false };
        st.modules[modId].notes = val;
        Store.setAiMlState(st);
        if (typeof showToast === 'function') showToast('Module notes saved', 'success');
    },

    renderModalContent() {
        const modal = document.getElementById('aimlModuleModal');
        const mod = this.getModule(this.currentModuleId);
        if (!modal || !mod) return;

        const st = this.getState();
        const modState = st.modules[mod.id] || { syllabus: {}, tasks: {}, notes: '', skipped: false, revisit: false };
        const ms = this.computeModuleStats(mod);

        let bodyHtml = '';
        if (this.currentTab === 'overview') {
            const docsHtml = (mod.docs || []).length > 0 ? `
                <div class="track-docs-bar">
                    ${mod.docs.map(d => `<a href="${d.url}" target="_blank" rel="noopener" class="track-doc-link">📘 ${d.title} ↗</a>`).join('')}
                </div>
            ` : '';
            bodyHtml = `
                <p style="color: var(--text-secondary); margin: 0 0 14px 0; line-height: 1.55;">${mod.summary}</p>
                ${docsHtml}
                <div class="track-checklist">
                    ${(mod.syllabus || []).map((item, idx) => `
                        <label class="track-check-row ${modState.syllabus?.[idx] ? 'is-done' : ''}">
                            <input type="checkbox" ${modState.syllabus?.[idx] ? 'checked' : ''} onchange="AiMlEngine.toggleSyllabus('${mod.id}', ${idx})">
                            <span>${item}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (this.currentTab === 'playlist') {
            bodyHtml = (typeof YouTubePlaylists !== 'undefined')
                ? YouTubePlaylists.renderWidget(`aiml:${mod.id}`, { label: `Module ${mod.id}: ${mod.name}`, defaults: mod.defaultPlaylists || [] })
                : `<div class="yt-empty-state">YouTube Playlist Importer not loaded.</div>`;
        } else if (this.currentTab === 'tasks') {
            bodyHtml = `
                <div class="track-checklist">
                    ${(mod.tasks || []).map((item, idx) => `
                        <label class="track-check-row ${modState.tasks?.[idx] ? 'is-done' : ''}">
                            <input type="checkbox" ${modState.tasks?.[idx] ? 'checked' : ''} onchange="AiMlEngine.toggleTask('${mod.id}', ${idx})">
                            <span>${item}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (this.currentTab === 'interview') {
            bodyHtml = `
                <div class="track-qa-list">
                    ${(mod.interview || []).map((qa, i) => `
                        <div class="track-qa-card">
                            <div class="track-qa-q">Q${i + 1}. ${qa.q}</div>
                            <div class="track-qa-a">${qa.a}</div>
                        </div>
                    `).join('') || `<div class="yt-empty-state">No interview Q&A added yet for this module.</div>`}
                </div>
            `;
        } else if (this.currentTab === 'notes') {
            bodyHtml = `
                <textarea id="aimlNotesTextarea" class="form-input" rows="10" placeholder="Capture architecture notes, experiments, hyperparameters, links, or AURA design decisions...">${(modState.notes || '').replace(/</g, '&lt;')}</textarea>
                <div style="margin-top: 12px; display: flex; justify-content: flex-end;">
                    <button type="button" class="btn-primary" onclick="AiMlEngine.saveNotes('${mod.id}')">Save Notes ✓</button>
                </div>
            `;
        }

        modal.innerHTML = `
            <div class="modal-window track-sheet-modal">
                <div class="modal-header">
                    <div>
                        <span class="wizard-modal-eyebrow">MODULE ${mod.id} OF 18 · AI & ML → AURA</span>
                        <h3 style="margin: 2px 0 0 0; font-size: 18px; color: #fff;">${mod.icon} ${mod.name}</h3>
                    </div>
                    <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                        <button type="button" class="action-btn-ghost yt-btn-xs ${modState.revisit ? 'is-gold' : ''}" onclick="AiMlEngine.toggleRevisit('${mod.id}')">
                            ${modState.revisit ? '🔁 Flagged Revise' : '🔁 Mark Revise'}
                        </button>
                        <button type="button" class="action-btn-ghost yt-btn-xs ${modState.skipped ? 'is-gold' : ''}" onclick="AiMlEngine.toggleSkip('${mod.id}')">
                            ${modState.skipped ? '✓ Known / Skipped' : '⏭ Mark Known / Skip'}
                        </button>
                        <button type="button" class="btn-close-modal" onclick="AiMlEngine.closeModule()">×</button>
                    </div>
                </div>
                <div class="track-sheet-progress">
                    <div class="track-mini-progress" style="margin: 0;"><div class="track-mini-fill" style="width: ${ms.pct}%"></div></div>
                    <span>${ms.pct}% Complete</span>
                </div>
                <div class="track-sheet-tabs">
                    <button class="${this.currentTab === 'overview' ? 'active' : ''}" onclick="AiMlEngine.switchTab('overview')">Overview & Syllabus</button>
                    <button class="${this.currentTab === 'playlist' ? 'active' : ''}" onclick="AiMlEngine.switchTab('playlist')">Video Playlist</button>
                    <button class="${this.currentTab === 'tasks' ? 'active' : ''}" onclick="AiMlEngine.switchTab('tasks')">Practical Tasks</button>
                    <button class="${this.currentTab === 'interview' ? 'active' : ''}" onclick="AiMlEngine.switchTab('interview')">Interview Relevance</button>
                    <button class="${this.currentTab === 'notes' ? 'active' : ''}" onclick="AiMlEngine.switchTab('notes')">Personal Notes</button>
                </div>
                <div class="modal-body" style="padding: 20px; max-height: 62vh; overflow-y: auto;">
                    ${bodyHtml}
                </div>
            </div>
        `;
    },

    openSearchModal() {
        if (typeof PlacementEngine !== 'undefined' && PlacementEngine.openGlobalSearch) {
            PlacementEngine.openGlobalSearch();
            return;
        }
        const q = prompt('Search AI & ML modules (e.g., RAG, PyTorch, LangGraph, AURA):');
        if (!q) return;
        const hit = (AIML_MODULES || []).find(m =>
            (m.name + ' ' + m.summary + ' ' + (m.syllabus || []).join(' ')).toLowerCase().includes(q.toLowerCase())
        );
        if (hit) this.openModule(hit.id, 'overview');
        else if (typeof showToast === 'function') showToast(`No AI & ML module matched "${q}"`, 'info');
    }
};
