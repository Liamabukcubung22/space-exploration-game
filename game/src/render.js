// Starlight Prospector — everything drawn on the canvas.
// One job: paint the star system (sun, planets, station, belt,
// sites, ship, particles, scan rings, labels) from the game state.

import { distance } from './random.js';

export function createStarfield(seed, count, radius) {
  let s = seed;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    const angle = next() * Math.PI * 2;
    const r = Math.sqrt(next()) * radius;
    stars.push({
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      size: 0.6 + next() * 1.8,
      twinkle: next() * Math.PI * 2,
      tint: next() < 0.7 ? '#ffffff' : next() < 0.5 ? '#bcd6ff' : '#ffe6b8',
    });
  }
  return stars;
}

export function createNebulae(seed) {
  let s = seed + 77;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const blobs = [];
  const hues = [222, 265, 190, 320];
  for (let i = 0; i < 7; i += 1) {
    const angle = next() * Math.PI * 2;
    const r = 700 + next() * 2200;
    blobs.push({
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      radius: 420 + next() * 620,
      hue: hues[i % hues.length],
      alpha: 0.05 + next() * 0.05,
    });
  }
  return blobs;
}

export function worldToScreen(view, x, y) {
  return {
    x: (x - view.camX) * view.zoom + view.w / 2,
    y: (y - view.camY) * view.zoom + view.h / 2,
  };
}

