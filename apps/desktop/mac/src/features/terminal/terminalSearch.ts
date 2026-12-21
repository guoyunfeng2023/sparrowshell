import type { ISearchOptions } from '@xterm/addon-search';

export type TerminalSearchDirection = 'previous' | 'next';
export type TerminalSearchShortcutAction = 'open' | 'ignore' | null;
export type TerminalSearchInputAction = TerminalSearchDirection | 'close' | null;
export type TerminalSearchResults = { resultIndex: number; resultCount: number };

export const emptyTerminalSearchResults: TerminalSearchResults = { resultIndex: -1, resultCount: 0 };

const searchDecorations = {
  dark: {
    matchBackground: '#50451f',
    matchBorder: '#8c7735',
    matchOverviewRuler: '#c5a84b',
    activeMatchBackground: '#a85f28',
    activeMatchBorder: '#ffd18a',
    activeMatchColorOverviewRuler: '#ffd18a',
  },
  light: {
    matchBackground: '#f1dfa0',
    matchBorder: '#c2a348',
    matchOverviewRuler: '#a98520',
    activeMatchBackground: '#efad55',
    activeMatchBorder: '#8d5317',
    activeMatchColorOverviewRuler: '#8d5317',
  },
} as const;

export function terminalSearchOptions(caseSensitive: boolean, theme: 'dark' | 'light'): ISearchOptions {
  return { caseSensitive, decorations: searchDecorations[theme] };
}

/** Keep Command+F local to the active terminal instead of sending it to the remote shell. */
export function terminalSearchShortcutAction(
  event: Pick<KeyboardEvent, 'type' | 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>,
): TerminalSearchShortcutAction {
  const shortcut = event.metaKey && !event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'f';
  if (!shortcut) return null;
  return event.type === 'keydown' ? 'open' : 'ignore';
}

export function terminalSearchInputAction(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey'>,
): TerminalSearchInputAction {
  if (event.key === 'Escape') return 'close';
  if (event.key === 'Enter') return event.shiftKey ? 'previous' : 'next';
  return null;
}

export function terminalSearchResultLabel(results: TerminalSearchResults): string {
  if (results.resultCount <= 0) return '0 / 0';
  const current = results.resultIndex >= 0 ? String(results.resultIndex + 1) : '—';
  return `${current} / ${results.resultCount}`;
}
