const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

let lastTime = 0;
let elapsedTime = 0;

// Game state management
const GAME_STATUS = {
  PLAYING: "playing",
  PAUSED: "paused",
  WON: "won",
  LOST: "lost",
};

const gameState = {
  currentLevel: 1,
  playerPosition: { x: GAME_WIDTH / 2, y: 495 },
  gameStatus: GAME_STATUS.PLAYING,
  beamAlignment: {
    angle: -Math.PI / 2,
    isAligned: false,
    targetIndex: -1,
  },
  score: 0,
  collisionStatus: {
    isColliding: false,
    hitTargetIndex: -1,
    lastHitTime: 0,
  },
  winCondition: {
    targetScore: 500,
    requiredTargets: 1,
    alignedTargets: 0,
  },
  loseCondition: {
    maxMisses: 3,
    misses: 0,
    timeLimit: 60,
    timeRemaining: 60,
  },
  feedback: {
    message: "",
    color: "#00f5d4",
    timer: 0,
  },
};

function showFeedback(message, color = "#00f5d4", duration = 1.6) {
  gameState.feedback.message = message;
  gameState.feedback.color = color;
  gameState.feedback.timer = duration;
}

function resetGameState(level = 1) {
  gameState.currentLevel = level;
  gameState.playerPosition = { x: GAME_WIDTH / 2, y: 495 };
  gameState.gameStatus = GAME_STATUS.PLAYING;
  gameState.beamAlignment = {
    angle: -Math.PI / 2,
    isAligned: false,
    targetIndex: -1,
  };
  gameState.score = 0;
  gameState.collisionStatus = {
    isColliding: false,
    hitTargetIndex: -1,
    lastHitTime: 0,
  };
  gameState.winCondition.alignedTargets = 0;
  gameState.loseCondition.misses = 0;
  gameState.loseCondition.timeRemaining = gameState.loseCondition.timeLimit;
  gameState.feedback.message = "";
  gameState.feedback.timer = 0;

  if (typeof inputState !== "undefined") {
    inputState.selectedNodeId = 0;
    inputState.isDraggingNode = false;
    inputState.isRepositioningNode = false;
  }

  ACOUSTIC_DAMPENERS.length = 0;
  COLLIMATOR_NODES.length = 0;
  PARTICLE_BEAMS.length = 0;
  EMITTERS.length = 0;
  TARGET_AREAS.length = 0;
  SENTRIES.length = 0;

  if (level >= 2) {
    gameState.winCondition.requiredTargets = 2;
    EMITTERS.push(
      { x: 115, y: 290, angle: 0, color: "#00f5d4", label: "Upper Emitter" },
      { x: 115, y: 400, angle: 0, color: "#ffbe0b", label: "Lower Emitter" }
    );
    PARTICLE_BEAMS.push(
      { y: 290, direction: 1, speed: 250, color: "#00f5d4", offset: 0 },
      { y: 400, direction: 1, speed: 270, color: "#ffbe0b", offset: 140 }
    );
    TARGET_AREAS.push(
      { x: 845, y: 290, radius: 30, color: "#00f5d4", ringColor: "#ffffff", note: "C4", isHit: false },
      { x: 845, y: 400, radius: 30, color: "#ffbe0b", ringColor: "#ffffff", note: "G4", isHit: false }
    );
    COLLIMATOR_NODES.push(
      { id: 0, x: 270, y: 290, angle: -0.45, targetAngle: 0, radius: 18, color: "#4cc9f0" },
      { id: 1, x: 640, y: 315, angle: 0.4, targetAngle: 0, radius: 18, color: "#00f5d4" },
      { id: 2, x: 310, y: 425, angle: -0.4, targetAngle: 0, radius: 18, color: "#ff006e" },
      { id: 3, x: 680, y: 400, angle: 0.45, targetAngle: 0, radius: 18, color: "#ffbe0b" }
    );
    ACOUSTIC_DAMPENERS.push(
      { x: 480, y: 290, width: 26, height: 70, period: 2.6, activeDuration: 1.1, phaseOffset: 0.3, isActive: false },
      { x: 520, y: 400, width: 26, height: 70, period: 3.4, activeDuration: 1.5, phaseOffset: 1.7, isActive: false }
    );
    SENTRIES.push(
      { x: GAME_WIDTH / 2 - 28, y: 270, minY: 245, maxY: 365, speed: 75, direction: 1, detectionRadius: 68, isAlerted: false },
      { x: GAME_WIDTH / 2 + 28, y: 455, minY: 375, maxY: 485, speed: 80, direction: -1, detectionRadius: 68, isAlerted: false }
    );
  } else {
    gameState.winCondition.requiredTargets = 1;
    EMITTERS.push(
      { x: 115, y: 345, angle: 0, color: "#00f5d4", label: "Level 1 Emitter" }
    );
    PARTICLE_BEAMS.push(
      { y: 345, direction: 1, speed: 240, color: "#00f5d4", offset: 0 }
    );
    TARGET_AREAS.push(
      { x: 845, y: 345, radius: 32, color: "#00f5d4", ringColor: "#ffffff", note: "C4", isHit: false }
    );
    COLLIMATOR_NODES.push(
      { id: 0, x: 310, y: 345, angle: -0.35, targetAngle: 0, radius: 18, color: "#4cc9f0" },
      { id: 1, x: 650, y: 345, angle: 0.35, targetAngle: 0, radius: 18, color: "#ffbe0b" }
    );
    SENTRIES.push(
      { x: GAME_WIDTH / 2, y: 280, minY: 250, maxY: 470, speed: 65, direction: 1, detectionRadius: 68, isAlerted: false }
    );
  }
}

