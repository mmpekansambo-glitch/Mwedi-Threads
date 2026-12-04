import { describe, expect, it } from 'vitest';
import { shiftOnScreen } from './use-keep-on-screen';

describe('shiftOnScreen', () => {
  it('leaves a popup that fits alone', () => {
    expect(shiftOnScreen(20, 300, 390)).toBe(0);
  });
  it('moves a popup hanging off the left edge to the right', () => {
    expect(shiftOnScreen(-150, 130, 390)).toBe(162);
  });
  it('moves a popup hanging off the right edge to the left', () => {
    expect(shiftOnScreen(200, 550, 390)).toBe(-172);
  });
  it('pins a popup wider than the screen to the left edge', () => {
    expect(shiftOnScreen(-40, 400, 390)).toBe(52);
  });
});
