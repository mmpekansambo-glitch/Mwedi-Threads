import { useCallback, useRef } from 'react';

// Space kept between a popup and the screen edge.
const EDGE = 12;

// How far a popup must move sideways so it sits fully on screen.
// Returns 0 when it already fits.
export function shiftOnScreen(left: number, right: number, screenWidth: number, edge = EDGE): number {
  if (right - left >= screenWidth - edge * 2) return edge - left;
  if (left < edge) return edge - left;
  if (right > screenWidth - edge) return screenWidth - edge - right;
  return 0;
}

// Ref for a wheel popup that opens next to its field. On a narrow screen the
// popup can hang past the left or right edge; this nudges it sideways so it
// stays fully on screen, and nudges it again if the screen is resized.
export function useKeepOnScreen<T extends HTMLElement>() {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((node: T | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!node) return;
    const place = () => {
      node.style.translate = '';
      const box = node.getBoundingClientRect();
      const screenWidth = document.documentElement.clientWidth || window.innerWidth;
      const shift = shiftOnScreen(box.left, box.right, screenWidth);
      if (shift) node.style.translate = `${Math.round(shift)}px 0`;
    };
    place();
    window.addEventListener('resize', place);
    cleanup.current = () => window.removeEventListener('resize', place);
  }, []);
}
