import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ARTIFACTS_MCP_TOOLS,
  callArtifactsMcpTool,
} from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  ArtifactError,
  publishArtifact,
  readArtifact,
} from '../src/services/relay-magpie-artifacts.js'
import { bundledArtifactLibNames } from '../src/services/relay-magpie-artifacts-libs.js'
import {
  artifactTypeByID,
  artifactTypeIDs,
  artifactTypes,
  createFromType,
  escapeArtifactHtml,
  formatTypesGuide,
  renderTypeStarter,
  typeCapabilities,
} from '../src/services/relay-magpie-artifacts-types.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-types-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function textOf(r: { content?: Array<Record<string, unknown>> }): string {
  return (r.content ?? []).map((c) => (typeof c.text === 'string' ? c.text : '')).join('\n')
}

describe('built-in artifact types and templates', () => {
  it('exposes the 8 upstream types with bundled offline libs and rich templates', () => {
    const types = artifactTypes()
    expect(types.map((t) => t.id)).toEqual([
      'docs',
      'slides',
      'motion',
      'design',
      'sheets',
      'data',
      'whiteboard',
      '3d',
    ])
    expect(artifactTypeByID(' MOTION ')).toMatchObject({
      icon: 'film',
      templateFile: 'templates/motion.html',
    })
    expect(artifactTypeByID('motion')?.capabilities).toEqual({
      db: {},
      comments: {},
      downloads: {},
    })
    expect(artifactTypeIDs()).toEqual(types.map((t) => t.id))
    expect(artifactTypeByID(' DOCS ')?.kind).toBe('live_doc')
    expect(artifactTypeByID('nope')).toBeNull()
    const avail = new Set(bundledArtifactLibNames().map((n) => `/a/_libs/${n}`))
    for (const tp of types) {
      expect(tp.capabilities).toBeTruthy()
      expect(tp.offlineLibs?.length).toBeGreaterThan(0)
      for (const lib of tp.offlineLibs ?? []) expect(avail.has(lib)).toBe(true)
      const html = renderTypeStarter(tp, 'My <script>Title</script>', 'Desc & "more"')
      expect(html.length).toBeGreaterThanOrEqual(2500)
      expect(html).not.toContain('{{TITLE}}')
      expect(html).not.toContain('{{DESC}}')
      expect(html).not.toContain('<script>Title</script>')
      expect(html).toContain('/a/_libs/fonts.css')
      expect(html).toContain('My &lt;script&gt;Title&lt;/script&gt;')
      if (tp.id === 'docs') expect(html).toContain('Desc &amp; &#34;more&#34;')
      const def = renderTypeStarter(tp, '', '')
      expect(def).toContain(escapeArtifactHtml(tp.name))
      if (tp.id === 'docs') expect(def).toContain(escapeArtifactHtml(tp.description))
    }
    const docs = artifactTypes()[0]!.capabilities as Record<string, unknown>
    ;(docs.db as Record<string, unknown>).mutated = true
    expect((artifactTypes()[0]!.capabilities.db as Record<string, unknown>).mutated).toBeUndefined()
    expect(escapeArtifactHtml(`'<&>"`)).toBe('&#39;&lt;&amp;&gt;&#34;')
  })

  it('formats the types ecosystem guide and rejects unknown types', () => {
    const all = formatTypesGuide()
    expect(all).toContain('Artifact Types Ecosystem')
    expect(all).toContain('offline libs & HarmonyOS Sans SC fonts live under /a/_libs/')
    for (const id of artifactTypeIDs()) expect(all).toContain(`- ${id} (`)
    expect(formatTypesGuide('ALL')).toBe(all)
    const slides = formatTypesGuide(' Slides ')
    expect(slides).toContain('- slides (Slides):')
    expect(slides).not.toContain('- docs (')
    expect(slides).toContain('capabilities: {"comments":{},"db":{},"downloads":{}}')
    expect(slides).toContain(
      '/a/_libs/chart.js, /a/_libs/mermaid.js, /a/_libs/katex.js, /a/_libs/katex.css, /a/_libs/fonts.css',
    )
    expect(formatTypesGuide('3d')).toContain('/a/_libs/three.js')
    expect(formatTypesGuide('data')).toContain('/a/_libs/d3.js')
    expect(formatTypesGuide('data')).toContain('/a/_libs/recharts.js')
    expect(formatTypesGuide('data')).toContain('/a/_libs/lodash.js')
    expect(formatTypesGuide('sheets')).toContain('/a/_libs/papaparse.js')
    expect(() => formatTypesGuide('unknown')).toThrow(ArtifactError)
    expect(() => formatTypesGuide('unknown')).toThrow(/available types are docs, slides/)
    const caps = typeCapabilities(artifactTypeByID('whiteboard')!)
    expect(caps).toMatchObject({
      room: { topics: { stroke: 'interact' }, followView: true },
      user: { scopes: ['profile'] },
    })
  })

  it('creates artifacts from built-in types with default metadata, capabilities and icon', async () => {
    const p = await createFromType('docs', 'Demo Document', 'Test description', {
      agent: 'test-agent',
    })
    expect(p.meta.title).toBe('Demo Document')
    expect(p.meta.description).toBe('Test description')
    expect(p.meta.icon).toBe('document')
    expect(p.version.agent).toBe('test-agent')
    expect(p.version.capabilities).toMatchObject({
      artifact: { kind: 'live_doc' },
      db: {},
      comments: {},
      downloads: {},
    })
    expect(p.html).toContain('/a/_libs/marked.js')
    expect(p.html).not.toContain('{{TITLE}}')

    const motion = await createFromType('motion', 'Title Card', 'Keyframe intro')
    expect(motion.meta.icon).toBe('film')
    expect(motion.version.capabilities).toEqual({ db: {}, comments: {}, downloads: {} })
    expect(motion.html).toContain('/a/_libs/fonts.css')
    expect(motion.html).toContain('Title Card')
    expect(motion.html.length).toBeGreaterThanOrEqual(2500)

    const d3 = await createFromType(' 3D ')
    expect(d3.meta.title).toBe('3D Scene')
    expect(d3.meta.description).toContain('Interactive shaded 3D studio')
    expect(d3.meta.icon).toBe('cube')
    expect(Object.keys(d3.version.capabilities ?? {})).toEqual(['downloads'])
    expect(d3.html.length).toBeGreaterThanOrEqual(2500)

    await expect(createFromType('nope')).rejects.toMatchObject({
      code: 'bad_request',
      message: expect.stringContaining(
        'available: docs, slides, motion, design, sheets, data, whiteboard, 3d',
      ),
    })

    const updated = await publishArtifact({
      id: p.meta.id,
      html: '<!doctype html><title>Demo Document</title><p>v2</p>',
    })
    expect(updated.meta.icon).toBe('document')
    expect(updated.version.capabilities).toMatchObject({ artifact: { kind: 'live_doc' } })
    const reicon = await publishArtifact({
      id: p.meta.id,
      html: '<!doctype html><title>Demo Document</title><p>v3</p>',
      icon: 'sparkles',
    })
    expect(reicon.meta.icon).toBe('sparkles')
  })
})

