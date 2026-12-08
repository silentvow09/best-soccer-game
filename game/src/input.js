// input.js — keyboard and mouse state for the human player. The rest of the game
// asks this object what is held right now and what was tapped this frame; the
// edge detection lives here so no other file has to remember last frame's keys.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.tapped = new Set();
    this.mouse = { x: 0, y: 0, down: false, seenAt: -Infinity };
    this.anyGesture = false;

    addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.tapped.add(event.code);
      this.held.add(event.code);
      this.anyGesture = true;
    });
    addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse.seenAt = performance.now();
      this.anyGesture = true;
    });
    canvas.addEventListener('mousedown', () => {
      this.mouse.down = true;
      this.anyGesture = true;
    });
    addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
  }

  isDown(...codes) {
    return codes.some((code) => this.held.has(code));
  }

  /** True only on the frame the key went down. Call endFrame() after each step. */
  wasTapped(...codes) {
    return codes.some((code) => this.tapped.has(code));
  }

  /** The player's movement wish as a unit-ish vector from the keys held. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyA', 'ArrowLeft')) x -= 1;
    if (this.isDown('KeyD', 'ArrowRight')) x += 1;
    if (this.isDown('KeyW', 'ArrowUp')) y -= 1;
    if (this.isDown('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  /** Where the mouse last pointed, if it moved recently enough to count as aim. */
  aimPoint(now) {
    return now - this.mouse.seenAt < 4000 ? { x: this.mouse.x, y: this.mouse.y } : null;
  }

  endFrame() {
    this.tapped.clear();
  }
}
