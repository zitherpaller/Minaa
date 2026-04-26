/* ═══════════════════════════════════════════════════════
   WHERE WIND REMEMBERS — script.js
   Full Vanilla JS Application
   The Wind Rises — Ghibli Time Capsule for Couples
═══════════════════════════════════════════════════════ */

'use strict';

/* ──────────────────────────────────────────────────────
   CONSTANTS & STATE
────────────────────────────────────────────────────── */
const STORE_KEY  = 'windRemembers_v3';
const DAILY_KEY  = 'windRemembers_daily_v3';
const SESSION_KEY = 'windRemembers_session';

const MOOD_ICONS = {
  love:     '❤️',
  longing:  '🌙',
  joy:      '☀️',
  nostalgia:'🍂',
  hope:     '✨'
};

const TYPE_ICONS = {
  message: '✉',
  photo:   '📷',
  music:   '🎵'
};

// App-level state
let STATE = {
  profile: null,     // { coupleName, p1, p2, anniversary, passHash }
  capsules: [],      // array of capsule objects
  currentUser: null, // { name, role }
  streak: 0,
  lastVisit: null,
  movies: []
};

let currentMood = 'love';
let currentPage = 'dashboard';
let musicQueue  = [];
let currentTrackIdx = -1;
let photoData   = null;
let musicFileData = null;

/* ──────────────────────────────────────────────────────
   BACKGROUND MUSIC SYSTEM
────────────────────────────────────────────────────── */
// Uses royalty-free Hisaishi-style ambient piano from public CDN
const BG_MUSIC_TRACKS = [
  { title: "On Your Mark", url: "https://cdn.pixabay.com/audio/2024/02/15/audio_1a6f4d3a37.mp3" },
  { title: "Gentle Wind", url: "https://cdn.pixabay.com/audio/2023/06/08/audio_1cc0f9e0fb.mp3" },
  { title: "Morning Light", url: "https://cdn.pixabay.com/audio/2022/10/18/audio_d52ec7e1e2.mp3" }
];

let bgAudio = null;
let bgMusicOn = false;
let bgTrackIdx = 0;

function initBgMusic() {
  bgAudio = new Audio();
  bgAudio.volume = 0.22;
  bgAudio.loop = true;
  // Try to load a soft ambient piano piece
  bgAudio.src = 'https://cdn.pixabay.com/audio/2024/03/14/audio_6ac9bc0c9e.mp3';
  bgAudio.addEventListener('error', () => {
    // fallback to silence — don't crash
    console.log('BG music unavailable');
  });
  updateMusicToggleUI();
}

function toggleBgMusic() {
  if (!bgAudio) initBgMusic();
  if (bgMusicOn) {
    bgAudio.pause();
    bgMusicOn = false;
  } else {
    bgAudio.play().catch(() => {});
    bgMusicOn = true;
  }
  updateMusicToggleUI();
}

function updateMusicToggleUI() {
  const btn = document.getElementById('bgMusicToggle');
  if (!btn) return;
  btn.title = bgMusicOn ? 'Pause background music' : 'Play background music';
  btn.innerHTML = bgMusicOn
    ? `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>
       </svg>`
    : `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M9 3L19 12 9 21V3z"/>
        <path d="M19 9a3 3 0 010 6" stroke="currentColor" fill="none" stroke-width="1.5"/>
       </svg>`;
  btn.classList.toggle('music-on', bgMusicOn);
}



/* ──────────────────────────────────────────────────────
   CANVAS WIND ANIMATION
────────────────────────────────────────────────────── */
const canvas = document.getElementById('windCanvas');
const ctx    = canvas.getContext('2d');
let particles = [];

