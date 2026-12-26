import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Terminal as Xterm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import { CaseSensitive, ChevronDown, ChevronUp, Clock3, RotateCcw, Search as SearchIcon, Sparkles, Square, Trash2, X } from 'lucide-react';
import { desktop } from '../../ipc/client';
import type { Locale, MessageKey } from '../../i18n';
import type { CommandHistoryEntry, SessionSnapshot } from '../../types';
import { CommandLineRecorder } from './commandRecorder';
import { getCommandCompletions, type CommandCompletion } from './commandCompletion';
import { getCompletionPosition, type CompletionPosition } from './completionPosition';
import { shouldDismissCompletion } from './completionDismissal';
import { TerminalFontSizeInput, terminalFonts } from './terminalOptions';
import { getCompletionSelectionIndex, shouldBypassTerminalKeyEvent, shouldSelectCompletionOnPointerMove, terminalCompletionKeyAction, type CompletionPointerPosition } from './terminalKeyboard';
import { isTerminalSearchShortcut, TERMINAL_SEARCH_DEBOUNCE_MS, terminalRuntimeOptions, terminalSearchDecorations, terminalSearchKeyAction, terminalSearchResultsLabel, type TerminalSearchDirection } from './terminalSearch';

type Translate = (key: MessageKey) => string;

type CompletionState = {
  items: CommandCompletion[];
  selected: number;
  input: string;
  selectionActive: boolean;
};

const emptyCompletion: CompletionState = { items: [], selected: 0, input: '', selectionActive: false };

const terminalThemes = {
  dark: { background: '#0b0f10', foreground: '#d7dedd', cursor: '#65d6b1', selectionBackground: '#26453c' },
  light: { background: '#f7f9f8', foreground: '#26332f', cursor: '#147a5b', selectionBackground: '#d5e9df' },
} as const;