function checkWinLoseConditions() {
  if (gameState.gameStatus !== GAME_STATUS.PLAYING) return;

  const { score, winCondition, loseCondition } = gameState;
  if (
    score >= winCondition.targetScore ||
    winCondition.alignedTargets >= winCondition.requiredTargets
  ) {
    gameState.gameStatus = GAME_STATUS.WON;
  } else if (
    loseCondition.misses >= loseCondition.maxMisses ||
    loseCondition.timeRemaining <= 0
  ) {
    gameState.gameStatus = GAME_STATUS.LOST;
  }
}

// Amphitheater layout constants
const WALKWAY = {
  topWidth: 160,
  bottomWidth: 260,
  topY: 220,
  bottomY: GAME_HEIGHT,
};

const PLATFORMS = [
  { x: 40, y: 270, width: 250, height: 42, color: "#2ec4b6", trim: "#cbf3f0", label: "Bass Terrace" },
  { x: 670, y: 270, width: 250, height: 42, color: "#ff9f1c", trim: "#ffecd1", label: "Treble Terrace" },
  { x: 70, y: 395, width: 220, height: 44, color: "#e71d36", trim: "#ffd6dc", label: "Snare Deck" },
  { x: 670, y: 395, width: 220, height: 44, color: "#8338ec", trim: "#e9d8fd", label: "Chime Deck" },
];

const TARGET_AREAS = [
  { x: 845, y: 345, radius: 32, color: "#00f5d4", ringColor: "#ffffff", note: "C4", isHit: false },
];

const BANNERS = [
  { x: 120, y: 42, w: 36, h: 78, color: "#ff006e" },
  { x: 210, y: 32, w: 34, h: 70, color: "#ffbe0b" },
  { x: 750, y: 32, w: 34, h: 70, color: "#00bbf9" },
  { x: 840, y: 42, w: 36, h: 78, color: "#00f5d4" },
];

const COLLIMATOR_NODES = [
  { id: 0, x: 310, y: 345, angle: -0.35, targetAngle: 0, radius: 18, color: "#4cc9f0" },
  { id: 1, x: 650, y: 345, angle: 0.35, targetAngle: 0, radius: 18, color: "#ffbe0b" },
];

const EMITTERS = [
  { x: 115, y: 345, angle: 0, color: "#00f5d4", label: "Level 1 Emitter" },
];

const ENVIRONMENTAL_OBJECTS = [
  { type: "timpani", x: 62, y: 246, color: "#f4a261" },
  { type: "timpani", x: 898, y: 246, color: "#e76f51" },
  { type: "chimePillar", x: 315, y: 235, color: "#9b5de5" },
  { type: "chimePillar", x: 645, y: 235, color: "#00bbf9" },
  { type: "marimbaStand", x: 115, y: 485, color: "#ff006e" },
  { type: "marimbaStand", x: 845, y: 485, color: "#ffbe0b" },
];

const PARTICLE_BEAMS = [
  { y: 345, direction: 1, speed: 240, color: "#00f5d4", offset: 0 },
];

const ACOUSTIC_DAMPENERS = []; // Populated on Level 2+

const SENTRIES = [
  {
    x: GAME_WIDTH / 2,
    y: 280,
    minY: 250,
    maxY: 470,
    speed: 65,
    direction: 1,
    detectionRadius: 68,
    isAlerted: false,
  },
];

let audioCtx = null;

function playDampenerCue(isActive) {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = isActive ? "triangle" : "sine";
    osc.frequency.setValueAtTime(isActive ? 220 : 440, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

const MAX_LEVEL = 2;

const RESTART_BUTTON = {
  x: GAME_WIDTH / 2 - 42,
  y: 42,
  width: 84,
  height: 22,
};

const CONTINUE_BUTTON = {
  x: GAME_WIDTH / 2 - 90,
  y: 310,
  width: 180,
  height: 44,
};

const RETRY_BUTTON = {
  x: GAME_WIDTH / 2 - 90,
  y: 310,
  width: 180,
  height: 44,
};

const inputState = {
  keys: new Set(),
  mouse: { x: 0, y: 0, isDown: false, hoveredNodeId: -1 },
  selectedNodeId: 0,
  isDraggingNode: false,
  isRepositioningNode: false,
};

function getCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * GAME_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * GAME_HEIGHT,
  };
}

