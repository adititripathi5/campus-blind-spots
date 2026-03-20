/* =========================================================
   CAMPUS BLIND SPOTS — Flask + SQLite3 Edition
   ========================================================= */

const API = "http://localhost:5000/api";

let issues       = [];
let activeFilter = "all";

/* =========================================================
   PARTICLE BACKGROUND
   ========================================================= */
(function initCanvas() {
  const canvas = document.getElementById("bgCanvas");
  const ctx    = canvas.getContext("2d");
  let W, H;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  const COLORS = ["139,92,246","245,158,11","244,63,94","16,185,129"];
  const particles = Array.from({ length: 55 }, () => ({
    x:     Math.random() * window.innerWidth,
    y:     Math.random() * window.innerHeight,
    r:     Math.random() * 1.6 + 0.4,
    vx:    (Math.random() - 0.5) * 0.25,
    vy:    (Math.random() - 0.5) * 0.25,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    alpha: Math.random() * 0.35 + 0.1,
  }));

  (function draw() {
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < 140) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(139,92,246,${0.06 * (1 - d / 140)})`;
          ctx.lineWidth   = 0.6;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
      ctx.fill();
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
    });
    requestAnimationFrame(draw);
  })();
})();


/* =========================================================
   ON PAGE LOAD — fetch all issues + stats from Flask
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  loadIssues();
});


/* =========================================================
   API HELPERS
   ========================================================= */

async function loadIssues() {
  setDbStatus("connecting");
  try {
    const res  = await fetch(`${API}/issues`);
    if (!res.ok) throw new Error(res.statusText);
    const data = await res.json();
    issues = data.issues;
    setDbStatus("connected");
    applyFilterAndRender();
    refreshStats();
  } catch (err) {
    console.error("Load error:", err);
    setDbStatus("error");
  }
}

async function refreshStats() {
  try {
    const res  = await fetch(`${API}/stats`);
    const data = await res.json();
    animateCount("totalCount",   data.total);
    animateCount("ignoredCount", data.ignored);
    document.getElementById("emotionStat").textContent = data.dominant_emotion || "—";
    renderInsights(data);
  } catch (err) {
    console.error("Stats error:", err);
  }
}


/* =========================================================
   ADD ISSUE → POST to Flask
   ========================================================= */
async function addIssue() {
  const issueText  = document.getElementById("issueInput").value.trim();
  const category   = document.getElementById("category").value;
  const visibility = document.getElementById("visibility").value;
  const emotion    = document.getElementById("emotion").value;

  if (!issueText) { shakeInput(); return; }

  const btn = document.getElementById("submitBtn");
  btn.disabled  = true;
  btn.innerHTML = '<span class="btn-text">Saving…</span>';

  try {
    const res = await fetch(`${API}/issues`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ issue_text: issueText, category, visibility, emotion }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || res.statusText);
    }

    const newIssue = await res.json();
    issues.unshift(newIssue);   // prepend to local array (newest first)

    document.getElementById("issueInput").value = "";
    // Reset filter to All
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    document.querySelector(".filter-btn").classList.add("active");
    activeFilter = "all";

    applyFilterAndRender();
    refreshStats();

  } catch (err) {
    console.error("Add error:", err);
    alert("Failed to save: " + err.message);
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '<span class="btn-text">Add Issue</span><span class="btn-arrow">→</span>';
  }
}


/* =========================================================
   DELETE ISSUE → DELETE to Flask
   ========================================================= */
async function deleteIssue(id) {
  try {
    const res = await fetch(`${API}/issues/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error(res.statusText);

    issues = issues.filter(i => i.id !== id);
    applyFilterAndRender();
    refreshStats();
  } catch (err) {
    console.error("Delete error:", err);
    alert("Failed to delete issue.");
  }
}


/* =========================================================
   DISPLAY ISSUES
   ========================================================= */
function displayIssues(data) {
  const list = document.getElementById("issueList");
  list.innerHTML = "";

  if (!data.length) { updateEmpty(true); return; }
  updateEmpty(false);

  data.forEach((issue, idx) => {
    const card = document.createElement("div");
    card.classList.add("issue-card", issue.visibility);
    card.style.animationDelay = `${idx * 0.055}s`;

    const ts = issue.created_at ? timeAgo(new Date(issue.created_at)) : "just now";

    card.innerHTML = `
      <div class="tag-row">
        <span class="cat-tag">${issue.category}</span>
        <span class="vis-dot" title="${issue.visibility}"></span>
      </div>
      <h3>${escapeHTML(issue.issue_text)}</h3>
      <div class="card-footer">
        <span class="emotion-row">${issue.emotion}</span>
        <span class="time-ago">${ts}</span>
        <button class="delete-btn" onclick="deleteIssue(${issue.id})" title="Delete">✕</button>
      </div>
    `;

    list.appendChild(card);
  });
}


/* =========================================================
   FILTER
   ========================================================= */
function filterIssues(type, btn) {
  activeFilter = type;
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  applyFilterAndRender();
}

function applyFilterAndRender() {
  const filtered = activeFilter === "all"
    ? issues
    : issues.filter(i => i.visibility === activeFilter);
  displayIssues(filtered);
}


/* =========================================================
   INSIGHTS PANEL
   ========================================================= */
function renderInsights(data) {
  if (!data.total) return;

  const ignPct = Math.round((data.ignored / data.total) * 100);
  const msg = data.dominant_emotion === "😡"
    ? "High frustration detected — unresolved issues need urgent attention."
    : data.dominant_emotion === "😕"
    ? "Confusion is spreading — clearer communication may be needed."
    : "Environment is relatively stable — keep monitoring.";

  document.getElementById("insights").innerHTML = `
    <div class="card-label">INSIGHTS</div>
    <h2>Intelligence Report</h2>
    <div class="insight-item warn">
      <span>🔴</span>
      <span><strong>${data.ignored}</strong> ignored &nbsp;(${ignPct}% of total)</span>
    </div>
    <div class="insight-item info">
      <span>🟡</span>
      <span><strong>${data.known}</strong> known &nbsp;/&nbsp; <strong>${data.common}</strong> common</span>
    </div>
    <div class="insight-item">
      <span>🎭</span>
      <span>Dominant emotion: <strong>${data.dominant_emotion}</strong></span>
    </div>
    <div class="insight-message">💡 ${msg}</div>
  `;
}


/* =========================================================
   DB STATUS INDICATOR
   ========================================================= */
function setDbStatus(state) {
  const wrap = document.getElementById("dbStatus");
  const text = document.getElementById("dbStatusText");
  wrap.className = "db-status " + state;
  text.textContent = {
    connecting: "Connecting to server…",
    connected:  "Connected — SQLite3 via Flask",
    error:      "Cannot reach server",
  }[state] || state;
}


/* =========================================================
   EMOTION TOGGLE
   ========================================================= */
function setEmotion(btn) {
  document.querySelectorAll(".emo-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("emotion").value = btn.dataset.val;
}


/* =========================================================
   HELPERS
   ========================================================= */
function shakeInput() {
  const inp = document.getElementById("issueInput");
  inp.style.borderColor = "var(--rose)";
  inp.style.animation   = "none";
  inp.offsetHeight;
  inp.style.animation = "shake 0.4s ease";
  if (!document.getElementById("shakeStyle")) {
    const s = document.createElement("style");
    s.id = "shakeStyle";
    s.textContent = `@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}`;
    document.head.appendChild(s);
  }
  setTimeout(() => { inp.style.borderColor = ""; inp.style.animation = ""; }, 500);
}

function animateCount(id, target) {
  const el    = document.getElementById(id);
  const start = parseInt(el.textContent) || 0;
  const dur   = 600;
  const t0    = performance.now();
  (function step(now) {
    const p = Math.min((now - t0) / dur, 1);
    el.textContent = Math.round(start + (target - start) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  })(performance.now());
}

function updateEmpty(show) {
  document.getElementById("emptyState").classList.toggle("visible", show);
}

function escapeHTML(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

function timeAgo(date) {
  const secs = Math.floor((Date.now() - date) / 1000);
  if (secs < 60)    return "just now";
  if (secs < 3600)  return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

updateEmpty(true);