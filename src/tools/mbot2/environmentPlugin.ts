import { resolve, relative, sep } from 'node:path';
import type { Plugin } from 'vite';
import { loadEnvironmentAssets } from './environmentAssets';

const moduleId = 'virtual:mbot2-environments';
const resolvedId = '\0' + moduleId;

export function mbot2Environments(): Plugin {
  const directory = resolve('src/tools/mbot2/environments');
  return {
    name: 'mbot2-environments',
    resolveId(id) {
      if (id === moduleId) return resolvedId;
    },
    load(id) {
      if (id !== resolvedId) return;
      this.addWatchFile(directory);
      const assets = loadEnvironmentAssets(directory);
      if (!assets.length) throw new Error('No mBot2 environments found');
      const imports = assets.map(({ svgPath }, index) => {
        this.addWatchFile(svgPath);
        this.addWatchFile(resolve(svgPath, '../environment.json'));
        const path = '/' + relative(process.cwd(), svgPath).split(sep).join('/');
        return `import svg${index} from ${JSON.stringify(path + '?url&no-inline')};`;
      });
      const entries = assets.map(({ metadata, png }, index) =>
        `{ metadata: ${JSON.stringify(metadata)}, svgUrl: svg${index}, pngBase64: ${JSON.stringify(png.toString('base64'))} }`
      );
      return `${imports.join('\n')}\nexport default [${entries.join(',\n')}];`;
    },
    configureServer(server) {
      server.watcher.add(directory);
      function reload(path: string) {
        if (!path.startsWith(directory + sep)) return;
        const module = server.moduleGraph.getModuleById(resolvedId);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      }
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload);
    },
  };
}
