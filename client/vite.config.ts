import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const BUILD_ID =
  process.env.COMMIT_REF ||
  process.env.BUILD_ID ||
  process.env.DEPLOY_ID ||
  new Date().toISOString();

function emitVersionJsonPlugin(buildId: string): Plugin {
  return {
    name: 'emit-version-json',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ buildId }),
      });
    },
  };
}

export default defineConfig(({ command }) => {
  const effectiveBuildId = command === 'build' ? BUILD_ID : 'dev';
  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(effectiveBuildId),
    },
    plugins: [react(), tailwindcss(), emitVersionJsonPlugin(effectiveBuildId)],
    server: {
      port: 5173,
      host: '0.0.0.0',
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: ['es2020', 'chrome87', 'edge88', 'firefox78', 'safari14'],
    },
  };
});
