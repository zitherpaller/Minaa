"use client";

import { useEffect, useRef, useState } from "react";

/* ═══════════════════════════════════════════════════
   ZIP Builder — pure TypeScript, no dependencies
═══════════════════════════════════════════════════ */
function uint16LE(n: number): number[] {
  return [n & 0xff, (n >> 8) & 0xff];
}
function uint32LE(n: number): number[] {
  n = n >>> 0;
  return [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff];
}
function crc32(data: Uint8Array): number {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c;
  }
  let crc = 0xffffffff;
  for (const b of data) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function concat(...arrays: Uint8Array[]): Uint8Array {
  const len = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}
function enc(s: string): Uint8Array { return new TextEncoder().encode(s); }
function bytes(...ns: number[]): Uint8Array { return new Uint8Array(ns); }

function zipEntry(filename: string, content: string) {
  const nameB    = enc(filename);
  const contentB = enc(content);
  const crc      = crc32(contentB);
  const size     = contentB.length;
  const local    = concat(
    bytes(0x50, 0x4b, 0x03, 0x04),
    bytes(...uint16LE(0x14)),
    bytes(...uint16LE(0x00)),
    bytes(...uint16LE(0x00)),
    bytes(...uint16LE(0x00)),
    bytes(...uint16LE(0x00)),
    bytes(...uint32LE(crc)),
    bytes(...uint32LE(size)),
    bytes(...uint32LE(size)),
    bytes(...uint16LE(nameB.length)),
    bytes(...uint16LE(0)),
    nameB
  );
  return { local, contentB, nameB, crc, size };
}

function buildZip(files: [string, string][]): Uint8Array {
  const entries = files.map(([n, c]) => zipEntry(n, c));
  const parts: Uint8Array[] = [];
  const dirs:  Uint8Array[] = [];
  let offset = 0;

  for (const e of entries) {
    const fo = offset;
    parts.push(e.local, e.contentB);
    offset += e.local.length + e.contentB.length;
    dirs.push(concat(
      bytes(0x50, 0x4b, 0x01, 0x02),
      bytes(...uint16LE(0x14)), bytes(...uint16LE(0x14)),
      bytes(...uint16LE(0x00)), bytes(...uint16LE(0x00)),
      bytes(...uint16LE(0x00)), bytes(...uint16LE(0x00)),
      bytes(...uint32LE(e.crc)),
      bytes(...uint32LE(e.size)), bytes(...uint32LE(e.size)),
      bytes(...uint16LE(e.nameB.length)),
      bytes(...uint16LE(0)), bytes(...uint16LE(0)),
      bytes(...uint16LE(0)), bytes(...uint16LE(0)),
      bytes(...uint32LE(0)),
      bytes(...uint32LE(fo)),
      e.nameB
    ));
  }

  const cs  = offset;
  const cBuf = concat(...dirs);
  const eocd = concat(
    bytes(0x50, 0x4b, 0x05, 0x06),
    bytes(...uint16LE(0)), bytes(...uint16LE(0)),
    bytes(...uint16LE(entries.length)), bytes(...uint16LE(entries.length)),
    bytes(...uint32LE(cBuf.length)),
    bytes(...uint32LE(cs)),
    bytes(...uint16LE(0))
  );
  return concat(...parts, cBuf, eocd);
}

/* ═══════════════════════════════════════════════════
   FILE SOURCES
═══════════════════════════════════════════════════ */
const INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Where Wind Remembers — Time Capsule</title>
  <link rel="stylesheet" href="style.css" />
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Crimson+Text:ital,wght@0,400;0,600;1,400&family=Caveat:wght@400;500;600;700&display=swap" rel="stylesheet" />
</head>
<body>
<canvas id="windCanvas"></canvas>
<div id="loadingScreen">
  <div class="loading-inner">
    <div class="windmill-wrap">
      <svg class="windmill" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <g class="windmill-blades" transform-origin="40 40">
          <ellipse cx="40" cy="18" rx="7" ry="18" fill="#F7C948" opacity="0.9"/>
          <ellipse cx="62" cy="62" rx="18" ry="7" fill="#E8956D" opacity="0.9" transform="rotate(60,40,40)"/>
          <ellipse cx="18" cy="62" rx="18" ry="7" fill="#C8A882" opacity="0.9" transform="rotate(-60,40,40)"/>
        </g>
        <circle cx="40" cy="40" r="6" fill="#2C4A6E"/>
        <line x1="40" y1="46" x2="40" y2="80" stroke="#2C4A6E" stroke-width="3" stroke-linecap="round"/>
      </svg>
    </div>
    <p class="loading-text">The wind rises... we must try to live.</p>
    <div class="loading-bar"><div class="loading-fill"></div></div>
  </div>