function findNodeAt(x, y) {
  for (let i = COLLIMATOR_NODES.length - 1; i >= 0; i--) {
    const node = COLLIMATOR_NODES[i];
    const dx = x - node.x;
    const dy = y - node.y;
    if (Math.hypot(dx, dy) <= node.radius + 8) {
      return node.id;
    }
  }
  return -1;
}

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  inputState.keys.add(key);

  if (key === "tab") {
    e.preventDefault();
    inputState.selectedNodeId =
      (inputState.selectedNodeId + 1) % COLLIMATOR_NODES.length;
  } else if (key >= "1" && key <= "4") {
    const idx = Number(key) - 1;
    if (idx < COLLIMATOR_NODES.length) {
      inputState.selectedNodeId = idx;
    }
  } else if (key === "r") {
    resetGameState(gameState.currentLevel);
  } else if (
    (key === "enter" || key === " ") &&
    gameState.gameStatus === GAME_STATUS.WON
  ) {
    const nextLevel =
      gameState.currentLevel >= MAX_LEVEL ? 1 : gameState.currentLevel + 1;
    resetGameState(nextLevel);
  } else if (
    (key === "enter" || key === " ") &&
    gameState.gameStatus === GAME_STATUS.LOST
  ) {
    resetGameState(gameState.currentLevel);
  }
});

window.addEventListener("keyup", (e) => {
  inputState.keys.delete(e.key.toLowerCase());
});

canvas.addEventListener("mousemove", (e) => {
  const pos = getCanvasCoords(e);
  inputState.mouse.x = pos.x;
  inputState.mouse.y = pos.y;
  inputState.mouse.hoveredNodeId = findNodeAt(pos.x, pos.y);

  if (inputState.isDraggingNode && inputState.selectedNodeId !== -1) {
    const node = COLLIMATOR_NODES[inputState.selectedNodeId];
    if (inputState.isRepositioningNode) {
      node.x = Math.max(40, Math.min(GAME_WIDTH - 40, pos.x));
      node.y = Math.max(240, Math.min(GAME_HEIGHT - 40, pos.y));
    } else {
      node.angle = Math.atan2(pos.y - node.y, pos.x - node.x);
      gameState.beamAlignment.angle = node.angle;
    }
  }
});

canvas.addEventListener("mousedown", (e) => {
  const pos = getCanvasCoords(e);
  inputState.mouse.isDown = true;

  if (gameState.gameStatus === GAME_STATUS.WON) {
    const { x, y, width, height } = CONTINUE_BUTTON;
    if (pos.x >= x && pos.x <= x + width && pos.y >= y && pos.y <= y + height) {
      const nextLevel =
        gameState.currentLevel >= MAX_LEVEL ? 1 : gameState.currentLevel + 1;
      resetGameState(nextLevel);
      return;
    }
  }

  // Instant restart button in HUD
  {
    const { x, y, width, height } = RESTART_BUTTON;
    if (pos.x >= x && pos.x <= x + width && pos.y >= y && pos.y <= y + height) {
      resetGameState(gameState.currentLevel);
      return;
    }
  }

  if (gameState.gameStatus === GAME_STATUS.LOST) {
    const { x, y, width, height } = RETRY_BUTTON;
    if (pos.x >= x && pos.x <= x + width && pos.y >= y && pos.y <= y + height) {
      resetGameState(gameState.currentLevel);
      return;
    }
  }

  const hitId = findNodeAt(pos.x, pos.y);
  if (hitId !== -1) {
    inputState.selectedNodeId = hitId;
    inputState.isDraggingNode = true;
    inputState.isRepositioningNode = e.shiftKey || e.button === 2;
  }
});

window.addEventListener("mouseup", () => {
  inputState.mouse.isDown = false;
  inputState.isDraggingNode = false;
  inputState.isRepositioningNode = false;
});

canvas.addEventListener(
  "wheel",
  (e) => {
    if (inputState.selectedNodeId === -1) return;
    e.preventDefault();
    const node = COLLIMATOR_NODES[inputState.selectedNodeId];
    node.angle += Math.sign(e.deltaY) * 0.08;
    gameState.beamAlignment.angle = node.angle;
  },
  { passive: false }
);

