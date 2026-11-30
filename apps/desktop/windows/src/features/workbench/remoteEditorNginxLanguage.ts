import { StreamLanguage } from '@codemirror/language';
import { tags } from '@lezer/highlight';

interface NginxState {
  expectDirective: boolean;
}

const blockDirectives = new Set(['http', 'server', 'location', 'upstream', 'events']);
const commonDirectives = new Set(['listen', 'include', 'root', 'proxy_pass', 'server_name']);

/**
 * Display-only Nginx highlighting. It never evaluates configuration or changes
 * the remote document. URL and path tokens stop before `$` so variables remain
 * independently highlighted.
 */
export const nginxLanguage = StreamLanguage.define<NginxState>({
  name: 'nginx',
  startState: () => ({ expectDirective: true }),
  token(stream, state) {
    if (stream.sol()) state.expectDirective = true;
    if (stream.eatSpace()) return null;

    if (stream.peek() === '#') {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match(/^"(?:\\.|[^"\\])*"/) || stream.match(/^'(?:\\.|[^'\\])*'/)) {
      state.expectDirective = false;
      return 'string';
    }
    if (stream.match(/^(?:\$\{[A-Za-z_][A-Za-z0-9_]*\}|\$[A-Za-z_][A-Za-z0-9_]*)/)) {
      state.expectDirective = false;
      return 'variableName';
    }
    if (stream.match(/^(?:~\*?|\^~|=)/)) {
      state.expectDirective = false;
      return 'operator';
    }
    if (stream.match(/^[{};]/)) {
      state.expectDirective = false;
      return 'punctuation';
    }
    if (stream.match(/^https?:\/\/[^\s"'{};#$]*/i) || stream.match(/^\/[^\s"'{};#$]*/)) {
      state.expectDirective = false;
      return 'string';
    }
    if (stream.match(/^\[[0-9A-Fa-f:]+\](?::\d+)?/) || stream.match(/^\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?/)) {
      state.expectDirective = false;
      return 'number';
    }
    if (stream.match(/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:ms|s|m|h|d|w|k|g|%)?/i)) {
      state.expectDirective = false;
      return 'number';
    }
    if (stream.match(/^[A-Za-z_][A-Za-z0-9_]*/)) {
      const word = stream.current();
      const isDirective = state.expectDirective;
      state.expectDirective = false;
      if (isDirective) {
        const directive = word.toLowerCase();
        if (blockDirectives.has(directive)) return 'controlKeyword';
        if (commonDirectives.has(directive)) return 'keyword';
        return 'propertyName';
      }
      if (/^(?:on|off|true|false)$/i.test(word)) return 'bool';
      return 'string';
    }

    state.expectDirective = false;
    stream.next();
    return 'string';
  },
  tokenTable: {
    comment: tags.comment,
    controlKeyword: tags.controlKeyword,
    keyword: tags.keyword,
    propertyName: tags.propertyName,
    variableName: tags.variableName,
    string: tags.string,
    number: tags.number,
    bool: tags.bool,
    operator: tags.operator,
    punctuation: tags.punctuation,
  },
});