function resizeCanvas() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class WindParticle {
  constructor() { this.reset(true); }
  reset(fresh = false) {
    this.x    = fresh ? Math.random() * canvas.width : -20;
    this.y    = Math.random() * canvas.height;
    this.vx   = 0.6 + Math.random() * 1.4;
    this.vy   = (Math.random() - 0.5) * 0.5;
    this.size = 0.8 + Math.random() * 2;
    this.alpha= 0.08 + Math.random() * 0.25;
    this.life = 0;
    const palette = ['#E8C9A0','#C8B8D0','#A8C890','#5AB860','#D8D0B8','#5AAAD0','#1A5080'];
    this.color= palette[Math.floor(Math.random() * palette.length)];
    this.wave = Math.random() * Math.PI * 2;
    this.waveSpeed = 0.008 + Math.random() * 0.015;
    this.waveAmp = 0.6 + Math.random() * 1.2;
    this.type = Math.random() < 0.3 ? 'dot' : 'streak';
  }
  update() {
    this.x += this.vx;
    this.wave += this.waveSpeed;
    this.y += Math.sin(this.wave) * this.waveAmp * 0.1 + this.vy;
    this.life++;
    if (this.x > canvas.width + 30) this.reset();
  }
  draw() {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle   = this.color;
    ctx.strokeStyle = this.color;
    if (this.type === 'streak') {
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.x - this.vx * 8, this.y);
      ctx.lineWidth = this.size * 0.6;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function initParticles() {
  particles = [];
  const count = Math.min(180, Math.floor(canvas.width / 8));
  for (let i = 0; i < count; i++) particles.push(new WindParticle());
}

function animateWind() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach(p => { p.update(); p.draw(); });
  requestAnimationFrame(animateWind);
}
initParticles();
animateWind();

/* ──────────────────────────────────────────────────────
   FLOATING CRANES
────────────────────────────────────────────────────── */
// SVG paper plane (origami style)
function paperPlaneSVG(color) {
  return `<svg viewBox="0 0 32 24" xmlns="http://www.w3.org/2000/svg" width="28" height="21">
    <polygon points="0,12 32,0 20,24" fill="${color}" opacity="0.82"/>
    <polygon points="0,12 32,0 16,14" fill="${color}" opacity="0.55"/>
    <line x1="16" y1="14" x2="20" y2="24" stroke="${color}" stroke-width="0.8" opacity="0.6"/>
  </svg>`;
}

// SVG bird (simple, elegant white silhouette)
function whiteBirdSVG(color) {
  return `<svg viewBox="0 0 40 20" xmlns="http://www.w3.org/2000/svg" width="34" height="17">
    <path d="M20,10 Q10,2 0,6 Q10,10 20,10 Q30,2 40,6 Q30,10 20,10Z" fill="${color}" opacity="0.75"/>
    <path d="M20,10 Q18,13 16,16 Q20,12 24,16 Q22,13 20,10Z" fill="${color}" opacity="0.55"/>
  </svg>`;
}

const floatColors = ['#FFFFFF','#E8EEF4','#D8E8F0','#F0E8D8','#E0ECD8'];

function spawnCrane() {
  const container = document.getElementById('cranesContainer');
  const el = document.createElement('div');
  el.className = 'floating-crane';
  const usePlane = Math.random() < 0.45;
  const color = floatColors[Math.floor(Math.random() * floatColors.length)];
  el.innerHTML = usePlane ? paperPlaneSVG(color) : whiteBirdSVG(color);
  const topPct = 4 + Math.random() * 80;
  const dur    = 28 + Math.random() * 35;
  const delay  = Math.random() * 18;
  const scale  = 0.7 + Math.random() * 0.9;
  el.style.cssText = `
    top: ${topPct}%;
    transform: scale(${scale});
    animation-duration: ${dur}s;
    animation-delay: ${delay}s;
  `;
  container.appendChild(el);
  setTimeout(() => el.remove(), (dur + delay) * 1000);
}
setInterval(spawnCrane, 5000);
spawnCrane(); spawnCrane(); spawnCrane();

/* ──────────────────────────────────────────────────────
   PETAL SCATTER (Auth Screen)
────────────────────────────────────────────────────── */
function initPetals() {
  const container = document.getElementById('authPetals');
  if (!container) return;
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('div');
    p.className = 'petal';
    const colors = ['#E89090','#F7C948','#C8A882','#E8D5B0','#7BAD76'];
    const c = colors[Math.floor(Math.random() * colors.length)];
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      background: ${c};
      width: ${6 + Math.random() * 8}px;
      height: ${6 + Math.random() * 8}px;
      animation-duration: ${8 + Math.random() * 14}s;
      animation-delay: ${Math.random() * 10}s;
    `;
    container.appendChild(p);
  }
}

/* ──────────────────────────────────────────────────────
   STORAGE HELPERS
────────────────────────────────────────────────────── */
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(STATE)); } catch(e) {}
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) STATE = { ...STATE, ...JSON.parse(raw) };
  } catch(e) {}
}
function saveSession(user) {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(user)); } catch(e) {}
}
function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch(e) { return null; }
}
function clearSession() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch(e) {}
}

/* Daily limit store */
function getDailyRecord() {
  try {
    const today = new Date().toDateString();
    const raw   = localStorage.getItem(DAILY_KEY);
    const data  = raw ? JSON.parse(raw) : {};
    if (data.date !== today) {
      const fresh = { date: today, message:{p1:0,p2:0}, photo:{p1:0,p2:0}, music:{p1:0,p2:0} };
      localStorage.setItem(DAILY_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return data;
  } catch(e) {
    return { date: new Date().toDateString(), message:{p1:0,p2:0}, photo:{p1:0,p2:0}, music:{p1:0,p2:0} };
  }
}
function saveDailyRecord(rec) {
  try { localStorage.setItem(DAILY_KEY, JSON.stringify(rec)); } catch(e) {}
}
function getDailyUsed(type, role) {
  const rec = getDailyRecord();
  return rec[type] ? (rec[type][role] || 0) : 0;
}
function incrementDaily(type, role) {
  const rec = getDailyRecord();
  if (!rec[type]) rec[type] = {p1:0, p2:0};
  rec[type][role] = (rec[type][role] || 0) + 1;
  saveDailyRecord(rec);
}

/* ──────────────────────────────────────────────────────
   SIMPLE HASH (passphrase)
────────────────────────────────────────────────────── */
function simpleHash(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

/* ──────────────────────────────────────────────────────
   SAMPLE / DEMO DATA
────────────────────────────────────────────────────── */
function seedDemoData() {
  if (STATE.profile) return; // don't overwrite existing

  STATE.profile = {
    coupleName:  "Jiro & Naoko's Letters",
    p1:          "Jiro",
    p2:          "Naoko",
    anniversary: "2023-07-01",
    passHash:    simpleHash("windrise")
  };

  const now   = Date.now();
  const day   = 86400000;

  STATE.capsules = [
    {
      id: 'demo-1',
      type: 'message',
      title: 'The First Morning',
      message: `My dearest Naoko,\n\nThe wind was unusually gentle today. I watched the clouds from the workshop window and thought of the first morning we shared — that quiet light through the paper screens, the sound of your breathing like the tide.\n\nI am building something beautiful. I hope, when you read this, the sky is clear and the wind carries my love to wherever you are.\n\nAlways yours,\nJiro`,
      mood: 'love',
      from: 'p1',
      fromName: 'Jiro',
      createdAt: now - day * 8,
      unlockAt: now - day * 8,
      photoData: null,
      caption: null
    },
    {
      id: 'demo-2',
      type: 'message',
      title: 'When the Cherry Blossoms Fell',
      message: `Jiro,\n\nI pressed a petal between pages 12 and 13 of the book you gave me. It is still rose-pink even now. Some things refuse to fade.\n\nI want you to know that the days you were away, I could still feel your warmth in the house — in the way the teacup was placed exactly so, the fold of the blanket. Love leaves its handwriting everywhere.\n\nWaiting for the next wind,\nNaoko`,
      mood: 'longing',
      from: 'p2',
      fromName: 'Naoko',
      createdAt: now - day * 5,
      unlockAt: now - day * 5,
      photoData: null,
      caption: null
    },
    {
      id: 'demo-3',
      type: 'message',
      title: 'For the Day We Are Old',
      message: `To my darling, whenever this finds you —\n\nI am sealing this today, in the middle of an ordinary afternoon, because ordinary afternoons with you are the most extraordinary thing I have ever known.\n\nWhen you open this, I hope we are sitting on a veranda somewhere, watching the light change, and you can turn to me and say: we did it. We lived beautifully.\n\nWith all my tomorrows,\nJiro`,
      mood: 'hope',
      from: 'p1',
      fromName: 'Jiro',
      createdAt: now - day * 2,
      unlockAt: now + day * 30,
      photoData: null,
      caption: null
    },
    {
      id: 'demo-4',
      type: 'message',
      title: 'On Laughing at Nothing',
      message: `My love,\n\nDo you remember last Tuesday when we laughed until we cried for no reason at all? That laughter was a whole season. I keep it like a lantern.\n\nYou make the ordinary luminous.\n\nAll my joy,\nNaoko`,
      mood: 'joy',
      from: 'p2',
      fromName: 'Naoko',
      createdAt: now - day * 3,
      unlockAt: now - day * 3,
      photoData: null,
      caption: null
    },
    {
      id: 'demo-5',
      type: 'photo',
      title: 'The Hilltop in Golden Hour',
      message: '',
      mood: 'nostalgia',
      from: 'p1',
      fromName: 'Jiro',
      createdAt: now - day * 10,
      unlockAt: now - day * 10,
      photoData: generatePlaceholderPhoto('Hilltop Golden Hour', '#D4961A', '#2C4A6E'),
      caption: 'The evening we stayed until the last light faded and the stars appeared one by one.'
    },
    {
      id: 'demo-6',
      type: 'photo',
      title: 'Cherry Blossoms in the Rain',
      message: '',
      mood: 'longing',
      from: 'p2',
      fromName: 'Naoko',
      createdAt: now - day * 14,
      unlockAt: now - day * 14,
      photoData: generatePlaceholderPhoto('Cherry Blossoms Rain', '#E89090', '#1C3A5E'),
      caption: 'You said the petals looked like soft snow. They did.'
    },
    {
      id: 'demo-7',
      type: 'music',
      title: 'The Song I Hear When I Miss You',
      message: '',
      songTitle: "Naoko's Theme",
      songArtist: 'Joe Hisaishi',
      songNote: 'This melody plays in my head every time the wind changes. It is the sound of longing shaped into something beautiful. Press play and close your eyes.',
      mood: 'longing',
      from: 'p1',
      fromName: 'Jiro',
      createdAt: now - day * 6,
      unlockAt: now - day * 6,
      musicFileData: null
    },
    {
      id: 'demo-8',
      type: 'music',
      title: 'Our Waltz',
      message: '',
      songTitle: 'Summer',
      songArtist: 'Joe Hisaishi',
      songNote: 'The first time I heard this, I thought of open fields and your laughter. Dance with me whenever you are ready.',
      mood: 'joy',
      from: 'p2',
      fromName: 'Naoko',
      createdAt: now - day * 4,
      unlockAt: now - day * 4,
      musicFileData: null
    },
    {
      id: 'demo-9',
      type: 'message',
      title: 'For Our Anniversary — Sealed One Year',
      message: `My dearest,\n\nI am writing this today and sealing it for our anniversary. By the time you read this, we will have survived another year together — another year of building something that matters.\n\nThank you for choosing this life with me. Thank you for the mornings, the storms, the quiet evenings, the arguments that always ended in laughter.\n\nHappy Anniversary, my love.\n\nForever,\nJiro`,
      mood: 'love',
      from: 'p1',
      fromName: 'Jiro',
      createdAt: now - day * 1,
      unlockAt: now + day * 364,
      photoData: null,
      caption: null
    }
  ];

  STATE.streak = 7;
  STATE.lastVisit = new Date().toDateString();
  saveState();
}

/* Generate SVG placeholder photo as data URI */
function generatePlaceholderPhoto(label, color1, color2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <defs>
      <linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${color2}"/>
        <stop offset="100%" stop-color="${color1}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="400" fill="url(#g1)"/>
    <circle cx="300" cy="160" r="60" fill="rgba(255,255,255,0.08)"/>
    <circle cx="300" cy="160" r="40" fill="rgba(255,255,255,0.12)"/>
    <ellipse cx="300" cy="380" rx="300" ry="80" fill="rgba(0,0,0,0.25)"/>
    <text x="300" y="320" font-family="Georgia,serif" font-style="italic" font-size="22"
      fill="rgba(255,255,255,0.75)" text-anchor="middle">${label}</text>
    <text x="300" y="350" font-family="Georgia,serif" font-style="italic" font-size="14"
      fill="rgba(255,255,255,0.45)" text-anchor="middle">Where Wind Remembers</text>
  </svg>`;
  return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
}

/* ──────────────────────────────────────────────────────
   LOADING SCREEN
────────────────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', () => {
  loadState();

  // If no demo data, seed it
  if (!STATE.profile && !localStorage.getItem(STORE_KEY)) {
    seedDemoData();
  }

  // Wait for loading animation
  setTimeout(() => {
    const ls = document.getElementById('loadingScreen');
    ls.style.opacity = '0';
    setTimeout(() => {
      ls.style.display = 'none';
      checkSession();
      initPetals();
    }, 800);
  }, 2600);
});

/* ──────────────────────────────────────────────────────
   SESSION CHECK
────────────────────────────────────────────────────── */
function checkSession() {
  const sess = loadSession();
  if (sess && STATE.profile) {
    STATE.currentUser = sess;
    showApp();
  } else {
    showAuth();
  }
}

function showAuth() {
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('appScreen').classList.add('hidden');
}
function showApp() {
  if (!bgAudio) setTimeout(initBgMusic, 500);
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.remove('hidden');
  updateStreak();
  refreshNavUser();
  navigateTo('dashboard');
}

/* ──────────────────────────────────────────────────────
   AUTH TABS
────────────────────────────────────────────────────── */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('loginForm').classList.toggle('hidden', tab !== 'login');
    document.getElementById('signupForm').classList.toggle('hidden', tab !== 'signup');
  });
});

