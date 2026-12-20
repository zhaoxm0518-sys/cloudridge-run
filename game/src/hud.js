// hud.js — lit instruments over the dusk: altitude, speed and heading
// gauges with needles, an artificial horizon, fuel and hull bars, the
// course strip, and the title / help / settlement panels.

import { RUNWAY } from "./world.js";
import { altitudeFt, headingDeg, nextRing } from "./flight.js";
import { H, W } from "./render.js";

const INK = "#fff3d6";
const DIM = "#d8c9a3";
const PANEL = "rgba(24,16,38,.78)";
const GOLD = "#ffc94d";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,201,77,.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function gauge(ctx, cx, cy, r, label, value, unit, frac, warn) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(16,12,28,.92)";
  ctx.fill();
  ctx.strokeStyle = warn ? "#ff7a5e" : GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.78 : r * 0.86;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.strokeStyle = DIM;
    ctx.lineWidth = i % 5 === 0 ? 2.5 : 1.2;
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + Math.min(1, Math.max(0, frac)) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * r * 0.8, cy + Math.sin(needle) * r * 0.8);
  ctx.strokeStyle = warn ? "#ff7a5e" : "#ffe9a8";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = DIM;
  ctx.font = "700 16px Georgia, serif";
  ctx.fillText(label, cx, cy - r * 0.42);
  ctx.fillStyle = INK;
  ctx.font = "700 31px Georgia, serif";
  ctx.fillText(value, cx, cy + r * 0.62);
  ctx.fillStyle = DIM;
  ctx.font = "600 13px Georgia, serif";
  ctx.fillText(unit, cx, cy + r * 0.62 + 17);
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.textAlign = "left";
  ctx.fillStyle = DIM;
  ctx.font = "700 14px Georgia, serif";
  ctx.fillText(label, x, y - 5);
  ctx.beginPath();
  ctx.roundRect(x, y, w, 13, 6);
  ctx.fillStyle = "rgba(255,243,214,.16)";
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(8, w * Math.min(1, Math.max(0, frac))), 13, 6);
  ctx.fillStyle = color;
  ctx.fill();
}

function horizon(ctx, cx, cy, r, f) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-f.roll);
  const pitchPx = f.pitch * r * 1.5;
  ctx.fillStyle = "#7fb2d9";
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a5a33";
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = "#fff3d6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy);
  ctx.lineTo(cx - r * 0.2, cy);
  ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = DIM;
  ctx.font = "700 14px Georgia, serif";
  ctx.fillText("ATTITUDE", cx, cy + r + 20);
}