function update(dt) {
  elapsedTime += dt;

  if (gameState.gameStatus !== GAME_STATUS.PLAYING) return;

  // Smooth player movement (WASD / Arrow keys)
  const moveSpeed = 240;
  let dx = 0;
  let dy = 0;
  if (inputState.keys.has("w") || inputState.keys.has("arrowup")) dy -= 1;
  if (inputState.keys.has("s") || inputState.keys.has("arrowdown")) dy += 1;
  if (inputState.keys.has("a") || inputState.keys.has("arrowleft")) dx -= 1;
  if (inputState.keys.has("d") || inputState.keys.has("arrowright")) dx += 1;

  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    gameState.playerPosition.x = Math.max(
      24,
      Math.min(GAME_WIDTH - 24, gameState.playerPosition.x + (dx / len) * moveSpeed * dt)
    );
    gameState.playerPosition.y = Math.max(
      235,
      Math.min(GAME_HEIGHT - 24, gameState.playerPosition.y + (dy / len) * moveSpeed * dt)
    );
  }

  // Smooth keyboard rotation (Q / E) and repositioning (I / J / K / L) for selected node
  if (inputState.selectedNodeId !== -1 && COLLIMATOR_NODES[inputState.selectedNodeId]) {
    const node = COLLIMATOR_NODES[inputState.selectedNodeId];
    const rotateSpeed = 2.2;
    const nodeMoveSpeed = 160;
    if (inputState.keys.has("q")) node.angle -= rotateSpeed * dt;
    if (inputState.keys.has("e")) node.angle += rotateSpeed * dt;
    if (inputState.keys.has("i")) node.y = Math.max(240, node.y - nodeMoveSpeed * dt);
    if (inputState.keys.has("k")) node.y = Math.min(GAME_HEIGHT - 40, node.y + nodeMoveSpeed * dt);
    if (inputState.keys.has("j")) node.x = Math.max(40, node.x - nodeMoveSpeed * dt);
    if (inputState.keys.has("l")) node.x = Math.min(GAME_WIDTH - 40, node.x + nodeMoveSpeed * dt);
    gameState.beamAlignment.angle = node.angle;
  }

  gameState.loseCondition.timeRemaining = Math.max(
    0,
    gameState.loseCondition.timeRemaining - dt
  );

  // Advance parallel particle beams horizontally
  PARTICLE_BEAMS.forEach((beam) => {
    beam.offset = (beam.offset + beam.direction * beam.speed * dt + GAME_WIDTH) % GAME_WIDTH;
  });

  // Multi-node mallet-pitch collimator alignment calculation
  let totalError = 0;
  COLLIMATOR_NODES.forEach((node) => {
    const angleErr = Math.abs(Math.sin(node.angle - node.targetAngle));
    const yErr = Math.min(1, Math.abs(node.y - 345) / 60);
    totalError += angleErr + yErr * 0.5;
  });
  const avgError = COLLIMATOR_NODES.length > 0 ? totalError / COLLIMATOR_NODES.length : 0;
  const alignmentQuality = Math.max(0, 1 - avgError * 1.4);
  gameState.beamAlignment.collimation = alignmentQuality;
  gameState.beamAlignment.isAligned = alignmentQuality >= 0.92;

  if (gameState.beamAlignment.isAligned) {
    gameState.score += Math.round(50 * dt);
  }

  // Update off-beat acoustic dampeners
  ACOUSTIC_DAMPENERS.forEach((d) => {
    const cycleTime = (elapsedTime + d.phaseOffset) % d.period;
    const nextActive = cycleTime < d.activeDuration;
    if (nextActive !== d.isActive) {
      d.isActive = nextActive;
      playDampenerCue(d.isActive);
    }
  });

  // Update sound-sensitive sentries patrolling the central walkway
  SENTRIES.forEach((sentry) => {
    sentry.y += sentry.direction * sentry.speed * dt;
    if (sentry.y >= sentry.maxY) {
      sentry.y = sentry.maxY;
      sentry.direction = -1;
    } else if (sentry.y <= sentry.minY) {
      sentry.y = sentry.minY;
      sentry.direction = 1;
    }

    const distToPlayer = Math.hypot(
      gameState.playerPosition.x - sentry.x,
      gameState.playerPosition.y - sentry.y
    );
    const wasAlerted = sentry.isAlerted;
    sentry.isAlerted = distToPlayer <= sentry.detectionRadius;

    if (sentry.isAlerted && !wasAlerted) {
      gameState.loseCondition.misses += 1;
      showFeedback("Sentry Alert! Stay clear of patrol radius", "#ff006e", 1.8);
    }
  });

  if (gameState.feedback.timer > 0) {
    gameState.feedback.timer = Math.max(0, gameState.feedback.timer - dt);
  }

  checkBeamCollisions();
  checkWinLoseConditions();
}

function checkBeamCollisions() {
  let anyTargetHit = false;
  let lastHitIdx = -1;
  let alignedCount = 0;

  // Check beam <-> collimator node intersections
  PARTICLE_BEAMS.forEach((beam) => {
    COLLIMATOR_NODES.forEach((node) => {
      node.isHitByBeam = Math.abs(beam.y - node.y) <= node.radius;
    });
  });

  // Check beam <-> dampener blocking
  PARTICLE_BEAMS.forEach((beam) => {
    const blockingDampener = ACOUSTIC_DAMPENERS.find(
      (d) => d.isActive && Math.abs(beam.y - d.y) <= d.height / 2
    );
    beam.isBlocked = Boolean(blockingDampener);
    beam.blockedX = blockingDampener ? blockingDampener.x : GAME_WIDTH;
  });

  // Check beam <-> target aperture intersections
  TARGET_AREAS.forEach((target, idx) => {
    const beamHitsTarget = PARTICLE_BEAMS.some(
      (beam) => !beam.isBlocked && Math.abs(beam.y - target.y) <= target.radius * 0.55
    );
    target.isHit = beamHitsTarget && gameState.beamAlignment.isAligned;

    if (target.isHit) {
      anyTargetHit = true;
      lastHitIdx = idx;
      alignedCount += 1;
    }
  });

  gameState.collisionStatus.isColliding = anyTargetHit;
  gameState.collisionStatus.hitTargetIndex = lastHitIdx;
  if (anyTargetHit) {
    gameState.collisionStatus.lastHitTime = elapsedTime;
  }
  gameState.winCondition.alignedTargets = alignedCount;
}

