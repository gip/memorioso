import { requireRegistryPair } from '../core/src/registry-config'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const PRODUCTION_API_ORIGIN = 'https://www.memorioso.xyz'
const STAGE_API_ORIGIN = 'https://worldlibro.vercel.app'

function extensionManifest(apiOrigin: string, outputDirectory: string, stage: boolean, version: string): Plugin {
  return {
    name: 'libro-extension-manifest',
    async closeBundle() {
      const source = resolve(import.meta.dirname, 'public/manifest.json')
      const output = resolve(outputDirectory, 'manifest.json')
      const manifest = JSON.parse(await readFile(source, 'utf8')) as {
        name: string
        description: string
        version: string
        host_permissions: string[]
      }
      const origin = new URL(apiOrigin).origin
      manifest.version = version
      manifest.host_permissions = [
        'https://worldchain-mainnet.gateway.tenderly.co/*',
        'https://480.rpc.thirdweb.com/*',
        'https://worldchain-mainnet.g.alchemy.com/*',
        'https://bridge.worldcoin.org/*',
        `${origin}/*`,
      ]
      if (stage) {
        manifest.name = `${manifest.name} (Stage)`
        manifest.description = `${manifest.description} Stage API: ${origin}.`
      }
      await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`)
    },
  }
}

export default defineConfig(async ({ mode, command }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  if (command === 'build') requireRegistryPair(env)
  const stage = mode === 'stage'
  const apiOrigin = env.VITE_MEMORIOSO_APP_URL || (stage ? STAGE_API_ORIGIN : PRODUCTION_API_ORIGIN)
  const outputDirectory = resolve(import.meta.dirname, stage ? 'dist-stage' : 'dist')
  const packageJson = JSON.parse(
    await readFile(resolve(import.meta.dirname, 'package.json'), 'utf8')
  ) as { version: string }
  return {
    root: import.meta.dirname,
    publicDir: resolve(import.meta.dirname, 'public'),
    define: {
      'process.env.NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS': JSON.stringify(env.NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS || process.env.NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS || ''),
      'process.env.NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS': JSON.stringify(env.NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS || process.env.NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS || ''),
      'process.env.NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS': JSON.stringify(env.NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS || process.env.NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS || ''),
      'import.meta.env.VITE_MEMORIOSO_APP_URL': JSON.stringify(apiOrigin),
    },
    plugins: [extensionManifest(apiOrigin, outputDirectory, stage, packageJson.version)],
    build: {
      outDir: outputDirectory,
      emptyOutDir: true,
      // Chrome supports modulepreload natively, so the polyfill chunk and its
      // preload links are dead weight and warn on chrome-extension:// pages.
      modulePreload: false,
      rollupOptions: {
        input: {
          popup: resolve(import.meta.dirname, 'popup.html'),
          sidepanel: resolve(import.meta.dirname, 'sidepanel.html'),
          options: resolve(import.meta.dirname, 'options.html'),
          'service-worker': resolve(import.meta.dirname, 'src/service-worker.ts'),
        },
        output: {
          entryFileNames: '[name].js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  }
})
