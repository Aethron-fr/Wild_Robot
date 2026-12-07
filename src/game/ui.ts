import { Player } from './player';
import { BIOME_ARRIVAL_STORY, INTRO_STORY, VICTORY_EPILOGUE } from './story';
import {
  BiomeId,
  Enemy,
  GameSettings,
  InputDevice,
  LevelData,
  LoreTerminal,
  RunStats,
  SaveProgress,
  ScreenState,
} from './types';

export interface UIActions {
  onStartNewGame: () => void;
  onSelectZone: (biome: BiomeId) => void;
  onNextIntro: () => void;
  onSkipIntro: () => void;
  onResume: () => void;
  onRespawnCheckpoint: () => void;
  onRestartZone: () => void;
  onReturnToMenu: () => void;
  onCloseLore: () => void;
  onUpdateSettings: (next: GameSettings) => void;
}

export class GameUI {
  private root: HTMLElement;
  private actions: UIActions;
  private menuSubpage: 'main' | 'zones' | 'controls' | 'settings' | 'lore' = 'main';
  private activeLore: LoreTerminal | null = null;
  private bannerText: { title: string; subtitle: string; narration: string } | null = null;
  private bannerTimer = 0;
  private lastSignature = '';
  private hudAccumulator = 0;

  constructor(root: HTMLElement, actions: UIActions) {
    this.root = root;
    this.actions = actions;
    this.injectStyles();
  }

  private injectStyles(): void {
    if (document.getElementById('ib-styles')) return;
    const style = document.createElement('style');
    style.id = 'ib-styles';
    style.textContent = `
      .ib-overlay {
        position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
        background: radial-gradient(circle at center, rgba(6, 18, 16, 0.72), rgba(4, 7, 10, 0.92));
        backdrop-filter: blur(6px); pointer-events: auto; z-index: 20; padding: 24px;
      }
      .ib-card {
        width: min(760px, 94vw); max-height: 90vh; overflow-y: auto;
        background: linear-gradient(160deg, rgba(14, 29, 26, 0.95), rgba(10, 15, 22, 0.97));
        border: 1px solid rgba(74, 222, 128, 0.35); border-radius: 16px;
        box-shadow: 0 24px 64px rgba(0,0,0,0.65), 0 0 32px rgba(74, 222, 128, 0.12);
        padding: 28px 32px; color: #e6f4ea;
      }
      .ib-title {
        font-size: clamp(2.2rem, 5vw, 3.6rem); font-weight: 900; letter-spacing: 0.12em;
        background: linear-gradient(90deg, #86efac, #38bdf8, #fb7185);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        text-align: center; margin-bottom: 6px;
      }
      .ib-subtitle {
        text-align: center; font-size: 0.92rem; letter-spacing: 0.22em; color: #94a3b8;
        text-transform: uppercase; margin-bottom: 24px;
      }
      .ib-btn-grid {
        display: grid; gap: 10px; max-width: 380px; margin: 0 auto;
      }
      .ib-btn {
        background: rgba(30, 58, 52, 0.7); border: 1px solid rgba(74, 222, 128, 0.4);
        color: #ecfdf5; padding: 12px 18px; border-radius: 10px; font-size: 0.98rem;
        font-weight: 700; letter-spacing: 0.06em; cursor: pointer; transition: all 0.15s ease;
        text-align: center;
      }
      .ib-btn:hover {
        background: rgba(34, 197, 94, 0.28); border-color: #4ade80; transform: translateY(-1px);
        box-shadow: 0 0 18px rgba(74, 222, 128, 0.28);
      }
      .ib-btn.primary {
        background: linear-gradient(90deg, #16a34a, #0ea5e9); border-color: #86efac;
        color: #ffffff; font-size: 1.06rem;
      }
      .ib-btn.danger {
        background: rgba(127, 29, 29, 0.6); border-color: rgba(248, 113, 113, 0.5);
      }
      .ib-zone-grid {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px;
        margin: 16px 0 20px;
      }
      .ib-zone-card {
        background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 12px; padding: 14px; cursor: pointer; text-align: left;
        transition: all 0.16s ease;
      }
      .ib-zone-card:hover {
        border-color: #4ade80; transform: translateY(-2px);
      }
      .ib-ctrl-cols {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px;
        margin: 14px 0 18px;
      }
      .ib-ctrl-box {
        background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(56, 189, 248, 0.28);
        border-radius: 12px; padding: 14px 16px;
      }
      .ib-ctrl-row {
        display: flex; justify-content: space-between; align-items: center; padding: 5px 0;
        border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 0.86rem;
      }
      .ib-key {
        background: #1e293b; border: 1px solid #475569; border-radius: 5px;
        padding: 2px 8px; font-family: monospace; font-size: 0.82rem; color: #7dd3fc;
      }
      .ib-hud {
        position: absolute; inset: 0; pointer-events: none; padding: 16px 20px;
        display: flex; flex-direction: column; justify-content: space-between;
      }
      .ib-hud-top {
        display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;
      }
      .ib-panel {
        background: rgba(9, 16, 22, 0.78); border: 1px solid rgba(255,255,255,0.12);
        border-radius: 12px; padding: 10px 14px; backdrop-filter: blur(4px);
      }
      .ib-bar-track {
        width: 210px; height: 10px; background: rgba(255,255,255,0.1); border-radius: 99px;
        overflow: hidden; margin-top: 4px;
      }
      .ib-bar-fill { height: 100%; border-radius: 99px; transition: width 0.08s linear; }
      .ib-hotbar {
        display: flex; gap: 8px; justify-content: center; flex-wrap: wrap;
      }
      .ib-slot {
        background: rgba(9, 16, 22, 0.82); border: 1px solid rgba(255,255,255,0.16);
        border-radius: 10px; padding: 6px 10px; font-size: 0.76rem; text-align: center;
        min-width: 88px;
      }
      .ib-slot.ready {
        border-color: #fde047; box-shadow: 0 0 14px rgba(253, 224, 71, 0.35);
      }
      .ib-banner {
        position: absolute; top: max(168px, 26%); left: 50%; transform: translateX(-50%);
        background: rgba(8, 15, 20, 0.88); border: 1px solid rgba(74, 222, 128, 0.45);
        border-radius: 12px; padding: 12px 22px; text-align: center; width: min(480px, 88vw);
        pointer-events: none; z-index: 15;
      }
      .ib-boss-bar {
        position: absolute; top: 20px; left: 50%; transform: translateX(-50%);
        width: min(460px, 54vw); background: rgba(15, 8, 12, 0.88);
        border: 1px solid rgba(244, 63, 94, 0.5); border-radius: 10px; padding: 8px 14px;
        text-align: center;
      }
    `;
    document.head.appendChild(style);
  }