function drawBackground(ctx) {
  // Twilight amphitheater sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  skyGrad.addColorStop(0, "#1a1033");
  skyGrad.addColorStop(0.55, "#2d1e4f");
  skyGrad.addColorStop(1, "#18142c");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Soft stage spotlights
  const leftSpot = ctx.createRadialGradient(240, 80, 10, 240, 240, 260);
  leftSpot.addColorStop(0, "rgba(0, 245, 212, 0.16)");
  leftSpot.addColorStop(1, "rgba(0, 245, 212, 0)");
  ctx.fillStyle = leftSpot;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  const rightSpot = ctx.createRadialGradient(720, 80, 10, 720, 240, 260);
  rightSpot.addColorStop(0, "rgba(255, 190, 11, 0.16)");
  rightSpot.addColorStop(1, "rgba(255, 190, 11, 0)");
  ctx.fillStyle = rightSpot;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Tiered amphitheater seating arcs
  const tiers = [
    { ry: 170, color: "#261c42" },
    { ry: 140, color: "#322554" },
    { ry: 110, color: "#3d2d66" },
  ];
  tiers.forEach((tier) => {
    ctx.beginPath();
    ctx.ellipse(GAME_WIDTH / 2, 230, 440, tier.ry, 0, Math.PI, 0);
    ctx.fillStyle = tier.color;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Decorative acoustic resonator pipes behind center stage
  const pipeCount = 9;
  const pipeSpacing = 22;
  const startX = GAME_WIDTH / 2 - ((pipeCount - 1) * pipeSpacing) / 2;
  for (let i = 0; i < pipeCount; i++) {
    const distFromCenter = Math.abs(i - (pipeCount - 1) / 2);
    const pipeHeight = 95 - distFromCenter * 12;
    const px = startX + i * pipeSpacing;
    const py = 220 - pipeHeight;

    ctx.fillStyle = i % 2 === 0 ? "#f4a261" : "#e9c46a";
    ctx.beginPath();
    ctx.roundRect(px - 6, py, 12, pipeHeight, 6);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(px - 3, py + 6, 3, pipeHeight - 14);
  }

  // Hanging colorful acoustic banners
  BANNERS.forEach((b) => {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + b.w, b.y);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.lineTo(b.x + b.w / 2, b.y + b.h - 14);
    ctx.lineTo(b.x, b.y + b.h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Main amphitheater stage floor
  ctx.fillStyle = "#221a38";
  ctx.fillRect(0, 220, GAME_WIDTH, GAME_HEIGHT - 220);

  // Stage horizon trim
  ctx.fillStyle = "#f72585";
  ctx.fillRect(0, 218, GAME_WIDTH, 4);
}

function drawWalkway(ctx) {
  const cx = GAME_WIDTH / 2;
  const topLeft = cx - WALKWAY.topWidth / 2;
  const topRight = cx + WALKWAY.topWidth / 2;
  const botLeft = cx - WALKWAY.bottomWidth / 2;
  const botRight = cx + WALKWAY.bottomWidth / 2;

  // Walkway base
  const walkGrad = ctx.createLinearGradient(0, WALKWAY.topY, 0, WALKWAY.bottomY);
  walkGrad.addColorStop(0, "#4a306d");
  walkGrad.addColorStop(1, "#6b3fa0");

  ctx.beginPath();
  ctx.moveTo(topLeft, WALKWAY.topY);
  ctx.lineTo(topRight, WALKWAY.topY);
  ctx.lineTo(botRight, WALKWAY.bottomY);
  ctx.lineTo(botLeft, WALKWAY.bottomY);
  ctx.closePath();
  ctx.fillStyle = walkGrad;
  ctx.fill();

  // Glowing walkway side borders
  ctx.strokeStyle = "#4cc9f0";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Marimba-style horizontal plank inlays along the walkway
  const steps = 8;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const y = WALKWAY.topY + t * (WALKWAY.bottomY - WALKWAY.topY);
    const halfW = (WALKWAY.topWidth + t * (WALKWAY.bottomWidth - WALKWAY.topWidth)) / 2;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - halfW + 8, y);
    ctx.lineTo(cx + halfW - 8, y);
    ctx.stroke();
  }
}

function drawPlatforms(ctx) {
  PLATFORMS.forEach((p) => {
    // Drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.roundRect(p.x + 4, p.y + 8, p.width, p.height, 10);
    ctx.fill();

    // Platform body
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.width, p.height, 10);
    ctx.fill();

    // Top highlight trim
    ctx.fillStyle = p.trim;
    ctx.beginPath();
    ctx.roundRect(p.x + 4, p.y + 3, p.width - 8, 8, 4);
    ctx.fill();

    // Platform border
    ctx.strokeStyle = "#18142c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.width, p.height, 10);
    ctx.stroke();
  });
}

function drawTargetAreas(ctx) {
  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 3.5);

  TARGET_AREAS.forEach((t) => {
    // Outer pulsing glow ring (brightens when hit by collimated beam)
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius + 6 + pulse * 4, (t.radius + 6 + pulse * 4) * 0.52, 0, 0, Math.PI * 2);
    ctx.strokeStyle = t.isHit ? "#ffffff" : t.color;
    ctx.globalAlpha = t.isHit ? 0.95 : 0.45 + pulse * 0.35;
    ctx.lineWidth = t.isHit ? 4 : 3;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Target aperture housing (perspective ellipse)
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius, t.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#18142c";
    ctx.fill();
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Aperture iris blades
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius * 0.68, t.radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = t.color;
    ctx.fill();
    ctx.strokeStyle = t.ringColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing aperture core
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius * 0.32, t.radius * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.75 + pulse * 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Note badge
    ctx.fillStyle = "#18142c";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t.note, t.x, t.y + 1);
  });
}