describe('MCP publish type and guide type', () => {
  it('seeds starters through publish_artifact type, merges capabilities and exposes type guide', async () => {
    const tools = ARTIFACTS_MCP_TOOLS as unknown as Array<{
      name: string
      inputSchema?: { properties?: Record<string, unknown> }
    }>
    expect(
      Object.keys(tools.find((t) => t.name === 'publish_artifact')!.inputSchema!.properties!),
    ).toContain('type')
    expect(
      Object.keys(tools.find((t) => t.name === 'artifact_guide')!.inputSchema!.properties!),
    ).toContain('type')

    const pub = await callArtifactsMcpTool(
      'publish_artifact',
      { type: 'slides', title: 'Quarterly Deck', description: 'Q1 review' },
      { agent: 'tester' },
    )
    expect(pub.isError).not.toBe(true)
    const id = String((pub.structuredContent as { id?: string }).id ?? '')
    expect(id).toMatch(/^[a-z2-7]{26}$/)
    const read = await readArtifact(id)
    expect(read.artifact.title).toBe('Quarterly Deck')
    expect(read.artifact.description).toBe('Q1 review')
    expect(read.artifact.icon).toBe('presentation')
    expect(read.version.capabilities).toMatchObject({ db: {}, comments: {}, downloads: {} })
    expect(read.version.files.find((f) => f.path === 'index.html')).toBeUndefined()
    expect(read.html).toContain('/a/_libs/fonts.css')
    expect(read.html).toContain('Quarterly Deck')
    expect(read.version.agent).toBe('tester')

    const merged = await callArtifactsMcpTool(
      'publish_artifact',
      { type: 'data', title: 'KPI', capabilities: { db: { custom: true } } },
      {},
    )
    expect(merged.isError).not.toBe(true)
    const mergedRead = await readArtifact(String((merged.structuredContent as { id: string }).id))
    expect(mergedRead.version.capabilities).toEqual({
      db: { custom: true },
      downloads: {},
    })
    expect(mergedRead.artifact.icon).toBe('chart')

    const ignoredForHtml = await callArtifactsMcpTool(
      'publish_artifact',
      { html: '<!doctype html><title>Plain</title><p>x</p>', type: 'docs' },
      {},
    )
    expect(ignoredForHtml.isError).not.toBe(true)
    const plainRead = await readArtifact(
      String((ignoredForHtml.structuredContent as { id: string }).id),
    )
    expect(plainRead.version.capabilities).toBeUndefined()
    expect(plainRead.artifact.icon).toBeUndefined()

    const plainUpdate = await callArtifactsMcpTool(
      'publish_artifact',
      { id, type: 'docs', html: '<!doctype html><title>Quarterly Deck</title><p>v2</p>' },
      {},
    )
    expect(plainUpdate.isError).not.toBe(true)
    expect((await readArtifact(id)).artifact.icon).toBe('presentation')

    const bad = await callArtifactsMcpTool('publish_artifact', { type: 'nope' }, {})
    expect(bad.isError).toBe(true)
    expect(textOf(bad)).toContain('unknown artifact type "nope"')
    expect(textOf(bad)).toContain('available: docs, slides')

    const all = await callArtifactsMcpTool('artifact_guide', { type: 'all' }, {})
    expect(all.isError).not.toBe(true)
    expect(textOf(all)).toContain('Artifact Types Ecosystem')
    for (const t of artifactTypeIDs()) expect(textOf(all)).toContain(`- ${t} (`)
    const one = await callArtifactsMcpTool('artifact_guide', { type: 'design' }, {})
    expect(textOf(one)).toContain('- design (Design Canvas):')
    expect(textOf(one)).not.toContain('- docs (')
    const viaCaps = await callArtifactsMcpTool('artifact_guide', { capabilities: ['types'] }, {})
    expect(textOf(viaCaps)).toContain('Artifact Types Ecosystem')
    expect(textOf(viaCaps)).not.toContain('## db')
    const mixed = await callArtifactsMcpTool(
      'artifact_guide',
      { capabilities: ['db', 'types'], type: 'sheets' },
      {},
    )
    expect(textOf(mixed)).toContain('## db')
    expect(textOf(mixed)).toContain('- sheets (Spreadsheet):')
    expect(textOf(mixed)).not.toContain('- slides (')
    const selfAlias = await callArtifactsMcpTool('artifact_guide', { capabilities: ['self'] }, {})
    expect(textOf(selfAlias)).toContain('## artifact')
    expect(textOf(selfAlias)).toContain('publish(html)')
    const badType = await callArtifactsMcpTool('artifact_guide', { type: 'unknown' }, {})
    expect(badType.isError).toBe(true)
    expect(textOf(badType)).toContain('unknown artifact type "unknown"')
  })
})
