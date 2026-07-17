// ============================================================
// server.js — YTube Backend (Express + Node.js)
// ============================================================
// This is the SERVER — it runs on your computer and handles
// requests from the browser (frontend).
//
// WHAT IT DOES:
// - Serves the frontend HTML/CSS/JS files
// - Provides API endpoints for videos, search, likes, etc.
// - Talks to YouTube's API to get real video data
// - Handles video downloads using yt-dlp
// - Stores user data (likes, subscriptions, comments) in db.json
//
// KEY CONCEPT: When the browser does fetch('/api/videos'),
// it's actually talking to THIS server.
// ============================================================

// Import required packages
const express = require('express');   // Web framework
const path = require('path');         // File path utilities
const axios = require('axios');       // HTTP client (talks to YouTube API)
const { spawn } = require('child_process');  // Run external programs (yt-dlp, ffmpeg)
require('dotenv').config({ path: __dirname + '/.env' });  // Load .env file
const db = require('./db');           // Our database module

const app = express();
const PORT = process.env.PORT || 3000;             // Port number (set via PORT env or 3000)
const YT_API_KEY = process.env.YOUTUBE_API_KEY || '';  // YouTube Data API key
const YT_DLP = process.env.YT_DLP_PATH || require('path').join(require('os').homedir(), '.local/bin/yt-dlp');
const NODE_PATH = process.env.NODE_PATH || '/usr/bin/node';

// Load (or create) the database — db.json stores videos, comments, users
db.load();

// Path to the frontend directory (index.html, app.js, style.css)
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// Middleware: parse JSON request bodies and serve static files
app.use(express.json());
app.use(express.static(FRONTEND_DIR));

// ============================================================
// YOUTUBE DATA API HELPERS
// These functions help us work with YouTube's API response format.
// ============================================================

// extractYouTubeId(str): Given a URL like
// "https://youtube.com/watch?v=dQw4w9WgXcQ", return the 11-char ID.
function extractYouTubeId(str) {
  if (!str) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;  // Already an ID
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/watch\?.*[&?]v=([a-zA-Z0-9_-]{11})/
  ];
  for (const p of patterns) {
    const m = str.match(p);
    if (m) return m[1];
  }
  return null;
}

