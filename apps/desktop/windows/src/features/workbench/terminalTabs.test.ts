import { describe, expect, it } from 'vitest';
import type { SessionSnapshot } from '../../types';
import {
  connectedTabsByServer,
  MAX_TERMINAL_TABS,
  nextTerminalSequence,
  TerminalTabLifecycle,
  terminalTabLabel,
} from './terminalTabs';
import type { TerminalTab } from './terminalTabs';

function session(tab: TerminalTab, state: SessionSnapshot['state'] = 'connected'): SessionSnapshot {
  return { target: { serverId: tab.serverId, sessionId: tab.id, generation: 1 }, state, channelId: state === 'connected' ? `channel-${tab.id}` : null, errorCode: null };
}

function tab(id: string, serverId = 'server-1', sequence = 1, connected = false): TerminalTab {
  const value: TerminalTab = { id, serverId, sequence, session: null, hostKey: null, busy: false };
  if (connected) value.session = session(value);
  return value;
}

describe('terminal tab numbering and labels', () => {
  it('starts at one and allocates per server', () => {
    expect(nextTerminalSequence([], 'server-1')).toBe(1);
    const tabs = [tab('1', 'server-1', 1), tab('2', 'server-1', 2), tab('3', 'server-2', 1)];
    expect(nextTerminalSequence(tabs, 'server-1')).toBe(3);
    expect(nextTerminalSequence(tabs, 'server-2')).toBe(2);
  });

  it('never reuses a sequence after another tab closes', () => {
    const remaining = [tab('1', 'server-1', 1), tab('3', 'server-1', 3)];
    expect(nextTerminalSequence(remaining, 'server-1')).toBe(4);
  });

  it('shows the same stable label in the tab bar and overflow list', () => {
    const first = tab('1', 'server-1', 1);
    const third = tab('3', 'server-1', 3);
    const tabs = [first, third];
    expect(terminalTabLabel('生产服务器', tabs, first)).toBe('生产服务器 · 1');
    expect(terminalTabLabel('生产服务器', tabs, third)).toBe('生产服务器 · 3');
    expect(terminalTabLabel('生产服务器', [first], first)).toBe('生产服务器');
  });

  it('retains the existing total tab limit', () => {
    expect(MAX_TERMINAL_TABS).toBe(8);
  });
});

describe('connected automation target selection', () => {
  it('deduplicates by server and chooses the first connected session', () => {
    const disconnected = tab('1', 'server-1', 1);
    const firstConnected = tab('2', 'server-1', 2, true);
    const secondConnected = tab('3', 'server-1', 3, true);
    const otherServer = tab('4', 'server-2', 1, true);
    const targets = connectedTabsByServer([disconnected, firstConnected, secondConnected, otherServer]);
    expect(targets.map((item) => item.id)).toEqual(['2', '4']);
  });

  it('omits servers without a connected tab', () => {
    expect(connectedTabsByServer([tab('1'), tab('2', 'server-1', 2)])).toEqual([]);
  });
});

describe('terminal close lifecycle', () => {
  it('cleans immediately when no connection is pending', () => {
    const lifecycle = new TerminalTabLifecycle();
    expect(lifecycle.close('session-1')).toBe(true);
    expect(lifecycle.isClosed('session-1')).toBe(true);
    expect(lifecycle.begin('session-1')).toBe(false);
  });

  it('defers cleanup until a pending connection settles and rejects late results', () => {
    const lifecycle = new TerminalTabLifecycle();
    expect(lifecycle.begin('session-1')).toBe(true);
    expect(lifecycle.close('session-1')).toBe(false);
    expect(lifecycle.isClosed('session-1')).toBe(true);
    expect(lifecycle.finish('session-1')).toBe(true);
  });

  it('also cleans after a failed connection and isolates other tabs', () => {
    const lifecycle = new TerminalTabLifecycle();
    expect(lifecycle.begin('session-1')).toBe(true);
    expect(lifecycle.begin('session-2')).toBe(true);
    lifecycle.close('session-1');
    expect(lifecycle.finish('session-1')).toBe(true);
    expect(lifecycle.isClosed('session-2')).toBe(false);
    expect(lifecycle.finish('session-2')).toBe(false);
  });

  it('prevents duplicate connection requests for the same tab', () => {
    const lifecycle = new TerminalTabLifecycle();
    expect(lifecycle.begin('session-1')).toBe(true);
    expect(lifecycle.begin('session-1')).toBe(false);
  });
});
