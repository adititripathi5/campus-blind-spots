/* =========================================================
   CAMPUS BLIND SPOTS — PREMIUM SCRIPT
   ========================================================= */

let issues = [];

/* ---- PARTICLE BACKGROUND ---- */
(function initCanvas() {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const COLORS = ['139,92,246','245,158,11','244,63,94','16,185,129'];

  for (let i = 0; i < 55; i++) {
    particles.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.6 + 0.4,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      alpha: Math.random() * 0.35 + 0.1,
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // draw connections
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 140) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(139,92,246,${0.06 * (1 - dist / 140)})`;
          ctx.lineWidth = 0.6;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }

    // draw particles
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
      ctx.fill();

      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0) p.x = W;
      if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H;
      if (p.y > H) p.y = 0;
    });

    requestAnimationFrame(draw);
  }
  draw();
})();


/* ---- EMOTION TOGGLE ---- */
function setEmotion(btn) {
  document.querySelectorAll('.emo-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('emotion').value = btn.dataset.val;
}


/* ---- ADD ISSUE ---- */
function addIssue() {
  const issueText  = document.getElementById('issueInput').value.trim();
  const category   = document.getElementById('category').value;
  const visibility = document.getElementById('visibility').value;
  const emotion    = document.getElementById('emotion').value;

  if (!issueText) {
    shakeInput();
    return;
  }

  issues.push({ issueText, category, visibility, emotion, id: Date.now() });
  displayIssues(issues);
  showInsights();
  updateEmpty();

  document.getElementById('issueInput').value = '';

  // reset active filter to "all"
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.filter-btn').classList.add('active');
}

function shakeInput() {
  const inp = document.getElementById('issueInput');
  inp.style.borderColor = 'var(--rose)';
  inp.style.animation = 'none';
  inp.offsetHeight; // reflow
  inp.style.animation = 'shake 0.4s ease';

  // inject shake keyframes once
  if (!document.getElementById('shakeStyle')) {
    const s = document.createElement('style');
    s.id = 'shakeStyle';
    s.textContent = `
      @keyframes shake {
        0%,100%{transform:translateX(0)}
        20%{transform:translateX(-8px)}
        40%{transform:translateX(8px)}
        60%{transform:translateX(-5px)}
        80%{transform:translateX(5px)}
      }`;
    document.head.appendChild(s);
  }

  setTimeout(() => {
    inp.style.borderColor = '';
    inp.style.animation   = '';
  }, 500);
}


/* ---- DISPLAY ISSUES ---- */
function displayIssues(data) {
  const list = document.getElementById('issueList');
  list.innerHTML = '';

  data.forEach((issue, idx) => {
    const card = document.createElement('div');
    card.classList.add('issue-card', issue.visibility);
    card.style.animationDelay = `${idx * 0.06}s`;

    const visLabel = { ignored: 'Ignored', known: 'Known', common: 'Common' }[issue.visibility];

    card.innerHTML = `
      <div class="tag-row">
        <span class="cat-tag">${issue.category}</span>
        <span class="vis-dot" title="${visLabel}"></span>
      </div>
      <h3>${escapeHTML(issue.issueText)}</h3>
      <div class="emotion-row">${issue.emotion}</div>
    `;

    list.appendChild(card);
  });

  updateEmpty(data.length === 0);
}


/* ---- FILTER ---- */
function filterIssues(type, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  if (type === 'all') displayIssues(issues);
  else displayIssues(issues.filter(i => i.visibility === type));
}


/* ---- INSIGHTS ---- */
function showInsights() {
  const total   = issues.length;
  const ignored = issues.filter(i => i.visibility === 'ignored').length;
  const known   = issues.filter(i => i.visibility === 'known').length;
  const common  = issues.filter(i => i.visibility === 'common').length;

  const emotions = {};
  issues.forEach(i => { emotions[i.emotion] = (emotions[i.emotion] || 0) + 1; });
  const dominantEmotion = Object.keys(emotions).reduce((a, b) =>
    emotions[a] > emotions[b] ? a : b, '🙂');

  const message = dominantEmotion === '😡'
    ? "High frustration detected — unresolved issues need urgent attention."
    : dominantEmotion === '😕'
    ? "Confusion is spreading — clearer communication may be needed."
    : "Environment is relatively stable — keep monitoring.";

  const ignPct = total ? Math.round((ignored / total) * 100) : 0;

  document.getElementById('insights').innerHTML = `
    <div class="card-label">INSIGHTS</div>
    <h2>Intelligence Report</h2>

    <div class="insight-item warn">
      <span>🔴</span>
      <span><strong>${ignored}</strong> ignored &nbsp;(${ignPct}% of total)</span>
    </div>
    <div class="insight-item info">
      <span>🟡</span>
      <span><strong>${known}</strong> known &nbsp;/&nbsp; <strong>${common}</strong> common</span>
    </div>
    <div class="insight-item">
      <span>🎭</span>
      <span>Dominant emotion: <strong>${dominantEmotion}</strong></span>
    </div>

    <div class="insight-message">💡 ${message}</div>
  `;

  animateCount('totalCount',   total);
  animateCount('ignoredCount', ignored);
  document.getElementById('emotionStat').textContent = dominantEmotion;
}


/* ---- COUNTER ANIMATION ---- */
function animateCount(id, target) {
  const el = document.getElementById(id);
  const start = parseInt(el.textContent) || 0;
  const dur = 600;
  const startTime = performance.now();

  function step(now) {
    const p = Math.min((now - startTime) / dur, 1);
    el.textContent = Math.round(start + (target - start) * easeOut(p));
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }


/* ---- EMPTY STATE ---- */
function updateEmpty(forceVisible) {
  const empty = document.getElementById('emptyState');
  const show  = forceVisible !== undefined ? forceVisible : issues.length === 0;
  empty.classList.toggle('visible', show);
}

updateEmpty();


/* ---- UTILS ---- */
function escapeHTML(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}