export function drawScene(ctx, view, system, ship, fx, time) {
  const { w, h } = view;
  // Deep space backdrop.
  const bg = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#0a1226');
  bg.addColorStop(0.55, '#060a18');
  bg.addColorStop(1, '#03040a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Nebulae, slow parallax.
  for (const neb of fx.nebulae) {
    const p = worldToScreen(view, neb.x * 0.92, neb.y * 0.92);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, neb.radius * view.zoom);
    g.addColorStop(0, `hsla(${neb.hue}, 70%, 55%, ${neb.alpha})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - neb.radius, p.y - neb.radius, neb.radius * 2, neb.radius * 2);
  }

  // Stars, twinkling.
  for (const star of fx.stars) {
    const p = worldToScreen(view, star.x, star.y);
    if (p.x < -4 || p.x > w + 4 || p.y < -4 || p.y > h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.tint;
    ctx.fillRect(p.x, p.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  // Orbit guides.
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.10)';
  ctx.lineWidth = 1;
  for (const planet of system.planets) {
    const c = worldToScreen(view, 0, 0);
    ctx.beginPath();
    ctx.arc(c.x, c.y, planet.orbit * view.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawSun(ctx, view, system.sun, time);
  drawStation(ctx, view, system.station, time);
  for (const site of system.sites) drawSite(ctx, view, site, time);
  for (const planet of system.planets) drawPlanet(ctx, view, planet);
  for (const rock of system.asteroids) drawAsteroid(ctx, view, rock);
  drawScanRings(ctx, view, fx.scanRings);
  drawParticles(ctx, view, fx.particles);
  drawNavLine(ctx, view, ship);
  drawShip(ctx, view, ship, time);
  drawLabels(ctx, view, system, ship);
  drawEdgeMarkers(ctx, view, system, ship);
}

function drawSun(ctx, view, sun, time) {
  const p = worldToScreen(view, sun.x, sun.y);
  const r = sun.radius * view.zoom;
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 160, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - r * 3.2, p.y - r * 3.2, r * 6.4, r * 6.4);
  const body = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
  body.addColorStop(0, '#fff7d6');
  body.addColorStop(0.5, '#ffd166');
  body.addColorStop(1, '#ff7b2f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Solar shimmer.
  ctx.strokeStyle = 'rgba(255, 240, 180, 0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    const a = time * 0.4 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (1.04 + 0.03 * Math.sin(time * 2 + i)), a, a + 0.5);
    ctx.stroke();
  }
  label(ctx, p.x, p.y + r + 18, 'HELIOS PRIME', '#ffd166');
}

function drawStation(ctx, view, station, time) {
  const p = worldToScreen(view, station.x, station.y);
  const r = station.radius * view.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#9fc4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#dfeaff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(125, 255, 168, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(p.x + r * 0.8, p.y - r * 0.8, 3, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, p.x, p.y + r + 18, 'HAVEN STATION', '#7dffa8');
}

function drawSite(ctx, view, site, time) {
  const p = worldToScreen(view, site.x, site.y);
  if (p.x < -60 || p.x > view.w + 60 || p.y < -60 || p.y > view.h + 60) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = site.found ? 'rgba(125, 255, 168, 0.9)' : `rgba(255, 209, 102, ${0.5 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  const s = site.radius * view.zoom * (site.found ? 0.8 : 1);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.fillStyle = site.found ? '#7dffa8' : '#ffd166';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
  ctx.fill();
  if (site.scanned || site.found) {
    label(ctx, p.x, p.y + 26, site.name.toUpperCase(), site.found ? '#7dffa8' : '#ffd166');
  } else {
    label(ctx, p.x, p.y + 26, 'UNCHARTED SIGNAL', '#8fa8cc');
  }
}

function drawPlanet(ctx, view, planet) {
  const p = worldToScreen(view, planet.x, planet.y);
  const r = planet.radius * view.zoom;
  if (p.x < -r - 90 || p.x > view.w + r + 90 || p.y < -r - 90 || p.y > view.h + r + 90) return;
  const [c1, c2, c3] = planet.colours;
  if (planet.ringed) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.45)';
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, c3);
  g.addColorStop(0.55, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Night side.
  const shade = ctx.createRadialGradient(p.x + r * 0.5, p.y + r * 0.5, r * 0.2, p.x, p.y, r * 1.05);
  shade.addColorStop(0, 'rgba(0, 0, 10, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 10, 0.45)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Craters / surface marks.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (const crater of planet.craters) {
    ctx.beginPath();
    ctx.arc(p.x + crater.dx * r, p.y + crater.dy * r, crater.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Relic glint.
  if (planet.relic && planet.scanned) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('\u2726', p.x, p.y - r - 8);
  }
  if (planet.depleted) {
    ctx.strokeStyle = 'rgba(255, 93, 93, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAsteroid(ctx, view, rock) {
  const p = worldToScreen(view, rock.x, rock.y);
  const r = rock.radius * view.zoom;
  if (p.x < -40 || p.x > view.w + 40 || p.y < -40 || p.y > view.h + 40) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#6b6258';
  ctx.strokeStyle = '#3d382f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < rock.verts.length; i += 1) {
    const a = (i / rock.verts.length) * Math.PI * 2;
    const rr = r * rock.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawScanRings(ctx, view, rings) {
  for (const ring of rings) {
    const p = worldToScreen(view, ring.x, ring.y);
    const progress = Math.min(1, Math.max(0, 1 - ring.life / ring.maxLife));
    const r = ring.maxRadius * progress * view.zoom;
    if (r <= 0) continue;
    ctx.strokeStyle = `rgba(110, 231, 255, ${0.75 * (1 - progress)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(110, 231, 255, ${0.35 * (1 - progress)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, view, particles) {
  for (const pt of particles) {
    const p = worldToScreen(view, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pt.size * view.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNavLine(ctx, view, ship) {
  if (!ship.navTarget) return;
  const from = worldToScreen(view, ship.x, ship.y);
  const to = worldToScreen(view, ship.navTarget.x, ship.navTarget.y);
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(to.x, to.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x - 16, to.y);
  ctx.lineTo(to.x + 16, to.y);
  ctx.moveTo(to.x, to.y - 16);
  ctx.lineTo(to.x, to.y + 16);
  ctx.stroke();
}

function drawShip(ctx, view, ship, time) {
  const p = worldToScreen(view, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.heading);
  // Engine flame.
  if (ship.thrusting) {
    const flick = 0.75 + 0.25 * Math.sin(time * 42);
    const flame = 26 * flick * view.zoom;
    const grad = ctx.createLinearGradient(0, 0, -flame, 0);
    grad.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 140, 60, 0.7)');
    grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10 * view.zoom, -5 * view.zoom);
    ctx.lineTo(-flame, 0);
    ctx.lineTo(-10 * view.zoom, 5 * view.zoom);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept dart silhouette.
  const s = view.zoom;
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#5d7ea6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18 * s, 0);
  ctx.lineTo(-10 * s, -11 * s);
  ctx.lineTo(-5 * s, 0);
  ctx.lineTo(-10 * s, 11 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Canopy + stripe.
  ctx.fillStyle = '#6ee7ff';
  ctx.beginPath();
  ctx.arc(6 * s, 0, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-8 * s, -1.5 * s, 12 * s, 3 * s);
  ctx.restore();
  // Damage flash ring.
  if (ship.invulnerable > 0) {
    ctx.strokeStyle = `rgba(255, 93, 93, ${0.35 + 0.35 * Math.sin(time * 18)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26 * view.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  label(ctx, p.x, p.y + 34, 'SS KESTREL', '#dfeaff');
}

function drawLabels(ctx, view, system, ship) {
  for (const planet of system.planets) {
    const p = worldToScreen(view, planet.x, planet.y);
    const r = planet.radius * view.zoom;
    if (p.x < -120 || p.x > view.w + 120 || p.y < -120 || p.y > view.h + 120) continue;
    const d = Math.round(distance(ship.x, ship.y, planet.x, planet.y));
    if (planet.scanned) {
      const oreText = planet.depleted ? 'DEPLETED' : `ORE ${planet.ore}`;
      label(ctx, p.x, p.y + r + 18, `${planet.name.toUpperCase()} · ${planet.label.toUpperCase()}`, '#dfeaff');
      label(ctx, p.x, p.y + r + 34, `${oreText} · ${d} km`, planet.depleted ? '#ff5d5d' : '#8fa8cc');
    } else {
      label(ctx, p.x, p.y + r + 18, 'UNCHARTED WORLD', '#8fa8cc');
      label(ctx, p.x, p.y + r + 34, `SCAN TO REVEAL · ${d} km`, '#5d7396');
    }
  }
}

function drawEdgeMarkers(ctx, view, system, ship) {
  const margin = 26;
  const targets = [];
  for (const planet of system.planets) {
    if (!planet.scanned) targets.push({ x: planet.x, y: planet.y, colour: '#8fa8cc', text: '?' });
  }
  targets.push({ x: system.station.x, y: system.station.y, colour: '#7dffa8', text: 'H' });
  for (const t of targets) {
    const p = worldToScreen(view, t.x, t.y);
    if (p.x > 0 && p.x < view.w && p.y > 0 && p.y < view.h) continue;
    const cx = Math.max(margin, Math.min(view.w - margin, p.x));
    const cy = Math.max(margin, Math.min(view.h - margin, p.y));
    ctx.fillStyle = t.colour;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a1226';
    ctx.fillText(t.text, cx, cy + 0.5);
  }
}

function label(ctx, x, y, text, colour) {
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(3, 6, 14, 0.65)';
  const w = ctx.measureText(text).width + 10;
  ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y + 0.5);
}
