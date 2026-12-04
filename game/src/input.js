// Starlight Prospector — keyboard and mouse input.
// One job: turn raw DOM events into a small, queryable state the
// game loop reads once per frame (held keys, edge-triggered presses,
// and the last click in world coordinates).

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0 };
    this.clicked = null;
    this.anyKey = false;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.pressed.add(event.key.toLowerCase());
        this.anyKey = true;
      }
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    });
    canvas.addEventListener('click', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.clicked = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    });
  }

  held(...names) {
    return names.some((name) => this.keys.has(name));
  }

  wasPressed(...names) {
    return names.some((name) => this.pressed.has(name));
  }

  endFrame() {
    this.pressed.clear();
    this.clicked = null;
  }
}
