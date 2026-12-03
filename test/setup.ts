import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RegisteredFakeBiometrics } from './fakes'

/**
 * Stands in for the native `NitroModulesProxy` that NitroUI installs before JavaScript runs.
 * Tests register fake HybridObject classes by their Nitro name (e.g. `biometrics.Biometrics`).
 */
const registry = new Map<string, unknown>([['biometrics.Biometrics', RegisteredFakeBiometrics]])
const requested: string[] = []
const manifestPath = join(import.meta.dir, '../node_modules/nitro-core/package.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { version: string }

class FallbackHybridClass {}

const proxy = {
  version: manifest.version,
  getHybridClass(name: string): unknown {
    requested.push(name)
    return registry.get(name) ?? FallbackHybridClass
  },
  hasHybridClass(name: string): boolean {
    return registry.has(name)
  },
}

Object.assign(globalThis, {
  NitroModulesProxy: proxy,
  __nitroTestRegistry: { registry, requested },
})
