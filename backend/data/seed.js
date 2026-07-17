// ============================================================
// data/seed.js — Source-of-truth catalog data + initial DB builder
// Ported from the original client-side data.js / app.js logic.
// ============================================================

const VIDEOS = [
  {
    id: 1,
    title: "I Built a PC for Under $300 — and It's Actually Good",
    channel: "TechReviews",
    avatar: "TR",
    views: "3.1M views",
    age: "2 days ago",
    duration: "18:42",
    watchedPct: 65,
    thumb: "https://picsum.photos/seed/tech1build/480/270",
    desc: "Can you build a real gaming PC for under $300 in 2025? I set out to find out — hunting deals, scrounging used parts, and testing every corner I could cut without ruining the experience. From CPU to GPU to storage, we compare value-per-dollar across every component tier and benchmark the final build against $600 and $1000 machines.\n\n🔧 Parts list in the description below.\n⏱ Timestamps:\n0:00 — Intro & Budget Challenge\n2:10 — Picking the CPU\n5:45 — GPU Options Under $120\n9:30 — Benchmarks & Gaming Tests\n14:00 — Final Verdict",
    tags: ["Tech", "Gaming"],
    rawLikes: 48000,
    commentCount: 1240,
    youtubeId: "dQw4w9WgXcQ"
  },
  {
    id: 2,
    title: "Why Your Brain Gets Bored — and How to Fix It",
    channel: "Kurzgesagt",
    avatar: "KZ",
    views: "9.7M views",
    age: "1 week ago",
    duration: "11:05",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/sci2brain/480/270",
    desc: "Boredom is one of the most misunderstood human experiences. In this video we look at what's actually happening in your brain when you feel that restless, empty feeling — and how you can use it productively. Backed by the latest neuroscience research, we explore why boredom evolved, what it signals, and the surprisingly counterintuitive ways to overcome it.",
    tags: ["Science"],
    rawLikes: 312000,
    commentCount: 4200,
    youtubeId: "jNQXAC9IVRw"
  },
  {
    id: 3,
    title: "Exploring Lahore's Street Food Scene at Night",
    channel: "StreetBites",
    avatar: "SB",
    views: "1.2M views",
    age: "3 days ago",
    duration: "24:17",
    watchedPct: 30,
    thumb: "https://picsum.photos/seed/food3lahore/480/270",
    desc: "We hit the streets of Lahore after midnight and tried 14 different dishes — from nihari to brain masala to the legendary tawa chicken on Liberty Market Road. This is the most complete late-night food tour of Lahore on YouTube, featuring hidden gems and iconic spots that locals actually love.",
    tags: ["Food", "Travel"],
    rawLikes: 27000,
    commentCount: 830,
    youtubeId: "9bZkp7q19f0"
  },
  {
    id: 4,
    title: "PSL 2025 Final Highlights — Best Moments",
    channel: "PakCricket",
    avatar: "PC",
    views: "14.3M views",
    age: "5 hours ago",
    duration: "22:30",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/sport4psl/480/270",
    desc: "Relive every boundary, wicket, and catch from the thrilling PSL 2025 final! Extended highlights with full commentary and post-match analysis. Subscribe for daily cricket content.",
    tags: ["Sports"],
    rawLikes: 221000,
    commentCount: 7800,
    live: false,
    youtubeId: "kJQP7kiw5Fk"
  },
  {
    id: 5,
    title: "Making Biryani From Scratch — The Right Way",
    channel: "DesiKitchen",
    avatar: "DK",
    views: "5.6M views",
    age: "2 weeks ago",
    duration: "34:08",
    watchedPct: 80,
    thumb: "https://picsum.photos/seed/food5biryani/480/270",
    desc: "After testing 12 different methods over three months, we've finally cracked the perfect home biryani recipe. Step by step, no shortcuts, no store-bought masala. We cover the dum technique, proper rice parboiling, and the exact layering ratio that makes the difference. Recipe card available on our website.",
    tags: ["Food"],
    rawLikes: 89000,
    commentCount: 2100,
    youtubeId: "fRh_vgS2dFE"
  },
  {
    id: 6,
    title: "Coldplay Live — Stadium Tour Full Experience",
    channel: "LiveMusicHD",
    avatar: "LM",
    views: "2.8M views",
    age: "1 day ago",
    duration: "1:47:22",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/music6concert/480/270",
    desc: "Fan-recorded full-length stadium concert from the floor. Incredible light show, wristband syncing, and crowd energy throughout. Filmed on iPhone 16 Pro, stabilized in post.",
    tags: ["Music"],
    rawLikes: 54000,
    commentCount: 960,
    youtubeId: "RgKAFK5djSk"
  },
  {
    id: 7,
    title: "The Fastest Cars Under $50,000 in 2025",
    channel: "AutoVlog",
    avatar: "AV",
    views: "4.4M views",
    age: "4 days ago",
    duration: "16:55",
    watchedPct: 45,
    thumb: "https://picsum.photos/seed/car7fast/480/270",
    desc: "We tested 8 sports cars with a strict $50K budget — lap times, 0-60 runs, daily usability scores, insurance estimates, and a final ranking that might surprise you. No sponsored content. All cars were rented anonymously.",
    tags: ["Tech"],
    rawLikes: 71000,
    commentCount: 3100,
    youtubeId: "dQw4w9WgXcQ"
  },
  {
    id: 8,
    title: "10 Hiking Trails in Northern Pakistan You Need to See",
    channel: "WildPakistan",
    avatar: "WP",
    views: "800K views",
    age: "1 month ago",
    duration: "19:30",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/travel8pak/480/270",
    desc: "From Fairy Meadows to Deosai to the hidden valleys near Chitral — a complete travel guide to Pakistan's most breathtaking trekking routes. Includes difficulty ratings, best season, accommodation tips, and permit requirements for each trail.",
    tags: ["Travel"],
    rawLikes: 18000,
    commentCount: 440,
    youtubeId: "jNQXAC9IVRw"
  },
  {
    id: 9,
    title: "I Trained Like a Pro Footballer for 30 Days",
    channel: "FitChallenge",
    avatar: "FC",
    views: "11.2M views",
    age: "3 weeks ago",
    duration: "28:44",
    watchedPct: 10,
    thumb: "https://picsum.photos/seed/fit9football/480/270",
    desc: "What happens to your body if you follow a professional footballer's full training regimen for a complete month? We tracked VO2 max, sprint times, body composition, and recovery — and the results were not what anyone expected. Full data in the pinned comment.",
    tags: ["Fitness", "Sports"],
    rawLikes: 178000,
    commentCount: 5900,
    youtubeId: "9bZkp7q19f0"
  },
  {
    id: 10,
    title: "Understanding Pakistan's Economy in 10 Minutes",
    channel: "FactMatters",
    avatar: "FM",
    views: "2.3M views",
    age: "6 days ago",
    duration: "10:12",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/news10econ/480/270",
    desc: "A clear, jargon-free breakdown of Pakistan's current economic situation — inflation, the rupee, IMF conditions, circular debt, and what each of these means for ordinary people. We avoid politics and focus entirely on economic mechanics.",
    tags: ["News"],
    rawLikes: 41000,
    commentCount: 2700,
    youtubeId: "kJQP7kiw5Fk"
  },
  {
    id: 11,
    title: "GTA VI — Everything We Know (Full Breakdown)",
    channel: "GamingHub",
    avatar: "GH",
    views: "22.1M views",
    age: "2 months ago",
    duration: "31:19",
    watchedPct: 100,
    thumb: "https://picsum.photos/seed/game11gta/480/270",
    desc: "Map size, story details, confirmed mechanics, leaked gameplay footage analysis, and release window speculation — the most thorough GTA VI breakdown on YouTube. Updated as new info drops. Last update: May 2025.",
    tags: ["Gaming"],
    rawLikes: 445000,
    commentCount: 18200,
    youtubeId: "fRh_vgS2dFE"
  },
  {
    id: 12,
    title: "Meditation for Beginners — 21 Days, Real Results",
    channel: "MindfulLife",
    avatar: "ML",
    views: "3.7M views",
    age: "1 week ago",
    duration: "15:03",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/mind12med/480/270",
    desc: "I meditated every day for 21 days and tracked my sleep quality, mood, reaction time, and focus score using consumer wearables. Here's what the data actually showed — including the days it made zero difference and why.",
    tags: ["Fitness"],
    rawLikes: 62000,
    commentCount: 1400,
    youtubeId: "RgKAFK5djSk"
  },
  {
    id: 13,
    title: "How to Make Your Phone Last 3 Years — Tips That Actually Work",
    channel: "TechReviews",
    avatar: "TR",
    views: "1.8M views",
    age: "5 days ago",
    duration: "13:22",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/tech13phone/480/270",
    desc: "Battery health, heat management, update timing, and storage habits — the practical guide to making your smartphone last years longer without replacing it. Tested on Android and iOS.",
    tags: ["Tech"],
    rawLikes: 33000,
    commentCount: 870,
    youtubeId: "dQw4w9WgXcQ"
  },
  {
    id: 14,
    title: "Karachi Street Art — Hidden Murals You've Never Seen",
    channel: "UrbanLens",
    avatar: "UL",
    views: "340K views",
    age: "2 weeks ago",
    duration: "17:44",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/travel14khi/480/270",
    desc: "A visual tour through Karachi's most underrated street art — from the murals of SITE area to the alleys behind Burns Road. Meet the artists and hear the stories behind each piece.",
    tags: ["Travel"],
    rawLikes: 9200,
    commentCount: 260,
    youtubeId: "jNQXAC9IVRw"
  },
  {
    id: 15,
    title: "10-Minute Morning Workout — No Equipment Needed",
    channel: "FitChallenge",
    avatar: "FC",
    views: "6.2M views",
    age: "3 months ago",
    duration: "10:00",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/fit15morning/480/270",
    desc: "A complete 10-minute morning routine you can do in your bedroom with zero equipment. Warm-up, cardio, strength, and cool-down all included. Follow along in real time — no pausing needed.",
    tags: ["Fitness"],
    rawLikes: 112000,
    commentCount: 3400,
    youtubeId: "9bZkp7q19f0"
  },
  {
    id: 16,
    title: "Lo-Fi Hip Hop Radio — Beats to Study and Relax",
    channel: "ChillWave",
    avatar: "CW",
    views: "98.4M views",
    age: "2 years ago",
    duration: "2:47:00",
    watchedPct: 0,
    thumb: "https://picsum.photos/seed/music16lofi/480/270",
    desc: "24/7 lo-fi beats curated for studying, focus, and relaxation. No ads, no interruptions. Add to your study playlist. Track list in comments.",
    tags: ["Music"],
    rawLikes: 1200000,
    commentCount: 42000,
    live: true,
    youtubeId: "fRh_vgS2dFE"
  }
];

