# YTube

A YouTube clone with real YouTube search, trending, and video downloads via yt-dlp.

## Quick start

```bash
./start.sh
```

Open http://localhost:3000

## Requirements

- **Node.js** (v18+)
- **yt-dlp** (auto-installed by start.sh)
- **Python 3** (for yt-dlp JS runtimes)

## YouTube API Key (optional)

For search and trending to work, add your free API key to `backend/.env`:

```
YOUTUBE_API_KEY=your_key_here
```

Get one at https://console.cloud.google.com/apis/library/youtube.googleapis.com

## Production

For production deployment, run with PM2:

```bash
npm install -g pm2
pm2 start backend/server.js --name ytube
```

## Structure

```
├── start.sh          ← One-click start
├── backend/
│   ├── server.js     ← Express server
│   ├── db.js         ← SQLite/mock database
│   └── .env          ← API keys
└── frontend/
    ├── index.html    ← Main page
    ├── app.js        ← Client logic
    └── style.css     ← Styles
```
