import { GameSettings, InputDevice, InputSnapshot, Vec2 } from './types';

export class InputManager {
  private keys = new Set<string>();
  private prevKeys = new Set<string>();
  private mouseButtons = new Set<number>();
  private prevMouseButtons = new Set<number>();
  private mouseScreen: Vec2 = { x: 640, y: 360 };
  private activeDevice: InputDevice = 'keyboard_mouse';
  private dashRunToggled = false;
  private prevGamepadButtons: boolean[] = [];
  private canvas: HTMLCanvasElement;
  private settings: GameSettings;

  constructor(canvas: HTMLCanvasElement, settings: GameSettings) {
    this.canvas = canvas;
    this.settings = settings;
    this.bindListeners();
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
  }

  private bindListeners(): void {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Tab'
      ) {
        e.preventDefault();
      }
      this.keys.add(code);
      this.activeDevice = 'keyboard_mouse';
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseButtons.clear();
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreen.x = e.clientX - rect.left;
      this.mouseScreen.y = e.clientY - rect.top;
      this.activeDevice = 'keyboard_mouse';
    });

    this.canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      this.mouseButtons.add(e.button);
      this.activeDevice = 'keyboard_mouse';
    });

    window.addEventListener('mouseup', (e) => {
      this.mouseButtons.delete(e.button);
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
  }

  private justPressedKey(code: string): boolean {
    return this.keys.has(code) && !this.prevKeys.has(code);
  }

  private justPressedMouse(button: number): boolean {
    return this.mouseButtons.has(button) && !this.prevMouseButtons.has(button);
  }

  poll(cameraX: number, cameraY: number, playerCenter: Vec2, facing: 1 | -1): InputSnapshot {
    // Keyboard movement
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    // Walk vs Dash Run shift
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const shiftJustPressed =
      this.justPressedKey('ShiftLeft') || this.justPressedKey('ShiftRight');
    if (this.justPressedKey('KeyC') || (this.settings.runToggleMode && shiftJustPressed)) {
      this.dashRunToggled = !this.dashRunToggled;
    }

    let dashRunActive = this.settings.runToggleMode ? this.dashRunToggled : shiftHeld || this.dashRunToggled;

    let jumpPressed =
      this.justPressedKey('Space') || this.justPressedKey('KeyW') || this.justPressedKey('ArrowUp');
    let jumpHeld =
      this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp');

    let evadeDashPressed =
      this.justPressedKey('KeyF') ||
      this.justPressedKey('ControlLeft') ||
      this.justPressedKey('ControlRight');

    let meleePressed = this.justPressedMouse(0) || this.justPressedKey('KeyJ');
    let rangedPressed = this.justPressedMouse(2) || this.justPressedKey('KeyK');
    let rangedHeld = this.mouseButtons.has(2) || this.keys.has('KeyK');
    let ultimatePressed =
      this.justPressedKey('KeyQ') || this.justPressedKey('KeyL') || this.justPressedMouse(1);
    let healPressed = this.justPressedKey('KeyE') || this.justPressedKey('KeyH');
    let healHeld = this.keys.has('KeyE') || this.keys.has('KeyH');
    let interactPressed = this.justPressedKey('KeyR') || this.justPressedKey('Enter');
    let pausePressed = this.justPressedKey('Escape') || this.justPressedKey('KeyP');

    const aimWorld: Vec2 = {
      x: this.mouseScreen.x + cameraX,
      y: this.mouseScreen.y + cameraY,
    };
    let aimDir: Vec2 = { x: facing, y: 0 };
    let usingMouseAim = this.activeDevice === 'keyboard_mouse';

    // Poll Gamepad API
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let activePad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        activePad = p;
        break;
      }
    }

    let gamepadConnected = false;
    let gamepadName = '';

    if (activePad) {
      gamepadConnected = true;
      gamepadName = activePad.id.split('(')[0].trim() || 'Controller';

      const lx = activePad.axes[0] ?? 0;
      const ly = activePad.axes[1] ?? 0;
      const rx = activePad.axes[2] ?? 0;
      const ry = activePad.axes[3] ?? 0;

      const btnDown = (idx: number): boolean => !!activePad?.buttons[idx]?.pressed;
      const btnVal = (idx: number): number => activePad?.buttons[idx]?.value ?? 0;
      const btnJust = (idx: number): boolean =>
        btnDown(idx) && !this.prevGamepadButtons[idx];

      const anyPadInput =
        Math.abs(lx) > 0.2 ||
        Math.abs(ly) > 0.2 ||
        Math.abs(rx) > 0.25 ||
        Math.abs(ry) > 0.25 ||
        activePad.buttons.some((b) => b.pressed || b.value > 0.25);

      if (anyPadInput) {
        this.activeDevice = 'gamepad';
        usingMouseAim = false;
      }

      // D-pad + Left Stick movement
      let padMoveX = 0;
      if (btnDown(14)) padMoveX -= 1;
      if (btnDown(15)) padMoveX += 1;
      if (Math.abs(lx) > 0.18) padMoveX = lx;

      let padMoveY = 0;
      if (btnDown(12)) padMoveY -= 1;
      if (btnDown(13)) padMoveY += 1;
      if (Math.abs(ly) > 0.22) padMoveY = ly;

      if (Math.abs(padMoveX) > Math.abs(moveX)) moveX = padMoveX;
      if (Math.abs(padMoveY) > Math.abs(moveY)) moveY = padMoveY;

      // On controller: LB shifts Walk <-> Dash Run, or pushing stick past 0.85 engages Dash Run if not holding walk
      if (btnJust(4)) {
        if (this.settings.runToggleMode) {
          this.dashRunToggled = !this.dashRunToggled;
        }
      }
      if (btnDown(4) || Math.abs(lx) > 0.82) {
        if (!this.settings.runToggleMode || btnDown(4)) {
          dashRunActive = true;
        }
      }

      if (btnJust(0)) jumpPressed = true;
      if (btnDown(0)) jumpHeld = true;
      if (btnJust(2)) meleePressed = true;
      if (btnJust(7) || btnVal(7) > 0.45 && !this.prevGamepadButtons[7]) rangedPressed = true;
      if (btnVal(7) > 0.35 || btnDown(7)) rangedHeld = true;
      if (btnJust(5)) ultimatePressed = true;
      if (btnJust(3)) healPressed = true;
      if (btnDown(3)) healHeld = true;
      if (btnJust(6)) evadeDashPressed = true;
      if (btnJust(1)) {
        interactPressed = true;
        evadeDashPressed = true;
      }
      if (btnJust(9)) pausePressed = true;

      // Right stick aiming
      if (Math.hypot(rx, ry) > 0.24) {
        const len = Math.hypot(rx, ry);
        aimDir = { x: rx / len, y: ry / len };
        aimWorld.x = playerCenter.x + aimDir.x * 220;
        aimWorld.y = playerCenter.y + aimDir.y * 220;
      }

      this.prevGamepadButtons = activePad.buttons.map((b) => b.pressed || b.value > 0.45);
    }

    if (usingMouseAim) {
      const dx = aimWorld.x - playerCenter.x;
      const dy = aimWorld.y - playerCenter.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        aimDir = { x: dx / len, y: dy / len };
      }
    } else if (this.activeDevice === 'keyboard_mouse') {
      // If keyboard-only without moving mouse recently, keep mouse aim
      const dx = aimWorld.x - playerCenter.x;
      const dy = aimWorld.y - playerCenter.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        aimDir = { x: dx / len, y: dy / len };
      }
    }

    // Update previous states
    this.prevKeys = new Set(this.keys);
    this.prevMouseButtons = new Set(this.mouseButtons);

    return {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveY: Math.max(-1, Math.min(1, moveY)),
      walkHeld: !dashRunActive,
      dashRunActive,
      jumpPressed,
      jumpHeld,
      evadeDashPressed,
      meleePressed,
      rangedPressed,
      rangedHeld,
      ultimatePressed,
      healPressed,
      healHeld,
      interactPressed,
      pausePressed,
      aimWorld,
      aimDir,
      usingMouseAim,
      activeDevice: this.activeDevice,
      gamepadConnected,
      gamepadName,
    };
  }
}
