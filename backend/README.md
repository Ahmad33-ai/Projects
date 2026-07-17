# YouTube Clone — with a real backend

A YouTube-style UI (vanilla HTML/CSS/JS) now backed by a small **Express**
server with real persistence. Likes, dislikes, saves, and
comments are stored server-side and survive a page reload or server
restart — the frontend used to fake all of this in memory.

## 📁 File Structure

```
youtube-clone/
├── frontend/
│   ├── index.html       — page structure (unchanged, minus the data.js tag)
│   ├── style.css         — unchanged
│   └── app.js            — rewritten to call the API instead of reading
│                           a static VIDEOS array
└── backend/
    ├── server.js          — Express app: serves frontend/ + the REST API
    ├── db.js              — JSON-file persistence layer (load/save/query/mutate)
    ├── data/
    │   └── seed.js         — Video catalog + comment pool (was data.js), and
    │                          the logic that builds the initial DB state
    ├── db.json             — generated on first run, holds all live data
    └── package.json
```

## 🚀 How to Run

```bash
cd backend
npm install
npm start
```

Then open **http://localhost:3000** in your browser. That's it — one
process serves both the UI (from `../frontend`) and the API, so there's
no CORS setup needed.

The first time it runs, `db.json` is created automatically and seeded
with the 16 videos and the comment pool. Delete `db.json` at any point
to reset everything back to the original seed data.

Use `npm run dev` instead of `npm start` to auto-restart the server on
file changes (uses Node's built-in `--watch`).

## 🔌 API

All endpoints are JSON over HTTP. There's a single implicit "guest" user, so likes/saves are global to whoever
is running the server, not per-visitor.

| Method | Path                                         | Description                                  |
|--------|----------------------------------------------|-----------------------------------------------|
| GET    | `/api/videos?tag=Gaming`                     | List videos, optionally filtered by tag       |
| GET    | `/api/videos/search?q=biryani`               | Search title/channel/tags/description         |
| GET    | `/api/videos/:id`                            | Full video detail + comments + status flags   |
| GET    | `/api/videos/:id/upnext`                     | All other videos, for the "Up next" sidebar    |
| POST   | `/api/videos/:id/like`                       | Toggle like (clears dislike if set)            |
| POST   | `/api/videos/:id/dislike`                    | Toggle dislike (clears like if set)            |
| POST   | `/api/videos/:id/save`                       | Toggle saved state                             |
| POST   | `/api/videos/:id/comments`                   | Add a comment — body: `{ "text": "..." }`      |
| POST   | `/api/videos/:id/comments/:commentId/vote`   | Toggle a like on a comment                     |
| POST   | `/api/channels/:channel/subscribe`           | Toggle subscription to a channel               |

Video detail responses look like:

```json
{
  "id": 5,
  "title": "Making Biryani From Scratch — The Right Way",
  "channel": "DesiKitchen",
  "likeCount": 89001,
  "isLiked": true,
  "isDisliked": false,
  "isSaved": false,
  "isSubscribed": false,
  "commentCount": 2101,
  "comments": [ { "id": "c5-0", "name": "Ahmed Khan", "text": "...", "likes": 843, "voted": true } ]
}
```

## ✅ What changed from the static version

- **Removed** `data.js` from the client — it was a static, page-reload-resets
  source of truth. Its content now lives server-side in `data/seed.js`.
- **`app.js`**   no longer mutates local `Set`s for likes/dislikes/saves.
  Every toggle is now a `POST` to the API, and the UI
  updates from the response.
- **Comments** are now real per-video, server-stored records instead of
  a shared pool resliced on every page view. New comments persist and
  bump the video's comment count for good.
- **Persistence** — a tiny JSON-file store (`db.js` + `db.json`). No
  external database to install; it's just `fs.readFileSync` /
  `fs.writeFileSync` under the hood, which is all a single-instance demo
  app like this needs.

## 🎨 Design (unchanged)
- YouTube's dark theme (`#0f0f0f` background), red accent (`#ff0000`),
  blue accent (`#3ea6ff`) for liked/active states.
- Fully responsive: desktop → tablet → mobile.

## 🛠 Customization

**Add more videos:** edit `VIDEOS` in `data/seed.js`, then delete
`db.json` so it reseeds on next boot (or merge new entries into
`db.json` directly if you want to keep existing user state).
**Change color scheme:** edit the CSS variables in the `:root` block in
`style.css`.
**Add real multi-user auth:** swap the single guest user in `db.json`
for a `users` table/map keyed by user id, and add a session/auth layer
in `server.js`.