// shapeYouTubeVideo(item): Convert a YouTube API video object
// into our app's simpler format.
function shapeYouTubeVideo(item) {
  const snippet = item.snippet || {};
  const stats = item.statistics || {};
  const content = item.contentDetails || {};
  const duration = content.duration || 'PT0S';
  const durMatch = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  const h = parseInt(durMatch?.[1] || 0);
  const m = parseInt(durMatch?.[2] || 0);
  const s = parseInt(durMatch?.[3] || 0);
  let formattedDur = '';
  if (h > 0) formattedDur = `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  else formattedDur = `${m}:${String(s).padStart(2, '0')}`;
  const totalSecs = h * 3600 + m * 60 + s;
  const isShort = totalSecs <= 60 && totalSecs > 0;
  const viewCount = parseInt(stats.viewCount || 0);
  const likeCount = parseInt(stats.likeCount || 0);
  const commentCount = parseInt(stats.commentCount || 0);

  return {
    id: item.id?.videoId || item.id,
    youtubeId: item.id?.videoId || item.id,
    title: snippet.title || 'Untitled',
    channel: snippet.channelTitle || 'Unknown',
    avatar: snippet.channelTitle?.slice(0, 2).toUpperCase() || '??',
    subs: '',
    views: formatViews(viewCount),
    age: snippet.publishedAt ? timeAgo(snippet.publishedAt) : '',
    duration: formattedDur,
    watchedPct: 0,
    thumb: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || '',
    desc: snippet.description || '',
    tags: [],
    live: false,
    likeCount,
    commentCount,
    isShort,
    isLiked: false,
    isDisliked: false,
    isSaved: false,
    comments: []
  };
}

// formatViews(n): Turn "1234567" into "1.2M views"
function formatViews(n) {
  if (!n) return '0 views';
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M views';
  if (n >= 1000) return Math.round(n / 1000) + 'K views';
  return n + ' views';
}

// timeAgo(dateStr): Calculate how long ago a date was
// e.g., "2025-01-15T00:00:00Z" → "3 months ago"
function timeAgo(dateStr) {
  const secs = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (secs < 60) return 'moments ago';
  if (secs < 3600) return Math.floor(secs / 60) + ' minutes ago';
  if (secs < 86400) return Math.floor(secs / 3600) + ' hours ago';
  if (secs < 2592000) return Math.floor(secs / 86400) + ' days ago';
  if (secs < 31536000) return Math.floor(secs / 2592000) + ' months ago';
  return Math.floor(secs / 31536000) + ' years ago';
}

// ============================================================
// API ENDPOINTS — our own database
// These handle local videos stored in db.json.
// ============================================================

// GET /api/videos?tag=Gaming&page=1&limit=12
// Returns a paginated list of videos, optionally filtered by tag
app.get('/api/videos', (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 12));
  res.json(db.listVideos(req.query.tag, req.userId, page, limit));
});

// GET /api/videos/search?q=...
// Search local videos by keyword
app.get('/api/videos/search', (req, res) => {
  res.json(db.searchVideos(req.query.q, req.userId));
});

// GET /api/videos/:id
// Get full details for one video (including comments and user states)
app.get('/api/videos/:id', (req, res) => {
  const video = db.getVideo(req.params.id, req.userId);
  if (!video) return res.status(404).json({ error: 'Video not found' });
  res.json(video);
});

// GET /api/videos/:id/upnext
// Get suggested videos (all other videos) for the sidebar
app.get('/api/videos/:id/upnext', (req, res) => {
  res.json(db.getUpNext(req.params.id, req.userId));
});

// POST /api/videos/:id/like
// Toggle like on a video (also removes dislike if present)
app.post('/api/videos/:id/like', (req, res) => {
  const video = db.toggleLike(req.params.id, req.userId);
  if (!video) return res.status(404).json({ error: 'Video not found' });
  res.json(video);
});

// POST /api/videos/:id/dislike
// Toggle dislike on a video (also removes like if present)
app.post('/api/videos/:id/dislike', (req, res) => {
  const video = db.toggleDislike(req.params.id, req.userId);
  if (!video) return res.status(404).json({ error: 'Video not found' });
  res.json(video);
});

// POST /api/videos/:id/save
// Toggle save/unsave a video to the user's playlist
app.post('/api/videos/:id/save', (req, res) => {
  const video = db.toggleSave(req.params.id, req.userId);
  if (!video) return res.status(404).json({ error: 'Video not found' });
  res.json(video);
});

// POST /api/videos/:id/comments
// Add a new comment to a video (body: { text: "..." })
app.post('/api/videos/:id/comments', (req, res) => {
  const text = (req.body && req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Comment text is required' });

  const result = db.addComment(req.params.id, text, req.userId);
  if (!result) return res.status(404).json({ error: 'Video not found' });
  res.status(201).json(result);
});

// POST /api/videos/:id/comments/:commentId/vote
// Toggle a like on a comment
app.post('/api/videos/:id/comments/:commentId/vote', (req, res) => {
  const comment = db.voteComment(req.params.id, req.params.commentId, req.userId);
  if (!comment) return res.status(404).json({ error: 'Comment not found' });
  res.json(comment);
});

// POST /api/channels/:channel/subscribe
// Toggle subscribe/unsubscribe to a channel
app.post('/api/channels/:channel/subscribe', (req, res) => {
  res.json(db.toggleSubscribe(req.params.channel, req.userId));
});

// ============================================================
// SAFETY FILTER — block sensitive/NSFW content
// ============================================================
const BLOCKED = [
  'porn','porno','pornhub','xnxx','xvideos','xxx','sex','sexy','sexual','nsfw','18+',
  'adult','onlyfans','nude','naked','erotic','explicit','mature','+18','milf','boobs',
  'ass','bitch','slut','whore','fuck','striptease','strip','camgirl','webcam','sex tape',
  'horny','hentai','rule34','bdsm','kink','fetish','escort','sugar daddy',
  'squirt','orgasm','cum','cock','dick','pussy','tits','titty','thot','nudes',
  'leaked','only fans','myfreecams','chaturbate','stripchat','livejasmin',
  'blowjob','handjob','deepthroat','anal','gangbang','creampie','incest',
  'stepmom','stepdaughter','stepsister','stepbrother','taboo','rape',
  'lolita','teen fuck','barely legal','gbh','dogging','thong','lingerie',
  'bikini try on','try on haul','sexy dance','twerk','twerking','dildo',
  'vibrator','buttplug','prostitute','hooker','gstring','g-string',
];
function isSafeVideo(v) {
  const r = v.contentDetails?.contentRating?.ytRating;
  if (r === 'ytAgeRestricted') return false;
  const t = ((v.snippet?.title||'')+' '+(v.snippet?.channelTitle||'')).toLowerCase();
  return !BLOCKED.some(w => t.includes(w));
}

// ============================================================
// YOUTUBE API PROXY
// These endpoints forward requests to YouTube's Data API
// and return simplified results to the frontend.
// Requires YOUTUBE_API_KEY in .env to work.
// ============================================================

// GET /api/youtube/resolve?url=...
// Given a YouTube URL or ID, return the video info
app.get('/api/youtube/resolve', async (req, res) => {
  const id = extractYouTubeId(req.query.url || '');
  if (!id) return res.status(400).json({ error: 'Could not extract YouTube video ID from that URL' });

  if (!YT_API_KEY) {
    return res.json({ youtubeId: id, title: 'YouTube Video', channel: 'YouTube', thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, duration: '', views: '', age: '', isShort: false, desc: '' });
  }

  try {
    const { data } = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: { part: 'snippet,contentDetails,statistics', id, key: YT_API_KEY }
    });
    if (!data.items?.length) return res.status(404).json({ error: 'Video not found' });
    res.json(shapeYouTubeVideo(data.items[0]));
  } catch (err) {
    res.status(500).json({ error: 'YouTube API error: ' + (err.response?.data?.error?.message || err.message) });
  }
});

// GET /api/youtube/search?q=...&pageToken=...&maxResults=...
// Search YouTube videos by keyword
app.get('/api/youtube/search', async (req, res) => {
  if (!YT_API_KEY) return res.status(400).json({ error: 'YouTube API key not configured. Add YOUTUBE_API_KEY to .env' });

  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Search query is required' });

  try {
    const { data } = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        part: 'snippet',
        q,
        type: 'video',
        maxResults: Math.min(parseInt(req.query.maxResults) || 24, 50),
        pageToken: req.query.pageToken || undefined,
        videoDuration: req.query.shorts === '1' ? 'short' : undefined,
        safeSearch: 'strict',
        videoEmbeddable: 'true',
        key: YT_API_KEY
      }
    });
        let items = (data.items || []).map(shapeYouTubeVideo);
    // Enrich search results with view/like counts via separate API call
    if (items.length) {
      const ids = items.map(i => i.youtubeId).join(',');
      try {
        const { data: statsData } = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
          params: { part: 'statistics,contentDetails', id: ids, key: YT_API_KEY }
        });
        const statsMap = {};
        (statsData.items || []).forEach(si => {
          statsMap[si.id] = { statistics: si.statistics, contentDetails: si.contentDetails };
        });
        items.forEach(item => {
          const extra = statsMap[item.youtubeId];
          if (extra) {
            const vc = parseInt(extra.statistics?.viewCount || 0);
            item.views = formatViews(vc);
            item.likeCount = parseInt(extra.statistics?.likeCount || 0);
            item.commentCount = parseInt(extra.statistics?.commentCount || 0);
            const dur = extra.contentDetails?.duration || 'PT0S';
            const dm = dur.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
            const h = parseInt(dm?.[1] || 0), m = parseInt(dm?.[2] || 0), s = parseInt(dm?.[3] || 0);
            const ts = h*3600 + m*60 + s;
            if (h > 0) item.duration = `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
            else item.duration = `${m}:${String(s).padStart(2,'0')}`;
            item.isShort = ts <= 60 && ts > 0;
            item._ageRestricted = extra.contentDetails?.contentRating?.ytRating === 'ytAgeRestricted';
          }
        });
      } catch (_) {}
    }
    // Filter unsafe content
    items = items.filter(v => !v._ageRestricted && !BLOCKED.some(w => ((v.title||'')+' '+(v.channel||'')).toLowerCase().includes(w)));
    res.json({ items, nextPageToken: data.nextPageToken || null, totalResults: data.pageInfo?.totalResults || 0 });
  } catch (err) {
    res.status(500).json({ error: 'YouTube search failed: ' + (err.response?.data?.error?.message || err.message) });
  }
});

