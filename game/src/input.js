// Input is state, not events: handlers write into this object, the update step
// reads it. Keyboard, mouse and touch all feed the same fields, so the three
// schemes are interchangeable and nothing is processed at a different rate
// than the simulation.
export function createInput(canvas) {
  const input = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aimRawX: 0,
    aimRawY: 0,
    aimActive: false,
    firing: false,
    dashPressed: false,
    bombPressed: false,
    pausePressed: false,
    confirmPressed: false,
    restartPressed: false,
    mutePressed: false,
    choice: -1,
    touch: false,
    joyX: 0,
    joyY: 0,
    joyActive: false,
    keys: new Set(),
  };

  const pressed = new Set();
  function keyDown(event) {
    if (event.repeat) return;
    pressed.add(event.code);
    input.keys.add(event.code);
    if (event.code === 'Space') { input.dashPressed = true; event.preventDefault(); }
    if (event.code === 'KeyE') input.bombPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'Enter') input.confirmPressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code === 'Digit1') input.choice = 0;
    if (event.code === 'Digit2') input.choice = 1;
    if (event.code === 'Digit3') input.choice = 2;
  }
  function keyUp(event) {
    pressed.delete(event.code);
    input.keys.delete(event.code);
  }
  function updateMove() {
    let x = 0;
    let y = 0;
    if (pressed.has('KeyA') || pressed.has('ArrowLeft')) x -= 1;
    if (pressed.has('KeyD') || pressed.has('ArrowRight')) x += 1;
    if (pressed.has('KeyW') || pressed.has('ArrowUp')) y -= 1;
    if (pressed.has('KeyS') || pressed.has('ArrowDown')) y += 1;
    if (input.joyActive) { x = input.joyX; y = input.joyY; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    input.moveX = x;
    input.moveY = y;
  }
  function mouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    // Raw canvas pixels; main.js converts these to world space once a frame.
    input.aimRawX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.aimRawY = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.aimActive = true;
  }
  function mouseDown(event) {
    mouseMove(event);
    if (event.button === 0) input.firing = true;
    if (event.button === 2) input.dashPressed = true;
  }
  function mouseUp(event) {
    if (event.button === 0) input.firing = false;
  }

  // Touch: left half drags a virtual joystick, right side taps dash, and a
  // dedicated bomb button is drawn by the renderer; buttons are DOM-free,
  // so the same hit zones work in screenshots.
  let joyId = null;
  let joyOrigin = { x: 0, y: 0 };
  function touchStart(event) {
    input.touch = true;
    for (const touch of event.changedTouches) {
      const rect = canvas.getBoundingClientRect();
      const x = (touch.clientX - rect.left) * (canvas.width / rect.width);
      const y = (touch.clientY - rect.top) * (canvas.height / rect.height);
      if (x < canvas.width / 2 && joyId === null) {
        joyId = touch.identifier;
        joyOrigin = { x, y };
        input.joyActive = true;
      } else if (x > canvas.width - 120 && y > canvas.height - 120) {
        input.dashPressed = true;
      }
    }
    event.preventDefault();
  }
  function touchMove(event) {
    for (const touch of event.changedTouches) {
      if (touch.identifier !== joyId) continue;
      const rect = canvas.getBoundingClientRect();
      const x = (touch.clientX - rect.left) * (canvas.width / rect.width);
      const y = (touch.clientY - rect.top) * (canvas.height / rect.height);
      let dx = (x - joyOrigin.x) / 60;
      let dy = (y - joyOrigin.y) / 60;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      input.joyX = dx;
      input.joyY = dy;
    }
    event.preventDefault();
  }
  function touchEnd(event) {
    for (const touch of event.changedTouches) {
      if (touch.identifier === joyId) {
        joyId = null;
        input.joyActive = false;
        input.joyX = 0;
        input.joyY = 0;
      }
    }
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('mouseup', mouseUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('touchstart', touchStart, { passive: false });
  canvas.addEventListener('touchmove', touchMove, { passive: false });
  canvas.addEventListener('touchend', touchEnd);
  canvas.addEventListener('touchcancel', touchEnd);

  input.updateMove = updateMove;
  /** Clear the one-frame pressed flags after the update step has read them. */
  input.endFrame = function endFrame() {
    input.dashPressed = false;
    input.bombPressed = false;
    input.pausePressed = false;
    input.confirmPressed = false;
    input.restartPressed = false;
    input.mutePressed = false;
    input.choice = -1;
  };
  return input;
}
