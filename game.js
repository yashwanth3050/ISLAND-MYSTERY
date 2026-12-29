"use strict";

// Logical canvas dimensions (16:9)
const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status-text");
const fpsCounter = document.getElementById("fps-counter");
const hudLevel = document.getElementById("hud-level");
const hudScore = document.getElementById("hud-score");
const hudClues = document.getElementById("hud-clues");
const hudProgressFill = document.getElementById("hud-progress-fill");
const hudProgressText = document.getElementById("hud-progress-text");
const hudProgressWrap = document.getElementById("hud-progress-bar-wrap");
const hudTime = document.getElementById("hud-time");
const inventoryPanel = document.getElementById("inventory-panel");
const inventoryGrid = document.getElementById("inventory-grid");
const inventoryToggle = document.getElementById("inventory-toggle");
const inventoryClose = document.getElementById("inventory-close");
const inventoryCount = document.getElementById("inventory-count");
const investigationBox = document.getElementById("investigation-box");
const combineStatus = document.getElementById("combine-status");
const combineButtons = document.getElementById("combine-buttons");
const locationOverlay = document.getElementById("location-overlay");
const locationTitle = document.getElementById("location-title");
const locationDesc = document.getElementById("location-desc");
const locationPuzzle = document.getElementById("location-puzzle");
const locationInvestigateBtn = document.getElementById("location-investigate-btn");
const locationExitBtn = document.getElementById("location-exit-btn");
const objectiveText = document.getElementById("objective-text");
const levelCompleteOverlay = document.getElementById("level-complete-overlay");
const completeScore = document.getElementById("complete-score");
const completeTitle = document.getElementById("complete-title");
const completeClues = document.getElementById("complete-clues");
const completeTime = document.getElementById("complete-time");
const playAgainBtn = document.getElementById("play-again-btn");
const nextLevelBtn = document.getElementById("next-level-btn");
const timeUpOverlay = document.getElementById("time-up-overlay");
const timeupScore = document.getElementById("timeup-score");
const timeupClues = document.getElementById("timeup-clues");
const timeupLevel = document.getElementById("timeup-level");
const retryLevelBtn = document.getElementById("retry-level-btn");
const audioToggleBtn = document.getElementById("audio-toggle");

// Lightweight Web Audio API sound engine (no external audio files required)
const audio = {
  ctx: null,
  enabled: false,
  musicTimer: null,
  stepTimer: 0,
  noteIndex: 0,
  melody: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0],
};

function ensureAudioContext() {
  if (!audio.ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audio.ctx = new AudioCtx();
  }
  if (audio.ctx && audio.ctx.state === "suspended") {
    audio.ctx.resume();
  }
}

