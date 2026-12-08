export function nextTerminalTabSequence(
  tabs: ReadonlyArray<{ serverId: string; sequence: number }>,
  serverId: string,
): number {
  return tabs
    .filter((tab) => tab.serverId === serverId)
    .reduce((maximum, tab) => Math.max(maximum, tab.sequence), 0) + 1;
}

export function terminalTabDisplayName(
  serverName: string,
  sequence: number,
  sameServerTabCount: number,
): string {
  return sameServerTabCount > 1 ? `${serverName} · ${sequence}` : serverName;
}

/** Close immediately, then clean up again if an in-flight connection finishes later. */
export function closeTerminalTabSession(
  sessionId: string,
  pending: Promise<void> | undefined,
  closeSession: (sessionId: string) => Promise<void>,
): void {
  const closeQuietly = () => { void closeSession(sessionId).catch(() => {}); };
  closeQuietly();
  if (pending) void pending.catch(() => {}).then(closeQuietly);
}
