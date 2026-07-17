// ============================================================
// db.js — YTube Database Module
// ============================================================
// This module manages all the data that the backend stores:
// - Videos (title, channel, description, tags, etc.)
// - Users (liked/disliked/saved videos, subscriptions)
// - Comments on videos
//
// DATA STORAGE:
// Everything is saved to a file called "db.json" in the
// backend folder. It's a simple JSON file — no real database
// needed! The data is loaded into memory when the server starts
// and written back to the file whenever something changes.
//
// HOW IT WORKS:
// 1. load() reads db.json from disk (or creates it from seed data)
// 2. All functions modify a "state" object in memory
// 3. save() writes the state back to db.json
// ============================================================

const fs = require('fs');
const path = require('path');
// buildInitialState() creates the initial database with sample videos
const { buildInitialState } = require('./data/seed');

// Path to the database file
const DB_PATH = path.join(__dirname, 'db.json');

// The in-memory state (null until load() is called)
let state = null;

// ============================================================
// load() — Read the database from disk
// Called once when the server starts (server.js:18).
// If db.json doesn't exist, it creates one with sample data.
// ============================================================
function load() {
  if (fs.existsSync(DB_PATH)) {
    // File exists — load it
    state = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    // If the file uses the old single-user format, migrate to multi-user
    if (state.user && !state.users) {
      state.users = [{
        id: 'guest',
        username: 'guest',
        email: 'guest@example.com',
        password: '',
        likedVideos: state.user.likedVideos || [],
        dislikedVideos: state.user.dislikedVideos || [],
        savedVideos: state.user.savedVideos || [],
        subscribedChannels: state.user.subscribedChannels || []
      }];
      delete state.user;
      save();
    }
  } else {
    // File doesn't exist — create with seed data
    state = buildInitialState();
    save();
  }
  return state;
}

// ============================================================
// save() — Write the current state to db.json
// Called after every change (like, comment, subscribe, etc.)
// ============================================================
function save() {
  fs.writeFileSync(DB_PATH, JSON.stringify(state, null, 2));
}

// ============================================================
// getState() — Return the current state (load if needed)
// ============================================================
function getState() {
  if (!state) load();
  return state;
}

// ============================================================
// findVideo(id) — Find a video by its numeric ID
// ============================================================
function findVideo(id) {
  return getState().videos.find(v => v.id === Number(id));
}

// ============================================================
// getUser(userId) — Find a user by ID (or return first user)
// This app uses a simple "guest" user for simplicity.
// ============================================================
function getUser(userId) {
  if (!state.users) state.users = [];
  if (!userId) return state.users[0] || null;
  return state.users.find(u => u.id === userId) || state.users[0] || null;
}

// ============================================================
// decorateVideo(v, options) — Build the API response for a video
// Combines the raw video data with the current user's state
// (whether they liked/disliked/saved/subscribed).
// ============================================================
function decorateVideo(v, { includeComments = false, userId } = {}) {
  const user = getUser(userId);
  const isLiked = user ? user.likedVideos.includes(v.id) : false;
  const isDisliked = user ? user.dislikedVideos.includes(v.id) : false;
  const isSaved = user ? user.savedVideos.includes(v.id) : false;
  const isSubscribed = user ? user.subscribedChannels?.includes(v.channel) : false;

  const out = {
    id: v.id,
    title: v.title,
    channel: v.channel,
    avatar: v.avatar,
    subs: v.subs,
    views: v.views,
    age: v.age,
    duration: v.duration,
    watchedPct: v.watchedPct,
    thumb: v.thumb,
    desc: v.desc,
    tags: v.tags,
    live: !!v.live,
    youtubeId: v.youtubeId || '',
    likeCount: v.rawLikes + (isLiked ? 1 : 0),
    commentCount: v.commentCount,
    isLiked,
    isDisliked,
    isSaved,
    isSubscribed
  };

  if (includeComments) {
    out.comments = v.comments.map(c => ({ ...c }));
  }

  return out;
}

// ============================================================
// shuffle(arr) — Randomize array order (Fisher-Yates shuffle)
// Used so videos appear in a different order each time.
// ============================================================
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ============================================================
// listVideos(tag, userId, page, limit)
// Returns a paginated, shuffled list of videos.
// If tag is specified, only videos with that tag are returned.
// ============================================================
function listVideos(tag, userId, page = 1, limit = 12) {
  const videos = getState().videos;
  const filtered = !tag || tag === 'All'
    ? videos
    : videos.filter(v => Array.isArray(v.tags) && v.tags.includes(tag));
  const shuffled = shuffle([...filtered]);
  const total = shuffled.length;
  const start = (page - 1) * limit;
  const items = shuffled.slice(start, start + limit).map(v => decorateVideo(v, { userId }));
  return { items, total, page, hasMore: start + limit < total };
}