const COMMENTS_POOL = [
  { name: "Ahmed Khan",    text: "This is exactly the content I needed. Sharing with my whole family!", likes: 842, age: "3 hours ago" },
  { name: "Sara Malik",    text: "The quality of this channel just keeps getting better. Subscribed!", likes: 321, age: "1 day ago" },
  { name: "Usman Raza",    text: "I've watched this three times already. Can't get enough.", likes: 156, age: "2 days ago" },
  { name: "Zara Ali",      text: "First time on this channel and already hit subscribe. Pure gold.", likes: 74,  age: "5 hours ago" },
  { name: "Bilal Ahmed",   text: "The editing alone is worth the watch. Incredible work.", likes: 211, age: "18 hours ago" },
  { name: "Nadia Shah",    text: "This actually changed how I think about this topic. Thank you.", likes: 493, age: "3 days ago" },
  { name: "Hamza Qureshi", text: "I was skeptical at first but stayed for the whole thing. Worth it.", likes: 88,  age: "1 week ago" },
  { name: "Ayesha Butt",   text: "Nobody explains this better. Please keep making videos like this!", likes: 637, age: "2 days ago" },
  { name: "Khalid Mirza",  text: "Showed this to my students — they were glued to the screen.", likes: 29,  age: "4 days ago" },
  { name: "Farah Noor",    text: "Finally a video that gets straight to the point. No fluff at all.", likes: 145, age: "6 hours ago" }
];

// Builds the comment list for a given video the same way the original
// client-side renderComments() picked a deterministic subset of the pool.
function buildCommentsForVideo(video) {
  const count = Math.min(COMMENTS_POOL.length, 4 + (video.id % 4));
  const selected = COMMENTS_POOL.slice(0, count);

  return selected.map((c, i) => ({
    id: `c${video.id}-${i}`,
    name: c.name,
    text: c.text,
    likes: c.likes,
    age: c.age,
    isOP: i === 1 && video.channel.length % 3 === 0,
    voted: false // whether the (single demo) user has liked this comment
  }));
}

// Produces the full initial persisted DB shape — called once, the first
// time the server runs (when db.json doesn't exist yet).
function buildInitialState() {
  const videos = VIDEOS.map(v => ({
    ...v,
    comments: buildCommentsForVideo(v)
  }));

  return {
    videos,
    users: [{
      id: 'guest',
      username: 'guest',
      email: 'guest@example.com',
      password: '',
      likedVideos: [],
      dislikedVideos: [],
      savedVideos: [],
      subscribedChannels: []
    }]
  };
}

module.exports = { VIDEOS, COMMENTS_POOL, buildInitialState };