function drawHeader(ctx) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("MARIMBA COLLIMATOR", GAME_WIDTH / 2, 16);

  // Compact HUD for game state
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#cbf3f0";
  ctx.fillText(
    `Level: ${gameState.currentLevel}  |  Score: ${gameState.score}`,
    20,
    18
  );

  // Dampener & Sentry status row
  const activeDampeners = ACOUSTIC_DAMPENERS.filter((d) => d.isActive).length;
  const dampenerText =
    ACOUSTIC_DAMPENERS.length > 0
      ? `Dampeners: ${activeDampeners}/${ACOUSTIC_DAMPENERS.length} ACTIVE`
      : "Dampeners: None";
  const anySentryAlerted = SENTRIES.some((s) => s.isAlerted);
  const sentryText = anySentryAlerted
    ? `Sentry: ALERT (${gameState.loseCondition.misses}/${gameState.loseCondition.maxMisses})`
    : `Sentry: CLEAR (${gameState.loseCondition.misses}/${gameState.loseCondition.maxMisses})`;

  ctx.fillStyle = activeDampeners > 0 ? "#ffbe0b" : "#9ea7b3";
  ctx.fillText(dampenerText, 20, 38);

  ctx.textAlign = "right";
  ctx.fillStyle = gameState.beamAlignment.isAligned ? "#00f5d4" : "#ffecd1";
  const pct = Math.round((gameState.beamAlignment.collimation ?? 0) * 100);
  const alignLabel = gameState.beamAlignment.isAligned ? "ALIGNED" : "ALIGNING";
  ctx.fillText(
    `${alignLabel} (${pct}%)  |  Time: ${Math.ceil(gameState.loseCondition.timeRemaining)}s`,
    GAME_WIDTH - 20,
    18
  );

  ctx.fillStyle = anySentryAlerted ? "#ff006e" : "#00f5d4";
  ctx.fillText(sentryText, GAME_WIDTH - 20, 38);

  // Instant Restart button in HUD
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.width, RESTART_BUTTON.height, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#e6edf3";
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Restart (R)", GAME_WIDTH / 2, RESTART_BUTTON.y + RESTART_BUTTON.height / 2);

  // Transient action feedback banner
  if (gameState.feedback.timer > 0 && gameState.feedback.message) {
    ctx.fillStyle = "rgba(24, 20, 44, 0.88)";
    ctx.beginPath();
    ctx.roundRect(GAME_WIDTH / 2 - 190, 52, 380, 28, 8);
    ctx.fill();
    ctx.strokeStyle = gameState.feedback.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = gameState.feedback.color;
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(gameState.feedback.message, GAME_WIDTH / 2, 66);
  }

  // Game instructions bar
  ctx.fillStyle = "rgba(24, 20, 44, 0.82)";
  ctx.beginPath();
  ctx.roundRect(GAME_WIDTH / 2 - 360, GAME_HEIGHT - 38, 720, 26, 8);
  ctx.fill();
  ctx.fillStyle = "#cbf3f0";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "Move: WASD/Arrows  |  Select: Click/1-4  |  Rotate: Drag/Q-E  |  Reposition: Shift+Drag/IJKL  |  Reset: R",
    GAME_WIDTH / 2,
    GAME_HEIGHT - 25
  );
}

function drawEmitters(ctx) {
  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 5);

  EMITTERS.forEach((em) => {
    ctx.save();
    ctx.translate(em.x, em.y);
    ctx.rotate(em.angle);

    // Emitter pedestal
    ctx.fillStyle = "#2b2147";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -14, 32, 28, 6);
    ctx.fill();
    ctx.stroke();

    // Emitter nozzle
    ctx.fillStyle = em.color;
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.lineTo(24, -4);
    ctx.lineTo(24, 4);
    ctx.lineTo(14, 8);
    ctx.closePath();
    ctx.fill();

    // Glowing crystal core
    ctx.beginPath();
    ctx.arc(0, 0, 6 + pulse * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = em.color;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  });
}

