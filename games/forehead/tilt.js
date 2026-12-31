// Works out an answer from the angles in a deviceorientation event, however the phone is turned.
// ready means the phone has been upright since the last answer, so one nod counts once.
export function readTilt(ready, beta, gamma) {
  if (beta === null || gamma === null) return { ready, answer: null };
  const rad = Math.PI / 180;
  const up = Math.cos(beta * rad) * Math.cos(gamma * rad); // 1 with the screen to the ceiling, -1 to the floor
  if (Math.abs(up) < 0.35) return { ready: true, answer: null };
  if (!ready || Math.abs(up) < 0.6) return { ready, answer: null };
  return { ready: false, answer: up < 0 };
}
