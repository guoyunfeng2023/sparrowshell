import { describe, expect, it } from 'vitest';
import {
  isTerminalSearchShortcut,
  TERMINAL_SEARCH_DEBOUNCE_MS,
  terminalRuntimeOptions,
  terminalSearchDecorations,
  terminalSearchKeyAction,
  terminalSearchResultsLabel,
} from './terminalSearch';

const shortcut = (key: string, modifiers = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...modifiers });
const searchKey = (key: string, modifiers = {}) => ({ key, shiftKey: false, isComposing: false, keyCode: 0, ...modifiers });

describe('terminal search shortcut', () => {
  it('opens only Ctrl+F on the active terminal', () => {
    expect(isTerminalSearchShortcut(shortcut('f', { ctrlKey: true }), true)).toBe(true);
    expect(isTerminalSearchShortcut(shortcut('F', { ctrlKey: true }), true)).toBe(true);
    expect(isTerminalSearchShortcut(shortcut('f', { ctrlKey: true }), false)).toBe(false);
    expect(isTerminalSearchShortcut(shortcut('f'), true)).toBe(false);
  });

  it('does not capture Command+F, modified shortcuts or normal input', () => {
    expect(isTerminalSearchShortcut(shortcut('f', { metaKey: true }), true)).toBe(false);
    expect(isTerminalSearchShortcut(shortcut('f', { ctrlKey: true, altKey: true }), true)).toBe(false);
    expect(isTerminalSearchShortcut(shortcut('f', { ctrlKey: true, shiftKey: true }), true)).toBe(false);
    expect(isTerminalSearchShortcut(shortcut('x', { ctrlKey: true }), true)).toBe(false);
  });
});

describe('terminal search keyboard navigation', () => {
  it.each([
    ['Enter', {}, 'next'],
    ['Enter', { shiftKey: true }, 'previous'],
    ['ArrowDown', {}, 'next'],
    ['ArrowUp', {}, 'previous'],
    ['Escape', {}, 'close'],
  ])('maps %s to the expected search action', (key, modifiers, action) => {
    expect(terminalSearchKeyAction(searchKey(key, modifiers))).toBe(action);
  });

  it('ignores unrelated keys and IME composition', () => {
    expect(terminalSearchKeyAction(searchKey('a'))).toBeNull();
    expect(terminalSearchKeyAction(searchKey('Enter', { isComposing: true }))).toBeNull();
    expect(terminalSearchKeyAction(searchKey('Enter', { keyCode: 229 }))).toBeNull();
    expect(terminalSearchKeyAction(searchKey('Enter'), true)).toBeNull();
  });
});

describe('terminal search presentation', () => {
  it('formats current and total matches', () => {
    expect(terminalSearchResultsLabel(2, 18)).toBe('3 / 18');
    expect(terminalSearchResultsLabel(-1, 0)).toBe('0 / 0');
    expect(terminalSearchResultsLabel(-1, 2001)).toBe('— / 2001');
  });

  it('enables proposed APIs, scrollback and the expected debounce', () => {
    expect(terminalRuntimeOptions).toEqual({ allowProposedApi: true, scrollback: 5000 });
    expect(TERMINAL_SEARCH_DEBOUNCE_MS).toBe(150);
  });

  it('uses distinct complete decoration colors for dark and light themes', () => {
    const dark = terminalSearchDecorations('dark');
    const light = terminalSearchDecorations('light');
    expect(dark.matchBackground).not.toBe(dark.activeMatchBackground);
    expect(light.matchBackground).not.toBe(light.activeMatchBackground);
    for (const colors of [dark, light]) {
      expect(colors.matchBackground).toMatch(/^#[0-9a-f]{6}$/i);
      expect(colors.activeMatchBackground).toMatch(/^#[0-9a-f]{6}$/i);
      expect(colors.matchOverviewRuler).toBeTruthy();
      expect(colors.activeMatchColorOverviewRuler).toBeTruthy();
    }
  });
});