/* ── Login ── */
document.getElementById('loginForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('loginName').value.trim();
  const pass = document.getElementById('loginPass').value.trim();
  const role = document.getElementById('loginRole').value;
  const errEl = document.getElementById('loginError');

  if (!STATE.profile) {
    errEl.textContent = 'No story found. Please begin a new journey.';
    errEl.classList.remove('hidden');
    return;
  }
  if (simpleHash(pass) !== STATE.profile.passHash) {
    errEl.textContent = 'Passphrase does not match. Try again.';
    errEl.classList.remove('hidden');
    return;
  }
  errEl.classList.add('hidden');
  const user = { name, role };
  STATE.currentUser = user;
  saveSession(user);
  showApp();
});

/* ── Signup ── */
document.getElementById('signupForm').addEventListener('submit', e => {
  e.preventDefault();
  const coupleName  = document.getElementById('coupleName').value.trim();
  const p1          = document.getElementById('p1Name').value.trim();
  const p2          = document.getElementById('p2Name').value.trim();
  const pass        = document.getElementById('signupPass').value.trim();
  const anniversary = document.getElementById('anniversaryDate').value;
  const role        = document.getElementById('signupRole').value;

  STATE.profile = { coupleName, p1, p2, anniversary, passHash: simpleHash(pass) };
  STATE.capsules = [];
  STATE.streak = 0;
  STATE.lastVisit = null;
  saveState();

  const user = { name: role === 'partner1' ? p1 : p2, role };
  STATE.currentUser = user;
  saveSession(user);
  showApp();
});

/* ── Logout ── */
document.getElementById('logoutBtn').addEventListener('click', () => {
  clearSession();
  STATE.currentUser = null;
  showAuth();
});

/* ──────────────────────────────────────────────────────
   STREAK TRACKING
────────────────────────────────────────────────────── */
function updateStreak() {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  if (!STATE.lastVisit) {
    STATE.streak = 1;
    STATE.lastVisit = today;
  } else if (STATE.lastVisit === today) {
    // already counted
  } else if (STATE.lastVisit === yesterday) {
    STATE.streak = (STATE.streak || 0) + 1;
    STATE.lastVisit = today;
  } else {
    STATE.streak = 1;
    STATE.lastVisit = today;
  }
  saveState();
  document.getElementById('streakCount').textContent = STATE.streak;
}

/* ──────────────────────────────────────────────────────
   NAV USER
────────────────────────────────────────────────────── */
function refreshNavUser() {
  if (!STATE.currentUser) return;
  document.getElementById('navUserName').textContent = STATE.currentUser.name;
  if (STATE.profile) {
    document.getElementById('navTitle').textContent =
      STATE.profile.coupleName || 'Where Wind Remembers';
  }
}

/* ──────────────────────────────────────────────────────
   TAB NAVIGATION
────────────────────────────────────────────────────── */
document.querySelectorAll('.app-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    navigateTo(tab.dataset.page);
  });
});

function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.app-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.page === page);
  });
  document.querySelectorAll('.page').forEach(p => {
    p.classList.toggle('active', p.id === `page-${page}`);
    p.classList.toggle('hidden', p.id !== `page-${page}`);
  });
  switch(page) {
    case 'dashboard':  renderDashboard(); break;
    case 'compose':    resetCompose(); break;
    case 'gallery':    renderGallery(); initGalleryUpload(); break;
    case 'music':      renderMusic(); break;
    case 'milestones': renderMilestones(); break;
    case 'settings':   renderSettings(); break;
    case 'movies':     renderMovies(); break;
  }
}

/* ──────────────────────────────────────────────────────
   DASHBOARD
────────────────────────────────────────────────────── */
function renderDashboard() {
  if (!STATE.profile) return;

  // Hero
  document.getElementById('heroTitle').textContent =
    STATE.profile.coupleName || 'Our Story';
  document.getElementById('heroSubtitle').textContent =
    `${STATE.profile.p1} & ${STATE.profile.p2} — letters on the wind`;

  // Stats
  const msgs   = STATE.capsules.filter(c => c.type === 'message').length;
  const photos = STATE.capsules.filter(c => c.type === 'photo').length;
  const songs  = STATE.capsules.filter(c => c.type === 'music').length;
  document.getElementById('statMessages').textContent = msgs;
  document.getElementById('statPhotos').textContent   = photos;
  document.getElementById('statSongs').textContent    = songs;

  // Days together
  if (STATE.profile.anniversary) {
    const since = Math.floor((Date.now() - new Date(STATE.profile.anniversary).getTime()) / 86400000);
    document.getElementById('statDays').textContent = since > 0 ? since : 0;
  }

  // Anniversary countdown
  renderAnniversaryCountdown();

  // Daily limits
  renderDailyLimits();

  // Timeline
  renderTimeline();
}

