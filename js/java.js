/**
 * FORGE (ForgeOS) — Core Java Mastery Engine (Zero to Placement)
 * Dedicated beginner-to-interview track targeting March 2027 campus placements
 * (Josh Technology Group & Three Meadows Software Private Limited).
 */

const JavaEngine = {
    currentModuleId: null,
    currentTab: 'overview',

    getModule(id) {
        return (typeof JAVA_MODULES !== 'undefined' ? JAVA_MODULES : []).find(m => m.id === id) || null;
    },

    getState() {
        return Store.getJavaState();
    },

    computeModuleStats(mod) {
        const st = this.getState();
        const modState = st.modules[mod.id] || {};
        const total = (mod.syllabus || []).length;
        const done = (mod.syllabus || []).filter((_, i) => !!(modState.syllabus || {})[i]).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        const ytStats = (typeof YouTubePlaylists !== 'undefined')
            ? YouTubePlaylists.getSubjectStats(`java:${mod.id}`)
            : { total: 0, watched: 0, pct: 0 };
        return { total, done, pct, ytTotal: ytStats.total, ytWatched: ytStats.watched, revisit: !!modState.revisit };
    },

    getOverallStats() {
        const mods = typeof JAVA_MODULES !== 'undefined' ? JAVA_MODULES : [];
        let sumPct = 0;
        let doneMods = 0;
        let totalChecks = 0;
        let doneChecks = 0;
        mods.forEach(m => {
            const s = this.computeModuleStats(m);
            sumPct += s.pct;
            if (s.pct === 100) doneMods++;
            totalChecks += s.total;
            doneChecks += s.done;
        });
        const starterYt = (typeof YouTubePlaylists !== 'undefined')
            ? YouTubePlaylists.getSubjectStats('java:starter')
            : { total: 0, watched: 0, pct: 0 };
        return {
            overallPct: mods.length > 0 ? Math.round(sumPct / mods.length) : 0,
            doneMods,
            totalMods: mods.length,
            totalChecks,
            doneChecks,
            starterYt
        };
    },

    render() {
        const container = document.getElementById('view-java');
        if (!container) return;

        // Seed the 3 curated starter playlists on the hub level
        if (typeof YouTubePlaylists !== 'undefined' && typeof JAVA_STARTER_PLAYLISTS !== 'undefined') {
            YouTubePlaylists.seedDefaults('java:starter', JAVA_STARTER_PLAYLISTS);
            YouTubePlaylists.registerRefreshCallback('java:starter', () => this.render());
        }

        const stats = this.getOverallStats();
        const modsHtml = (typeof JAVA_MODULES !== 'undefined' ? JAVA_MODULES : []).map(m => {
            const ms = this.computeModuleStats(m);
            return `
                <div class="track-module-card ${ms.pct === 100 ? 'is-done' : (ms.pct > 0 ? 'is-active' : '')}" onclick="JavaEngine.openModule('${m.id}', 'overview')">
                    <div class="track-module-top">
                        <span class="track-module-num">${m.id}</span>
                        <span class="track-module-icon">${m.icon}</span>
                        ${m.hasCheatSheet ? `<span class="track-chip teal">C++ → Java Map</span>` : ''}
                    </div>
                    <h4 class="track-module-name">${m.name}</h4>
                    <p class="track-module-desc">${m.summary}</p>
                    <div class="track-module-chips">
                        <span class="track-chip">📋 ${ms.done}/${ms.total}</span>
                        <span class="track-chip">🧪 ${(m.dryRun || []).length} dry-runs</span>
                        <span class="track-chip">🎤 ${(m.interview || []).length} Q&A</span>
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
        }).join('');

        container.innerHTML = `
            <div class="hero-banner track-hero java-hero">
                <div class="hero-content">
                    <div class="dev-hero-eyebrow">☕ ZERO TO PLACEMENT · MARCH 2027 TARGET</div>
                    <h3>Core Java Mastery</h3>
                    <p>Built from absolute zero for campus placements at <b>Josh Technology Group</b> & <b>Three Meadows Software Private Limited</b>. Includes JVM internals, OOP traps, Collections with C++ STL mapping, dry-run output MCQs, and full playlist tracking.</p>
                </div>
                <div class="progress-ring-box">
                    <div class="ring-wrapper">
                        <div class="dev-circle-stat">
                            <strong>${stats.overallPct}%</strong>
                            <small>${stats.doneMods}/${stats.totalMods} modules</small>
                        </div>
                    </div>
                </div>
            </div>

            <div class="dev-overall-bar-card">
                <div class="dev-overall-bar-header">
                    <span><b>Overall Core Java Placement Progress</b> (${stats.doneChecks}/${stats.totalChecks} syllabus items)</span>
                    <span style="font-size: 11px; color: var(--gold);">C++ DSA → Gradual Java Transition</span>
                </div>
                <div class="dev-overall-bar-track">
                    <div class="dev-overall-bar-fill" style="width: ${stats.overallPct}%"></div>
                </div>
            </div>

            <div class="track-stage-block">
                <div class="track-stage-header">
                    <div>
                        <h3 class="track-stage-title">Curated Starter Java Playlists</h3>
                        <p class="track-stage-sub">Click "Load Videos" on any playlist to import every lecture and track watched status, or paste your own playlist URL below.</p>
                    </div>
                </div>
                ${typeof YouTubePlaylists !== 'undefined'
                    ? YouTubePlaylists.renderWidget('java:starter', { label: 'Core Java Mastery', defaults: JAVA_STARTER_PLAYLISTS })
                    : ''}
            </div>

            <div class="track-stage-block">
                <div class="track-stage-header">
                    <div>
                        <h3 class="track-stage-title">8 Structured Placement Modules</h3>
                        <p class="track-stage-sub">Dry-run output prediction, OOP deep dive, C++ STL → Java Collections mapping & company Q&A.</p>
                    </div>
                </div>
                <div class="track-modules-grid">
                    ${modsHtml}
                </div>
            </div>
        `;

        if (this.currentModuleId) {
            this.renderModalContent();
        }
    },

    openModule(id, tab = 'overview') {
        this.currentModuleId = id;
        this.currentTab = tab;
        if (typeof YouTubePlaylists !== 'undefined') {
            YouTubePlaylists.registerRefreshCallback(`java:${id}`, () => this.render());
        }
        let modal = document.getElementById('javaModuleModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'javaModuleModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        this.renderModalContent();
        modal.classList.add('active');
    },

    closeModule() {
        const modal = document.getElementById('javaModuleModal');
        if (modal) modal.classList.remove('active');
        this.currentModuleId = null;
    },

    switchTab(tab) {
        this.currentTab = tab;
        this.renderModalContent();
    },

    toggleSyllabus(modId, idx) {
        const st = this.getState();
        st.modules[modId] = st.modules[modId] || { syllabus: {}, notes: '', revisit: false };
        st.modules[modId].syllabus = st.modules[modId].syllabus || {};
        st.modules[modId].syllabus[idx] = !st.modules[modId].syllabus[idx];
        Store.setJavaState(st);
        this.render();
    },

    saveNotes(modId) {
        const val = document.getElementById('javaNotesTextarea')?.value || '';
        const st = this.getState();
        st.modules[modId] = st.modules[modId] || { syllabus: {}, notes: '', revisit: false };
        st.modules[modId].notes = val;
        Store.setJavaState(st);
        if (typeof showToast === 'function') showToast('Java module notes saved', 'success');
    },

    renderCheatSheet() {
        if (typeof CPP_TO_JAVA_CHEATSHEET === 'undefined') return '';
        return `
            <div style="margin-top: 18px;">
                <h4 style="color: var(--teal); margin: 0 0 10px 0; font-size: 14px;">🔁 C++ STL → Java Collections Cheat-Sheet</h4>
                <div style="overflow-x: auto;">
                    <table class="internship-table" style="font-size: 12px;">
                        <thead>
                            <tr><th>C++ STL</th><th>Java Collections</th><th>Key Note</th></tr>
                        </thead>
                        <tbody>
                            ${CPP_TO_JAVA_CHEATSHEET.map(r => `
                                <tr>
                                    <td><code>${r.cpp.replace(/</g, '&lt;')}</code></td>
                                    <td><code>${r.java.replace(/</g, '&lt;')}</code></td>
                                    <td style="color: var(--text-secondary);">${r.note}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    renderModalContent() {
        const modal = document.getElementById('javaModuleModal');
        const mod = this.getModule(this.currentModuleId);
        if (!modal || !mod) return;

        const st = this.getState();
        const modState = st.modules[mod.id] || { syllabus: {}, notes: '' };
        const ms = this.computeModuleStats(mod);

        let bodyHtml = '';
        if (this.currentTab === 'overview') {
            bodyHtml = `
                <p style="color: var(--text-secondary); margin: 0 0 14px 0; line-height: 1.55;">${mod.summary}</p>
                <div class="track-checklist">
                    ${(mod.syllabus || []).map((item, idx) => `
                        <label class="track-check-row ${modState.syllabus?.[idx] ? 'is-done' : ''}">
                            <input type="checkbox" ${modState.syllabus?.[idx] ? 'checked' : ''} onchange="JavaEngine.toggleSyllabus('${mod.id}', ${idx})">
                            <span>${item}</span>
                        </label>
                    `).join('')}
                </div>
                ${mod.hasCheatSheet ? this.renderCheatSheet() : ''}
            `;
        } else if (this.currentTab === 'playlist') {
            bodyHtml = (typeof YouTubePlaylists !== 'undefined')
                ? YouTubePlaylists.renderWidget(`java:${mod.id}`, { label: `Java Module ${mod.id}: ${mod.name}` })
                : '';
        } else if (this.currentTab === 'dryrun') {
            bodyHtml = `
                <div class="track-qa-list">
                    ${(mod.dryRun || []).map((dr, i) => `
                        <div class="track-qa-card">
                            <div class="track-qa-q">Dry-Run #${i + 1}: Predict the Output</div>
                            <pre class="java-code-block"><code>${dr.code.replace(/</g, '&lt;')}</code></pre>
                            <details style="margin-top: 8px;">
                                <summary style="cursor: pointer; color: var(--gold); font-size: 12.5px; font-weight: 700;">Reveal Output & Explanation</summary>
                                <div class="track-qa-a" style="margin-top: 6px;">${dr.answer}</div>
                            </details>
                        </div>
                    `).join('') || `<div class="yt-empty-state">No dry-run snippets for this module yet.</div>`}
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
                    `).join('')}
                </div>
            `;
        } else if (this.currentTab === 'notes') {
            bodyHtml = `
                <textarea id="javaNotesTextarea" class="form-input" rows="10" placeholder="Write tricky output rules, OOP notes, or JTG / Three Meadows prep points...">${(modState.notes || '').replace(/</g, '&lt;')}</textarea>
                <div style="margin-top: 12px; display: flex; justify-content: flex-end;">
                    <button type="button" class="btn-primary" onclick="JavaEngine.saveNotes('${mod.id}')">Save Notes ✓</button>
                </div>
            `;
        }

        modal.innerHTML = `
            <div class="modal-window track-sheet-modal">
                <div class="modal-header">
                    <div>
                        <span class="wizard-modal-eyebrow">JAVA MODULE ${mod.id} OF 8 · ZERO TO PLACEMENT</span>
                        <h3 style="margin: 2px 0 0 0; font-size: 18px; color: #fff;">${mod.icon} ${mod.name}</h3>
                    </div>
                    <button type="button" class="btn-close-modal" onclick="JavaEngine.closeModule()">×</button>
                </div>
                <div class="track-sheet-progress">
                    <div class="track-mini-progress" style="margin: 0;"><div class="track-mini-fill" style="width: ${ms.pct}%"></div></div>
                    <span>${ms.pct}% Complete</span>
                </div>
                <div class="track-sheet-tabs">
                    <button class="${this.currentTab === 'overview' ? 'active' : ''}" onclick="JavaEngine.switchTab('overview')">Overview & Syllabus</button>
                    <button class="${this.currentTab === 'playlist' ? 'active' : ''}" onclick="JavaEngine.switchTab('playlist')">Video Playlist</button>
                    <button class="${this.currentTab === 'dryrun' ? 'active' : ''}" onclick="JavaEngine.switchTab('dryrun')">Dry-Run Output</button>
                    <button class="${this.currentTab === 'interview' ? 'active' : ''}" onclick="JavaEngine.switchTab('interview')">Interview Q&A</button>
                    <button class="${this.currentTab === 'notes' ? 'active' : ''}" onclick="JavaEngine.switchTab('notes')">Personal Notes</button>
                </div>
                <div class="modal-body" style="padding: 20px; max-height: 62vh; overflow-y: auto;">
                    ${bodyHtml}
                </div>
            </div>
        `;
    }
};
