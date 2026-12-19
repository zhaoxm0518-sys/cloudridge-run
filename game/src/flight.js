// flight.js — the biplane: throttle, pitch, banked turns, stall,
// fuel and hull, ring scoring with combos, terrain strikes and the
// summit landing. Pure state updates; render.js only draws this.

import { RUNWAY, terrainHeight, valleyCenter } from "./world.js";

export function newFlight(mission, rings) {
  return {
    mission,
    rings,
    x: valleyCenter(0),
    y: 300,
    z: -40,
    yaw: 0,          // radians, 0 = north (+z), + = east
    pitch: 0,        // radians, + = nose up
    roll: 0,         // radians, + = banked right
    speed: 62,       // knots-ish units
    throttle: 0.62,
    fuel: mission.fuel,
    hull: 100,
    score: 0,
    combo: 0,
    comboTimer: 0,
    ringsTaken: 0,
    time: 0,
    message: "",
    messageTimer: 0,
    outcome: null,   // null | "landed" | "crashed" | "ditched"
    rating: "",
    propAngle: 0,
    shake: 0,
    stallWarned: false,
  };
}

export function headingDeg(f) {
  const deg = Math.round(((f.yaw * 180) / Math.PI) % 360);
  return (deg + 360) % 360;
}

export function altitudeFt(f) {
  return Math.max(0, Math.round((f.y - terrainHeight(f.x, f.z)) * 3.2));
}

function say(f, text) {
  f.message = text;
  f.messageTimer = 2.6;
}

