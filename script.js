const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const speedValue = document.getElementById('speedValue');
const scoreValue = document.getElementById('scoreValue');
const bestValue = document.getElementById('bestValue');
const restartButton = document.getElementById('restartButton');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const overlayButton = document.getElementById('overlayButton');

const STORAGE_KEY = 'retro-racer-best-score';
const road = { x: 60, width: 300, laneCount: 3 };
const laneWidth = road.width / road.laneCount;

const input = {
  left: false,
  right: false,
  accelerate: false,
  brake: false,
};

let animationFrame = null;
let lastTime = 0;
let roadOffset = 0;
let enemySpawnTimer = 0;
let score = 0;
let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
let gameStarted = false;
let gameOver = false;

const player = {
  width: 42,
  height: 88,
  x: canvas.width / 2 - 21,
  y: canvas.height - 150,
  speed: 0,
  maxSpeed: 390,
  turnSpeed: 235,
};

const enemies = [];
const stars = Array.from({ length: 70 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * canvas.height,
  size: Math.random() * 2 + 1,
  speed: Math.random() * 24 + 12,
}));

function resetGame() {
  enemies.length = 0;
  player.x = canvas.width / 2 - player.width / 2;
  player.speed = 0;
  score = 0;
  roadOffset = 0;
  enemySpawnTimer = 1.15;
  gameOver = false;
  lastTime = 0;
  updateHud();
  showOverlay('Hit the track', 'Stay alive, thread the gaps, and build distance. Press any drive key or use the button below.', true);
}

function startGame() {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
  }
  enemies.length = 0;
  player.x = canvas.width / 2 - player.width / 2;
  player.speed = 170;
  score = 0;
  roadOffset = 0;
  enemySpawnTimer = 1.15;
  gameStarted = true;
  gameOver = false;
  lastTime = 0;
  hideOverlay();
  updateHud();
  animationFrame = requestAnimationFrame(loop);
}

function showOverlay(title, text, showButtonText = false) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlayButton.textContent = showButtonText ? 'Start Engine' : 'Race Again';
  overlay.classList.add('visible');
}

function hideOverlay() {
  overlay.classList.remove('visible');
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function laneCenter(index) {
  return road.x + laneWidth * index + laneWidth / 2;
}

function currentPlayerLane() {
  const playerCenter = player.x + player.width / 2;
  return clamp(Math.floor((playerCenter - road.x) / laneWidth), 0, road.laneCount - 1);
}

function spawnEnemy() {
  const availableLanes = Array.from({ length: road.laneCount }, (_, index) => index);
  const playerLane = currentPlayerLane();

  if (score < 60 && enemies.length < 2) {
    const safeIndex = availableLanes.indexOf(playerLane);
    if (safeIndex >= 0 && availableLanes.length > 1) {
      availableLanes.splice(safeIndex, 1);
    }
  }

  const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
  const width = 42;
  const height = 86;
  const x = laneCenter(lane) - width / 2 + (Math.random() * 14 - 7);
  const speed = 130 + Math.random() * 72 + score * 0.008;
  const palette = [
    ['#ff7b54', '#ffb26b'],
    ['#73f0ff', '#9f7bff'],
    ['#9bff7a', '#ffe76a'],
    ['#ff4ecb', '#8c7dff'],
  ][Math.floor(Math.random() * 4)];

  enemies.push({ x, y: -height - 20, width, height, speed, palette });
}

function update(delta) {
  const acceleration = 250;
  const braking = 320;
  const drag = 140;

  if (input.accelerate) {
    player.speed += acceleration * delta;
  } else {
    player.speed -= drag * delta;
  }

  if (input.brake) {
    player.speed -= braking * delta;
  }

  player.speed = clamp(player.speed, 90, player.maxSpeed);

  const steerDirection = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  player.x += steerDirection * player.turnSpeed * delta * (0.55 + player.speed / player.maxSpeed);
  player.x = clamp(player.x, road.x + 10, road.x + road.width - player.width - 10);

  roadOffset += player.speed * delta;
  score += player.speed * delta * 0.08;

  enemySpawnTimer -= delta;
  if (enemySpawnTimer <= 0) {
    spawnEnemy();
    enemySpawnTimer = Math.max(0.48, 1.15 - score / 260);
  }

  for (let i = enemies.length - 1; i >= 0; i -= 1) {
    const enemy = enemies[i];
    enemy.y += (enemy.speed + player.speed * 0.18) * delta;
    if (enemy.y > canvas.height + 120) {
      enemies.splice(i, 1);
      continue;
    }

    if (isColliding(player, enemy)) {
      endGame();
      return;
    }
  }

  if (score > bestScore) {
    bestScore = Math.floor(score);
    localStorage.setItem(STORAGE_KEY, String(bestScore));
  }

  updateHud();
}

function isColliding(a, b) {
  return (
    a.x + 8 < b.x + b.width &&
    a.x + a.width - 8 > b.x &&
    a.y + 8 < b.y + b.height &&
    a.y + a.height - 8 > b.y
  );
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animationFrame);
  animationFrame = null;
  const distance = Math.floor(score);
  showOverlay('Crash!', `You lasted ${distance}m. Press R or the button to jump back in.`, false);
}

function updateHud() {
  speedValue.textContent = Math.round(player.speed);
  scoreValue.textContent = Math.floor(score);
  bestValue.textContent = Math.floor(bestScore);
}

