// ============================================================
// app.js — YTube Main Application Logic (Client-side JavaScript)
// ============================================================
// This is the HEART of the frontend. It does EVERYTHING:
// - Talks to the backend server via fetch() calls
// - Manages application state (which view, which video, etc.)
// - Renders HTML dynamically (video cards, comments, search results)
// - Handles user interactions (clicks, keyboard, voice)
// - Manages IndexedDB for offline download tracking
//
// EXECUTION FLOW:
// 1. User loads page → DOMContentLoaded fires → init() runs
// 2. init() sets up all event listeners and renders the Home view
// 3. User clicks around → event handlers call appropriate functions
// 4. Functions update state and re-render affected parts of the page
// ============================================================

// ============================================================
// SECTION 1: COLOR PALETTES
// These are used to generate consistent, deterministic colors
// for user avatars and comment avatars.
//
// "Deterministic" means: the same input always gives the same output.
// We hash the channel name or username to pick a color from the array.
// This way, each channel always has the SAME avatar color.
// ============================================================

// AVATAR_COLORS: 12 different colors used for channel avatars
// in the video grid cards. These are vibrant, distinct colors
// chosen to be easily distinguishable from each other.
const AVATAR_COLORS = [
  '#e91e63', // Pink
  '#2196f3', // Blue
  '#ff9800', // Orange
  '#9c27b0', // Purple
  '#4caf50', // Green
  '#f44336', // Red
  '#00bcd4', // Cyan
  '#ff5722', // Deep Orange
  '#3f51b5', // Indigo
  '#009688', // Teal
  '#795548', // Brown
  '#607d8b'  // Blue Grey
];

// COMMENT_COLORS: 8 colors used for comment author avatars.
// Fewer colors than AVATAR_COLORS since comments have less
// visual space and we want less variation.
const COMMENT_COLORS = [
  '#e91e63', '#2196f3', '#ff9800', '#9c27b0',
  '#4caf50', '#00bcd4', '#3f51b5', '#ff5722'
];

// ============================================================
// SECTION 2: APPLICATION STATE
// This is the BRAIN of the app. It stores everything that's
// happening right now. Any time something changes (user clicks
// a button, a video loads, etc.), we update this object.
//
// Why use a single state object instead of separate variables?
// - Easier to debug (console.log(state) shows everything)
// - Easier to reset (just reload the page)
// - Keeps related data together
// ============================================================
const state = {
  // ---- Navigation ----
  currentView: 'home',       // Which screen is showing right now?
                              // Possible values: 'home', 'player', 'search', 'shorts', 'downloads'
  previousView: 'home',       // What screen were we on before the current one?
                              // Used when exiting shorts to go back to where we were.

  // ---- Video Player ----
  currentVideo: null,         // The video object currently being played/displayed.
                              // This is set by openVideo() or loadYouTubeVideo().
                              // Contains: title, channel, views, comments, like status, etc.
  descExpanded: false,        // Is the video description expanded (showing full text)?
                              // Toggled by clicking on the description box.
  isPlaying: false,           // Is the YouTube iframe currently playing?
                              // Toggled by togglePlay().

  // ---- UI State ----
  sidebarCollapsed: false,    // Is the sidebar in icon-only mode?
                              // Toggled by the hamburger button (on desktop).
  activeChip: 'All',          // Which category chip is selected in the chips bar?
                              // Default is 'All' (shows all videos).
  searchQuery: '',            // What did the user last type in the search box?
                              // Used to remember the search term.

  // ---- Audio Only ----
  audioMode: false,           // Is audio-only mode active?
                              // In audio mode, the video is hidden and animated bars are shown.

  // ---- Infinite Scroll (Home Feed) ----
  homePage: 1,                // Current page number for pagination.
                              // Starts at 1, increments as user scrolls down.
  homeLoading: false,         // Are we currently fetching the next page of videos?
                              // Prevents multiple simultaneous fetches.
  homeHasMore: true,          // Is there another page available to load?
                              // Set to false when the server returns fewer items than requested.
  homeSource: '',             // Current data source: 'trending', 'search', or 'local'
  homeSearchQuery: '',        // Current YouTube search query for pagination
  homePageToken: null,        // YouTube API nextPageToken for pagination
};

// ============================================================
// SECTION 3: DOM REFERENCES
// These are SHORTCUTS to HTML elements. Instead of writing
// document.getElementById('sidebar') every time we need it,
// we write dom.sidebar(). This:
// - Saves typing
// - Makes code more readable
// - Centralizes element IDs (change one place instead of 50)
//
// Each property is an ARROW FUNCTION that returns the element.
// We use functions (not cached values) because elements might
// be recreated by JavaScript, and functions always get the
// current version.
// ============================================================
const dom = {
  // ---- Sidebar ----
  sidebar:         () => document.getElementById('sidebar'),
  sidebarToggle:   () => document.getElementById('sidebarToggle'),

  // ---- Views ----
  homeView:        () => document.getElementById('homeView'),
  playerView:      () => document.getElementById('playerView'),
  searchView:      () => document.getElementById('searchView'),
  shortsView:      () => document.getElementById('shortsView'),
  downloadsView:   () => document.getElementById('downloadsView'),

  // ---- Home Feed ----
  videoGrid:       () => document.getElementById('videoGrid'),
  chipsBar:        () => document.getElementById('chipsBar'),

  // ---- Search ----
  searchResultsList:() => document.getElementById('searchResultsList'),
  searchHeading:   () => document.getElementById('searchHeading'),
  searchInput:     () => document.getElementById('searchInput'),
  searchBtn:       () => document.getElementById('searchBtn'),
  searchClear:     () => document.getElementById('searchClear'),

  // ---- Player ----
  backBtn:         () => document.getElementById('backBtn'),
  logoLink:        () => document.getElementById('logoLink'),
  playerTitle:     () => document.getElementById('playerTitle'),
  playerChName:    () => document.getElementById('playerChName'),
  playerChSubs:    () => document.getElementById('playerChSubs'),
  playerChAvatar:  () => document.getElementById('playerChAvatar'),
  playerStats:     () => document.getElementById('playerStats'),
  playerDesc:      () => document.getElementById('playerDesc'),
  descToggle:      () => document.getElementById('descToggle'),
  descBox:         () => document.getElementById('descBox'),
  likeBtn:         () => document.getElementById('likeBtn'),
  likeCount:       () => document.getElementById('likeCount'),
  dislikeBtn:      () => document.getElementById('dislikeBtn'),
  saveBtn:         () => document.getElementById('saveBtn'),
  subBtn:          () => document.getElementById('subBtn'),
  videoPlaceholder:() => document.getElementById('videoPlaceholder'),
  videoThumbBg:    () => document.getElementById('videoThumbBg'),
  videoEmbedContainer:() => document.getElementById('videoEmbedContainer'),
  playBtn:         () => document.getElementById('playBtn'),
  overlayDuration: () => document.getElementById('overlayDuration'),
  mainContent:     () => document.getElementById('mainContent'),

  // ---- Comments ----
  commentCount:    () => document.getElementById('commentCount'),
  commentsSection: () => document.getElementById('commentsSection'),
  commentInput:    () => document.getElementById('commentInput'),
  commentActionsRow:() => document.getElementById('commentActionsRow'),
  commentCancel:   () => document.getElementById('commentCancel'),
  commentSubmit:   () => document.getElementById('commentSubmit'),

  // ---- Up Next ----
  upNextList:      () => document.getElementById('upNextList'),
  autoplayToggle:  () => document.getElementById('autoplayToggle'),

  // ---- Shorts ----
  shortsFeed:      () => document.getElementById('shortsFeed'),
  shortsLoading:   () => document.getElementById('shortsLoading'),

  // ---- Audio ----
  audioModeBtn:    () => document.getElementById('audioModeBtn'),
  audioVisualizer: () => document.getElementById('audioVisualizer'),
  audioTitle:      () => document.getElementById('audioTitle'),
  audioChannel:    () => document.getElementById('audioChannel'),

  // ---- Downloads ----
  downloadsGrid:   () => document.getElementById('downloadsGrid'),
  downloadsInfo:   () => document.getElementById('downloadsInfo'),
  clearDownloadsBtn:() => document.getElementById('clearDownloadsBtn'),
};

// ============================================================
// SECTION 4: INDEXEDDB DOWNLOAD MANAGER
// IndexedDB is a browser database that persists data even after
// the user closes the tab or restarts their computer.
//
// WHAT WE STORE:
// Video metadata for "downloaded" videos (actually just saved
// in the library — the real download happens server-side).
//
// WHY IndexedDB instead of localStorage?
// - IndexedDB can store much more data (hundreds of MB)
// - It supports indexes for efficient lookups
// - It's asynchronous (doesn't freeze the UI)
//
// DATABASE STRUCTURE:
// - Database name: 'yt-clone-downloads'
// - Object store (table): 'videos'
//   - Key: youtubeId (the video's unique YouTube ID)
//   - Fields: title, channel, thumb, duration, views, age, downloadedAt, status
// - Index: 'downloadedAt' (sorted descending for "newest first")
// ============================================================

// Database configuration constants
const DB_NAME = 'yt-clone-downloads';   // Name of our IndexedDB database
const DB_VERSION = 1;                    // Version number (increment to trigger upgrades)

// openDB(): Open (or create) the IndexedDB database.
// Returns a Promise that resolves with the database instance.
// If the database doesn't exist, onupgradeneeded fires to create it.
function openDB() {
  return new Promise((resolve, reject) => {
    // Request to open the database
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    // onupgradeneeded: Called when the database is first created
    // OR when DB_VERSION changes. Use this to create/modify tables.
    req.onupgradeneeded = () => {
      const db = req.result;
      // Check if the 'videos' table already exists
      if (!db.objectStoreNames.contains('videos')) {
        // Create the 'videos' table with youtubeId as the primary key
        const store = db.createObjectStore('videos', { keyPath: 'youtubeId' });
        // Create an index on 'downloadedAt' for sorting by date
        store.createIndex('downloadedAt', 'downloadedAt', { unique: false });
      }
    };

    // Success: resolve with the database object
    req.onsuccess = () => resolve(req.result);
    // Error: reject with the error
    req.onerror = () => reject(req.error);
  });
}

// saveDownload(video): Store a video's metadata in IndexedDB.
// This is called when the user clicks a quality option in the
// download modal. We save the video info so it appears in the
// Downloads view.
//
// Parameters:
//   video: an object with youtubeId, title, channel, thumb, etc.
//
// Returns: Promise that resolves when the save is complete.
async function saveDownload(video) {
  const db = await openDB();
  // Create a read-write transaction (allows both reading and writing)
  const tx = db.transaction('videos', 'readwrite');
  const store = tx.objectStore('videos');
  // Put (insert or update) the video record
  store.put({
    youtubeId: video.youtubeId || video.id,  // Primary key
    title: video.title || '',
    channel: video.channel || '',
    thumb: video.thumb || '',
    duration: video.duration || '',
    views: video.views || '',
    age: video.age || '',
    downloadedAt: Date.now(),   // Timestamp for sorting
    status: 'completed'
  });
  // Return a promise that resolves when the transaction completes
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

// removeDownload(youtubeId): Delete a video from IndexedDB.
// Called when the user clicks the X button on a download card.
//
// Parameters:
//   youtubeId: the YouTube video ID to remove
//
// Returns: Promise that resolves when deletion is complete.
async function removeDownload(youtubeId) {
  const db = await openDB();
  const tx = db.transaction('videos', 'readwrite');
  // Delete the record with the matching key
  tx.objectStore('videos').delete(youtubeId);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

// getDownload(youtubeId): Look up a single download by its YouTube ID.
// Used by isDownloaded() to check if a video is already saved.
//
// Returns: Promise that resolves with the video object or null.
async function getDownload(youtubeId) {
  const db = await openDB();
  const tx = db.transaction('videos', 'readonly');
  const req = tx.objectStore('videos').get(youtubeId);
  return new Promise((resolve) => {
    req.onsuccess = () => { db.close(); resolve(req.result || null); };
    req.onerror = () => { db.close(); resolve(null); };
  });
}

// getAllDownloads(): Return ALL saved videos, sorted newest first.
// Uses the 'downloadedAt' index in descending order ('prev').
// Used by renderDownloads() to populate the Downloads view.
//
// Returns: Promise that resolves with an array of video objects.
async function getAllDownloads() {
  const db = await openDB();
  const tx = db.transaction('videos', 'readonly');
  // Open a cursor on the 'downloadedAt' index, going backwards ('prev')
  // This gives us results sorted newest-first.
  const req = tx.objectStore('videos').index('downloadedAt').openCursor(null, 'prev');
  const results = [];
  return new Promise((resolve) => {
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        results.push(cursor.value);  // Add the current record
        cursor.continue();            // Move to the next record
      } else {
        db.close();
        resolve(results);             // No more records, return all
      }
    };
    req.onerror = () => { db.close(); resolve([]); };
  });
}

