// render.js — chase-camera painting of the valley at dusk: gradient
// sky and sun, polygon mountains with snow and a river, pine slopes,
// village lights, golden rings with a beacon, the summit runway, and
// the mail biplane itself, banked in the lower centre of the frame.

import {
  RUNWAY, cloudsNear, isRiver, pinesNear, terrainHeight, valleyCenter, villageHouses,
} from "./world.js";

export const W = 1280;
export const H = 800;
const FOCAL = 790;

// Camera basis from the flight state; screen points are rolled a little
// against the bank so the horizon tilts as the pilot feels it.
export function makeCamera(f) {
  const camPitch = f.pitch * 0.72 - 0.02;
  const fwd = {
    x: Math.sin(f.yaw) * Math.cos(camPitch),
    y: Math.sin(camPitch),
    z: Math.cos(f.yaw) * Math.cos(camPitch),
  };
  const right = { x: Math.cos(f.yaw), y: 0, z: -Math.sin(f.yaw) };
  const up = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x,
  };
  const cam = {
    x: f.x - fwd.x * 30,
    y: f.y - fwd.y * 30 + 8.5,
    z: f.z - fwd.z * 30,
  };
  const rollTilt = -f.roll * 0.55;
  const cosR = Math.cos(rollTilt);
  const sinR = Math.sin(rollTilt);
  return function project(x, y, z) {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const cx = dx * right.x + dy * right.y + dz * right.z;
    const cy = dx * up.x + dy * up.y + dz * up.z;
    const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
    if (cz < 6) return null;
    const sx = (cx / cz) * FOCAL;
    const sy = -(cy / cz) * FOCAL;
    return {
      x: W / 2 + sx * cosR - sy * sinR,
      y: H / 2 + sx * sinR + sy * cosR,
      depth: cz,
      scale: FOCAL / cz,
    };
  };
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function terrainColor(x, z, h) {
  if (isRiver(x, z, h)) {
    const sparkle = 0.5 + 0.5 * Math.sin(z * 0.08 + x * 0.2);
    return `rgb(${30 + sparkle * 30},${104 + sparkle * 42},${128 + sparkle * 34})`;
  }
  if (h > 595) return "#d9c8e8";              // snow caps catching last light
  if (h > 430) return "#7a6390";              // bare dusk rock, sun-warmed
  if (h > 300) return "#5d7050";              // high pasture
  if (h > 170) return "#3f6244";              // pine slopes
  if (h > 90) return "#5a7a40";               // valley fields
  return "#718c46";                           // river meadow
}

function drawSky(ctx, f, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, "#241640");
  sky.addColorStop(0.38, "#5b2a63");
  sky.addColorStop(0.66, "#b84a5e");
  sky.addColorStop(0.88, "#f08a4b");
  sky.addColorStop(1, "#ffc46b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars fading in overhead.
  ctx.fillStyle = "rgba(255,244,214,.8)";
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3) % W;
    const sy = (i * 97.7) % 240;
    ctx.globalAlpha = 0.25 + 0.55 * ((i * 37) % 10) / 10;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The sun sits low over the far end of the valley.
  const sunX = W / 2 - f.yaw * 620;
  const sunY = 330 + f.pitch * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
  glow.addColorStop(0, "rgba(255,214,140,.95)");
  glow.addColorStop(0.25, "rgba(255,160,90,.45)");
  glow.addColorStop(1, "rgba(255,140,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 360, sunY - 360, 720, 720);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe3a3";
  ctx.fill();
  // Horizontal flare streak through the sun, the classic dusk shot.
  const flare = ctx.createLinearGradient(sunX - 430, sunY, sunX + 430, sunY);
  flare.addColorStop(0, "rgba(255,190,110,0)");
  flare.addColorStop(0.5, "rgba(255,220,160,.55)");
  flare.addColorStop(1, "rgba(255,190,110,0)");
  ctx.fillStyle = flare;
  ctx.fillRect(sunX - 430, sunY - 3, 860, 6);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,230,180,.5)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Far ridge silhouettes, two layers of parallax, snow on the crests.
  for (const [base, amp, color, par] of [
    [452, 120, "rgba(96,62,118,.72)", 60],
    [492, 92, "rgba(66,44,90,.88)", 130],
  ]) {
    const crest = [];
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin((x + f.x * par * 0.01) * 0.006 + par)) * amp
        - Math.sin(x * 0.021 + par) * 18;
      crest.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "rgba(240,225,245,.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    crest.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }

  // A skein of geese crossing the sunset, wings beating.
  ctx.strokeStyle = "rgba(38,22,52,.85)";
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) {
    const gx = ((i * 137 + t * 26) % (W + 240)) - 120;
    const gy = 128 + (i % 3) * 26 + Math.sin(t * 1.3 + i) * 5;
    const flap = Math.sin(t * 7 + i * 1.4) * 6;
    ctx.beginPath();
    ctx.moveTo(gx - 13, gy + flap);
    ctx.quadraticCurveTo(gx - 4, gy - 3, gx, gy);
    ctx.quadraticCurveTo(gx + 4, gy - 3, gx + 13, gy + flap);
    ctx.stroke();
  }
}

