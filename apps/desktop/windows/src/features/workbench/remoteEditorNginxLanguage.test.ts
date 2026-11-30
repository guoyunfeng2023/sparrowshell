import { EditorState } from '@codemirror/state';
import { ensureSyntaxTree } from '@codemirror/language';
import { describe, expect, it } from 'vitest';
import { nginxLanguage } from './remoteEditorNginxLanguage';

function parse(source: string) {
  const state = EditorState.create({ doc: source, extensions: [nginxLanguage] });
  const tree = ensureSyntaxTree(state, source.length, 1000);
  return { state, nodes: tree?.toString() ?? '' };
}

describe('Nginx syntax highlighting', () => {
  it('distinguishes configuration directives and value tokens', () => {
    const source = [
      '# Production server',
      'http {',
      '  server {',
      '    listen 8080;',
      '    server_name example.test;',
      '    location ~* \\.php$ {',
      '      proxy_pass http://$backend;',
      '      root /var/www/$host;',
      '      client_max_body_size 10m;',
      '      proxy_read_timeout 30s;',
      '      gzip on;',
      '    }',
      '  }',
      '}',
    ].join('\n');
    const { nodes } = parse(source);
    for (const token of ['comment', 'controlKeyword', 'keyword', 'propertyName', 'string', 'number', 'variableName', 'bool', 'operator', 'punctuation']) {
      expect(nodes).toContain(token);
    }
  });

  it('keeps commented directives entirely inside the comment token', () => {
    const { nodes } = parse('# server_name disabled.example;');
    expect(nodes).toContain('comment');
    expect(nodes).not.toContain('propertyName');
    expect(nodes).not.toContain('controlKeyword');
  });

  it('highlights variables embedded in URLs and paths independently', () => {
    const { nodes } = parse('proxy_pass http://$backend;\nroot /var/www/${host};');
    expect(nodes).toContain('string');
    expect(nodes).toContain('variableName');
  });

  it('never modifies the parsed document', () => {
    const source = 'server {\n  listen 80;\n  server_name example.test;\n}';
    const { state } = parse(source);
    expect(state.doc.toString()).toBe(source);
  });
});