  showZoneBanner(biome: BiomeId): void {
    this.bannerText = BIOME_ARRIVAL_STORY[biome];
    this.bannerTimer = 4.6;
  }

  openLore(terminal: LoreTerminal): void {
    this.activeLore = terminal;
    this.lastSignature = '';
  }

  closeLore(): void {
    this.activeLore = null;
    this.lastSignature = '';
  }

  hasLoreOpen(): boolean {
    return this.activeLore !== null;
  }

  invalidateMenu(): void {
    this.lastSignature = '';
  }

  updateBanner(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
  }

  render(
    dt: number,
    screen: ScreenState,
    introIndex: number,
    player: Player,
    level: LevelData,
    activeDevice: InputDevice,
    gamepadName: string,
    settings: GameSettings,
    save: SaveProgress,
    stats: RunStats,
    fps: number
  ): void {
    if (screen !== 'playing') {
      const sig = `${screen}|${this.menuSubpage}|${introIndex}|${save.enemiesDefeated}|${settings.masterVolume}|${settings.musicEnabled}|${settings.sfxEnabled}|${settings.screenShake}|${settings.runToggleMode}|${settings.showFps}`;
      if (sig === this.lastSignature) return;
      this.lastSignature = sig;
    } else {
      if (this.activeLore) {
        const sig = `lore|${this.activeLore.id}`;
        if (sig === this.lastSignature) return;
        this.lastSignature = sig;
      } else {
        this.hudAccumulator += dt;
        if (this.hudAccumulator < 0.065 && this.lastSignature.startsWith('hud|')) return;
        this.hudAccumulator = 0;
        this.lastSignature = 'hud|live';
      }
    }

    if (screen === 'start_menu') {
      this.renderStartMenu(settings, save);
      return;
    }
    if (screen === 'intro_story') {
      this.renderIntroStory(introIndex);
      return;
    }
    if (screen === 'paused') {
      this.renderPauseMenu(settings);
      return;
    }
    if (screen === 'dead') {
      this.renderDeadScreen();
      return;
    }
    if (screen === 'victory') {
      this.renderVictoryScreen(stats);
      return;
    }

    // Playing HUD
    this.renderHud(player, level, activeDevice, gamepadName, settings, fps);
  }