// isDownloaded(youtubeId): Check if a video exists in the downloads database.
// Used when rendering video cards to show a download badge.
//
// Returns: Promise that resolves with true or false.
async function isDownloaded(youtubeId) {
  const entry = await getDownload(youtubeId);
  return !!entry;   // Double-bang: convert to boolean (truthy → true, falsy → false)
}

// ============================================================
// SECTION 5: API HELPER
// This function is a WRAPPER around the browser's built-in fetch().
//
// WHAT IT DOES:
// - Sends HTTP requests to our backend server
// - Automatically sets JSON content type headers
// - Parses JSON responses
// - Throws an error if the server returns an error status (4xx/5xx)
//
// WHY A WRAPPER?
// - Consistent error handling in one place
// - Don't have to repeat headers for every request
// - Cleaner code (api('/videos') vs. fetch('/api/videos', {headers: ...}).then(r => r.json()))
//
// Parameters:
//   path: the API path (e.g., '/api/videos/5')
//   options: optional fetch options (method, body, etc.)
//
// Returns: Promise that resolves with parsed JSON data.
// ============================================================
async function api(path, options = {}) {
  // Send the request to our backend
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options   // Spread operator: merge any additional options
  });

  // If the response status is not OK (not 200-299), throw an error
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));  // Parse error body (or empty object)
    throw new Error(body.error || `Request failed (${res.status})`);
  }

  // Parse and return the JSON response body
  return res.json();
}

// ============================================================
// SECTION 6: UTILITY FUNCTIONS
// Small, reusable helper functions used throughout the app.
// These are PURE functions — they don't modify any external state
// and always return the same output for the same input.
// ============================================================

