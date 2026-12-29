import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { fmp4FragmentKind } from '../../app/(main)/remote/remote-shared'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

const u32 = (value: number) => {
  const out = Buffer.alloc(4)
  out.writeUInt32BE(value >>> 0)
  return out
}

const box = (type: string, payload: Buffer) =>
  Buffer.concat([u32(payload.length + 8), Buffer.from(type, 'ascii'), payload])

const fullBox = (type: string, flags: number, body: Buffer) =>
  box(type, Buffer.concat([u32(flags), body]))

const toArrayBuffer = (buf: Buffer): ArrayBuffer =>
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer

const makeInit = () =>
  Buffer.concat([box('ftyp', Buffer.alloc(16)), box('moov', Buffer.alloc(16))])

const makeFragment = (key: boolean) => {
  const tfhd = fullBox(
    'tfhd',
    0x00020038,
    Buffer.concat([u32(1), u32(16666), u32(0), u32(0x01010000)]),
  )
  const trun = key
    ? fullBox('trun', 0x00000005, Buffer.concat([u32(1), u32(108), u32(0x02000000)]))
    : fullBox('trun', 0x00000001, Buffer.concat([u32(1), u32(104)]))
  const moof = fullBox('mfhd', 0, u32(1))
  const fragment = box('moof', Buffer.concat([moof, box('traf', Buffer.concat([tfhd, trun]))]))
  return Buffer.concat([fragment, box('mdat', Buffer.alloc(16))])
}

describe('fMP4 分片类型识别', () => {
  it('区分初始化段、关键帧分片与普通 P 帧分片', () => {
    expect(fmp4FragmentKind(toArrayBuffer(makeInit()))).toBe('init')
    expect(fmp4FragmentKind(toArrayBuffer(makeFragment(true)))).toBe('key')
    expect(fmp4FragmentKind(toArrayBuffer(makeFragment(false)))).toBe('delta')
  })

  it('异常/空分片按普通分片处理，不误判为关键帧', () => {
    expect(fmp4FragmentKind(new ArrayBuffer(0))).toBe('delta')
    expect(fmp4FragmentKind(new ArrayBuffer(7))).toBe('delta')
    expect(fmp4FragmentKind(toArrayBuffer(Buffer.from('not-an-mp4')))).toBe('delta')
  })
})

describe('手机 MSE 队列抗卡顿接线锁', () => {
  it('fMP4 队列扩到约 2 秒/8MB 并在超限时整段对齐到下一个关键帧', () => {
    const receiver = read('use-remote-video-receiver.ts')
    expect(receiver).toContain('MSE_QUEUE_MAX_FRAGMENTS = 120')
    expect(receiver).toContain('MSE_QUEUE_MAX_BYTES = 8 * 1024 * 1024')
    expect(receiver).not.toContain('mseQueueRef.current.length > 24')
    expect(receiver).not.toContain('splice(0, mseQueueRef.current.length - 24)')
    expect(receiver).toContain('fmp4FragmentKind(buffer)')
    expect(receiver).toContain('mseDropUntilKeyRef.current = true')
    expect(receiver).toContain('mseDropUntilKeyRef.current = false')
  })

  it('追帧 seek 只在队列排空后触发一次，突发回灌不再反复重置解码器', () => {
    const decoder = read('use-remote-mse-decoder.ts')
    expect(decoder).toContain('end - video.currentTime > 0.25 && mseQueueRef.current.length === 0')
    expect(decoder).toContain('video.currentTime = end - 0.15')
  })
})