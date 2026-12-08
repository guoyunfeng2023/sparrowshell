import type { ServerRecord, SessionSnapshot } from '../../types';

export interface AutomationTarget {
  server: ServerRecord;
  session: SessionSnapshot;
}

/** Use one connected session per server so duplicate terminal tabs never run a batch twice. */
export function deduplicatedAutomationTargets(
  tabs: ReadonlyArray<{ serverId: string; session: SessionSnapshot | null }>,
  servers: ReadonlyArray<ServerRecord>,
): AutomationTarget[] {
  const serversById = new Map(servers.map((server) => [server.id, server]));
  const targetedServerIds = new Set<string>();
  return tabs.flatMap((tab) => {
    const server = serversById.get(tab.serverId);
    if (tab.session?.state !== 'connected' || !server || targetedServerIds.has(tab.serverId)) return [];
    targetedServerIds.add(tab.serverId);
    return [{ server, session: tab.session }];
  });
}