// getAvatarColor(str): Deterministically pick a color from AVATAR_COLORS
// based on a string (usually the channel name).
//
// How it works:
// 1. Hash the string using a simple algorithm (multiply by 31 and add char codes)
// 2. Take the absolute value (to avoid negative indices)
// 3. Use modulo to stay within array bounds
//
// This ensures "TechGuru" always gets the same color.
function getAvatarColor(str) {
  let hash = 0;
  // DJB2 hash algorithm: for each character, add its code to the hash multiplied by 31
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

// formatNumber(n): Convert a number to a human-readable string.
// Examples:
//   1234567 → "1.2M"
//   3500    → "3.5K"
//   500     → "500"
function formatNumber(n) {
  if (n >= 1_000_000) {
    return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (n >= 1_000) {
    return Math.round(n / 1000) + 'K';
  }
  return n.toString();
}

// showToast(msg): Display a brief popup notification at the bottom
// of the screen. The toast auto-fades out after 2.5 seconds.
//
// How it works:
// 1. Look for an existing toast element (.yt-toast)
// 2. If none exists, create one and add it to the page
// 3. Set the message text and add the 'show' class (triggers CSS animation)
// 4. After 2.5 seconds, remove the 'show' class (hides it)
//
// Parameters:
//   msg: the text message to display
function showToast(msg) {
  // Find existing toast or create a new one
  let toast = document.querySelector('.yt-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'yt-toast';
    document.body.appendChild(toast);
  }

  toast.textContent = msg;
  toast.classList.add('show');   // CSS transition slides it up

  // Clear any existing timer (so it doesn't hide too early)
  clearTimeout(toast._timer);
  // Set timer to hide after 2.5 seconds
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2500);
}

// scrollMainToTop(): Smooth scroll to the top of the main content area.
// Used when switching views so the user starts at the top.
function scrollMainToTop() {
  const main = dom.mainContent();
  if (main) {
    main.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// escapeHtml(str): Prevent XSS (Cross-Site Scripting) attacks.
// Converts special HTML characters into their safe HTML entity equivalents:
//   & → &amp;
//   < → &lt;
//   > → &gt;
//   " → &quot;
//
// Why is this important?
// If user-generated content (like video titles or comments) contains
// HTML tags like <script>, they could execute malicious code. Escaping
// ensures the text is displayed literally, not interpreted as HTML.
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// htmlToElement(html): Convert an HTML string into an actual DOM element.
// This is useful when we want to insert HTML and then attach event listeners.
//
// How it works:
// 1. Create a <template> element (invisible container)
// 2. Set its innerHTML to our HTML string
// 3. Return the first child element
//
// Parameters:
//   html: a string of valid HTML
// Returns: a DOM Element
function htmlToElement(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

// emptyState(msg): Generate HTML for a "nothing to show here" message.
// Used when the video grid or search results are empty.
//
// Parameters:
//   msg: the message to display (e.g., "No videos found")
// Returns: an HTML string
function emptyState(msg) {
  return `<div style="grid-column:1/-1;text-align:center;padding:60px 0;color:#aaa;font-size:16px;">${msg}</div>`;
}

// ============================================================
// SECTION 7: VIEW MANAGEMENT
// showView(viewName) controls which screen the user sees.
//
// HOW IT WORKS:
// 1. If leaving shorts, clean up (stop iframes, disconnect observer)
// 2. Hide ALL views by removing 'active' class
// 3. Show only the requested view by adding 'active' class
// 4. Update the state.currentView
// 5. Manage infinite scroll state
// 6. Update sidebar highlighting
// 7. If leaving player, clean up video embed
// 8. Scroll to top
//
// Parameters:
//   viewName: the name of the view to show ('home', 'player', etc.)
// ============================================================
function showView(viewName) {
  // ---- LEAVE SHORTS CLEANUP ----
  // When leaving shorts, we need to:
  // 1. Disconnect the IntersectionObserver to stop auto-play
  // 2. Clear all watch timers
  // 3. Remove scroll listener
  // 4. Wipe out iframes (set src to about:blank stops audio/video)
  // 5. Clear the feed content
  if (state.currentView === 'shorts' && viewName !== 'shorts') {
    if (shortsObserver) shortsObserver.disconnect();
    shortsObserver = null;

    // Clear all watch timers (prevents memory leaks)
    Object.keys(shortsWatchTimers).forEach(k => {
      clearTimeout(shortsWatchTimers[k]);
      delete shortsWatchTimers[k];
    });

    const feed = dom.shortsFeed();
    feed.removeEventListener('scroll', onShortsScroll);

    // Stop all iframes by redirecting to about:blank, then remove them
    feed.querySelectorAll('iframe').forEach(ifr => {
      ifr.src = 'about:blank';  // Stop playback
      ifr.remove();              // Remove element
    });
    feed.innerHTML = '';
    dom.shortsLoading().style.display = 'none';
  }

  // Remember the previous view (for back navigation)
  state.previousView = state.currentView;

  // ---- HIDE ALL VIEWS ----
  // Loop through every possible view ID and remove 'active' class
  ['homeView', 'playerView', 'searchView', 'shortsView', 'downloadsView'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });

  // ---- SHOW THE TARGET VIEW ----
  const target = document.getElementById(viewName + 'View');
  if (target) target.classList.add('active');
  state.currentView = viewName;

  // ---- INFINITE SCROLL MANAGEMENT ----
  // When leaving home, reset pagination (so it starts fresh next time)
  // When entering home, re-observe the sentinel for infinite scroll
  if (viewName !== 'home') {
    state.homePage = 1;
    state.homeLoading = false;
    state.homeHasMore = true;
  } else {
    feedRegionIndex++;
    observeSentinel();
  }

  scrollMainToTop();

  // ---- UPDATE SIDEBAR HIGHLIGHT ----
  document.querySelectorAll('.yt-sidebar-item').forEach(item => {
    item.classList.remove('active');
    if (item.dataset.view === viewName) item.classList.add('active');
  });

  // ---- PLAYER CLEANUP ----
  // When leaving the player view, remove the YouTube iframe and
  // show the thumbnail overlay again. This prevents the video
  // from playing in the background.
  if (viewName !== 'player') {
    const container = dom.videoEmbedContainer();
    if (container) {
      container.innerHTML = '';
      container.classList.remove('active');
    }
    const thumbBg = dom.videoThumbBg();
    const playBtn = dom.playBtn();
    const overlayInfo = dom.overlayDuration().parentElement;
    if (thumbBg) thumbBg.style.display = '';
    if (playBtn) playBtn.style.display = '';
    if (overlayInfo) overlayInfo.style.display = '';
    const viz = dom.audioVisualizer();
    if (viz) { viz.style.display = 'none'; viz.classList.remove('active'); }
    const audioBtn = dom.audioModeBtn();
    if (audioBtn) audioBtn.classList.remove('audio-active');
    state.isPlaying = false;
    state.audioMode = false;
    setPlayIcon(false);
  }
}

// ============================================================
// SECTION 8: HOME VIEW (Video Feed)
// ============================================================
// This section handles the MAIN FEED — the grid of video cards
// that the user sees when they first load the app.
//
// DATA SOURCES (tried in order):
// 1. YouTube Trending API (live popular videos)
// 2. YouTube Search API (tag-specific search)
// 3. Local database (/api/videos)
//
// This multi-source approach ensures something is shown even if
// the YouTube API key is not configured.
// ============================================================

// closeAllMenus(): Close all open dropdown menus
function closeAllMenus() {
  document.querySelectorAll('.menu-dropdown.open').forEach(m => m.classList.remove('open'));
}
// Close menus on click outside
document.addEventListener('click', closeAllMenus);

// renderId: A counter that INCREASES every time renderGrid is called.
// When an async response comes back, we check if renderId has changed.
// If it has, the response is STALE (user clicked something else)
// and we discard it. This prevents race conditions.
let renderId = 0;

// feedRegionIndex: Cycles through different YouTube region codes
// so the feed shows videos from different countries on each visit.
// Regions: US, IN, GB, CA, AU, DE, FR, BR, JP, KR
let feedRegionIndex = 0;
const FEED_REGIONS = ['US', 'IN', 'GB', 'CA', 'AU', 'DE', 'FR', 'BR', 'JP', 'KR'];

// renderGrid(tag, append): The MAIN function for populating the video feed.
//
// Parameters:
//   tag: the category to filter by ('All', 'Gaming', 'Music', etc.)
//   append: if true, add to existing content (infinite scroll);
//           if false, replace all content (chip click or first load)
//
// FLOW:
// 1. Set loading state and show spinner
// 2. Try YouTube Trending (if tag is 'All' and page is 1)
// 3. Try YouTube Search (if trending fails)
// 4. Fall back to our own database API
// 5. Check download status for each video
// 6. Generate card HTML and insert into grid
// 7. Attach click handlers to cards
// 8. Update pagination state
async function renderGrid(tag, append = false) {
  // Update active chip in state
  state.activeChip = tag;

  // Increment renderId so stale responses are discarded
  const id = ++renderId;

  const grid = dom.videoGrid();
  if (!grid) return;

  // If this is a fresh load (not append), reset pagination
  if (!append) {
    state.homeLoading = false;
    state.homePage = 1;
    state.homeHasMore = true;
    grid.innerHTML = `<div class="scroll-loading" style="padding:60px 0">Loading videos...</div>`;
  }

  // Prevent multiple simultaneous fetches
  if (state.homeLoading) return;
  state.homeLoading = true;

  // Show loading indicator at bottom for infinite scroll
  if (append) {
    grid.insertAdjacentHTML('beforeend', `<div class="scroll-loading">Loading more videos...</div>`);
  }

  // Determine which page to fetch
  const page = append ? state.homePage + 1 : 1;

  // ---- DATA SOURCE SELECTION ----
  // We try multiple sources. If one fails, we fall through to the next.
  let videos, total, hasMore;

  const q = tag === 'All' ? 'trending' : tag;

  // Randomize region for variety on every load
  const region = FEED_REGIONS[Math.floor(Math.random() * FEED_REGIONS.length)];

  if (page === 1) {
    // SOURCE 1: YouTube Trending (only for 'All' tag, page 1)
    if (tag === 'All') {
      try {
        const data = await api(`/api/youtube/trending?maxResults=18&region=${region}&_=${Date.now()}`);
        if (id !== renderId) { state.homeLoading = false; return; }
        videos = data.items || [];
        total = videos.length;
        hasMore = true;
        state.homeSource = 'search';
        state.homeSearchQuery = 'trending';
        state.homePageToken = null;
      } catch {
        videos = null;
      }
    }

    // SOURCE 2: YouTube Search (fallback for trending, or primary for tags)
    if (!videos) {
      try {
        const seed = Math.random().toString(36).slice(2, 6);
        const data = await api(`/api/youtube/search?q=${encodeURIComponent(q + ' ' + seed)}&maxResults=18&_=${Date.now()}`);
        if (id !== renderId) { state.homeLoading = false; return; }
        videos = data.items || [];
        total = videos.length;
        state.homePageToken = data.nextPageToken || null;
        hasMore = total >= 18 || !!state.homePageToken;
        state.homeSearchQuery = q;
        state.homeSource = 'search';
      } catch {
        videos = null;
      }
    }
  } else {
    // Subsequent pages — YouTube search with or without pagination token
    const sq = state.homeSearchQuery || q;
    const token = state.homePageToken;
    try {
      let url = `/api/youtube/search?q=${encodeURIComponent(sq)}&maxResults=18&_=${Date.now()}`;
      if (token) url += `&pageToken=${token}`;
      const data = await api(url);
      if (id !== renderId) { state.homeLoading = false; return; }
      videos = data.items || [];
      total = videos.length;
      state.homePageToken = data.nextPageToken || null;
      hasMore = total >= 18 || !!state.homePageToken;
    } catch {
      videos = null;
    }
  }

  // SOURCE 3: Local database (fallback)
  if (!videos) {
    try {
      const data = await api(`/api/videos?tag=${encodeURIComponent(tag)}&page=${page}&limit=12&_=${Date.now()}`);
      if (id !== renderId) { state.homeLoading = false; return; }
      if (Array.isArray(data)) {
        videos = data;
        total = data.length;
        hasMore = false;
      } else {
        videos = data.items || [];
        total = data.total || videos.length;
        hasMore = data.hasMore !== undefined ? data.hasMore : false;
      }
      state.homeSource = 'local';
    } catch (err) {
      if (!append) grid.innerHTML = emptyState("Couldn't reach the server. Is the backend running?");
      state.homeLoading = false;
      return;
    }
  }

  // Remove any loading spinners
  grid.querySelectorAll('.scroll-loading').forEach(el => el.remove());

  // Handle empty results
  if (videos.length === 0 && !append) {
    grid.innerHTML = emptyState(`No videos found for "${tag}"`);
    state.homeLoading = false;
    return;
  }

  if (videos.length === 0 && append) {
    state.homeHasMore = false;
    state.homeLoading = false;
    return;
  }

  // ---- DOWNLOAD STATUS CHECK ----
  // For each video, check if it's already saved in IndexedDB.
  // This determines whether to show a download badge.
  try {
    const dlChecks = videos.map(async (v) => {
      const ytId = v.youtubeId || v.id;
      v._downloaded = await isDownloaded(String(ytId));
    });
    await Promise.all(dlChecks);
  } catch {
    // If IndexedDB fails, assume nothing is downloaded
    videos.forEach(v => { v._downloaded = false; });
  }

  // Race condition check: if renderId changed, discard
  if (id !== renderId) { state.homeLoading = false; return; }

  // Filter out Shorts, hidden videos, and sensitive content
  const hiddenVids = new Set(JSON.parse(localStorage.getItem('yt_hidden') || '[]'));
  const blocked = ['porn','porno','pornhub','xnxx','xvideos','xxx','sex','sexy','sexual','nsfw','18+','adult','onlyfans','nude','naked','erotic','explicit','mature','+18','milf','boobs','ass','bitch','slut','whore','fuck','striptease','strip','camgirl','webcam','sex tape','horny','hentai','rule34','bdsm','kink','fetish','escort','sugar daddy','squirt','orgasm','cum','cock','dick','pussy','tits','titty','thot','nudes','leaked','only fans','myfreecams','chaturbate','stripchat','livejasmin','blowjob','handjob','deepthroat','anal','gangbang','creampie','incest','stepmom','stepdaughter','stepsister','stepbrother','taboo','rape','lolita','teen fuck','barely legal','gbh','dogging','thong','lingerie','bikini try on','try on haul','sexy dance','twerk','twerking','dildo','vibrator','buttplug','prostitute','hooker','gstring','g-string'];
  videos = videos.filter(v => {
    if (v.isShort) return false;
    if (hiddenVids.has(String(v.id || v.youtubeId || ''))) return false;
    const t = ((v.title||'')+' '+(v.channel||'')).toLowerCase();
    return !blocked.some(w => t.includes(w));
  });

  // ---- RENDER CARDS ----
  if (!append) {
    grid.innerHTML = videos.map(v => buildCard(v)).join('');
  } else {
    grid.insertAdjacentHTML('beforeend', videos.map(v => buildCard(v)).join(''));
  }

  // ---- ATTACH CLICK HANDLERS ----
  // Select only unbound cards (those without 'data-bound' attribute)
  const cards = append ? grid.querySelectorAll('.yt-card:not([data-bound])') : grid.querySelectorAll('.yt-card');
  cards.forEach(card => {
    card.setAttribute('data-bound', '');  // Mark as bound
    const ytId = card.dataset.ytid;
    if (ytId) {
      card.addEventListener('click', () => loadYouTubeVideo(ytId));
    } else {
      card.addEventListener('click', () => openVideo(parseInt(card.dataset.id)));
    }
  });

  // Three-dot menu — toggle dropdown
  grid.querySelectorAll('.card-menu-btn').forEach(container => {
    if (container.dataset.bound) return;
    container.dataset.bound = '1';
    const trigger = container.querySelector('.menu-trigger');
    const dropdown = container.querySelector('.menu-dropdown');
    if (!trigger || !dropdown) return;

    trigger.addEventListener('click', e => {
      e.stopPropagation();
      const wasOpen = dropdown.classList.contains('open');
      closeAllMenus();
      if (!wasOpen) dropdown.classList.add('open');
    });
  });

  // Menu item actions
  grid.querySelectorAll('.menu-item').forEach(item => {
    if (item.dataset.bound) return;
    item.dataset.bound = '1';
    item.addEventListener('click', async e => {
      e.stopPropagation();
      const card = item.closest('.yt-card');
      const action = item.dataset.action;
      const id = card?.dataset?.id || card?.dataset?.ytid;
      const title = card?.querySelector('.card-title')?.textContent || 'Video';

      // Find the video object from the grid data
      const findVideo = () => {
        const cards = grid.querySelectorAll('.yt-card');
        for (const c of cards) {
          const vid = c.dataset?.id || c.dataset?.ytid;
          if (vid === id) return vid;
        }
        return id;
      };

      if (action === 'save') {
        closeAllMenus();
        if (card.dataset.id) {
          try {
            const res = await fetch(`/api/videos/${id}/save`, { method: 'POST' });
            const data = await res.json();
            showToast(data.isSaved ? 'Saved ✓' : 'Removed from Saved');
          } catch {
            showToast('Failed to save');
          }
        } else {
          showToast('Save YouTube videos from the player view');
        }
      } else if (action === 'download') {
        closeAllMenus();
        if (card.dataset.ytid) {
          const ytId = card.dataset.ytid;
          try {
            const res = await fetch(`/api/youtube/formats/${ytId}`);
            const data = await res.json();
            if (data.formats?.length) {
              const best = data.formats[0];
              const dlUrl = `/api/youtube/download/${ytId}?format=${best.formatId}&title=${encodeURIComponent(title)}`;
              const a = document.createElement('a');
              a.href = dlUrl;
              a.download = title + '.mp4';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              showToast('Download started');
            } else {
              showToast('No formats available');
            }
          } catch (e) {
            showToast('Download failed: ' + e.message);
          }
        } else {
          showToast('Only YouTube videos can be downloaded');
        }
      } else if (action === 'share') {
        closeAllMenus();
        const url = card.dataset.ytid
          ? `${location.origin}?v=${card.dataset.ytid}`
          : `${location.origin}?v=${id}`;
        try {
          await navigator.clipboard.writeText(url);
          showToast('Link copied!');
        } catch {
          showToast('Share: ' + url);
        }
      } else if (action === 'hide') {
        closeAllMenus();
        const vid = card.dataset.ytid || card.dataset.id;
        if (vid) {
          let hidden = JSON.parse(localStorage.getItem('yt_hidden') || '[]');
          if (!hidden.includes(String(vid))) {
            hidden.push(String(vid));
            localStorage.setItem('yt_hidden', JSON.stringify(hidden));
          }
          card.remove();
          showToast('Video hidden');
        }
      }
    });
  });

  // Channel avatar click (not yet functional)
  grid.querySelectorAll('.card-ch-avatar').forEach(av => {
    if (av.dataset.bound) return;
    av.dataset.bound = '1';
    av.addEventListener('click', e => {
      e.stopPropagation();
      showToast(`Viewing channel: ${av.dataset.channel}`);
    });
  });

  // ---- UPDATE PAGINATION STATE ----
  state.homePage = page;
  state.homeHasMore = hasMore;
  state.homeLoading = false;

  // If there are more pages, set up the sentinel for infinite scroll
  if (state.homeHasMore) {
    observeSentinel();
  }
}

// ============================================================
// SECTION 9: INFINITE SCROLL
// IntersectionObserver watches a hidden "sentinel" element at
// the bottom of the feed. When the sentinel becomes visible
// (user scrolled near the bottom), we load more videos.
//
// How IntersectionObserver works:
// - It's a browser API that detects when an element enters/exits
//   the viewport (or a specified root area)
// - Much more efficient than scroll event listeners
// - We set rootMargin: '400px' to trigger 400px BEFORE the
//   sentinel actually comes into view (smoother loading)
// ============================================================

// The IntersectionObserver instance (null until setup)
let scrollObserver = null;

// setupInfiniteScroll(): Create the observer and start watching
function setupInfiniteScroll() {
  // Clean up any existing observer first
  teardownInfiniteScroll();

  scrollObserver = new IntersectionObserver(entries => {
    // Only trigger in home view
    if (state.currentView !== 'home') return;
    // Don't load if already loading or no more pages
    if (state.homeLoading || !state.homeHasMore) return;
    // If the sentinel is intersecting (visible), load more
    if (entries[0].isIntersecting) {
      renderGrid(state.activeChip, true);
    }
  }, {
    rootMargin: '400px'  // Trigger 400px before the sentinel is visible
  });

  observeSentinel();
}

// teardownInfiniteScroll(): Clean up the observer
function teardownInfiniteScroll() {
  if (scrollObserver) {
    scrollObserver.disconnect();
    scrollObserver = null;
  }
}

// observeSentinel(): Create (if needed) and start watching the sentinel element
function observeSentinel() {
  if (!scrollObserver) return;

  let sentinel = document.getElementById('scrollSentinel');
  if (!sentinel) {
    // Create a 1px tall invisible element at the bottom of the grid
    sentinel = document.createElement('div');
    sentinel.id = 'scrollSentinel';
    sentinel.style.height = '1px';
    dom.videoGrid()?.after(sentinel);
  }

  scrollObserver.observe(sentinel);
}

// ============================================================
// SECTION 10: VIDEO CARD BUILDER
// buildCard(v) creates the HTML for ONE video card in the grid.
//
// Each card shows:
// - Thumbnail image (with lazy loading and error fallback)
// - Duration badge (or LIVE badge)
// - Download badge (if saved locally)
// - Watch progress bar (if partially watched)
// - Channel avatar
// - Video title (escaped for security)
// - Channel name with verified checkmark
// - View count and age
// - Three-dot menu button
// ============================================================
function buildCard(v) {
  // Pick a deterministic color for the channel avatar
  const color = getAvatarColor(v.channel);

  // Show a red watched-progress bar if the video is partially watched
  const watchedBar = v.watchedPct > 0 && v.watchedPct < 100
    ? `<div class="yt-watched-bar" style="width:${v.watchedPct}%"></div>`
    : '';

  // If live, show a LIVE badge instead of the duration
  const badge = v.live
    ? `<span class="yt-live-badge">● LIVE</span>`
    : `<span class="yt-duration">${v.duration}</span>`;

  // Show a green download badge if saved in IndexedDB
  const dlBadge = v._downloaded
    ? `<span class="dl-badge">⬇</span>`
    : '';

  // YouTube videos have string IDs, local DB videos have numeric IDs
  const isYT = typeof v.id === 'string';
  const dataAttrs = isYT
    ? `data-ytid="${v.id}"`
    : `data-id="${v.id}"`;

  // Return the complete card HTML
  return `
    <div class="yt-card" ${dataAttrs}>
      <!-- Thumbnail image with lazy loading -->
      <img
        src="${v.thumb}"
        alt="${escapeHtml(v.title)}"
        loading="lazy"
        onerror="this.style.display='none'"
      />
      ${badge}
      ${dlBadge}
      ${watchedBar}
      <!-- Card metadata below the thumbnail -->
      <div class="yt-card-meta">
        <!-- Channel avatar (circular) -->
        <div class="card-ch-avatar" style="background:${color}" data-channel="${escapeHtml(v.channel)}">${v.avatar}</div>
        <div class="yt-card-info">
          <!-- Video title (2-line clamp) -->
          <div class="card-title">${escapeHtml(v.title)}</div>
          <!-- Channel name + verified checkmark -->
          <div class="card-channel">
            ${escapeHtml(v.channel)}
            <svg class="verified-icon" viewBox="0 0 24 24"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>
          </div>
          <!-- View count and upload age -->
          <div class="card-stats">${v.views} · ${v.age}</div>
        </div>
        <!-- Three-dot menu -->
        <div class="card-menu-btn">
          <button class="menu-trigger" aria-label="More options">
            <svg viewBox="0 0 24 24"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
          </button>
          <div class="menu-dropdown">
            <div class="menu-item" data-action="save">Save to Playlist</div>
            <div class="menu-item" data-action="download">Download Video</div>
            <div class="menu-item" data-action="share">Share</div>
            <div class="menu-item menu-sep"></div>
            <div class="menu-item menu-remove" data-action="hide">Not interested · Hide</div>
          </div>
        </div>
      </div>
    </div>`;
}

// ============================================================
// SECTION 11: YOUTUBE ID EXTRACTION
// extractYouTubeId(str) takes ANY string and tries to find a
// YouTube video ID in it. The ID is always exactly 11 characters
// and can contain letters, numbers, underscores, and hyphens.
//
// Supported formats:
// - Raw ID: "dQw4w9WgXcQ"
// - Watch URL: "https://youtube.com/watch?v=dQw4w9WgXcQ"
// - Short URL: "https://youtu.be/dQw4w9WgXcQ"
// - Embed URL: "https://youtube.com/embed/dQw4w9WgXcQ"
// - Shorts URL: "https://youtube.com/shorts/dQw4w9WgXcQ"
// - With extra params: "https://youtube.com/watch?v=dQw4w9WgXcQ&t=30"
//
// Returns: the 11-char ID, or null if not found.
// ============================================================
function extractYouTubeId(str) {
  if (!str) return null;

  // If it's already a pure 11-character ID, return it directly
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;

  // Try matching against various YouTube URL patterns
  const patterns = [
    // Standard watch URL, short URL, embed URL, or shorts URL
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    // Watch URL with query params before v=
    /youtube\.com\/watch\?.*[&?]v=([a-zA-Z0-9_-]{11})/
  ];

  for (const p of patterns) {
    const m = str.match(p);
    if (m) return m[1];  // First capture group is the ID
  }

  return null;
}

// ============================================================
// SECTION 12: SEARCH
// The search functionality handles two scenarios:
// 1. User pastes a YouTube URL → load that video directly
// 2. User types keywords → search YouTube via the backend
// ============================================================

// performSearch(query): The main search entry point.
// Called when the user presses Enter or clicks the search button.
async function performSearch(query) {
  state.searchQuery = query.trim();
  if (!state.searchQuery) return;

  // Check if the query is a YouTube URL (e.g., someone pasted a link)
  const ytId = extractYouTubeId(state.searchQuery);
  if (ytId && state.searchQuery.includes('youtube.com') ||
      ytId && state.searchQuery.includes('youtu.be')) {
    showToast('Loading video...');
    loadYouTubeVideo(ytId);
    return;
  }

  // Otherwise, do a YouTube search
  await performYouTubeSearch(state.searchQuery);
}

// performYouTubeSearch(query): Search YouTube via the backend proxy.
// The backend calls the YouTube Data API and returns results.
async function performYouTubeSearch(query) {
  // Show search heading
  dom.searchHeading().textContent = `Searching YouTube for "${query}"...`;
  const list = dom.searchResultsList();
  list.innerHTML = `<div style="text-align:center;padding:60px 0;color:#aaa;font-size:16px;">Searching...</div>`;
  showView('search');

  let data;
  try {
    data = await api(`/api/youtube/search?q=${encodeURIComponent(query)}`);
  } catch (err) {
    list.innerHTML = `<div style="text-align:center;padding:60px 0;color:#aaa;font-size:16px;">${err.message}</div>`;
    return;
  }

  const items = data.items || [];
  dom.searchHeading().textContent =
    items.length > 0
      ? `About ${data.totalResults.toLocaleString()} YouTube results for "${query}"`
      : `No YouTube results for "${query}"`;

  if (items.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:60px 0;color:#aaa;font-size:16px;">Try different keywords</div>`;
  } else {
    list.innerHTML = items.map(v => buildYouTubeSearchResult(v)).join('');
    list.querySelectorAll('.search-result-item').forEach(item => {
      item.addEventListener('click', () => loadYouTubeVideo(item.dataset.ytid));
    });
  }
}

// buildYouTubeSearchResult(v): Creates HTML for a search result item.
// Layout: thumbnail (left) + title/stats/channel (right)
function buildYouTubeSearchResult(v) {
  const color = getAvatarColor(v.channel);
  return `
    <div class="search-result-item" data-ytid="${v.youtubeId}">
      <div class="search-result-thumb">
        <img src="${v.thumb}" alt="${escapeHtml(v.title)}" loading="lazy" onerror="this.style.display='none'"/>
        <span class="yt-duration">${v.duration}</span>
        ${v.isShort ? '<span class="yt-live-badge" style="background:#333">SHORT</span>' : ''}
      </div>
      <div class="search-result-info">
        <div class="search-result-title">${escapeHtml(v.title)}</div>
        <div class="search-result-stats">${v.views} · ${v.age}</div>
        <div class="search-result-ch">
          <div class="card-ch-avatar" style="background:${color};width:24px;height:24px;font-size:10px">${v.avatar}</div>
          <span class="search-result-ch-name">${escapeHtml(v.channel)}</span>
        </div>
      </div>
    </div>`;
}

// buildSearchResult(v): (Unused) For local database search results.
function buildSearchResult(v) {
  const color = getAvatarColor(v.channel);
  return `
    <div class="search-result-item" data-id="${v.id}">
      <div class="search-result-thumb">
        <img src="${v.thumb}" alt="${escapeHtml(v.title)}" loading="lazy" onerror="this.style.display='none'"/>
        <span class="yt-duration">${v.duration}</span>
      </div>
      <div class="search-result-info">
        <div class="search-result-title">${escapeHtml(v.title)}</div>
        <div class="search-result-stats">${v.views} · ${v.age}</div>
        <div class="search-result-ch">
          <div class="card-ch-avatar" style="background:${color};width:24px;height:24px;font-size:10px">${v.avatar}</div>
          <span class="search-result-ch-name">${escapeHtml(v.channel)}</span>
        </div>
      </div>
    </div>`;
}

// ============================================================
// SECTION 13: VIDEO PLAYER
// openVideo(id) loads a local video (from our database) into
// the player view. It fetches the video details and up-next
// suggestions from the backend, then fills in all the UI fields.
// ============================================================
async function openVideo(id) {
  let v, upNext;
  try {
    // Fetch video details and up-next suggestions in parallel
    [v, upNext] = await Promise.all([
      api(`/api/videos/${id}`),
      api(`/api/videos/${id}/upnext`)
    ]);
  } catch (err) {
    showToast("Couldn't load that video");
    return;
  }

  // Store current video in state for button interactions
  state.currentVideo = v;
  state.descExpanded = false;
  state.isPlaying = false;

  // Reset the download button to default state
  resetDownloadPill();

  // ---- POPULATE PLAYER UI ----
  dom.playerTitle().textContent = v.title;
  dom.playerChName().textContent = v.channel;
  dom.playerChSubs().textContent = v.subs;
  dom.overlayDuration().textContent = v.duration;

  const avatar = dom.playerChAvatar();
  avatar.textContent = v.avatar;
  avatar.style.background = getAvatarColor(v.channel);

  dom.playerStats().textContent = `${v.views}  ·  ${v.age}`;
  const descEl = dom.playerDesc();
  descEl.textContent = v.desc;
  descEl.classList.remove('expanded');
  dom.descToggle().textContent = 'Show more';

  // Set thumbnail background
  dom.videoThumbBg().style.backgroundImage = `url(${v.thumb})`;
  dom.videoEmbedContainer().innerHTML = '';
  dom.videoEmbedContainer().classList.remove('active');
  dom.videoThumbBg().style.display = '';
  dom.playBtn().style.display = '';
  dom.overlayDuration().parentElement.style.display = '';
  setPlayIcon(false);

  // Apply user interaction states (liked, disliked, saved, subscribed)
  applyLikeUI(v.isLiked, v.likeCount);
  applyDislikeUI(v.isDisliked);

  dom.saveBtn().classList.toggle('saved', v.isSaved);

  const subBtn = dom.subBtn();
  subBtn.textContent = v.isSubscribed ? 'Subscribed ✓' : 'Subscribe';
  subBtn.classList.toggle('subbed', v.isSubscribed);

  // Render comments
  dom.commentCount().textContent = `${v.commentCount.toLocaleString()} Comments`;
  renderComments(v.comments);

  // Render up-next suggestions
  renderUpNextList(upNext);

  // Reset comment input
  const ci = dom.commentInput();
  ci.value = '';
  dom.commentActionsRow().style.display = 'none';
  dom.commentSubmit().classList.remove('enabled');

  // Switch to player view and update URL
  showView('player');
  history.pushState({ view: 'player', id: v.id }, '', `?v=${v.id}`);
}

// applyLikeUI(isLiked, likeCount): Update the like button's visual state
function applyLikeUI(isLiked, likeCount) {
  dom.likeBtn().classList.toggle('liked', isLiked);
  dom.likeCount().textContent = formatNumber(likeCount);
}

// applyDislikeUI(isDisliked): Update the dislike button's visual state
function applyDislikeUI(isDisliked) {
  const dbtn = dom.dislikeBtn();
  dbtn.style.color = isDisliked ? '#3ea6ff' : '';
  dbtn.querySelector('svg').style.fill = isDisliked ? '#3ea6ff' : '';
}

// setPlayIcon(playing): Swap between play (triangle) and pause (two bars) icon
function setPlayIcon(playing) {
  const btn = dom.playBtn();
  if (!btn) return;
  btn.innerHTML = playing
    ? `<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>`  // Pause
    : `<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`;                    // Play
}

// ============================================================
// SECTION 14: COMMENTS
// Handles displaying, voting on, and posting comments.
// ============================================================

// renderComments(comments): Take an array of comment objects and
// generate the HTML to display them in the comments section.
function renderComments(comments) {
  const section = dom.commentsSection();
  section.innerHTML = comments.map(c => buildCommentHtml(c)).join('');
  bindCommentEvents(section);
}

// buildCommentHtml(c): Create the HTML for a single comment.
// Each comment shows:
// - Colored avatar with initials
// - Username (with @ prefix) and age
// - Comment text (escaped)
// - Like/Dislike/Reply buttons
function buildCommentHtml(c) {
  const isUser = !!c.isUser;
  const color = isUser ? '#00c853' : COMMENT_COLORS[c.name.length % COMMENT_COLORS.length];
  const initials = isUser ? 'U' : c.name.split(' ').map(w => w[0]).join('').slice(0, 2);
  const avatarStyle = `background:${color};${isUser ? 'color:#000' : ''}`;
  const displayName = isUser ? '@You' : `@${c.name.replace(' ', '')}`;
  const fill = c.voted ? '#3ea6ff' : '';
  const fadeIn = isUser ? ' style="animation: fadeIn 0.3s ease;"' : '';

  return `
    <div class="yt-comment" data-comment-id="${c.id}"${fadeIn}>
      <div class="comment-avatar" style="${avatarStyle}">${initials}</div>
      <div class="comment-body">
        <div class="comment-author ${c.isOP ? 'op-badge' : ''}">
          ${displayName} <span>${c.age}</span>
        </div>
        <div class="comment-text">${escapeHtml(c.text)}</div>
        <div class="comment-vote-row">
          <button class="comment-vote-btn vote-btn" data-comment-id="${c.id}">
            <svg viewBox="0 0 24 24" style="fill:${fill}"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 9 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>
            <span class="vote-count">${formatNumber(c.likes)}</span>
          </button>
          <button class="comment-vote-btn" aria-label="Dislike comment">
            <svg viewBox="0 0 24 24"><path d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"/></svg>
          </button>
          <button class="reply-btn">Reply</button>
        </div>
      </div>
    </div>`;
}

// bindCommentEvents(container): Attach click handlers to vote and reply buttons
function bindCommentEvents(container) {
  container.querySelectorAll('.vote-btn').forEach(btn => {
    btn.addEventListener('click', () => voteComment(btn.dataset.commentId, btn));
  });
  container.querySelectorAll('.reply-btn').forEach(btn => {
    btn.addEventListener('click', () => showToast('Reply feature coming soon'));
  });
}

// voteComment(commentId, btn): Toggle a like on a comment via the backend
async function voteComment(commentId, btn) {
  const v = state.currentVideo;
  if (!v) return;
  try {
    const updated = await api(`/api/videos/${v.id}/comments/${commentId}/vote`, { method: 'POST' });
    btn.querySelector('.vote-count').textContent = formatNumber(updated.likes);
    btn.querySelector('svg').style.fill = updated.voted ? '#3ea6ff' : '';
  } catch (err) {
    showToast("Couldn't update vote");
  }
}

// renderUpNextList(videos): Show suggested videos in the right sidebar
function renderUpNextList(videos) {
  dom.upNextList().innerHTML = videos.map(v => {
    return `
      <div class="mini-card" data-id="${v.youtubeId || v.id}">
        <div class="mini-thumb">
          <img src="${v.thumb}" alt="${escapeHtml(v.title)}" loading="lazy" onerror="this.style.display='none'"/>
          <span class="mini-dur">${v.duration}</span>
        </div>
        <div class="mini-info">
          <div class="mini-title">${escapeHtml(v.title)}</div>
          <div class="mini-ch">${escapeHtml(v.channel)}</div>
          <div class="mini-stats">${v.views} · ${v.age}</div>
        </div>
      </div>`;
  }).join('');

  dom.upNextList().querySelectorAll('.mini-card').forEach(card => {
    const id = card.dataset.id;
    const isYT = /^[a-zA-Z0-9_-]{11}$/.test(id);
    card.addEventListener('click', () => isYT ? loadYouTubeVideo(id) : openVideo(parseInt(id)));
  });
}

// ============================================================
// SECTION 15: YOUTUBE VIDEO LOADER
// loadYouTubeVideo(youtubeId) loads any YouTube video by its ID.
// Unlike openVideo() which loads from our database, this
// fetches info from YouTube's API (or uses fallback data).
// ============================================================
async function loadYouTubeVideo(youtubeId) {
  if (!youtubeId) { showToast('Invalid video ID'); return; }

  let info;
  try {
    // Try to get video info from YouTube API via our backend
    info = await api(`/api/youtube/resolve?url=${youtubeId}`);
  } catch (err) {
    // If API fails (no key, network error), use fallback with just
    // the thumbnail URL (we know the pattern: i.ytimg.com/vi/ID/hqdefault.jpg)
    info = {
      youtubeId,
      title: 'YouTube Video',
      channel: 'YouTube',
      thumb: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      duration: '',
      views: '',
      age: '',
      isShort: false,
      desc: ''
    };
  }

  // Set state
  state.currentVideo = info;
  state.descExpanded = false;
  state.isPlaying = false;
  state.audioMode = false;

  // Fill player UI
  dom.playerTitle().textContent = info.title || 'YouTube Video';
  dom.playerChName().textContent = info.channel || 'YouTube';
  dom.playerChSubs().textContent = info.subs || '';
  dom.overlayDuration().textContent = info.duration || '';

  const avatar = dom.playerChAvatar();
  avatar.textContent = info.avatar || info.channel?.slice(0,2).toUpperCase() || 'YT';
  avatar.style.background = getAvatarColor(info.channel || 'YouTube');

  dom.playerStats().textContent = info.views ? `${info.views}  ·  ${info.age}` : '';
  const descEl = dom.playerDesc();
  descEl.textContent = info.desc || 'No description available.';
  descEl.classList.remove('expanded');
  dom.descToggle().textContent = 'Show more';

  // Set thumbnail
  dom.videoThumbBg().style.backgroundImage = `url(${info.thumb})`;
  dom.videoEmbedContainer().innerHTML = '';
  dom.videoEmbedContainer().classList.remove('active');
  dom.videoThumbBg().style.display = '';
  dom.playBtn().style.display = '';
  dom.overlayDuration().parentElement.style.display = '';
  dom.audioVisualizer().style.display = 'none';
  dom.audioVisualizer().classList.remove('active');
  dom.audioModeBtn().classList.remove('audio-active');
  setPlayIcon(false);

  // Reset all interaction states (can't track likes for arbitrary YT videos)
  applyLikeUI(false, info.likeCount || 0);
  applyDislikeUI(false);
  dom.saveBtn().classList.remove('saved');
  const subBtn = dom.subBtn();
  subBtn.textContent = 'Subscribe';
  subBtn.classList.remove('subbed');
  dom.commentCount().textContent = 'Comments';
  dom.commentsSection().innerHTML = '';

  // Fetch related up-next suggestions by searching YouTube with video title keywords
  try {
    const keywords = (info.title || '')
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !['this','that','with','from','your','what','will','been','have','when','more','some','them','they','their'].includes(w.toLowerCase()))
      .slice(0, 4)
      .join(' ');
    const q = keywords || 'trending';
    const data = await api(`/api/youtube/search?q=${encodeURIComponent(q)}&maxResults=10&_=${Date.now()}`);
    let suggestions = (data.items || []).filter(v => v.youtubeId !== youtubeId);
    if (suggestions.length === 0) throw new Error('no results');
    renderUpNextList(suggestions);
  } catch {
    try {
      const data = await api(`/api/videos?limit=10&_=${Date.now()}`);
      const suggestions = Array.isArray(data) ? data : (data.items || []);
      renderUpNextList(suggestions);
    } catch {
      dom.upNextList().innerHTML = '';
    }
  }

  showView('player');
}

// ============================================================
// SECTION 16: SHORTS VIEW (Vertical Video Feed)
// ============================================================
// This section implements a TikTok/YouTube Shorts-like feed
// of vertical videos. Key features:
// - Infinite scroll (loads more as you scroll down)
// - Auto-play when a video becomes visible
// - Auto-pause when scrolling away
// - Watch time tracking (3 seconds counts as "watched")
// - Personalized recommendations based on watched terms
//
// NOTE: This feature is currently hidden (display:none in HTML)
// but the code is fully functional.
// ============================================================

// Observer for auto-play/pause based on visibility
let shortsObserver = null;

// Arrays and counters for managing the shorts feed
let shortsFeedItems = [];     // All loaded shorts so far
let shortsPage = 0;            // Current page for fetching
let shortsLoadingMore = false; // Prevent duplicate fetches
let shortsAllLoaded = false;   // No more shorts to load
let shortsWatchedTerms = [];   // Keywords extracted from watched shorts
let shortsWatchTimers = {};    // Timers for tracking watch time per video
let shortsUnmuted = {};        // Tracks which shorts the user has unmuted

// Seed queries to find shorts content on YouTube
const SHORTS_SEED_QUERIES = [
  'trending shorts',
  'viral shorts',
  'funny shorts',
  'dance shorts',
  'comedy shorts',
  'gaming shorts',
  'music shorts',
  'sports shorts',
  'animal shorts',
  'food shorts',
  'travel shorts',
  'art shorts',
];

// Random starting index for variety across sessions
let shortsQueryIndex = Math.floor(Math.random() * 12);

// shortTitleKeywords(title): Extract meaningful keywords from a
// short's title for use in personalized recommendations.
// Filters out short words (< 4 chars) and hashtags.
function shortTitleKeywords(title) {
  const words = title.toLowerCase()
    .replace(/[^a-z0-9\s#]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 3 && !w.startsWith('#'));
  return words.slice(0, 5);
}

// pickShortsQuery(): Generate a search query for the next batch
// of shorts. Uses recently watched terms to create personalized
// recommendations (e.g., if you watched cat + funny, next query
// might be "cat funny").
function pickShortsQuery() {
  const recent = shortsWatchedTerms.slice(-3);
  if (recent.length >= 2) {
    const picked = recent.sort(() => Math.random() - 0.5).slice(0, 2);
    return picked.join(' ');
  }
  const seed = SHORTS_SEED_QUERIES[shortsQueryIndex % SHORTS_SEED_QUERIES.length];
  shortsQueryIndex++;
  return recent.length ? recent[0] + ' ' + seed : seed;
}

// enterShortsView(): Switch to the shorts view and start loading content
function enterShortsView() {
  showView('shorts');
  const feed = dom.shortsFeed();

  // Clean up any previous shorts session
  if (shortsObserver) shortsObserver.disconnect();
  shortsObserver = null;
  Object.keys(shortsWatchTimers).forEach(k => {
    clearTimeout(shortsWatchTimers[k]);
    delete shortsWatchTimers[k];
  });

  feed.innerHTML = '';
  shortsPage = 0;
  shortsFeedItems = [];
  shortsAllLoaded = false;
  shortsWatchedTerms = [];
  shortsUnmuted = {};
  shortsQueryIndex = Math.floor(Math.random() * 12);
  loadShortsFeed();

  // Add scroll listener for infinite loading
  feed.addEventListener('scroll', onShortsScroll, { passive: true });

  // Back button
  const backBtn = document.getElementById('shortsBackBtn');
  if (backBtn) {
    backBtn.onclick = exitShortsView;
  }

  // Delegate clicks on action buttons
  feed.addEventListener('click', e => {
    const btn = e.target.closest('.short-action-btn');
    if (!btn) return;
    const ytid = btn.dataset.ytid || btn.closest('[data-ytid]')?.dataset.ytid;
    if (btn.classList.contains('like-short')) {
      showToast('Liked! 👍');
      const count = btn.querySelector('span');
      if (count) count.textContent = parseInt(count.textContent.replace(/[^0-9]/g,'') || '0') + 1;
    } else if (btn.title === 'Comment') {
      showToast('Comments coming soon for Shorts');
    } else if (btn.title === 'Share') {
      const url = btn.dataset.url || (ytid ? `https://youtu.be/${ytid}` : location.href);
      navigator.clipboard?.writeText(url).then(() => showToast('Link copied!')).catch(() => showToast('Share: ' + url));
    } else if (btn.classList.contains('sound-short')) {
      const item = btn.closest('.shorts-feed-item');
      const iframe = item?.querySelector('iframe');
      const yid = ytid || item?.dataset.ytid;
      if (iframe && yid) {
        const isMuted = shortsUnmuted[yid] ? false : true;
        if (isMuted) {
          shortsUnmuted[yid] = true;
          postToPlayer(iframe, 'unMute');
          setSoundIcon(btn, false);
        } else {
          delete shortsUnmuted[yid];
          postToPlayer(iframe, 'mute');
          setSoundIcon(btn, true);
        }
      }
    } else if (btn.classList.contains('download-short')) {
      const video = shortsFeedItems.find(v => v.youtubeId === ytid);
      if (video) showDownloadModal(video);
    }
  });
}

// onShortsScroll(): Check if user has scrolled near the bottom
// and load more shorts if needed.
function onShortsScroll() {
  const feed = dom.shortsFeed();
  if (feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 600) {
    loadShortsFeed();
  }
}

// loadShortsFeed(): Fetch a batch of shorts from YouTube and add
// them to the feed. Each short is embedded as a YouTube iframe.
async function loadShortsFeed() {
  if (shortsLoadingMore || shortsAllLoaded) return;
  shortsLoadingMore = true;
  dom.shortsLoading().style.display = 'block';

  try {
    const query = pickShortsQuery();
    const data = await api(`/api/youtube/search?q=${encodeURIComponent(query)}&shorts=1&maxResults=10&page=${shortsPage}`);
    const items = data.items || [];
    if (items.length === 0) {
      shortsAllLoaded = true;
      dom.shortsLoading().textContent = 'No more shorts';
      return;
    }

    const feed = dom.shortsFeed();
    items.forEach(v => {
      shortsFeedItems.push(v);
      const div = document.createElement('div');
      div.className = 'shorts-feed-item';
      div.dataset.ytid = v.youtubeId;
      div.innerHTML = `
        <iframe src="https://www.youtube.com/embed/${v.youtubeId}?autoplay=0&mute=1&controls=0&loop=1&playlist=${v.youtubeId}&playsinline=1&modestbranding=1&rel=0&enablejsapi=1" loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"></iframe>
        <div class="shorts-feed-overlay">
          <div class="shorts-feed-title">${escapeHtml(v.title)}</div>
          <div class="shorts-feed-ch">${escapeHtml(v.channel)}</div>
          <div class="shorts-feed-views">${v.views}</div>
        </div>
        <div class="shorts-actions">
          <button class="short-action-btn like-short" data-ytid="${v.youtubeId}" title="Like">
            <svg viewBox="0 0 24 24"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 9 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>
            <span>${formatNumber(v.likeCount || 0)}</span>
          </button>
          <button class="short-action-btn" title="Comment">
            <svg viewBox="0 0 24 24"><path d="M21 6h-2v9H6v2c0 .55.45 1 1 1h11l4 4V7c0-.55-.45-1-1-1zm-4 6V3c0-.55-.45-1-1-1H3c-.55 0-1 .45-1 1v14l4-4h10c.55 0 1-.45 1-1z"/></svg>
            <span>${formatNumber(v.commentCount || 0)}</span>
          </button>
          <button class="short-action-btn" title="Share" data-url="https://youtu.be/${v.youtubeId}">
            <svg viewBox="0 0 24 24"><path d="M15 5.63 20.66 12 15 18.37V15h-1c-3.96 0-7.14 1-9.75 3.09 1.04-4.68 4.11-8.33 10.75-9V5.63M14 3v6C6.22 9.73 2.57 15.33 2 21c2.47-3.11 6.13-5 12-5v6l8-9-8-9z"/></svg>
          </button>
          <button class="short-action-btn sound-short" title="Sound" data-ytid="${v.youtubeId}">
            <svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>
          </button>
          <button class="short-action-btn download-short" title="Download" data-ytid="${v.youtubeId}">
            <svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
          </button>
        </div>`;
      feed.appendChild(div);
    });

    shortsPage++;
    dom.shortsLoading().style.display = 'none';

    // Set up observer for auto-play on new items
    setupShortsObserver();
  } catch (err) {
    dom.shortsLoading().textContent = 'Failed to load shorts. ' + err.message;
  }
  shortsLoadingMore = false;
}

// postToPlayer(): Send a command to a YouTube iframe via postMessage.
// Supported commands: playVideo, pauseVideo, mute, unMute, etc.
function postToPlayer(iframe, command) {
  try {
    iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: command, args: [] }), '*');
  } catch (_) {}
}

// Sound icon paths for shorts
const SHORT_ICON_SPEAKER_ON = 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z';
const SHORT_ICON_SPEAKER_OFF = 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z';

function setSoundIcon(btn, muted) {
  const svg = btn.querySelector('svg path');
  if (svg) svg.setAttribute('d', muted ? SHORT_ICON_SPEAKER_OFF : SHORT_ICON_SPEAKER_ON);
}

// setupShortsObserver(): Use IntersectionObserver to auto-play
// shorts when they become 70% visible, and pause when scrolled away.
function setupShortsObserver() {
  if (shortsObserver) shortsObserver.disconnect();

  shortsObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const item = entry.target;
      const iframe = item.querySelector('iframe');
      const ytid = item.dataset.ytid;

      if (entry.isIntersecting) {
        item.classList.add('active');
        if (iframe && !iframe.src.includes('autoplay=1')) {
          iframe.src = `https://www.youtube.com/embed/${ytid}?autoplay=1&mute=1&controls=0&loop=1&playlist=${ytid}&playsinline=1&modestbranding=1&rel=0&enablejsapi=1`;
          // Restore unmute state if user had previously unmuted this short
          if (ytid && shortsUnmuted[ytid]) {
            setTimeout(() => {
              postToPlayer(iframe, 'unMute');
              const soundBtn = item.querySelector('.sound-short');
              if (soundBtn) setSoundIcon(soundBtn, false);
            }, 1000);
          }
        }
        if (ytid && !shortsWatchTimers[ytid]) {
          shortsWatchTimers[ytid] = setTimeout(() => {
            const video = shortsFeedItems.find(v => v.youtubeId === ytid);
            if (video) {
              const kw = shortTitleKeywords(video.title);
              const allTerms = [...shortsWatchedTerms, ...kw];
              shortsWatchedTerms = [...new Set(allTerms)].slice(-20);
            }
          }, 3000);
        }
      } else {
        item.classList.remove('active');
        if (ytid && shortsWatchTimers[ytid]) {
          clearTimeout(shortsWatchTimers[ytid]);
          delete shortsWatchTimers[ytid];
        }
        if (iframe) {
          iframe.src = `https://www.youtube.com/embed/${ytid}?autoplay=0&mute=1&controls=0&loop=1&playlist=${ytid}&playsinline=1&modestbranding=1&rel=0&enablejsapi=1`;
        }
      }
    });
  }, { threshold: 0.6 });

  // Observe all existing feed items
  document.querySelectorAll('.shorts-feed-item').forEach(item => {
    shortsObserver.observe(item);
  });
}