export function drawHud(ctx, f) {
  // Top strip: mission, rings, score, combo, clock.
  panel(ctx, 22, 18, 438, 58);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "700 21px Georgia, serif";
  ctx.fillText(`${f.mission.name} · ${f.mission.cn}`, 42, 54);
  ctx.fillStyle = INK;
  ctx.font = "700 21px Georgia, serif";
  ctx.fillText(`⦿ ${f.ringsTaken}/12`, 268, 54);
  ctx.fillText(`${f.score} pts`, 362, 54);
  if (f.combo > 1) {
    ctx.fillStyle = "#8affc1";
    ctx.fillText(`×${Math.min(4, f.combo)}`, 432, 54);
  }
  panel(ctx, W - 252, 18, 230, 58);
  const mm = String(Math.floor(f.time / 60)).padStart(2, "0");
  const ss = String(Math.floor(f.time % 60)).padStart(2, "0");
  ctx.fillStyle = INK;
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText(`⏱ ${mm}:${ss}`, W - 232, 54);
  ctx.fillStyle = DIM;
  ctx.font = "600 15px Georgia, serif";
  ctx.fillText("to summit strip", W - 140, 54);

  // Target readout: next ring or the runway, with distance.
  const ring = nextRing(f);
  const target = ring
    ? { label: `RING ${ring.index + 1}`, dist: Math.max(0, Math.round(ring.z - f.z)), dx: ring.x - f.x }
    : { label: "RUNWAY 山顶跑道", dist: Math.max(0, Math.round(RUNWAY.z - f.z)), dx: RUNWAY.x - f.x };
  panel(ctx, W / 2 - 170, 18, 340, 58);
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "700 22px Georgia, serif";
  const arrow = target.dx < -60 ? "◀" : target.dx > 60 ? "▶" : "▲";
  ctx.fillText(`${arrow} ${target.label}  ${target.dist} m`, W / 2, 55);

  // Instrument panel across the bottom.
  panel(ctx, 22, H - 176, W - 44, 158, 18);
  gauge(ctx, 128, H - 98, 62, "ALT 高度", String(altitudeFt(f)), "ft AGL",
    altitudeFt(f) / 1600, altitudeFt(f) < 160);
  gauge(ctx, 292, H - 98, 62, "SPD 速度", String(Math.round(f.speed)), "knots",
    f.speed / 150, f.speed < 46);
  gauge(ctx, 456, H - 98, 62, "HDG 航向", String(headingDeg(f)).padStart(3, "0") + "°",
    headingDeg(f) < 45 || headingDeg(f) > 315 ? "NORTH 北" : "turn north",
    headingDeg(f) / 360, false);
  horizon(ctx, 618, H - 102, 56, f);

  bar(ctx, 724, H - 138, 218, `FUEL 油量 ${Math.round(f.fuel)}%`, f.fuel / 100,
    f.fuel < 22 ? "#ff7a5e" : "#ffc94d");
  bar(ctx, 724, H - 92, 218, `HULL 机身 ${Math.max(0, Math.round(f.hull))}%`, f.hull / 100,
    f.hull < 35 ? "#ff7a5e" : "#8affc1");
  bar(ctx, 724, H - 46, 218, `THROTTLE 油门 ${Math.round(f.throttle * 100)}%`, f.throttle,
    "#7fb2d9");

  // Course strip: rings as beads, plane and runway marked.
  const stripX = 986;
  const stripW = 252;
  ctx.textAlign = "left";
  ctx.fillStyle = DIM;
  ctx.font = "700 14px Georgia, serif";
  ctx.fillText("COURSE 航线", stripX, H - 142);
  ctx.strokeStyle = "rgba(255,243,214,.4)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(stripX, H - 104);
  ctx.lineTo(stripX + stripW, H - 104);
  ctx.stroke();
  for (const r of f.rings) {
    const x = stripX + (r.z / RUNWAY.z) * stripW;
    ctx.beginPath();
    ctx.arc(x, H - 104, 6, 0, Math.PI * 2);
    ctx.fillStyle = r.taken ? "#8affc1" : r.missed ? "#ff7a5e" : GOLD;
    ctx.fill();
  }
  const planeX = stripX + Math.min(1, Math.max(0, f.z / RUNWAY.z)) * stripW;
  ctx.fillStyle = "#fff3d6";
  ctx.beginPath();
  ctx.moveTo(planeX, H - 122);
  ctx.lineTo(planeX - 7, H - 108);
  ctx.lineTo(planeX + 7, H - 108);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.font = "700 15px Georgia, serif";
  ctx.fillText("✈", planeX - 8, H - 126);
  ctx.fillStyle = INK;
  ctx.font = "600 14px Georgia, serif";
  ctx.fillText("valley → rings → summit runway", stripX, H - 76);
  ctx.fillStyle = DIM;
  ctx.fillText("←→ bank · ↑↓ pitch · Shift boost", stripX, H - 52);
  ctx.fillText("Space brake · P pause · R restart", stripX, H - 30);

  if (f.message && f.messageTimer > 0) {
    ctx.textAlign = "center";
    ctx.font = "700 33px Georgia, serif";
    const w = ctx.measureText(f.message).width + 64;
    ctx.fillStyle = "rgba(24,16,38,.8)";
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, 94, w, 56, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,201,77,.75)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(f.message, W / 2, 133);
  }
  if (f.fuel <= 0 && !f.outcome) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff7a5e";
    ctx.font = "700 26px Georgia, serif";
    ctx.fillText("ENGINE OUT — glide for the strip!", W / 2, 176);
  }
}