function renderAnniversaryCountdown() {
  if (!STATE.profile || !STATE.profile.anniversary) {
    document.getElementById('anniCountdown').textContent = 'Set your anniversary in Settings';
    return;
  }
  const today = new Date();
  const ann   = new Date(STATE.profile.anniversary);
  let next    = new Date(today.getFullYear(), ann.getMonth(), ann.getDate());
  if (next <= today) next.setFullYear(next.getFullYear() + 1);
  const diff  = Math.ceil((next - today) / 86400000);
  const yr    = next.getFullYear() - new Date(STATE.profile.anniversary).getFullYear();
  if (diff === 0) {
    document.getElementById('anniCountdown').textContent =
      `Today is your ${ordinal(yr)} Anniversary! 🎉`;
  } else {
    document.getElementById('anniCountdown').textContent =
      `${diff} days until your ${ordinal(yr)} Anniversary (${next.toLocaleDateString('en-US',{month:'long',day:'numeric'})})`;
  }
}

function renderDailyLimits() {
  const role = STATE.currentUser ? STATE.currentUser.role : 'p1';
  const r    = role === 'partner1' ? 'p1' : 'p2';
  const mu = getDailyUsed('message', r);
  const pu = getDailyUsed('photo', r);
  const su = getDailyUsed('music', r);
  document.getElementById('msgLimitBar').style.width   = `${mu * 100}%`;
  document.getElementById('photoLimitBar').style.width = `${pu * 100}%`;
  document.getElementById('musicLimitBar').style.width = `${su * 100}%`;
  document.getElementById('msgLimitText').textContent   = `${mu} / 1`;
  document.getElementById('photoLimitText').textContent = `${pu} / 1`;
  document.getElementById('musicLimitText').textContent = `${su} / 1`;
}

function renderTimeline() {
  const el    = document.getElementById('timeline');
  const empty = document.getElementById('timelineEmpty');
  el.innerHTML = '';

  const sorted = [...STATE.capsules].sort((a,b) => b.createdAt - a.createdAt);
  if (sorted.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  sorted.forEach(c => {
    const locked   = Date.now() < c.unlockAt;
    const card     = document.createElement('div');
    card.className = `capsule-card mood-${c.mood}${locked ? ' locked' : ''}`;

    const typeLabel = { message:'Written Letter', photo:'Photo Memory', music:'Song Note' }[c.type];
    const fromName  = c.fromName || c.from;
    const toName    = c.from === 'p1'
      ? (STATE.profile ? STATE.profile.p2 : 'Partner 2')
      : (STATE.profile ? STATE.profile.p1 : 'Partner 1');
    const daysLeft  = locked ? Math.ceil((c.unlockAt - Date.now()) / 86400000) : 0;

    let preview = c.message || c.songNote || c.caption || '';
    if (c.type === 'photo') preview = c.caption || 'A sealed photo memory.';
    if (c.type === 'music') preview = `${c.songTitle || ''} — ${c.songArtist || ''}`;

    card.innerHTML = `
      <div class="capsule-type-badge">${TYPE_ICONS[c.type]} ${typeLabel}</div>
      <div class="capsule-title">${escHtml(c.title || 'Untitled Letter')}</div>
      <div class="capsule-preview">${escHtml(preview.slice(0,90))}${preview.length>90?'…':''}</div>
      <div class="capsule-meta">
        <span class="from-chip">From ${escHtml(fromName)}</span>
        <span>→ ${escHtml(toName)}</span>
        <span>${formatDate(c.createdAt)}</span>
        <span class="capsule-unlock-tag ${locked ? 'locked' : ''}">
          ${locked ? `🔒 ${daysLeft}d` : '✓ Open'}
        </span>
      </div>
    `;

    card.addEventListener('click', () => {
      if (locked) showLockedModal(c);
      else        showRevealModal(c);
    });
    el.appendChild(card);
  });
}

/* ──────────────────────────────────────────────────────
   COMPOSE PAGE
────────────────────────────────────────────────────── */
const capsuleTypeEl  = document.getElementById('capsuleType');
const unlockAfterEl  = document.getElementById('unlockAfter');
const customDateGrp  = document.getElementById('customDateGroup');
const messageGrp     = document.getElementById('messageGroup');
const photoGrp       = document.getElementById('photoGroup');
const musicGrp       = document.getElementById('musicGroup');
const capsuleMsgEl   = document.getElementById('capsuleMessage');
const charCountEl    = document.getElementById('charCount');

capsuleTypeEl.addEventListener('change', () => {
  const t = capsuleTypeEl.value;
  messageGrp.classList.toggle('hidden', t !== 'message');
  photoGrp.classList.toggle('hidden',   t !== 'photo');
  musicGrp.classList.toggle('hidden',   t !== 'music');
});

unlockAfterEl.addEventListener('change', () => {
  customDateGrp.classList.toggle('hidden', unlockAfterEl.value !== 'custom');
});

capsuleMsgEl.addEventListener('input', () => {
  charCountEl.textContent = capsuleMsgEl.value.length;
});

/* Mood picker */
document.getElementById('moodPicker').addEventListener('click', e => {
  const btn = e.target.closest('.mood-btn');
  if (!btn) return;
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentMood = btn.dataset.mood;
});

/* ── Photo Upload ── */
const dropZone    = document.getElementById('dropZone');
const photoInput  = document.getElementById('photoInput');
const photoPreview= document.getElementById('photoPreview');

document.getElementById('browseBtn').addEventListener('click', () => photoInput.click());
photoInput.addEventListener('change', e => handlePhotoFile(e.target.files[0]));
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) handlePhotoFile(file);
});
function handlePhotoFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    photoData = ev.target.result;
    photoPreview.src = photoData;
    photoPreview.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

/* ── Music Upload ── */
const musicInput    = document.getElementById('musicInput');
const musicDropZone = document.getElementById('musicDropZone');
const musicFileName = document.getElementById('musicFileName');

document.getElementById('musicBrowseBtn').addEventListener('click', () => musicInput.click());
musicInput.addEventListener('change', e => handleMusicFile(e.target.files[0]));
musicDropZone.addEventListener('dragover', e => { e.preventDefault(); musicDropZone.classList.add('drag-over'); });
musicDropZone.addEventListener('dragleave', () => musicDropZone.classList.remove('drag-over'));
musicDropZone.addEventListener('drop', e => {
  e.preventDefault(); musicDropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('audio/')) handleMusicFile(file);
});
function handleMusicFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    musicFileData = ev.target.result;
    musicFileName.textContent = '🎵 ' + file.name;
    musicFileName.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

/* ── Send Capsule ── */
document.getElementById('sendCapsuleBtn').addEventListener('click', sendCapsule);