// exitShortsView(): Clean up and return to the previous view
function exitShortsView() {
  if (shortsObserver) shortsObserver.disconnect();
  shortsObserver = null;
  Object.keys(shortsWatchTimers).forEach(k => {
    clearTimeout(shortsWatchTimers[k]);
    delete shortsWatchTimers[k];
  });
  const feed = dom.shortsFeed();
  feed.removeEventListener('scroll', onShortsScroll);
  feed.querySelectorAll('iframe').forEach(ifr => { ifr.src = 'about:blank'; ifr.remove(); });
  feed.innerHTML = '';
  dom.shortsLoading().style.display = 'none';
  showView(state.previousView || 'home');
}

// ============================================================
// SECTION 17: DOWNLOADS VIEW
// Shows all videos the user has saved to their local library.
// Data comes from IndexedDB (browser storage).
// ============================================================

// enterDownloadsView(): Switch to downloads view and render the list
async function enterDownloadsView() {
  showView('downloads');
  await renderDownloads();
}

// renderDownloads(): Fetch all saved videos from IndexedDB and
// display them as cards in the downloads grid.
async function renderDownloads() {
  const grid = dom.downloadsGrid();
  const info = dom.downloadsInfo();
  const downloads = await getAllDownloads();

  if (downloads.length === 0) {
    grid.innerHTML = '';
    info.textContent = 'No downloaded videos yet. Click Download on any video to save it here.';
    return;
  }

  info.textContent = `${downloads.length} video${downloads.length > 1 ? 's' : ''} in your library`;
  grid.innerHTML = downloads.map(v => {
    const date = new Date(v.downloadedAt).toLocaleDateString();
    return `
      <div class="download-card" data-ytid="${v.youtubeId}">
        <div class="download-card-thumb">
          <img src="${v.thumb}" alt="${escapeHtml(v.title)}" loading="lazy" onerror="this.style.display='none'"/>
          <span class="download-card-badge">⬇ Saved</span>
          <button class="download-card-remove" data-ytid="${v.youtubeId}" title="Remove from library">✕</button>
        </div>
        <div class="download-card-info">
          <div class="download-card-title">${escapeHtml(v.title || 'Untitled')}</div>
          <div class="download-card-ch">${escapeHtml(v.channel || 'Unknown')}</div>
          <div class="download-card-date">Saved ${date}</div>
        </div>
      </div>`;
  }).join('');

  // Click to play the video
  grid.querySelectorAll('.download-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.download-card-remove')) return;
      loadYouTubeVideo(card.dataset.ytid);
    });
  });

  // Remove button (X) on each card
  grid.querySelectorAll('.download-card-remove').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.ytid;
      await removeDownload(id);
      showToast('Removed from library');
      renderDownloads();
    });
  });
}

