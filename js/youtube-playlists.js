/**
 * FORGE (ForgeOS) — Universal YouTube Playlist Importer & Tracker
 * Works across every subject/module:
 *   - AI & ML -> AURA (aiml:01 .. aiml:18)
 *   - Java Mastery (java:01 .. java:08)
 *   - Development (dev:html, dev:fastapi, ...)
 *   - GATE 2027 (gate:dbms, gate:os, ...)
 *   - Striver DSA A2Z (dsa:global)
 *
 * Persisted via Store (localStorage + IndexedDB + Supabase Cloud Sync + JSON Backup).
 */

const YouTubePlaylists = {
    loadingSubjects: {},
    errorMessages: {},
    callbacks: {},

    registerRefreshCallback(subjectKey, fn) {
        if (subjectKey && typeof fn === 'function') {
            this.callbacks[subjectKey] = fn;
        }
    },

    triggerCallback(subjectKey) {
        if (this.callbacks[subjectKey]) {
            try {
                this.callbacks[subjectKey]();
            } catch (e) {
                console.warn('YouTubePlaylists callback error:', e);
            }
        }
        // Re-render inline container if present
        const container = document.querySelector(`[data-yt-subject-container="${CSS.escape(subjectKey)}"]`);
        if (container) {
            const label = container.getAttribute('data-yt-label') || '';
            container.innerHTML = this.renderInner(subjectKey, { label });
        }
    },

    extractPlaylistId(input) {
        if (!input) return '';
        const trimmed = String(input).trim();
        if (/^[a-zA-Z0-9_-]{12,64}$/.test(trimmed) && !trimmed.includes('http')) {
            return trimmed;
        }
        try {
            const u = new URL(trimmed);
            return u.searchParams.get('list') || '';
        } catch {
            const m = trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/);
            return m ? m[1] : '';
        }
    },

    extractVideoId(input) {
        if (!input) return '';
        const trimmed = String(input).trim();
        try {
            const u = new URL(trimmed);
            if (u.hostname.includes('youtu.be')) {
                return u.pathname.replace('/', '').split('/')[0] || '';
            }
            return u.searchParams.get('v') || '';
        } catch {
            const m = trimmed.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
            return m ? m[1] : '';
        }
    },

    parseIsoDuration(iso) {
        if (!iso || typeof iso !== 'string') return '';
        const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
        if (!m) return '';
        const h = parseInt(m[1] || '0', 10);
        const min = parseInt(m[2] || '0', 10);
        const sec = parseInt(m[3] || '0', 10);
        const pad = (n) => String(n).padStart(2, '0');
        return h > 0 ? `${h}:${pad(min)}:${pad(sec)}` : `${min}:${pad(sec)}`;
    },

    getState(subjectKey) {
        if (typeof Store === 'undefined' || !Store.getPlaylistsForSubject) {
            return { linked: [], dismissedDefaults: [] };
        }
        return Store.getPlaylistsForSubject(subjectKey);
    },

    seedDefaults(subjectKey, defaults = []) {
        if (!Array.isArray(defaults) || defaults.length === 0) return;
        if (typeof Store === 'undefined' || !Store.getPlaylistsForSubject) return;
        const current = Store.getPlaylistsForSubject(subjectKey);
        const existingIds = new Set((current.linked || []).map(p => p.playlistId));
        const dismissed = new Set(current.dismissedDefaults || []);
        let changed = false;

        for (const d of defaults) {
            const pid = d.playlistId || this.extractPlaylistId(d.url) || `single_${this.extractVideoId(d.url)}`;
            if (!pid || existingIds.has(pid) || dismissed.has(pid)) continue;
            current.linked.push({
                playlistId: pid,
                title: d.title || 'Starter Playlist',
                url: d.url,
                channelName: d.channelName || '',
                videoCountHint: d.videoCount || 0,
                isDefault: true,
                fetchedAt: null,
                videos: d.videos || []
            });
            changed = true;
        }
        if (changed) {
            Store.setPlaylistsForSubject(subjectKey, current);
        }
    },

    getSubjectStats(subjectKey) {
        const st = this.getState(subjectKey);
        let total = 0;
        let watched = 0;
        let nextUnwatched = null;
        for (const pl of st.linked || []) {
            for (const v of pl.videos || []) {
                total++;
                if (v.watched) {
                    watched++;
                } else if (!nextUnwatched) {
                    nextUnwatched = { ...v, playlistId: pl.playlistId, playlistTitle: pl.title };
                }
            }
        }
        const pct = total > 0 ? Math.round((watched / total) * 100) : 0;
        return { total, watched, pct, nextUnwatched, playlistCount: (st.linked || []).length };
    },

    async fetchFromBackend(urlOrId) {
        const apiKey = (typeof Store !== 'undefined' && Store.getSettings && Store.getSettings().youtubeApiKey) || '';
        const playlistId = this.extractPlaylistId(urlOrId);
        const params = new URLSearchParams();
        if (playlistId) {
            params.set('list', playlistId);
        } else {
            params.set('url', urlOrId);
        }
        if (apiKey) params.set('apiKey', apiKey);

        // Try Netlify Function first
        const endpoints = [
            `/.netlify/functions/youtube-playlist?${params.toString()}`,
            `/api/youtube/playlist?${params.toString()}`
        ];

        let lastError = null;
        for (const ep of endpoints) {
            try {
                const res = await fetch(ep);
                const contentType = res.headers.get('content-type') || '';
                if (!contentType.includes('application/json')) continue;
                const data = await res.json();
                if (data && data.ok) return data;
                lastError = new Error(data?.error || `Import failed (${res.status})`);
            } catch (e) {
                lastError = e;
            }
        }

        // Direct browser fallback if user supplied a YouTube Data API v3 Key
        if (apiKey && playlistId) {
            return await this.fetchDirectWithApiKey(playlistId, apiKey);
        }

        throw lastError || new Error('Could not reach the YouTube playlist importer. Check your connection, add a YouTube Data API v3 Key in Settings, or add videos manually below.');
    },

    async fetchDirectWithApiKey(playlistId, apiKey) {
        const metaRes = await fetch(`https://www.googleapis.com/youtube/v3/playlists?part=snippet&id=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(apiKey)}`);
        if (!metaRes.ok) throw new Error(`YouTube Data API returned ${metaRes.status}. Check your API key in Settings.`);
        const metaJson = await metaRes.json();
        const meta = metaJson.items && metaJson.items[0];
        if (!meta) throw new Error('Playlist not found or is private.');

        const videos = [];
        let pageToken = '';
        let safety = 0;
        while (safety < 10) {
            safety++;
            const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(apiKey)}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
            const res = await fetch(url);
            if (!res.ok) break;
            const data = await res.json();
            for (const item of data.items || []) {
                const vid = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
                if (!vid) continue;
                const title = item.snippet?.title || 'Untitled Video';
                if (title === 'Deleted video' || title === 'Private video') continue;
                videos.push({
                    videoId: vid,
                    position: videos.length + 1,
                    title,
                    url: `https://www.youtube.com/watch?v=${vid}&list=${playlistId}`,
                    thumbnail: item.snippet?.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
                    channelName: item.snippet?.videoOwnerChannelTitle || meta.snippet?.channelTitle || '',
                    duration: ''
                });
            }
            if (!data.nextPageToken) break;
            pageToken = data.nextPageToken;
        }

        return {
            ok: true,
            playlistId,
            title: meta.snippet?.title || 'YouTube Playlist',
            channelName: meta.snippet?.channelTitle || '',
            source: 'youtube_data_api_v3_client',
            videos
        };
    },

    async importUrl(subjectKey, rawUrl) {
        const cleaned = String(rawUrl || '').trim();
        if (!cleaned) {
            this.errorMessages[subjectKey] = 'Please paste a YouTube playlist URL or video URL first.';
            this.triggerCallback(subjectKey);
            return false;
        }

        const pid = this.extractPlaylistId(cleaned);
        const vid = !pid ? this.extractVideoId(cleaned) : '';
        if (!pid && !vid) {
            this.errorMessages[subjectKey] = 'Invalid YouTube URL. Paste a URL containing list=... or a valid youtube.com/watch?v=... link.';
            this.triggerCallback(subjectKey);
            return false;
        }

        this.loadingSubjects[subjectKey] = true;
        this.errorMessages[subjectKey] = '';
        this.triggerCallback(subjectKey);

        try {
            const data = await this.fetchFromBackend(cleaned);
            const state = this.getState(subjectKey);
            const existingIdx = state.linked.findIndex(p => p.playlistId === data.playlistId);
            const prevVideosById = {};
            if (existingIdx >= 0) {
                for (const pv of state.linked[existingIdx].videos || []) {
                    prevVideosById[pv.videoId] = pv;
                }
            }

            const mergedVideos = (data.videos || []).map((v, i) => {
                const prev = prevVideosById[v.videoId];
                return {
                    videoId: v.videoId,
                    position: v.position || i + 1,
                    title: v.title,
                    url: v.url,
                    thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
                    channelName: v.channelName || data.channelName || '',
                    duration: v.duration || (prev ? prev.duration : ''),
                    watched: prev ? !!prev.watched : false,
                    watchedAt: prev ? prev.watchedAt : null,
                    notes: prev ? (prev.notes || '') : ''
                };
            });

            const entry = {
                playlistId: data.playlistId,
                title: data.title || 'YouTube Playlist',
                url: cleaned.startsWith('http') ? cleaned : `https://www.youtube.com/playlist?list=${data.playlistId}`,
                channelName: data.channelName || '',
                source: data.source || 'import',
                fetchedAt: new Date().toISOString(),
                videos: mergedVideos
            };

            if (existingIdx >= 0) {
                state.linked[existingIdx] = { ...state.linked[existingIdx], ...entry };
            } else {
                state.linked.push(entry);
            }

            Store.setPlaylistsForSubject(subjectKey, state);
            if (typeof showToast === 'function') {
                showToast(`Imported ${mergedVideos.length} video${mergedVideos.length === 1 ? '' : 's'} from "${entry.title}"`, 'success');
            }
            return true;
        } catch (err) {
            this.errorMessages[subjectKey] = err.message || 'Could not import playlist. Try adding videos manually below.';
            if (typeof showToast === 'function') {
                showToast('Playlist import failed — check message in Video Playlist tab', 'warning');
            }
            return false;
        } finally {
            this.loadingSubjects[subjectKey] = false;
            this.triggerCallback(subjectKey);
        }
    },

    importFromInput(subjectKey) {
        const input = document.getElementById(`ytImportInput_${subjectKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`);
        if (!input) return;
        const val = input.value.trim();
        this.importUrl(subjectKey, val).then(ok => {
            if (ok && input) input.value = '';
        });
    },

    refreshPlaylist(subjectKey, playlistId) {
        const state = this.getState(subjectKey);
        const pl = state.linked.find(p => p.playlistId === playlistId);
        if (!pl) return;
        this.importUrl(subjectKey, pl.url || `https://www.youtube.com/playlist?list=${playlistId}`);
    },

    removePlaylist(subjectKey, playlistId) {
        if (!confirm('Remove this linked playlist and its tracked watch states?')) return;
        const state = this.getState(subjectKey);
        const target = state.linked.find(p => p.playlistId === playlistId);
        state.linked = state.linked.filter(p => p.playlistId !== playlistId);
        if (target && target.isDefault) {
            state.dismissedDefaults = Array.from(new Set([...(state.dismissedDefaults || []), playlistId]));
        }
        Store.setPlaylistsForSubject(subjectKey, state);
        if (typeof showToast === 'function') showToast('Playlist removed', 'info');
        this.triggerCallback(subjectKey);
    },

    toggleWatched(subjectKey, playlistId, videoId) {
        const state = this.getState(subjectKey);
        const pl = state.linked.find(p => p.playlistId === playlistId);
        if (!pl) return;
        const v = (pl.videos || []).find(item => item.videoId === videoId);
        if (!v) return;
        v.watched = !v.watched;
        v.watchedAt = v.watched ? new Date().toISOString() : null;
        Store.setPlaylistsForSubject(subjectKey, state);
        this.triggerCallback(subjectKey);
    },

    addManualVideo(subjectKey) {
        const safeKey = subjectKey.replace(/[^a-zA-Z0-9_-]/g, '_');
        const titleEl = document.getElementById(`ytManualTitle_${safeKey}`);
        const urlEl = document.getElementById(`ytManualUrl_${safeKey}`);
        const title = (titleEl?.value || '').trim();
        const url = (urlEl?.value || '').trim();
        if (!title || !url) {
            if (typeof showToast === 'function') showToast('Enter both video title and YouTube URL', 'warning');
            return;
        }
        const vid = this.extractVideoId(url) || `manual_${Date.now()}`;
        const state = this.getState(subjectKey);
        let manualPl = state.linked.find(p => p.playlistId === 'manual_videos');
        if (!manualPl) {
            manualPl = {
                playlistId: 'manual_videos',
                title: 'Manual / Custom Videos',
                url: '',
                channelName: 'Custom',
                source: 'manual',
                fetchedAt: new Date().toISOString(),
                videos: []
            };
            state.linked.push(manualPl);
        }
        manualPl.videos.push({
            videoId: vid,
            position: manualPl.videos.length + 1,
            title,
            url,
            thumbnail: vid.startsWith('manual_') ? '' : `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
            channelName: 'Manual',
            duration: '',
            watched: false,
            watchedAt: null,
            notes: ''
        });
        Store.setPlaylistsForSubject(subjectKey, state);
        if (titleEl) titleEl.value = '';
        if (urlEl) urlEl.value = '';
        if (typeof showToast === 'function') showToast('Video added to subject playlist', 'success');
        this.triggerCallback(subjectKey);
    },

    toggleManualForm(subjectKey) {
        const safeKey = subjectKey.replace(/[^a-zA-Z0-9_-]/g, '_');
        const el = document.getElementById(`ytManualForm_${safeKey}`);
        if (el) el.style.display = el.style.display === 'none' ? 'flex' : 'none';
    },

    openPlayerModal(title, videoId, watchUrl) {
        let modal = document.getElementById('ytUniversalPlayerModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'ytUniversalPlayerModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        const isRealYt = videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId);
        const embedUrl = isRealYt ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0` : '';
        modal.innerHTML = `
            <div class="modal-window" style="width: min(900px, 95vw); padding: 0; overflow: hidden;">
                <div class="modal-header" style="padding: 14px 18px;">
                    <h3 style="margin: 0; font-size: 15px; color: #fff; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">▶ ${this.escapeHtml(title)}</h3>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <a href="${this.escapeAttr(watchUrl)}" target="_blank" rel="noopener" class="action-btn-ghost" style="width: auto; padding: 5px 10px; font-size: 11.5px; text-decoration: none;">Open on YouTube ↗</a>
                        <button type="button" class="btn-close-modal" onclick="YouTubePlaylists.closePlayerModal()">×</button>
                    </div>
                </div>
                <div style="background: #000; position: relative; aspect-ratio: 16 / 9; width: 100%;">
                    ${embedUrl
                        ? `<iframe src="${embedUrl}" style="width:100%;height:100%;border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
                        : `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-muted);flex-direction:column;gap:10px;">
                               <span>Cannot embed this URL directly.</span>
                               <a href="${this.escapeAttr(watchUrl)}" target="_blank" rel="noopener" class="btn-primary">Watch on YouTube ↗</a>
                           </div>`
                    }
                </div>
            </div>
        `;
        modal.classList.add('active');
    },

    closePlayerModal() {
        const modal = document.getElementById('ytUniversalPlayerModal');
        if (modal) {
            modal.classList.remove('active');
            modal.innerHTML = '';
        }
    },

    openNoteModal(subjectKey, playlistId, videoId) {
        const state = this.getState(subjectKey);
        const pl = state.linked.find(p => p.playlistId === playlistId);
        const v = pl?.videos?.find(item => item.videoId === videoId);
        if (!v) return;

        let modal = document.getElementById('ytUniversalNoteModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'ytUniversalNoteModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        modal.innerHTML = `
            <div class="modal-window" style="width: min(560px, 94vw);">
                <div class="modal-header">
                    <div>
                        <span class="wizard-modal-eyebrow">VIDEO NOTES</span>
                        <h3 style="margin: 2px 0 0 0; font-size: 15px; color: #fff;">📝 ${this.escapeHtml(v.title)}</h3>
                    </div>
                    <button type="button" class="btn-close-modal" onclick="YouTubePlaylists.closeNoteModal()">×</button>
                </div>
                <div class="modal-body" style="padding: 18px;">
                    <textarea id="ytUniversalNoteText" class="form-input" rows="7" placeholder="Capture timestamps, key takeaways, formulas, or interview traps...">${this.escapeHtml(v.notes || '')}</textarea>
                </div>
                <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px;">
                    <button type="button" class="action-btn-ghost" style="width: auto;" onclick="YouTubePlaylists.closeNoteModal()">Cancel</button>
                    <button type="button" class="btn-primary" onclick="YouTubePlaylists.saveNote('${this.escapeJs(subjectKey)}', '${this.escapeJs(playlistId)}', '${this.escapeJs(videoId)}')">Save Notes ✓</button>
                </div>
            </div>
        `;
        modal.classList.add('active');
    },

    saveNote(subjectKey, playlistId, videoId) {
        const txt = document.getElementById('ytUniversalNoteText')?.value || '';
        const state = this.getState(subjectKey);
        const pl = state.linked.find(p => p.playlistId === playlistId);
        const v = pl?.videos?.find(item => item.videoId === videoId);
        if (v) {
            v.notes = txt;
            Store.setPlaylistsForSubject(subjectKey, state);
            if (typeof showToast === 'function') showToast('Video notes saved', 'success');
        }
        this.closeNoteModal();
        this.triggerCallback(subjectKey);
    },

    closeNoteModal() {
        const modal = document.getElementById('ytUniversalNoteModal');
        if (modal) modal.classList.remove('active');
    },

    resumeNext(subjectKey) {
        const stats = this.getSubjectStats(subjectKey);
        if (!stats.nextUnwatched) {
            if (typeof showToast === 'function') showToast('All imported videos are completed! 🎉', 'success');
            return;
        }
        const v = stats.nextUnwatched;
        this.openPlayerModal(v.title, v.videoId, v.url);
    },

    renderWidget(subjectKey, options = {}) {
        const label = options.label || '';
        if (options.defaults && options.defaults.length > 0) {
            this.seedDefaults(subjectKey, options.defaults);
        }
        return `<div class="yt-importer-wrap" data-yt-subject-container="${this.escapeAttr(subjectKey)}" data-yt-label="${this.escapeAttr(label)}">${this.renderInner(subjectKey, { label })}</div>`;
    },

    renderInner(subjectKey, options = {}) {
        const safeKey = subjectKey.replace(/[^a-zA-Z0-9_-]/g, '_');
        const state = this.getState(subjectKey);
        const stats = this.getSubjectStats(subjectKey);
        const isLoading = !!this.loadingSubjects[subjectKey];
        const errMsg = this.errorMessages[subjectKey] || '';
        const label = options.label ? ` for ${this.escapeHtml(options.label)}` : '';

        const progressHtml = stats.total > 0 ? `
            <div class="yt-progress-card">
                <div class="yt-progress-top">
                    <div>
                        <span class="yt-progress-label">Playlist Progress${label}</span>
                        <strong class="yt-progress-count">${stats.watched} / ${stats.total} videos completed (${stats.pct}%)</strong>
                    </div>
                    ${stats.nextUnwatched ? `
                        <button type="button" class="btn-primary btn-sm" onclick="YouTubePlaylists.resumeNext('${this.escapeJs(subjectKey)}')">
                            ▶ Resume Next Unwatched
                        </button>
                    ` : `<span class="badge badge-success">All Completed ✓</span>`}
                </div>
                <div class="yt-progress-bar">
                    <div class="yt-progress-fill" style="width: ${stats.pct}%"></div>
                </div>
            </div>
        ` : '';

        const linkedHtml = (state.linked || []).map(pl => {
            const vids = pl.videos || [];
            const plWatched = vids.filter(v => v.watched).length;
            const plPct = vids.length > 0 ? Math.round((plWatched / vids.length) * 100) : 0;

            return `
                <div class="yt-playlist-card">
                    <div class="yt-playlist-header">
                        <div class="yt-playlist-meta">
                            <div class="yt-playlist-title-row">
                                <span class="yt-playlist-badge">${pl.isDefault ? 'CURATED' : 'LINKED'}</span>
                                <h4>${this.escapeHtml(pl.title)}</h4>
                            </div>
                            <div class="yt-playlist-sub">
                                ${pl.channelName ? `<span>${this.escapeHtml(pl.channelName)}</span> · ` : ''}
                                <span>${vids.length > 0 ? `${plWatched}/${vids.length} watched (${plPct}%)` : (pl.videoCountHint ? `${pl.videoCountHint} videos (click Load Videos)` : 'Not loaded yet')}</span>
                            </div>
                        </div>
                        <div class="yt-playlist-actions">
                            ${pl.url ? `<a href="${this.escapeAttr(pl.url)}" target="_blank" rel="noopener" class="action-btn-ghost yt-btn-xs" title="Open playlist on YouTube">↗</a>` : ''}
                            ${pl.playlistId !== 'manual_videos' ? `
                                <button type="button" class="action-btn-ghost yt-btn-xs" onclick="YouTubePlaylists.refreshPlaylist('${this.escapeJs(subjectKey)}', '${this.escapeJs(pl.playlistId)}')" ${isLoading ? 'disabled' : ''}>
                                    ${vids.length > 0 ? '↻ Refresh' : '⬇ Load Videos'}
                                </button>
                            ` : ''}
                            <button type="button" class="action-btn-ghost danger yt-btn-xs" onclick="YouTubePlaylists.removePlaylist('${this.escapeJs(subjectKey)}', '${this.escapeJs(pl.playlistId)}')" title="Remove playlist">✕</button>
                        </div>
                    </div>
                    ${vids.length > 0 ? `
                        <div class="yt-video-list">
                            ${vids.map((v, idx) => `
                                <div class="yt-video-row ${v.watched ? 'is-watched' : ''}">
                                    <label class="yt-video-check">
                                        <input type="checkbox" ${v.watched ? 'checked' : ''} onchange="YouTubePlaylists.toggleWatched('${this.escapeJs(subjectKey)}', '${this.escapeJs(pl.playlistId)}', '${this.escapeJs(v.videoId)}')">
                                        <span class="yt-video-idx">#${v.position || idx + 1}</span>
                                    </label>
                                    ${v.thumbnail ? `<img class="yt-video-thumb" src="${this.escapeAttr(v.thumbnail)}" alt="" loading="lazy">` : ''}
                                    <div class="yt-video-info">
                                        <div class="yt-video-title">${this.escapeHtml(v.title)}</div>
                                        <div class="yt-video-meta">
                                            ${v.channelName ? `<span>${this.escapeHtml(v.channelName)}</span>` : ''}
                                            ${v.duration ? `<span class="yt-video-dur">${this.escapeHtml(v.duration)}</span>` : ''}
                                            ${v.notes ? `<span class="yt-has-note">📝 Note</span>` : ''}
                                        </div>
                                    </div>
                                    <div class="yt-video-btns">
                                        <button type="button" class="yt-btn-watch" onclick="YouTubePlaylists.openPlayerModal('${this.escapeJs(v.title)}', '${this.escapeJs(v.videoId)}', '${this.escapeJs(v.url)}')">▶ Watch</button>
                                        <button type="button" class="yt-btn-note" onclick="YouTubePlaylists.openNoteModal('${this.escapeJs(subjectKey)}', '${this.escapeJs(pl.playlistId)}', '${this.escapeJs(v.videoId)}')">📝</button>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');

        return `
            <div class="yt-import-bar">
                <input type="text"
                       id="ytImportInput_${safeKey}"
                       class="form-input yt-import-input"
                       placeholder="Paste YouTube Playlist URL (or single video URL)..."
                       onkeydown="if(event.key==='Enter'){event.preventDefault();YouTubePlaylists.importFromInput('${this.escapeJs(subjectKey)}');}">
                <button type="button"
                        class="btn-primary yt-import-btn"
                        onclick="YouTubePlaylists.importFromInput('${this.escapeJs(subjectKey)}')"
                        ${isLoading ? 'disabled' : ''}>
                    ${isLoading ? '⏳ Importing...' : '⬇ Import Playlist'}
                </button>
                <button type="button"
                        class="action-btn-ghost yt-manual-toggle"
                        onclick="YouTubePlaylists.toggleManualForm('${this.escapeJs(subjectKey)}')">
                    ＋ Manual
                </button>
            </div>
            <div id="ytManualForm_${safeKey}" class="yt-manual-form" style="display: none;">
                <input type="text" id="ytManualTitle_${safeKey}" class="form-input" placeholder="Video title...">
                <input type="url" id="ytManualUrl_${safeKey}" class="form-input" placeholder="https://www.youtube.com/watch?v=...">
                <button type="button" class="btn-primary" onclick="YouTubePlaylists.addManualVideo('${this.escapeJs(subjectKey)}')">Add Video</button>
            </div>
            ${errMsg ? `<div class="yt-error-banner">⚠️ ${this.escapeHtml(errMsg)}</div>` : ''}
            ${progressHtml}
            <div class="yt-playlists-stack">
                ${linkedHtml || `<div class="yt-empty-state">No playlists imported yet. Paste any YouTube playlist URL above to automatically load and track every video inside this subject.</div>`}
            </div>
        `;
    },

    escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },
    escapeAttr(str) {
        return this.escapeHtml(str).replace(/'/g, '&#39;');
    },
    escapeJs(str) {
        return String(str || '')
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\n/g, ' ')
            .replace(/\r/g, '');
    }
};
