const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const NEXT_BLOCK = 24;

const COLORS = {
  I: "#2fd3ff",
  J: "#5a7cff",
  L: "#ff9f43",
  O: "#ffdf5d",
  S: "#42e68a",
  T: "#c678ff",
  Z: "#ff5d73",
};

const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
};

const boardCanvas = document.querySelector("#board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.querySelector("#next");
const nextCtx = nextCanvas.getContext("2d");
const overlay = document.querySelector("#overlay");
const scoreEl = document.querySelector("#score");
const levelEl = document.querySelector("#level");
const linesEl = document.querySelector("#lines");
const startButton = document.querySelector("#start");
const pauseButton = document.querySelector("#pause");

let arena = createArena();
let current = null;
let next = createPiece();
let score = 0;
let level = 1;
let lines = 0;
let dropCounter = 0;
let dropInterval = 900;
let lastTime = 0;
let running = false;
let paused = false;
let gameOver = false;

function createArena() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function createPiece() {
  const keys = Object.keys(SHAPES);
  const type = keys[Math.floor(Math.random() * keys.length)];
  return {
    type,
    matrix: SHAPES[type].map((row) => [...row]),
    x: Math.floor(COLS / 2) - Math.ceil(SHAPES[type][0].length / 2),
    y: 0,
  };
}

function startGame() {
  arena = createArena();
  score = 0;
  level = 1;
  lines = 0;
  dropInterval = 900;
  dropCounter = 0;
  lastTime = 0;
  running = true;
  paused = false;
  gameOver = false;
  current = next;
  next = createPiece();
  updateStats();
  drawNext();
  setOverlay("", "", true);
  requestAnimationFrame(update);
}

function togglePause() {
  if (!running || gameOver) return;
  paused = !paused;
  setOverlay("일시정지", "계속하려면 P", !paused);
  if (!paused) {
    lastTime = 0;
    requestAnimationFrame(update);
  }
}

function update(time = 0) {
  if (!running || paused || gameOver) return;
  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

  if (dropCounter > dropInterval) {
    drop();
  }

  draw();
  requestAnimationFrame(update);
}

function drop() {
  current.y += 1;
  if (collides(current)) {
    current.y -= 1;
    merge();
    clearLines();
    spawn();
  }
  dropCounter = 0;
}

function hardDrop() {
  if (!canMove()) return;
  let distance = 0;
  while (!collides(current)) {
    current.y += 1;
    distance += 1;
  }
  current.y -= 1;
  score += Math.max(0, distance - 1) * 2;
  merge();
  clearLines();
  spawn();
  dropCounter = 0;
  updateStats();
  draw();
}

function spawn() {
  current = next;
  next = createPiece();
  drawNext();

  if (collides(current)) {
    running = false;
    gameOver = true;
    setOverlay("게임 오버", "다시 시작하려면 Space", false);
  }
}

function merge() {
  current.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        arena[y + current.y][x + current.x] = current.type;
      }
    });
  });
}

function clearLines() {
  let cleared = 0;

  for (let y = arena.length - 1; y >= 0; y -= 1) {
    if (arena[y].every(Boolean)) {
      arena.splice(y, 1);
      arena.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }

  if (!cleared) return;

  const points = [0, 100, 300, 500, 800][cleared] * level;
  score += points;
  lines += cleared;
  level = Math.floor(lines / 10) + 1;
  dropInterval = Math.max(120, 900 - (level - 1) * 70);
  updateStats();
}

function move(dir) {
  if (!canMove()) return;
  current.x += dir;
  if (collides(current)) current.x -= dir;
  draw();
}

function rotatePiece() {
  if (!canMove()) return;
  const original = current.matrix;
  const rotated = rotate(original);
  current.matrix = rotated;

  let offset = 1;
  while (collides(current)) {
    current.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));
    if (Math.abs(offset) > current.matrix[0].length + 1) {
      current.matrix = original;
      return;
    }
  }
  draw();
}

function rotate(matrix) {
  return matrix[0].map((_, x) => matrix.map((row) => row[x]).reverse());
}

function collides(piece) {
  return piece.matrix.some((row, y) =>
    row.some((value, x) => {
      if (!value) return false;
      const boardY = y + piece.y;
      const boardX = x + piece.x;
      return boardX < 0 || boardX >= COLS || boardY >= ROWS || arena[boardY]?.[boardX];
    }),
  );
}

function canMove() {
  return running && !paused && !gameOver && current;
}

function draw() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  drawGrid(boardCtx, boardCanvas.width, boardCanvas.height, BLOCK);
  drawMatrix(boardCtx, arena, 0, 0, BLOCK);
  if (current) drawMatrix(boardCtx, current.matrix, current.x, current.y, BLOCK, current.type);
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  drawGrid(nextCtx, nextCanvas.width, nextCanvas.height, NEXT_BLOCK);
  const size = next.matrix.length;
  const offset = Math.floor((5 - size) / 2);
  drawMatrix(nextCtx, next.matrix, offset, offset, NEXT_BLOCK, next.type);
}

function drawGrid(ctx, width, height, size) {
  ctx.fillStyle = "#0a0d12";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(255,255,255,0.055)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= width; x += size) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += size) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
    ctx.stroke();
  }
}

function drawMatrix(ctx, matrix, offsetX, offsetY, size, forcedType = null) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      const type = forcedType || value;
      if (!type) return;
      drawBlock(ctx, (x + offsetX) * size, (y + offsetY) * size, size, COLORS[type]);
    });
  });
}

function drawBlock(ctx, x, y, size, color) {
  const pad = 2;
  ctx.fillStyle = color;
  ctx.fillRect(x + pad, y + pad, size - pad * 2, size - pad * 2);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(x + pad, y + pad, size - pad * 2, 4);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(x + pad, y + size - 6, size - pad * 2, 4);
}

function updateStats() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = lines;
}

function setOverlay(title, subtitle, hide) {
  overlay.classList.toggle("hidden", hide);
  if (!hide) {
    overlay.querySelector("strong").textContent = title;
    overlay.querySelector("span").textContent = subtitle;
  }
}

document.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    if (event.repeat) return;
    if (!running || gameOver) startGame();
    else hardDrop();
    return;
  }

  if (event.key.toLowerCase() === "p") {
    togglePause();
    return;
  }

  if (!canMove()) return;

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    move(-1);
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    move(1);
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    score += 1;
    drop();
    updateStats();
    draw();
  }
  if (event.key === "ArrowUp" || event.key.toLowerCase() === "x") {
    event.preventDefault();
    rotatePiece();
  }
});

startButton.addEventListener("click", startGame);
pauseButton.addEventListener("click", togglePause);

updateStats();
draw();
drawNext();