// ============================================================
// SECTION 18: BUTTON INTERACTIONS
// These functions handle Like, Dislike, Subscribe, and Save
// button clicks. Each one:
// 1. Calls the backend API to toggle the state
// 2. Updates the UI to reflect the new state
// 3. Shows a toast notification
// ============================================================

// toggleLike(): Like or unlike the current video
async function toggleLike() {
  const v = state.currentVideo;
  if (!v) return;
  try {
    const updated = await api(`/api/videos/${v.id}/like`, { method: 'POST' });
    Object.assign(state.currentVideo, updated);
    applyLikeUI(updated.isLiked, updated.likeCount);
    applyDislikeUI(updated.isDisliked);
    showToast(updated.isLiked ? 'Added to Liked videos' : 'Like removed');
  } catch (err) {
    showToast("Couldn't update like");
  }
}

// toggleDislike(): Dislike or undislike the current video
async function toggleDislike() {
  const v = state.currentVideo;
  if (!v) return;
  try {
    const updated = await api(`/api/videos/${v.id}/dislike`, { method: 'POST' });
    Object.assign(state.currentVideo, updated);
    applyLikeUI(updated.isLiked, updated.likeCount);
    applyDislikeUI(updated.isDisliked);
    if (updated.isDisliked) showToast('Thanks for your feedback');
  } catch (err) {
    showToast("Couldn't update dislike");
  }
}