</div>
<div id="authScreen" class="screen hidden">
  <div class="auth-bg-art"></div>
  <div class="auth-card">
    <div class="auth-header">
      <div class="crane-logo">
        <svg viewBox="0 0 60 50" xmlns="http://www.w3.org/2000/svg" class="crane-svg">
          <path d="M30 5 L15 25 L30 20 L45 25 Z" fill="#F7C948" opacity="0.9"/>
          <path d="M30 20 L20 35 L30 30 L40 35 Z" fill="#E8956D" opacity="0.9"/>
          <path d="M28 30 L22 45 L30 38 Z" fill="#C8A882"/>
          <path d="M32 30 L38 45 L30 38 Z" fill="#C8A882"/>
          <path d="M15 25 L5 20 L20 22 Z" fill="#F7C948" opacity="0.7"/>
          <path d="M45 25 L55 20 L40 22 Z" fill="#F7C948" opacity="0.7"/>
        </svg>
      </div>
      <h1 class="auth-title">Where Wind Remembers</h1>
      <p class="auth-subtitle">A time capsule for two hearts</p>
    </div>
    <div class="auth-tabs">
      <button class="tab-btn active" data-tab="login">Return Home</button>
      <button class="tab-btn" data-tab="signup">Begin Journey</button>
    </div>
    <form id="loginForm" class="auth-form">
      <div class="form-group">
        <label>Your Name</label>
        <input type="text" id="loginName" placeholder="e.g. Jiro or Naoko" required />
      </div>
      <div class="form-group">
        <label>Passphrase</label>
        <input type="password" id="loginPass" placeholder="Your secret phrase" required />
      </div>
      <div class="form-group">
        <label>Your Role</label>
        <select id="loginRole">
          <option value="partner1">Partner 1 (Sender)</option>
          <option value="partner2">Partner 2 (Receiver)</option>
        </select>
      </div>
      <button type="submit" class="btn-primary">Open the Wind Door</button>
      <p class="auth-error hidden" id="loginError">Passphrase does not match our records.</p>
    </form>
    <form id="signupForm" class="auth-form hidden">
      <div class="form-group">
        <label>Couple Name / Story Title</label>
        <input type="text" id="coupleName" placeholder="e.g. Jiro &amp; Naoko's Letters" required />
      </div>
      <div class="form-group">
        <label>Partner 1 Name</label>
        <input type="text" id="p1Name" placeholder="Name" required />
      </div>
      <div class="form-group">
        <label>Partner 2 Name</label>
        <input type="text" id="p2Name" placeholder="Name" required />
      </div>
      <div class="form-group">
        <label>Shared Passphrase</label>
        <input type="password" id="signupPass" placeholder="Something only you two know" required />
      </div>
      <div class="form-group">
        <label>Anniversary Date</label>
        <input type="date" id="anniversaryDate" />
      </div>
      <div class="form-group">
        <label>Your Role</label>
        <select id="signupRole">
          <option value="partner1">I am Partner 1</option>
          <option value="partner2">I am Partner 2</option>
        </select>
      </div>
      <button type="submit" class="btn-primary">Begin Our Story</button>
    </form>
    <div class="auth-demo-note">
      &#x2728; Demo: Name = <strong>Jiro</strong>, Pass = <strong>windrise</strong>, Role = Partner 1
    </div>
  </div>
  <div class="petal-container" id="authPetals"></div>