function drawEnvironmentalObjects(ctx) {
  ENVIRONMENTAL_OBJECTS.forEach((obj) => {
    ctx.save();
    ctx.translate(obj.x, obj.y);

    if (obj.type === "timpani") {
      // Kettle drum body
      ctx.fillStyle = obj.color;
      ctx.beginPath();
      ctx.arc(0, 4, 16, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = "#18142c";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Drumhead
      ctx.fillStyle = "#fff1e6";
      ctx.beginPath();
      ctx.ellipse(0, 4, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (obj.type === "chimePillar") {
      // Acoustic chime pillar
      ctx.fillStyle = "#2b2147";
      ctx.fillRect(-10, -28, 20, 34);
      ctx.strokeStyle = obj.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(-10, -28, 20, 34);

      // Hanging chime tubes
      [-5, 0, 5].forEach((offset, idx) => {
        ctx.fillStyle = obj.color;
        ctx.fillRect(offset - 1.5, -22, 3, 18 - idx * 3);
      });
    } else if (obj.type === "marimbaStand") {
      // Mini marimba prop
      ctx.fillStyle = "#3d2d66";
      ctx.fillRect(-26, -6, 52, 12);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = obj.color;
        ctx.fillRect(-22 + i * 10, -10, 7, 14 - i);
      }
    }

    ctx.restore();
  });
}

function drawCollimatorNodes(ctx) {
  COLLIMATOR_NODES.forEach((node) => {
    const isSelected = node.id === inputState.selectedNodeId;
    const isHovered = node.id === inputState.mouse.hoveredNodeId;

    // Selection / hover halo
    if (isSelected || isHovered) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius + 7, 0, Math.PI * 2);
      ctx.strokeStyle = isSelected ? "#ffffff" : "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.stroke();
    }

    // Mallet-pitch collimator rotating housing
    const activeColor = gameState.beamAlignment.isAligned ? "#00f5d4" : node.color;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(node.angle);

    // Collimator lens barrel
    ctx.fillStyle = "#2b2147";
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(4, -7, 26, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Pitch bar accent
    ctx.fillStyle = activeColor;
    ctx.fillRect(26, -9, 5, 18);

    // Base resonator disc
    ctx.beginPath();
    ctx.arc(0, 0, node.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#18142c";
    ctx.fill();
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.restore();

    // Node index label
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(node.id + 1), node.x, node.y);
  });
}

function drawSentries(ctx) {
  SENTRIES.forEach((sentry) => {
    ctx.save();
    ctx.translate(sentry.x, sentry.y);

    // Sound-sensitivity detection ring
    ctx.beginPath();
    ctx.arc(0, 0, sentry.detectionRadius, 0, Math.PI * 2);
    ctx.fillStyle = sentry.isAlerted
      ? "rgba(255, 0, 110, 0.16)"
      : "rgba(255, 190, 11, 0.08)";
    ctx.fill();
    ctx.strokeStyle = sentry.isAlerted
      ? "rgba(255, 0, 110, 0.65)"
      : "rgba(255, 190, 11, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Sentry body
    ctx.fillStyle = sentry.isAlerted ? "#ff006e" : "#ff9f1c";
    ctx.beginPath();
    ctx.roundRect(-12, -12, 24, 24, 6);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Acoustic sensor visor
    ctx.fillStyle = "#18142c";
    ctx.fillRect(-8, -4, 16, 6);

    if (sentry.isAlerted) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("!", 0, -16);
    }

    ctx.restore();
  });
}

