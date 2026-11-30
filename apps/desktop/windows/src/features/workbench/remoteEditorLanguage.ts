import { LanguageDescription, LanguageSupport } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { dotenvLanguage } from './remoteEditorConfigLanguage';
import { nginxLanguage } from './remoteEditorNginxLanguage';

export type RemoteEditorLanguageChoice = 'auto' | 'plain' | 'nginx' | 'properties' | 'dotenv' | 'shell' | 'json' | 'yaml';

const dockerfile = LanguageDescription.matchFilename(languages, 'Dockerfile');
const shell = LanguageDescription.matchFilename(languages, 'deploy.sh');
const json = LanguageDescription.matchFilename(languages, 'config.json');
const yaml = LanguageDescription.matchFilename(languages, 'config.yaml');
const properties = languages.find((language) => language.name === 'Properties files');

const dotenv = LanguageDescription.of({
  name: 'Dotenv',
  load: async () => new LanguageSupport(dotenvLanguage),
});
const nginx = LanguageDescription.of({
  name: 'Nginx',
  load: async () => new LanguageSupport(nginxLanguage),
});

function alias(name: string, description: LanguageDescription | null | undefined): LanguageDescription | null {
  return description ? LanguageDescription.of({ name, load: () => description.load() }) : null;
}

const dockerfileVariants = alias('Dockerfile', dockerfile);
const makefile = alias('Makefile', shell);
const genericConfig = alias('Properties files', properties);
const manualLanguages = { nginx, properties: genericConfig, dotenv, shell, json, yaml };

function isNginxConfig(path: string, name: string): boolean {
  if (/^nginx.*\.conf$/i.test(name)) return true;
  return /(?:^|\/)nginx\/(?:conf\.d|sites-available|sites-enabled)\/[^/]+$/i.test(path);
}

export function remoteEditorLanguageDescription(path: string, choice: RemoteEditorLanguageChoice = 'auto'): LanguageDescription | null {
  if (choice === 'plain') return null;
  if (choice !== 'auto') return manualLanguages[choice] ?? null;

  const normalizedPath = path.replace(/\\/g, '/');
  const name = normalizedPath.split('/').pop() || normalizedPath;
  if (/^(?:\.env(?:\..+)?|.+\.env(?:\..+)?)$/i.test(name)) return dotenv;
  if (/^(?:Dockerfile(?:\..+)?|.+\.dockerfile)$/i.test(name)) return dockerfileVariants;
  if (/^Makefile$/i.test(name)) return makefile;
  if (isNginxConfig(normalizedPath, name)) return nginx;

  const detected = LanguageDescription.matchFilename(languages, name);
  if (detected) return detected;
  if (/\.conf$/i.test(name)) return genericConfig;
  return null;
}