function drawTerrain(ctx, f, project) {
  // Dusk ground haze below the horizon, so gaps between near quads
  // read as shadowed valley rather than sky.
  const haze = ctx.createLinearGradient(0, H * 0.42, 0, H);
  haze.addColorStop(0, "#6a4a72");
  haze.addColorStop(0.4, "#4c3a5c");
  haze.addColorStop(1, "#33264a");
  ctx.fillStyle = haze;
  ctx.fillRect(0, H * 0.42, W, H * 0.58);
  const zStart = Math.floor((f.z + 30) / 70) * 70;
  const rows = [];
  for (let z = zStart; z < f.z + 3400; z += 70) rows.push(z);
  const xStep = 95;
  // Far to near so nearer ridges paint over farther ones.
  for (let r = rows.length - 2; r >= 0; r--) {
    const z0 = rows[r];
    const z1 = rows[r + 1];
    const c0 = valleyCenter(z0);
    const xFrom = Math.floor((c0 - 1500) / xStep) * xStep;
    for (let x = xFrom; x < c0 + 1500; x += xStep) {
      const h00 = terrainHeight(x, z0);
      const h10 = terrainHeight(x + xStep, z0);
      const h11 = terrainHeight(x + xStep, z1);
      const h01 = terrainHeight(x, z1);
      const pts = [
        project(x, h00, z0),
        project(x + xStep, h10, z0),
        project(x + xStep, h11, z1),
        project(x, h01, z1),
      ];
      if (pts.some((p) => !p)) continue;
      const hAvg = (h00 + h10 + h11 + h01) / 4;
      // Simple slope shading: west faces catch the sunset.
      const shade = Math.max(-26, Math.min(30, (h00 - h10) * 0.55));
      ctx.save();
      poly(ctx, pts, terrainColor(x + xStep / 2, z0 + 35, hAvg));
      if (shade !== 0) {
        ctx.globalAlpha = Math.abs(shade) / 230;
        poly(ctx, pts, shade > 0 ? "#ffd9a0" : "#1c1430");
      }
      ctx.restore();
    }
  }
}

