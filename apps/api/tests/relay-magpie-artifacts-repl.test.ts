import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  closeAllArtifactReplSessions,
  resetArtifactReplState,
  runArtifactReplTool,
} from '../src/services/relay-magpie-artifacts-repl.js'
import {
  ARTIFACTS_MCP_TOOLS,
  callArtifactsMcpTool,
} from '../src/services/relay-magpie-artifacts-mcp.js'

let root = ''
let prevDir: string | undefined
let prevEnv: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-repl-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevEnv = process.env.RELAY_MAGPIE_ENV
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_ENV = 'test'
  resetArtifactReplState()
})

afterEach(() => {
  resetArtifactReplState()
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevEnv === undefined) delete process.env.RELAY_MAGPIE_ENV
  else process.env.RELAY_MAGPIE_ENV = prevEnv
  rmSync(root, { recursive: true, force: true })
})

const COUNTER_HTML = `<!doctype html>
<html>
<head><title>Repl Counter</title><style>.hero { color: red; }</style></head>
<body>
  <h1 id="title" class="hero">Counter</h1>
  <button id="inc" onclick="inc()">Add one</button>
  <input id="name" value="a" placeholder="name">
  <div id="out" data-count="0">0</div>
  <script>
    let count = 0;
    function inc() {
      count++;
      document.getElementById('out').textContent = String(count);
      document.getElementById('out').dataset.count = String(count);
      document.getElementById('title').textContent = 'Count ' + count;
    }
    document.getElementById('name').addEventListener('input', function (e) {
      document.getElementById('out').className = 'typed ' + e.target.value;
    });
    window.readyFlag = true;
  </script>
</body>
</html>`

