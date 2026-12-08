// input.js — reads the keyboard and mouse into one plain state object
// the rest of the game polls each frame. No game logic lives here.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.clicked = false;      // true for the single frame a click lands
    this.passPressed = false;  // true for the single frame E / right-click lands
    this.canvas = canvas;

    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'KeyE' && !e.repeat) this.passPressed = true;
      if (e.code === 'Space') this.mouseDown = true; // space charges a shot like the mouse button
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.mouseDown = false;
      this.keys.delete(e.code);
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) { this.passPressed = true; return; }
      this.mouseDown = true;
      this.clicked = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Movement direction from WASD and the arrow keys, normalised.
  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  get sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  get restartPressed() {
    return this.keys.has('KeyR');
  }

  // Called once at the end of every frame to clear one-frame signals.
  endFrame() {
    this.clicked = false;
    this.passPressed = false;
  }
}