  private renderStartMenu(settings: GameSettings, save: SaveProgress): void {
    if (this.menuSubpage === 'zones') {
      const zones: { id: BiomeId; title: string; enemies: string; desc: string; color: string }[] = [
        {
          id: 'lava',
          title: '01. LAVA CAVERNS',
          enemies: 'Magma Crawler, Cinder Drone, Obsidian Golem',
          desc: 'Superheated geothermal trenches, magma vents, and Pyroclast Core Warden.',
          color: '#fb923c',
        },
        {
          id: 'jungle',
          title: '02. VERDANT JUNGLE',
          enemies: 'Bramble Hopper, Spore Tortoise, Canopy Wasp',
          desc: 'Deep overgrown forest, mossy circuit bridges, and Overgrowth Sentinel.',
          color: '#4ade80',
        },
        {
          id: 'city',
          title: '03. ABANDONED CITY',
          enemies: 'Riot Enforcer, Neon Striker, Scrap Hound',
          desc: 'Vine-wrapped skyscrapers, neon skybridges, and Apex City Warden.',
          color: '#38bdf8',
        },
        {
          id: 'hell_lab',
          title: "04. ADVANCED HELL'S LAB",
          enemies: 'Infernal Turret, Hellfire Bio-Mech, Abyssal Overseer',
          desc: 'Laser grids, bio-containment halls, and final boss ARCHON-IX.',
          color: '#f43f5e',
        },
      ];

      this.root.innerHTML = `
        <div class="ib-overlay">
          <div class="ib-card">
            <div class="ib-title" style="font-size:2rem;">SELECT BIOME</div>
            <div class="ib-subtitle">Deploy Verdant to any environment</div>
            <div class="ib-zone-grid">
              ${zones
                .map(
                  (z) => `
                <button class="ib-zone-card" data-zone="${z.id}" style="border-color:${z.color}66;">
                  <div style="font-weight:800;color:${z.color};margin-bottom:4px;">${z.title}</div>
                  <div style="font-size:0.82rem;color:#cbd5e1;margin-bottom:6px;">${z.desc}</div>
                  <div style="font-size:0.74rem;color:#94a3b8;"><b>Hostiles:</b> ${z.enemies}</div>
                </button>`
                )
                .join('')}
            </div>
            <div class="ib-btn-grid">
              <button class="ib-btn" id="btn-back-main">BACK TO MENU</button>
            </div>
          </div>
        </div>
      `;
      this.root.querySelectorAll('[data-zone]').forEach((el) => {
        el.addEventListener('click', () => {
          const z = (el as HTMLElement).dataset.zone as BiomeId;
          this.menuSubpage = 'main';
          this.actions.onSelectZone(z);
        });
      });
      this.root.querySelector('#btn-back-main')?.addEventListener('click', () => {
        this.menuSubpage = 'main';
        this.invalidateMenu();
      });
      return;
    }

    if (this.menuSubpage === 'controls') {
      this.root.innerHTML = `
        <div class="ib-overlay">
          <div class="ib-card">
            <div class="ib-title" style="font-size:2rem;">CONTROLS & COMBAT</div>
            <div class="ib-subtitle">Keyboard + Mouse & Plug-and-Play Controller</div>
            <div class="ib-ctrl-cols">
              <div class="ib-ctrl-box">
                <div style="font-weight:800;color:#4ade80;margin-bottom:8px;">KEYBOARD + MOUSE</div>
                <div class="ib-ctrl-row"><span>Move Left / Right</span><span class="ib-key">A / D or Arrows</span></div>
                <div class="ib-ctrl-row"><span>Walk ↔ Dash Run</span><span class="ib-key">Shift / C</span></div>
                <div class="ib-ctrl-row"><span>Jump / Double Jump</span><span class="ib-key">Space / W</span></div>
                <div class="ib-ctrl-row"><span>Evade Burst Dash</span><span class="ib-key">F / Ctrl</span></div>
                <div class="ib-ctrl-row"><span>Low-Range 3-Hit Melee</span><span class="ib-key">Left Click / J</span></div>
                <div class="ib-ctrl-row"><span>Jump & Down Plunge Attack</span><span class="ib-key">Air + Click / S+Click</span></div>
                <div class="ib-ctrl-row"><span>High-Range Solar Thorn (Hold=Charge)</span><span class="ib-key">Right Click / K</span></div>
                <div class="ib-ctrl-row"><span>Ultimate (Solar Bloom)</span><span class="ib-key">Q / L / Mid-Click</span></div>
                <div class="ib-ctrl-row"><span>Heal (Bio-Repair)</span><span class="ib-key">E / H</span></div>
                <div class="ib-ctrl-row"><span>Read Lore / Pause</span><span class="ib-key">R / Esc</span></div>
              </div>
              <div class="ib-ctrl-box">
                <div style="font-weight:800;color:#38bdf8;margin-bottom:8px;">GAMEPAD / CONTROLLER</div>
                <div class="ib-ctrl-row"><span>Walk ↔ Dash Run</span><span class="ib-key">Stick Tilt / LB</span></div>
                <div class="ib-ctrl-row"><span>Aim High-Range Shot</span><span class="ib-key">Right Stick</span></div>
                <div class="ib-ctrl-row"><span>Jump / Double Jump</span><span class="ib-key">A / Cross</span></div>
                <div class="ib-ctrl-row"><span>Evade Dash / Interact</span><span class="ib-key">LT / B</span></div>
                <div class="ib-ctrl-row"><span>Low-Range Melee / Jump Attack</span><span class="ib-key">X / Square</span></div>
                <div class="ib-ctrl-row"><span>Plunge Dive Attack</span><span class="ib-key">Air Down + X</span></div>
                <div class="ib-ctrl-row"><span>High-Range Solar Thorn</span><span class="ib-key">RT / R2</span></div>
                <div class="ib-ctrl-row"><span>Ultimate (Solar Bloom)</span><span class="ib-key">RB / R1</span></div>
                <div class="ib-ctrl-row"><span>Heal (Bio-Repair)</span><span class="ib-key">Y / Triangle</span></div>
                <div class="ib-ctrl-row"><span>Pause</span><span class="ib-key">Start</span></div>
              </div>
            </div>
            <div class="ib-btn-grid">
              <button class="ib-btn" id="btn-back-main">BACK TO MENU</button>
            </div>
          </div>
        </div>
      `;
      this.root.querySelector('#btn-back-main')?.addEventListener('click', () => {
        this.menuSubpage = 'main';
        this.invalidateMenu();
      });
      return;
    }

    if (this.menuSubpage === 'settings') {
      this.renderSettingsOverlay(settings, true);
      return;
    }

    if (this.menuSubpage === 'lore') {
      this.root.innerHTML = `
        <div class="ib-overlay">
          <div class="ib-card">
            <div class="ib-title" style="font-size:2rem;">IRON BLOOM ARCHIVES</div>
            <div class="ib-subtitle">Story & World Overview</div>
            ${INTRO_STORY.map(
              (s) => `
              <div style="margin-bottom:14px;padding:12px;border-left:3px solid ${s.accent};background:rgba(15,23,42,0.7);border-radius:8px;">
                <div style="font-weight:800;color:${s.accent};font-size:0.9rem;">${s.heading}</div>
                <div style="font-size:0.88rem;color:#cbd5e1;margin-top:4px;line-height:1.5;">${s.body}</div>
              </div>`
            ).join('')}
            <div style="font-size:0.82rem;color:#94a3b8;margin-bottom:16px;">
              Total Enemies Defeated: <b>${save.enemiesDefeated}</b> | Best Clear: <b>${
        save.bestClearTimeSec ? `${save.bestClearTimeSec.toFixed(1)}s` : 'Not Yet Cleared'
      }</b>
            </div>
            <div class="ib-btn-grid">
              <button class="ib-btn" id="btn-back-main">BACK TO MENU</button>
            </div>
          </div>
        </div>
      `;
      this.root.querySelector('#btn-back-main')?.addEventListener('click', () => {
        this.menuSubpage = 'main';
        this.invalidateMenu();
      });
      return;
    }

    // Main Start Menu
    this.root.innerHTML = `
      <div class="ib-overlay">
        <div class="ib-card" style="max-width:560px;">
          <div class="ib-title">IRON BLOOM</div>
          <div class="ib-subtitle">Cyber-Garden 2D Action Odyssey</div>
          <p style="text-align:center;color:#cbd5e1;font-size:0.92rem;line-height:1.55;margin-bottom:22px;">
            Control <b>UNIT-07 "Verdant"</b>, a sentient plant merged with an abandoned robot.
            Battle across <b>Lava Caverns</b>, <b>Verdant Jungle</b>, <b>Abandoned City</b>, and infiltrate <b>Advanced Hell's Lab</b>.
          </p>
          <div class="ib-btn-grid">
            <button class="ib-btn primary" id="btn-new-game">START NEW JOURNEY</button>
            <button class="ib-btn" id="btn-select-zone">ZONE SELECT (4 BIOMES)</button>
            <button class="ib-btn" id="btn-controls">CONTROLS (KB + MOUSE + CONTROLLER)</button>
            <button class="ib-btn" id="btn-settings">SETTINGS</button>
            <button class="ib-btn" id="btn-lore">STORY & ARCHIVES</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-new-game')?.addEventListener('click', () => this.actions.onStartNewGame());
    this.root.querySelector('#btn-select-zone')?.addEventListener('click', () => {
      this.menuSubpage = 'zones';
      this.invalidateMenu();
    });
    this.root.querySelector('#btn-controls')?.addEventListener('click', () => {
      this.menuSubpage = 'controls';
      this.invalidateMenu();
    });
    this.root.querySelector('#btn-settings')?.addEventListener('click', () => {
      this.menuSubpage = 'settings';
      this.invalidateMenu();
    });
    this.root.querySelector('#btn-lore')?.addEventListener('click', () => {
      this.menuSubpage = 'lore';
      this.invalidateMenu();
    });
  }

  private renderSettingsOverlay(settings: GameSettings, isMainMenu: boolean): void {
    this.root.innerHTML = `
      <div class="ib-overlay">
        <div class="ib-card" style="max-width:520px;">
          <div class="ib-title" style="font-size:2rem;">SETTINGS</div>
          <div class="ib-subtitle">Audio, Visuals & Movement Preference</div>
          <div style="display:grid;gap:12px;margin:16px 0 22px;">
            <label class="ib-ctrl-row">
              <span>Master Volume (${Math.round(settings.masterVolume * 100)}%)</span>
              <input type="range" id="set-vol" min="0" max="100" value="${Math.round(settings.masterVolume * 100)}" />
            </label>
            <label class="ib-ctrl-row">
              <span>Ambient Music</span>
              <input type="checkbox" id="set-music" ${settings.musicEnabled ? 'checked' : ''} />
            </label>
            <label class="ib-ctrl-row">
              <span>Sound Effects (SFX)</span>
              <input type="checkbox" id="set-sfx" ${settings.sfxEnabled ? 'checked' : ''} />
            </label>
            <label class="ib-ctrl-row">
              <span>Camera Shake</span>
              <input type="checkbox" id="set-shake" ${settings.screenShake ? 'checked' : ''} />
            </label>
            <label class="ib-ctrl-row">
              <span>Dash-Run Mode (Checked = Toggle, Unchecked = Hold Shift)</span>
              <input type="checkbox" id="set-runtoggle" ${settings.runToggleMode ? 'checked' : ''} />
            </label>
            <label class="ib-ctrl-row">
              <span>Show FPS Counter</span>
              <input type="checkbox" id="set-fps" ${settings.showFps ? 'checked' : ''} />
            </label>
          </div>
          <div class="ib-btn-grid">
            <button class="ib-btn primary" id="btn-set-done">${isMainMenu ? 'BACK' : 'RESUME GAME'}</button>
          </div>
        </div>
      </div>
    `;
    const apply = () => {
      const vol = Number((this.root.querySelector('#set-vol') as HTMLInputElement).value) / 100;
      const musicEnabled = (this.root.querySelector('#set-music') as HTMLInputElement).checked;
      const sfxEnabled = (this.root.querySelector('#set-sfx') as HTMLInputElement).checked;
      const screenShake = (this.root.querySelector('#set-shake') as HTMLInputElement).checked;
      const runToggleMode = (this.root.querySelector('#set-runtoggle') as HTMLInputElement).checked;
      const showFps = (this.root.querySelector('#set-fps') as HTMLInputElement).checked;
      this.actions.onUpdateSettings({
        masterVolume: vol,
        musicEnabled,
        sfxEnabled,
        screenShake,
        runToggleMode,
        showFps,
      });
    };
    this.root.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', apply));
    this.root.querySelector('#btn-set-done')?.addEventListener('click', () => {
      apply();
      if (isMainMenu) {
        this.menuSubpage = 'main';
        this.invalidateMenu();
      } else {
        this.menuSubpage = 'main';
        this.actions.onResume();
      }
    });
  }

  private renderIntroStory(index: number): void {
    const slide = INTRO_STORY[index] ?? INTRO_STORY[0];
    this.root.innerHTML = `
      <div class="ib-overlay">
        <div class="ib-card" style="max-width:620px;text-align:center;">
          <div style="font-size:0.8rem;letter-spacing:0.25em;color:${slide.accent};margin-bottom:8px;">
            STORY TRANSMISSION ${index + 1} / ${INTRO_STORY.length}
          </div>
          <h2 style="font-size:1.75rem;color:#f8fafc;margin-bottom:14px;">${slide.heading}</h2>
          <p style="font-size:1.05rem;line-height:1.7;color:#cbd5e1;margin-bottom:26px;">${slide.body}</p>
          <div style="display:flex;gap:12px;justify-content:center;">
            <button class="ib-btn" id="btn-skip-intro">SKIP</button>
            <button class="ib-btn primary" id="btn-next-intro">${
              index < INTRO_STORY.length - 1 ? 'CONTINUE' : 'DEPLOY TO LAVA CAVERNS'
            }</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-next-intro')?.addEventListener('click', () => this.actions.onNextIntro());
    this.root.querySelector('#btn-skip-intro')?.addEventListener('click', () => this.actions.onSkipIntro());
  }

