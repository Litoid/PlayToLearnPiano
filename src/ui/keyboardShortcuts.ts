// made by alienGraphs | Desktop keyboard-to-piano note mapping and shortcut bindings

// ===== KEYBOARD MAP (C4-C5 & C3-B3) =====
export const KEY_TO_MIDI: Record<string, number> = {
  a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72,
  z: 48, x: 50, c: 52, v: 53, b: 55, n: 57, m: 59,
};

// ===== SHORTCUT BINDER =====
export function bindDesktopKeyboard(handlers: {
  isEnabled: () => boolean;
  onTogglePlay: () => void;
  onPress: (midi: number) => void;
  onRelease: (midi: number) => void;
  onSustainChange?: (down: boolean) => void;
}): void {
  window.addEventListener('keydown', (e) => {
    if (!handlers.isEnabled() || e.repeat) return;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      handlers.onTogglePlay();
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      handlers.onSustainChange?.(true);
      return;
    }
    const midi = KEY_TO_MIDI[e.key.toLowerCase()];
    if (midi !== undefined) handlers.onPress(midi);
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      handlers.onSustainChange?.(false);
      return;
    }
    const midi = KEY_TO_MIDI[e.key.toLowerCase()];
    if (midi !== undefined) handlers.onRelease(midi);
  });
}
