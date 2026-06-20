const canvas = document.querySelector('#canvas');
const ctx = canvas.getContext('2d');
const gameEl = document.querySelector('#game');
const overlay = document.querySelector('#overlay');
const title = document.querySelector('#overlayTitle');
const overlayText = document.querySelector('#overlayText');
const startButton = document.querySelector('#startButton');
const scoreEl = document.querySelector('#score');
const waveEl = document.querySelector('#wave');
const healthBar = document.querySelector('#healthBar');
const healthText = document.querySelector('#healthText');
const directionEl = document.querySelector('#direction');

let state = 'menu';
let score = 0;
let health = 100;
let aimAngle = -Math.PI / 2;
let enemies = [];
let shots = [];
let sparks = [];
let spawnTimer = 0;
let shotCooldown = 0;
let elapsed = 0;
let lastTime = 0;
let shake = 0;
const keys = { left: false, right: false };

function center() {
  return { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function startGame() {
  state = 'playing'; score = 0; health = 100; elapsed = 0; aimAngle = -Math.PI / 2;
  enemies = []; shots = []; sparks = []; spawnTimer = .55; shotCooldown = 0;
  overlay.classList.add('hidden'); gameEl.classList.add('running'); updateHud();
}

function endGame() {
  state = 'over'; gameEl.classList.remove('running'); keys.left = keys.right = false;
  title.innerHTML = 'LIGHT<br><em>LOST</em>';
  overlayText.textContent = `The tower held for ${Math.floor(elapsed)} seconds. Final score: ${score}.`;
  startButton.innerHTML = 'TRY AGAIN <span>SPACE</span>';
  overlay.classList.remove('hidden');
}

function updateHud() {
  scoreEl.textContent = String(score).padStart(4, '0');
  waveEl.textContent = String(Math.floor(elapsed / 18) + 1).padStart(2, '0');
  healthText.textContent = health;
  healthBar.style.width = `${health}%`;
  const degrees = Math.round(((aimAngle + Math.PI / 2) * 180 / Math.PI + 360) % 360);
  directionEl.textContent = `BEARING ${String(degrees).padStart(3, '0')}°`;
}

function fire() {
  if (state !== 'playing' || shotCooldown > 0) return;
  const c = center();
  const dx = Math.cos(aimAngle), dy = Math.sin(aimAngle);
  shots.push({ x: c.x + dx * 48, y: c.y + dy * 48, vx: dx * 610, vy: dy * 610, life: 1.4 });
  for (let i = 0; i < 8; i++) {
    sparks.push({ x: c.x + dx * 51, y: c.y + dy * 51, vx: dx * (80 + Math.random() * 150) + (Math.random() - .5) * 70, vy: dy * (80 + Math.random() * 150) + (Math.random() - .5) * 70, life: .2 + Math.random() * .25, color: '#f2e5c4' });
  }
  shotCooldown = .18;
}

function spawnEnemy() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const c = center();
  const angle = Math.random() * Math.PI * 2;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const distanceToEdge = Math.min((w / 2 + 35) / Math.max(Math.abs(dx), .001), (h / 2 + 35) / Math.max(Math.abs(dy), .001));
  const x = c.x + dx * distanceToEdge;
  const y = c.y + dy * distanceToEdge;
  const speed = 34 + Math.random() * 20 + elapsed * .52;
  enemies.push({ x, y, speed, radius: 13 + Math.random() * 7, pulse: Math.random() * Math.PI * 2, angle: Math.atan2(c.y - y, c.x - x) });
}

function burst(x, y, color = '#f24d3d') {
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2, speed = 30 + Math.random() * 150;
    sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: .3 + Math.random() * .45, color });
  }
}

function update(dt) {
  if (state !== 'playing') return;
  elapsed += dt; spawnTimer -= dt; shotCooldown -= dt; shake = Math.max(0, shake - dt * 25);
  if (keys.left) aimAngle -= 2.45 * dt;
  if (keys.right) aimAngle += 2.45 * dt;
  aimAngle = (aimAngle + Math.PI * 2) % (Math.PI * 2);
  if (spawnTimer <= 0) { spawnEnemy(); spawnTimer = Math.max(.3, 1.3 - elapsed * .014) * (.75 + Math.random() * .45); }

  shots.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; });
  sparks.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .985; p.vy *= .985; p.life -= dt; });
  const c = center();
  enemies.forEach(e => {
    const angle = Math.atan2(c.y - e.y, c.x - e.x);
    e.x += Math.cos(angle) * e.speed * dt; e.y += Math.sin(angle) * e.speed * dt; e.angle = angle; e.pulse += dt * 5;
  });

  for (const s of shots) for (const e of enemies) {
    if (!e.dead && Math.hypot(s.x - e.x, s.y - e.y) < e.radius + 7) {
      e.dead = true; s.life = 0; score += 10; burst(e.x, e.y); updateHud();
    }
  }
  enemies.forEach(e => {
    if (!e.dead && Math.hypot(e.x - c.x, e.y - c.y) < 51) {
      e.dead = true; health = Math.max(0, health - 10); shake = 8; burst(e.x, e.y, '#f2e5c4');
      gameEl.classList.remove('hit'); void gameEl.offsetWidth; gameEl.classList.add('hit'); updateHud();
      if (health <= 0) endGame();
    }
  });
  enemies = enemies.filter(e => !e.dead);
  shots = shots.filter(s => s.life > 0 && s.x > -30 && s.x < canvas.clientWidth + 30 && s.y > -30 && s.y < canvas.clientHeight + 30);
  sparks = sparks.filter(p => p.life > 0);
  updateHud();
}