  private renderPauseMenu(settings: GameSettings): void {
    if (this.menuSubpage === 'settings') {
      this.renderSettingsOverlay(settings, false);
      return;
    }
    this.root.innerHTML = `
      <div class="ib-overlay">
        <div class="ib-card" style="max-width:440px;">
          <div class="ib-title" style="font-size:2.1rem;">PAUSED</div>
          <div class="ib-subtitle">System Standby</div>
          <div class="ib-btn-grid">
            <button class="ib-btn primary" id="btn-resume">RESUME</button>
            <button class="ib-btn" id="btn-p-settings">SETTINGS</button>
            <button class="ib-btn" id="btn-restart-zone">RESTART CURRENT ZONE</button>
            <button class="ib-btn danger" id="btn-exit-menu">RETURN TO START MENU</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-resume')?.addEventListener('click', () => this.actions.onResume());
    this.root.querySelector('#btn-p-settings')?.addEventListener('click', () => {
      this.menuSubpage = 'settings';
      this.invalidateMenu();
    });
    this.root.querySelector('#btn-restart-zone')?.addEventListener('click', () => this.actions.onRestartZone());
    this.root.querySelector('#btn-exit-menu')?.addEventListener('click', () => {
      this.menuSubpage = 'main';
      this.actions.onReturnToMenu();
    });
  }

  private renderDeadScreen(): void {
    this.root.innerHTML = `
      <div class="ib-overlay">
        <div class="ib-card" style="max-width:460px;text-align:center;">
          <div class="ib-title" style="font-size:2.2rem;background:linear-gradient(90deg,#f87171,#fb923c);-webkit-background-clip:text;">
            CHASSIS CRITICAL
          </div>
          <div class="ib-subtitle">Verdant's core destabilized</div>
          <div class="ib-btn-grid">
            <button class="ib-btn primary" id="btn-respawn">RECONSTRUCT AT CHECKPOINT</button>
            <button class="ib-btn" id="btn-restart-z">RESTART ZONE</button>
            <button class="ib-btn danger" id="btn-menu-dead">START MENU</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-respawn')?.addEventListener('click', () => this.actions.onRespawnCheckpoint());
    this.root.querySelector('#btn-restart-z')?.addEventListener('click', () => this.actions.onRestartZone());
    this.root.querySelector('#btn-menu-dead')?.addEventListener('click', () => this.actions.onReturnToMenu());
  }

