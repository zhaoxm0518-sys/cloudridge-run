// main.js — game shell: title, flight, pause, help and settlement,
// keyboard + mouse stick, and fixed screenshot states (?shot=cover |
// title | valley | runway) that park the plane mid-course for renders.

import { MISSIONS, RUNWAY, makeRings, valleyCenter } from "./world.js";
import { newFlight, stepFlight } from "./flight.js";
import { drawScene } from "./render.js";
import { drawHelp, drawHud, drawSettlement, drawTitle } from "./hud.js";
import { FlightAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let mode = "title"; // title | flying | paused | help | done
let missionIndex = 0;
let flight = freshFlight();
let lastRings = 0;
let lastHull = 100;
const keys = new Set();
const mouse = { down: false, x: 0, y: 0 };

function freshFlight() {
  return newFlight(MISSIONS[missionIndex], makeRings());
}

function startFlight() {
  flight = freshFlight();
  lastRings = 0;
  lastHull = 100;
  mode = "flying";
  audio.start();
}

// Screenshot states: real flight state, parked at a photogenic point
// of the course with the instruments lit and a ring or runway ahead.
function parkForShot(name) {
  missionIndex = 0;
  flight = freshFlight();
  const f = flight;
  if (name === "title") {
    f.z = 170; f.x = valleyCenter(170); f.y = 355; f.roll = 0.16;
    f.speed = 84; f.throttle = 0.7; f.time = 18;
    mode = "title";
  } else if (name === "valley") {
    const ring = f.rings[5];
    f.z = ring.z - 520; f.x = ring.x - 95; f.y = ring.y + 96;
    f.pitch = -0.05; f.roll = -0.22; f.speed = 96; f.throttle = 0.58;
    f.ringsTaken = 5; f.score = 1500; f.combo = 3; f.time = 74;
    f.fuel = 81;
    f.rings.forEach((r, i) => { if (i < 5) r.taken = true; });
    f.message = "Ring 5/12  +300  combo ×3"; f.messageTimer = 9;
    mode = "flying";
  } else if (name === "runway") {
    f.z = RUNWAY.z - 660; f.x = RUNWAY.x - 105; f.y = RUNWAY.y + 128;
    f.pitch = -0.1; f.yaw = 0.09; f.roll = 0.1; f.speed = 72; f.throttle = 0.4;
    f.ringsTaken = 12; f.score = 4300; f.time = 168; f.fuel = 34;
    f.rings.forEach((r) => { r.taken = true; });
    f.message = "Summit strip ahead — ease her down"; f.messageTimer = 9;
    mode = "flying";
  } else {
    // cover: mid-canyon, banked, next golden ring dead ahead
    const ring = f.rings[3];
    f.z = ring.z - 448; f.x = ring.x - 92; f.y = ring.y + 22;
    f.yaw = 0.07; f.pitch = 0.03; f.roll = 0.32;
    f.speed = 92; f.throttle = 0.78;
    f.ringsTaken = 3; f.score = 900; f.combo = 3; f.time = 46;
    f.fuel = 88;
    f.rings.forEach((r, i) => { if (i < 3) r.taken = true; });
    f.message = "Ring 3/12  +300  combo ×3"; f.messageTimer = 9;
    mode = "flying";
  }
  f.propAngle = 0.7;
  return f;
}

if (shot) parkForShot(shot);

function readInput() {
  let pitch = 0;
  let roll = 0;
  if (keys.has("arrowup") || keys.has("w")) pitch += 1;
  if (keys.has("arrowdown") || keys.has("s")) pitch -= 1;
  if (keys.has("arrowleft") || keys.has("a")) roll -= 1;
  if (keys.has("arrowright") || keys.has("d")) roll += 1;
  if (mouse.down) {
    const rect = canvas.getBoundingClientRect();
    roll += Math.max(-1, Math.min(1, (mouse.x / rect.width - 0.5) * 2.6));
    pitch += Math.max(-1, Math.min(1, (0.55 - mouse.y / rect.height) * 2.6));
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    boost: keys.has("shift"),
    brake: keys.has(" "),
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = shot ? 12.4 : now / 1000;

  if (!shot && mode === "flying") {
    stepFlight(flight, readInput(), dt);
    if (flight.ringsTaken > lastRings) {
      lastRings = flight.ringsTaken;
      audio.ring(flight.combo);
    }
    if (flight.hull < lastHull) {
      lastHull = flight.hull;
      audio.scrape();
    }
    if (flight.outcome) {
      mode = "done";
      if (flight.outcome === "landed") audio.landed();
      else audio.scrape();
    }
  }
  if (!shot && mode === "title") {
    // Gentle title drift over the valley mouth.
    flight.z += dt * 26;
    flight.x = valleyCenter(flight.z);
    flight.y = 330 + Math.sin(now / 1600) * 14;
    flight.roll = Math.sin(now / 2100) * 0.18;
    flight.propAngle += dt * 30;
    if (flight.z > 1500) flight = freshFlight();
  }
  audio.setEngine(flight.throttle, flight.speed, mode === "flying" && !flight.outcome);

  drawScene(ctx, flight, t);
  if (mode === "title") {
    drawHud(ctx, flight);
    drawTitle(ctx, MISSIONS, missionIndex);
  } else {
    drawHud(ctx, flight);
    if (mode === "done") drawSettlement(ctx, flight);
    if (mode === "help") drawHelp(ctx);
    if (mode === "paused") {
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffe9a8";
      ctx.font = "700 44px Georgia, serif";
      ctx.fillText("PAUSED · P to resume", 640, 300);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);
  audio.start();
  if (key === "1" || key === "2" || key === "3") {
    missionIndex = Number(key) - 1;
    if (mode === "title" || mode === "done") {
      flight = freshFlight();
      mode = "title";
    }
  } else if (key === "enter") {
    if (mode === "title" || mode === "done") startFlight();
  } else if (key === "p") {
    if (mode === "flying") mode = "paused";
    else if (mode === "paused") mode = "flying";
  } else if (key === "h") {
    mode = mode === "help" ? "flying" : "help";
  } else if (key === "m") {
    audio.toggleMute();
  } else if (key === "r" && mode !== "title") {
    startFlight();
  } else if (key === "escape") {
    mode = "title";
    flight = freshFlight();
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener("pointerdown", (event) => {
  audio.start();
  mouse.down = true;
  mouse.x = event.offsetX;
  mouse.y = event.offsetY;
  if (mode === "title") startFlight();
});
canvas.addEventListener("pointermove", (event) => {
  mouse.x = event.offsetX;
  mouse.y = event.offsetY;
});
window.addEventListener("pointerup", () => { mouse.down = false; });
