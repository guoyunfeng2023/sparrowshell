import { describe, expect, it } from 'vitest';
import { emptyTerminalSearchResults, terminalSearchInputAction, terminalSearchOptions, terminalSearchResultLabel, terminalSearchShortcutAction } from './terminalSearch';

describe('terminal search shortcut', () => {
  const key = (type: string, value = 'f') => ({ type, key: value, ctrlKey: false, metaKey: true, altKey: false });

  it('opens on Command+F keydown and consumes the remaining key events', () => {
    expect(terminalSearchShortcutAction(key('keydown'))).toBe('open');
    expect(terminalSearchShortcutAction(key('keypress'))).toBe('ignore');
    expect(terminalSearchShortcutAction(key('keyup'))).toBe('ignore');
    expect(terminalSearchShortcutAction(key('keydown', 'F'))).toBe('open');
  });

  it('does not capture plain, Control or Alt-modified terminal input', () => {
    expect(terminalSearchShortcutAction({ ...key('keydown'), metaKey: false })).toBeNull();
    expect(terminalSearchShortcutAction({ ...key('keydown'), ctrlKey: true })).toBeNull();
    expect(terminalSearchShortcutAction({ ...key('keydown'), altKey: true })).toBeNull();
    expect(terminalSearchShortcutAction(key('keydown', 'x'))).toBeNull();
  });
});

describe('terminal search input keyboard', () => {
  it('navigates with Enter and Shift+Enter', () => {
    expect(terminalSearchInputAction({ key: 'Enter', shiftKey: false })).toBe('next');
    expect(terminalSearchInputAction({ key: 'Enter', shiftKey: true })).toBe('previous');
  });

  it('closes with Escape and leaves other editing keys untouched', () => {
    expect(terminalSearchInputAction({ key: 'Escape', shiftKey: false })).toBe('close');
    expect(terminalSearchInputAction({ key: 'Backspace', shiftKey: false })).toBeNull();
    expect(terminalSearchInputAction({ key: 'a', shiftKey: false })).toBeNull();
  });
});

describe('terminal search results and options', () => {
  it('formats empty, active and unpositioned result counts', () => {
    expect(terminalSearchResultLabel(emptyTerminalSearchResults)).toBe('0 / 0');
    expect(terminalSearchResultLabel({ resultIndex: 2, resultCount: 18 })).toBe('3 / 18');
    expect(terminalSearchResultLabel({ resultIndex: -1, resultCount: 2000 })).toBe('— / 2000');
  });

  it('uses plain-text case options and theme-specific decorations', () => {
    const dark = terminalSearchOptions(false, 'dark');
    const light = terminalSearchOptions(true, 'light');
    expect(dark.caseSensitive).toBe(false);
    expect(light.caseSensitive).toBe(true);
    expect(dark.regex).toBeUndefined();
    expect(dark.wholeWord).toBeUndefined();
    expect(dark.decorations).toBeDefined();
    expect(light.decorations).toBeDefined();
    expect(dark.decorations).not.toEqual(light.decorations);
  });
});
