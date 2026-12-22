import type { ISearchOptions } from '@xterm/addon-search';

export const TERMINAL_SEARCH_DEBOUNCE_MS = 150;

export const terminalRuntimeOptions = {
  allowProposedApi: true,
  scrollback: 5000,
} as const;

export type TerminalSearchDirection = 'previous' | 'next';
export type TerminalSearchKeyAction = TerminalSearchDirection | 'close' | null;

export function isTerminalSearchShortcut(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
  active: boolean,
): boolean {
  return active && event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f';
}

export function terminalSearchKeyAction(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'isComposing' | 'keyCode'>,
  composing = false,
): TerminalSearchKeyAction {
  if (composing || event.isComposing || event.keyCode === 229) return null;
  if (event.key === 'Escape') return 'close';
  if (event.key === 'ArrowUp') return 'previous';
  if (event.key === 'ArrowDown') return 'next';
  if (event.key === 'Enter') return event.shiftKey ? 'previous' : 'next';
  return null;
}

export function terminalSearchResultsLabel(resultIndex: number, resultCount: number): string {
  if (resultCount === 0) return '0 / 0';
  return resultIndex >= 0 ? `${resultIndex + 1} / ${resultCount}` : `— / ${resultCount}`;
}

export function terminalSearchDecorations(theme: 'dark' | 'light'): NonNullable<ISearchOptions['decorations']> {
  return theme === 'dark' ? {
    matchBackground: '#36584d',
    matchBorder: '#65d6b1',
    matchOverviewRuler: '#65d6b1',
    activeMatchBackground: '#a85d18',
    activeMatchBorder: '#f0a34a',
    activeMatchColorOverviewRuler: '#f0a34a',
  } : {
    matchBackground: '#c9e9dc',
    matchBorder: '#5a9c83',
    matchOverviewRuler: '#147a5b',
    activeMatchBackground: '#f2c66d',
    activeMatchBorder: '#b97716',
    activeMatchColorOverviewRuler: '#b97716',
  };
}