</div>
<div id="appScreen" class="screen hidden">
  <nav class="top-nav">
    <div class="nav-brand">
      <svg viewBox="0 0 30 25" xmlns="http://www.w3.org/2000/svg" class="nav-crane">
        <path d="M15 2 L7 12 L15 10 L23 12 Z" fill="#F7C948"/>
        <path d="M15 10 L10 18 L15 15 L20 18 Z" fill="#E8956D"/>
        <path d="M14 15 L11 22 L15 19 Z" fill="#C8A882"/>
        <path d="M16 15 L19 22 L15 19 Z" fill="#C8A882"/>
      </svg>
      <span id="navTitle">Where Wind Remembers</span>
    </div>
    <div class="nav-right">
      <div class="streak-badge" id="streakBadge">
        <span class="flame">&#x1F525;</span>
        <span id="streakCount">0</span>
      </div>
      <div class="nav-user" id="navUser">
        <span id="navUserName">Partner</span>
        <button class="btn-logout" id="logoutBtn">Leave</button>
      </div>
    </div>
  </nav>
  <div class="app-tabs">
    <button class="app-tab active" data-page="dashboard">Timeline</button>
    <button class="app-tab" data-page="compose">Compose</button>
    <button class="app-tab" data-page="gallery">Gallery</button>
    <button class="app-tab" data-page="music">Music Room</button>
    <button class="app-tab" data-page="milestones">Milestones</button>
    <button class="app-tab" data-page="settings">Settings</button>
  </div>
  <div class="page active" id="page-dashboard">
    <div class="page-hero">
      <div class="hero-text">
        <h2 id="heroTitle">Our Story So Far</h2>
        <p id="heroSubtitle">Every word a paper crane, carried on the wind.</p>
      </div>
      <div class="hero-stats">
        <div class="stat-pill"><span class="stat-num" id="statMessages">0</span><span class="stat-label">Messages</span></div>
        <div class="stat-pill"><span class="stat-num" id="statPhotos">0</span><span class="stat-label">Photos</span></div>
        <div class="stat-pill"><span class="stat-num" id="statSongs">0</span><span class="stat-label">Songs</span></div>
        <div class="stat-pill"><span class="stat-num" id="statDays">0</span><span class="stat-label">Days Together</span></div>
      </div>
    </div>
    <div class="anniversary-card" id="anniversaryCard">
      <div class="anni-icon">&#x2665;</div>
      <div class="anni-info">
        <p class="anni-label">Next Anniversary</p>
        <p class="anni-countdown" id="anniCountdown">Set your anniversary date in Settings</p>
      </div>
    </div>
    <div class="daily-limits-card">
      <h3 class="section-title">Today's Letters</h3>
      <div class="limits-grid">
        <div class="limit-item"><div class="limit-icon">&#x2709;&#xFE0F;</div><div class="limit-bar-wrap"><div class="limit-bar-fill" id="msgLimitBar" style="width:0%"></div></div><span id="msgLimitText">0 / 1</span></div>
        <div class="limit-item"><div class="limit-icon">&#x1F4F7;</div><div class="limit-bar-wrap"><div class="limit-bar-fill" id="photoLimitBar" style="width:0%"></div></div><span id="photoLimitText">0 / 1</span></div>
        <div class="limit-item"><div class="limit-icon">&#x1F3B5;</div><div class="limit-bar-wrap"><div class="limit-bar-fill" id="musicLimitBar" style="width:0%"></div></div><span id="musicLimitText">0 / 1</span></div>
      </div>
    </div>
    <div class="timeline-section">
      <h3 class="section-title">Letters on the Wind</h3>
      <div class="timeline" id="timeline"></div>
      <div class="empty-state hidden" id="timelineEmpty"><div class="empty-crane">&#x1F426;</div><p>No messages yet. Write the first word of your story.</p></div>
    </div>
  </div>
  <div class="page hidden" id="page-compose">
    <div class="compose-hero"><h2>Compose a Letter</h2><p>Sealed with wind, opened at the right moment.</p></div>
    <div class="compose-card">
      <div class="form-row">
        <div class="form-group"><label>Letter Type</label><select id="capsuleType"><option value="message">Written Message &#x2709;</option><option value="photo">Photo Memory &#x1F4F7;</option><option value="music">Music Note &#x1F3B5;</option></select></div>
        <div class="form-group"><label>Unlock After</label><select id="unlockAfter"><option value="0">Open Immediately</option><option value="1">1 Day</option><option value="3">3 Days</option><option value="7">1 Week</option><option value="14">2 Weeks</option><option value="30">1 Month</option><option value="90">3 Months</option><option value="180">6 Months</option><option value="365">1 Year</option><option value="custom">Custom Date...</option></select></div>
      </div>
      <div class="form-group hidden" id="customDateGroup"><label>Specific Unlock Date</label><input type="datetime-local" id="customUnlockDate" /></div>
      <div class="form-group"><label>Title <span class="label-hint">(optional)</span></label><input type="text" id="capsuleTitle" placeholder="e.g. For the day the cherry blossoms bloom..." /></div>
      <div class="form-group" id="messageGroup"><label>Your Letter</label><textarea id="capsuleMessage" rows="7" placeholder="Write your heart out... Let the wind carry these words."></textarea><div class="char-count"><span id="charCount">0</span> / 2000</div></div>
      <div class="form-group hidden" id="photoGroup">
        <label>Upload a Photo Memory</label>
        <div class="drop-zone" id="dropZone"><div class="drop-inner"><div class="drop-icon">&#x1F4F7;</div><p>Drag &amp; drop a photo here</p><span>or</span><button type="button" class="btn-secondary" id="browseBtn">Browse Files</button><input type="file" id="photoInput" accept="image/*" class="hidden" /></div><img id="photoPreview" class="hidden" alt="Photo preview" /></div>
        <div class="form-group" style="margin-top:12px"><label>Caption <span class="label-hint">(optional)</span></label><input type="text" id="photoCaption" placeholder="What does this moment mean to you?" /></div>
      </div>
      <div class="form-group hidden" id="musicGroup">
        <label>Song Title</label><input type="text" id="songTitle" placeholder="e.g. Naoko's Theme" />
        <label style="margin-top:12px">Artist</label><input type="text" id="songArtist" placeholder="e.g. Joe Hisaishi" />
        <label style="margin-top:12px">Why this song?</label><textarea id="songNote" rows="3" placeholder="Tell the story of this song..."></textarea>
        <label style="margin-top:12px">Audio File <span class="label-hint">(optional)</span></label>
        <div class="drop-zone mini" id="musicDropZone"><div class="drop-inner"><div class="drop-icon">&#x1F3B6;</div><p>Drop audio file here or</p><button type="button" class="btn-secondary" id="musicBrowseBtn">Browse</button><input type="file" id="musicInput" accept="audio/*" class="hidden" /></div><span id="musicFileName" class="music-filename hidden"></span></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Mood</label><div class="mood-picker" id="moodPicker"><button type="button" class="mood-btn active" data-mood="love">&#x2665; Love</button><button type="button" class="mood-btn" data-mood="longing">&#x1F319; Longing</button><button type="button" class="mood-btn" data-mood="joy">&#x2600; Joy</button><button type="button" class="mood-btn" data-mood="nostalgia">&#x1F343; Memory</button><button type="button" class="mood-btn" data-mood="hope">&#x2728; Hope</button></div></div>
      </div>
      <div class="compose-actions"><button class="btn-primary" id="sendCapsuleBtn"><span class="btn-icon">&#x1F4DC;</span> Seal &amp; Send</button><button class="btn-ghost" id="clearComposeBtn">Clear</button></div>
      <div class="compose-notice" id="composeNotice"></div>
    </div>
  </div>
  <div class="page hidden" id="page-gallery">
    <div class="page-header-simple"><h2>Photo Gallery</h2><p>Memories kept in light and shadow</p></div>
    <div class="gallery-filters"><button class="filter-btn active" data-filter="all">All</button><button class="filter-btn" data-filter="unlocked">Unlocked</button><button class="filter-btn" data-filter="locked">Sealed</button></div>
    <div class="gallery-grid" id="galleryGrid"></div>
    <div class="empty-state hidden" id="galleryEmpty"><div class="empty-crane">&#x1F5BC;</div><p>No photos yet. Seal a memory in the Compose tab.</p></div>
  </div>
  <div class="page hidden" id="page-music">
    <div class="music-room-hero"><div class="vinyl-wrap"><div class="vinyl" id="vinylDisc"></div></div><div class="now-playing" id="nowPlayingSection"><p class="np-label">Now Playing</p><p class="np-title" id="npTitle">No song selected</p><p class="np-artist" id="npArtist">Choose a song below</p></div></div>
    <div class="music-controls" id="musicPlayerControls"><button class="ctrl-btn" id="prevBtn">&#x23EE;</button><button class="ctrl-btn play-btn" id="playPauseBtn">&#x25B6;</button><button class="ctrl-btn" id="nextBtn">&#x23ED;</button></div>
    <div class="music-progress-wrap"><span id="currentTime">0:00</span><input type="range" id="musicSeek" min="0" max="100" value="0" class="music-seek" /><span id="totalTime">0:00</span></div>
    <audio id="audioPlayer"></audio>
    <div class="music-list-section"><h3 class="section-title">Song Capsules</h3><div class="music-list" id="musicList"></div><div class="empty-state hidden" id="musicEmpty"><div class="empty-crane">&#x1F3B5;</div><p>No songs sealed yet. Add music in the Compose tab.</p></div></div>
  </div>
  <div class="page hidden" id="page-milestones">
    <div class="page-header-simple"><h2>Milestones &amp; Anniversaries</h2><p>The calendar of our love</p></div>
    <div class="milestones-grid" id="milestonesGrid"></div>
  </div>
  <div class="page hidden" id="page-settings">
    <div class="page-header-simple"><h2>Story Settings</h2><p>Tend to the garden of your shared world</p></div>
    <div class="settings-card"><h3>Couple Profile</h3><div class="form-group"><label>Story Title</label><input type="text" id="settingCupleName" placeholder="Couple name" /></div><div class="form-group"><label>Partner 1 Name</label><input type="text" id="settingP1" /></div><div class="form-group"><label>Partner 2 Name</label><input type="text" id="settingP2" /></div><div class="form-group"><label>Anniversary Date</label><input type="date" id="settingAnniversary" /></div><button class="btn-primary" id="saveSettingsBtn">Save Changes</button></div>
    <div class="settings-card"><h3>Data Management</h3><p class="settings-hint">Export your entire story as a JSON backup, then import it on any device.</p><div class="settings-actions"><button class="btn-secondary" id="exportBtn">Export Story (JSON)</button><label class="btn-secondary import-label" for="importInput">Import Story (JSON)</label><input type="file" id="importInput" accept=".json" class="hidden" /></div></div>
    <div class="settings-card danger-zone"><h3>Reset</h3><p class="settings-hint">This permanently deletes all messages, photos, and music. This cannot be undone.</p><button class="btn-danger" id="resetBtn">Reset All Data</button></div>
  </div>