function sendCapsule() {
  if (!STATE.currentUser || !STATE.profile) return;

  const type    = capsuleTypeEl.value;
  const title   = document.getElementById('capsuleTitle').value.trim();
  const role    = STATE.currentUser.role;
  const r       = role === 'partner1' ? 'p1' : 'p2';
  const notice  = document.getElementById('composeNotice');
  const used    = getDailyUsed(type, r);

  if (used >= 1) {
    notice.style.color = '#E89090';
    notice.textContent = `You have used your daily ${type} for today. Come back tomorrow.`;
    return;
  }

  // Validate
  if (type === 'message' && !capsuleMsgEl.value.trim()) {
    notice.style.color = '#E89090';
    notice.textContent = 'Please write your letter before sealing it.';
    return;
  }
  if (type === 'photo' && !photoData) {
    notice.style.color = '#E89090';
    notice.textContent = 'Please upload a photo before sealing.';
    return;
  }

  // Compute unlock time
  let unlockAt = Date.now();
  const unlockVal = unlockAfterEl.value;
  if (unlockVal === 'custom') {
    const cd = document.getElementById('customUnlockDate').value;
    unlockAt = cd ? new Date(cd).getTime() : Date.now();
  } else {
    unlockAt = Date.now() + parseInt(unlockVal || '0') * 86400000;
  }

  const fromName = STATE.currentUser.name;
  const capsule = {
    id:          'c_' + Date.now() + '_' + Math.random().toString(36).slice(2),
    type,
    title:       title || defaultTitle(type, fromName),
    message:     capsuleMsgEl.value.trim(),
    mood:        currentMood,
    from:        r,
    fromName,
    createdAt:   Date.now(),
    unlockAt,
    photoData:   type === 'photo'  ? photoData      : null,
    caption:     type === 'photo'  ? document.getElementById('photoCaption').value.trim() : null,
    songTitle:   type === 'music'  ? document.getElementById('songTitle').value.trim()    : null,
    songArtist:  type === 'music'  ? document.getElementById('songArtist').value.trim()   : null,
    songNote:    type === 'music'  ? document.getElementById('songNote').value.trim()     : null,
    musicFileData: type === 'music' ? musicFileData : null
  };

  STATE.capsules.push(capsule);
  incrementDaily(type, r);
  saveState();

  // Feedback
  notice.style.color = '#7BAD76';
  notice.textContent = '✓ Your letter has been sealed and sent on the wind!';
  resetCompose();

  setTimeout(() => { notice.textContent = ''; }, 3000);
}

function defaultTitle(type, name) {
  const d = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const t = { message: 'A Letter', photo: 'A Memory', music: 'A Song' }[type];
  return `${t} from ${name} — ${d}`;
}

function resetCompose() {
  document.getElementById('capsuleTitle').value    = '';
  capsuleMsgEl.value = '';
  charCountEl.textContent = '0';
  document.getElementById('photoCaption').value    = '';
  document.getElementById('songTitle').value       = '';
  document.getElementById('songArtist').value      = '';
  document.getElementById('songNote').value        = '';
  document.getElementById('customUnlockDate').value = '';
  photoData = null; musicFileData = null;
  photoPreview.classList.add('hidden');
  photoPreview.src = '';
  musicFileName.classList.add('hidden');
  musicFileName.textContent = '';
  unlockAfterEl.value = '0';
  customDateGrp.classList.add('hidden');
  capsuleTypeEl.value = 'message';
  messageGrp.classList.remove('hidden');
  photoGrp.classList.add('hidden');
  musicGrp.classList.add('hidden');
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.mood-btn[data-mood="love"]').classList.add('active');
  currentMood = 'love';
  document.getElementById('composeNotice').textContent = '';
}
document.getElementById('clearComposeBtn').addEventListener('click', resetCompose);

/* ──────────────────────────────────────────────────────
   GALLERY PAGE
────────────────────────────────────────────────────── */
let galleryFilter = 'all';
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    galleryFilter = btn.dataset.filter;
    renderGallery();
  });
});

function renderGallery() {
  const grid  = document.getElementById('galleryGrid');
  const empty = document.getElementById('galleryEmpty');
  const countEl = document.getElementById('galleryCount');
  grid.innerHTML = '';

  let photos = STATE.capsules.filter(c => c.type === 'photo');
  if (galleryFilter === 'unlocked') photos = photos.filter(c => Date.now() >= c.unlockAt);
  if (galleryFilter === 'locked')   photos = photos.filter(c => Date.now() < c.unlockAt);

  if (countEl) countEl.textContent = photos.length ? `${photos.length} photo${photos.length !== 1 ? 's' : ''}` : '';

  if (photos.length === 0) { empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');

  photos.sort((a,b) => b.createdAt - a.createdAt).forEach(c => {
    const locked = Date.now() < c.unlockAt;
    const item   = document.createElement('div');
    item.className = 'gallery-item';

    if (locked) {
      const daysLeft = Math.ceil((c.unlockAt - Date.now()) / 86400000);
      item.innerHTML = `
        <div class="gallery-locked-overlay">
          <span>🔒</span>
          <p>Opens in ${daysLeft} day${daysLeft!==1?'s':''}</p>
        </div>`;
      item.addEventListener('click', () => showLockedModal(c));
    } else {
      if (c.photoData) {
        item.innerHTML = `<img src="${c.photoData}" alt="${escHtml(c.title || 'Photo memory')}" loading="lazy"/>`;
      } else {
        item.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:2rem;">📷</div>`;
      }
      if (c.caption) {
        const cap = document.createElement('div');
        cap.className = 'gallery-caption';
        cap.textContent = c.caption;
        item.appendChild(cap);
      }
      // Delete button
      const delBtn = document.createElement('button');
      delBtn.className = 'gallery-delete-btn';
      delBtn.title = 'Remove photo';
      delBtn.innerHTML = '✕';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('Remove this photo from the gallery?')) {
          STATE.capsules = STATE.capsules.filter(cap => cap.id !== c.id);
          saveState();
          updateDashboard();
          renderGallery();
        }
      });
      item.appendChild(delBtn);
      item.addEventListener('click', () => showRevealModal(c));
    }
    grid.appendChild(item);
  });
}

/* ──────────────────────────────────────────────────────
   GALLERY DIRECT UPLOAD
────────────────────────────────────────────────────── */
let galleryUploadData = null;

function initGalleryUpload() {
  const dropZone     = document.getElementById('galleryDropZone');
  const input        = document.getElementById('galleryPhotoInput');
  const browseBtn    = document.getElementById('galleryBrowseBtn');
  const form         = document.getElementById('galleryUploadForm');
  const preview      = document.getElementById('galleryUploadPreview');
  const captionInput = document.getElementById('galleryUploadCaption');
  const confirmBtn   = document.getElementById('galleryConfirmUpload');
  const cancelBtn    = document.getElementById('galleryCancelUpload');
  if (!dropZone) return;

  browseBtn.addEventListener('click', () => input.click());
  input.addEventListener('change', e => { if (e.target.files[0]) loadGalleryFile(e.target.files[0]); });

  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault(); dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) loadGalleryFile(file);
  });

  function loadGalleryFile(file) {
    const reader = new FileReader();
    reader.onload = ev => {
      galleryUploadData = ev.target.result;
      preview.src = galleryUploadData;
      dropZone.querySelector('.gallery-upload-inner').classList.add('hidden');
      form.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  }

  confirmBtn.addEventListener('click', () => {
    if (!galleryUploadData) return;
    const caption = captionInput.value.trim();
    const capsule = {
      id: Date.now(),
      type: 'photo',
      title: caption || 'Gallery Photo',
      caption,
      photoData: galleryUploadData,
      message: '',
      mood: 'joy',
      createdAt: Date.now(),
      unlockAt: Date.now(),
      by: STATE.currentUser ? STATE.currentUser.name : 'Us'
    };
    STATE.capsules.unshift(capsule);
    saveState();
    updateDashboard();
    // reset
    galleryUploadData = null;
    preview.src = '';
    captionInput.value = '';
    form.classList.add('hidden');
    dropZone.querySelector('.gallery-upload-inner').classList.remove('hidden');
    input.value = '';
    renderGallery();
    showToast('Photo added to gallery ✨');
  });

  cancelBtn.addEventListener('click', () => {
    galleryUploadData = null;
    preview.src = '';
    captionInput.value = '';
    form.classList.add('hidden');
    dropZone.querySelector('.gallery-upload-inner').classList.remove('hidden');
    input.value = '';
  });
}