function drawBackground(w, h) {
  const c = center();
  ctx.fillStyle = '#090d0d'; ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(c.x, c.y, 5, c.x, c.y, Math.min(w, h) * .48);
  glow.addColorStop(0, 'rgba(232,211,155,.20)'); glow.addColorStop(.35, 'rgba(106,105,76,.08)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(242,229,196,.055)'; ctx.lineWidth = 1;
  for (let r = 100; r < Math.max(w, h); r += 90) { ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke(); }
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; ctx.beginPath(); ctx.moveTo(c.x + Math.cos(a) * 75, c.y + Math.sin(a) * 75); ctx.lineTo(c.x + Math.cos(a) * w, c.y + Math.sin(a) * w); ctx.stroke(); }
}

function drawTower() {
  const c = center();
  ctx.save(); ctx.translate(c.x, c.y);
  const aura = ctx.createRadialGradient(0, 0, 5, 0, 0, 115);
  aura.addColorStop(0, 'rgba(242,229,196,.29)'); aura.addColorStop(1, 'rgba(242,229,196,0)');
  ctx.fillStyle = aura; ctx.fillRect(-120, -120, 240, 240);
  ctx.strokeStyle = 'rgba(242,229,196,.16)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#181d1a'; ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#30362f'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222723'; ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.rotate(aimAngle);
  ctx.strokeStyle = '#b8b39e'; ctx.lineWidth = 8; ctx.lineCap = 'square'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(48, 0); ctx.stroke();
  ctx.strokeStyle = '#f2e5c4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(42, 0); ctx.lineTo(55, 0); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#f2e5c4'; ctx.shadowColor = '#f2e5c4'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.restore();
}

function drawEnemy(e) {
  const pulse = 1 + Math.sin(e.pulse) * .06;
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#040606'; ctx.shadowColor = 'rgba(0,0,0,.95)'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.moveTo(e.radius + 8, 0); ctx.lineTo(0, -e.radius); ctx.lineTo(-e.radius, -e.radius * .65); ctx.lineTo(-e.radius * .7, 0); ctx.lineTo(-e.radius, e.radius * .65); ctx.lineTo(0, e.radius); ctx.closePath(); ctx.fill();
  ctx.shadowColor = '#f24d3d'; ctx.shadowBlur = 8; ctx.fillStyle = '#f24d3d'; ctx.fillRect(1, -7, 4, 3); ctx.fillRect(1, 4, 4, 3);
  ctx.restore();
}

function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  ctx.save(); if (shake) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  drawBackground(w, h); enemies.forEach(drawEnemy); drawTower();
  shots.forEach(s => { const len = Math.hypot(s.vx, s.vy); ctx.strokeStyle = '#f2e5c4'; ctx.shadowColor = '#f2e5c4'; ctx.shadowBlur = 12; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx / len * 22, s.y - s.vy / len * 22); ctx.stroke(); ctx.shadowBlur = 0; });
  sparks.forEach(p => { ctx.globalAlpha = Math.min(1, p.life * 3); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 3, 3); });
  ctx.globalAlpha = 1; ctx.restore();
}

function loop(time) {
  const dt = Math.min(.033, (time - lastTime) / 1000 || 0); lastTime = time;
  update(dt); draw(); requestAnimationFrame(loop);
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'ArrowLeft') keys.left = true;
  if (e.code === 'ArrowRight') keys.right = true;
  if (e.code === 'Space' && !e.repeat) state === 'playing' ? fire() : startGame();
});
window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft') keys.left = false;
  if (e.code === 'ArrowRight') keys.right = false;
});
window.addEventListener('blur', () => { keys.left = keys.right = false; });
startButton.addEventListener('click', startGame);
resize(); updateHud(); requestAnimationFrame(loop);