export function Terminal({ session, fontFamily, fontSize, completionEnabled, theme, locale, active, t, onFontFamilyChange, onFontSizeChange, onCompletionEnabledChange, onHistory, onReconnect, onSelection }: { session: SessionSnapshot; fontFamily: string; fontSize: number; completionEnabled: boolean; theme: 'dark' | 'light'; locale: Locale; active: boolean; t: Translate; onFontFamilyChange: (fontFamily: string) => void; onFontSizeChange: (fontSize: number) => void; onCompletionEnabledChange: (enabled: boolean) => void; onHistory: () => void; onReconnect: () => void; onSelection: (selection: string) => void }) {
  const instance = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const completionPanel = useRef<HTMLElement>(null);
  const completionList = useRef<HTMLDivElement>(null);
  const terminal = useRef<Xterm | null>(null);
  const fitAddon = useRef<FitAddon | null>(null);
  const recorder = useRef<CommandLineRecorder | null>(null);
  const history = useRef<CommandHistoryEntry[]>([]);
  const current = useRef(session);
  const completion = useRef<CompletionState>(emptyCompletion);
  const completionPointer = useRef<CompletionPointerPosition | null>(null);
  const completionEnabledCurrent = useRef(completionEnabled);
  completionEnabledCurrent.current = completionEnabled;
  const [completionState, setCompletionState] = useState<CompletionState>(emptyCompletion);
  const [completionPosition, setCompletionPosition] = useState<CompletionPosition>({ left: 12, top: 41, maxHeight: 320 });
  const searchAddon = useRef<SearchAddon | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<number | null>(null);
  const searchComposing = useRef(false);
  const activeCurrent = useRef(active);
  activeCurrent.current = active;
  const themeCurrent = useRef(theme);
  themeCurrent.current = theme;
  const searchOpenCurrent = useRef(false);
  const searchQueryCurrent = useRef('');
  const searchCaseCurrent = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCaseSensitive, setSearchCaseSensitive] = useState(false);
  const [searchResults, setSearchResults] = useState({ resultIndex: -1, resultCount: 0 });

  const positionCompletion = () => {
    const container = instance.current;
    const xterm = terminal.current;
    const screen = host.current?.querySelector<HTMLElement>('.xterm-screen');
    if (!container || !xterm || !screen || xterm.cols === 0 || xterm.rows === 0) return;
    const containerRect = container.getBoundingClientRect();
    const screenRect = screen.getBoundingClientRect();
    if (containerRect.width === 0 || containerRect.height === 0 || screenRect.width === 0 || screenRect.height === 0) return;
    const cellWidth = screenRect.width / xterm.cols;
    const cellHeight = screenRect.height / xterm.rows;
    const next = getCompletionPosition({
      containerWidth: containerRect.width,
      containerHeight: containerRect.height,
      cursorLeft: screenRect.left - containerRect.left + xterm.buffer.active.cursorX * cellWidth,
      cursorTop: screenRect.top - containerRect.top + xterm.buffer.active.cursorY * cellHeight,
      cursorWidth: cellWidth,
      cursorHeight: cellHeight,
      popupWidth: completionPanel.current?.offsetWidth || Math.min(460, containerRect.width - 16),
      popupHeight: completionPanel.current?.offsetHeight || Math.min(360, containerRect.height - 16),
    });
    setCompletionPosition((previous) => previous.left === next.left && previous.top === next.top && previous.maxHeight === next.maxHeight ? previous : next);
  };

  const updateCompletion = (items: CommandCompletion[], input: string, selected = 0) => {
    const next: CompletionState = items.length ? { items, input, selected: Math.max(0, Math.min(selected, items.length - 1)), selectionActive: false } : emptyCompletion;
    completion.current = next;
    completionPointer.current = null;
    if (items.length) positionCompletion();
    setCompletionState(next);
  };

  const selectCompletion = (index: number) => {
    const state = completion.current;
    if (!state.items.length) return;
    const selected = Math.max(0, Math.min(index, state.items.length - 1));
    if (selected === state.selected && state.selectionActive) return;
    const next = { ...state, selected, selectionActive: true };
    completion.current = next;
    setCompletionState(next);
  };

  const trackCompletionPointer = (position: CompletionPointerPosition) => {
    completionPointer.current = position;
  };

  const selectCompletionFromPointer = (index: number, position: CompletionPointerPosition) => {
    const shouldSelect = shouldSelectCompletionOnPointerMove(completionPointer.current, position);
    completionPointer.current = position;
    if (shouldSelect) selectCompletion(index);
  };

  const closeCompletion = () => updateCompletion([], '');

  const runSearch = (direction: TerminalSearchDirection = 'next', incremental = false) => {
    const addon = searchAddon.current;
    const query = searchQueryCurrent.current;
    if (!addon) return false;
    if (!query) {
      addon.clearDecorations();
      terminal.current?.clearSelection();
      setSearchResults({ resultIndex: -1, resultCount: 0 });
      return false;
    }
    const options = {
      caseSensitive: searchCaseCurrent.current,
      regex: false,
      wholeWord: false,
      incremental,
      decorations: terminalSearchDecorations(themeCurrent.current),
    };
    return direction === 'previous' ? addon.findPrevious(query, options) : addon.findNext(query, options);
  };

  const closeSearch = (restoreFocus = true) => {
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
    searchTimer.current = null;
    searchOpenCurrent.current = false;
    searchQueryCurrent.current = '';
    searchCaseCurrent.current = false;
    searchComposing.current = false;
    searchAddon.current?.clearDecorations();
    terminal.current?.clearSelection();
    setSearchOpen(false);
    setSearchQuery('');
    setSearchCaseSensitive(false);
    setSearchResults({ resultIndex: -1, resultCount: 0 });
    if (restoreFocus) terminal.current?.focus();
  };

  const openSearch = () => {
    if (!activeCurrent.current) return;
    closeCompletion();
    searchOpenCurrent.current = true;
    setSearchOpen(true);
    requestAnimationFrame(() => {
      searchInput.current?.focus();
      searchInput.current?.select();
    });
  };

  const updateSearchQuery = (value: string) => {
    searchQueryCurrent.current = value;
    setSearchQuery(value);
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
    searchTimer.current = null;
    if (!value) {
      runSearch();
      return;
    }
    if (searchComposing.current) return;
    searchTimer.current = window.setTimeout(() => {
      searchTimer.current = null;
      runSearch('next', true);
    }, TERMINAL_SEARCH_DEBOUNCE_MS);
  };

  const toggleSearchCase = () => {
    const next = !searchCaseCurrent.current;
    searchCaseCurrent.current = next;
    setSearchCaseSensitive(next);
    runSearch('next', true);
  };

  const refreshCompletion = (manual = false) => {
    const line = recorder.current?.snapshot();
    if (!completionEnabledCurrent.current || current.current.state !== 'connected' || terminal.current?.buffer.active.type !== 'normal' || !line?.confident || line.cursor !== line.text.length || (!manual && line.text.trim().length < 2)) {
      closeCompletion();
      return;
    }
    updateCompletion(getCommandCompletions(line.text, history.current), line.text);
  };

  const applyCompletion = (index: number) => {
    const item = completion.current.items[index];
    const line = recorder.current?.snapshot();
    const session = current.current;
    if (!item || !line?.confident || line.cursor !== line.text.length || line.text !== completion.current.input || !item.command.startsWith(line.text) || session.state !== 'connected') {
      closeCompletion();
      return;
    }
    const suffix = item.command.slice(line.text.length);
    if (!suffix) return;
    recorder.current?.accept(suffix);
    void desktop.terminalWrite(session.target.sessionId, session.target.generation, Array.from(new TextEncoder().encode(suffix))).catch(() => {});
    closeCompletion();
    terminal.current?.focus();
  };

  useEffect(() => {
    const previous = current.current;
    current.current = session;
    if (previous.target.generation !== session.target.generation || previous.channelId !== session.channelId) {
      recorder.current?.clear();
      closeCompletion();
      closeSearch(false);
      if (terminal.current) terminal.current.write(`\r\n\u001b[33m[${t('newShellGeneration')} ${session.target.generation}]\u001b[0m\r\n`);
    }
    if (session.state !== 'connected') closeCompletion();
  }, [session, t]);

  useEffect(() => {
    if (!completionEnabled) closeCompletion();
  }, [completionEnabled]);

  useEffect(() => {
    const eventNode = (event: Event) => event.target instanceof Node ? event.target : null;
    const onPointerDown = (event: PointerEvent) => {
      if (!completion.current.items.length) return;
      if (shouldDismissCompletion(eventNode(event), [completionPanel.current])) closeCompletion();
    };
    const onWorkspaceScroll = (event: Event) => {
      if (!completion.current.items.length) return;
      if (shouldDismissCompletion(eventNode(event), [completionPanel.current])) closeCompletion();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('wheel', onWorkspaceScroll, { capture: true, passive: true });
    document.addEventListener('scroll', onWorkspaceScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('wheel', onWorkspaceScroll, true);
      document.removeEventListener('scroll', onWorkspaceScroll, true);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    history.current = [];
    void desktop.commandHistory(session.target.serverId, 100).then((entries) => {
      if (!cancelled) history.current = entries;
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [session.target.serverId]);

  useEffect(() => {
    if (!host.current) return;
    const lineRecorder = new CommandLineRecorder();
    recorder.current = lineRecorder;
    const xterm = new Xterm({ ...terminalRuntimeOptions, fontFamily, fontSize, theme: terminalThemes[theme], cursorBlink: true });
    const consumeSearchShortcut = (event: KeyboardEvent) => {
      if (!isTerminalSearchShortcut(event, activeCurrent.current)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (event.type === 'keydown' && !event.repeat) openSearch();
    };
    document.addEventListener('keydown', consumeSearchShortcut, true);
    document.addEventListener('keypress', consumeSearchShortcut, true);
    document.addEventListener('keyup', consumeSearchShortcut, true);
    xterm.attachCustomKeyEventHandler((event) => {
      if (isTerminalSearchShortcut(event, activeCurrent.current)) {
        if (event.type === 'keydown' && !event.repeat) openSearch();
        return false;
      }
      const state = completion.current;
      const action = terminalCompletionKeyAction(event, state.items.length > 0, state.selectionActive, completionEnabledCurrent.current);
      if (action === 'ignore') return false;
      if (action) {
        if (action === 'open') refreshCompletion(true);
        else if (action === 'close') closeCompletion();
        else if (action === 'previous' || action === 'next') {
          const index = state.selectionActive ? getCompletionSelectionIndex(state.selected, state.items.length, action) : action === 'next' ? 0 : state.items.length - 1;
          selectCompletion(index);
        } else applyCompletion(state.selected);
        return false;
      }
      if ((event.key === 'Tab' || event.key === 'Enter') && completion.current.items.length) closeCompletion();
      return !shouldBypassTerminalKeyEvent(event);
    });
    const fit = new FitAddon();
    const search = new SearchAddon({ highlightLimit: 2000 });
    xterm.loadAddon(fit);
    xterm.loadAddon(search);
    searchAddon.current = search;
    const searchResultsListener = search.onDidChangeResults((results) => setSearchResults(results));
    xterm.open(host.current);
    const paste = (event: Event) => {
      const text = (event as CustomEvent<string>).detail;
      if (typeof text === 'string') xterm.paste(text);
    };
    host.current.addEventListener('sparrowshell-terminal-paste', paste);
    terminal.current = xterm;
    fitAddon.current = fit;
    const frame = requestAnimationFrame(() => {
      if (host.current && host.current.clientWidth > 0) {
        fit.fit();
        const target = current.current.target;
        void desktop.terminalResize(target.sessionId, target.generation, xterm.cols, xterm.rows).catch(() => {});
      }
    });
    const input = xterm.onData((data) => {
      const session = current.current;
      if (session.state !== 'connected') return;
      void desktop.terminalWrite(session.target.sessionId, session.target.generation, Array.from(new TextEncoder().encode(data))).catch(() => {});
      for (const command of lineRecorder.accept(data)) {
        void desktop.recordCommand(session.target.serverId, command).then((entry) => {
          if (entry) history.current = [entry, ...history.current.filter((item) => item.command !== entry.command)].slice(0, 100);
        }).catch(() => {});
      }
      refreshCompletion();
    });
    xterm.onSelectionChange(() => onSelection(xterm.getSelection()));
    const resize = new ResizeObserver(() => {
      if (!host.current || host.current.clientWidth === 0 || host.current.clientHeight === 0) return;
      fit.fit();
      const target = current.current.target;
      void desktop.terminalResize(target.sessionId, target.generation, xterm.cols, xterm.rows).catch(() => {});
      positionCompletion();
    });
    resize.observe(host.current);
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void desktop.onTerminal((event) => {
      const session = current.current;
      if (event.target.sessionId === session.target.sessionId && event.target.generation === session.target.generation && event.channelId === session.channelId) {
        xterm.write(new Uint8Array(event.data), () => {
          if (completion.current.items.length) positionCompletion();
        });
      }
    }).then((dispose) => {
      if (disposed) dispose(); else unlisten = dispose;
    });
    return () => {
      disposed = true;
      unlisten?.();
      cancelAnimationFrame(frame);
      input.dispose();
      searchResultsListener.dispose();
      resize.disconnect();
      document.removeEventListener('keydown', consumeSearchShortcut, true);
      document.removeEventListener('keypress', consumeSearchShortcut, true);
      document.removeEventListener('keyup', consumeSearchShortcut, true);
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
      searchTimer.current = null;
      host.current?.removeEventListener('sparrowshell-terminal-paste', paste);
      xterm.dispose();
      terminal.current = null;
      fitAddon.current = null;
      searchAddon.current = null;
      recorder.current = null;
      completion.current = emptyCompletion;
    };
  }, []);

  useEffect(() => {
    if (!active) {
      closeSearch(false);
      return;
    }
    const frame = requestAnimationFrame(() => {
      const xterm = terminal.current;
      if (!xterm || !fitAddon.current || !host.current || host.current.clientWidth === 0) return;
      fitAddon.current.fit();
      const target = current.current.target;
      void desktop.terminalResize(target.sessionId, target.generation, xterm.cols, xterm.rows).catch(() => {});
      xterm.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);

  useEffect(() => {
    const xterm = terminal.current;
    if (!xterm) return;
    xterm.options.fontFamily = fontFamily;
    xterm.options.fontSize = fontSize;
    const frame = requestAnimationFrame(() => {
      if (!fitAddon.current || !host.current || host.current.clientWidth === 0) return;
      fitAddon.current.fit();
      const target = current.current.target;
      void desktop.terminalResize(target.sessionId, target.generation, xterm.cols, xterm.rows).catch(() => {});
    });
    return () => cancelAnimationFrame(frame);
  }, [fontFamily, fontSize]);

  useEffect(() => {
    if (terminal.current) terminal.current.options.theme = terminalThemes[theme];
    if (searchOpenCurrent.current && searchQueryCurrent.current) runSearch('next', true);
  }, [theme]);

  useLayoutEffect(() => {
    if (completionState.items.length) positionCompletion();
  }, [completionState.items, completionState.input, fontFamily, fontSize, active]);

  useEffect(() => {
    completionList.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [completionState.selected]);

  return <section className="terminal-instance" ref={instance} style={{ display: active ? 'flex' : 'none' }} aria-hidden={!active}>
    <div className="terminal-toolbar"><button className={`terminal-completion-toggle ${completionEnabled ? 'active' : ''}`} title={`${t(completionEnabled ? 'disableCompletion' : 'enableCompletion')} · Ctrl + Space\n${t('completionSources')}`} aria-label={t(completionEnabled ? 'disableCompletion' : 'enableCompletion')} aria-pressed={completionEnabled} disabled={!active} onClick={() => { onCompletionEnabledChange(!completionEnabled); if (completionEnabled) closeCompletion(); terminal.current?.focus(); }}>{t(completionEnabled ? 'disableCompletion' : 'enableCompletion')}</button><select className="terminal-font-select" title={t('terminalFont')} aria-label={t('terminalFont')} value={fontFamily} disabled={!active} onChange={(event) => onFontFamilyChange(event.target.value)}>{terminalFonts.map((font) => <option key={font.label} value={font.value}>{font.label}</option>)}</select><TerminalFontSizeInput value={fontSize} onChange={onFontSizeChange} className="terminal-font-size" aria-label={t('fontSize')} /><span className="encoding">UTF-8</span><button className="icon small app-tooltip" data-tooltip={t('interruptCommand')} aria-label={t('interruptCommand')} disabled={!active || session.state !== 'connected'} onClick={() => { const target = current.current.target; void desktop.terminalWrite(target.sessionId, target.generation, [3]).catch(() => {}); recorder.current?.clear(); closeCompletion(); terminal.current?.focus(); }}><Square size={13} /></button><button className="icon small app-tooltip" data-tooltip={`${t('terminalSearch')} · Ctrl + F`} aria-label={t('terminalSearch')} disabled={!active} onClick={openSearch}><SearchIcon size={14} /></button><button className="icon small app-tooltip" data-tooltip={t('commandHistory')} aria-label={t('commandHistory')} disabled={!active} onClick={onHistory}><Clock3 size={14} /></button><button className="icon small app-tooltip" data-tooltip={t('reconnect')} aria-label={t('reconnect')} disabled={!active} onClick={() => { closeSearch(false); onReconnect(); }}><RotateCcw size={14} /></button><button className="icon small app-tooltip" data-tooltip={t('clearTerminal')} aria-label={t('clearTerminal')} disabled={!active} onClick={() => { closeSearch(false); terminal.current?.clear(); onSelection(''); terminal.current?.focus(); }}><Trash2 size={14} /></button></div>
    <div className="terminal-canvas" ref={host} aria-label="SSH terminal" />
    {active && searchOpen && <section className="terminal-search" role="search" aria-label={t('terminalSearch')}>
      <SearchIcon size={13} />
      <input ref={searchInput} value={searchQuery} placeholder={t('terminalSearch')} aria-label={t('terminalSearch')} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(event) => updateSearchQuery(event.target.value)} onCompositionStart={() => { searchComposing.current = true; if (searchTimer.current !== null) window.clearTimeout(searchTimer.current); }} onCompositionEnd={() => { searchComposing.current = false; updateSearchQuery(searchQueryCurrent.current); }} onKeyDown={(event) => {
        const action = terminalSearchKeyAction(event.nativeEvent, searchComposing.current);
        if (!action) return;
        event.preventDefault();
        event.stopPropagation();
        if (action === 'close') closeSearch();
        else runSearch(action);
      }} />
      <span className="terminal-search-results" aria-live="polite">{terminalSearchResultsLabel(searchResults.resultIndex, searchResults.resultCount)}</span>
      <button className="icon small" aria-label={t('previousMatch')} onMouseDown={(event) => event.preventDefault()} onClick={() => runSearch('previous')}><ChevronUp size={14} /></button>
      <button className="icon small" aria-label={t('nextMatch')} onMouseDown={(event) => event.preventDefault()} onClick={() => runSearch('next')}><ChevronDown size={14} /></button>
      <button className={`icon small app-tooltip terminal-search-case ${searchCaseSensitive ? 'active' : ''}`} data-tooltip={t('caseSensitive')} aria-label={t('caseSensitive')} aria-pressed={searchCaseSensitive} onMouseDown={(event) => event.preventDefault()} onClick={toggleSearchCase}><CaseSensitive size={15} /></button>
      <button className="icon small" aria-label={t('close')} onMouseDown={(event) => event.preventDefault()} onClick={() => closeSearch()}><X size={14} /></button>
    </section>}
    {active && completionEnabled && completionState.items.length > 0 && <section className="terminal-completion" ref={completionPanel} style={{ left: completionPosition.left, top: completionPosition.top, maxHeight: completionPosition.maxHeight }} aria-label={t('smartCompletion')}>
      <header><span><Sparkles size={13} />{t('smartCompletion')}</span><kbd>Ctrl + Space</kbd><button className="icon small" aria-label={t('close')} onMouseDown={(event) => event.preventDefault()} onClick={() => { closeCompletion(); terminal.current?.focus(); }}><X size={13} /></button></header>
      <div className="terminal-completion-list" role="listbox" ref={completionList}>{completionState.items.map((item, index) => <button type="button" role="option" aria-selected={completionState.selectionActive && index === completionState.selected} className={completionState.selectionActive && index === completionState.selected ? 'selected' : ''} key={`${item.source}:${item.command}`} onMouseDown={(event) => event.preventDefault()} onMouseEnter={(event) => trackCompletionPointer({ x: event.clientX, y: event.clientY })} onMouseMove={(event) => selectCompletionFromPointer(index, { x: event.clientX, y: event.clientY })} onClick={() => applyCompletion(index)}>
        <div className="completion-command"><code><b>{item.command.slice(0, completionState.input.length)}</b>{item.command.slice(completionState.input.length)}</code>{item.highRisk && <em>{t('highRisk')}</em>}</div>
        <div className="completion-detail"><span>{item.description?.[locale] ?? t('fillOnly')}</span><small>{t(item.source === 'history' ? 'completionHistory' : 'completionCommon')}</small></div>
      </button>)}</div>
      <footer>{t(completionState.selectionActive ? 'completionHintSelected' : 'completionHint')}</footer>
    </section>}
  </section>;
}
