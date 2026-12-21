import type { HostKeyChallenge, SessionSnapshot } from '../../types';

export interface TerminalTab {
  id: string;
  serverId: string;
  sequence: number;
  session: SessionSnapshot | null;
  hostKey: HostKeyChallenge | null;
  busy: boolean;
}

export const MAX_TERMINAL_TABS = 8;

export function nextTerminalSequence(tabs: TerminalTab[], serverId: string): number {
  return tabs.reduce((maximum, tab) => tab.serverId === serverId ? Math.max(maximum, tab.sequence) : maximum, 0) + 1;
}

export function terminalTabLabel(serverName: string, tabs: TerminalTab[], tab: TerminalTab): string {
  const count = tabs.filter((item) => item.serverId === tab.serverId).length;
  return count > 1 ? `${serverName} · ${tab.sequence}` : serverName;
}

/** Keeps the first connected session for each server, preserving tab order. */
export function connectedTabsByServer(tabs: TerminalTab[]): TerminalTab[] {
  const servers = new Set<string>();
  return tabs.filter((tab) => {
    if (tab.session?.state !== 'connected' || servers.has(tab.serverId)) return false;
    servers.add(tab.serverId);
    return true;
  });
}

/** Coordinates UI removal with in-flight connection cleanup. */
export class TerminalTabLifecycle {
  private readonly pending = new Set<string>();
  private readonly closed = new Set<string>();

  begin(sessionId: string): boolean {
    if (this.closed.has(sessionId) || this.pending.has(sessionId)) return false;
    this.pending.add(sessionId);
    return true;
  }

  isClosed(sessionId: string): boolean {
    return this.closed.has(sessionId);
  }

  /** Returns true when the caller must clean up the now-settled session. */
  finish(sessionId: string): boolean {
    this.pending.delete(sessionId);
    return this.closed.has(sessionId);
  }

  /** Returns true when no connection is pending and cleanup can run now. */
  close(sessionId: string): boolean {
    this.closed.add(sessionId);
    return !this.pending.has(sessionId);
  }
}