</div>
<div id="revealModal" class="modal-overlay hidden">
  <div class="modal-card">
    <button class="modal-close" id="modalClose">&times;</button>
    <div class="modal-header"><div class="modal-mood-icon" id="modalMoodIcon"></div><h2 class="modal-title" id="modalTitle"></h2><p class="modal-meta" id="modalMeta"></p></div>
    <div class="modal-body" id="modalBody"></div>
    <div class="modal-footer"><button class="btn-ghost" id="modalCloseBtn">Close</button></div>
  </div>
  <div id="confettiContainer"></div>
</div>
<div id="lockedModal" class="modal-overlay hidden">
  <div class="modal-card locked-card">
    <button class="modal-close" id="lockedModalClose">&times;</button>
    <div class="locked-icon">&#x1F512;</div>
    <h2>Sealed by the Wind</h2>
    <p id="lockedMessage">This letter will open on its appointed day.</p>
    <div class="countdown-display" id="lockedCountdown"></div>
    <button class="btn-ghost" id="lockedCloseBtn">Return to the Wind</button>
  </div>
</div>
<div id="cranesContainer"></div>
<script src="script.js"></script>
</body>
</html>`;

/* ─────────────────────────────────────────────────── */
/* The CSS and JS are fetched at runtime from /capsule/ */
/* ─────────────────────────────────────────────────── */

export default function DownloadPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef   = useRef<number>(0);
  const [downloading, setDownloading] = useState(false);
  const [ready,       setReady]       = useState(false);
  const [cssText,     setCssText]     = useState("");
  const [jsText,      setJsText]      = useState("");

  /* Load the source files */
  useEffect(() => {
    Promise.all([
      fetch("/capsule/style.css").then(r => r.text()),
      fetch("/capsule/script.js").then(r => r.text()),
    ])
      .then(([css, js]) => { setCssText(css); setJsText(js); setReady(true); })
      .catch(() => setReady(true));
  }, []);

  /* Wind canvas */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette = ["#F7C948","#E8D5B0","#C8A882","#E89090","#7BAD76","#A8D5E2"];
    const particles = Array.from({ length: 140 }, () => ({
      x:    Math.random() * canvas.width,
      y:    Math.random() * canvas.height,
      vx:   0.6 + Math.random() * 1.4,
      vy:   (Math.random() - 0.5) * 0.4,
      size: 0.8 + Math.random() * 2.2,
      alpha:0.07 + Math.random() * 0.22,
      color:palette[Math.floor(Math.random() * palette.length)],
      wave: Math.random() * Math.PI * 2,
      waveSpeed: 0.008 + Math.random() * 0.014,
      waveAmp:   0.5 + Math.random() * 1.2,
    }));

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x    += p.vx;
        p.wave += p.waveSpeed;
        p.y    += Math.sin(p.wave) * p.waveAmp * 0.1 + p.vy;
        if (p.x > canvas.width + 20) { p.x = -10; p.y = Math.random() * canvas.height; }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle   = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      animRef.current = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  /* Download handler */
  function handleDownload() {
    setDownloading(true);

    const readmeTxt = `WHERE WIND REMEMBERS — Deployment Guide
