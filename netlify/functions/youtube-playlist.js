/**
 * Netlify Serverless Function: YouTube Playlist Auto-Import
 * Endpoint: /.netlify/functions/youtube-playlist?list=<PLAYLIST_ID>
 * Redirect: /api/youtube/playlist?list=<PLAYLIST_ID>
 *
 * Strategy:
 * 1. If a YouTube Data API v3 key is supplied (?apiKey=... or process.env.YOUTUBE_API_KEY),
 *    fetch all pages (50/page) with exact video durations.
 * 2. Zero-config default: fetch public YouTube playlist page HTML and parse ytInitialData
 *    (supports title, videoId, channel, thumbnail, duration).
 * 3. Fallback: fetch YouTube's public Atom RSS feed for the playlist.
 * 4. Single video URL support via oEmbed.
 */

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json'
};

function extractPlaylistId(input) {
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
}

function extractVideoId(input) {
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
}

function parseIsoDuration(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!m) return '';
    const h = parseInt(m[1] || '0', 10);
    const min = parseInt(m[2] || '0', 10);
    const sec = parseInt(m[3] || '0', 10);
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(min)}:${pad(sec)}` : `${min}:${pad(sec)}`;
}

async function fetchViaDataApi(playlistId, apiKey) {
    const videos = [];
    let playlistTitle = 'YouTube Playlist';
    let channelName = '';

    // Playlist metadata
    const metaUrl = `https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&id=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(apiKey)}`;
    const metaRes = await fetch(metaUrl);
    if (!metaRes.ok) {
        const errText = await metaRes.text().catch(() => '');
        throw new Error(`YouTube Data API error (${metaRes.status}): ${errText.slice(0, 180)}`);
    }
    const metaJson = await metaRes.json();
    const metaItem = metaJson.items && metaJson.items[0];
    if (!metaItem) {
        throw new Error('Playlist not found or is private.');
    }
    playlistTitle = metaItem.snippet?.title || playlistTitle;
    channelName = metaItem.snippet?.channelTitle || '';

    // Paginate all playlist items (up to 500 videos)
    let pageToken = '';
    let safety = 0;
    while (safety < 10) {
        safety++;
        const itemsUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(apiKey)}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
        const res = await fetch(itemsUrl);
        if (!res.ok) break;
        const data = await res.json();
        for (const item of data.items || []) {
            const vid = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
            if (!vid) continue;
            const title = item.snippet?.title || 'Untitled Video';
            if (title === 'Deleted video' || title === 'Private video') continue;
            const thumb = item.snippet?.thumbnails?.medium?.url
                || item.snippet?.thumbnails?.high?.url
                || item.snippet?.thumbnails?.default?.url
                || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
            videos.push({
                videoId: vid,
                position: videos.length + 1,
                title,
                url: `https://www.youtube.com/watch?v=${vid}&list=${playlistId}`,
                thumbnail: thumb,
                channelName: item.snippet?.videoOwnerChannelTitle || channelName,
                duration: ''
            });
        }
        if (!data.nextPageToken) break;
        pageToken = data.nextPageToken;
    }

    // Batch fetch exact durations
    for (let i = 0; i < videos.length; i += 50) {
        const batch = videos.slice(i, i + 50);
        const ids = batch.map(v => v.videoId).join(',');
        const durUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(ids)}&key=${encodeURIComponent(apiKey)}`;
        try {
            const durRes = await fetch(durUrl);
            if (durRes.ok) {
                const durJson = await durRes.json();
                const map = {};
                for (const item of durJson.items || []) {
                    map[item.id] = parseIsoDuration(item.contentDetails?.duration);
                }
                for (const v of batch) {
                    if (map[v.videoId]) v.duration = map[v.videoId];
                }
            }
        } catch {
            // Non-fatal
        }
    }

    return { playlistId, title: playlistTitle, channelName, source: 'youtube_data_api_v3', videos };
}

function findObjectsByKey(obj, targetKey, results = []) {
    if (!obj || typeof obj !== 'object') return results;
    if (Array.isArray(obj)) {
        for (const el of obj) findObjectsByKey(el, targetKey, results);
        return results;
    }
    if (Object.prototype.hasOwnProperty.call(obj, targetKey)) {
        results.push(obj[targetKey]);
    }
    for (const k of Object.keys(obj)) {
        findObjectsByKey(obj[k], targetKey, results);
    }
    return results;
}

function getRunsText(field) {
    if (!field) return '';
    if (typeof field === 'string') return field;
    if (field.simpleText) return field.simpleText;
    if (Array.isArray(field.runs)) return field.runs.map(r => r.text || '').join('');
    return '';
}

async function fetchViaPlaylistHtml(playlistId) {
    const url = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
    const res = await fetch(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9'
        }
    });
    if (!res.ok) {
        throw new Error(`Could not fetch YouTube playlist page (${res.status}).`);
    }
    const html = await res.text();
    const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
    if (!match) {
        throw new Error('Could not parse playlist metadata from YouTube HTML.');
    }

    const data = JSON.parse(match[1]);
    const renderers = findObjectsByKey(data, 'playlistVideoRenderer');
    const seen = new Set();
    const videos = [];

    for (const r of renderers) {
        const vid = r.videoId;
        if (!vid || seen.has(vid)) continue;
        seen.add(vid);
        const title = getRunsText(r.title) || 'Untitled Video';
        if (title === 'Deleted video' || title === 'Private video') continue;
        const duration = getRunsText(r.lengthText) || '';
        const ch = getRunsText(r.shortBylineText) || '';
        const thumbs = r.thumbnail?.thumbnails || [];
        const thumbnail = (thumbs[thumbs.length - 1] && thumbs[thumbs.length - 1].url)
            || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
        videos.push({
            videoId: vid,
            position: videos.length + 1,
            title,
            url: `https://www.youtube.com/watch?v=${vid}&list=${playlistId}`,
            thumbnail,
            channelName: ch,
            duration
        });
    }

    const playlistTitle = data.metadata?.playlistMetadataRenderer?.title
        || getRunsText(data.header?.playlistHeaderRenderer?.title)
        || getRunsText(data.header?.pageHeaderRenderer?.pageTitle)
        || 'YouTube Playlist';
    const channelName = getRunsText(data.header?.playlistHeaderRenderer?.ownerText)
        || (videos[0] && videos[0].channelName)
        || '';

    if (videos.length === 0) {
        throw new Error('No public videos found in this playlist.');
    }

    return { playlistId, title: playlistTitle, channelName, source: 'youtube_public_html', videos };
}