// input: {pitch:-1..1, roll:-1..1, boost, brake}
export function stepFlight(f, input, dt) {
  if (f.outcome) return;
  f.time += dt;
  f.propAngle += dt * (14 + f.throttle * 46);
  if (f.messageTimer > 0) f.messageTimer -= dt;
  if (f.comboTimer > 0) {
    f.comboTimer -= dt;
    if (f.comboTimer <= 0) f.combo = 0;
  }
  if (f.shake > 0) f.shake = Math.max(0, f.shake - dt * 2.2);

  // Throttle: boost feeds the engine, brake chops it; fuel is the clock.
  if (input.boost && f.fuel > 0) f.throttle = Math.min(1, f.throttle + dt * 0.9);
  else if (input.brake) f.throttle = Math.max(0.12, f.throttle - dt * 1.4);
  else f.throttle += (0.62 - f.throttle) * Math.min(1, dt * 0.5);
  if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - dt * (0.55 + f.throttle * 1.5));
  const power = f.fuel > 0 ? f.throttle : 0;

  // Pitch and roll answer at every speed, but a slow wing stalls.
  const authority = Math.min(1, Math.max(0.35, f.speed / 70));
  f.pitch += input.pitch * dt * 0.85 * authority;
  f.pitch = Math.max(-0.55, Math.min(0.5, f.pitch));
  if (input.pitch === 0) f.pitch += (0 - f.pitch) * Math.min(1, dt * 0.7);
  const targetRoll = input.roll * 0.95;
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 4.5);
  f.yaw += Math.sin(f.roll) * dt * 0.62 * authority;
  f.yaw = Math.max(-1.15, Math.min(1.15, f.yaw));

  // Speed: engine pushes, climbing bleeds, diving feeds.
  const targetSpeed = 34 + power * 96 - Math.sin(f.pitch) * 46;
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 0.55);
  const stalling = f.speed < 44;
  if (stalling && !f.stallWarned) {
    say(f, "STALL — nose down, add power!");
    f.stallWarned = true;
  }
  if (!stalling) f.stallWarned = false;

  // Crosswind gusts shove the airframe sideways in the narrows.
  const gust = f.mission.wind * Math.sin(f.time * 0.9 + f.z * 0.002) * 14;

  const prevZ = f.z;
  const v = f.speed * 2.35; // world units per second
  f.x += (Math.sin(f.yaw) * Math.cos(f.pitch) * v + gust) * dt;
  f.y += Math.sin(f.pitch) * v * dt - (stalling ? 26 * dt : 0);
  f.z += Math.cos(f.yaw) * Math.cos(f.pitch) * v * dt;
  f.y = Math.min(f.y, 980);

  // Rings: crossing a ring's plane inside its hoop scores; the combo
  // multiplier rewards a clean, unbroken line.
  for (const ring of f.rings) {
    if (ring.taken || ring.missed) continue;
    if (prevZ < ring.z && f.z >= ring.z) {
      const dx = f.x - ring.x;
      const dy = f.y - ring.y;
      if (dx * dx + dy * dy <= ring.radius * ring.radius) {
        ring.taken = true;
        f.ringsTaken += 1;
        f.combo += 1;
        f.comboTimer = 9;
        const gained = f.mission.ringBonus * Math.min(4, f.combo);
        f.score += gained;
        say(f, `Ring ${f.ringsTaken}/12  +${gained}${f.combo > 1 ? `  combo ×${Math.min(4, f.combo)}` : ""}`);
      } else {
        ring.missed = true;
        f.combo = 0;
        say(f, "Ring missed — the mail still rides on");
      }
    }
  }

  // Ground contact: the runway forgives, the mountainside does not.
  const ground = terrainHeight(f.x, f.z);
  const onRunway =
    Math.abs(f.x - RUNWAY.x) < RUNWAY.halfWidth &&
    f.z > RUNWAY.z - RUNWAY.length / 2 &&
    f.z < RUNWAY.z + RUNWAY.length / 2;
  if (f.y <= ground + 5) {
    if (onRunway && f.speed < 96 && Math.abs(f.pitch) < 0.24 && Math.abs(f.roll) < 0.4) {
      land(f);
    } else if (f.speed > 108 || Math.abs(f.pitch) > 0.34) {
      f.outcome = "crashed";
      f.shake = 1;
      say(f, "Down hard in the Cloudridge");
    } else {
      // A scrape: hull pays, the plane bounces back into the air.
      f.hull -= 16;
      f.shake = 0.8;
      f.y = ground + 26;
      f.pitch = Math.max(f.pitch, 0.14);
      f.speed = Math.max(48, f.speed * 0.82);
      say(f, f.hull > 0 ? "Scraped the ridge! Hull " + Math.max(0, Math.round(f.hull)) + "%" : "Airframe gave out");
      if (f.hull <= 0) f.outcome = "crashed";
    }
  }
  if (!f.outcome && f.z > RUNWAY.z + 520) {
    f.outcome = f.fuel > 0 ? "ditched" : "ditched";
    say(f, "Past the summit — the mail goes by mule");
  }
  if (!f.outcome && f.fuel <= 0 && f.speed < 40 && f.y <= ground + 30) {
    f.outcome = "ditched";
    say(f, "Out of fuel over the valley");
  }
}

function land(f) {
  f.outcome = "landed";
  f.y = RUNWAY.y + 5;
  const smooth = f.speed < 74 && Math.abs(f.pitch) < 0.12;
  const landingBonus = smooth ? 600 : 320;
  const fuelBonus = Math.round(f.fuel) * 4;
  const hullBonus = Math.round(Math.max(0, f.hull)) * 3;
  f.score += landingBonus + fuelBonus + hullBonus;
  f.landing = { smooth, landingBonus, fuelBonus, hullBonus };
  f.rating =
    f.ringsTaken >= 11 && smooth ? "S · 云岭王牌" :
    f.ringsTaken >= 9 ? "A · 邮航老手" :
    f.ringsTaken >= 6 ? "B · 可靠邮差" : "C · 邮件送达";
  say(f, smooth ? "Greased it onto the summit strip!" : "Down on the summit — mail delivered");
}

export function nextRing(f) {
  return f.rings.find((r) => !r.taken && !r.missed) || null;
}