describe('artifact_repl DOM sandbox', () => {
  it('evaluates scripts, queries, clicks and types in an isolated read-only DOM', async () => {
    const p = await publishArtifact({ html: COUNTER_HTML })
    const state = await runArtifactReplTool({ id: p.meta.id, op: 'state' })
    expect(state.title).toBe('Repl Counter')
    expect(String(state.readyState)).toBe('complete')
    expect(String(state.text)).toContain('Counter')
    expect(Array.isArray(state.errors)).toBe(true)
    expect(state.errors).toEqual([])
    const session = String(state.session)
    expect(session).toMatch(/^repl_/)

    const flag = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: 'window.readyFlag',
    })
    expect(flag.value).toBe(true)
    expect(flag.session).toBe(session)

    const sum = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: 'Promise.resolve(1 + 2)',
    })
    expect(sum.value).toBe(3)

    const dbNull = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: 'window.claude.use("db") === null',
    })
    expect(dbNull.value).toBe(true)

    const query = await runArtifactReplTool({ id: p.meta.id, op: 'query', selector: '#inc' })
    expect(query.count).toBe(1)
    const items = query.items as Array<Record<string, unknown>>
    expect(items[0]?.id).toBe('inc')
    expect(items[0]?.tag).toBe('button')

    const clicked = await runArtifactReplTool({ id: p.meta.id, op: 'click', selector: '#inc' })
    const afterClick = clicked.state as Record<string, unknown>
    expect(String(afterClick.text)).toContain('Count 1')
    const countAfter = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: 'document.getElementById("out").dataset.count',
    })
    expect(countAfter.value).toBe('1')

    const typed = await runArtifactReplTool({
      id: p.meta.id,
      op: 'type',
      selector: '#name',
      text: 'hello',
    })
    const typedState = typed.state as Record<string, unknown>
    expect(String(typedState.text)).toContain('Count 1')
    const val = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression:
        'document.getElementById("name").value + "|" + document.getElementById("out").className',
    })
    expect(val.value).toBe('hello|typed hello')

    const textQuery = await runArtifactReplTool({ id: p.meta.id, op: 'query', text: 'Add one' })
    expect(Number(textQuery.count)).toBeGreaterThan(0)

    const closed = await runArtifactReplTool({ id: p.meta.id, op: 'close' })
    expect(closed.closed).toBe(true)
  })

  it('loads artifact-local external scripts and records module errors', async () => {
    const p = await publishArtifact({
      html: `<!doctype html><html><head><title>External</title></head><body>
        <div id="value">idle</div>
        <script src="app.js"></script>
        <script type="module">import { x } from './x.js'; window.mod = x</script>
      </body></html>`,
      files: {
        'app.js': {
          base64: Buffer.from(
            'document.getElementById("value").textContent = "from-app"; window.appLoaded = true;',
          ).toString('base64'),
        },
      },
    })
    const state = await runArtifactReplTool({ id: p.meta.id, op: 'state' })
    expect(String(state.text)).toContain('from-app')
    const errors = state.errors as string[]
    expect(errors.some((e) => e.includes('ES module'))).toBe(true)
    const loaded = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: 'window.appLoaded',
    })
    expect(loaded.value).toBe(true)
  })

  it('bounds sessions to 4, invalidates on version change and reset', async () => {
    const ids: string[] = []
    for (let i = 0; i < 5; i++) {
      const p = await publishArtifact({ html: `<!doctype html><title>A${i}</title><p>a${i}</p>` })
      ids.push(p.meta.id)
    }
    const sessions: string[] = []
    for (const id of ids) {
      const st = await runArtifactReplTool({ id, op: 'state' })
      sessions.push(String(st.session))
    }
    expect(new Set(sessions).size).toBe(5)
    const oldest = await runArtifactReplTool({ id: ids[0], op: 'close', session: sessions[0] })
    expect(oldest.closed).toBe(false)

    const first = await publishArtifact({ html: '<!doctype html><title>Ver1</title><p>v1</p>' })
    const v1 = await runArtifactReplTool({ id: first.meta.id, op: 'state' })
    const v2 = await publishArtifact({
      id: first.meta.id,
      html: '<!doctype html><title>Ver2</title><p>v2</p>',
    })
    expect(v2.version.n).toBe(2)
    const latest = await runArtifactReplTool({ id: first.meta.id, op: 'state' })
    expect(Number(latest.version)).toBe(2)
    expect(latest.session).not.toBe(v1.session)
    const reset = await runArtifactReplTool({ id: first.meta.id, op: 'state', reset: true })
    expect(reset.session).not.toBe(latest.session)
    const prev = await runArtifactReplTool({
      id: first.meta.id,
      op: 'close',
      session: String(latest.session),
    })
    expect(prev.closed).toBe(false)
    closeAllArtifactReplSessions()
  })

  it('serves live read-only db data and blocks write fetches', async () => {
    const p = await publishArtifact({
      html: `<!doctype html><title>DB</title><body><p>db</p><script>
        window.rowsReady = window.claude.use('db').collection('items').get().then(function (r) {
          window.rowCount = r.size; window.firstName = r.docs[0] && r.docs[0].data().name;
        });
      </script></body>`,
      capabilities: { db: {} },
    })
    await artifactData(p.meta.id, 'set', { path: 'items/a.json', data: { name: 'Alpha' } })
    const res = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: 'window.rowsReady.then(() => window.rowCount + ":" + window.firstName)',
    })
    expect(res.value).toBe('1:Alpha')
    const write = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: `window.fetch('/a/${p.meta.id}/_api/db/items', { method: 'POST', body: '{}' }).then(r => r.status)`,
    })
    expect(write.value).toBe(403)
    const external = await runArtifactReplTool({
      id: p.meta.id,
      op: 'eval',
      expression: `window.fetch('https://example.com/').then(() => 'allowed', e => e.message)`,
    })
    expect(String(external.value)).toContain('network is off')
  })

  it('is exposed as an MCP tool and dispatches through callArtifactsMcpTool', async () => {
    const tool = ARTIFACTS_MCP_TOOLS.find((t) => t.name === 'artifact_repl')
    expect(tool).toBeTruthy()
    expect(
      (tool?.inputSchema as { properties?: Record<string, unknown> }).properties,
    ).toHaveProperty('op')
    const p = await publishArtifact({ html: '<!doctype html><title>Via MCP</title><p>mcp</p>' })
    const res = await callArtifactsMcpTool(
      'artifact_repl',
      { id: p.meta.id, op: 'eval', expression: 'document.title' },
      { owner: true, agentId: 'test' } as never,
    )
    expect(res.isError).toBeFalsy()
    expect(res.content[0]?.text ?? '').toContain('Via MCP')
  })
})
