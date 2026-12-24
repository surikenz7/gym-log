import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { transformWithEsbuild, type Plugin } from 'vite';

/**
 * Serves `virtual:lang/<id>`: one language's translations as `{ English text: translation }`.
 *
 * The translations are written in src/i18n/partN.ts as rows of all nine languages, which is the
 * easiest way to edit them. Bundling that as-is shipped ~270 KB of text in every start-up, so this
 * plugin cuts it per language at build time and the app loads only the language in use (~30 KB).
 */
const COLS = ['cs', 'sk', 'pl', 'de', 'es', 'fr', 'it', 'pt', 'uk'];
const PREFIX = 'virtual:lang/';

export function i18nSplit(stringsFile = 'src/i18n/strings.ts'): Plugin {
  const root = resolve(stringsFile);
  const parts = () =>
    [...readFileSync(root, 'utf8').matchAll(/from '\.\/(part\d+)'/g)].map((m) => resolve(dirname(root), `${m[1]}.ts`));

  return {
    name: 'i18n-split',
    resolveId(id) {
      return id.startsWith(PREFIX) ? '\0' + id : null;
    },
    async load(id) {
      if (!id.startsWith('\0' + PREFIX)) return null;
      const col = COLS.indexOf(id.slice(PREFIX.length + 1));
      if (col < 0) this.error(`unknown language in ${id}`);
      const out: Record<string, string> = {};
      this.addWatchFile(root);
      for (const file of parts()) {
        this.addWatchFile(file);
        const { code } = await transformWithEsbuild(readFileSync(file, 'utf8'), file, { loader: 'ts', format: 'esm' });
        const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
        for (const table of Object.values(mod) as Record<string, string[]>[])
          for (const [en, row] of Object.entries(table)) if (row[col]) out[en] = row[col];
      }
      return `export default ${JSON.stringify(out)};`;
    },
  };
}