function showToast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.cssText = `position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(20px);
    background:rgba(14,40,64,0.95);border:1px solid rgba(232,200,128,0.3);
    color:#E8C9A0;padding:10px 22px;border-radius:30px;font-size:0.9rem;
    z-index:9999;opacity:0;transition:all 0.3s ease;pointer-events:none;`;
  document.body.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
  setTimeout(() => {
    t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(10px)';
    setTimeout(() => t.remove(), 300);
  }, 2200);
}


const audioEl = document.getElementById('audioPlayer');

function renderMusic() {
  const list  = document.getElementById('musicList');
  const empty = document.getElementById('musicEmpty');
  list.innerHTML = '';

  musicQueue = STATE.capsules.filter(c => c.type === 'music').sort((a,b) => b.createdAt - a.createdAt);

  if (musicQueue.length === 0) { empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');

  musicQueue.forEach((c, idx) => {
    const locked = Date.now() < c.unlockAt;
    const item   = document.createElement('div');
    item.className = `music-item${locked ? ' locked' : ''}${idx === currentTrackIdx ? ' active' : ''}`;
    item.dataset.idx = idx;
    const daysLeft = locked ? Math.ceil((c.unlockAt - Date.now()) / 86400000) : 0;

    item.innerHTML = `
      <div class="music-note-icon">🎵</div>
      <div class="music-info">
        <div class="music-song-title">${escHtml(c.songTitle || c.title || 'Untitled Song')}</div>
        <div class="music-song-artist">${escHtml(c.songArtist || 'Unknown Artist')}</div>
        ${c.songNote ? `<div class="music-song-note">${escHtml(c.songNote.slice(0,80))}…</div>` : ''}
      </div>
      ${locked ? `<span class="music-locked-badge">🔒 ${daysLeft}d</span>` : ''}
    `;
    if (!locked) {
      item.addEventListener('click', () => {
        currentTrackIdx = idx;
        loadTrack(idx);
        renderMusicList();
      });
    } else {
      item.addEventListener('click', () => showLockedModal(c));
    }
    list.appendChild(item);
  });
}

function renderMusicList() {
  document.querySelectorAll('.music-item').forEach((el, i) => {
    el.classList.toggle('active', i === currentTrackIdx);
  });
}

function loadTrack(idx) {
  if (idx < 0 || idx >= musicQueue.length) return;
  const c = musicQueue[idx];
  document.getElementById('npTitle').textContent  = c.songTitle  || c.title || 'Untitled';
  document.getElementById('npArtist').textContent = c.songArtist || 'Unknown Artist';
  if (c.musicFileData) {
    audioEl.src = c.musicFileData;
    audioEl.play().then(() => {
      document.getElementById('vinylDisc').classList.add('spinning');
      document.getElementById('playPauseBtn').textContent = '⏸';
    }).catch(() => {});
  } else {
    audioEl.src = '';
    document.getElementById('playPauseBtn').textContent = '▶';
  }
}

document.getElementById('playPauseBtn').addEventListener('click', () => {
  if (!audioEl.src || audioEl.src === window.location.href) return;
  if (audioEl.paused) {
    audioEl.play();
    document.getElementById('playPauseBtn').textContent = '⏸';
    document.getElementById('vinylDisc').classList.add('spinning');
  } else {
    audioEl.pause();
    document.getElementById('playPauseBtn').textContent = '▶';
    document.getElementById('vinylDisc').classList.remove('spinning');
  }
});
document.getElementById('prevBtn').addEventListener('click', () => {
  if (currentTrackIdx > 0) { currentTrackIdx--; loadTrack(currentTrackIdx); renderMusicList(); }
});
document.getElementById('nextBtn').addEventListener('click', () => {
  if (currentTrackIdx < musicQueue.length - 1) { currentTrackIdx++; loadTrack(currentTrackIdx); renderMusicList(); }
});
audioEl.addEventListener('ended', () => {
  document.getElementById('vinylDisc').classList.remove('spinning');
  document.getElementById('playPauseBtn').textContent = '▶';
  if (currentTrackIdx < musicQueue.length - 1) {
    currentTrackIdx++; loadTrack(currentTrackIdx); renderMusicList();
  }
});
audioEl.addEventListener('timeupdate', () => {
  const dur = audioEl.duration || 0;
  const cur = audioEl.currentTime || 0;
  document.getElementById('musicSeek').value = dur ? (cur / dur) * 100 : 0;
  document.getElementById('currentTime').textContent = fmtTime(cur);
  document.getElementById('totalTime').textContent   = fmtTime(dur);
});
document.getElementById('musicSeek').addEventListener('input', e => {
  if (audioEl.duration) audioEl.currentTime = (e.target.value / 100) * audioEl.duration;
});

/* ──────────────────────────────────────────────────────
   MILESTONES PAGE
────────────────────────────────────────────────────── */
function renderMilestones() {
  const grid = document.getElementById('milestonesGrid');
  grid.innerHTML = '';

  if (!STATE.profile) return;

  const daysTogether = STATE.profile.anniversary
    ? Math.floor((Date.now() - new Date(STATE.profile.anniversary).getTime()) / 86400000)
    : 0;
  const totalCapsules = STATE.capsules.length;

  const milestones = [
    { icon:'💌', title:'First Letter',   desc:'The first sealed capsule sent.',     achieved: totalCapsules >= 1, target:1,   type:'capsules' },
    { icon:'📚', title:'10 Capsules',    desc:'Ten letters sealed on the wind.',    achieved: totalCapsules >= 10, target:10, type:'capsules' },
    { icon:'🌸', title:'1 Month Together', desc:'30 days of shared tomorrows.',     achieved: daysTogether >= 30,  daysLeft: Math.max(0, 30  - daysTogether) },
    { icon:'🌿', title:'3 Months',       desc:'A season of love blooming.',         achieved: daysTogether >= 90,  daysLeft: Math.max(0, 90  - daysTogether) },
    { icon:'🌻', title:'6 Months',       desc:'Half a year of beautiful moments.',  achieved: daysTogether >= 180, daysLeft: Math.max(0, 180 - daysTogether) },
    { icon:'🎊', title:'1 Year',         desc:'A full journey around the sun.',     achieved: daysTogether >= 365, daysLeft: Math.max(0, 365 - daysTogether) },
    { icon:'🔥', title:'7-Day Streak',   desc:'Seven consecutive days of love.',    achieved: STATE.streak >= 7   },
    { icon:'💫', title:'30-Day Streak',  desc:'A month of daily connection.',       achieved: STATE.streak >= 30  },
    { icon:'🎵', title:'First Song',     desc:'A melody sealed for the heart.',     achieved: STATE.capsules.some(c => c.type === 'music') },
    { icon:'📸', title:'First Photo',    desc:'A memory preserved in light.',       achieved: STATE.capsules.some(c => c.type === 'photo') },
    { icon:'💍', title:'2 Years',        desc:'Two years. A foundation of gold.',   achieved: daysTogether >= 730, daysLeft: Math.max(0, 730 - daysTogether) },
    { icon:'🌟', title:'5 Years',        desc:'Five years. An enduring star.',      achieved: daysTogether >= 1825, daysLeft: Math.max(0, 1825 - daysTogether) },
  ];

  milestones.forEach(m => {
    const card = document.createElement('div');
    card.className = `milestone-card${m.achieved ? ' achieved' : ''}`;
    let countdown = '';
    if (!m.achieved && m.daysLeft !== undefined) {
      countdown = `<div class="milestone-countdown">${m.daysLeft} days to go</div>`;
    }
    card.innerHTML = `
      <div class="milestone-icon">${m.icon}</div>
      <div class="milestone-title">${m.achieved ? '✓ ' : ''}${m.title}</div>
      <div class="milestone-desc">${m.desc}</div>
      ${countdown}
    `;
    grid.appendChild(card);
  });
}

/* ──────────────────────────────────────────────────────
   SETTINGS PAGE
────────────────────────────────────────────────────── */
function renderSettings() {
  if (!STATE.profile) return;
  document.getElementById('settingCupleName').value  = STATE.profile.coupleName || '';
  document.getElementById('settingP1').value          = STATE.profile.p1 || '';
  document.getElementById('settingP2').value          = STATE.profile.p2 || '';
  document.getElementById('settingAnniversary').value = STATE.profile.anniversary || '';
}

document.getElementById('saveSettingsBtn').addEventListener('click', () => {
  if (!STATE.profile) return;
  STATE.profile.coupleName  = document.getElementById('settingCupleName').value.trim();
  STATE.profile.p1          = document.getElementById('settingP1').value.trim();
  STATE.profile.p2          = document.getElementById('settingP2').value.trim();
  STATE.profile.anniversary = document.getElementById('settingAnniversary').value;
  saveState();
  refreshNavUser();
  alert('Settings saved!');
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(STATE, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'wind-remembers-backup.json';
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('importInput').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (data.profile && data.capsules) {
        if (confirm('This will replace all current data. Continue?')) {
          STATE = { ...STATE, ...data };
          saveState();
          renderSettings();
          refreshNavUser();
          alert('Story imported successfully!');
        }
      } else {
        alert('Invalid backup file.');
      }
    } catch {
      alert('Could not read the file.');
    }
  };
  reader.readAsText(file);
});

