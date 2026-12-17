// Shared movement input, written by the keyboard hook and the on-screen
// joystick and read by the character controller each frame.
//
// It is a single mutable object, never React state: the controller reads it in
// its own `useFrame`, so keeping it out of state avoids a re-render on every key
// or thumb move, and a shared object lets the keyboard and touch controls drive
// the same controller without either knowing about the other.
export const input = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
  run: false,
  sneak: false,
  break: false,
  place: false,
};

/** The frame consumes deltas, not a queue of pointer events. */
export const look = { x: 0, y: 0 };

/** Clear pointer motion as well as held keys on blur or menu entry. */
export const resetInput = () => {
  look.x = look.y = 0;
  Object.keys(input).forEach((action) => {
    input[action] = false;
  });
};