export function drawTitle(ctx, missions, selected) {
  panel(ctx, 56, 84, 560, 500, 22);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "700 64px Georgia, serif";
  ctx.fillText("云岭航线", 92, 176);
  ctx.fillStyle = INK;
  ctx.font = "700 40px Georgia, serif";
  ctx.fillText("CLOUDRIDGE RUN", 92, 226);
  ctx.fillStyle = DIM;
  ctx.font = "600 20px Georgia, serif";
  ctx.fillText("Dusk mail flight: thread 12 golden rings", 92, 262);
  ctx.fillText("through the canyon, land on the summit strip.", 92, 290);

  missions.forEach((m, i) => {
    const y = 322 + i * 72;
    ctx.beginPath();
    ctx.roundRect(92, y, 488, 60, 12);
    ctx.fillStyle = i === selected ? "rgba(255,201,77,.22)" : "rgba(255,243,214,.07)";
    ctx.fill();
    ctx.strokeStyle = i === selected ? GOLD : "rgba(255,243,214,.25)";
    ctx.lineWidth = i === selected ? 2.5 : 1.2;
    ctx.stroke();
    ctx.fillStyle = i === selected ? "#ffe9a8" : INK;
    ctx.font = "700 23px Georgia, serif";
    ctx.fillText(`${i + 1}  ${m.name} · ${m.cn}`, 112, y + 27);
    ctx.fillStyle = DIM;
    ctx.font = "600 16px Georgia, serif";
    ctx.fillText(m.blurb, 112, y + 49);
  });

  ctx.fillStyle = "#8affc1";
  ctx.font = "700 24px Georgia, serif";
  ctx.fillText("Press ENTER to take off ✈", 92, 562);
}

export function drawSettlement(ctx, f) {
  panel(ctx, W / 2 - 330, 120, 660, 430, 22);
  ctx.textAlign = "center";
  const titles = {
    landed: "MAIL DELIVERED · 邮件送达",
    crashed: "DOWN IN THE CLOUDRIDGE",
    ditched: "THE MAIL GOES BY MULE",
  };
  ctx.fillStyle = f.outcome === "landed" ? "#8affc1" : "#ff9a7a";
  ctx.font = "700 40px Georgia, serif";
  ctx.fillText(titles[f.outcome] || "", W / 2, 196);
  if (f.rating) {
    ctx.fillStyle = GOLD;
    ctx.font = "700 34px Georgia, serif";
    ctx.fillText(f.rating, W / 2, 248);
  }
  ctx.fillStyle = INK;
  ctx.font = "600 24px Georgia, serif";
  const lines = [
    `Golden rings   ${f.ringsTaken} / 12`,
    `Flight time    ${Math.floor(f.time / 60)}:${String(Math.floor(f.time % 60)).padStart(2, "0")}`,
    `Fuel left      ${Math.round(f.fuel)}%`,
    `Hull           ${Math.max(0, Math.round(f.hull))}%`,
  ];
  if (f.landing) {
    lines.push(`Landing bonus  +${f.landing.landingBonus}${f.landing.smooth ? " (greased!)" : ""}`);
    lines.push(`Fuel + hull    +${f.landing.fuelBonus + f.landing.hullBonus}`);
  }
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 306 + i * 38));
  ctx.fillStyle = GOLD;
  ctx.font = "700 38px Georgia, serif";
  ctx.fillText(`SCORE ${f.score}`, W / 2, 306 + lines.length * 38 + 16);
  ctx.fillStyle = "#8affc1";
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText("ENTER fly again · 1/2/3 change mission", W / 2, 524);
}

export function drawHelp(ctx) {
  panel(ctx, W / 2 - 340, 130, 680, 420, 22);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "700 34px Georgia, serif";
  ctx.fillText("HOW TO FLY · 飞行手册", W / 2 - 290, 196);
  ctx.fillStyle = INK;
  ctx.font = "600 22px Georgia, serif";
  const lines = [
    "← →  or A/D      bank and turn",
    "↑ ↓  or W/S      climb and dive",
    "Mouse drag       steer the stick",
    "Shift            boost (burns fuel faster)",
    "Space            brake for the landing",
    "P pause · M mute · R restart · H help",
    "",
    "Thread each golden ring in order for combo pay.",
    "Watch ALT / SPD / HDG: slow flight stalls,",
    "the ridge scrapes hull, and the summit strip",
    "wants a gentle speed and level wings.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2 - 290, 244 + i * 30));
}