// toggleSubscribe(): Subscribe or unsubscribe to the current channel
async function toggleSubscribe() {
  const v = state.currentVideo;
  if (!v) return;
  const btn = dom.subBtn();
  try {
    const { isSubscribed } = await api(`/api/channels/${encodeURIComponent(v.channel)}/subscribe`, { method: 'POST' });
    state.currentVideo.isSubscribed = isSubscribed;
    btn.textContent = isSubscribed ? 'Subscribed ✓' : 'Subscribe';
    btn.classList.toggle('subbed', isSubscribed);
    showToast(isSubscribed ? `Subscribed to ${v.channel}` : `Unsubscribed from ${v.channel}`);
  } catch (err) {
    showToast("Couldn't update subscription");
  }
}

// toggleSave(): Save or unsave the current video to the playlist
async function toggleSave() {
  const v = state.currentVideo;
  if (!v) return;
  const btn = dom.saveBtn();
  try {
    const updated = await api(`/api/videos/${v.id}/save`, { method: 'POST' });
    state.currentVideo.isSaved = updated.isSaved;
    btn.classList.toggle('saved', updated.isSaved);
    showToast(updated.isSaved ? 'Saved to playlist' : 'Removed from saved');
  } catch (err) {
    showToast("Couldn't update saved state");
  }
}

// toggleDesc(): Expand or collapse the video description box
function toggleDesc() {
  state.descExpanded = !state.descExpanded;
  const descEl = dom.playerDesc();
  const toggle = dom.descToggle();
  descEl.classList.toggle('expanded', state.descExpanded);
  toggle.textContent = state.descExpanded ? 'Show less' : 'Show more';
}

// ============================================================
// SECTION 19: DOWNLOAD FUNCTIONALITY
// Handles the "Download" button on the player. When clicked:
// 1. Check if already downloaded (show toast if yes)
// 2. Show quality selection modal
// 3. User picks a format → start the download via backend
// ============================================================

// triggerDownload(): Entry point for the download flow
async function triggerDownload() {
  const v = state.currentVideo;
  if (!v || !v.youtubeId) {
    showToast('No video to download');
    return;
  }

  const ytId = v.youtubeId;
  const already = await isDownloaded(ytId);
  if (already) {
    showToast('Already in your library');
    enterDownloadsView();
    return;
  }

  showDownloadModal(v);
}

// formatFileSize(bytes): Convert byte count to human-readable format
function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(1) + ' GB';
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
  if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return bytes + ' B';
}

// showDownloadModal(video): Display the quality selection popup
async function showDownloadModal(video) {
  const modal = document.getElementById('downloadModal');
  const titleEl = document.getElementById('downloadModalTitle');
  const listEl = document.getElementById('downloadQualityList');
  const errorEl = document.getElementById('downloadModalError');
  const closeBtn = document.getElementById('downloadModalClose');

  titleEl.textContent = video.title;
  listEl.innerHTML = '<div class="modal-loading">Fetching available formats...</div>';
  errorEl.style.display = 'none';
  modal.style.display = 'flex';

  // Close handlers
  closeBtn.onclick = () => { modal.style.display = 'none'; };
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.style.display = 'none';
  });

  const isYouTube = typeof video.id === 'string' || video.id > 16;
  let formats;

  if (isYouTube) {
    try {
      const data = await api(`/api/youtube/formats/${video.youtubeId}`);
      formats = data.formats || [];
    } catch (err) {
      listEl.innerHTML = '';
      errorEl.textContent = 'Failed to fetch formats: ' + err.message + '. Check that yt-dlp is installed on the server.';
      errorEl.style.display = 'block';
      return;
    }
  } else {
    formats = [
      { label: '1080p', formatId: '1080', ext: 'mp4', filesize: 0 },
      { label: '720p', formatId: '720', ext: 'mp4', filesize: 0 },
      { label: '480p', formatId: '480', ext: 'mp4', filesize: 0 },
      { label: '360p', formatId: '360', ext: 'mp4', filesize: 0 }
    ];
  }

  if (formats.length === 0) {
    listEl.innerHTML = '<div class="modal-loading">No formats available</div>';
    return;
  }

  listEl.innerHTML = formats.map(f => `
    <div class="quality-option selected" data-format="${f.formatId}" data-label="${f.label}" data-ext="${f.ext}" data-filesize="${f.filesize || 0}">
      <div class="quality-info">
        <span class="quality-label">${f.label}</span>
        <span class="quality-meta">${f.ext.toUpperCase()}${f.filesize ? ' · ' + formatFileSize(f.filesize) : ''}</span>
      </div>
      <span class="quality-check">✓</span>
    </div>
  `).join('');

  listEl.querySelectorAll('.quality-option').forEach(el => {
    el.addEventListener('click', () => {
      listEl.querySelectorAll('.quality-option').forEach(o => o.classList.remove('selected'));
      el.classList.add('selected');
      const filesize = parseInt(el.dataset.filesize) || 0;
      startDownload(video, el.dataset.format, el.dataset.label, filesize, isYouTube);
      modal.style.display = 'none';
    });
  });
}