function drawPlayer(ctx) {
  const { x, y } = gameState.playerPosition;

  ctx.save();
  ctx.translate(x, y);

  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Percussionist cloak/body
  ctx.fillStyle = "#3a86ff";
  ctx.beginPath();
  ctx.roundRect(-11, -4, 22, 18, 6);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(0, -10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#18142c";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Held marimba mallet
  ctx.strokeStyle = "#f4a261";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(9, 2);
  ctx.lineTo(20, -10);
  ctx.stroke();

  ctx.fillStyle = "#ff006e";
  ctx.beginPath();
  ctx.arc(21, -11, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAcousticDampeners(ctx) {
  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 8);

  ACOUSTIC_DAMPENERS.forEach((d) => {
    ctx.save();
    ctx.translate(d.x, d.y);

    // Sound-wave indicator rings when active
    if (d.isActive) {
      ctx.beginPath();
      ctx.ellipse(0, 0, d.width * 0.9 + pulse * 8, d.height * 0.55 + pulse * 8, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 0, 110, 0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Dampener baffle body
    ctx.fillStyle = d.isActive ? "#ff006e" : "rgba(74, 48, 109, 0.45)";
    ctx.strokeStyle = d.isActive ? "#ffffff" : "#8338ec";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-d.width / 2, -d.height / 2, d.width, d.height, 6);
    ctx.fill();
    ctx.stroke();

    // Status label
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(d.isActive ? "DAMP" : "OPEN", 0, -d.height / 2 - 10);

    ctx.restore();
  });
}

function drawParticleBeams(ctx) {
  const particleSpacing = 80;
  const collimation = gameState.beamAlignment.collimation ?? 0;
  // Narrow the beam aura as the two collimator nodes align
  const auraWidth = 18 - collimation * 13;
  const coreWidth = 2 + collimation * 2;

  PARTICLE_BEAMS.forEach((beam) => {
    const endX = beam.isBlocked ? beam.blockedX : GAME_WIDTH;
    ctx.save();

    // Outer beam glow (narrows when collimated)
    ctx.strokeStyle = beam.color;
    ctx.globalAlpha = 0.2 + collimation * 0.18;
    ctx.lineWidth = auraWidth;
    ctx.beginPath();
    ctx.moveTo(0, beam.y);
    ctx.lineTo(endX, beam.y);
    ctx.stroke();

    // Inner bright beam core (shifts to bright white-cyan when aligned)
    ctx.strokeStyle = gameState.beamAlignment.isAligned ? "#ffffff" : beam.color;
    ctx.globalAlpha = 0.75 + collimation * 0.25;
    ctx.lineWidth = coreWidth;
    ctx.beginPath();
    ctx.moveTo(0, beam.y);
    ctx.lineTo(endX, beam.y);
    ctx.stroke();

    // Moving directional particles & chevrons along the beam
    ctx.globalAlpha = 0.95;
    for (let x = beam.offset % particleSpacing; x < endX; x += particleSpacing) {
      // Glowing particle orb
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, beam.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Directional chevron showing travel direction
      const dir = beam.direction;
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - dir * 8, beam.y - 5);
      ctx.lineTo(x + dir * 2, beam.y);
      ctx.lineTo(x - dir * 8, beam.y + 5);
      ctx.stroke();
    }

    ctx.restore();
  });
}

function drawWinOverlay(ctx) {
  if (gameState.gameStatus !== GAME_STATUS.WON) return;

  ctx.save();
  ctx.fillStyle = "rgba(13, 17, 23, 0.72)";
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Modal card
  ctx.fillStyle = "#1f1838";
  ctx.strokeStyle = "#00f5d4";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(GAME_WIDTH / 2 - 200, 170, 400, 215, 14);
  ctx.fill();
  ctx.stroke();

  const isFinalVictory = gameState.currentLevel >= MAX_LEVEL;

  ctx.fillStyle = "#00f5d4";
  ctx.font = "700 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    isFinalVictory ? "Final Victory!" : `Level ${gameState.currentLevel} Complete!`,
    GAME_WIDTH / 2,
    220
  );

  ctx.fillStyle = "#e6edf3";
  ctx.font = "500 16px system-ui, sans-serif";
  ctx.fillText(
    isFinalVictory
      ? `Amphitheater mastered! Final Score: ${gameState.score}`
      : "Parallel rays aligned into the target aperture.",
    GAME_WIDTH / 2,
    265
  );

  // Continue / Play Again button
  const { x, y, width, height } = CONTINUE_BUTTON;
  ctx.fillStyle = "#00f5d4";
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();

  ctx.fillStyle = "#18142c";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(
    isFinalVictory ? "Play Again" : "Continue",
    GAME_WIDTH / 2,
    y + height / 2 + 1
  );
  ctx.restore();
}

function drawLoseOverlay(ctx) {
  if (gameState.gameStatus !== GAME_STATUS.LOST) return;

  ctx.save();
  ctx.fillStyle = "rgba(13, 17, 23, 0.78)";
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Modal card
  ctx.fillStyle = "#2b1426";
  ctx.strokeStyle = "#ff006e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(GAME_WIDTH / 2 - 200, 170, 400, 215, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ff006e";
  ctx.font = "700 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Level Failed", GAME_WIDTH / 2, 220);

  const reason =
    gameState.loseCondition.timeRemaining <= 0
      ? "Time expired before collimation!"
      : "A sound-sensitive sentry detected you.";
  ctx.fillStyle = "#e6edf3";
  ctx.font = "500 16px system-ui, sans-serif";
  ctx.fillText(reason, GAME_WIDTH / 2, 265);

  // Retry button
  const { x, y, width, height } = RETRY_BUTTON;
  ctx.fillStyle = "#ff006e";
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText("Retry", GAME_WIDTH / 2, y + height / 2 + 1);
  ctx.restore();
}

function render(ctx) {
  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  drawBackground(ctx);
  drawWalkway(ctx);
  drawPlatforms(ctx);
  drawEnvironmentalObjects(ctx);
  drawTargetAreas(ctx);
  drawAcousticDampeners(ctx);
  drawParticleBeams(ctx);
  drawEmitters(ctx);
  drawCollimatorNodes(ctx);
  drawSentries(ctx);
  drawPlayer(ctx);
  drawHeader(ctx);
  drawWinOverlay(ctx);
  drawLoseOverlay(ctx);
}

function gameLoop(timestamp) {
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  update(dt);
  render(ctx);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame((timestamp) => {
  lastTime = timestamp;
  requestAnimationFrame(gameLoop);
});
