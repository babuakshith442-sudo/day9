(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreElement = document.getElementById("score");
  const speedElement = document.getElementById("speed");
  const bestElement = document.getElementById("best");
  const bestSideElement = document.getElementById("best-side");
  const overlay = document.getElementById("overlay");
  const overlayEyebrow = document.getElementById("overlay-eyebrow");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayMessage = document.getElementById("overlay-message");
  const startButton = document.getElementById("start-button");
  const pausedBadge = document.getElementById("paused-badge");

  const width = canvas.width;
  const height = canvas.height;
  const lanes = [width * 0.32, width * 0.5, width * 0.68];
  const playerY = height - 108;
  const player = { lane: 1, x: lanes[1], targetX: lanes[1] };
  const traffic = [];
  let state = "ready";
  let score = 0;
  let best = loadBest();
  let roadOffset = 0;
  let spawnTimer = 0;
  let lastTime = 0;
  let animationId = 0;

  function loadBest() {
    try {
      return Number(localStorage.getItem("neon-rider-best")) || 0;
    } catch (error) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      localStorage.setItem("neon-rider-best", String(value));
    } catch (error) {
      // The game remains playable when browser storage is unavailable.
    }
  }

  function formatDistance(value) {
    return String(Math.floor(value)).padStart(4, "0");
  }

  function updateHud() {
    scoreElement.textContent = formatDistance(score);
    bestElement.innerHTML = `${formatDistance(best)}<small>m</small>`;
    bestSideElement.innerHTML = `${formatDistance(best)} <small>m</small>`;
    speedElement.textContent = state === "playing" ? String(Math.floor(110 + Math.min(score / 5, 120))) : "0";
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawRoad() {
    ctx.fillStyle = "#13211f";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#182622";
    for (let y = -40 + (roadOffset % 70); y < height; y += 70) {
      ctx.fillRect(12, y, 4, 24);
      ctx.fillRect(width - 16, y, 4, 24);
    }

    ctx.fillStyle = "#333c40";
    ctx.beginPath();
    ctx.moveTo(width * 0.18, 0);
    ctx.lineTo(width * 0.82, 0);
    ctx.lineTo(width * 0.97, height);
    ctx.lineTo(width * 0.03, height);
    ctx.closePath();
    ctx.fill();

    const roadGradient = ctx.createLinearGradient(0, 0, width, 0);
    roadGradient.addColorStop(0, "rgba(255,255,255,.025)");
    roadGradient.addColorStop(.5, "rgba(255,255,255,0)");
    roadGradient.addColorStop(1, "rgba(0,0,0,.12)");
    ctx.fillStyle = roadGradient;
    ctx.fill();

    ctx.strokeStyle = "#d3fb52";
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 24]);
    ctx.lineDashOffset = -roadOffset;
    ctx.beginPath();
    ctx.moveTo(width * 0.18, 0);
    ctx.lineTo(width * 0.03, height);
    ctx.moveTo(width * 0.82, 0);
    ctx.lineTo(width * 0.97, height);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "rgba(236, 241, 238, .29)";
    ctx.lineWidth = 2;
    ctx.setLineDash([23, 24]);
    ctx.lineDashOffset = -roadOffset * 0.8;
    ctx.beginPath();
    ctx.moveTo(width / 3, 0);
    ctx.lineTo(width / 3, height);
    ctx.moveTo(width * 2 / 3, 0);
    ctx.lineTo(width * 2 / 3, height);
    ctx.stroke();
    ctx.setLineDash([]);

    const glow = ctx.createLinearGradient(0, 0, 0, height);
    glow.addColorStop(0, "rgba(10, 16, 20, .08)");
    glow.addColorStop(1, "rgba(10, 16, 20, .35)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawBike(x, y, color, isPlayer) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "rgba(5, 8, 10, .45)";
    ctx.beginPath();
    ctx.ellipse(0, 15, 21, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#101315";
    roundedRect(-9, -32, 18, 22, 7);
    ctx.fill();
    roundedRect(-9, 12, 18, 23, 7);
    ctx.fill();
    ctx.strokeStyle = "#7b8587";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -15);
    ctx.lineTo(-12, 9);
    ctx.moveTo(7, -15);
    ctx.lineTo(12, 9);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.quadraticCurveTo(16, -12, 12, 8);
    ctx.lineTo(7, 17);
    ctx.lineTo(-7, 17);
    ctx.lineTo(-12, 8);
    ctx.quadraticCurveTo(-16, -12, 0, -27);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isPlayer ? "#eaff9c" : "#f2eeee";
    roundedRect(-5, -21, 10, 8, 3);
    ctx.fill();
    ctx.fillStyle = "#171b1c";
    roundedRect(-6, -6, 12, 12, 4);
    ctx.fill();
    ctx.fillStyle = isPlayer ? "#ff443d" : "#d3fb52";
    roundedRect(-4, 12, 8, 5, 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.fillStyle = "rgba(5, 8, 10, .42)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 25, 39, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111719";
    roundedRect(-21, -32, 42, 68, 9);
    ctx.fill();
    ctx.fillStyle = car.color;
    roundedRect(-18, -36, 36, 66, 8);
    ctx.fill();
    ctx.fillStyle = "rgba(17, 26, 29, .9)";
    roundedRect(-14, -23, 28, 17, 5);
    ctx.fill();
    ctx.fillStyle = "rgba(180, 218, 223, .65)";
    roundedRect(-12, -21, 24, 12, 3);
    ctx.fill();
    ctx.fillStyle = "#f3ede0";
    roundedRect(-15, -33, 7, 4, 2);
    ctx.fill();
    roundedRect(8, -33, 7, 4, 2);
    ctx.fillStyle = "#f54c42";
    roundedRect(-15, 25, 7, 4, 2);
    ctx.fill();
    roundedRect(8, 25, 7, 4, 2);
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawRoad();
    traffic.forEach((item) => item.type === "car" ? drawCar(item) : drawBike(item.x, item.y, item.color, false));
    drawBike(player.x, playerY, "#b8ec3f", true);
  }

  function move(direction) {
    if (state !== "playing") return;
    player.lane = Math.max(0, Math.min(2, player.lane + direction));
    player.targetX = lanes[player.lane];
  }

  function spawnTraffic() {
    const lane = Math.floor(Math.random() * lanes.length);
    const isCar = Math.random() < 0.35;
    const colors = ["#e64e44", "#e7a33b", "#5889d6", "#d0d5d5", "#a777ca"];
    traffic.push({
      lane,
      x: lanes[lane],
      y: -65,
      type: isCar ? "car" : "bike",
      color: colors[Math.floor(Math.random() * colors.length)],
      speed: 0.82 + Math.random() * 0.25
    });
  }

  function endGame() {
    state = "over";
    const finalScore = Math.floor(score);
    if (finalScore > best) {
      best = finalScore;
      saveBest(best);
    }
    updateHud();
    overlayEyebrow.textContent = "RACE COMPLETE";
    overlayTitle.innerHTML = "That was<br><span>a wild ride.</span>";
    overlayMessage.textContent = `You rode ${formatDistance(finalScore)} meters. Ready to take another shot at your best?`;
    startButton.innerHTML = 'RIDE AGAIN <span aria-hidden="true">↗</span>';
    overlay.classList.remove("is-hidden");
    pausedBadge.hidden = true;
  }

  function startGame() {
    score = 0;
    roadOffset = 0;
    spawnTimer = 0.7;
    traffic.length = 0;
    player.lane = 1;
    player.x = lanes[1];
    player.targetX = lanes[1];
    state = "playing";
    overlay.classList.add("is-hidden");
    pausedBadge.hidden = true;
    updateHud();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      pausedBadge.hidden = false;
    } else if (state === "paused") {
      state = "playing";
      pausedBadge.hidden = true;
      lastTime = performance.now();
    }
    updateHud();
  }

  function frame(time) {
    const delta = Math.min((time - (lastTime || time)) / 1000, 0.05);
    lastTime = time;

    if (state === "playing") {
      const speed = 250 + Math.min(score * 0.75, 250);
      score += delta * (speed / 10);
      roadOffset = (roadOffset + speed * delta) % 70;
      player.x += (player.targetX - player.x) * Math.min(delta * 12, 1);
      spawnTimer -= delta;

      if (spawnTimer <= 0) {
        spawnTraffic();
        spawnTimer = Math.max(0.42, 1.15 - score / 1400) + Math.random() * 0.32;
      }

      for (let index = traffic.length - 1; index >= 0; index--) {
        const item = traffic[index];
        item.y += speed * item.speed * delta;
        const collisionX = Math.abs(item.x - player.x) < (item.type === "car" ? 27 : 21);
        const collisionY = Math.abs(item.y - playerY) < (item.type === "car" ? 48 : 43);
        if (collisionX && collisionY) {
          endGame();
          break;
        }
        if (item.y > height + 60) traffic.splice(index, 1);
      }
      updateHud();
    }

    draw();
    animationId = requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === "arrowleft" || key === "a") move(-1);
    if (key === "arrowright" || key === "d") move(1);
    if (key === "p" && (state === "playing" || state === "paused")) togglePause();
    if (key === "enter" && state !== "playing") {
      if (state === "paused") togglePause();
      else startGame();
    }
  });

  document.querySelectorAll(".control-button").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      move(button.dataset.direction === "left" ? -1 : 1);
    });
  });

  startButton.addEventListener("click", startGame);
  updateHud();
  draw();
  animationId = requestAnimationFrame(frame);

  window.addEventListener("pagehide", () => cancelAnimationFrame(animationId));
})();