// updateDownloadProgress(pct): Update the download button appearance
function updateDownloadProgress(pct) {
  const pills = document.querySelectorAll('.action-pill');
  for (const pill of pills) {
    const txt = (pill.textContent || '').trim();
    if (txt === 'Download' || txt.startsWith('Download') || txt.includes('%') || txt === 'Saved') {
      if (pct === -2) {
        pill.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/></svg> Downloading...`;
        pill.style.color = '#3ea6ff';
        const svg = pill.querySelector('svg');
        if (svg) svg.style.fill = '#3ea6ff';
      } else if (pct === -3) {
        pill.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/></svg> Download`;
        pill.style.color = '';
        const svg = pill.querySelector('svg');
        if (svg) svg.style.fill = '';
      } else if (pct < 0) {
        pill.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/></svg> Download`;
        pill.style.color = '';
        const svg = pill.querySelector('svg');
        if (svg) svg.style.fill = '';
      } else if (pct >= 100) {
        pill.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/></svg> Downloaded`;
        pill.style.color = '#1db954';
        const svg = pill.querySelector('svg');
        if (svg) svg.style.fill = '#1db954';
      } else {
        const icon = `<svg viewBox="0 0 24 24"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/></svg>`;
        pill.innerHTML = `${icon} ${pct}%`;
        pill.style.color = '#3ea6ff';
        const svg = pill.querySelector('svg');
        if (svg) svg.style.fill = '#3ea6ff';
      }
      break;
    }
  }
}

// resetDownloadPill(): Reset the download button to default
function resetDownloadPill() {
  const pills = document.querySelectorAll('.action-pill');
  for (const pill of pills) {
    const txt = (pill.textContent || '').trim();
    if (txt === 'Download' || txt.startsWith('Download') || txt.includes('%') || txt === 'Saved') {
      pill.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/></svg> Download`;
      pill.style.color = '';
      const svg = pill.querySelector('svg');
      if (svg) svg.style.fill = '';
      break;
    }
  }
}

// startDownload(): Initiate the actual download via the backend
async function startDownload(video, formatId, label, filesize, isYouTube) {
  const ytId = video.youtubeId;
  const safeTitle = (video.title || 'video').replace(/[^a-zA-Z0-9]/g, '_').slice(0, 100);
  let downloadUrl;
  if (isYouTube) {
    downloadUrl = `/api/youtube/download/${ytId}?format=${encodeURIComponent(formatId)}&title=${encodeURIComponent(safeTitle)}&size=${filesize || 0}`;
  } else {
    downloadUrl = `/api/download/mock/${video.id}?quality=${formatId}`;
  }

  updateDownloadProgress(0);
  showToast(`Preparing ${label} download...`);

  // Create a hidden <a> tag and click it to trigger browser download
  const a = document.createElement('a');
  a.style.display = 'none';
  document.body.appendChild(a);
  a.href = downloadUrl;
  a.download = safeTitle + '.mp4';
  a.click();
  document.body.removeChild(a);

  updateDownloadProgress(-2);
}

// resetDownloadButton(): Reset the pill button's download state
function resetDownloadButton() {
  const pills = document.querySelectorAll('.action-pill');
  for (const pill of pills) {
    const txt = (pill.textContent || '').trim();
    if (txt === 'Saved' || txt.includes('%') || txt.startsWith('Download') || txt === 'Download') {
      pill.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/></svg> Download`;
      pill.style.color = '';
      const svg = pill.querySelector('svg');
      if (svg) svg.style.fill = '';
      break;
    }
  }
}

// ============================================================
// SECTION 20: AUDIO MODE
// toggleAudioMode(): Switch between normal video playback and
// audio-only mode. In audio mode, the video is hidden and an
// animated visualizer with bouncing bars is shown instead.
// ============================================================
function toggleAudioMode() {
  state.audioMode = !state.audioMode;
  const btn = dom.audioModeBtn();
  btn.classList.toggle('audio-active', state.audioMode);
  const viz = dom.audioVisualizer();

  if (state.isPlaying) {
    if (state.audioMode) {
      if (viz) { viz.style.display = 'flex'; viz.classList.add('active'); }
      const titleEl = document.getElementById('audioTitle');
      const chEl = document.getElementById('audioChannel');
      if (titleEl && state.currentVideo) titleEl.textContent = state.currentVideo.title || 'Now Playing';
      if (chEl && state.currentVideo) chEl.textContent = state.currentVideo.channel || '';
    } else {
      if (viz) { viz.style.display = 'none'; viz.classList.remove('active'); }
    }
  }
  showToast(state.audioMode ? 'Audio mode on' : 'Video mode on');
}

// ============================================================
// SECTION 21: PLAY/PAUSE TOGGLE
// togglePlay(): Start or stop video playback.
// When starting: inserts a YouTube iframe into the container.
// When stopping: removes the iframe, shows the thumbnail again.
// ============================================================
function togglePlay() {
  const v = state.currentVideo;
  if (!v || !v.youtubeId) {
    showToast('Video source not available');
    return;
  }

  const container = dom.videoEmbedContainer();
  const thumbBg = dom.videoThumbBg();
  const playBtn = dom.playBtn();
  const overlayInfo = dom.overlayDuration().parentElement;
  const viz = dom.audioVisualizer();

  if (state.isPlaying) {
    // STOP: remove iframe, restore thumbnail overlay
    container.innerHTML = '';
    container.classList.remove('active');
    thumbBg.style.display = '';
    playBtn.style.display = '';
    overlayInfo.style.display = '';
    if (viz) { viz.style.display = 'none'; viz.classList.remove('active'); }
    state.isPlaying = false;
    setPlayIcon(false);
  } else {
    // START: insert YouTube embed iframe
    const embedUrl = state.audioMode
      ? `https://www.youtube.com/embed/${v.youtubeId}?autoplay=1&enablejsapi=1`
      : `https://www.youtube.com/embed/${v.youtubeId}?autoplay=1&enablejsapi=1`;

    container.innerHTML = `<iframe src="${embedUrl}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    container.classList.add('active');
    thumbBg.style.display = 'none';
    playBtn.style.display = 'none';
    overlayInfo.style.display = 'none';

    if (state.audioMode && viz) {
      viz.style.display = 'flex';
      viz.classList.add('active');
      const titleEl = document.getElementById('audioTitle');
      const chEl = document.getElementById('audioChannel');
      if (titleEl) titleEl.textContent = v.title || 'Now Playing';
      if (chEl) chEl.textContent = v.channel || '';
    }

    state.isPlaying = true;
    setPlayIcon(true);
  }
}

// ============================================================
// SECTION 22: COMMENT INPUT HANDLING
// setupCommentInput(): Wire up the comment input field so that:
// - Focus shows the Cancel/Comment buttons
// - Typing enables/disables the Comment button
// - Cancel clears and hides the buttons
// - Submit posts the comment via the API
// ============================================================
function setupCommentInput() {
  const input = dom.commentInput();
  const actionsRow = dom.commentActionsRow();
  const submitBtn = dom.commentSubmit();
  const cancelBtn = dom.commentCancel();

  if (!input) return;

  // Show action buttons when input is focused
  input.addEventListener('focus', () => {
    actionsRow.style.display = 'flex';
  });

  // Enable submit button only when there's text
  input.addEventListener('input', () => {
    const hasText = input.value.trim().length > 0;
    submitBtn.classList.toggle('enabled', hasText);
  });

  // Cancel: clear and hide
  cancelBtn.addEventListener('click', () => {
    input.value = '';
    actionsRow.style.display = 'none';
    submitBtn.classList.remove('enabled');
    input.blur();
  });

  // Submit: post the comment
  submitBtn.addEventListener('click', () => {
    const text = input.value.trim();
    if (!text) return;
    postComment(text);
    input.value = '';
    actionsRow.style.display = 'none';
    submitBtn.classList.remove('enabled');
  });
}

// postComment(text): Send a new comment to the backend API
async function postComment(text) {
  const v = state.currentVideo;
  if (!v) return;
  try {
    const { comment, commentCount } = await api(`/api/videos/${v.id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text })
    });
    const node = htmlToElement(buildCommentHtml(comment));
    dom.commentsSection().prepend(node);
    bindCommentEvents(node);
    v.commentCount = commentCount;
    dom.commentCount().textContent = `${commentCount.toLocaleString()} Comments`;
    showToast('Comment posted');
  } catch (err) {
    showToast("Couldn't post comment");
  }
}

// ============================================================
// SECTION 23: CHIPS (Category Filter)
// setupChips(): Attach click handlers to the category chips.
// Clicking a chip:
// 1. Removes 'active' from all chips
// 2. Adds 'active' to the clicked chip
// 3. If it's the "Shorts" chip, enter shorts view
// 4. Otherwise, re-render the grid with that tag
// ============================================================
function setupChips() {
  const bar = dom.chipsBar();
  if (!bar) return;
  bar.querySelectorAll('.yt-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      bar.querySelectorAll('.yt-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      if (chip.dataset.tag === 'Shorts') {
        enterShortsView();
      } else {
        renderGrid(chip.dataset.tag);
      }
    });
  });
}

// ============================================================
// SECTION 24: SIDEBAR SETUP
// setupSidebar(): Handles hamburger toggle, sidebar navigation,
// and explore category filtering.
// ============================================================
function setupSidebar() {
  const toggle = dom.sidebarToggle();
  const sidebar = dom.sidebar();
  if (!toggle || !sidebar) return;

  // Hamburger button: collapse on desktop, overlay on mobile
  toggle.addEventListener('click', () => {
    if (window.innerWidth <= 760) {
      sidebar.classList.toggle('mobile-open');
      return;
    }
    state.sidebarCollapsed = !state.sidebarCollapsed;
    sidebar.classList.toggle('collapsed', state.sidebarCollapsed);
  });

  // Items with data-view attribute switch between views
  sidebar.querySelectorAll('.yt-sidebar-item[data-view]').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const view = item.dataset.view;
      if (view === 'home') {
        showView('home');
        renderGrid(state.activeChip);
        history.pushState({ view: 'home' }, '', '/');
      } else if (view === 'shorts') {
        enterShortsView();
      } else if (view === 'downloads') {
        enterDownloadsView();
      } else {
        showToast(`${view.charAt(0).toUpperCase() + view.slice(1)} coming soon!`);
      }
      if (window.innerWidth <= 760) sidebar.classList.remove('mobile-open');
    });
  });

  // Explore items (no data-view) filter the home grid by tag
  sidebar.querySelectorAll('.yt-sidebar-item:not([data-view])').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const label = item.querySelector('span');
      const tag = label ? label.textContent : '';
      if (tag) {
        showView('home');
        const bar = dom.chipsBar();
        if (bar) {
          bar.querySelectorAll('.yt-chip').forEach(c => c.classList.remove('active'));
          const match = [...bar.querySelectorAll('.yt-chip')].find(c => c.dataset.tag === tag);
          if (match) match.classList.add('active');
        }
        renderGrid(tag);
        history.pushState({ view: 'home' }, '', '/');
      }
      if (window.innerWidth <= 760) sidebar.classList.remove('mobile-open');
    });
  });
}

// ============================================================
// SECTION 25: KEYBOARD SHORTCUTS
// Users can navigate the app with keyboard keys:
//   / → focus the search bar
//   Esc → go back (from player or shorts)
//   K → toggle play/pause
//   L → toggle like
//   D → open downloads
// ============================================================
function setupKeyboard() {
  document.addEventListener('keydown', e => {
    // Don't intercept when typing in input fields
    if (['INPUT','TEXTAREA'].includes(e.target.tagName)) return;

    switch (e.key) {
      case '/':
        e.preventDefault();
        dom.searchInput().focus();
        break;
      case 'Escape':
        dom.searchInput().blur();
        if (state.currentView === 'shorts') {
          exitShortsView();
        } else if (state.currentView === 'player') {
          showView('home');
          renderGrid(state.activeChip);
          history.pushState({ view: 'home' }, '', '/');
        }
        break;
      case 's':
      case 'S':
        break;
      case 'd':
      case 'D':
        if (state.currentView !== 'downloads') enterDownloadsView();
        break;
      case 'k':
      case 'K':
        if (state.currentView === 'player') togglePlay();
        break;
      case 'l':
      case 'L':
        if (state.currentView === 'player') toggleLike();
        break;
    }
  });
}

