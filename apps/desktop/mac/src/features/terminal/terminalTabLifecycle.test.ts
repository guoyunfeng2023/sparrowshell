import { describe, expect, it, vi } from 'vitest';
import { closeTerminalTabSession, nextTerminalTabSequence, terminalTabDisplayName } from './terminalTabLifecycle';

describe('terminal tab lifecycle', () => {
  it('closes a settled or unopened tab immediately', () => {
    const close = vi.fn().mockResolvedValue(undefined);
    closeTerminalTabSession('tab-1', undefined, close);
    expect(close).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledWith('tab-1');
  });

  it('cleans up again when an in-flight connection finishes after the tab closes', async () => {
    let finish = () => {};
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    const close = vi.fn().mockResolvedValue(undefined);
    closeTerminalTabSession('tab-2', pending, close);
    expect(close).toHaveBeenCalledOnce();
    finish();
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(2));
  });

  it('still performs deferred cleanup when the connection request fails', async () => {
    const pending = Promise.reject(new Error('missing credential'));
    const close = vi.fn().mockResolvedValue(undefined);
    closeTerminalTabSession('tab-3', pending, close);
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(2));
  });
});


describe('terminal tab numbering', () => {
  it('starts at one and increments independently for each server', () => {
    const tabs = [
      { serverId: 'server-a', sequence: 1 },
      { serverId: 'server-b', sequence: 1 },
      { serverId: 'server-a', sequence: 2 },
    ];
    expect(nextTerminalTabSequence([], 'server-a')).toBe(1);
    expect(nextTerminalTabSequence(tabs, 'server-a')).toBe(3);
    expect(nextTerminalTabSequence(tabs, 'server-b')).toBe(2);
  });

  it('does not reuse a sequence after an intermediate tab closes', () => {
    const remaining = [
      { serverId: 'server-a', sequence: 1 },
      { serverId: 'server-a', sequence: 3 },
    ];
    expect(nextTerminalTabSequence(remaining, 'server-a')).toBe(4);
  });

  it('shows the original name for one tab and stable numbers for duplicates', () => {
    expect(terminalTabDisplayName('Web A', 1, 1)).toBe('Web A');
    expect(terminalTabDisplayName('Web A', 1, 2)).toBe('Web A · 1');
    expect(terminalTabDisplayName('Web A', 3, 2)).toBe('Web A · 3');
  });
});