function decodeXmlEntities(str) {
    return String(str || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

async function fetchViaRss(playlistId) {
    const url = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
    const res = await fetch(url);
    if (!res.ok) {
        throw new Error(`RSS feed unavailable (${res.status}).`);
    }
    const xml = await res.text();
    const titleMatch = xml.match(/<feed[\s\S]*?<title>([\s\S]*?)<\/title>/);
    const playlistTitle = titleMatch ? decodeXmlEntities(titleMatch[1]) : 'YouTube Playlist';
    const authorMatch = xml.match(/<feed[\s\S]*?<author>\s*<name>([\s\S]*?)<\/name>/);
    const feedAuthor = authorMatch ? decodeXmlEntities(authorMatch[1]) : '';

    const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
    const videos = [];
    for (const entry of entries) {
        const vidMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
        const tMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
        const aMatch = entry.match(/<author>\s*<name>([\s\S]*?)<\/name>/);
        if (!vidMatch) continue;
        const vid = vidMatch[1].trim();
        videos.push({
            videoId: vid,
            position: videos.length + 1,
            title: tMatch ? decodeXmlEntities(tMatch[1]) : 'Untitled Video',
            url: `https://www.youtube.com/watch?v=${vid}&list=${playlistId}`,
            thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
            channelName: aMatch ? decodeXmlEntities(aMatch[1]) : feedAuthor,
            duration: ''
        });
    }

    if (videos.length === 0) {
        throw new Error('No videos returned from playlist RSS feed.');
    }

    return { playlistId, title: playlistTitle, channelName: feedAuthor, source: 'youtube_rss_feed', videos };
}

async function fetchSingleVideo(videoId) {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const res = await fetch(oembedUrl);
    if (!res.ok) {
        throw new Error('Could not load metadata for this YouTube video URL.');
    }
    const data = await res.json();
    return {
        playlistId: `single_${videoId}`,
        title: data.title || 'YouTube Video',
        channelName: data.author_name || '',
        source: 'youtube_oembed',
        isSingleVideo: true,
        videos: [
            {
                videoId,
                position: 1,
                title: data.title || 'YouTube Video',
                url: watchUrl,
                thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                channelName: data.author_name || '',
                duration: ''
            }
        ]
    };
}

exports.handler = async function (event) {
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: CORS_HEADERS, body: '' };
    }

    const qs = event.queryStringParameters || {};
    const rawList = qs.list || qs.url || '';
    const apiKey = (qs.apiKey || process.env.YOUTUBE_API_KEY || '').trim();

    const playlistId = extractPlaylistId(rawList);
    const videoId = !playlistId ? extractVideoId(qs.url || rawList) : '';

    try {
        if (videoId && !playlistId) {
            const payload = await fetchSingleVideo(videoId);
            return {
                statusCode: 200,
                headers: CORS_HEADERS,
                body: JSON.stringify({ ok: true, count: payload.videos.length, ...payload })
            };
        }

        if (!playlistId) {
            return {
                statusCode: 400,
                headers: CORS_HEADERS,
                body: JSON.stringify({
                    ok: false,
                    error: 'Missing valid YouTube playlist ID (?list=...) or video URL (?url=...).'
                })
            };
        }

        const errors = [];

        if (apiKey) {
            try {
                const payload = await fetchViaDataApi(playlistId, apiKey);
                return {
                    statusCode: 200,
                    headers: CORS_HEADERS,
                    body: JSON.stringify({ ok: true, count: payload.videos.length, ...payload })
                };
            } catch (e) {
                errors.push(`API: ${e.message}`);
            }
        }

        try {
            const payload = await fetchViaPlaylistHtml(playlistId);
            return {
                statusCode: 200,
                headers: CORS_HEADERS,
                body: JSON.stringify({ ok: true, count: payload.videos.length, ...payload })
            };
        } catch (e) {
            errors.push(`HTML: ${e.message}`);
        }

        try {
            const payload = await fetchViaRss(playlistId);
            return {
                statusCode: 200,
                headers: CORS_HEADERS,
                body: JSON.stringify({ ok: true, count: payload.videos.length, ...payload })
            };
        } catch (e) {
            errors.push(`RSS: ${e.message}`);
        }

        return {
            statusCode: 502,
            headers: CORS_HEADERS,
            body: JSON.stringify({
                ok: false,
                playlistId,
                error: 'Could not automatically load this playlist. It may be private, unlisted, or rate-limited. You can add individual videos manually or add a YouTube Data API v3 key in Settings.',
                details: errors
            })
        };
    } catch (err) {
        return {
            statusCode: 500,
            headers: CORS_HEADERS,
            body: JSON.stringify({
                ok: false,
                error: err.message || 'Unexpected error while importing playlist.'
            })
        };
    }
};