function drawBackground() {
  ctx.fillStyle = '#050814';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  stars.forEach((star) => {
    star.y += star.speed * 0.016 + player.speed * 0.006;
    if (star.y > canvas.height) {
      star.y = -4;
      star.x = Math.random() * canvas.width;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  });
}

function drawRoad() {
  ctx.save();
  ctx.fillStyle = '#101726';
  ctx.fillRect(road.x, 0, road.width, canvas.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(road.x, 0);
  ctx.lineTo(road.x, canvas.height);
  ctx.moveTo(road.x + road.width, 0);
  ctx.lineTo(road.x + road.width, canvas.height);
  ctx.stroke();

  ctx.setLineDash([30, 24]);
  ctx.strokeStyle = 'rgba(243,245,255,0.55)';
  ctx.lineWidth = 5;
  for (let i = 1; i < road.laneCount; i += 1) {
    const laneX = road.x + i * laneWidth;
    ctx.beginPath();
    ctx.moveTo(laneX, -(roadOffset % 54));
    ctx.lineTo(laneX, canvas.height);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const shoulderGradientLeft = ctx.createLinearGradient(0, 0, road.x, 0);
  shoulderGradientLeft.addColorStop(0, 'rgba(255, 78, 203, 0.0)');
  shoulderGradientLeft.addColorStop(1, 'rgba(255, 78, 203, 0.2)');
  ctx.fillStyle = shoulderGradientLeft;
  ctx.fillRect(0, 0, road.x, canvas.height);

  const shoulderGradientRight = ctx.createLinearGradient(road.x + road.width, 0, canvas.width, 0);
  shoulderGradientRight.addColorStop(0, 'rgba(115, 240, 255, 0.2)');
  shoulderGradientRight.addColorStop(1, 'rgba(115, 240, 255, 0.0)');
  ctx.fillStyle = shoulderGradientRight;
  ctx.fillRect(road.x + road.width, 0, canvas.width - road.x - road.width, canvas.height);
  ctx.restore();
}

function drawCar(car, colors, windshieldColor = '#d8f7ff') {
  ctx.save();
  ctx.translate(car.x + car.width / 2, car.y + car.height / 2);

  const gradient = ctx.createLinearGradient(-car.width / 2, -car.height / 2, car.width / 2, car.height / 2);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);

  ctx.fillStyle = '#050814';
  ctx.fillRect(-car.width / 2 - 6, -car.height / 2 + 10, 8, 18);
  ctx.fillRect(car.width / 2 - 2, -car.height / 2 + 10, 8, 18);
  ctx.fillRect(-car.width / 2 - 6, car.height / 2 - 28, 8, 18);
  ctx.fillRect(car.width / 2 - 2, car.height / 2 - 28, 8, 18);

  ctx.beginPath();
  ctx.roundRect(-car.width / 2, -car.height / 2, car.width, car.height, 14);
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.fillStyle = windshieldColor;
  ctx.beginPath();
  ctx.roundRect(-car.width / 2 + 8, -car.height / 2 + 14, car.width - 16, 24, 8);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.roundRect(-car.width / 2 + 8, -4, car.width - 16, 22, 8);
  ctx.fill();

  ctx.fillStyle = '#ffe76a';
  ctx.fillRect(-car.width / 2 + 6, -car.height / 2 + 9, 7, 12);
  ctx.fillRect(car.width / 2 - 13, -car.height / 2 + 9, 7, 12);

  ctx.fillStyle = '#ff8c8c';
  ctx.fillRect(-car.width / 2 + 7, car.height / 2 - 19, 7, 10);
  ctx.fillRect(car.width / 2 - 14, car.height / 2 - 19, 7, 10);
  ctx.restore();
}

function drawPlayerGlow() {
  ctx.save();
  const glow = ctx.createRadialGradient(
    player.x + player.width / 2,
    player.y + player.height / 2,
    8,
    player.x + player.width / 2,
    player.y + player.height / 2,
    70
  );
  glow.addColorStop(0, 'rgba(115, 240, 255, 0.34)');
  glow.addColorStop(1, 'rgba(115, 240, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(player.x - 30, player.y - 30, player.width + 60, player.height + 60);
  ctx.restore();
}

function draw() {
  drawBackground();
  drawRoad();

  enemies.forEach((enemy) => {
    drawCar(enemy, enemy.palette, 'rgba(255,255,255,0.75)');
  });

  drawPlayerGlow();
  drawCar(player, ['#73f0ff', '#ff4ecb']);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, canvas.height - 56, canvas.width, 56);
  ctx.fillStyle = '#f3f5ff';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.fillText('RETRO RACER', 18, canvas.height - 20);
}

function loop(timestamp) {
  if (!lastTime) {
    lastTime = timestamp;
  }
  const delta = Math.min((timestamp - lastTime) / 1000, 0.033);
  lastTime = timestamp;

  update(delta);
  draw();

  if (!gameOver) {
    animationFrame = requestAnimationFrame(loop);
  }
}

function setInputState(code, state) {
  switch (code) {
    case 'ArrowLeft':
    case 'KeyA':
      input.left = state;
      break;
    case 'ArrowRight':
    case 'KeyD':
      input.right = state;
      break;
    case 'ArrowUp':
    case 'KeyW':
      input.accelerate = state;
      break;
    case 'ArrowDown':
    case 'KeyS':
      input.brake = state;
      break;
    default:
      break;
  }
}

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
    event.preventDefault();
  }

  if (!gameStarted && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(event.code)) {
    startGame();
  }

  if (gameOver && event.code === 'KeyR') {
    startGame();
    return;
  }

  if (!gameStarted && event.code === 'KeyR') {
    startGame();
    return;
  }

  setInputState(event.code, true);
});

window.addEventListener('keyup', (event) => {
  setInputState(event.code, false);
});

restartButton.addEventListener('click', startGame);
overlayButton.addEventListener('click', startGame);

updateHud();
resetGame();
draw();
