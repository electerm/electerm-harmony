// Vite config used to build the electerm *frontend* for the HarmonyOS
// (ArkWeb) app.
//
// On the device every asset is served by the local Node.js server on
// 127.0.0.1, so a request is not free: the WebView keeps only a handful of
// connections open and node answers them one at a time. The stock web build
// emits ~250 chunks, 138 of which the first screen pulls in — that alone
// measured ~2.2 s of launch time on the Android sibling.
//
// Keep the renderer and worker self-contained. The small bootstrap entry
// has one optional import for Electerm Remote. Load that only on connect,
// keeping startup at three scripts.
//
// `codeSplitting: false` rejects multiple inputs, so the build runs once per
// entry (see build-src/web/build.mjs) and the per-entry CSS is concatenated.
import { defineConfig } from 'vite'
import { mobileRenderer } from '../../src/mobile/renderer.js'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { cwd, version } from '../vite/common.js'
import def from '../vite/def.js'

// index.pug loads `js/basic-<version>.js`; basic.js then injects
// `js/electerm-<version>.js` itself (see loadScript), and the worker is spawned
// from `js/worker-<version>.js` — all three must stay separate files.
const ENTRIES = {
  electerm: resolve(cwd, 'src/client/entry-web/electerm.tsx'),
  basic: resolve(cwd, 'src/client/entry-web/basic.ts'),
  worker: resolve(cwd, 'src/client/entry-web/worker.ts')
}

// Keep this order: it decides how the per-entry CSS files are concatenated.
export const entryNames = ['electerm', 'basic', 'worker']

export function createConfig (name, outDir, clientDir) {
  return defineConfig({
    plugins: [
      ...mobileRenderer(clientDir),
      react({ include: /\.(mdx|js|jsx|ts|tsx|mjs)$/ })
    ],
    define: def,
    publicDir: false,
    legacy: {
      inconsistentCjsInterop: true
    },
    resolve: {
      alias: {
        ...(clientDir && { '../electerm-react': clientDir }),
        'ironrdp-wasm': resolve(cwd, 'node_modules/ironrdp-wasm/pkg/rdp_client.js'),
        '@novnc/novnc/core/rfb': resolve(cwd, 'node_modules/@novnc/novnc/core/rfb.js'),
        // @xterm/addon-ligatures pulls in lru-cache which touches
        // node:diagnostics_channel at import time; stub it for the browser.
        'node:diagnostics_channel': resolve(cwd, 'build-src/vite/diagnostics-channel-stub.js'),
        diagnostics_channel: resolve(cwd, 'build-src/vite/diagnostics-channel-stub.js')
      }
    },
    optimizeDeps: {
      exclude: ['ironrdp-wasm']
    },
    root: resolve(cwd),
    build: {
      target: 'esnext',
      cssCodeSplit: false,
      emptyOutDir: false,
      // Output the built frontend *inside* the resfile Node.js project so the
      // backend (which serves `dist/assets`) finds it at runtime on device.
      outDir,
      rollupOptions: {
        input: { [name]: ENTRIES[name] },
        output: {
          format: 'esm',
          codeSplitting: name === 'basic',
          entryFileNames: `js/[name]-${version}.js`,
          chunkFileNames: `chunk/[name]-${version}-[hash].js`,
          assetFileNames: chunkInfo => {
            const { name } = chunkInfo
            if (/\.(png|jpe?g|gif|svg|webp|ico|bmp)$/i.test(name)) {
              return `images/${name}`
            } else if (name && name.endsWith('.css')) {
              return `css/style-${version}[extname]`
            } else {
              return 'assets/[name]-[hash][extname]'
            }
          }
        }
      }
    }
  })
}