document.getElementById('resetBtn').addEventListener('click', () => {
  if (confirm('Are you absolutely sure? This will delete everything permanently.')) {
    localStorage.removeItem(STORE_KEY);
    localStorage.removeItem(DAILY_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    location.reload();
  }
});

/* ──────────────────────────────────────────────────────
   REVEAL MODAL
────────────────────────────────────────────────────── */
function showRevealModal(c) {
  const modal = document.getElementById('revealModal');
  document.getElementById('modalMoodIcon').textContent = MOOD_ICONS[c.mood] || '✉';
  document.getElementById('modalTitle').textContent    = c.title || 'Untitled Letter';
  document.getElementById('modalMeta').textContent =
    `From ${c.fromName || c.from} · ${formatDate(c.createdAt)}`;

  const body = document.getElementById('modalBody');
  body.innerHTML = '';

  if (c.type === 'message') {
    const p = document.createElement('p');
    p.style.whiteSpace = 'pre-wrap';
    p.textContent = c.message || '';
    body.appendChild(p);
  } else if (c.type === 'photo') {
    if (c.photoData) {
      const img = document.createElement('img');
      img.src = c.photoData;
      img.alt = c.title || 'Photo memory';
      img.style.cssText = 'width:100%;border-radius:12px;margin-bottom:10px;';
      body.appendChild(img);
    }
    if (c.caption) {
      const cap = document.createElement('p');
      cap.className = 'caption-text';
      cap.textContent = c.caption;
      body.appendChild(cap);
    }
  } else if (c.type === 'music') {
    const songDiv = document.createElement('div');
    songDiv.style.cssText = 'text-align:center;padding:20px 0;';
    songDiv.innerHTML = `
      <div style="font-size:3rem;margin-bottom:12px;">🎵</div>
      <div style="font-size:1.4rem;font-family:Playfair Display,serif;color:#F0B830;margin-bottom:6px;">
        ${escHtml(c.songTitle || 'Unknown Title')}
      </div>
      <div style="color:#C8A882;margin-bottom:16px;">${escHtml(c.songArtist || 'Unknown Artist')}</div>
      ${c.songNote ? `<p style="font-style:italic;color:#E8D5B0;line-height:1.7;">${escHtml(c.songNote)}</p>` : ''}
    `;
    body.appendChild(songDiv);
    if (c.musicFileData) {
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.src      = c.musicFileData;
      audio.style.cssText = 'width:100%;margin-top:16px;';
      body.appendChild(audio);
    }
  }

  modal.classList.remove('hidden');
}

document.getElementById('modalClose').addEventListener('click',    () => document.getElementById('revealModal').classList.add('hidden'));
document.getElementById('modalCloseBtn').addEventListener('click', () => document.getElementById('revealModal').classList.add('hidden'));
document.getElementById('revealModal').addEventListener('click', e => {
  if (e.target === document.getElementById('revealModal'))
    document.getElementById('revealModal').classList.add('hidden');
});

/* ──────────────────────────────────────────────────────
   LOCKED MODAL
────────────────────────────────────────────────────── */
function showLockedModal(c) {
  const modal   = document.getElementById('lockedModal');
  const daysLeft = Math.ceil((c.unlockAt - Date.now()) / 86400000);
  const hours    = Math.floor(((c.unlockAt - Date.now()) % 86400000) / 3600000);
  document.getElementById('lockedMessage').textContent =
    `"${c.title || 'This letter'}" is sealed by the wind.`;
  document.getElementById('lockedCountdown').textContent =
    daysLeft > 0 ? `Opens in ${daysLeft} day${daysLeft!==1?'s':''} and ${hours}h`
                 : `Opens in ${hours} hours`;
  modal.classList.remove('hidden');
}
document.getElementById('lockedModalClose').addEventListener('click',  () => document.getElementById('lockedModal').classList.add('hidden'));
document.getElementById('lockedCloseBtn').addEventListener('click',    () => document.getElementById('lockedModal').classList.add('hidden'));
document.getElementById('lockedModal').addEventListener('click', e => {
  if (e.target === document.getElementById('lockedModal'))
    document.getElementById('lockedModal').classList.add('hidden');
});

/* ──────────────────────────────────────────────────────
   CONFETTI & HEARTS
────────────────────────────────────────────────────── */
// Confetti and hearts effects removed for clean experience
function spawnConfetti() {}
function spawnHearts() {}

/* ──────────────────────────────────────────────────────
   UTILS
────────────────────────────────────────────────────── */
function escHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });
}