// ============================================================
// searchVideos(query, userId)
// Search videos by title, channel, tags, or description.
// ============================================================
function searchVideos(query, userId) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  return getState().videos
    .filter(v =>
      v.title.toLowerCase().includes(q) ||
      v.channel.toLowerCase().includes(q) ||
      (v.tags && v.tags.some(t => t.toLowerCase().includes(q))) ||
      v.desc.toLowerCase().includes(q)
    )
    .map(v => decorateVideo(v, { userId }));
}

// ============================================================
// getVideo(id, userId)
// Get a single video with full details (including comments).
// ============================================================
function getVideo(id, userId) {
  const v = findVideo(id);
  if (!v) return null;
  return decorateVideo(v, { includeComments: true, userId });
}

// ============================================================
// getUpNext(excludeId, userId)
// Returns all videos EXCEPT the current one, shuffled.
// Used for the "Up Next" sidebar in the player.
// ============================================================
function getUpNext(excludeId, userId) {
  return shuffle(getState().videos
    .filter(v => v.id !== Number(excludeId)))
    .map(v => decorateVideo(v, { userId }));
}

// ============================================================
// toggleLike(id, userId)
// If the user already liked this video, remove the like.
// If they haven't, add a like (and remove any dislike).
// ============================================================
function toggleLike(id, userId) {
  const v = findVideo(id);
  if (!v) return null;
  const user = getUser(userId);
  if (!user) return decorateVideo(v, { userId });
  const i = user.likedVideos.indexOf(v.id);

  if (i >= 0) {
    user.likedVideos.splice(i, 1);   // Remove like
  } else {
    user.likedVideos.push(v.id);      // Add like
    // If they had disliked, remove the dislike
    const di = user.dislikedVideos.indexOf(v.id);
    if (di >= 0) user.dislikedVideos.splice(di, 1);
  }
  save();
  return decorateVideo(v, { userId });
}

// ============================================================
// toggleDislike(id, userId)
// Same as toggleLike but for dislikes.
// ============================================================
function toggleDislike(id, userId) {
  const v = findVideo(id);
  if (!v) return null;
  const user = getUser(userId);
  if (!user) return decorateVideo(v, { userId });
  const i = user.dislikedVideos.indexOf(v.id);

  if (i >= 0) {
    user.dislikedVideos.splice(i, 1);
  } else {
    user.dislikedVideos.push(v.id);
    const li = user.likedVideos.indexOf(v.id);
    if (li >= 0) user.likedVideos.splice(li, 1);
  }
  save();
  return decorateVideo(v, { userId });
}

// ============================================================
// toggleSave(id, userId)
// Add or remove a video from the user's saved/playlist list.
// ============================================================
function toggleSave(id, userId) {
  const v = findVideo(id);
  if (!v) return null;
  const user = getUser(userId);
  if (!user) return decorateVideo(v, { userId });
  const i = user.savedVideos.indexOf(v.id);

  if (i >= 0) user.savedVideos.splice(i, 1);
  else user.savedVideos.push(v.id);

  save();
  return decorateVideo(v, { userId });
}

// ============================================================
// addComment(id, text, userId)
// Add a new comment to a video. The comment appears at the top
// of the comment list (newest first).
// ============================================================
function addComment(id, text, userId) {
  const v = findVideo(id);
  if (!v) return null;
  const user = getUser(userId);

  const comment = {
    id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: user ? user.username : 'Guest',
    text,
    likes: 0,
    age: 'Just now',
    isOP: false,
    voted: false,
    isUser: true
  };

  v.comments.unshift(comment);   // Add to the beginning
  v.commentCount += 1;
  save();

  return { comment, commentCount: v.commentCount };
}

// ============================================================
// voteComment(videoId, commentId, userId)
// Toggle a like on a comment. If already liked, unlike it.
// ============================================================
function voteComment(videoId, commentId, userId) {
  const v = findVideo(videoId);
  if (!v) return null;
  const c = v.comments.find(c => c.id === commentId);
  if (!c) return null;

  if (c.voted) {
    c.voted = false;
    c.likes -= 1;
  } else {
    c.voted = true;
    c.likes += 1;
  }
  save();
  return { ...c };
}

// ============================================================
// toggleSubscribe(channelName, userId)
// Subscribe or unsubscribe to a channel.
// ============================================================
function toggleSubscribe(channelName, userId) {
  const user = getUser(userId);
  if (!user) return { isSubscribed: false };
  if (!user.subscribedChannels) user.subscribedChannels = [];
  const i = user.subscribedChannels.indexOf(channelName);
  if (i >= 0) {
    user.subscribedChannels.splice(i, 1);
    save();
    return { isSubscribed: false };
  }
  user.subscribedChannels.push(channelName);
  save();
  return { isSubscribed: true };
}

// ============================================================
// EXPORTS — make these functions available to server.js
// ============================================================
module.exports = {
  load,
  listVideos,
  searchVideos,
  getVideo,
  getUpNext,
  toggleLike,
  toggleDislike,
  toggleSave,
  toggleSubscribe,
  addComment,
  voteComment,
  getUser
};