// A ribbon along the valley floor (fields + river) drawn over the
// terrain grid: it fills the near ground under the camera that the
// grid's quads, clipped at the camera plane, would leave empty.
function drawValleyFloor(ctx, f, project) {
  const zStart = Math.floor((f.z - 60) / 90) * 90;
  for (let z = zStart + 3200; z >= zStart; z -= 90) {
    const c0 = valleyCenter(z);
    const c1 = valleyCenter(z + 90);
    const y0 = terrainHeight(c0, z) + 3;
    const y1 = terrainHeight(c1, z + 90) + 3;
    poly(ctx, [
      project(c0 - 250, y0 + 26, z),
      project(c0 + 250, y0 + 26, z),
      project(c1 + 250, y1 + 26, z + 90),
      project(c1 - 250, y1 + 26, z + 90),
    ], Math.floor(z / 90) % 2 === 0 ? "#54683a" : "#4c6136");
    if (z < 4500) {
      poly(ctx, [
        project(c0 - 44, y0 + 5, z),
        project(c0 + 44, y0 + 5, z),
        project(c1 + 44, y1 + 5, z + 90),
        project(c1 - 44, y1 + 5, z + 90),
      ], "#2f7d94");
      poly(ctx, [
        project(c0 - 14, y0 + 6, z),
        project(c0 + 6, y0 + 6, z),
        project(c1 + 6, y1 + 6, z + 90),
        project(c1 - 14, y1 + 6, z + 90),
      ], "rgba(255,190,120,.5)");
    }
  }
}