function fmtTime(s) {
  if (isNaN(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2,'0')}`;
}

function ordinal(n) {
  const s = ['th','st','nd','rd'];
  const v = n % 100;
  return n + (s[(v-20)%10] || s[v] || s[0]);
}

/* ──────────────────────────────────────────────────────
   KEYBOARD SHORTCUTS
────────────────────────────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('revealModal').classList.add('hidden');
    document.getElementById('lockedModal').classList.add('hidden');
  }
});

/* ──────────────────────────────────────────────────────
   PERIODIC REFRESH (anniversary / unlock checks)
────────────────────────────────────────────────────── */
setInterval(() => {
  if (currentPage === 'dashboard') renderDashboard();
}, 60000);


/* ──────────────────────────────────────────────────────
   MOVIES PAGE
────────────────────────────────────────────────────── */
let selectedRating = 0;
let moviePosterData = null;

function initMoviesPage() {
  // Rating picker
  const stars = document.querySelectorAll('.rating-star');
  stars.forEach(star => {
    star.addEventListener('click', () => {
      selectedRating = parseInt(star.dataset.val);
      updateStars();
    });
    star.addEventListener('mouseenter', () => {
      const val = parseInt(star.dataset.val);
      stars.forEach(s => s.classList.toggle('active', parseInt(s.dataset.val) <= val));
    });
  });
  document.getElementById('ratingPicker').addEventListener('mouseleave', () => updateStars());

  // Movie poster upload
  const posterDrop    = document.getElementById('moviePosterDrop');
  const posterInput   = document.getElementById('moviePosterInput');
  const posterBrowse  = document.getElementById('moviePosterBrowseBtn');
  const posterPreview = document.getElementById('moviePosterPreview');
  const posterClear   = document.getElementById('moviePosterClear');
  const posterInner   = document.getElementById('moviePosterDropInner');

  if (posterBrowse) posterBrowse.addEventListener('click', () => posterInput.click());
  if (posterInput) posterInput.addEventListener('change', e => {
    if (e.target.files[0]) loadMoviePoster(e.target.files[0]);
  });
  if (posterDrop) {
    posterDrop.addEventListener('dragover', e => { e.preventDefault(); posterDrop.classList.add('drag-over'); });
    posterDrop.addEventListener('dragleave', () => posterDrop.classList.remove('drag-over'));
    posterDrop.addEventListener('drop', e => {
      e.preventDefault(); posterDrop.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) loadMoviePoster(file);
    });
  }
  if (posterClear) posterClear.addEventListener('click', () => clearMoviePoster());

  function loadMoviePoster(file) {
    const reader = new FileReader();
    reader.onload = ev => {
      moviePosterData = ev.target.result;
      posterPreview.src = moviePosterData;
      posterPreview.classList.remove('hidden');
      posterInner.classList.add('hidden');
      posterClear.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  }

  function clearMoviePoster() {
    moviePosterData = null;
    posterPreview.src = '';
    posterPreview.classList.add('hidden');
    posterInner.classList.remove('hidden');
    posterClear.classList.add('hidden');
    posterInput.value = '';
  }

  // Add movie button
  document.getElementById('addMovieBtn').addEventListener('click', () => {
    const title = document.getElementById('movieTitle').value.trim();
    if (!title) { alert('Please enter a movie title.'); return; }
    const movie = {
      id: Date.now(),
      title,
      date: document.getElementById('movieDate').value || null,
      rating: selectedRating,
      note: document.getElementById('movieNote').value.trim(),
      poster: moviePosterData || null,
      addedBy: STATE.currentUser ? STATE.currentUser.name : 'Us'
    };
    if (!STATE.movies) STATE.movies = [];
    STATE.movies.unshift(movie);
    saveState();
    // reset form
    document.getElementById('movieTitle').value = '';
    document.getElementById('movieDate').value = '';
    document.getElementById('movieNote').value = '';
    selectedRating = 0;
    updateStars();
    clearMoviePoster();
    renderMovies();
    showToast('Movie added to your list 🎬');
  });

  // Set default date to today
  const today = new Date().toISOString().split('T')[0];
  if (!document.getElementById('movieDate').value) {
    document.getElementById('movieDate').value = today;
  }
}

function updateStars() {
  document.querySelectorAll('.rating-star').forEach(s => {
    s.classList.toggle('active', parseInt(s.dataset.val) <= selectedRating);
  });
}

function renderMovies() {
  const list  = document.getElementById('moviesList');
  const empty = document.getElementById('moviesEmpty');
  const title = document.getElementById('moviesCountTitle');
  if (!list) return;
  list.innerHTML = '';

  const movies = STATE.movies || [];
  title.textContent = `Our Films Together (${movies.length})`;

  if (movies.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  movies.forEach(m => {
    const card = document.createElement('div');
    card.className = 'movie-card';
    const stars = m.rating ? '★'.repeat(m.rating) + '☆'.repeat(5 - m.rating) : '';
    const dateStr = m.date ? new Date(m.date + 'T12:00:00').toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' }) : '';
    const posterHTML = m.poster
      ? `<img class="movie-poster-img" src="${m.poster}" alt="${escHtml(m.title)} poster" />`
      : `<div class="movie-poster-placeholder">🎬</div>`;
    card.innerHTML = `
      ${posterHTML}
      <div class="movie-info">
        <div class="movie-title">${escHtml(m.title)}</div>
        ${dateStr ? `<div class="movie-meta">Watched ${dateStr}</div>` : ''}
        ${stars ? `<div class="movie-stars">${stars}</div>` : ''}
        ${m.note ? `<div class="movie-note">"${escHtml(m.note)}"</div>` : ''}
      </div>
      <div class="movie-watched-badge">Watched ✓</div>
      <button class="movie-delete-btn" data-id="${m.id}">Remove</button>
    `;
    card.querySelector('.movie-delete-btn').addEventListener('click', () => {
      if (confirm('Remove this movie from your list?')) {
        STATE.movies = STATE.movies.filter(mv => mv.id !== m.id);
        saveState();
        renderMovies();
      }
    });
    list.appendChild(card);
  });
}

// Default movies to show on first load
function seedDefaultMovies() {
  if (!STATE.movies) STATE.movies = [];
  if (STATE.movies.length > 0) return; // don't overwrite user movies
  const defaults = [
    { id: 'seed1', title: 'The Wind Rises', date: null, rating: 5, note: 'The one that started everything for us. "The wind rises! We must try to live."', createdAt: Date.now() - 86400000*10 },
    { id: 'seed2', title: 'Spirited Away', date: null, rating: 5, note: 'A world that feels like a dream we shared.', createdAt: Date.now() - 86400000*8 },
    { id: 'seed3', title: 'My Neighbor Totoro', date: null, rating: 5, note: 'Simple, warm, and perfect. Like a Sunday afternoon together.', createdAt: Date.now() - 86400000*6 },
    { id: 'seed4', title: 'Princess Mononoke', date: null, rating: 4, note: 'The way we held each other during the intense parts.', createdAt: Date.now() - 86400000*4 },
    { id: 'seed5', title: "Howl's Moving Castle", date: null, rating: 5, note: 'You said I reminded you of Sophie. I still think about that.', createdAt: Date.now() - 86400000*2 },
  ];
  STATE.movies = defaults;
  saveState();
}

// Init movies page on first load
document.addEventListener('DOMContentLoaded', () => {
  // delayed init so STATE is loaded first
  setTimeout(() => {
    seedDefaultMovies();
    initMoviesPage();
  }, 300);
});
