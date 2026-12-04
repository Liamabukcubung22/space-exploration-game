// Starlight Prospector — game loop, rules and HUD.
// One job: own the play state (ship, resources, log, overlays),
// run the loop, and keep the DOM HUD in step with the canvas.

import { CONFIG } from './config.js';
import { generateSystem, nearestPlanet, nearestSite, nearestBody } from './world.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { createStarfield, createNebulae, drawScene, worldToScreen } from './render.js';
import { clamp, distance, angleTo, angleDifference } from './random.js';

const SEED = 'starlight-prospector-v1';

class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.input = new Input(this.canvas);
    this.sounds = new SoundBank();
    this.system = generateSystem(SEED);
    this.stars = createStarfield(1337, 420, CONFIG.worldRadius * 1.4);
    this.nebulae = createNebulae(4242);
    this.state = 'title';
    this.time = 0;
    this.missionTime = 0;
    this.logEntries = [];
    this.scanRings = [];
    this.particles = [];
    this.scanCooldown = 0;
    this.mineAccumulator = 0;
    this.clinkAccumulator = 0;
    this.rescueOffered = false;
    this.endReason = '';
    this.shotMode = new URLSearchParams(window.location.search).get('shot');
    this.ship = this.freshShip();
    this.view = { camX: this.ship.x, camY: this.ship.y, zoom: CONFIG.cameraZoom, w: 0, h: 0 };
    this.bindOverlays();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (this.shotMode) this.applyShotStage(this.shotMode);
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  freshShip() {
    return {
      x: this.system.station.x + 90,
      y: this.system.station.y + 40,
      vx: 0,
      vy: 0,
      heading: -Math.PI / 2,
      fuel: CONFIG.fuelCapacity,
      ore: 0,
      credits: 0,
      hull: CONFIG.hullMax,
      relics: 0,
      thrusting: false,
      invulnerable: 0,
      navTarget: null,
      mining: null,
    };
  }

  bindOverlays() {
    document.getElementById('start-button').addEventListener('click', () => this.startGame());
    document.getElementById('restart-button').addEventListener('click', () => window.location.reload());
    document.getElementById('resume-button').addEventListener('click', () => this.togglePause());
    document.getElementById('sound-toggle').addEventListener('click', (event) => {
      this.sounds.enabled = !this.sounds.enabled;
      event.currentTarget.textContent = this.sounds.enabled ? 'SOUND ON' : 'SOUND OFF';
    });
  }

  resize() {
    const wrap = document.getElementById('game-wrap');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.view.w = wrap.clientWidth;
    this.view.h = wrap.clientHeight;
    this.canvas.width = Math.floor(this.view.w * dpr);
    this.canvas.height = Math.floor(this.view.h * dpr);
    this.canvas.style.width = `${this.view.w}px`;
    this.canvas.style.height = `${this.view.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  startGame() {
    this.sounds.ensure();
    this.sounds.click();
    document.getElementById('title-overlay').classList.add('hidden');
    this.state = 'playing';
    this.addLog('Launched from Haven Station. Charter clock is running.', 'info');
    this.addLog('Scan the dark (Q) — uncharted worlds hide ore and relics.', 'hint');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      document.getElementById('pause-overlay').classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      document.getElementById('pause-overlay').classList.add('hidden');
    }
  }

  endGame(won, reason) {
    this.state = won ? 'won' : 'lost';
    this.endReason = reason;
    this.sounds.setThrust(false);
    if (won) this.sounds.winFanfare();
    else this.sounds.alarm();
    const overlay = document.getElementById('end-overlay');
    document.getElementById('end-title').textContent = won ? 'CHARTER COMPLETE' : 'CHARTER FAILED';
    document.getElementById('end-title').className = won ? 'end-win' : 'end-lose';
    document.getElementById('end-reason').textContent = reason;
    document.getElementById('end-stats').textContent =
      `Credits ${this.ship.credits} · Ore ${this.ship.ore} · Relics ${this.ship.relics}/3 · ` +
      `Time ${this.formatTime(this.missionTime)}`;
    overlay.classList.remove('hidden');
  }

  formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  addLog(text, kind = 'info') {
    const stamp = this.formatTime(this.missionTime);
    this.logEntries.unshift({ stamp, text, kind });
    if (this.logEntries.length > 12) this.logEntries.pop();
    const list = document.getElementById('log-list');
    list.innerHTML = '';
    for (const entry of this.logEntries) {
      const li = document.createElement('li');
      li.className = `log-${entry.kind}`;
      const time = document.createElement('span');
      time.className = 'log-time';
      time.textContent = entry.stamp;
      li.appendChild(time);
      li.appendChild(document.createTextNode(entry.text));
      list.appendChild(li);
    }
    const count = document.getElementById('log-count');
    if (count) count.textContent = `${this.logEntries.length} entries`;
  }

  applyShotStage(shot) {
    document.getElementById('title-overlay').classList.add('hidden');
    this.state = 'playing';
    const ship = this.ship;
    if (shot === '1') {
      // Cover: the Kestrel closing on the first charted world, station behind.
      const planet = this.system.planets[0];
      planet.scanned = true;
      ship.x = planet.x + planet.radius + 150;
      ship.y = planet.y + 60;
      ship.heading = Math.PI * 0.85;
      this.addLog('Launched from Haven Station. Charter clock is running.', 'info');
      this.addLog(`Charted: ${planet.name}, a ${planet.label.toLowerCase()} — ore readings strong.`, 'find');
    } else if (shot === '2') {
      const planet = this.system.planets[1];
      planet.scanned = true;
      planet.visited = true;
      ship.x = planet.x + planet.radius + 70;
      ship.y = planet.y + 20;
      ship.heading = Math.PI;
      ship.fuel = 68;
      ship.ore = 24;
      ship.credits = 350;
      ship.hull = 92;
      ship.relics = 1;
      ship.mining = planet;
      this.scanRings.push({ x: ship.x, y: ship.y, maxRadius: CONFIG.scanRadius, life: 20, maxLife: 30 });
      this.addLog(`Mining ${planet.name} — ore hold 24/60, veins still rich.`, 'find');
      this.addLog(`Relic recovered: the Sable Wren cipher. +${CONFIG.relicBonus} credits.`, 'relic');
      this.addLog('Scan sweep found 3 uncharted worlds beyond the belt.', 'find');
      this.addLog('Sold 18 ore at Haven Station for 216 credits.', 'info');
      this.addLog('Launched from Haven Station. Charter clock is running.', 'info');
    } else {
      const planet = [...this.system.planets].sort((a, b) => b.orbit - a.orbit)[0];
      planet.scanned = true;
      planet.visited = true;
      for (const p of this.system.planets) if (p.orbit < 2400) p.scanned = true;
      ship.x = planet.x + planet.radius + 80;
      ship.y = planet.y - 30;
      ship.heading = Math.PI * 0.85;
      ship.fuel = 41;
      ship.ore = 48;
      ship.credits = 940;
      ship.hull = 87;
      ship.relics = 2;
      this.scanRings.push({ x: ship.x, y: ship.y, maxRadius: CONFIG.scanRadius, life: 20, maxLife: 30 });
      this.addLog(`RELIC 2/3 found on ${planet.name} — the Hollow Signal answers back.`, 'relic');
      this.addLog('Ore hold nearly full (48/60). One more run home pays the charter.', 'find');
      this.addLog('Asteroid graze on the belt crossing — hull 87%, holding.', 'warn');
      this.addLog('Scan sweep found 3 uncharted worlds beyond the belt.', 'find');
      this.addLog('Sold 22 ore at Haven Station for 264 credits.', 'info');
      this.addLog('Mining complete on Vell — veins depleted.', 'find');
      this.addLog('Launched from Haven Station. Charter clock is running.', 'info');
    }
    // Snap the camera onto the staged ship at once (headless/virtual
    // time may run few frames, so easing alone would leave the ship
    // off-centre in a screenshot).
    this.view.camX = ship.x;
    this.view.camY = ship.y;
  }

  frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    if (this.state === 'playing') this.update(dt);
    this.updateFx(dt);
    this.render();
    this.updateHud();
    this.input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  }

  update(dt) {
    const ship = this.ship;
    this.missionTime += dt;
    this.scanCooldown = Math.max(0, this.scanCooldown - dt);
    ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Pause key.
    if (this.input.wasPressed('p', 'escape')) {
      this.togglePause();
      return;
    }

    // Steering.
    const turnLeft = this.input.held('a', 'arrowleft');
    const turnRight = this.input.held('d', 'arrowright');
    if (turnLeft) ship.heading -= CONFIG.turnSpeed * dt;
    if (turnRight) ship.heading += CONFIG.turnSpeed * dt;

    // Mouse click: set an autopilot target (a planet, a site, or open space).
    if (this.input.clicked) {
      const world = this.screenToWorld(this.input.clicked.x, this.input.clicked.y);
      const body = nearestBody(this.system, world.x, world.y);
      if (body.edgeDistance < 140) {
        ship.navTarget = { x: body.body.x, y: body.body.y, label: body.body.name };
        this.addLog(`Autopilot set: ${body.body.name}.`, 'hint');
      } else {
        ship.navTarget = { x: world.x, y: world.y, label: 'waypoint' };
      }
      this.sounds.click();
    }

    // Autopilot: turn toward the target and burn.
    let autopilotThrust = false;
    if (ship.navTarget) {
      const d = distance(ship.x, ship.y, ship.navTarget.x, ship.navTarget.y);
      if (d < 70) {
        ship.navTarget = null;
      } else {
        const want = angleTo(ship.x, ship.y, ship.navTarget.x, ship.navTarget.y);
        const diff = angleDifference(ship.heading, want);
        ship.heading += clamp(diff, -CONFIG.turnSpeed * dt, CONFIG.turnSpeed * dt);
        autopilotThrust = Math.abs(diff) < 0.6;
      }
    }

    // Thrust.
    const wantThrust = this.input.held('w', 'arrowup') || autopilotThrust;
    const braking = this.input.held('s', 'arrowdown');
    ship.thrusting = false;
    if (wantThrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.heading) * CONFIG.thrustAccel * dt;
      ship.vy += Math.sin(ship.heading) * CONFIG.thrustAccel * dt;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
      ship.thrusting = true;
      this.spawnThrustParticles(dt);
    }
    if (braking) {
      ship.vx *= Math.pow(0.25, dt);
      ship.vy *= Math.pow(0.25, dt);
    }
    // Gentle drag and speed cap.
    const dragFactor = Math.pow(1 - CONFIG.drag, dt * 60);
    ship.vx *= dragFactor;
    ship.vy *= dragFactor;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > CONFIG.maxSpeed) {
      ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
      ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Soft world edge: the chart ends, the ship bounces back.
    const r = Math.hypot(ship.x, ship.y);
    if (r > CONFIG.worldRadius) {
      const nx = ship.x / r;
      const ny = ship.y / r;
      ship.x = nx * CONFIG.worldRadius;
      ship.y = ny * CONFIG.worldRadius;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot > 0) {
        ship.vx -= 2 * dot * nx;
        ship.vy -= 2 * dot * ny;
      }
      this.addLog('Edge of the chart — turning back to known space.', 'warn');
    }
    this.sounds.setThrust(ship.thrusting);

    // Sun is hot.
    const sunD = distance(ship.x, ship.y, 0, 0) - CONFIG.sunRadius;
    if (sunD < 40 && ship.invulnerable <= 0) {
      this.damageHull(6, 'Solar flare scorch — hull taking heat damage.');
    }

    // Asteroid collisions.
    for (const rock of this.system.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      const rockOrbit = Math.hypot(rock.x, rock.y);
      if (rockOrbit > 2050 || rockOrbit < 1350) {
        rock.vx *= -1;
        rock.vy *= -1;
      }
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + CONFIG.shipRadius && ship.invulnerable <= 0) {
        this.damageHull(CONFIG.asteroidDamage, 'Asteroid strike — hull breached, ore hold rattled.');
        ship.vx += ((ship.x - rock.x) / d) * 160;
        ship.vy += ((ship.y - rock.y) / d) * 160;
      }
    }

    this.updateProximity(dt);
    this.updateScan(dt);
    this.updateMining(dt);
    this.updateDocking(dt);
    this.updateRescue(dt);

    // Mission clock.
    if (this.missionTime >= CONFIG.missionLimitSeconds) {
      this.endGame(false, 'The 30-minute charter window closed before the quota was met.');
    }
    if (ship.credits >= CONFIG.creditGoal) {
      this.endGame(true, `Quota met with ${this.formatTime(this.missionTime)} to spare — the charter is yours, Prospector.`);
    }
    if (ship.hull <= 0) {
      this.endGame(false, 'Hull integrity zero. The Kestrel is a drifting wreck — rescue crews are on their way.');
    }
  }

  damageHull(amount, message) {
    const ship = this.ship;
    ship.hull = Math.max(0, ship.hull - amount);
    ship.invulnerable = 1.2;
    this.sounds.alarm();
    this.addLog(message, 'warn');
  }

  updateProximity() {
    const ship = this.ship;
    const planetHit = nearestPlanet(this.system, ship.x, ship.y, CONFIG.mineRange + 120);
    const siteHit = nearestSite(this.system, ship.x, ship.y, 160);
    const stationD = distance(ship.x, ship.y, this.system.station.x, this.system.station.y) - this.system.station.radius;
    const prompt = document.getElementById('action-prompt');
    if (stationD < CONFIG.dockRange) {
      prompt.textContent = 'Press F — DOCK at Haven Station: sell ore, refuel, repair';
      prompt.classList.remove('hidden');
      return;
    }
    if (planetHit && !planetHit.planet.depleted) {
      const name = planetHit.planet.scanned ? planetHit.planet.name : 'Uncharted world';
      prompt.textContent = `Hold E — MINE ${name} (${planetHit.planet.ore} ore left)`;
      prompt.classList.remove('hidden');
      return;
    }
    if (siteHit && !siteHit.site.found) {
      prompt.textContent = `Press E — INVESTIGATE ${siteHit.site.scanned ? siteHit.site.name : 'uncharted signal'}`;
      prompt.classList.remove('hidden');
      return;
    }
    prompt.classList.add('hidden');
  }

  updateScan(dt) {
    const ship = this.ship;
    if (this.input.wasPressed('q', ' ') && this.scanCooldown <= 0 && this.state === 'playing') {
      this.scanCooldown = CONFIG.scanCooldownSeconds;
      this.scanRings.push({
        x: ship.x, y: ship.y,
        maxRadius: CONFIG.scanRadius, life: CONFIG.scanRevealSeconds, maxLife: CONFIG.scanRevealSeconds,
      });
      this.sounds.scanPing();
      let found = 0;
      for (const planet of this.system.planets) {
        if (!planet.scanned && distance(ship.x, ship.y, planet.x, planet.y) < CONFIG.scanRadius + planet.radius) {
          planet.scanned = true;
          found += 1;
          this.addLog(`Scan: ${planet.name}, ${planet.label.toLowerCase()} — ${planet.ore} ore on the scopes.`, 'find');
          if (planet.relic) this.addLog(`Scan: relic signature on ${planet.name}! Mine it to recover it.`, 'relic');
        }
      }
      for (const site of this.system.sites) {
        if (!site.scanned && distance(ship.x, ship.y, site.x, site.y) < CONFIG.scanRadius) {
          site.scanned = true;
          found += 1;
          this.addLog(`Scan: signal resolved — ${site.name}.`, 'find');
        }
      }
      if (found > 0) this.sounds.scanFound();
      else this.addLog('Scan sweep: nothing new in range. Fly further out.', 'hint');
    }
    for (const ring of this.scanRings) ring.life -= dt;
    this.scanRings = this.scanRings.filter((ring) => ring.life > 0);
  }

  updateMining(dt) {
    const ship = this.ship;
    const planetHit = nearestPlanet(this.system, ship.x, ship.y, CONFIG.mineRange);
    const siteHit = nearestSite(this.system, ship.x, ship.y, 120);
    ship.mining = null;
    if (siteHit && !siteHit.site.found && this.input.wasPressed('e')) {
      siteHit.site.found = true;
      ship.credits += siteHit.site.bonus;
      this.sounds.discoveryChime();
      this.addLog(`Investigated ${siteHit.site.name} — salvage worth ${siteHit.site.bonus} credits.`, 'find');
      return;
    }
    if (!planetHit || planetHit.planet.depleted) return;
    const planet = planetHit.planet;
    if (!this.input.held('e')) return;
    if (ship.ore >= CONFIG.oreCapacity) {
      if (this.input.wasPressed('e')) this.addLog('Ore hold is full — sell at Haven Station first.', 'warn');
      return;
    }
    ship.mining = planet;
    if (!planet.visited) {
      planet.visited = true;
      planet.scanned = true;
      this.addLog(`First landing on ${planet.name} — ${planet.label.toLowerCase()}, veins mapped.`, 'find');
      if (planet.relic) {
        ship.relics += 1;
        ship.credits += CONFIG.relicBonus;
        this.sounds.discoveryChime();
        this.addLog(`RELIC ${ship.relics}/3 recovered on ${planet.name}! +${CONFIG.relicBonus} credits.`, 'relic');
      }
    }
    this.mineAccumulator += CONFIG.mineRatePerSecond * dt;
    this.clinkAccumulator += dt;
    if (this.clinkAccumulator > 0.35) {
      this.clinkAccumulator = 0;
      this.sounds.mineClink();
    }
    while (this.mineAccumulator >= 1 && planet.ore > 0 && ship.ore < CONFIG.oreCapacity) {
      this.mineAccumulator -= 1;
      planet.ore -= 1;
      ship.ore += 1;
    }
    if (planet.ore <= 0 && !planet.depleted) {
      planet.depleted = true;
      this.addLog(`Mining complete on ${planet.name} — veins depleted.`, 'find');
    }
  }

  updateDocking() {
    const ship = this.ship;
    const stationD = distance(ship.x, ship.y, this.system.station.x, this.system.station.y) - this.system.station.radius;
    if (stationD >= CONFIG.dockRange) return;
    if (!this.input.wasPressed('f')) return;
    const sale = ship.ore * CONFIG.orePrice;
    const fuelNeed = Math.round(CONFIG.fuelCapacity - ship.fuel);
    const fuelCost = fuelNeed * CONFIG.refuelCostPerUnit;
    const hullNeed = Math.round(CONFIG.hullMax - ship.hull);
    const repairCost = hullNeed * CONFIG.repairCostPerHull;
    let credits = ship.credits + sale;
    let note = `Sold ${ship.ore} ore for ${sale} credits.`;
    if (credits >= fuelCost + repairCost) {
      credits -= fuelCost + repairCost;
      ship.fuel = CONFIG.fuelCapacity;
      ship.hull = CONFIG.hullMax;
      note += ` Refuelled (${fuelCost} cr) and repaired (${repairCost} cr).`;
    } else if (credits >= fuelCost) {
      credits -= fuelCost;
      ship.fuel = CONFIG.fuelCapacity;
      note += ` Refuelled (${fuelCost} cr); not enough left for repairs.`;
    } else {
      note += ' Not enough credits to refuel — fly cheap, Prospector.';
    }
    ship.credits = credits;
    ship.ore = 0;
    ship.vx = 0;
    ship.vy = 0;
    this.sounds.dockClunk();
    this.addLog(`Docked at Haven Station. ${note}`, 'info');
  }

  updateRescue() {
    const ship = this.ship;
    const rescue = document.getElementById('rescue-prompt');
    const stationD = distance(ship.x, ship.y, this.system.station.x, this.system.station.y);
    if (ship.fuel <= 0 && stationD > CONFIG.dockRange + 200) {
      rescue.classList.remove('hidden');
      if (this.input.wasPressed('r')) {
        const cost = Math.min(CONFIG.rescueCost, ship.credits);
        ship.credits -= cost;
        ship.fuel = CONFIG.rescueFuel;
        ship.x = this.system.station.x + 90;
        ship.y = this.system.station.y + 40;
        ship.vx = 0;
        ship.vy = 0;
        ship.navTarget = null;
        rescue.classList.add('hidden');
        this.sounds.dockClunk();
        this.addLog(`Rescue tug hauled the Kestrel home (−${cost} credits). Tank topped to ${CONFIG.rescueFuel}.`, 'warn');
      }
    } else {
      rescue.classList.add('hidden');
    }
  }

  updateFx(dt) {
    // Camera eases toward the ship.
    const targetX = this.ship.x;
    const targetY = this.ship.y;
    this.view.camX += (targetX - this.view.camX) * Math.min(1, dt * 4);
    this.view.camY += (targetY - this.view.camY) * Math.min(1, dt * 4);
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  spawnThrustParticles(dt) {
    const ship = this.ship;
    const backX = ship.x - Math.cos(ship.heading) * 14;
    const backY = ship.y - Math.sin(ship.heading) * 14;
    if (Math.random() < dt * 60) {
      this.particles.push({
        x: backX + (Math.random() - 0.5) * 6,
        y: backY + (Math.random() - 0.5) * 6,
        vx: -Math.cos(ship.heading) * 120 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(ship.heading) * 120 + (Math.random() - 0.5) * 40,
        life: 0.5,
        maxLife: 0.5,
        size: 2.5,
        colour: Math.random() < 0.5 ? '#ffb347' : '#6ee7ff',
      });
    }
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.view.w / 2) / this.view.zoom + this.view.camX,
      y: (sy - this.view.h / 2) / this.view.zoom + this.view.camY,
    };
  }

  render() {
    const fx = { stars: this.stars, nebulae: this.nebulae, scanRings: this.scanRings, particles: this.particles };
    drawScene(this.ctx, this.view, this.system, this.ship, fx, this.time);
  }

  updateHud() {
    const ship = this.ship;
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el && el.textContent !== text) el.textContent = text;
    };
    set('fuel-val', `${Math.round(ship.fuel)}`);
    set('ore-val', `${ship.ore}/${CONFIG.oreCapacity}`);
    set('credits-val', `${ship.credits}`);
    set('hull-val', `${Math.round(ship.hull)}%`);
    set('time-val', this.formatTime(this.missionTime));
    set('relic-val', `${ship.relics}/${CONFIG.relicCount}`);
    set('goal-val', `${ship.credits}/${CONFIG.creditGoal}`);
    const fuelBar = document.getElementById('fuel-bar');
    if (fuelBar) fuelBar.style.width = `${(ship.fuel / CONFIG.fuelCapacity) * 100}%`;
    const hullBar = document.getElementById('hull-bar');
    if (hullBar) hullBar.style.width = `${(ship.hull / CONFIG.hullMax) * 100}%`;
    const scan = document.getElementById('scan-val');
    if (scan) scan.textContent = this.scanCooldown > 0 ? `${this.scanCooldown.toFixed(0)}s` : 'READY';
    const fuelChip = document.getElementById('chip-fuel');
    if (fuelChip) fuelChip.classList.toggle('danger', ship.fuel < 20);
    const hullChip = document.getElementById('chip-hull');
    if (hullChip) hullChip.classList.toggle('danger', ship.hull < 30);
    const speed = Math.round(Math.hypot(ship.vx, ship.vy));
    set('speed-val', `${speed}`);
  }
}

new Game();
