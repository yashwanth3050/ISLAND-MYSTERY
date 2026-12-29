"use strict";

// Logical canvas dimensions (16:9)
const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status-text");
const fpsCounter = document.getElementById("fps-counter");

// Scale backing store for sharp rendering on high-DPI displays
function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Central game state
const state = {
  running: true,
  elapsedTime: 0,
  lastTimestamp: 0,
  fpsFrames: 0,
  fpsTimer: 0,
};

// Toggle pause with 'P'
window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "p") {
    state.running = !state.running;
    statusText.textContent = state.running ? "Running" : "Paused";
  }
});

// Update game logic
function update(dt) {
  state.elapsedTime += dt;
}

// Render the current frame
function render() {
  // 1. Clear canvas / ocean background
  ctx.fillStyle = "#0e3a5c";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 2. Subtle animated ocean waves
  ctx.strokeStyle = "rgba(130, 210, 235, 0.25)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 12; row++) {
    const baseY = row * 48 + 20;
    const offset = Math.sin(state.elapsedTime * 1.4 + row * 0.8) * 14;
    ctx.beginPath();
    for (let x = -20; x <= CANVAS_WIDTH + 20; x += 40) {
      const y = baseY + Math.sin((x + offset) * 0.025 + row) * 4;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 3. Simple placeholder island in the center
  const cx = CANVAS_WIDTH / 2;
  const cy = CANVAS_HEIGHT / 2;

  ctx.fillStyle = "#d9c28c";
  ctx.beginPath();
  ctx.ellipse(cx, cy, 200, 120, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2d7a53";
  ctx.beginPath();
  ctx.ellipse(cx, cy, 155, 88, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. Pause overlay if paused
  if (!state.running) {
    ctx.fillStyle = "rgba(8, 18, 27, 0.55)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = "#e6f0f7";
    ctx.font = "bold 36px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PAUSED", cx, cy);
  }
}

// Main rendering loop
function gameLoop(timestamp) {
  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }

  // Delta time in seconds (clamped to avoid huge jumps when tabbing away)
  const rawDt = (timestamp - state.lastTimestamp) / 1000;
  const dt = Math.min(rawDt, 0.05);
  state.lastTimestamp = timestamp;

  if (state.running) {
    update(dt);
  }

  render();

  // Update FPS counter twice per second
  state.fpsFrames += 1;
  state.fpsTimer += rawDt;
  if (state.fpsTimer >= 0.5) {
    const fps = Math.round(state.fpsFrames / state.fpsTimer);
    fpsCounter.textContent = `FPS: ${fps}`;
    state.fpsFrames = 0;
    state.fpsTimer = 0;
  }

  requestAnimationFrame(gameLoop);
}

// Initialize and start
setupCanvas();
requestAnimationFrame(gameLoop);
