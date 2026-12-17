import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cliPath = path.resolve(__dirname, '../chson.js')

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8' })
}

describe('CLI commands', () => {
  it('help lists only validate and render', () => {
    const result = runCli(['--help'])
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('chson validate')
    expect(result.stdout).toContain('chson render markdown')
    expect(result.stdout).not.toMatch(/\bregistry\b|shadcn|\bpacks?\b/i)
  })

  it('rejects the removed registry command', () => {
    const result = runCli(['registry', 'init', 'cheatsheets'])
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('Usage:')
  })
})