// GET /api/youtube/trending
// Get the most popular YouTube videos in a region
app.get('/api/youtube/trending', async (req, res) => {
  if (!YT_API_KEY) return res.status(400).json({ error: 'YouTube API key not configured. Add YOUTUBE_API_KEY to .env' });

  try {
    const { data } = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: {
        part: 'snippet,contentDetails,statistics',
        chart: 'mostPopular',
        maxResults: Math.min(parseInt(req.query.maxResults) || 24, 50),
        regionCode: req.query.region || 'US',
        key: YT_API_KEY
      }
    });
    const items = (data.items || []).filter(isSafeVideo).map(shapeYouTubeVideo);
    res.json({ items, nextPageToken: null, totalResults: items.length });
  } catch (err) {
    res.status(500).json({ error: 'YouTube trending failed: ' + (err.response?.data?.error?.message || err.message) });
  }
});

// ============================================================
// VIDEO DOWNLOAD ENDPOINTS — uses yt-dlp to download YouTube videos
// ============================================================

// GET /api/youtube/formats/:id
// List available formats (qualities) for a YouTube video
app.get('/api/youtube/formats/:id', async (req, res) => {
  const videoId = req.params.id;
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return res.status(400).json({ error: 'Invalid video ID' });
  }

  try {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    // Run yt-dlp --dump-json to get format info
    const proc = spawn(YT_DLP, ['--dump-json', '--js-runtimes', `node:${NODE_PATH}`, url]);

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', d => { stdout += d.toString(); });
    proc.stderr.on('data', d => { stderr += d.toString(); });

    proc.on('close', code => {
      if (code !== 0) {
        return res.status(500).json({ error: 'yt-dlp failed', details: stderr.slice(0, 500) });
      }
      try {
        const info = JSON.parse(stdout);
        const seen = new Set();
        const formatGroups = [];
        // Filter for useful formats (mp4, webm, m4a) and sort by quality
        const candidates = (info.formats || [])
          .filter(f => f.ext === 'mp4' || f.ext === 'm4a' || f.ext === 'webm')
          .sort((a, b) => {
            const aCombined = (a.vcodec || 'none') !== 'none' && (a.acodec || 'none') !== 'none' ? 1 : 0;
            const bCombined = (b.vcodec || 'none') !== 'none' && (b.acodec || 'none') !== 'none' ? 1 : 0;
            const aSize = a.filesize || a.filesize_approx || 0;
            const bSize = b.filesize || b.filesize_approx || 0;
            if (bCombined !== aCombined) return bCombined - aCombined;
            if (bSize !== aSize) return bSize - aSize;
            return (b.height || 0) - (a.height || 0);
          });

        // Build format list (deduplicate by label)
        for (const f of candidates) {
          const label = f.height ? `${f.height}p` : (f.acodec !== 'none' && f.vcodec === 'none' ? 'Audio only' : null);
          if (!label || seen.has(label)) continue;
          seen.add(label);
          formatGroups.push({
            formatId: f.format_id,
            label,
            ext: f.ext,
            height: f.height,
            filesize: f.filesize || f.filesize_approx || 0,
            hasVideo: (f.vcodec || 'none') !== 'none',
            hasAudio: (f.acodec || 'none') !== 'none',
            formatNote: f.format_note || ''
          });
        }

        // Add "Audio only" option if not already present
        if (!seen.has('Audio only')) {
          const audioFmts = (info.formats || []).filter(f => (f.vcodec || 'none') === 'none' && (f.acodec || 'none') !== 'none');
          const bestAudio = audioFmts.sort((a, b) => (b.tbr || 0) - (a.tbr || 0))[0];
          if (bestAudio) {
            formatGroups.push({
              formatId: bestAudio.format_id,
              label: 'Audio only',
              ext: bestAudio.ext || 'm4a',
              height: 0,
              filesize: bestAudio.filesize || bestAudio.filesize_approx || 0,
              hasVideo: false,
              hasAudio: true,
              formatNote: bestAudio.format_note || ''
            });
          }
        }

        res.json({ formats: formatGroups, title: info.title || 'Video', duration: info.duration || 0 });
      } catch (e) {
        res.status(500).json({ error: 'Failed to parse video info' });
      }
    });

    proc.on('error', err => {
      res.status(500).json({ error: 'Failed to start yt-dlp: ' + err.message });
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/youtube/download/:id?format=...
// Stream the actual video file to the browser (triggers download)
app.get('/api/youtube/download/:id', async (req, res) => {
  const videoId = req.params.id;
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return res.status(400).json({ error: 'Invalid video ID' });
  }

  const formatId = ['best[ext=mp4]', 'best', 'worst', 'bestaudio', 'worstaudio', 'bestvideo', 'worstvideo', 'bestvideo[ext=mp4]', 'bestaudio[ext=m4a]'].includes(req.query.format) ? req.query.format : 'best[ext=mp4]';
  const filename = req.query.title
    ? req.query.title.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 100) + '.mp4'
    : `${videoId}.mp4`;
  const fileSize = parseInt(req.query.size) || 0;
  const url = `https://www.youtube.com/watch?v=${videoId}`;

  const concurrency = Math.min(Math.max(parseInt(req.query.concurrent) || 5, 1), 10);
  // Run yt-dlp to download and pipe the output to the response
  const proc = spawn(YT_DLP, ['-f', formatId, '--concurrent-fragments', String(concurrency), '--js-runtimes', `node:${NODE_PATH}`, '--no-progress', '-o', '-', url]);

  let responded = false;

  const onFirstChunk = chunk => {
    if (responded) return;
    responded = true;
    proc.stdout.removeListener('data', onFirstChunk);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-cache');
    if (fileSize > 0) res.setHeader('Content-Length', fileSize);
    res.writeHead(200);
    res.write(chunk);
    proc.stdout.pipe(res);
  };

  proc.stdout.on('data', onFirstChunk);
  proc.stderr.on('data', d => {});

  // Timeout after 30 seconds if no data received
  const failTimer = setTimeout(() => {
    if (!responded) {
      responded = true;
      proc.kill();
      res.status(504).json({ error: 'Download timed out' });
    }
  }, 30000);

  proc.on('error', err => {
    clearTimeout(failTimer);
    if (!responded) {
      responded = true;
      res.status(500).json({ error: 'Download failed: ' + err.message });
    }
  });

  proc.on('close', code => {
    clearTimeout(failTimer);
    if (!responded) {
      responded = true;
      if (code !== 0) {
        res.status(500).json({ error: 'yt-dlp failed with code ' + code });
      } else {
        res.status(502).json({ error: 'No data received' });
      }
    }
  });

  req.on('close', () => { proc.kill(); });
});

// GET /api/download/mock/:id
// Generate a placeholder video (colored screen + silence) for testing
app.get('/api/download/mock/:id', (req, res) => {
  const videoId = parseInt(req.params.id);
  const videos = db.listVideos();
  const video = videos.find(v => v.id === videoId);
  const title = video ? video.title.replace(/[^a-zA-Z0-9]/g, '_') : 'video';

  const quality = parseInt(req.query.quality) || 720;
  const w = quality >= 1080 ? 1920 : quality >= 720 ? 1280 : 640;
  const h = quality;

  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Disposition', `attachment; filename="${title}.mp4"`);
  res.setHeader('Cache-Control', 'no-cache');

  // Use ffmpeg to generate a 15-second test video
  const proc = spawn('ffmpeg', [
    '-f', 'lavfi',
    '-i', `color=c=#1a1a2e:s=${w}x${h}:d=15:r=30`,
    '-f', 'lavfi',
    '-i', `anullsrc=r=44100:cl=stereo`,
    '-shortest',
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '28',
    '-c:a', 'aac',
    '-movflags', 'frag_keyframe+empty_moov',
    '-f', 'mp4',
    'pipe:1'
  ], { stdio: ['ignore', 'pipe', 'ignore'] });

  proc.stdout.pipe(res);

  proc.on('error', err => {
    if (!res.headersSent) res.status(500).json({ error: err.message });
  });

  req.on('close', () => { proc.kill(); });
});

// ============================================================
// CHATBOT ENDPOINT
// ============================================================

const FAQ = [
  { keywords: ['how to download', 'download video', 'save video'], answer: 'To download a video, click the three-dot menu on any video card and select "Download Video", or click the Download button in the video player. Choose your preferred quality and the download will start.' },
  { keywords: ['how to search', 'search video', 'find video'], answer: 'Type your search query in the search bar at the top of the page and press Enter. You can also paste a YouTube URL to play it directly.' },
  { keywords: ['how to like', 'like video', 'like'], answer: 'Click the thumbs-up button below the video player to like a video. Click it again to unlike.' },
  { keywords: ['how to comment', 'add comment', 'leave comment'], answer: 'Open a video, scroll down to the comments section, type your comment in the "Add a comment..." box, and click "Comment".' },
  { keywords: ['how to subscribe', 'subscribe channel', 'subscribe'], answer: 'Click the "Subscribe" button next to a channel name in the video player to subscribe.' },
  { keywords: ['how to save', 'save playlist', 'save video'], answer: 'Click the "Save" button (bookmark icon) below the video player to save a video to your playlist. Click the three-dot menu on a card and select "Save to Playlist".' },
  { keywords: ['how to share', 'share video', 'share link'], answer: 'Click the "Share" button below the video player or use the three-dot menu on any video card to copy the video link.' },
  { keywords: ['how to download', 'download quality', 'choose quality'], answer: 'When you click Download, a modal appears with available qualities (e.g., 1080p, 720p, 480p, Audio only). Select your preferred option to start downloading.' },
  { keywords: ['what is ytube', 'about', 'what can', 'help'], answer: 'YTube is a YouTube client that lets you search, watch, download, and organize YouTube videos. Use the sidebar to navigate: Home (trending feed), Downloads (saved videos), and Explore categories like Music, Gaming, News, and more.' },
  { keywords: ['trending', 'popular', 'trending videos'], answer: 'The Home page shows trending YouTube videos. You can also filter by category using the chips bar (Music, Gaming, News, etc.).' },
  { keywords: ['audio mode', 'audio only', 'listen', 'music only'], answer: 'Click the "Audio" button in the video player to switch to audio-only mode. This hides the video and shows an animated audio visualizer.' },
  { keywords: ['how to go back', 'back to home', 'go home'], answer: 'Click the "Back to Home" button in the video player, click the YTube logo in the top-left, or use the Home link in the sidebar.' },
  { keywords: ['voice search', 'voice', 'mic', 'microphone'], answer: 'Click the microphone button next to the search bar to search using your voice. Speak your search query clearly.' },
  { keywords: ['history', 'watch history'], answer: 'YTube does not currently track watch history. This feature is planned for a future update.' },
  { keywords: ['notifications', 'bell', 'alerts'], answer: 'The notification bell icon in the top bar shows a red dot for new notifications. Notification features are coming soon.' },
];

function getFaqAnswer(message) {
  const lower = message.toLowerCase();
  for (const faq of FAQ) {
    if (faq.keywords.some(k => lower.includes(k))) {
      return faq.answer;
    }
  }
  return null;
}

// POST /api/chat
// Body: { message: string }
// Returns: { reply: string, action?: { type: 'play', videoId: string } | { type: 'search', query: string } | { type: 'navigate', view: string } }
app.post('/api/chat', async (req, res) => {
  const message = (req.body && req.body.message || '').trim();
  if (!message) return res.json({ reply: 'Hi! I can help you find and play videos, or answer questions about YTube. Try saying "play" followed by a video name, or ask me how to use a feature.' });

  const lower = message.toLowerCase();

  // Check for download commands
  const downloadMatch = lower.match(/^(download|save|get)\s+(.+)/);
  if (downloadMatch) {
    const query = downloadMatch[2].trim();
    if (!query) return res.json({ reply: 'What video would you like to download? Try saying "download never gonna give you up".' });
    return res.json({
      reply: `Searching for "${query}" to download...`,
      action: { type: 'download', query }
    });
  }

  // Check for play/watch commands
  const playMatch = lower.match(/^(play|watch|show me|find|search for)\s+(.+)/);
  if (playMatch) {
    const query = playMatch[2].trim();
    if (!query) return res.json({ reply: 'What video would you like to watch? Try saying "play never gonna give you up".' });
    return res.json({
      reply: `Searching for "${query}"...`,
      action: { type: 'search', query }
    });
  }

  // Check for video by URL
  const urlMatch = lower.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  if (urlMatch) {
    const videoId = urlMatch[1];
    return res.json({
      reply: 'Loading that YouTube video now...',
      action: { type: 'play', videoId }
    });
  }

  // Check for navigation commands
  const navMap = {
    'go home': 'home', 'home': 'home', 'go to home': 'home', 'show home': 'home',
    'go to downloads': 'downloads', 'show downloads': 'downloads', 'downloads': 'downloads',
    'go to search': 'search', 'show search': 'search',
    'trending': 'home', 'show trending': 'home',
  };
  for (const [phrase, view] of Object.entries(navMap)) {
    if (lower.includes(phrase)) {
      const viewNames = { home: 'Home', downloads: 'Downloads', search: 'Search' };
      return res.json({
        reply: `Navigating to ${viewNames[view] || view}...`,
        action: { type: 'navigate', view }
      });
    }
  }

  // Check FAQ
  const faqAnswer = getFaqAnswer(message);
  if (faqAnswer) {
    return res.json({ reply: faqAnswer });
  }

  // Fallback: search YouTube
  if (lower.includes('?') || lower.includes('what') || lower.includes('how') || lower.includes('who') || lower.includes('why') || lower.includes('when') || lower.includes('where')) {
    return res.json({
      reply: `I'm not sure about that. Try asking me about YTube features (like "how to download" or "how to search"), or say "play [video name]" to watch something!`,
    });
  }

  // Default: treat as a search
  return res.json({
    reply: `Searching YouTube for "${message}"...`,
    action: { type: 'search', query: message }
  });
});

// ============================================================
// FALLBACK — serve index.html for any non-API route
// ============================================================
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

// ============================================================
// START THE SERVER
// ============================================================
app.listen(PORT, () => {
  console.log(`YouTube clone backend running at http://localhost:${PORT}`);
});