function playTone(freq, duration, type = "sine", volume = 0.08) {
  if (!audio.enabled || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function playClueSound() {
  playTone(523.25, 0.16, "triangle", 0.1);
  setTimeout(() => playTone(659.25, 0.18, "triangle", 0.1), 80);
  setTimeout(() => playTone(783.99, 0.28, "triangle", 0.11), 160);
}

function playPuzzleSuccessSound() {
  playTone(440, 0.16, "sine", 0.09);
  setTimeout(() => playTone(554.37, 0.16, "sine", 0.09), 90);
  setTimeout(() => playTone(659.25, 0.3, "sine", 0.1), 180);
}

function playPuzzleErrorSound() {
  playTone(190, 0.18, "sawtooth", 0.05);
  setTimeout(() => playTone(150, 0.22, "sawtooth", 0.05), 110);
}

function playFootstepSound() {
  playTone(110 + Math.random() * 25, 0.045, "triangle", 0.025);
}

function startBackgroundMusic() {
  if (audio.musicTimer) return;
  audio.musicTimer = setInterval(() => {
    if (!audio.enabled || !state.running) return;
    const freq = audio.melody[audio.noteIndex % audio.melody.length];
    audio.noteIndex += 1;
    playTone(freq, 0.65, "sine", 0.032);
  }, 680);
}

audioToggleBtn.addEventListener("click", () => {
  ensureAudioContext();
  audio.enabled = !audio.enabled;
  audioToggleBtn.textContent = audio.enabled ? "Sound: On" : "Sound: Off";
  audioToggleBtn.setAttribute("aria-pressed", String(audio.enabled));
  if (audio.enabled) {
    startBackgroundMusic();
    playTone(523.25, 0.14, "sine", 0.06);
  }
});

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
  level: 1,
  score: 0,
  cluesCollected: 0,
  totalClues: 5,
  remainingTime: 180, // seconds (3 minutes)
  inventory: [],
  inventoryOpen: false,
  selectedClueId: null,
  activeLocationId: null,
  levelComplete: false,
};

function formatTime(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function updateHUD() {
  const progress = state.totalClues > 0
    ? Math.min(100, Math.round((state.cluesCollected / state.totalClues) * 100))
    : 0;

  hudLevel.textContent = String(state.level);
  hudScore.textContent = String(state.score);
  hudClues.textContent = `${state.cluesCollected} / ${state.totalClues}`;
  hudProgressFill.style.width = `${progress}%`;
  hudProgressText.textContent = `${progress}%`;
  hudProgressWrap.setAttribute("aria-valuenow", String(progress));
  hudTime.textContent = formatTime(state.remainingTime);
  hudTime.classList.toggle("low-time", state.remainingTime <= 30);

  updateObjective();
}

function checkLevelCompletion() {
  if (state.levelComplete) return;

  const hasAllClues = state.cluesCollected >= state.totalClues;
  const solvedIntroPuzzle = lockedLocations.some((l) => l.investigated);
  const unlockedDestination = lockedLocations.some((l) => l.unlocked && l.id === "lighthouse-vault")
    || lockedLocations.every((l) => l.unlocked);

  if (hasAllClues && solvedIntroPuzzle && unlockedDestination) {
    state.levelComplete = true;
    state.running = false;
    statusText.textContent = "Complete";
    if (completeTitle) {
      completeTitle.textContent = state.level === 2
        ? "🏆 Victory! Island Mystery Solved!"
        : "🎉 Level 1 Complete!";
    }
    if (nextLevelBtn) {
      nextLevelBtn.style.display = state.level === 1 ? "inline-block" : "none";
    }
    completeScore.textContent = String(state.score);
    completeClues.textContent = `${state.cluesCollected} / ${state.totalClues}`;
    completeTime.textContent = formatTime(state.remainingTime);
    levelCompleteOverlay.classList.remove("hidden");
  }
}

function resetLevel() {
  state.running = true;
  state.levelComplete = false;
  state.score = 0;
  state.cluesCollected = 0;
  state.remainingTime = 180;
  state.inventory = [];
  state.inventoryOpen = false;
  state.selectedClueId = null;
  state.activeLocationId = null;

  explorer.x = CANVAS_WIDTH / 2 - 12;
  explorer.y = CANVAS_HEIGHT / 2 + 16;
  explorer.vx = 0;
  explorer.vy = 0;
  explorer.message = "";
  explorer.messageTimer = 0;

  for (const clue of clues) {
    clue.collected = false;
    clue.examined = false;
  }
  for (const loc of lockedLocations) {
    loc.unlocked = false;
    loc.investigated = false;
  }
  for (const combo of clueCombinations) {
    combo.unlocked = false;
  }
  hiddenLocation.revealed = false;
  hiddenLocation.claimed = false;
  tideShift.phase = 0;
  hazardCooldown = 0;
  particles.length = 0;
  puzzleState.matchProgress = 0;
  puzzleState.arrangePicked = [];
  puzzleState.puzzleFeedback = "";
  puzzleState.feedbackType = "";

  statusText.textContent = "Running";
  levelCompleteOverlay.classList.add("hidden");
  timeUpOverlay.classList.add("hidden");
  inventoryPanel.classList.add("hidden");
  locationOverlay.classList.add("hidden");
  updateHUD();
  renderInventory();
}

playAgainBtn.addEventListener("click", resetLevel);

function updateObjective() {
  if (!objectiveText) return;

  const solvedCount = lockedLocations.filter((l) => l.investigated).length;
  const unlockedCount = lockedLocations.filter((l) => l.unlocked).length;
  const examinedCount = clues.filter((c) => c.examined).length;

  if (state.levelComplete) {
    objectiveText.textContent = "Level 1 Complete! All objectives achieved!";
  } else if (state.cluesCollected === 0) {
    objectiveText.textContent = "Walk to the glowing Mysterious Note nearby and press E to collect it.";
  } else if (examinedCount === 0) {
    objectiveText.textContent = "Open your Inventory (I) and examine a collected clue for a secret tip.";
  } else if (unlockedCount === 0) {
    objectiveText.textContent = "Collect more clues to unlock the Ancient Rune Gate, Smuggler's Cove, or Vault.";
  } else if (solvedCount === 0) {
    objectiveText.textContent = "Press E to enter your unlocked location and solve its puzzle!";
  } else {
    objectiveText.textContent = `Finish Level 1: collect all clues (${state.cluesCollected}/${state.totalClues}) and unlock the Lighthouse Vault.`;
  }
}

// Keyboard input tracking
const keys = new Set();

// Playable explorer character
const explorer = {
  x: CANVAS_WIDTH / 2 - 12,
  y: CANVAS_HEIGHT / 2 + 16,
  vx: 0,
  vy: 0,
  radius: 11,
  maxSpeed: 155,
  accel: 920,
  friction: 820,
  facingX: 0,
  facingY: 1,
  animState: "idle", // "idle" | "walk" | "interact"
  walkCycle: 0,
  interactTimer: 0,
  interactDuration: 0.5,
  message: "",
  messageTimer: 0,
};

// Collectible clues scattered around walkable areas of the island
const clues = [
  {
    id: "note",
    type: "note",
    name: "Mysterious Note",
    icon: "📜",
    description: "A weathered message sealed in wax: 'Follow the northern rune.'",
    insight: "Under the wax seal is a faint sketch of three stones pointing straight toward the island's northern ridge.",
    x: cx - 58,
    y: cy + 8,
    points: 100,
    collected: false,
    examined: false,
  },
  {
    id: "symbol",
    type: "symbol",
    name: "Ancient Symbol",
    icon: "🔺",
    description: "A glowing stone carved with a forgotten island crest.",
    insight: "The triangle matches an old guardian mark: the island's vault opens only when the compass and key are united.",
    x: cx - 64,
    y: cy - 92,
    points: 150,
    collected: false,
    examined: false,
  },
  {
    id: "map",
    type: "map",
    name: "Old Map",
    icon: "🗺️",
    description: "A torn chart marking hidden spots along the shoreline.",
    insight: "A red X beside the freshwater pond suggests the island's true treasure was hidden where the stream begins.",
    x: cx - 184,
    y: cy + 32,
    points: 125,
    collected: false,
    examined: false,
  },
  {
    id: "compass",
    type: "compass",
    name: "Golden Compass",
    icon: "🧭",
    description: "A brass compass whose needle hums near the pond.",
    insight: "Rather than pointing north, the needle locks firmly onto the eastern pond bank—something metallic lies there.",
    x: cx + 22,
    y: cy + 126,
    points: 150,
    collected: false,
    examined: false,
  },
  {
    id: "key",
    type: "key",
    name: "Brass Key",
    icon: "🗝️",
    description: "An ornate antique key engraved with a wave pattern.",
    insight: "Salt residue and tiny numerals ('1742') reveal this key belonged to the island's first lighthouse keeper.",
    x: cx + 156,
    y: cy + 18,
    points: 175,
    collected: false,
    examined: false,
  },
];

// Multi-location clue combinations
const clueCombinations = [
  {
    id: "beacon-cipher",
    name: "Beacon Cipher",
    requires: ["note", "symbol"],
    points: 200,
    unlocked: false,
    deduction: "Combining the Note and Symbol decodes the sanctuary coordinates!",
  },
  {
    id: "tide-chart",
    name: "Tide Chart",
    requires: ["map", "compass"],
    points: 200,
    unlocked: false,
    deduction: "Map + Compass reveal the Sunken Shrine opens during High Tide!",
  },
  {
    id: "vault-override",
    name: "Vault Override",
    requires: ["compass", "key"],
    points: 250,
    unlocked: false,
    deduction: "Compass + Key align the Lighthouse Vault's inner seal!",
  },
];

function renderCombinations() {
  if (!combineButtons || !combineStatus) return;
  combineButtons.innerHTML = "";
  let anyAvailable = false;

  for (const combo of clueCombinations) {
    const hasAll = combo.requires.every((id) => {
      const c = clues.find((cl) => cl.id === id);
      return c && c.collected;
    });
    if (!hasAll && !combo.unlocked) continue;
    anyAvailable = true;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `puzzle-btn${combo.unlocked ? " matched" : ""}`;
    btn.disabled = combo.unlocked;
    btn.textContent = combo.unlocked ? `✓ ${combo.name}` : `Combine: ${combo.name} (+${combo.points})`;
    btn.addEventListener("click", () => {
      combo.unlocked = true;
      state.score += combo.points;
      combineStatus.textContent = combo.deduction;
      combineStatus.className = "puzzle-status success";
      updateHUD();
      renderCombinations();
    });
    combineButtons.appendChild(btn);
  }

  if (!anyAvailable) {
    combineStatus.textContent = "Combine Clues: collect pairs to unlock hidden deductions.";
    combineStatus.className = "puzzle-status";
  }
}

function renderInvestigationPanel() {
  const clue = clues.find((c) => c.id === state.selectedClueId && c.collected);
  if (!clue) {
    investigationBox.innerHTML = `<div class="investigation-placeholder">Select a collected clue above to examine it for hidden secrets.</div>`;
    return;
  }

  if (clue.examined) {
    investigationBox.innerHTML = `
      <div class="investigation-top">
        <span class="investigation-title">${clue.icon} ${clue.name} — Examined</span>
      </div>
      <div class="investigation-insight">${clue.insight}</div>
    `;
  } else {
    investigationBox.innerHTML = `
      <div class="investigation-top">
        <span class="investigation-title">${clue.icon} ${clue.name}</span>
        <button id="examine-clue-btn" class="examine-btn" type="button">Examine Clue (+50 pts)</button>
      </div>
      <div class="inventory-desc">${clue.description}</div>
    `;
    document.getElementById("examine-clue-btn").addEventListener("click", () => {
      clue.examined = true;
      state.score += 50;
      updateHUD();
      renderInventory();
    });
  }
}

function renderInventory() {
  inventoryCount.textContent = String(state.inventory.length);
  inventoryGrid.innerHTML = "";

  for (const clue of clues) {
    const card = document.createElement("div");
    if (clue.collected) {
      const isSelected = state.selectedClueId === clue.id;
      card.className = `inventory-card selectable${isSelected ? " selected" : ""}`;
      card.innerHTML = `
        <div class="inventory-card-top">
          <span class="inventory-icon">${clue.icon}</span>
          <span class="inventory-points">+${clue.points} pts</span>
        </div>
        <div class="inventory-name">${clue.name}</div>
        <div class="inventory-desc">${clue.description}</div>
        ${clue.examined ? `<span class="examined-badge">✓ Examined</span>` : ""}
      `;
      card.addEventListener("click", () => {
        state.selectedClueId = clue.id;
        renderInventory();
      });
    } else {
      card.className = "inventory-card locked";
      card.innerHTML = `
        <div class="inventory-card-top">
          <span class="inventory-icon">❓</span>
          <span class="inventory-points">Hidden</span>
        </div>
        <div class="inventory-name">Undiscovered Clue</div>
        <div class="inventory-desc">Explore the island to uncover this mystery.</div>
      `;
    }

    inventoryGrid.appendChild(card);
  }

  renderInvestigationPanel();
  renderCombinations();
}

function setInventoryOpen(open) {
  state.inventoryOpen = open;
  inventoryPanel.classList.toggle("hidden", !open);
  inventoryToggle.setAttribute("aria-expanded", String(open));
  if (open) {
    keys.clear();
    renderInventory();
  }
}

inventoryToggle.addEventListener("click", () => {
  setInventoryOpen(!state.inventoryOpen);
});

inventoryClose.addEventListener("click", () => {
  setInventoryOpen(false);
});

const CLUE_INTERACT_RANGE = 48;

function findNearbyClue() {
  let closest = null;
  let closestDist = CLUE_INTERACT_RANGE;
  for (const clue of clues) {
    if (clue.collected) continue;
    const dist = Math.hypot(explorer.x - clue.x, explorer.y - clue.y);
    if (dist <= closestDist) {
      closest = clue;
      closestDist = dist;
    }
  }
  return closest;
}

function triggerInteract() {
  if (!state.running || explorer.interactTimer > 0) return;
  explorer.animState = "interact";
  explorer.interactTimer = explorer.interactDuration;

  const nearby = findNearbyClue();
  if (nearby) {
    nearby.collected = true;
    state.inventory.push(nearby);
    state.cluesCollected += 1;
    state.score += nearby.points;
    spawnCollectBurst(nearby.x, nearby.y);
    playClueSound();
    updateHUD();
    renderInventory();

    if (state.cluesCollected === state.totalClues) {
      explorer.message = `All clues found! (+${nearby.points})`;
      explorer.messageTimer = 2.4;
    } else {
      explorer.message = `Found ${nearby.name}! (+${nearby.points})`;
      explorer.messageTimer = 1.6;
    }
    checkLevelCompletion();
    return;
  }

  const nearbyLoc = findNearbyLockedLocation();
  if (nearbyLoc) {
    if (nearbyLoc.unlocked) {
      enterLocation(nearbyLoc);
      return;
    }
    if (hasRequiredClues(nearbyLoc)) {
      nearbyLoc.unlocked = true;
      state.score += nearbyLoc.points;
      spawnCollectBurst(nearbyLoc.x, nearbyLoc.y);
      updateHUD();
      explorer.message = `Unlocked ${nearbyLoc.name}! (+${nearbyLoc.points})`;
      explorer.messageTimer = 2.2;
      checkLevelCompletion();
    } else {
      const missing = getMissingClueNames(nearbyLoc).join(" & ");
      explorer.message = `Needs: ${missing}`;
      explorer.messageTimer = 1.8;
    }
    return;
  }

  // Check if claiming the hidden Sunken Shrine in Level 2
  if (state.level >= 2 && hiddenLocation.revealed && !hiddenLocation.claimed) {
    const dist = Math.hypot(explorer.x - hiddenLocation.x, explorer.y - hiddenLocation.y);
    if (dist <= 48) {
      hiddenLocation.claimed = true;
      state.score += 300;
      spawnCollectBurst(hiddenLocation.x, hiddenLocation.y);
      updateHUD();
      explorer.message = "Sunken Shrine claimed! (+300)";
      explorer.messageTimer = 2.2;
      return;
    }
  }

  explorer.message = "Inspecting...";
  explorer.messageTimer = 1.0;
}

// Short sparkle particles when collecting a clue
const particles = [];

function spawnCollectBurst(x, y) {
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const speed = 35 + Math.random() * 45;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
      color: i % 2 === 0 ? "#ffe27a" : "#4ecdc4",
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function drawParticles() {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5 * alpha + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Handle keyboard controls
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }

  if (state.activeLocationId) {
    if (key === "escape" || key === "q") {
      exitLocation();
      return;
    }
    if (key === "e" || key === " ") {
      investigateActiveLocation();
      return;
    }
    if (key === "p") {
      state.running = !state.running;
      statusText.textContent = state.running ? "Running" : "Paused";
    }
    return;
  }

  if (key === "i" || key === "tab") {
    event.preventDefault();
    setInventoryOpen(!state.inventoryOpen);
    return;
  }

  if (key === "escape" && state.inventoryOpen) {
    setInventoryOpen(false);
    return;
  }

  if (key === "p") {
    state.running = !state.running;
    statusText.textContent = state.running ? "Running" : "Paused";
    return;
  }

  if (state.inventoryOpen) return;

  if (key === "e" || key === " ") {
    triggerInteract();
    return;
  }

  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

// Prevent stuck keys when switching tabs or windows
window.addEventListener("blur", () => {
  keys.clear();
});

// Locked locations that open once their required clue(s) are collected
const lockedLocations = [
  {
    id: "rune-gate",
    name: "Ancient Rune Gate",
    x: cx - 32,
    y: cy - 64,
    radius: 22,
    requiredClues: ["symbol"],
    unlocked: false,
    investigated: false,
    points: 200,
    color: "#4ecdc4",
    interiorDesc: "Carved obsidian pillars hum with teal light inside this forgotten temple chamber.",
    discoveryText: "You decipher the central altar: the island was once a sanctuary guarding an ancient beacon.",
  },
  {
    id: "smugglers-cove",
    name: "Smuggler's Cove",
    x: cx - 216,
    y: cy + 28,
    radius: 22,
    requiredClues: ["map"],
    unlocked: false,
    investigated: false,
    points: 200,
    color: "#e0b341",
    interiorDesc: "Lantern light flickers across weathered crates, barrels, and a hidden wooden chest.",
    discoveryText: "Inside the chest lies a ship's log from 1742 detailing where the lighthouse keeper hid the vault key.",
  },
  {
    id: "lighthouse-vault",
    name: "Lighthouse Vault",
    x: cx + 148,
    y: cy + 56,
    radius: 22,
    requiredClues: ["compass", "key"],
    unlocked: false,
    investigated: false,
    points: 300,
    color: "#ff9f43",
    interiorDesc: "A sweeping golden beam illuminates brass mechanisms surrounding the island's inner relic.",
    discoveryText: "You activate the vault relic! The mystery of the island is revealed—its beacon shines once more.",
  },
];

function getActiveLocation() {
  return lockedLocations.find((l) => l.id === state.activeLocationId) || null;
}

// Simple per-location puzzle state
const puzzleState = {
  // 1. Matching symbols (Ancient Rune Gate)
  matchTarget: "🔺",
  matchChoices: ["🔺", "🌊", "🧭", "🗝️"],
  matchProgress: 0,
  matchSequence: ["🔺", "🌊", "🧭"],
  // 2. Arranging objects (Smuggler's Cove)
  arrangeOrder: ["Map", "Compass", "Key"],
  arrangePicked: [],
  // 3. Interpreting clues (Lighthouse Vault)
  riddleFeedback: "",
  puzzleFeedback: "",
  feedbackType: "", // "success" | "error" | ""
};

function completeLocationPuzzle(loc) {
  if (loc.investigated) return;
  loc.investigated = true;
  state.score += 250;
  playPuzzleSuccessSound();
  puzzleState.puzzleFeedback = "✓ Puzzle solved! (+250 pts)";
  puzzleState.feedbackType = "success";
  updateHUD();
  updateLocationOverlay();
  checkLevelCompletion();
}

function renderLocationPuzzle(loc) {
  locationPuzzle.innerHTML = "";
  locationInvestigateBtn.style.display = "none";

  if (loc.investigated) return;

  if (loc.id === "rune-gate") {
    // Match the glowing symbol sequence
    const target = puzzleState.matchSequence[puzzleState.matchProgress];
    const prompt = document.createElement("span");
    prompt.className = "puzzle-status";
    prompt.textContent = `Match symbol ${puzzleState.matchProgress + 1}/${puzzleState.matchSequence.length}: ${target}`;
    locationPuzzle.appendChild(prompt);

    for (const sym of puzzleState.matchChoices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "puzzle-btn";
      btn.textContent = sym;
      btn.addEventListener("click", () => {
        if (sym === target) {
          puzzleState.matchProgress += 1;
          puzzleState.puzzleFeedback = "✓ Correct symbol matched!";
          puzzleState.feedbackType = "success";
          if (puzzleState.matchProgress >= puzzleState.matchSequence.length) {
            completeLocationPuzzle(loc);
            return;
          }
        } else {
          puzzleState.matchProgress = 0;
          playPuzzleErrorSound();
          puzzleState.puzzleFeedback = "✗ Wrong symbol — sequence reset!";
          puzzleState.feedbackType = "error";
        }
        renderLocationPuzzle(loc);
      });
      locationPuzzle.appendChild(btn);
    }
  } else if (loc.id === "smugglers-cove") {
    // Arrange objects in order: Map -> Compass -> Key
    const hint = document.createElement("span");
    hint.className = "puzzle-status";
    hint.textContent = `Order: ${puzzleState.arrangePicked.join(" → ") || "Chart, then Guide, then Unlock"}`;
    locationPuzzle.appendChild(hint);

    for (const item of ["Key", "Map", "Compass"]) {
      const btn = document.createElement("button");
      btn.type = "button";
      const alreadyPicked = puzzleState.arrangePicked.includes(item);
      btn.className = `puzzle-btn${alreadyPicked ? " matched" : ""}`;
      btn.textContent = item;
      btn.disabled = alreadyPicked;
      btn.addEventListener("click", () => {
        const expected = puzzleState.arrangeOrder[puzzleState.arrangePicked.length];
        if (item === expected) {
          puzzleState.arrangePicked.push(item);
          puzzleState.puzzleFeedback = `✓ Placed ${item} correctly!`;
          puzzleState.feedbackType = "success";
          if (puzzleState.arrangePicked.length === puzzleState.arrangeOrder.length) {
            completeLocationPuzzle(loc);
            return;
          }
        } else {
          puzzleState.arrangePicked = [];
          playPuzzleErrorSound();
          puzzleState.puzzleFeedback = "✗ Wrong order — try again!";
          puzzleState.feedbackType = "error";
        }
        renderLocationPuzzle(loc);
      });
      locationPuzzle.appendChild(btn);
    }
  } else if (loc.id === "lighthouse-vault") {
    // Interpret clues: what year is engraved on the Brass Key?
    const hint = document.createElement("span");
    hint.className = "puzzle-status";
    hint.textContent = "Clue Riddle: Year on the Brass Key?";
    locationPuzzle.appendChild(hint);

    for (const year of ["1688", "1742", "1815"]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "puzzle-btn";
      btn.textContent = year;
      btn.addEventListener("click", () => {
        if (year === "1742") {
          completeLocationPuzzle(loc);
        } else {
          playPuzzleErrorSound();
          puzzleState.puzzleFeedback = "✗ Incorrect — check the Brass Key clue!";
          puzzleState.feedbackType = "error";
          renderLocationPuzzle(loc);
        }
      });
      locationPuzzle.appendChild(btn);
    }
  }

  if (puzzleState.puzzleFeedback) {
    const fb = document.createElement("span");
    fb.className = `puzzle-status${puzzleState.feedbackType ? ` ${puzzleState.feedbackType}` : ""}`;
    fb.textContent = puzzleState.puzzleFeedback;
    locationPuzzle.appendChild(fb);
  }
}

function updateLocationOverlay() {
  const loc = getActiveLocation();
  if (!loc) {
    locationOverlay.classList.add("hidden");
    return;
  }

  locationOverlay.classList.remove("hidden");
  locationTitle.textContent = loc.investigated ? `${loc.name} — Solved!` : loc.name;
  locationDesc.textContent = loc.investigated ? loc.discoveryText : loc.interiorDesc;
  renderLocationPuzzle(loc);
}

function enterLocation(loc) {
  state.activeLocationId = loc.id;
  puzzleState.puzzleFeedback = "";
  keys.clear();
  updateLocationOverlay();
}

function exitLocation() {
  state.activeLocationId = null;
  puzzleState.puzzleFeedback = "";
  updateLocationOverlay();
}

function investigateActiveLocation() {
  // Puzzles are solved via the interactive controls inside the overlay
}

locationInvestigateBtn.addEventListener("click", investigateActiveLocation);
locationExitBtn.addEventListener("click", exitLocation);

function hasRequiredClues(location) {
  return location.requiredClues.every((id) => {
    const clue = clues.find((c) => c.id === id);
    return clue && clue.collected;
  });
}

function getMissingClueNames(location) {
  return location.requiredClues
    .map((id) => clues.find((c) => c.id === id))
    .filter((clue) => clue && !clue.collected)
    .map((clue) => clue.name);
}

function findNearbyLockedLocation() {
  let closest = null;
  let closestDist = 56;
  for (const loc of lockedLocations) {
    const dist = Math.hypot(explorer.x - loc.x, explorer.y - loc.y);
    if (dist <= closestDist) {
      closest = loc;
      closestDist = dist;
    }
  }
  return closest;
}

// Level 2 dynamic environment elements
const shiftingPlatforms = [
  { baseX: cx + 76, baseY: cy + 28, ampX: 38, ampY: 0, speed: 1.4, w: 34, h: 20, x: cx + 76, y: cy + 28 },
  { baseX: cx + 48, baseY: cy + 92, ampX: 0, ampY: 28, speed: 1.6, w: 28, h: 22, x: cx + 48, y: cy + 92 },
];

const changingPathways = [
  { x: cx - 120, y: cy + 68, r: 24, period: 5.0, offset: 0.0, open: true },
  { x: cx + 108, y: cy - 36, r: 24, period: 5.5, offset: 2.2, open: true },
];

const level2Obstacles = [
  { x: cx - 42, y: cy + 88, rx: 22, ry: 12, rot: 0.25 },
  { x: cx - 154, y: cy - 12, rx: 20, ry: 11, rot: -0.3 },
  { x: cx + 178, y: cy - 18, rx: 19, ry: 12, rot: 0.4 },
  { x: cx + 6, y: cy - 102, rx: 24, ry: 11, rot: -0.15 },
];

const hiddenLocation = {
  id: "sunken-shrine",
  name: "Sunken Shrine",
  x: cx + 214,
  y: cy + 96,
  radius: 20,
  revealed: false,
  claimed: false,
};

// Shifting stage geometry: alternates between Low Tide (Phase 0) and High Tide (Phase 1)
const tideShift = {
  phase: 0, // 0 = Low Tide (west open), 1 = High Tide (east open)
  interval: 8,
  timer: 0,
  westChannel: { x: cx - 186, y: cy + 28, r: 28 },
  eastChannel: { x: cx + 148, y: cy + 12, r: 28 },
};

function updateLevel2Elements() {
  if (state.level < 2) return;
  const t = state.elapsedTime;

  const newPhase = Math.floor(t / tideShift.interval) % 2;
  if (newPhase !== tideShift.phase) {
    tideShift.phase = newPhase;
    explorer.message = newPhase === 0
      ? "Low Tide: West path open!"
      : "High Tide: East bridge raised!";
    explorer.messageTimer = 2.0;
  }

  for (const plat of shiftingPlatforms) {
    plat.x = plat.baseX + Math.sin(t * plat.speed) * plat.ampX;
    plat.y = plat.baseY + Math.cos(t * plat.speed) * plat.ampY;
  }

  for (const gate of changingPathways) {
    const phase = ((t + gate.offset) % gate.period) / gate.period;
    gate.open = phase < 0.58;
  }

  // Reveal the hidden Sunken Shrine when the explorer approaches
  if (!hiddenLocation.revealed) {
    const dist = Math.hypot(explorer.x - hiddenLocation.x, explorer.y - hiddenLocation.y);
    if (dist < 95) {
      hiddenLocation.revealed = true;
      explorer.message = "Secret found: Sunken Shrine!";
      explorer.messageTimer = 2.0;
    }
  }
}

function drawLevel2Elements() {
  if (state.level < 2) return;

  // Shifting platforms
  for (const plat of shiftingPlatforms) {
    ctx.save();
    ctx.translate(plat.x, plat.y);
    ctx.fillStyle = "rgba(10, 28, 34, 0.35)";
    ctx.beginPath();
    ctx.roundRect(-plat.w / 2 + 3, -plat.h / 2 + 5, plat.w, plat.h, 6);
    ctx.fill();

    ctx.fillStyle = "#8a9aa3";
    ctx.strokeStyle = "#4ecdc4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-plat.w / 2, -plat.h / 2, plat.w, plat.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Changing pathway barriers
  for (const gate of changingPathways) {
    ctx.save();
    ctx.translate(gate.x, gate.y);
    ctx.strokeStyle = gate.open ? "rgba(78, 205, 196, 0.7)" : "#ff6b6b";
    ctx.fillStyle = gate.open ? "rgba(78, 205, 196, 0.14)" : "rgba(255, 107, 107, 0.32)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash(gate.open ? [4, 4] : []);
    ctx.beginPath();
    ctx.arc(0, 0, gate.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Additional obstacles (fallen logs / brambles)
  for (const ob of level2Obstacles) {
    ctx.save();
    ctx.translate(ob.x, ob.y);
    ctx.rotate(ob.rot);
    ctx.fillStyle = "rgba(10, 28, 22, 0.3)";
    ctx.beginPath();
    ctx.ellipse(2, 4, ob.rx, ob.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5c3f28";
    ctx.strokeStyle = "#362315";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-ob.rx, -ob.ry, ob.rx * 2, ob.ry * 2, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Hidden Sunken Shrine (fades in when discovered)
  if (hiddenLocation.revealed) {
    ctx.save();
    ctx.translate(hiddenLocation.x, hiddenLocation.y);
    ctx.fillStyle = hiddenLocation.claimed
      ? "rgba(78, 205, 196, 0.25)"
      : "rgba(255, 226, 122, 0.32)";
    ctx.strokeStyle = hiddenLocation.claimed ? "#4ecdc4" : "#ffe27a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, hiddenLocation.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffe27a";
    ctx.fillText(hiddenLocation.claimed ? "✦" : "🏛", 0, 1);
    ctx.restore();
  }

  // Shifting tide channels (alternate between Low Tide & High Tide)
  const channels = [
    { ...tideShift.westChannel, open: tideShift.phase === 0, label: "West Path" },
    { ...tideShift.eastChannel, open: tideShift.phase === 1, label: "East Bridge" },
  ];
  for (const ch of channels) {
    ctx.save();
    ctx.translate(ch.x, ch.y);
    ctx.fillStyle = ch.open ? "rgba(78, 205, 196, 0.2)" : "rgba(20, 100, 145, 0.55)";
    ctx.strokeStyle = ch.open ? "#4ecdc4" : "#29a3b8";
    ctx.lineWidth = 2.5;
    ctx.setLineDash(ch.open ? [6, 4] : []);
    ctx.beginPath();
    ctx.arc(0, 0, ch.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ch.open ? "#e6f0f7" : "#a6e1f2";
    ctx.font = "bold 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ch.open ? "OPEN" : "TIDE", 0, 0);
    ctx.restore();
  }
}

// Level 2 environmental hazards (steam geysers with telegraph & eruption cycle)
const hazards = [
  { x: cx - 78, y: cy + 44, r: 22, period: 4.5, offset: 0.4, active: false, warn: false },
  { x: cx + 92, y: cy - 58, r: 22, period: 5.0, offset: 2.1, active: false, warn: false },
];

let hazardCooldown = 0;

function updateHazards(dt) {
  if (state.level < 2) return;
  if (hazardCooldown > 0) hazardCooldown = Math.max(0, hazardCooldown - dt);

  const t = state.elapsedTime;
  for (const h of hazards) {
    const phase = ((t + h.offset) % h.period) / h.period;
    h.warn = phase >= 0.55 && phase < 0.72;
    h.active = phase >= 0.72 && phase < 0.9;

    if (h.active && hazardCooldown <= 0) {
      const dist = Math.hypot(explorer.x - h.x, explorer.y - h.y);
      if (dist < h.r + explorer.radius * 0.7) {
        hazardCooldown = 1.2;
        state.remainingTime = Math.max(0, state.remainingTime - 5);
        // Gentle knockback away from the geyser
        const angle = Math.atan2(explorer.y - h.y, explorer.x - h.x);
        const pushX = explorer.x + Math.cos(angle) * 26;
        const pushY = explorer.y + Math.sin(angle) * 26;
        if (isWalkable(pushX, pushY)) {
          explorer.x = pushX;
          explorer.y = pushY;
        }
        explorer.message = "Geyser hit! -5s";
        explorer.messageTimer = 1.4;
      }
    }
  }
}

function drawHazards() {
  if (state.level < 2) return;
  for (const h of hazards) {
    ctx.save();
    ctx.translate(h.x, h.y);

    // Base vent
    ctx.fillStyle = "#3b464d";
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    if (h.warn) {
      ctx.strokeStyle = "rgba(255, 196, 77, 0.85)";
      ctx.fillStyle = "rgba(255, 196, 77, 0.18)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (h.active) {
      ctx.fillStyle = "rgba(255, 107, 107, 0.45)";
      ctx.strokeStyle = "#ff6b6b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 240, 220, 0.85)";
      ctx.beginPath();
      ctx.arc(0, 0, h.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function startLevel2() {
  resetLevel();
  state.level = 2;
  state.remainingTime = 150;
  hiddenLocation.revealed = false;
  hiddenLocation.claimed = false;
  updateHUD();
}

nextLevelBtn.addEventListener("click", startLevel2);
retryLevelBtn.addEventListener("click", startLevel2);

// Check whether a point stays on the walkable island and clear of obstacles
function isWalkable(x, y) {
  const pad = explorer.radius;

  // 1. Surrounding ocean boundary (keep explorer on the beach)
  const dx = (x - CANVAS_WIDTH / 2) / 260;
  const dy = (y - CANVAS_HEIGHT / 2) / 162;
  if (dx * dx + dy * dy > 1) return false;

  // 2. Interior pond water boundary
  const px = (x - pond.x) / (pond.rx + pad * 0.5);
  const py = (y - pond.y) / (pond.ry + pad * 0.5);
  if (px * px + py * py < 1) return false;

  // 3. Rocks (elliptical collision rotated to match each rock)
  for (const r of rocks) {
    const rx = x - r.x;
    const ry = y - r.y;
    const cos = Math.cos(-r.rot);
    const sin = Math.sin(-r.rot);
    const localX = rx * cos - ry * sin;
    const localY = rx * sin + ry * cos;
    const ex = localX / (r.rx + pad * 0.65);
    const ey = localY / (r.ry + pad * 0.65);
    if (ex * ex + ey * ey < 1) return false;
  }

  // 4. Forest trees (trunk/inner canopy collision)
  for (const t of forestTrees) {
    const tx = x - t.x;
    const ty = y - t.y;
    const minDist = t.r * 0.45 + pad * 0.6;
    if (tx * tx + ty * ty < minDist * minDist) return false;
  }

  // 5. Palm trees (trunk collision)
  for (const p of palmTrees) {
    const tx = x - p.x;
    const ty = y - (p.y + 6 * p.scale);
    const minDist = 7 * p.scale + pad * 0.55;
    if (tx * tx + ty * ty < minDist * minDist) return false;
  }

  // 6. Locked locations (solid until unlocked)
  for (const loc of lockedLocations) {
    if (loc.unlocked) continue;
    const lx = x - loc.x;
    const ly = y - loc.y;
    const minDist = loc.radius * 0.72 + pad * 0.55;
    if (lx * lx + ly * ly < minDist * minDist) return false;
  }

  // 7. Level 2 changing pathways & additional obstacles
  if (state.level >= 2) {
    for (const gate of changingPathways) {
      if (gate.open) continue;
      const gx = x - gate.x;
      const gy = y - gate.y;
      const minDist = gate.r + pad * 0.4;
      if (gx * gx + gy * gy < minDist * minDist) return false;
    }

    for (const ob of level2Obstacles) {
      const ox = x - ob.x;
      const oy = y - ob.y;
      const cos = Math.cos(-ob.rot);
      const sin = Math.sin(-ob.rot);
      const localX = ox * cos - oy * sin;
      const localY = ox * sin + oy * cos;
      const ex = localX / (ob.rx + pad * 0.45);
      const ey = localY / (ob.ry + pad * 0.45);
      if (ex * ex + ey * ey < 1) return false;
    }

    // Shifting tide channel blocking
    const activeBlocked = tideShift.phase === 0 ? tideShift.eastChannel : tideShift.westChannel;
    const cxDiff = x - activeBlocked.x;
    const cyDiff = y - activeBlocked.y;
    const blockDist = activeBlocked.r + pad * 0.35;
    if (cxDiff * cxDiff + cyDiff * cyDiff < blockDist * blockDist) return false;
  }

  return true;
}

// Camera system that smoothly follows the player inside world bounds
const camera = {
  x: explorer.x,
  y: explorer.y,
  zoom: 1.22,
  followSpeed: 6,
};

function updateCamera(dt) {
  const halfViewW = CANVAS_WIDTH / (2 * camera.zoom);
  const halfViewH = CANVAS_HEIGHT / (2 * camera.zoom);

  // Smoothly lerp toward the explorer
  const t = Math.min(1, camera.followSpeed * dt);
  camera.x += (explorer.x - camera.x) * t;
  camera.y += (explorer.y - camera.y) * t;

  // Clamp camera so the viewport stays inside the world
  camera.x = Math.max(halfViewW, Math.min(CANVAS_WIDTH - halfViewW, camera.x));
  camera.y = Math.max(halfViewH, Math.min(CANVAS_HEIGHT - halfViewH, camera.y));
}

// Update game logic
function update(dt) {
  state.elapsedTime += dt;
  state.remainingTime = Math.max(0, state.remainingTime - dt);
  updateLevel2Elements();
  updateHazards(dt);
  updateParticles(dt);
  updateHUD();

  // Fail state when countdown expires on any level
  if (state.remainingTime <= 0 && !state.levelComplete) {
    state.running = false;
    statusText.textContent = "Time Up";
    timeupScore.textContent = String(state.score);
    timeupClues.textContent = `${state.cluesCollected} / ${state.totalClues}`;
    timeupLevel.textContent = String(state.level);
    timeUpOverlay.classList.remove("hidden");
    return;
  }

  // Skip island movement while inside a location
  if (state.activeLocationId) return;

  if (explorer.messageTimer > 0) {
    explorer.messageTimer = Math.max(0, explorer.messageTimer - dt);
  }

  // Interaction animation takes brief priority
  if (explorer.interactTimer > 0) {
    explorer.interactTimer = Math.max(0, explorer.interactTimer - dt);
    explorer.animState = "interact";
    // Gently bleed off remaining momentum while interacting
    explorer.vx *= Math.max(0, 1 - 10 * dt);
    explorer.vy *= Math.max(0, 1 - 10 * dt);
    updateCamera(dt);
    return;
  }

  // Movement input
  let inputX = 0;
  let inputY = 0;
  if (keys.has("w") || keys.has("arrowup")) inputY -= 1;
  if (keys.has("s") || keys.has("arrowdown")) inputY += 1;
  if (keys.has("a") || keys.has("arrowleft")) inputX -= 1;
  if (keys.has("d") || keys.has("arrowright")) inputX += 1;

  if (inputX !== 0 || inputY !== 0) {
    const len = Math.hypot(inputX, inputY);
    inputX /= len;
    inputY /= len;

    // Accelerate smoothly toward target velocity
    const targetVx = inputX * explorer.maxSpeed;
    const targetVy = inputY * explorer.maxSpeed;
    const step = explorer.accel * dt;
    const dvx = targetVx - explorer.vx;
    const dvy = targetVy - explorer.vy;
    const dLen = Math.hypot(dvx, dvy);
    if (dLen <= step) {
      explorer.vx = targetVx;
      explorer.vy = targetVy;
    } else {
      explorer.vx += (dvx / dLen) * step;
      explorer.vy += (dvy / dLen) * step;
    }

    // Smoothly turn facing direction toward input
    const turnRate = Math.min(1, 14 * dt);
    const fx = explorer.facingX + (inputX - explorer.facingX) * turnRate;
    const fy = explorer.facingY + (inputY - explorer.facingY) * turnRate;
    const fLen = Math.hypot(fx, fy) || 1;
    explorer.facingX = fx / fLen;
    explorer.facingY = fy / fLen;
  } else {
    // Decelerate smoothly when no keys are held
    const speed = Math.hypot(explorer.vx, explorer.vy);
    const drop = explorer.friction * dt;
    if (speed <= drop) {
      explorer.vx = 0;
      explorer.vy = 0;
    } else {
      explorer.vx -= (explorer.vx / speed) * drop;
      explorer.vy -= (explorer.vy / speed) * drop;
    }
  }

  // Apply velocity with axis-separated sliding collision
  const speed = Math.hypot(explorer.vx, explorer.vy);
  if (speed > 2) {
    const nextX = explorer.x + explorer.vx * dt;
    const nextY = explorer.y + explorer.vy * dt;
    if (isWalkable(nextX, explorer.y)) {
      explorer.x = nextX;
    } else {
      explorer.vx = 0;
    }
    if (isWalkable(explorer.x, nextY)) {
      explorer.y = nextY;
    } else {
      explorer.vy = 0;
    }

    explorer.animState = "walk";
    explorer.walkCycle += dt * (4 + (speed / explorer.maxSpeed) * 8);

    // Subtle footstep sound & dust puff while walking
    audio.stepTimer -= dt;
    if (audio.stepTimer <= 0) {
      audio.stepTimer = 0.28;
      playFootstepSound();
      particles.push({
        x: explorer.x,
        y: explorer.y + 8,
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 0.5) * 12,
        life: 0.28,
        maxLife: 0.28,
        color: "rgba(235, 224, 195, 0.75)",
      });
    }
  } else {
    explorer.animState = "idle";
  }

  updateCamera(dt);
}

// Deterministic pseudo-random generator so the island looks consistent every load
function createRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Build an organic closed polygon path around (cx, cy)
function buildIslandPoints(cx, cy, rx, ry, lobes, seed) {
  const rng = createRng(seed);
  const phases = Array.from({ length: lobes }, () => rng() * Math.PI * 2);
  const amps = Array.from({ length: lobes }, (_, i) => (i === 0 ? 0.08 : 0.05) + rng() * 0.04);
  const steps = 72;
  const pts = [];

  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    let rMod = 1;
    for (let k = 0; k < lobes; k++) {
      rMod += Math.sin(angle * (k + 2) + phases[k]) * amps[k];
    }
    pts.push({
      x: cx + Math.cos(angle) * rx * rMod,
      y: cy + Math.sin(angle) * ry * rMod,
    });
  }
  return pts;
}

function traceSmoothClosedPath(pts) {
  ctx.beginPath();
  const len = pts.length;
  for (let i = 0; i < len; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % len];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    if (i === 0) {
      const prev = pts[len - 1];
      ctx.moveTo((prev.x + curr.x) / 2, (prev.y + curr.y) / 2);
    }
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

// Pre-generated island environment data
const cx = CANVAS_WIDTH / 2;
const cy = CANVAS_HEIGHT / 2;
const worldRng = createRng(4207);

const shallowPts = buildIslandPoints(cx, cy, 345, 225, 4, 101);
const wetSandPts = buildIslandPoints(cx, cy, 298, 190, 4, 101);
const beachPts = buildIslandPoints(cx, cy, 286, 180, 4, 101);
const grassPts = buildIslandPoints(cx - 4, cy - 4, 226, 140, 4, 202);
const highlandPts = buildIslandPoints(cx - 34, cy - 18, 128, 76, 3, 303);

const sandSpeckles = Array.from({ length: 110 }, () => {
  const angle = worldRng() * Math.PI * 2;
  const dist = 0.72 + worldRng() * 0.25;
  return {
    x: cx + Math.cos(angle) * 280 * dist,
    y: cy + Math.sin(angle) * 175 * dist,
    r: 1 + worldRng() * 1.8,
    alpha: 0.18 + worldRng() * 0.22,
  };
});

const grassTufts = Array.from({ length: 55 }, () => {
  const angle = worldRng() * Math.PI * 2;
  const dist = worldRng() * 0.88;
  return {
    x: cx - 4 + Math.cos(angle) * 205 * dist,
    y: cy - 4 + Math.sin(angle) * 124 * dist,
    s: 3 + worldRng() * 3,
  };
});

// Rocks (coastal and inland clusters)
const rocks = [
  { x: cx - 235, y: cy + 72, rx: 18, ry: 13, rot: 0.3, moss: true },
  { x: cx - 214, y: cy + 88, rx: 11, ry: 8, rot: -0.2, moss: false },
  { x: cx + 228, y: cy - 58, rx: 20, ry: 14, rot: -0.4, moss: true },
  { x: cx + 248, y: cy - 40, rx: 10, ry: 8, rot: 0.5, moss: false },
  { x: cx - 102, y: cy - 72, rx: 16, ry: 11, rot: 0.1, moss: true },
  { x: cx - 80, y: cy - 82, rx: 9, ry: 7, rot: 0.6, moss: false },
  { x: cx + 52, y: cy + 86, rx: 15, ry: 11, rot: -0.3, moss: true },
  { x: cx + 128, y: cy + 12, rx: 12, ry: 9, rot: 0.2, moss: false },
  { x: cx + 185, y: cy + 105, rx: 17, ry: 12, rot: -0.5, moss: false },
  { x: cx - 165, y: cy - 118, rx: 14, ry: 10, rot: 0.4, moss: true },
];

// Leafy interior trees
const forestTrees = [
  { x: cx - 140, y: cy - 42, r: 24, shade: "#1f5f3a", light: "#358f55" },
  { x: cx - 112, y: cy - 18, r: 20, shade: "#236940", light: "#3c9a5c" },
  { x: cx - 158, y: cy + 4, r: 22, shade: "#1b5534", light: "#2f824d" },
  { x: cx - 64, y: cy - 46, r: 26, shade: "#1e5b37", light: "#369156" },
  { x: cx - 22, y: cy - 58, r: 21, shade: "#267044", light: "#41a263" },
  { x: cx - 96, y: cy + 32, r: 23, shade: "#1d5836", light: "#338b52" },
  { x: cx - 54, y: cy + 54, r: 19, shade: "#236940", light: "#3b985b" },
  { x: cx - 134, y: cy + 52, r: 18, shade: "#1f5f3a", light: "#348d53" },
  { x: cx + 16, y: cy - 68, r: 20, shade: "#246c41", light: "#3d9c5e" },
  { x: cx + 48, y: cy - 44, r: 22, shade: "#1d5836", light: "#358f55" },
  { x: cx + 116, y: cy - 62, r: 19, shade: "#22653d", light: "#3a9659" },
  { x: cx + 148, y: cy - 28, r: 21, shade: "#1f5f3a", light: "#348d53" },
  { x: cx + 10, y: cy + 72, r: 18, shade: "#236940", light: "#3d9c5e" },
];

// Palm trees along the beaches
const palmTrees = [
  { x: cx - 210, y: cy - 52, scale: 1.0, phase: 0.2 },
  { x: cx - 238, y: cy - 12, scale: 0.85, phase: 1.4 },
  { x: cx - 178, y: cy + 102, scale: 0.95, phase: 2.3 },
  { x: cx + 178, y: cy - 92, scale: 1.0, phase: 0.9 },
  { x: cx + 225, y: cy + 42, scale: 1.05, phase: 3.1 },
  { x: cx + 150, y: cy + 112, scale: 0.9, phase: 2.0 },
  { x: cx - 18, y: cy + 132, scale: 0.85, phase: 4.0 },
];

// Interior lagoon / pond
const pond = { x: cx + 76, y: cy + 28, rx: 56, ry: 34 };

function drawOcean() {
  const oceanGrad = ctx.createRadialGradient(cx, cy, 120, cx, cy, 560);
  oceanGrad.addColorStop(0, "#146b8c");
  oceanGrad.addColorStop(0.55, "#0d4a6b");
  oceanGrad.addColorStop(1, "#082940");
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle animated ocean waves
  ctx.strokeStyle = "rgba(170, 232, 248, 0.2)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 12; row++) {
    const baseY = row * 48 + 18;
    const offset = Math.sin(state.elapsedTime * 1.1 + row * 0.9) * 16;
    ctx.beginPath();
    for (let x = -20; x <= CANVAS_WIDTH + 20; x += 40) {
      const y = baseY + Math.sin((x + offset) * 0.025 + row) * 3.5;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawShoreAndBeach() {
  // Shallow turquoise water
  traceSmoothClosedPath(shallowPts);
  ctx.fillStyle = "#29a3b8";
  ctx.fill();

  // Animated foam ring
  const foamPulse = 1 + Math.sin(state.elapsedTime * 1.8) * 0.015;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(foamPulse, foamPulse);
  ctx.translate(-cx, -cy);
  traceSmoothClosedPath(wetSandPts);
  ctx.strokeStyle = "rgba(235, 250, 255, 0.72)";
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.restore();

  // Wet sand edge
  traceSmoothClosedPath(wetSandPts);
  ctx.fillStyle = "#c2a673";
  ctx.fill();

  // Dry sandy beach
  traceSmoothClosedPath(beachPts);
  const sandGrad = ctx.createRadialGradient(cx, cy - 20, 80, cx, cy, 300);
  sandGrad.addColorStop(0, "#ebd6a7");
  sandGrad.addColorStop(1, "#d9be86");
  ctx.fillStyle = sandGrad;
  ctx.fill();

  // Sand speckles
  for (const s of sandSpeckles) {
    ctx.fillStyle = `rgba(148, 118, 68, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrass() {
  // Main grassy terrain
  traceSmoothClosedPath(grassPts);
  const grassGrad = ctx.createRadialGradient(cx - 20, cy - 20, 40, cx, cy, 240);
  grassGrad.addColorStop(0, "#4ca65c");
  grassGrad.addColorStop(1, "#2f7d47");
  ctx.fillStyle = grassGrad;
  ctx.fill();

  // Slightly elevated highland grass
  traceSmoothClosedPath(highlandPts);
  ctx.fillStyle = "#59b566";
  ctx.fill();

  // Small grass tufts
  ctx.strokeStyle = "rgba(26, 86, 42, 0.45)";
  ctx.lineWidth = 1.5;
  for (const t of grassTufts) {
    ctx.beginPath();
    ctx.moveTo(t.x - t.s, t.y);
    ctx.lineTo(t.x - t.s * 0.4, t.y - t.s);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x, t.y - t.s * 1.2);
    ctx.moveTo(t.x + t.s * 0.6, t.y);
    ctx.lineTo(t.x + t.s, t.y - t.s * 0.9);
    ctx.stroke();
  }
}

function drawPondAndStream() {
  // Stream flowing from the pond toward the south-east beach
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#b59d6b";
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(pond.x + 28, pond.y + 18);
  ctx.quadraticCurveTo(pond.x + 92, pond.y + 62, pond.x + 150, pond.y + 110);
  ctx.stroke();

  ctx.strokeStyle = "#2ca4c2";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(pond.x + 28, pond.y + 18);
  ctx.quadraticCurveTo(pond.x + 92, pond.y + 62, pond.x + 150, pond.y + 110);
  ctx.stroke();
  ctx.restore();

  // Pond bank
  ctx.fillStyle = "#c9b382";
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx + 6, pond.ry + 5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Pond water
  const pondGrad = ctx.createRadialGradient(pond.x - 10, pond.y - 8, 6, pond.x, pond.y, pond.rx);
  pondGrad.addColorStop(0, "#46c2db");
  pondGrad.addColorStop(1, "#1e7c9e");
  ctx.fillStyle = pondGrad;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Animated ripple
  const rippleR = 8 + ((state.elapsedTime * 10) % 24);
  const rippleAlpha = Math.max(0, 1 - rippleR / 32) * 0.4;
  ctx.strokeStyle = `rgba(235, 252, 255, ${rippleAlpha})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(pond.x - 6, pond.y - 2, rippleR, rippleR * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Lily pads
  ctx.fillStyle = "#3c994c";
  ctx.beginPath();
  ctx.arc(pond.x + 22, pond.y - 8, 6, 0.3, Math.PI * 2 - 0.3);
  ctx.lineTo(pond.x + 22, pond.y - 8);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(pond.x + 12, pond.y + 14, 5, 0.8, Math.PI * 2 + 0.2);
  ctx.lineTo(pond.x + 12, pond.y + 14);
  ctx.fill();
}

function drawRocks() {
  for (const r of rocks) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);

    // Shadow
    ctx.fillStyle = "rgba(10, 28, 22, 0.28)";
    ctx.beginPath();
    ctx.ellipse(3, 5, r.rx, r.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base rock
    ctx.fillStyle = "#6e7a82";
    ctx.beginPath();
    ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Highlight face
    ctx.fillStyle = "#8e9ba3";
    ctx.beginPath();
    ctx.ellipse(-r.rx * 0.22, -r.ry * 0.22, r.rx * 0.62, r.ry * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Optional moss patch
    if (r.moss) {
      ctx.fillStyle = "#3f8c4d";
      ctx.beginPath();
      ctx.ellipse(-r.rx * 0.15, -r.ry * 0.35, r.rx * 0.38, r.ry * 0.26, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawForestTrees() {
  const sway = Math.sin(state.elapsedTime * 1.4) * 1.5;
  for (const t of forestTrees) {
    // Shadow
    ctx.fillStyle = "rgba(14, 42, 24, 0.32)";
    ctx.beginPath();
    ctx.ellipse(t.x + 7, t.y + 9, t.r * 0.95, t.r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower canopy
    ctx.fillStyle = t.shade;
    ctx.beginPath();
    ctx.arc(t.x + sway * 0.3, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();

    // Mid canopy puffs
    ctx.fillStyle = t.light;
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.28 + sway * 0.5, t.y - t.r * 0.26, t.r * 0.58, 0, Math.PI * 2);
    ctx.arc(t.x + t.r * 0.28 + sway * 0.5, t.y - t.r * 0.1, t.r * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit crown dot
    ctx.fillStyle = "rgba(130, 214, 120, 0.55)";
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.22 + sway * 0.7, t.y - t.r * 0.32, t.r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPalmTrees() {
  for (const p of palmTrees) {
    const sway = Math.sin(state.elapsedTime * 1.6 + p.phase) * 0.06;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);

    // Shadow
    ctx.fillStyle = "rgba(18, 40, 32, 0.24)";
    ctx.beginPath();
    ctx.ellipse(10, 12, 22, 16, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Trunk hint
    ctx.strokeStyle = "#8a623b";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, 0);
    ctx.stroke();

    // Fronds
    ctx.rotate(sway);
    const fronds = 6;
    for (let i = 0; i < fronds; i++) {
      const angle = (i / fronds) * Math.PI * 2;
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = i % 2 === 0 ? "#2e8f48" : "#3fa656";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(14, -7, 26, 0);
      ctx.quadraticCurveTo(14, 7, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    // Coconuts center
    ctx.fillStyle = "#6e4726";
    ctx.beginPath();
    ctx.arc(-2, -1, 3, 0, Math.PI * 2);
    ctx.arc(2, -1, 3, 0, Math.PI * 2);
    ctx.arc(0, 2, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawExplorer() {
  const { x, y, animState, walkCycle, interactTimer, interactDuration, facingX, facingY } = explorer;
  const isWalking = animState === "walk";
  const isInteracting = animState === "interact";

  // Animation offsets
  const idleBob = Math.sin(state.elapsedTime * 3.2) * 1.4;
  const walkBob = Math.abs(Math.sin(walkCycle)) * 2.5;
  const bodyBob = isWalking ? -walkBob : isInteracting ? -1.5 : idleBob;
  const stride = isWalking ? Math.sin(walkCycle) * 5.5 : 0;
  const interactProgress = isInteracting ? 1 - interactTimer / interactDuration : 0;
  const reach = isInteracting ? Math.sin(interactProgress * Math.PI) * 10 : 0;

  // Compute facing angle so arms/hat/backpack orient naturally
  const angle = Math.atan2(facingY, facingX);

  ctx.save();
  ctx.translate(x, y);

  // Expanding golden ring pulse during interaction
  if (isInteracting) {
    const pulseR = 14 + interactProgress * 26;
    const pulseAlpha = (1 - interactProgress) * 0.75;
    ctx.strokeStyle = `rgba(255, 226, 122, ${pulseAlpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(facingX * 10, facingY * 10, pulseR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground shadow
  ctx.fillStyle = "rgba(10, 28, 22, 0.34)";
  ctx.beginPath();
  ctx.ellipse(0, 8, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Feet (animate during walk)
  ctx.fillStyle = "#5c3b21";
  ctx.beginPath();
  ctx.ellipse(-4.5, 5 + stride * 0.7, 3.8, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(4.5, 5 - stride * 0.7, 3.8, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body group (affected by bob & slight lean when interacting)
  ctx.save();
  ctx.translate(facingX * (reach * 0.25), bodyBob + facingY * (reach * 0.25));

  // Backpack oriented behind facing direction
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = "#8a5a32";
  ctx.strokeStyle = "#4d2f18";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-13, -7, 8, 14, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso (explorer tunic)
  ctx.fillStyle = "#3c8d7a";
  ctx.strokeStyle = "#1f4d43";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arms (swing when walking, reach out when interacting)
  ctx.save();
  ctx.rotate(angle);
  const leftArmX = isInteracting ? 9 + reach * 0.6 : -stride * 0.65;
  const rightArmX = isInteracting ? 9 + reach * 0.35 : stride * 0.65;
  ctx.fillStyle = "#e8be96";
  ctx.beginPath();
  ctx.arc(leftArmX, -9, 3.2, 0, Math.PI * 2);
  ctx.arc(rightArmX, 9, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head
  ctx.fillStyle = "#f0c8a0";
  ctx.strokeStyle = "#8a6242";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, -6, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Simple eyes facing direction
  const eyeOffsetX = facingX * 2.4;
  const eyeOffsetY = facingY * 1.6;
  ctx.fillStyle = "#222";
  ctx.beginPath();
  ctx.arc(-2.4 + eyeOffsetX, -5.5 + eyeOffsetY, 1.1, 0, Math.PI * 2);
  ctx.arc(2.4 + eyeOffsetX, -5.5 + eyeOffsetY, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Explorer hat
  ctx.fillStyle = "#d9b36c";
  ctx.strokeStyle = "#7a5b2b";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, -9.5, 11, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#c99f54";
  ctx.beginPath();
  ctx.ellipse(0, -11.5, 6.8, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hat band
  ctx.strokeStyle = "#8c3b2f";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -10.5, 6.2, 0.25, Math.PI - 0.25);
  ctx.stroke();

  ctx.restore(); // end body group

  // Short interaction label above head
  if (explorer.messageTimer > 0 && explorer.message) {
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(10, 22, 34, 0.72)";
    ctx.beginPath();
    ctx.roundRect(-36, -42, 72, 18, 5);
    ctx.fill();
    ctx.fillStyle = "#ffe27a";
    ctx.fillText(explorer.message, 0, -29);
  }

  ctx.restore();
}

function drawClues() {
  const nearby = findNearbyClue();

  for (const clue of clues) {
    if (clue.collected) continue;

    const bob = Math.sin(state.elapsedTime * 3 + clue.x * 0.05) * 2.5;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsedTime * 4 + clue.y * 0.05);

    ctx.save();
    ctx.translate(clue.x, clue.y);

    // Glowing discovery halo on the ground
    const haloR = 14 + pulse * 5;
    ctx.fillStyle = `rgba(255, 226, 122, ${0.18 + pulse * 0.18})`;
    ctx.beginPath();
    ctx.arc(0, 2, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    if (clue.type === "note") {
      // Mysterious parchment note with wax seal
      ctx.fillStyle = "#f2e2b6";
      ctx.strokeStyle = "#8a6d3b";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-8, -9, 16, 18, 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#a1824a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(4, -4);
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.stroke();

      ctx.fillStyle = "#b83232";
      ctx.beginPath();
      ctx.arc(3, 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (clue.type === "symbol") {
      // Ancient glowing stone rune
      ctx.fillStyle = "#6c7a82";
      ctx.strokeStyle = "#3a454a";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#4ecdc4";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5, 4);
      ctx.lineTo(-5, 4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 1, 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (clue.type === "map") {
      // Rolled old treasure map
      ctx.rotate(-0.35);
      ctx.fillStyle = "#e5cfa0";
      ctx.strokeStyle = "#7a5b2b";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-10, -5, 20, 10, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#b83232";
      ctx.fillRect(-1.5, -5.5, 3, 11);

      ctx.strokeStyle = "#7a5b2b";
      ctx.beginPath();
      ctx.arc(-10, 0, 2.2, 0, Math.PI * 2);
      ctx.arc(10, 0, 2.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (clue.type === "compass") {
      // Golden compass hidden object
      ctx.fillStyle = "#e0b341";
      ctx.strokeStyle = "#7a5b14";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f7f3e3";
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#c93b3b";
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#2b4d66";
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();
    } else if (clue.type === "key") {
      // Brass key hidden object
      ctx.rotate(-0.4);
      ctx.strokeStyle = "#e0b341";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-6, 0, 4.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-1.5, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(6, 0);
      ctx.lineTo(6, 4);
      ctx.moveTo(9, 0);
      ctx.lineTo(9, 4.5);
      ctx.stroke();
    }

    ctx.restore();

    // Floating [E] prompt when explorer is close enough
    if (nearby === clue) {
      ctx.save();
      ctx.translate(clue.x, clue.y - 24);
      ctx.fillStyle = "rgba(8, 22, 34, 0.82)";
      ctx.strokeStyle = "#ffe27a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-24, -10, 48, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffe27a";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("[E] Take", 0, -0.5);
      ctx.restore();
    }
  }
}

function drawLockedLocations() {
  const nearbyLoc = findNearbyLockedLocation();

  for (const loc of lockedLocations) {
    ctx.save();
    ctx.translate(loc.x, loc.y);

    if (loc.unlocked) {
      // Open archway / floor ring once unlocked
      ctx.strokeStyle = loc.color;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, loc.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      ctx.fillStyle = "rgba(78, 205, 196, 0.16)";
      ctx.beginPath();
      ctx.arc(0, 0, loc.radius - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (nearbyLoc === loc) {
        const label = `[E] Enter ${loc.name}`;
        ctx.save();
        ctx.font = "bold 10px system-ui, sans-serif";
        const bw = Math.max(92, ctx.measureText(label).width + 16);
        ctx.translate(loc.x, loc.y - 34);
        ctx.fillStyle = "rgba(8, 22, 34, 0.88)";
        ctx.strokeStyle = loc.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -10, bw, 19, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = loc.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, 0, -0.5);
        ctx.restore();
      }
      continue;
    }

    const pulse = 0.5 + 0.5 * Math.sin(state.elapsedTime * 3.5);
    const canUnlock = hasRequiredClues(loc);

    // Outer barrier glow
    ctx.fillStyle = canUnlock
      ? `rgba(255, 226, 122, ${0.18 + pulse * 0.2})`
      : `rgba(255, 107, 107, ${0.14 + pulse * 0.12})`;
    ctx.beginPath();
    ctx.arc(0, 0, loc.radius + 5, 0, Math.PI * 2);
    ctx.fill();

    // Stone gate / vault base
    ctx.fillStyle = "#48545c";
    ctx.strokeStyle = canUnlock ? "#ffe27a" : "#222b30";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, loc.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner door symbol
    ctx.fillStyle = "#263138";
    ctx.beginPath();
    ctx.arc(0, 0, loc.radius - 6, 0, Math.PI * 2);
    ctx.fill();

    // Lock icon
    ctx.fillStyle = canUnlock ? "#ffe27a" : "#d96b6b";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(canUnlock ? "🔓" : "🔒", 0, 1);

    ctx.restore();

    // Floating status prompt when explorer approaches
    if (nearbyLoc === loc) {
      const label = canUnlock
        ? `[E] Unlock ${loc.name}`
        : `Locked: ${getMissingClueNames(loc).join(" & ")}`;
      ctx.save();
      ctx.font = "bold 10px system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      const bw = Math.max(88, tw + 16);
      ctx.translate(loc.x, loc.y - 34);
      ctx.fillStyle = "rgba(8, 22, 34, 0.88)";
      ctx.strokeStyle = canUnlock ? "#ffe27a" : "#ff6b6b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -10, bw, 19, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = canUnlock ? "#ffe27a" : "#ff9e9e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, -0.5);
      ctx.restore();
    }
  }
}

function drawLocationInterior(loc) {
  const t = state.elapsedTime;
  const w = CANVAS_WIDTH;
  const h = CANVAS_HEIGHT;

  if (loc.id === "rune-gate") {
    const bg = ctx.createRadialGradient(w / 2, h / 2 - 20, 40, w / 2, h / 2, 520);
    bg.addColorStop(0, "#173c46");
    bg.addColorStop(1, "#09181f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Stone pillars with glowing teal runes
    for (const px of [180, 320, 640, 780]) {
      ctx.fillStyle = "#2b3d44";
      ctx.fillRect(px - 22, 95, 44, 290);
      ctx.fillStyle = `rgba(78, 205, 196, ${0.45 + 0.35 * Math.sin(t * 2.5 + px)})`;
      ctx.fillRect(px - 3, 140, 6, 170);
    }

    // Central altar
    ctx.fillStyle = "#394d54";
    ctx.beginPath();
    ctx.roundRect(w / 2 - 90, 260, 180, 66, 10);
    ctx.fill();
    ctx.strokeStyle = "#4ecdc4";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(w / 2, 210 + Math.sin(t * 2) * 6, 36, 0, Math.PI * 2);
    ctx.stroke();
  } else if (loc.id === "smugglers-cove") {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#1b2630");
    bg.addColorStop(0.55, "#2b2a26");
    bg.addColorStop(1, "#0f3f52");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Sandy ledge
    ctx.fillStyle = "#b59660";
    ctx.beginPath();
    ctx.ellipse(w / 2, 330, 380, 105, 0, 0, Math.PI * 2);
    ctx.fill();

    // Treasure chest
    ctx.fillStyle = "#7a4e26";
    ctx.strokeStyle = "#e0b341";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 58, 235, 116, 72, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e0b341";
    ctx.fillRect(w / 2 - 10, 265, 20, 18);

    // Warm lantern glow
    const glow = ctx.createRadialGradient(w / 2, 250, 10, w / 2, 250, 220);
    glow.addColorStop(0, "rgba(255, 215, 120, 0.28)");
    glow.addColorStop(1, "rgba(255, 215, 120, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  } else if (loc.id === "lighthouse-vault") {
    const bg = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, 500);
    bg.addColorStop(0, "#2f2c2a");
    bg.addColorStop(1, "#0d161d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Sweeping golden lighthouse beam
    ctx.save();
    ctx.translate(w / 2, 220);
    ctx.rotate(t * 0.6);
    const beam = ctx.createLinearGradient(0, 0, 420, 0);
    beam.addColorStop(0, "rgba(255, 226, 122, 0.35)");
    beam.addColorStop(1, "rgba(255, 226, 122, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(440, -70);
    ctx.lineTo(440, 70);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Central relic pedestal
    ctx.fillStyle = "#48545c";
    ctx.strokeStyle = "#ff9f43";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, 220, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffe27a";
    ctx.beginPath();
    ctx.arc(w / 2, 220, 22 + Math.sin(t * 3) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Render the current frame
function render() {
  const activeLoc = getActiveLocation();
  if (activeLoc) {
    drawLocationInterior(activeLoc);
  } else {
    // Apply camera transform for world space
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    drawOcean();
    drawShoreAndBeach();
    drawGrass();
    drawPondAndStream();
    drawRocks();
    drawLevel2Elements();
    drawHazards();
    drawLockedLocations();
    drawClues();
    drawForestTrees();
    drawExplorer();
    drawParticles();
    drawPalmTrees();

    ctx.restore();
  }

  // Pause overlay in screen space
  if (!state.running) {
    ctx.fillStyle = "rgba(8, 18, 27, 0.55)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = "#e6f0f7";
    ctx.font = "bold 36px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PAUSED", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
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
updateHUD();
renderInventory();
requestAnimationFrame(gameLoop);
