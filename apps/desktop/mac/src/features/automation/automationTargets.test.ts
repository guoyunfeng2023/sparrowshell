import { describe, expect, it } from 'vitest';
import { deduplicatedAutomationTargets } from './automationTargets';
import type { ServerRecord, SessionSnapshot } from '../../types';

function server(id: string, name: string): ServerRecord {
  return {
    id, folderId: null, name, host: `${id}.example.com`, port: 22, username: 'root',
    authType: 'password', privateKeyPathHint: null, jumpServerId: null,
    sortOrder: 0, revision: 1, updatedAt: '2026-12-08T00:00:00Z', deletedAt: null,
  };
}

function session(serverId: string, sessionId: string, state: SessionSnapshot['state'] = 'connected'): SessionSnapshot {
  return { target: { serverId, sessionId, generation: 1 }, state, channelId: state === 'connected' ? `channel-${sessionId}` : null, errorCode: null };
}

describe('automation target selection', () => {
  const servers = [server('server-a', 'Web A'), server('server-b', 'Web B')];

  it('uses only the first connected tab for a server with multiple terminals', () => {
    const targets = deduplicatedAutomationTargets([
      { serverId: 'server-a', session: session('server-a', 'tab-a1') },
      { serverId: 'server-a', session: session('server-a', 'tab-a2') },
    ], servers);
    expect(targets).toHaveLength(1);
    expect(targets[0].session.target.sessionId).toBe('tab-a1');
  });

  it('keeps different servers as separate targets and skips disconnected tabs', () => {
    const targets = deduplicatedAutomationTargets([
      { serverId: 'server-a', session: session('server-a', 'tab-a1', 'disconnected') },
      { serverId: 'server-a', session: session('server-a', 'tab-a2') },
      { serverId: 'server-b', session: session('server-b', 'tab-b1') },
      { serverId: 'server-b', session: null },
    ], servers);
    expect(targets.map((target) => target.session.target.sessionId)).toEqual(['tab-a2', 'tab-b1']);
  });

  it('does not create a target for a deleted server', () => {
    expect(deduplicatedAutomationTargets([
      { serverId: 'missing', session: session('missing', 'tab-missing') },
    ], servers)).toEqual([]);
  });
});
