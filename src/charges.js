// Colours for partial charges. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
const RED = [196, 48, 43],
  MIDDLE = [226, 226, 222],
  BLUE = [38, 92, 190];
/** The end of the scale: the largest charge without its sign, so that zero is always in the middle. */
export const reach = (charges) => Math.max(0.01, ...charges.map(Math.abs));
/** Red for negative, pale grey for none, blue for positive. */
export function chargeColour(charge, max) {
  const t = Math.max(-1, Math.min(1, charge / max)),
    end = t < 0 ? RED : BLUE;
  return (
    '#' +
    MIDDLE.map((m, i) =>
      Math.round(m + (end[i] - m) * Math.abs(t))
        .toString(16)
        .padStart(2, '0'),
    ).join('')
  );
}
/** With a sign, so that the number says the same as the colour. */
export const signed = (v, digits = 2) => {
  const s = Math.abs(v).toFixed(digits);
  return Number(s) === 0 ? s : (v < 0 ? '−' : '+') + s;
};
