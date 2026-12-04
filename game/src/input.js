// Keyboard + mouse input for Halcyon Reach. Held keys become a thrust
// vector each frame; the mouse can thrust toward the cursor or set a course
// by clicking a world. One-shot keys (chart, log, pause, refit picks) are
// queued as taps for the main loop to consume.
export function createInput(canvas, view) {
  const held = new Set();
  const taps = [];
  const mouse = { x: view.width / 2, y: view.height / 2, down: false, clicked: null };

  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  }
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    if (!e.repeat) taps.push(key === ' ' ? 'space' : key);
    held.add(key === ' ' ? 'space' : key);
  });
  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    held.delete(key === ' ' ? 'space' : key);
  });
  canvas.addEventListener('pointermove', (e) => { const p = toView(e); mouse.x = p.x; mouse.y = p.y; });
  canvas.addEventListener('pointerdown', (e) => { const p = toView(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.clicked = { ...p }; });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    mouse,
    held: (key) => held.has(key),
    takeTaps() { const out = [...taps]; taps.length = 0; return out; },
    takeClick() { const c = mouse.clicked; mouse.clicked = null; return c; },
    // Thrust vector from keys; mouse thrust is blended in by the caller,
    // which knows where the ship is on screen.
    thrust() {
      let tx = 0, ty = 0;
      if (held.has('a') || held.has('arrowleft')) tx -= 1;
      if (held.has('d') || held.has('arrowright')) tx += 1;
      if (held.has('w') || held.has('arrowup')) ty -= 1;
      if (held.has('s') || held.has('arrowdown')) ty += 1;
      return { tx, ty };
    },
    frame() {
      const t = this.thrust();
      return {
        tx: t.tx, ty: t.ty,
        boost: held.has('shift'),
        brake: held.has('space'),
        action: held.has('e'),
        recall: held.has('q'),
      };
    },
  };
}
