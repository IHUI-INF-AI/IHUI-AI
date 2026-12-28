import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  acquireArtifactSampleSlot,
  artifactSampleActive,
  resetArtifactSampleState,
} from '../src/services/relay-magpie-artifacts-sample-api.js'
import {
  artifactSampleSlotSummary,
  artifactSampleSlotsPath,
} from '../src/services/relay-magpie-artifacts-sample-slots.js'

let root = ''
let prevDir: string | undefined
const ID = 'a'.repeat(26)

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-sample-slots-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  mkdirSync(join(root, 'artifacts', ID), { recursive: true })
})

afterEach(() => {
  resetArtifactSampleState()
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function writeExternal(running: number, waiting = 0): void {
  const now = Date.now()
  const entries = (count: number, base: number) =>
    Array.from({ length: count }, (_, i) => ({
      token: `external-${base}-${i}`,
      pid: process.pid,
      order: base + i,
      exp: now + 30_000,
    }))
  writeFileSync(
    artifactSampleSlotsPath(ID),
    JSON.stringify({
      version: 1,
      running: entries(running, 1),
      waiting: entries(waiting, 100),
    }),
  )
}

function removeRunningToken(token: string): void {
  const path = artifactSampleSlotsPath(ID)
  const state = JSON.parse(readFileSync(path, 'utf8')) as {
    version: 1
    running: Array<{ token: string }>
    waiting: unknown[]
  }
  state.running = state.running.filter((entry) => entry.token !== token)
  writeFileSync(path, JSON.stringify(state))
}

async function waitFor(predicate: () => Promise<boolean>, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await predicate()) return
    await new Promise((resolve) => setTimeout(resolve, 15))
  }
  throw new Error('condition not reached in time')
}

describe('Magpie sample cross-process slots', () => {
  it('counts leases written by another process and frees a slot on release', async () => {
    writeExternal(1)
    expect(await artifactSampleSlotSummary(ID)).toEqual({ running: 1, waiting: 0 })
    const first = await acquireArtifactSampleSlot(ID)
    expect(artifactSampleActive(ID)).toBe(1)
    expect(await artifactSampleSlotSummary(ID)).toEqual({ running: 2, waiting: 0 })
    const pending = acquireArtifactSampleSlot(ID)
    await waitFor(async () => (await artifactSampleSlotSummary(ID)).waiting === 1)
    first()
    const second = await pending
    await waitFor(async () => (await artifactSampleSlotSummary(ID)).running === 2)
    second()
    await waitFor(async () => (await artifactSampleSlotSummary(ID)).running === 1)
    expect(artifactSampleActive(ID)).toBe(0)
  })

  it('keeps FIFO order between waiting rounds when one external lease is removed', async () => {
    writeExternal(2)
    const first = acquireArtifactSampleSlot(ID)
    const second = acquireArtifactSampleSlot(ID)
    await waitFor(async () => (await artifactSampleSlotSummary(ID)).waiting === 2)
    let firstDone = false
    let secondDone = false
    const firstClaimed = first.then((release) => {
      firstDone = true
      return release
    })
    const secondClaimed = second.then((release) => {
      secondDone = true
      return release
    })
    await waitFor(async () => (await artifactSampleSlotSummary(ID)).waiting === 2)
    removeRunningToken('external-1-1')
    const releaseFirst = await firstClaimed
    expect(firstDone).toBe(true)
    expect(secondDone).toBe(false)
    expect(await artifactSampleSlotSummary(ID)).toEqual({ running: 2, waiting: 1 })
    releaseFirst()
    const releaseSecond = await secondClaimed
    expect(secondDone).toBe(true)
    releaseSecond()
    await waitFor(async () => (await artifactSampleSlotSummary(ID)).running === 1)
  })

  it('reclaims expired leases and rejects a waiter that runs out of time', async () => {
    const now = Date.now()
    writeFileSync(
      artifactSampleSlotsPath(ID),
      JSON.stringify({
        version: 1,
        running: [
          { token: 'stale-1', pid: process.pid, order: 1, exp: now - 1000 },
          { token: 'stale-2', pid: process.pid, order: 2, exp: now - 500 },
        ],
        waiting: [{ token: 'stale-wait', pid: process.pid, order: 3, exp: now - 1 }],
      }),
    )
    const first = await acquireArtifactSampleSlot(ID)
    const second = await acquireArtifactSampleSlot(ID)
    expect(await artifactSampleSlotSummary(ID)).toEqual({ running: 2, waiting: 0 })
    await expect(acquireArtifactSampleSlot(ID, 60)).rejects.toMatchObject({
      code: 'rate_limited',
      message: 'the round waited too long for its turn',
    })
    expect(await artifactSampleSlotSummary(ID)).toEqual({ running: 2, waiting: 0 })
    first()
    second()
    await waitFor(async () => (await artifactSampleSlotSummary(ID)).running === 0)
  })
})