  private renderVictoryScreen(stats: RunStats): void {
    this.root.innerHTML = `
      <div class="ib-overlay">
        <div class="ib-card" style="max-width:600px;text-align:center;">
          <div class="ib-title">${VICTORY_EPILOGUE.title}</div>
          <div class="ib-subtitle" style="color:#4ade80;">${VICTORY_EPILOGUE.subtitle}</div>
          <p style="color:#cbd5e1;line-height:1.65;margin-bottom:20px;">${VICTORY_EPILOGUE.body}</p>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:22px;">
            <div class="ib-panel">Time: <b>${stats.elapsedTime.toFixed(1)}s</b></div>
            <div class="ib-panel">Enemies Defeated: <b>${stats.enemiesDefeated}</b></div>
            <div class="ib-panel">Damage Dealt: <b>${Math.round(stats.damageDealt)}</b></div>
            <div class="ib-panel">Ultimates & Heals: <b>${stats.ultimatesUsed} / ${stats.healsUsed}</b></div>
          </div>
          <div class="ib-btn-grid">
            <button class="ib-btn primary" id="btn-vic-menu">RETURN TO START MENU</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-vic-menu')?.addEventListener('click', () => this.actions.onReturnToMenu());
  }

  private renderHud(
    player: Player,
    level: LevelData,
    activeDevice: InputDevice,
    gamepadName: string,
    settings: GameSettings,
    fps: number
  ): void {
    const boss: Enemy | undefined = level.enemies.find((e) => e.isBoss && e.hp > 0 && e.bossTriggered);
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    const enPct = Math.max(0, Math.min(100, (player.energy / player.maxEnergy) * 100));
    const ultPct = Math.max(0, Math.min(100, (player.ultCharge / player.maxUltCharge) * 100));
    const progPct = Math.max(0, Math.min(100, (player.x / level.width) * 100));

    const isPad = activeDevice === 'gamepad';
    const kMelee = isPad ? 'X' : 'LMB / J';
    const kRange = isPad ? 'RT' : 'RMB / K';
    const kUlt = isPad ? 'RB' : 'Q / L';
    const kHeal = isPad ? 'Y' : 'E / H';
    const kDash = isPad ? 'LT / B' : 'F / Ctrl';
    const kShift = isPad ? 'LB / Stick' : 'Shift / C';

    const dewOrbs = Array.from({ length: player.maxHealCharges })
      .map(
        (_, i) =>
          `<span style="display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:4px;background:${
            i < player.healCharges ? '#4ade80' : 'rgba(255,255,255,0.18)'
          };box-shadow:${i < player.healCharges ? '0 0 8px #4ade80' : 'none'};"></span>`
      )
      .join('');

    this.root.innerHTML = `
      <div class="ib-hud">
        <div class="ib-hud-top">
          <div class="ib-panel">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:0.8rem;font-weight:800;">
              <span style="color:#4ade80;">HP ${Math.ceil(player.hp)} / ${player.maxHp}</span>
              <span>DEW ${dewOrbs}</span>
            </div>
            <div class="ib-bar-track"><div class="ib-bar-fill" style="width:${hpPct}%;background:linear-gradient(90deg,#22c55e,#86efac);"></div></div>

            <div style="display:flex;justify-content:space-between;font-size:0.75rem;margin-top:7px;color:#7dd3fc;font-weight:700;">
              <span>BIO-ENERGY</span><span>${Math.floor(player.energy)}%</span>
            </div>
            <div class="ib-bar-track" style="height:7px;"><div class="ib-bar-fill" style="width:${enPct}%;background:#38bdf8;"></div></div>

            <div style="display:flex;justify-content:space-between;font-size:0.75rem;margin-top:7px;color:${
              ultPct >= 100 ? '#fde047' : '#f9a8d4'
            };font-weight:800;">
              <span>${ultPct >= 100 ? 'SOLAR BLOOM READY!' : 'ULTIMATE'}</span><span>${Math.floor(ultPct)}%</span>
            </div>
            <div class="ib-bar-track" style="height:7px;"><div class="ib-bar-fill" style="width:${ultPct}%;background:linear-gradient(90deg,#f472b6,#fde047);"></div></div>

            <div style="margin-top:8px;font-size:0.74rem;font-weight:800;letter-spacing:0.08em;color:${
              player.moveMode === 'dash_run' ? '#38bdf8' : '#a7f3d0'
            };">
              MODE: ${player.moveMode === 'dash_run' ? '⚡ DASH RUN' : '● NORMAL WALK'}
              <span style="color:#94a3b8;font-weight:500;">(${kShift})</span>
            </div>
          </div>

          <div class="ib-panel" style="text-align:right;">
            <div style="font-size:0.84rem;font-weight:800;color:${level.theme.accentColor};">${level.theme.name}</div>
            <div style="font-size:0.72rem;color:#94a3b8;">${level.theme.subtitle}</div>
            <div style="width:170px;height:6px;background:rgba(255,255,255,0.12);border-radius:99px;margin:7px 0 5px auto;position:relative;">
              <div style="width:${progPct}%;height:100%;background:${level.theme.accentColor};border-radius:99px;"></div>
            </div>
            <div style="font-size:0.7rem;color:#cbd5e1;">
              INPUT: <b>${isPad ? `CONTROLLER (${gamepadName || 'Pad'})` : 'KEYBOARD + MOUSE'}</b>
              ${settings.showFps ? ` | ${fps} FPS` : ''}
            </div>
          </div>
        </div>

        ${
          boss
            ? `<div class="ib-boss-bar">
                <div style="font-size:0.82rem;font-weight:900;letter-spacing:0.12em;color:#fda4af;">
                  ${boss.name} ${boss.phase > 1 ? `— PHASE ${boss.phase}` : ''}
                </div>
                <div class="ib-bar-track" style="width:100%;height:11px;margin-top:6px;">
                  <div class="ib-bar-fill" style="width:${(boss.hp / boss.maxHp) * 100}%;background:linear-gradient(90deg,#ef4444,#fde047);"></div>
                </div>
              </div>`
            : ''
        }

        ${
          this.bannerText
            ? `<div class="ib-banner">
                <div style="font-weight:900;letter-spacing:0.14em;color:${level.theme.accentColor};font-size:1.05rem;">${this.bannerText.title}</div>
                <div style="font-size:0.78rem;color:#94a3b8;margin-bottom:6px;">${this.bannerText.subtitle}</div>
                <div style="font-size:0.86rem;color:#e2e8f0;">${this.bannerText.narration}</div>
              </div>`
            : ''
        }

        ${
          this.activeLore
            ? `<div class="ib-overlay" style="background:rgba(4,8,12,0.75);">
                <div class="ib-card" style="max-width:520px;">
                  <div style="font-size:0.76rem;color:#38bdf8;letter-spacing:0.16em;">${this.activeLore.speaker}</div>
                  <h3 style="margin:6px 0 12px;color:#4ade80;">${this.activeLore.title}</h3>
                  <p style="line-height:1.65;color:#e2e8f0;margin-bottom:18px;">${this.activeLore.text}</p>
                  <button class="ib-btn primary" id="btn-close-lore">CLOSE LOG [R / ESC]</button>
                </div>
              </div>`
            : ''
        }

        <div class="ib-hotbar">
          <div class="ib-slot"><div style="color:#4ade80;font-weight:800;">MELEE / JUMP</div><div>${kMelee}</div></div>
          <div class="ib-slot"><div style="color:#38bdf8;font-weight:800;">RANGED THORN</div><div>${kRange}</div></div>
          <div class="ib-slot"><div style="color:#86efac;font-weight:800;">HEAL (+45)</div><div>${kHeal}</div></div>
          <div class="ib-slot"><div style="color:#7dd3fc;font-weight:800;">EVADE DASH</div><div>${kDash}</div></div>
          <div class="ib-slot ${ultPct >= 100 ? 'ready' : ''}"><div style="color:#fde047;font-weight:800;">ULTIMATE</div><div>${kUlt}</div></div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-close-lore')?.addEventListener('click', () => this.actions.onCloseLore());
  }
}