// ============================================================
// SECTION 26: PLAYER BUTTON WIRING
// setupPlayerButtons(): Connect all player control buttons
// to their respective handler functions.
// ============================================================
function setupPlayerButtons() {
  // Back button → home
  dom.backBtn().addEventListener('click', () => {
    showView('home');
    renderGrid(state.activeChip);
    history.pushState({ view: 'home' }, '', '/');
  });

  // Logo click → home
  dom.logoLink().addEventListener('click', e => {
    e.preventDefault();
    showView('home');
    renderGrid(state.activeChip);
    history.pushState({ view: 'home' }, '', '/');
  });

  // Play/pause button
  dom.playBtn().addEventListener('click', togglePlay);

  // Click on video placeholder area also toggles play
  dom.videoPlaceholder().addEventListener('click', e => {
    if (e.target === dom.videoPlaceholder() || e.target === dom.videoThumbBg()) {
      togglePlay();
    }
  });

  // Like, dislike, subscribe, save
  dom.likeBtn().addEventListener('click', toggleLike);
  dom.dislikeBtn().addEventListener('click', toggleDislike);
  dom.subBtn().addEventListener('click', toggleSubscribe);
  dom.saveBtn().addEventListener('click', toggleSave);
  dom.audioModeBtn().addEventListener('click', toggleAudioMode);

  // Description toggle
  dom.descToggle().addEventListener('click', toggleDesc);
  dom.descBox().addEventListener('click', e => {
    if (e.target !== dom.descToggle()) toggleDesc();
  });

  // Action pills: Share, Download, More
  document.querySelectorAll('.action-pill').forEach(pill => {
    const text = pill.textContent.trim();
    if (text === 'Share') {
      pill.addEventListener('click', () => {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(window.location.href);
          showToast('Link copied to clipboard');
        } else {
          showToast('Share: ' + window.location.href);
        }
      });
    }
    if (text === 'Download') {
      pill.addEventListener('click', () => triggerDownload());
    }
    if (text === 'More') {
      pill.addEventListener('click', () => showToast('More options coming soon'));
    }
  });
}

// ============================================================
// SECTION 27: VOICE SEARCH
// setupVoiceSearch(): Use the Web Speech API's SpeechRecognition
// to listen for voice input and populate the search box.
//
// Browser support: Chrome, Edge, Safari (partial).
// Firefox does not support SpeechRecognition.
// ============================================================
function setupVoiceSearch() {
  const mic = document.querySelector('.yt-mic');
  if (!mic) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    mic.addEventListener('click', () => showToast('Voice search not supported in this browser'));
    return;
  }

  let recognition = null;
  let listening = false;
  let timeout = null;
  let micStream = null;

  function cleanup() {
    if (micStream) {
      micStream.getTracks().forEach(t => t.stop());
      micStream = null;
    }
    if (recognition) {
      try { recognition.stop(); } catch {}
      recognition = null;
    }
    mic.classList.remove('listening');
    listening = false;
    if (timeout) { clearTimeout(timeout); timeout = null; }
  }

  mic.addEventListener('click', async () => {
    if (listening) { cleanup(); showToast('Cancelled'); return; }

    // Request microphone permission
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      showToast('Microphone access denied');
      return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      cleanup();
      dom.searchInput().value = transcript;
      dom.searchClear().style.display = 'flex';
      dom.searchBtn().click();
    };

    recognition.onerror = (event) => {
      console.warn('Voice search error:', event.error);
      cleanup();
      const errors = {
        'no-speech': 'No speech detected — try again',
        'audio-capture': 'Microphone not available',
        'network': 'Voice search unavailable — check firewall/proxy',
        'not-allowed': 'Microphone permission denied',
        'service-not-allowed': 'Voice service not allowed'
      };
      const msg = errors[event.error] || 'Voice search failed';
      if (event.error !== 'aborted') showToast(msg);
    };

    recognition.onend = () => { cleanup(); };

    try {
      recognition.start();
      mic.classList.add('listening');
      listening = true;
      showToast('Listening...');
      timeout = setTimeout(() => {
        if (listening) { showToast('Timed out'); cleanup(); }
      }, 10000);
    } catch (err) {
      cleanup();
      showToast('Voice search unavailable: ' + err.message);
    }
  });
}

// ============================================================
// SECTION 28: SEARCH WIRING
// setupSearch(): Connect search input events (typing, pasting,
// pressing Enter, clicking search/clear buttons).
// ============================================================
function setupSearch() {
  const input = dom.searchInput();
  const btn = dom.searchBtn();
  const clear = dom.searchClear();

  function updateClear() {
    clear.style.display = input.value.trim() ? 'flex' : 'none';
  }

  // Clear button: empty the input
  clear.addEventListener('click', () => {
    input.value = '';
    input.focus();
    updateClear();
    performSearch('');
  });

  // Search button
  btn.addEventListener('click', () => {
    if (input.value.trim()) performSearch(input.value);
  });

  // Show/hide clear button as user types
  input.addEventListener('input', updateClear);

  // Enter key triggers search
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && input.value.trim()) {
      performSearch(input.value);
    }
  });

  // Auto-detect pasted YouTube URLs
  input.addEventListener('paste', () => {
    setTimeout(() => {
      const val = input.value.trim();
      if (extractYouTubeId(val)) {
        performSearch(val);
      }
      updateClear();
    }, 50);
  });
}

// ============================================================
// SECTION 29: STYLE INJECTION
// injectStyles(): Add the fadeIn keyframe animation dynamically.
// This is needed because the animation is used by comments
// and should be available at runtime.
// ============================================================
function injectStyles() {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-10px); }
      to   { opacity: 1; transform: translateY(0); }
    }
  `;
  document.head.appendChild(style);
}

// ============================================================
// SECTION 30: INITIALIZATION
// init() is the MAIN ENTRY POINT. It runs when the page loads
// (triggered by DOMContentLoaded at the bottom of this file).
//
// INITIALIZATION ORDER:
// 1. Inject CSS keyframes
// 2. Set up sidebar (hamburger + navigation)
// 3. Set up category chips
// 4. Set up search (input, button, clear)
// 5. Set up keyboard shortcuts
// 6. Set up comment input
// 7. Render the home grid (first load)
// 8. Set up infinite scroll
// 9. Set up player buttons
// 10. Set up voice search
// 11. Check URL for ?v= parameter (direct video link)
// 12. Set up browser back/forward handling
// 13. Set up misc buttons
// loadByVideoId(id): Detect if the ID is a YouTube string ID or
// a local numeric ID, then call the appropriate loader function.
function loadByVideoId(id) {
  if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    loadYouTubeVideo(id);
  } else {
    openVideo(parseInt(id));
  }
}

// ============================================================
function init() {
  injectStyles();
  setupSidebar();
  setupChips();
  setupSearch();
  setupKeyboard();
  setupCommentInput();
  renderGrid('All');
  setupInfiniteScroll();
  setupPlayerButtons();
  setupVoiceSearch();

  // Handle direct ?v=123 URLs (for sharing/bookmarking)
  const params = new URLSearchParams(location.search);
  const videoId = params.get('v');
  if (videoId) {
    loadByVideoId(videoId);
  }

  // Handle browser back/forward
  window.addEventListener('popstate', () => {
    const p = new URLSearchParams(location.search);
    const vid = p.get('v');
    if (vid) {
      loadByVideoId(vid);
    } else {
      showView('home');
      renderGrid(state.activeChip);
    }
  });

  // Clear all downloads button
  dom.clearDownloadsBtn()?.addEventListener('click', async () => {
    const downloads = await getAllDownloads();
    for (const v of downloads) await removeDownload(v.youtubeId);
    renderDownloads();
    showToast('Library cleared');
  });

  // Notification bell
  document.querySelector('.notif-btn')?.addEventListener('click', () => showToast('No new notifications'));

  // Other icon buttons (create video, etc.)
  document.querySelectorAll('.yt-icon-btn:not(.notif-btn)').forEach(btn => {
    if (!btn.classList.contains('notif-btn')) {
      btn.addEventListener('click', () => showToast('Feature coming soon'));
    }
  });

  console.log('ytube initialized. Keyboard: / = search, Esc = back, k = play/pause, l = like, s = shorts, d = downloads');
}

// ============================================================
// SECTION 31: CHATBOT
// ============================================================

function setupChatbot() {
  const btn = document.getElementById('chatbotBtn');
  const panel = document.getElementById('chatbotPanel');
  const minimizeBtn = document.getElementById('chatbotMinimize');
  const input = document.getElementById('chatbotInput');
  const sendBtn = document.getElementById('chatbotSend');
  const messages = document.getElementById('chatbotMessages');
  const micBtn = document.getElementById('chatbotMic');

  if (!btn || !panel) return;

  let isOpen = false;

  function togglePanel() {
    isOpen = !isOpen;
    panel.classList.toggle('open', isOpen);
    btn.querySelector('.chatbot-icon').style.display = isOpen ? 'none' : '';
    btn.querySelector('.chatbot-close-icon').style.display = isOpen ? '' : 'none';
    if (isOpen) {
      input.focus();
      scrollToBottom();
    }
  }

  function scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  function addMessage(text, sender) {
    const div = document.createElement('div');
    div.className = `chatbot-message ${sender}`;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    div.innerHTML = `
      <div class="msg-avatar">${sender === 'bot' ? 'YT' : 'U'}</div>
      <div class="msg-content">
        <div class="msg-text">${text}</div>
        <div class="msg-time">${time}</div>
      </div>`;
    messages.appendChild(div);
    scrollToBottom();
  }

  function showTyping() {
    const div = document.createElement('div');
    div.className = 'chatbot-message bot';
    div.id = 'chatbotTyping';
    div.innerHTML = `
      <div class="msg-avatar">YT</div>
      <div class="msg-content">
        <div class="msg-text chatbot-typing">
          <span></span><span></span><span></span>
        </div>
      </div>`;
    messages.appendChild(div);
    scrollToBottom();
  }

  function removeTyping() {
    const el = document.getElementById('chatbotTyping');
    if (el) el.remove();
  }

  function handleAction(action) {
    if (!action) return;
    if (action.type === 'play' && action.videoId) {
      loadYouTubeVideo(action.videoId);
      showView('player');
    } else if (action.type === 'search' && action.query) {
      performYouTubeSearch(action.query);
    } else if (action.type === 'download' && action.query) {
      handleDownloadAction(action.query);
    } else if (action.type === 'navigate' && action.view) {
      if (action.view === 'home') {
        showView('home');
        renderGrid(state.activeChip);
        history.pushState({ view: 'home' }, '', '/');
      } else if (action.view === 'downloads') {
        enterDownloadsView();
      } else if (action.view === 'search') {
        dom.searchInput().focus();
      }
    }
  }

  async function handleDownloadAction(query) {
    try {
      const data = await api(`/api/youtube/search?q=${encodeURIComponent(query)}&maxResults=1`);
      const items = data.items || [];
      if (items.length === 0) {
        addMessage("Couldn't find that video. Try a different name.", 'bot');
        return;
      }
      const video = items[0];
      video.id = video.id || video.youtubeId;
      state.currentVideo = video;
      loadYouTubeVideo(video.youtubeId);
      showView('player');
      addMessage(`Opening download options for "${video.title}"...`, 'bot');
      setTimeout(() => showDownloadModal(video), 1500);
    } catch (err) {
      addMessage('Failed to search for that video: ' + err.message, 'bot');
    }
  }

  async function sendMessage(message) {
    const text = message.trim();
    if (!text) return;

    addMessage(text, 'user');
    input.value = '';
    sendBtn.disabled = true;

    showTyping();

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });
      const data = await res.json();
      removeTyping();

      if (data.reply) {
        addMessage(data.reply, 'bot');
      }

      if (data.action) {
        setTimeout(() => handleAction(data.action), 500);
      }

      // Add quick reply suggestions for first messages
      if (messages.querySelectorAll('.chatbot-message').length <= 3) {
        addQuickReplies();
      }
    } catch (err) {
      removeTyping();
      addMessage('Sorry, I had trouble connecting to the server. Make sure the backend is running.', 'bot');
    }

    sendBtn.disabled = false;
  }

  function addQuickReplies() {
    const suggestions = ['Play trending music', 'Download a song', 'Show me gaming videos', 'What can you do?'];
    const div = document.createElement('div');
    div.className = 'chatbot-message bot';
    div.innerHTML = `
      <div class="msg-avatar">YT</div>
      <div class="msg-content">
        <div class="quick-replies">
          ${suggestions.map(s => `<button class="quick-reply-btn" data-text="${s.replace(/"/g, '&quot;')}">${s}</button>`).join('')}
        </div>
      </div>`;
    messages.appendChild(div);
    scrollToBottom();

    div.querySelectorAll('.quick-reply-btn').forEach(btn => {
      btn.addEventListener('click', () => sendMessage(btn.dataset.text));
    });
  }

  // Event listeners
  btn.addEventListener('click', togglePanel);
  minimizeBtn.addEventListener('click', togglePanel);

  sendBtn.addEventListener('click', () => sendMessage(input.value));
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') sendMessage(input.value);
  });
  input.addEventListener('input', () => {
    sendBtn.disabled = !input.value.trim();
  });


}

// ============================================================
// BOOT — Start the app when the DOM is fully loaded
// DOMContentLoaded fires after the HTML is parsed but before
// images/styles finish loading (faster than window.onload).
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // Wait a tick for everything else to initialize
  setTimeout(setupChatbot, 100);
});
document.addEventListener('DOMContentLoaded', init);
