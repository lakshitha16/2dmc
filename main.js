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
    requiredTargets: 5,
    alignedTargets: 0,
  },
  loseCondition: {
    maxMisses: 3,
    misses: 0,
    timeLimit: 60,
    timeRemaining: 60,
  },
};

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
  { x: 165, y: 266, radius: 28, color: "#00f5d4", ringColor: "#ffffff", note: "C3" },
  { x: 795, y: 266, radius: 28, color: "#ffbe0b", ringColor: "#ffffff", note: "G4" },
  { x: 180, y: 391, radius: 30, color: "#ff006e", ringColor: "#ffffff", note: "E3" },
  { x: 780, y: 391, radius: 30, color: "#9b5de5", ringColor: "#ffffff", note: "B4" },
  { x: GAME_WIDTH / 2, y: 455, radius: 36, color: "#3a86ff", ringColor: "#ffffff", note: "C4" },
];

const BANNERS = [
  { x: 120, y: 42, w: 36, h: 78, color: "#ff006e" },
  { x: 210, y: 32, w: 34, h: 70, color: "#ffbe0b" },
  { x: 750, y: 32, w: 34, h: 70, color: "#00bbf9" },
  { x: 840, y: 42, w: 36, h: 78, color: "#00f5d4" },
];

const COLLIMATOR_NODES = [
  { id: 0, x: 310, y: 300, angle: -Math.PI / 4, radius: 18, color: "#4cc9f0" },
  { id: 1, x: 650, y: 300, angle: (-3 * Math.PI) / 4, radius: 18, color: "#ffbe0b" },
  { id: 2, x: 330, y: 420, angle: -Math.PI / 3, radius: 18, color: "#ff006e" },
  { id: 3, x: 630, y: 420, angle: (-2 * Math.PI) / 3, radius: 18, color: "#00f5d4" },
];

const inputState = {
  keys: new Set(),
  mouse: { x: 0, y: 0, isDown: false, hoveredNodeId: -1 },
  selectedNodeId: 0,
  isDraggingNode: false,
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
    node.angle = Math.atan2(pos.y - node.y, pos.x - node.x);
    gameState.beamAlignment.angle = node.angle;
  }
});

canvas.addEventListener("mousedown", (e) => {
  const pos = getCanvasCoords(e);
  inputState.mouse.isDown = true;
  const hitId = findNodeAt(pos.x, pos.y);
  if (hitId !== -1) {
    inputState.selectedNodeId = hitId;
    inputState.isDraggingNode = true;
  }
});

window.addEventListener("mouseup", () => {
  inputState.mouse.isDown = false;
  inputState.isDraggingNode = false;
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

  // Smooth keyboard rotation for selected collimator node (Q / E)
  if (inputState.selectedNodeId !== -1) {
    const node = COLLIMATOR_NODES[inputState.selectedNodeId];
    const rotateSpeed = 2.2;
    if (inputState.keys.has("q")) node.angle -= rotateSpeed * dt;
    if (inputState.keys.has("e")) node.angle += rotateSpeed * dt;
    gameState.beamAlignment.angle = node.angle;
  }

  gameState.loseCondition.timeRemaining = Math.max(
    0,
    gameState.loseCondition.timeRemaining - dt
  );
  checkWinLoseConditions();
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
    // Outer pulsing glow ring
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius + 6 + pulse * 4, (t.radius + 6 + pulse * 4) * 0.52, 0, 0, Math.PI * 2);
    ctx.strokeStyle = t.color;
    ctx.globalAlpha = 0.45 + pulse * 0.35;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Target pad base (perspective ellipse)
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius, t.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = t.color;
    ctx.fill();
    ctx.strokeStyle = t.ringColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner concentric ring
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius * 0.55, t.radius * 0.27, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Note label
    ctx.fillStyle = "#18142c";
    ctx.font = "700 12px system-ui, sans-serif";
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

  ctx.textAlign = "right";
  ctx.fillStyle = "#ffecd1";
  ctx.fillText(
    `Time: ${Math.ceil(gameState.loseCondition.timeRemaining)}s  |  Status: ${gameState.gameStatus.toUpperCase()}`,
    GAME_WIDTH - 20,
    18
  );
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

    // Aim direction indicator
    const aimLen = 42;
    ctx.beginPath();
    ctx.moveTo(node.x, node.y);
    ctx.lineTo(
      node.x + Math.cos(node.angle) * aimLen,
      node.y + Math.sin(node.angle) * aimLen
    );
    ctx.strokeStyle = node.color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Node body
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#18142c";
    ctx.fill();
    ctx.strokeStyle = node.color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Node index label
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(node.id + 1), node.x, node.y);
  });
}

function drawPlayer(ctx) {
  const { x, y } = gameState.playerPosition;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#4cc9f0";
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function render(ctx) {
  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  drawBackground(ctx);
  drawWalkway(ctx);
  drawPlatforms(ctx);
  drawTargetAreas(ctx);
  drawCollimatorNodes(ctx);
  drawPlayer(ctx);
  drawHeader(ctx);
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