==========================================
1. Extract the ZIP file
2. Double-click index.html to open in your browser
3. That's it — fully offline, no setup needed!

DEMO LOGIN:
  Name: Jiro  |  Passphrase: windrise  |  Role: Partner 1

FEATURES:
  - Write sealed messages with time-based unlocks (days/weeks/months/years)
  - Upload photo memories with drag & drop
  - Add music notes with HTML5 audio player
  - Daily limits: 1 message + 1 photo + 1 song per partner per day
  - Love streak tracking with flame badges
  - 12 milestone achievements
  - Anniversary countdown
  - Confetti + heart reveals when opening capsules
  - Wind canvas animation + floating cranes + petal scatter
  - Export/Import JSON for backup & sync between devices

"The wind rises... we must try to live." — Miyazaki`;

    setTimeout(() => {
      const zip = buildZip([
        ["where-wind-remembers/index.html", INDEX_HTML],
        ["where-wind-remembers/style.css",  cssText || "/* style.css - see preview */"],
        ["where-wind-remembers/script.js",  jsText  || "/* script.js - see preview */"],
        ["where-wind-remembers/README.txt", readmeTxt],
      ]);

      const blob = new Blob([zip], { type: "application/zip" });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = "where-wind-remembers.zip";
      a.click();
      URL.revokeObjectURL(url);
      setDownloading(false);
    }, 100);
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(165deg, #0D2440 0%, #1C3A5E 45%, #2C5272 80%, #3D6080 100%)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Georgia', serif",
      color: "#F2E8D5",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Wind canvas */}
      <canvas ref={canvasRef} style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, opacity: 0.5
      }} />

      {/* Glow orbs */}
      <div style={{ position:"fixed", top:"10%", left:"15%", width:280, height:200,
        background:"radial-gradient(ellipse, rgba(212,150,26,0.12) 0%, transparent 70%)",
        pointerEvents:"none", zIndex:0 }} />
      <div style={{ position:"fixed", bottom:"15%", right:"10%", width:220, height:180,
        background:"radial-gradient(ellipse, rgba(192,80,74,0.08) 0%, transparent 70%)",
        pointerEvents:"none", zIndex:0 }} />

      {/* Card */}
      <div style={{
        position: "relative", zIndex: 2,
        background: "rgba(27, 56, 88, 0.92)",
        backdropFilter: "blur(16px)",
        border: "1px solid rgba(232, 213, 176, 0.18)",
        borderRadius: 28,
        padding: "44px 40px",
        maxWidth: 540,
        width: "calc(100% - 40px)",
        boxShadow: "0 16px 64px rgba(0,0,0,0.55), 0 4px 16px rgba(0,0,0,0.3)",
        textAlign: "center",
      }}>
        {/* Paper crane SVG */}
        <svg viewBox="0 0 80 66" xmlns="http://www.w3.org/2000/svg"
          style={{ width:76, height:62, marginBottom:18,
            filter:"drop-shadow(0 0 14px rgba(247,201,72,0.5))" }}>
          <path d="M40 6 L20 33 L40 27 L60 33 Z" fill="#F7C948" opacity="0.95"/>
          <path d="M40 27 L27 47 L40 40 L53 47 Z" fill="#E8956D" opacity="0.9"/>
          <path d="M37 40 L29 60 L40 51 Z" fill="#C8A882"/>
          <path d="M43 40 L51 60 L40 51 Z" fill="#C8A882"/>
          <path d="M20 33 L6 27 L27 30 Z" fill="#F7C948" opacity="0.65"/>
          <path d="M60 33 L74 27 L53 30 Z" fill="#F7C948" opacity="0.65"/>
        </svg>

        <h1 style={{
          fontFamily: "'Georgia', serif",
          fontSize: "1.85rem",
          fontWeight: 700,
          color: "#F7C948",
          letterSpacing: "0.02em",
          marginBottom: 6,
          textShadow: "0 0 24px rgba(247,201,72,0.4)",
          lineHeight: 1.3,
        }}>
          Where Wind Remembers
        </h1>

        <p style={{
          fontSize: "1.1rem",
          color: "#E8D5B0",
          opacity: 0.85,
          marginBottom: 8,
          fontStyle: "italic",
          letterSpacing: "0.02em",
        }}>
          A Time Capsule for Two Hearts
        </p>
        <p style={{ fontSize:"0.82rem", color:"#6E8FA8", marginBottom:28 }}>
          Ghibli-inspired &nbsp;·&nbsp; Offline &nbsp;·&nbsp; Zero setup &nbsp;·&nbsp; Double-click to run
        </p>

        {/* Feature pills */}
        <div style={{ display:"flex", flexWrap:"wrap", gap:8, justifyContent:"center", marginBottom:28 }}>
          {["✉ Time-Locked Letters","📷 Photo Memories","🎵 Music Room","🔥 Love Streaks","🎊 Confetti Reveals","🏆 12 Milestones","💾 JSON Backup"].map(f => (
            <span key={f} style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(232,213,176,0.18)",
              borderRadius: 20,
              padding: "4px 13px",
              fontSize: "0.79rem",
              color: "#C8A882",
              letterSpacing: "0.03em",
            }}>{f}</span>
          ))}
        </div>

        {/* Download button */}
        <button
          onClick={handleDownload}
          disabled={downloading}
          style={{
            background: downloading
              ? "rgba(212,150,26,0.5)"
              : "linear-gradient(135deg, #D4961A 0%, #F7C948 100%)",
            border: "none",
            borderRadius: 16,
            padding: "15px 36px",
            fontSize: "1.12rem",
            fontFamily: "'Georgia', serif",
            fontWeight: 700,
            color: "#1A150F",
            cursor: downloading ? "not-allowed" : "pointer",
            boxShadow: "0 6px 24px rgba(212,150,26,0.45)",
            letterSpacing: "0.03em",
            width: "100%",
            maxWidth: 320,
            transition: "all 0.25s ease",
            transform: downloading ? "none" : undefined,
          }}
          onMouseEnter={e => { if (!downloading) (e.target as HTMLButtonElement).style.transform = "translateY(-2px)"; }}
          onMouseLeave={e => { (e.target as HTMLButtonElement).style.transform = "translateY(0)"; }}
        >
          {downloading ? "✦ Preparing your capsule..." : "⬇  Download ZIP"}
        </button>

        {/* Demo note */}
        <div style={{
          marginTop: 20,
          background: "rgba(0,0,0,0.2)",
          border: "1px dashed rgba(110,143,168,0.3)",
          borderRadius: 10,
          padding: "11px 16px",
          fontSize: "0.85rem",
          color: "#6E8FA8",
        }}>
          Demo login: &nbsp;<strong style={{color:"#C8A882"}}>Jiro</strong> / <strong style={{color:"#C8A882"}}>windrise</strong> / Partner 1
          &nbsp;—&nbsp; 9 sample capsules included
        </div>

        {/* Steps */}
        <div style={{ marginTop:22, textAlign:"left" }}>
          <p style={{ fontSize:"0.8rem", textTransform:"uppercase", letterSpacing:"0.08em",
            color:"#6E8FA8", marginBottom:10 }}>How to use:</p>
          {[
            "1. Download the ZIP and extract it",
            "2. Double-click  index.html  to open",
            "3. Login with demo or create your own story",
            "4. Write, seal, and send capsules to each other",
            "5. Export JSON to share / sync between devices",
          ].map(step => (
            <p key={step} style={{ fontSize:"0.88rem", color:"#C8A882", marginBottom:5,
              paddingLeft:8, borderLeft:"2px solid rgba(247,201,72,0.3)" }}>
              {step}
            </p>
          ))}
        </div>

        <p style={{ marginTop:22, fontSize:"0.82rem", color:"#4A8DB7", fontStyle:"italic" }}>
          &ldquo;The wind rises... we must try to live.&rdquo;
        </p>
      </div>

      {/* Preview label */}
      <p style={{
        position:"relative", zIndex:2,
        marginTop:18,
        fontSize:"0.8rem",
        color:"rgba(110,143,168,0.6)",
        letterSpacing:"0.04em",
      }}>
        All data stored in your browser &nbsp;·&nbsp; No servers &nbsp;·&nbsp; Fully private
      </p>
    </div>
  );
}