function drawPines(ctx, f, project) {
  for (const pine of pinesNear(f.z - 60, f.z + 1250)) {
    const base = project(pine.x, pine.y, pine.z);
    if (!base || base.depth > 1250 || base.depth < 110) continue;
    const h = 30 * pine.s * base.scale;
    if (h < 3) continue;
    const w = h * 0.34;
    ctx.fillStyle = "#23402c";
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h);
    ctx.lineTo(base.x - w, base.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,190,120,.35)";
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h);
    ctx.lineTo(base.x, base.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawVillage(ctx, f, project) {
  if (f.z < 500 || f.z > 5000) return;
  for (const house of villageHouses()) {
    if (house.z < f.z - 80 || house.z > f.z + 1900) continue;
    const p = project(house.x, house.y, house.z);
    if (!p) continue;
    const w = house.w * p.scale;
    const h = w * 0.72;
    if (w < 4) continue;
    ctx.fillStyle = "#e6d7bd";
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.fillStyle = "#7a3b3b";
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - h);
    ctx.lineTo(p.x, p.y - h * 1.55);
    ctx.lineTo(p.x + w * 0.62, p.y - h);
    ctx.closePath();
    ctx.fill();
    if (house.lit) {
      // Window glow spilling onto the dusk, plus chimney smoke.
      const glow = ctx.createRadialGradient(p.x, p.y - h * 0.45, 2, p.x, p.y - h * 0.45, w * 0.85);
      glow.addColorStop(0, "rgba(255,205,110,.5)");
      glow.addColorStop(1, "rgba(255,205,110,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y - h * 0.45, w * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd977";
      ctx.fillRect(p.x - w * 0.28, p.y - h * 0.62, w * 0.2, h * 0.3);
      ctx.fillRect(p.x + w * 0.1, p.y - h * 0.62, w * 0.2, h * 0.3);
      ctx.fillStyle = "rgba(245,235,225,.4)";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(p.x + w * 0.3 + i * w * 0.12, p.y - h * 1.62 - i * h * 0.34,
          w * (0.1 + i * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawClouds(ctx, f, project) {
  for (const cloud of cloudsNear(f.z - 100, f.z + 1900)) {
    const p = project(cloud.x, cloud.y, cloud.z);
    if (!p) continue;
    const w = cloud.s * p.scale;
    if (w < 24 || w > 430 || p.depth < 300) continue;
    // Warm sunlit rim on top, cooler shadowed belly below.
    ctx.fillStyle = "rgba(255,190,140,.42)";
    for (const [ox, oy, s] of [[0, -0.06, 1], [-0.45, 0.06, 0.7], [0.45, 0.04, 0.75], [0.1, -0.24, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, w * 0.52 * s, w * 0.17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,205,190,.34)";
    for (const [ox, oy, s] of [[0, 0, 1], [-0.45, 0.12, 0.7], [0.45, 0.1, 0.75], [0.1, -0.18, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, w * 0.52 * s, w * 0.17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, f, project, t) {
  // Dashed golden guide line threading the rings still ahead, so the
  // course reads as one line to fly, not floating circles.
  const ahead = f.rings.filter((r) => !r.taken && !r.missed && r.z > f.z - 40 && r.z < f.z + 2100);
  if (ahead.length > 1) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,214,110,.5)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 12]);
    ctx.lineDashOffset = -t * 46;
    ctx.beginPath();
    let started = false;
    for (const ring of ahead) {
      const p = project(ring.x, ring.y, ring.z);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; }
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }
  for (const ring of f.rings) {
    if (ring.z < f.z - 40 || ring.z > f.z + 1600) continue;
    const centre = project(ring.x, ring.y, ring.z);
    if (!centre) continue;
    // A ring just threaded would fill the frame; let it go.
    if ((ring.taken || ring.missed) && centre.depth < 300) continue;
    const isNext = !ring.taken && !ring.missed &&
      f.rings.every((r) => r.index >= ring.index || r.taken || r.missed);
    const rPx = ring.radius * centre.scale;
    // Beacon pillar so the next ring reads from far away.
    if (isNext) {
      const foot = project(ring.x, terrainHeight(ring.x, ring.z), ring.z);
      if (foot) {
        const beam = ctx.createLinearGradient(0, centre.y, 0, foot.y);
        beam.addColorStop(0, "rgba(255,205,90,.5)");
        beam.addColorStop(1, "rgba(255,205,90,0)");
        ctx.fillStyle = beam;
        ctx.fillRect(centre.x - Math.max(2, rPx * 0.06), centre.y, Math.max(4, rPx * 0.12), foot.y - centre.y);
      }
    }
    if (isNext) {
      const halo = ctx.createRadialGradient(centre.x, centre.y, rPx * 0.7, centre.x, centre.y, rPx * 1.55);
      halo.addColorStop(0, "rgba(255,205,90,0)");
      halo.addColorStop(0.72, "rgba(255,205,90,.34)");
      halo.addColorStop(1, "rgba(255,205,90,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(centre.x, centre.y, rPx * 1.55, 0, Math.PI * 2);
      ctx.fill();
      // Sparkles orbiting the next ring.
      ctx.fillStyle = "rgba(255,240,190,.95)";
      for (let i = 0; i < 6; i++) {
        const a = t * 2.2 + (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(centre.x + Math.cos(a) * rPx, centre.y + Math.sin(a) * rPx, Math.max(1.6, rPx * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, Math.max(3, rPx), 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2.5, rPx * 0.13);
    ctx.strokeStyle = ring.taken ? "rgba(140,255,190,.55)"
      : ring.missed ? "rgba(200,120,120,.4)"
      : isNext ? `rgba(255,${205 + Math.round(Math.sin(t * 5) * 30)},80,.98)`
      : "rgba(255,190,90,.75)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, Math.max(2, rPx * 0.86), 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1, rPx * 0.035);
    ctx.strokeStyle = "rgba(255,244,200,.8)";
    ctx.stroke();
    if (isNext && rPx > 16) {
      // Number badge riding the top of the ring, chevrons pointing in.
      const badgeR = Math.min(19, Math.max(11, rPx * 0.22));
      ctx.beginPath();
      ctx.arc(centre.x, centre.y - rPx, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = "#3a2410";
      ctx.fill();
      ctx.strokeStyle = "#ffd977";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#fff3cf";
      ctx.font = `700 ${badgeR * 1.05}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(ring.index + 1), centre.x, centre.y - rPx + 1);
      ctx.textBaseline = "alphabetic";
      ctx.strokeStyle = "rgba(255,217,119,.9)";
      ctx.lineWidth = Math.max(2.5, rPx * 0.05);
      ctx.lineCap = "round";
      for (const side of [-1, 1]) {
        const ax = centre.x + side * rPx * 1.28;
        ctx.beginPath();
        ctx.moveTo(ax + side * rPx * 0.16, centre.y - rPx * 0.2);
        ctx.lineTo(ax, centre.y);
        ctx.lineTo(ax + side * rPx * 0.16, centre.y + rPx * 0.2);
        ctx.stroke();
      }
    }
  }
}

function drawRunway(ctx, f, project, t) {
  if (f.z < 3300) return;
  const zNear = RUNWAY.z - RUNWAY.length / 2;
  const zFar = RUNWAY.z + RUNWAY.length / 2;
  const y = RUNWAY.y + 1.5;
  poly(ctx, [
    project(RUNWAY.x - RUNWAY.halfWidth, y, zNear),
    project(RUNWAY.x + RUNWAY.halfWidth, y, zNear),
    project(RUNWAY.x + RUNWAY.halfWidth, y, zFar),
    project(RUNWAY.x - RUNWAY.halfWidth, y, zFar),
  ], "#3c3f4a");
  // Centreline dashes and threshold bars.
  for (let z = zNear + 26; z < zFar - 20; z += 52) {
    poly(ctx, [
      project(RUNWAY.x - 2.4, y + 0.4, z),
      project(RUNWAY.x + 2.4, y + 0.4, z),
      project(RUNWAY.x + 2.4, y + 0.4, z + 26),
      project(RUNWAY.x - 2.4, y + 0.4, z + 26),
    ], "#f4ecd8");
  }
  for (const side of [-1, 1]) {
    poly(ctx, [
      project(RUNWAY.x + side * RUNWAY.halfWidth - 2, y + 0.4, zNear + 8),
      project(RUNWAY.x + side * RUNWAY.halfWidth + 2, y + 0.4, zNear + 8),
      project(RUNWAY.x + side * RUNWAY.halfWidth + 2, y + 0.4, zNear + 60),
      project(RUNWAY.x + side * RUNWAY.halfWidth - 2, y + 0.4, zNear + 60),
    ], "#ffd977");
  }
  // Edge lights, alternating as they chase toward the threshold.
  for (let i = 0; i <= 10; i++) {
    const z = zNear + (i / 10) * RUNWAY.length;
    for (const side of [-1, 1]) {
      const p = project(RUNWAY.x + side * (RUNWAY.halfWidth + 7), y + 2, z);
      if (!p) continue;
      const on = Math.floor(t * 2 + i) % 2 === 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, 2.6 * p.scale), 0, Math.PI * 2);
      ctx.fillStyle = on ? "#ffe9a8" : "#c98f4e";
      ctx.fill();
    }
  }
  // Tower and hangar beside the strip.
  const tower = project(RUNWAY.x + 105, RUNWAY.y, RUNWAY.z - 60);
  if (tower) {
    const s = tower.scale;
    ctx.fillStyle = "#d9c9a8";
    ctx.fillRect(tower.x - 9 * s, tower.y - 74 * s, 18 * s, 74 * s);
    ctx.fillStyle = "#2e4a5a";
    ctx.fillRect(tower.x - 15 * s, tower.y - 96 * s, 30 * s, 24 * s);
    ctx.fillStyle = "#ffd977";
    ctx.fillRect(tower.x - 12 * s, tower.y - 90 * s, 24 * s, 10 * s);
    ctx.fillStyle = "#7a3b3b";
    ctx.beginPath();
    ctx.moveTo(tower.x - 18 * s, tower.y - 96 * s);
    ctx.lineTo(tower.x, tower.y - 112 * s);
    ctx.lineTo(tower.x + 18 * s, tower.y - 96 * s);
    ctx.closePath();
    ctx.fill();
  }
}

// The mail biplane from the chase view: two cream wings with red tips,
// struts, a striped tail, spinning prop blur, pilot and mail sacks.
export function drawPlane(ctx, f, t) {
  const shakeX = f.shake > 0 ? Math.sin(t * 70) * 7 * f.shake : 0;
  const shakeY = f.shake > 0 ? Math.cos(t * 63) * 5 * f.shake : 0;
  const cx = W / 2 + shakeX;
  const cy = H * 0.665 + shakeY - f.pitch * 60;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.roll * 0.82);
  const s = 0.94;

  // Exhaust puffs trailing from the engine.
  ctx.fillStyle = "rgba(240,230,220,.28)";
  for (let i = 0; i < 5; i++) {
    const px = -34 * s - i * 15;
    const py = 26 * s + Math.sin(t * 9 + i * 1.7) * 4 + i * 3;
    ctx.beginPath();
    ctx.arc(px, py, (5 + i * 2.6) * s, 0, Math.PI * 2);
    ctx.fill();
  }

  const wing = (y, half, chord, color) => {
    ctx.beginPath();
    ctx.moveTo(-half, y);
    ctx.quadraticCurveTo(-half * 0.55, y - chord * 0.7, 0, y - chord * 0.55);
    ctx.quadraticCurveTo(half * 0.55, y - chord * 0.7, half, y);
    ctx.quadraticCurveTo(half * 0.55, y + chord, 0, y + chord * 0.9);
    ctx.quadraticCurveTo(-half * 0.55, y + chord, -half, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "rgba(90,50,30,.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  // Lower wing, then fuselage, then upper wing on its struts.
  wing(34 * s, 168 * s, 30 * s, "#e8d9b0");
  ctx.fillStyle = "#b8412f";
  ctx.fillRect(-168 * s, 22 * s, 34 * s, 24 * s);
  ctx.fillRect(134 * s, 22 * s, 34 * s, 24 * s);

  const body = ctx.createLinearGradient(0, -46 * s, 0, 52 * s);
  body.addColorStop(0, "#d8543c");
  body.addColorStop(0.55, "#b8412f");
  body.addColorStop(1, "#8c2f22");
  ctx.beginPath();
  ctx.ellipse(0, 4 * s, 35 * s, 56 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,26,18,.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cream cheatline and roundel.
  ctx.fillStyle = "#f2e3bc";
  ctx.fillRect(-35 * s, 16 * s, 70 * s, 9 * s);
  ctx.beginPath();
  ctx.arc(0, 38 * s, 11 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#f7f0da";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 38 * s, 6.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#2e6b8a";
  ctx.fill();

  // Tailplane and striped fin, nearest the camera.
  wing(66 * s, 84 * s, 20 * s, "#e8d9b0");
  ctx.beginPath();
  ctx.moveTo(-7 * s, 78 * s);
  ctx.lineTo(0, 26 * s);
  ctx.lineTo(9 * s, 78 * s);
  ctx.closePath();
  ctx.fillStyle = "#b8412f";
  ctx.fill();
  ctx.fillStyle = "#f2e3bc";
  ctx.fillRect(-4.5 * s, 52 * s, 9 * s, 7 * s);

  // Struts between the wings.
  ctx.strokeStyle = "#6e4a2f";
  ctx.lineWidth = 4.5 * s;
  for (const side of [-1, 1]) {
    for (const off of [58, 118]) {
      ctx.beginPath();
      ctx.moveTo(side * off * s, -6 * s);
      ctx.lineTo(side * (off - 8) * s, 34 * s);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(side * 16 * s, -34 * s);
    ctx.lineTo(side * 44 * s, 30 * s);
    ctx.stroke();
  }

  // Upper wing with aileron lines and navigation lights.
  wing(-16 * s, 196 * s, 34 * s, "#f0dfb4");
  ctx.fillStyle = "#b8412f";
  ctx.fillRect(-196 * s, -28 * s, 40 * s, 27 * s);
  ctx.fillRect(156 * s, -28 * s, 40 * s, 27 * s);
  ctx.strokeStyle = "rgba(90,50,30,.5)";
  ctx.lineWidth = 1.6;
  for (const x of [-120, -70, 70, 120]) {
    ctx.beginPath();
    ctx.moveTo(x * s, -30 * s);
    ctx.lineTo(x * s, 6 * s);
    ctx.stroke();
  }
  // Sunset rim light along the upper wing's leading edge.
  ctx.strokeStyle = "rgba(255,205,130,.85)";
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(-196 * s, -16 * s);
  ctx.quadraticCurveTo(-108 * s, -40 * s, 0, -34 * s);
  ctx.quadraticCurveTo(108 * s, -40 * s, 196 * s, -16 * s);
  ctx.stroke();
  const blink = Math.sin(t * 6) > 0.2;
  ctx.beginPath();
  ctx.arc(-198 * s, -14 * s, 6 * s, 0, Math.PI * 2);
  ctx.fillStyle = blink ? "#ff5a4e" : "#8c2f22";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(198 * s, -14 * s, 6 * s, 0, Math.PI * 2);
  ctx.fillStyle = blink ? "#5aff8a" : "#1f6b3a";
  ctx.fill();

  // Cockpit: pilot with scarf, mail sacks behind.
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 21 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#3a2a20";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -12 * s, 11.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#e8b48c";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -16 * s, 11.5 * s, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#5a3d26";
  ctx.fill();
  ctx.strokeStyle = "#f2e3bc";
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(6 * s, -4 * s);
  ctx.quadraticCurveTo(30 * s, 4 * s + Math.sin(t * 11) * 4, 46 * s, -2 * s + Math.sin(t * 13) * 5);
  ctx.stroke();
  ctx.fillStyle = "#c9a86a";
  ctx.beginPath();
  ctx.ellipse(-17 * s, 12 * s, 11 * s, 8 * s, 0.4, 0, Math.PI * 2);
  ctx.ellipse(17 * s, 12 * s, 11 * s, 8 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Propeller blur at the nose, ahead of everything.
  ctx.save();
  ctx.translate(0, -52 * s);
  ctx.beginPath();
  ctx.ellipse(0, 0, 58 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(60,40,30,.30)";
  ctx.fill();
  ctx.rotate(f.propAngle);
  ctx.fillStyle = "rgba(80,52,34,.75)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 57 * s, 6.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, -52 * s, 8 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#f2e3bc";
  ctx.fill();

  // Fixed landing gear with spats.
  ctx.strokeStyle = "#4a3423";
  ctx.lineWidth = 5 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 18 * s, 44 * s);
    ctx.lineTo(side * 44 * s, 76 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 47 * s, 80 * s, 13 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#8c2f22";
    ctx.fill();
  }
  ctx.restore();
}

// Speed streaks at the frame edges: the air itself rushing past,
// stronger with throttle, so a still frame still feels fast.
function drawWindStreaks(ctx, f, t) {
  const strength = Math.min(1, Math.max(0, (f.speed - 55) / 70));
  if (strength <= 0.05) return;
  ctx.save();
  ctx.strokeStyle = `rgba(255,240,215,${0.08 + strength * 0.16})`;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const seed = i * 61.7;
    const side = i % 2 === 0 ? -1 : 1;
    const phase = ((seed + t * (320 + strength * 420)) % 560) / 560;
    const x = W / 2 + side * (190 + phase * 430 + (i % 5) * 26);
    const y = 120 + ((seed * 7) % 430) + phase * 60;
    const len = 26 + phase * 74 * strength;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * len, y + len * 0.14);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawScene(ctx, f, t) {
  drawSky(ctx, f, t);
  const project = makeCamera(f);
  drawTerrain(ctx, f, project);
  drawValleyFloor(ctx, f, project);
  drawVillage(ctx, f, project);
  drawPines(ctx, f, project);
  drawRunway(ctx, f, project, t);
  drawRings(ctx, f, project, t);
  drawClouds(ctx, f, project);
  drawWindStreaks(ctx, f, t);
  drawPlane(ctx, f, t);
}
