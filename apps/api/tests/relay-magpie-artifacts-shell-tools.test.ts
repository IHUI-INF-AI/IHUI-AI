import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import {
  artifactPageToken,
  artifactShellToken,
  uploadArtifactAsset,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  createShareAccessRequest,
  shareArtifactLatest,
  sharedArtifact,
} from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-shell-tools-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: (await res.json()) as Record<string, unknown> }
}

describe('Magpie Artifacts shell tools: version diff and DB browser', () => {
  it('prefixes share URLs with the artifact title like upstream', () => {
    const source = ARTIFACT_SHELL_JS.match(/function titledShareUrl\(url\)\{[\s\S]*?\n\}/)
    expect(source).not.toBeNull()
    const build = (title: string) =>
      new Function('S', `${source![0]}; return titledShareUrl`)({ title }) as (
        url: string,
      ) => string
    expect(build('Quarterly review')('https://share.example/s/abc')).toBe(
      'Quarterly review https://share.example/s/abc',
    )
    expect(build('  Untitled  ')('https://share.example/s/abc')).toBe('https://share.example/s/abc')
    expect(build('')('https://share.example/s/abc')).toBe('https://share.example/s/abc')
  })

  it('exposes the diff drawer and DB browser in the viewer shell', () => {
    const html = artifactShellHtml(
      {
        id: 'a'.repeat(26),
        version: 2,
        pinned: false,
        api: '/a/x',
        base: '/a/',
        home: '/a/x/',
        token: 'tk',
        title: 'Tools',
      },
      'nonce',
    )
    expect(html).toContain('id="drawer"')
    expect(html).toContain('id="drawerClose"')
    expect(html).toContain('id="viewportSel"')
    expect(html).toContain('Width: 1280px')
    expect(html).toContain('Width: 700px')
    expect(html).toContain('Width: 400px')
    expect(html).toContain('id="authorFilter"')
    expect(html).toContain('id="searchFilter"')
    expect(ARTIFACT_SHELL_JS).toContain('applyViewport')
    expect(ARTIFACT_SHELL_JS).toContain('viewportKey')
    expect(ARTIFACT_SHELL_JS).toContain('threadMatchesFilter')
    expect(ARTIFACT_SHELL_JS).toContain('openHashThread')
    expect(ARTIFACT_SHELL_JS).toContain('copyCommentLink')
    expect(ARTIFACT_SHELL_JS).toContain('#comment=')
    expect(ARTIFACT_SHELL_JS).toContain('openSourceDrawer')
    expect(ARTIFACT_SHELL_JS).toContain('downloadExport')
    expect(ARTIFACT_SHELL_JS).toContain('View source')
    expect(ARTIFACT_SHELL_JS).toContain('Export HTML')
    expect(ARTIFACT_SHELL_JS).toContain('Export ZIP')
    expect(html).toContain('id="moreBtn"')
    expect(html).toContain('id="moreMenu"')
    expect(html).toContain('id="storage"')
    expect(html).toContain('id="actionDlg"')
    expect(html).toContain('id="actionTitle"')
    expect(html).toContain('id="actionMsg"')
    expect(html).toContain('id="actionInput"')
    expect(html).toContain('id="actionCancel"')
    expect(html).toContain('id="actionOk"')
    expect(html).toContain('id="inviteMenu"')
    expect(html).toContain('role="dialog" aria-label="Invite comments"')
    expect(ARTIFACT_SHELL_JS).toContain('function titledShareUrl')
    expect(ARTIFACT_SHELL_JS).toContain('function copyText')
    expect(ARTIFACT_SHELL_JS).toContain('function setInvite')
    expect(ARTIFACT_SHELL_JS).toContain('function loadInvite')
    expect(ARTIFACT_SHELL_JS).toContain('function drawInvite')
    expect(ARTIFACT_SHELL_JS).toContain('function openInviteMenu')
    expect(ARTIFACT_SHELL_JS).toContain('function closeInviteMenu')
    expect(ARTIFACT_SHELL_JS).toContain('Invite and copy link')
    expect(ARTIFACT_SHELL_JS).toContain('Stop comments')
    expect(ARTIFACT_SHELL_JS).toContain('Stop sharing?')
    expect(ARTIFACT_SHELL_JS).toContain('ClipboardItem')
    expect(ARTIFACT_SHELL_JS).toContain('execCommand("copy")')
    expect(ARTIFACT_SHELL_JS).toContain('if(!S.pinned)loadInvite()')
    expect(ARTIFACT_SHELL_JS).toContain('if(m.link&&!S.pinned)loadInvite()')
    expect(ARTIFACT_SHELL_JS).toContain('inviteBtn')
    expect(ARTIFACT_SHELL_JS).toContain('aria-expanded')
    expect(ARTIFACT_SHELL_JS).toContain('if(st&&typeof st.can==="boolean")setInvite(st)')
    expect(ARTIFACT_SHELL_JS).toContain('function askAction')
    expect(ARTIFACT_SHELL_JS).toContain('function askConfirm')
    expect(ARTIFACT_SHELL_JS).toContain('function submitAction')
    expect(ARTIFACT_SHELL_JS).toContain('emptyMessage:"Title cannot be empty"')
    expect(ARTIFACT_SHELL_JS).toContain('actionDlg')
    expect(ARTIFACT_SHELL_JS).not.toContain('window.prompt(')
    for (const nativeConfirm of [
      'window.confirm("Stop sharing this artifact?")',
      'window.confirm("Revoke this invite link?")',
      'window.confirm("Remove access for this person?")',
      'window.confirm("Clear "+what+"? This cannot be undone.")',
      'window.confirm("Delete this artifact? This cannot be undone.")',
      'window.confirm("Delete this comment?")',
      'window.confirm("Delete this comment thread?")',
    ]) {
      expect(ARTIFACT_SHELL_JS).not.toContain(nativeConfirm)
    }
    expect(ARTIFACT_SHELL_JS).toContain('renameArtifact')
    expect(ARTIFACT_SHELL_JS).toContain('duplicateArtifact')
    expect(ARTIFACT_SHELL_JS).toContain('openStorageDialog')
    expect(ARTIFACT_SHELL_JS).toContain('deleteArtifactUi')
    expect(ARTIFACT_SHELL_JS).toContain('Permissions & storage')
    expect(ARTIFACT_SHELL_JS).toContain('printArtifact')
    expect(ARTIFACT_SHELL_JS).toContain('frame.contentWindow.print()')
    expect(html).toContain('id="storagePerm"')
    expect(ARTIFACT_SHELL_JS).toContain('renderStoragePerm')
    expect(ARTIFACT_SHELL_JS).toContain('invite-on')
    expect(ARTIFACT_SHELL_JS).toContain('invite-off')
    expect(ARTIFACT_SHELL_JS).toContain('Create share link')
    expect(ARTIFACT_SHELL_JS).toContain('Copy link')
    expect(ARTIFACT_SHELL_JS).toContain('Update to latest')
    expect(ARTIFACT_SHELL_JS).toContain('Stop sharing')
    expect(ARTIFACT_SHELL_JS).toContain('api("share"')
    expect(ARTIFACT_SHELL_JS).toContain('api("link-update"')
    expect(ARTIFACT_SHELL_JS).toContain('api("unshare"')
    expect(ARTIFACT_SHELL_JS).toContain('Share access')
    expect(ARTIFACT_SHELL_JS).toContain('Default role')
    expect(ARTIFACT_SHELL_JS).toContain('Invited people only')
    expect(ARTIFACT_SHELL_JS).toContain('api("access"')
    expect(ARTIFACT_SHELL_JS).toContain('Invite links')
    expect(ARTIFACT_SHELL_JS).toContain('Create invite link')
    expect(ARTIFACT_SHELL_JS).toContain('Invite link role')
    expect(ARTIFACT_SHELL_JS).toContain('link-create')
    expect(ARTIFACT_SHELL_JS).toContain('link-revoke')
    expect(ARTIFACT_SHELL_JS).toContain('never expires')
    expect(ARTIFACT_SHELL_JS).toContain('Access requests')
    expect(ARTIFACT_SHELL_JS).toContain('No pending requests.')
    expect(ARTIFACT_SHELL_JS).toContain('request-decide')
    expect(ARTIFACT_SHELL_JS).toContain('Approve')
    expect(ARTIFACT_SHELL_JS).toContain('Deny')
    expect(ARTIFACT_SHELL_JS).toContain('People with access')
    expect(ARTIFACT_SHELL_JS).toContain('No one has direct access yet.')
    expect(ARTIFACT_SHELL_JS).toContain('acl-update')
    expect(ARTIFACT_SHELL_JS).toContain('Access role updated')
    expect(ARTIFACT_SHELL_JS).toContain('Access removed')
    expect(ARTIFACT_SHELL_JS).toContain('openDiffDrawer')
    expect(ARTIFACT_SHELL_JS).toContain('openDBBrowser')
    expect(ARTIFACT_SHELL_JS).toContain('Compare versions')
    expect(ARTIFACT_SHELL_JS).toContain('Browse data')
    expect(ARTIFACT_SHELL_JS).toContain('db_browse')
    expect(ARTIFACT_SHELL_JS).toContain('db_put')
    expect(ARTIFACT_SHELL_JS).toContain('db_delete')
    expect(ARTIFACT_SHELL_JS).toContain('pinarea')
    expect(ARTIFACT_SHELL_JS).toContain('w:t.anchor.w')
    expect(ARTIFACT_SHELL_JS).toContain('p.w=t.anchor.w')
    expect(html).toContain('id="composerVoice"')
    expect(html).toContain('Voice dictation')
    expect(ARTIFACT_SHELL_JS).toContain('SpeechRecognition')
    expect(ARTIFACT_SHELL_JS).toContain('voiceToggle')
    expect(ARTIFACT_SHELL_JS).toContain('voiceSync')
    expect(ARTIFACT_SHELL_JS).toContain('voiceStop()')
    const voiceJoinSrc = /function voiceJoin\(a,b\)\{[\s\S]*?\n\}/.exec(ARTIFACT_SHELL_JS)?.[0]
    expect(voiceJoinSrc).toBeTruthy()
    const voiceJoin = new Function(`return (${voiceJoinSrc})`)() as (a: string, b: string) => string
    expect(voiceJoin('hello', 'world')).toBe('hello world')
    expect(voiceJoin('你好', '世界')).toBe('你好世界')
    expect(() => new Function(ARTIFACT_SHELL_JS)).not.toThrow()
  })

  it('diffs two versions, browses/puts/deletes DB docs and keeps the API shell-only', async () => {
    const v1 = await publishArtifact({
      html: '<!doctype html><title>Tools</title>\n<p>one</p>\n<p>same</p>\n<p>tail</p>',
      capabilities: { comments: {}, db: {} },
    })
    const id = v1.meta.id
    const v2 = await publishArtifact({
      id,
      html: '<!doctype html><title>Tools</title>\n<p>two</p>\n<p>same</p>\n<p>tail</p>\n<p>new</p>',
      capabilities: { comments: {}, db: {} },
    })
    expect(v2.meta.versions).toHaveLength(2)
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const pageDiff = await postJson(base, {
        t: pageToken,
        op: 'diff',
        version: 2,
        compareVersion: 1,
      })
      expect(pageDiff.status).toBe(403)
      expect((pageDiff.json.error as Record<string, unknown>).code).toBe('not_granted')

      const diff = await postJson(base, {
        t: shellToken,
        op: 'diff',
        version: 2,
        compareVersion: 1,
      })
      expect(diff.status).toBe(200)
      expect(diff.json.fromVersion).toBe(1)
      expect(diff.json.toVersion).toBe(2)
      const files = diff.json.files as Array<Record<string, unknown>>
      expect(files).toHaveLength(1)
      expect(files[0]!.name).toBe('index.html')
      expect(files[0]!.status).toBe('modified')
      const rows = files[0]!.rows as Array<Record<string, unknown>>
      expect(rows.some((r) => r.k === '-' && r.t === '<p>one</p>')).toBe(true)
      expect(rows.some((r) => r.k === '+' && r.t === '<p>two</p>')).toBe(true)

      const defaultCompare = await postJson(base, { t: shellToken, op: 'diff', version: 2 })
      expect(defaultCompare.status).toBe(200)
      expect(defaultCompare.json.fromVersion).toBe(1)
      const missingCompare = await postJson(base, {
        t: shellToken,
        op: 'diff',
        version: 2,
        compareVersion: 99,
      })
      expect(missingCompare.status).toBe(404)

      const pageBrowse = await postJson(base, { t: pageToken, op: 'db_browse' })
      expect(pageBrowse.status).toBe(403)

      const put = await postJson(base, {
        t: shellToken,
        op: 'db_put',
        path: 'items/a',
        data: { name: 'Alpha', count: 1 },
      })
      expect(put.status).toBe(200)
      expect(put.json).toMatchObject({ ok: true, path: 'items/a' })

      const putTwo = await postJson(base, {
        t: shellToken,
        op: 'db_put',
        path: 'books/b',
        data: { title: 'Beta' },
      })
      expect(putTwo.status).toBe(200)

      const browse = await postJson(base, { t: shellToken, op: 'db_browse' })
      expect(browse.status).toBe(200)
      expect(browse.json.total).toBe(2)
      expect((browse.json.docs as Array<Record<string, unknown>>).map((d) => d.path)).toEqual([
        'books/b',
        'items/a',
      ])
      const filtered = await postJson(base, {
        t: shellToken,
        op: 'db_browse',
        q: 'ITEMS',
      })
      expect(filtered.json.total).toBe(1)
      expect((filtered.json.docs as Array<Record<string, unknown>>)[0]).toMatchObject({
        path: 'items/a',
        data: { name: 'Alpha', count: 1 },
      })

      const badPut = await postJson(base, {
        t: shellToken,
        op: 'db_put',
        path: 'items/a',
        data: [1, 2],
      })
      expect(badPut.status).toBe(400)

      const del = await postJson(base, { t: shellToken, op: 'db_delete', path: 'items/a' })
      expect(del.status).toBe(200)
      const afterDel = await postJson(base, { t: shellToken, op: 'db_browse' })
      expect(afterDel.json.total).toBe(1)
      expect((afterDel.json.docs as Array<Record<string, unknown>>)[0]!.path).toBe('books/b')
      const delMissing = await postJson(base, {
        t: shellToken,
        op: 'db_delete',
        path: 'items/a',
      })
      expect(delMissing.status).toBe(404)
    } finally {
      await app.close()
    }
  })

  it('exposes shell source/export/meta/stats/clear and keeps them shell-only', async () => {
    const html = '<!doctype html><title>Export Demo</title>\n<p>hello</p>'
    const published = await publishArtifact({
      title: 'Export Demo',
      html,
      capabilities: { comments: {}, db: {} },
      files: {
        'style.css': { text: 'body { color: #111; }' },
        'blob.bin': { base64: Buffer.from('a\u0000b').toString('base64') },
      },
    })
    const id = published.meta.id
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)
    const asset = await uploadArtifactAsset(id, Buffer.from('png-data'), 'image/png')

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const pageSource = await postJson(base, { t: pageToken, op: 'source' })
      expect(pageSource.status).toBe(403)
      expect((pageSource.json.error as Record<string, unknown>).code).toBe('not_granted')
      const pageStats = await postJson(base, { t: pageToken, op: 'stats' })
      expect(pageStats.status).toBe(403)

      const source = await postJson(base, { t: shellToken, op: 'source' })
      expect(source.status).toBe(200)
      expect(source.json.version).toBe(1)
      const files = source.json.files as Array<Record<string, unknown>>
      expect(files.map((f) => f.path)).toEqual(['index.html', 'blob.bin', 'style.css'])
      expect(files[0]!.content).toBe(html)
      expect(files[1]!.binary).toBe(true)
      expect(files[2]!.content).toBe('body { color: #111; }')
      expect(files[2]!.size).toBe(Buffer.byteLength('body { color: #111; }'))
      const sourceMissing = await postJson(base, { t: shellToken, op: 'source', version: 9 })
      expect(sourceMissing.status).toBe(404)

      await postJson(base, {
        t: shellToken,
        op: 'db_put',
        path: 'items/a',
        data: { name: 'Alpha' },
      })
      const stats = await postJson(base, { t: shellToken, op: 'stats' })
      expect(stats.status).toBe(200)
      expect(stats.json.title).toBe('Export Demo')
      expect(stats.json.versions).toBe(1)
      expect(stats.json.stats).toMatchObject({
        files: 3,
        db_docs: 1,
        assets: 1,
        asset_bytes: 8,
      })

      const htmlRes = await fetch(base, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({ t: shellToken, op: 'export', format: 'html' }),
      })
      expect(htmlRes.status).toBe(200)
      expect(htmlRes.headers.get('content-type')).toBe('application/octet-stream')
      expect(htmlRes.headers.get('content-disposition')).toBe(
        'attachment; filename="Export-Demo.html"',
      )
      expect(htmlRes.headers.get('x-magpie-filename')).toBe('Export-Demo.html')
      expect(await htmlRes.text()).toBe(html)

      const zipRes = await fetch(base, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({ t: shellToken, op: 'export', format: 'zip' }),
      })
      expect(zipRes.status).toBe(200)
      expect(zipRes.headers.get('content-type')).toBe('application/zip')
      expect(zipRes.headers.get('content-disposition')).toBe(
        'attachment; filename="Export-Demo.zip"',
      )
      const zip = Buffer.from(await zipRes.arrayBuffer())
      expect(zip.subarray(0, 4).toString('hex')).toBe('504b0304')
      expect(zip.subarray(zip.length - 22, zip.length - 18).toString('hex')).toBe('504b0506')
      const zipText = zip.toString('latin1')
      expect(zipText).toContain('index.html')
      expect(zipText).toContain('style.css')
      expect(zipText).toContain('blob.bin')
      expect(zipText).toContain('body { color: #111; }')
      const pageExport = await postJson(base, { t: pageToken, op: 'export' })
      expect(pageExport.status).toBe(403)
      const badExport = await postJson(base, {
        t: shellToken,
        op: 'export',
        format: 'rar',
      })
      expect(badExport.status).toBe(400)

      const meta = await postJson(base, {
        t: shellToken,
        op: 'meta',
        title: 'Renamed',
        description: 'Fresh description',
        pinned: true,
        folder: 'work',
        archived: true,
      })
      expect(meta.status).toBe(200)
      expect(meta.json).toMatchObject({
        title: 'Renamed',
        description: 'Fresh description',
        pinned: true,
        folder: 'work',
        archived: true,
      })
      const afterMeta = await postJson(base, { t: shellToken, op: 'stats' })
      expect(afterMeta.json).toMatchObject({
        title: 'Renamed',
        pinned: true,
        folder: 'work',
        archived: true,
      })
      const metaCleared = await postJson(base, {
        t: shellToken,
        op: 'meta',
        folder: '',
        archived: false,
      })
      expect(metaCleared.status).toBe(200)
      expect(metaCleared.json).toMatchObject({ folder: '', archived: false })
      const afterMetaCleared = await postJson(base, { t: shellToken, op: 'stats' })
      expect(afterMetaCleared.json).toMatchObject({ folder: '', archived: false })

      const badClear = await postJson(base, { t: shellToken, op: 'clear', what: 'all' })
      expect(badClear.status).toBe(400)
      const clearDb = await postJson(base, { t: shellToken, op: 'clear', what: 'db' })
      expect(clearDb.status).toBe(200)
      expect(clearDb.json.cleared).toBe(1)
      expect(clearDb.json.stats).toMatchObject({ db_docs: 0, assets: 1 })
      const beforeStats = stats.json.stats as Record<string, number>
      const afterStats = clearDb.json.stats as Record<string, number>
      expect(afterStats.db_bytes).toBeLessThan(beforeStats.db_bytes!)
      const clearAssets = await postJson(base, {
        t: shellToken,
        op: 'clear',
        what: 'assets',
      })
      expect(clearAssets.status).toBe(200)
      expect(clearAssets.json.cleared).toBe(1)
      expect(clearAssets.json.stats).toMatchObject({ assets: 0, asset_bytes: 0 })
      expect(asset.asset.id).toHaveLength(40)

      const pageDup = await postJson(base, { t: pageToken, op: 'duplicate' })
      expect(pageDup.status).toBe(403)
      const dup = await postJson(base, { t: shellToken, op: 'duplicate' })
      expect(dup.status).toBe(200)
      const dupId = String(dup.json.id)
      expect(dupId).toHaveLength(26)
      expect(dupId).not.toBe(id)
      expect(dup.json.title).toBe('Renamed (copy)')
      expect(dup.json.url).toBe(`/a/${dupId}/`)
      const dupToken = await artifactShellToken(dupId)
      const dupBase = `${addr}/a/${dupId}/_api/comments`
      const dupSource = await postJson(dupBase, { t: dupToken, op: 'source' })
      expect(dupSource.status).toBe(200)
      const dupFiles = dupSource.json.files as Array<Record<string, unknown>>
      expect(dupFiles.map((f) => f.path)).toEqual(['index.html', 'blob.bin', 'style.css'])
      expect(dupFiles[0]!.content).toBe(html)
      expect(dupFiles[1]!.binary).toBe(true)
      expect(dupFiles[2]!.content).toBe('body { color: #111; }')

      const dupPageToken = await artifactPageToken(dupId)
      const pageDelete = await postJson(dupBase, { t: dupPageToken, op: 'delete' })
      expect(pageDelete.status).toBe(403)
      const deleted = await postJson(dupBase, { t: dupToken, op: 'delete' })
      expect(deleted.status).toBe(200)
      expect(deleted.json).toEqual({ deleted: true })
      const gone = await postJson(dupBase, { t: dupToken, op: 'source' })
      expect(gone.status).toBe(404)
      const originalStillThere = await postJson(base, { t: shellToken, op: 'stats' })
      expect(originalStillThere.status).toBe(200)

      const pageInvite = await postJson(base, { t: pageToken, op: 'invite' })
      expect(pageInvite.status).toBe(403)
      const beforeShare = await postJson(base, { t: shellToken, op: 'invite' })
      expect(beforeShare.status).toBe(200)
      expect(beforeShare.json).toEqual({ shared: false, can: true, on: false })
      const firstInviteOn = await postJson(base, { t: shellToken, op: 'invite-on' })
      expect(firstInviteOn.status).toBe(200)
      expect(firstInviteOn.json).toMatchObject({
        shared: true,
        can: true,
        on: true,
        comments: true,
      })
      expect(String(firstInviteOn.json.url)).toContain('/s/')
      expect(firstInviteOn.json.host).toBe(new URL(String(firstInviteOn.json.url)).host)
      const firstUnshare = await postJson(base, { t: shellToken, op: 'unshare' })
      expect(firstUnshare.status).toBe(200)
      expect(firstUnshare.json).toEqual({ shared: false, can: true, on: false })
      const updateUnshared = await postJson(base, {
        t: shellToken,
        op: 'link-update',
        version: 1,
      })
      expect(updateUnshared.status).toBe(409)
      expect((updateUnshared.json.error as Record<string, unknown>).code).toBe('not_shared')

      await shareArtifactLatest(id)
      const shared = await postJson(base, { t: shellToken, op: 'invite' })
      expect(shared.status).toBe(200)
      expect(shared.json).toMatchObject({
        shared: true,
        can: true,
        on: false,
        version: 1,
        comments: false,
        access: 'anyone',
      })
      expect(String(shared.json.url)).toContain('/s/')
      expect(shared.json.host).toBe(new URL(String(shared.json.url)).host)

      await publishArtifact({ id, html: `${html}\n<p>v2</p>` })
      const updated = await postJson(base, {
        t: shellToken,
        op: 'link-update',
        version: 2,
      })
      expect(updated.status).toBe(200)
      expect(updated.json).toMatchObject({ shared: true, version: 2 })
      const missingVersion = await postJson(base, {
        t: shellToken,
        op: 'link-update',
        version: 99,
      })
      expect(missingVersion.status).toBe(404)

      const inviteOn = await postJson(base, { t: shellToken, op: 'invite-on' })
      expect(inviteOn.status).toBe(200)
      expect(inviteOn.json).toMatchObject({
        shared: true,
        can: true,
        on: true,
        comments: true,
      })
      const inviteOff = await postJson(base, { t: shellToken, op: 'invite-off' })
      expect(inviteOff.status).toBe(200)
      expect(inviteOff.json).toMatchObject({
        shared: true,
        can: true,
        on: false,
        comments: false,
      })
      const unshared = await postJson(base, { t: shellToken, op: 'unshare' })
      expect(unshared.status).toBe(200)
      expect(unshared.json).toEqual({ shared: false, can: true, on: false })
      const afterUnshare = await postJson(base, { t: shellToken, op: 'invite' })
      expect(afterUnshare.status).toBe(200)
      expect(afterUnshare.json).toEqual({ shared: false, can: true, on: false })
      const pageShare = await postJson(base, { t: pageToken, op: 'share' })
      expect(pageShare.status).toBe(403)
      const sharedByShell = await postJson(base, { t: shellToken, op: 'share' })
      expect(sharedByShell.status).toBe(200)
      expect(sharedByShell.json).toMatchObject({
        shared: true,
        can: true,
        on: false,
        version: 2,
        comments: false,
        access: 'anyone',
      })
      expect(String(sharedByShell.json.url)).toContain('/s/')
      const pageAccess = await postJson(base, {
        t: pageToken,
        op: 'access',
        access: 'invited',
      })
      expect(pageAccess.status).toBe(403)
      const accessUpdated = await postJson(base, {
        t: shellToken,
        op: 'access',
        access: 'invited',
        defaultRole: 'comment',
      })
      expect(accessUpdated.status).toBe(200)
      expect(accessUpdated.json).toMatchObject({
        shared: true,
        access: 'invited',
        defaultRole: 'comment',
      })
      const badAccess = await postJson(base, {
        t: shellToken,
        op: 'access',
        access: 'nobody',
      })
      expect(badAccess.status).toBe(400)
      const emptyAccess = await postJson(base, { t: shellToken, op: 'access' })
      expect(emptyAccess.status).toBe(400)
      const pageLinks = await postJson(base, { t: pageToken, op: 'links' })
      expect(pageLinks.status).toBe(403)
      const linksBefore = await postJson(base, { t: shellToken, op: 'links' })
      expect(linksBefore.status).toBe(200)
      expect(linksBefore.json).toEqual({ links: [] })
      const linkCreated = await postJson(base, {
        t: shellToken,
        op: 'link-create',
        role: 'interact',
        maxUses: 2,
        ttlHours: 24,
      })
      expect(linkCreated.status).toBe(200)
      const inviteLink = linkCreated.json.link as Record<string, unknown>
      expect(inviteLink).toMatchObject({ role: 'interact', maxUses: 2, uses: 0 })
      expect(Number(inviteLink.exp)).toBeGreaterThan(Date.now())
      expect(String(inviteLink.url)).toContain('?invite=')
      expect(linkCreated.json.links).toHaveLength(1)
      const badLinkRole = await postJson(base, {
        t: shellToken,
        op: 'link-create',
        role: 'owner',
      })
      expect(badLinkRole.status).toBe(400)
      const linkRevoked = await postJson(base, {
        t: shellToken,
        op: 'link-revoke',
        linkId: inviteLink.id,
      })
      expect(linkRevoked.status).toBe(200)
      expect(linkRevoked.json).toEqual({ revoked: true, links: [] })
      const pageRequests = await postJson(base, { t: pageToken, op: 'requests' })
      expect(pageRequests.status).toBe(403)
      const shareRec = await sharedArtifact(id)
      if (!shareRec) throw new Error('share record missing')
      const guestRequest = await createShareAccessRequest(
        shareRec.id,
        'guest_0123456789abcdef',
        'Guest',
        'Please let me view',
      )
      const requestsBefore = await postJson(base, { t: shellToken, op: 'requests' })
      expect(requestsBefore.status).toBe(200)
      expect(requestsBefore.json.requests).toHaveLength(1)
      expect((requestsBefore.json.requests as Array<Record<string, unknown>>)[0]).toMatchObject({
        id: guestRequest.id,
        name: 'Guest',
        note: 'Please let me view',
        status: 'pending',
      })
      const approvedRequest = await postJson(base, {
        t: shellToken,
        op: 'request-decide',
        requestId: guestRequest.id,
        decision: 'approve',
        role: 'comment',
      })
      expect(approvedRequest.status).toBe(200)
      const approvedRow = (approvedRequest.json.requests as Array<Record<string, unknown>>).find(
        (r) => r.id === guestRequest.id,
      )
      expect(approvedRow?.status).toBe('approved')
      const secondRequest = await createShareAccessRequest(
        shareRec.id,
        'guest_fedcba9876543210',
        'Second',
        'Nope',
      )
      const deniedRequest = await postJson(base, {
        t: shellToken,
        op: 'request-decide',
        requestId: secondRequest.id,
        decision: 'deny',
      })
      expect(deniedRequest.status).toBe(200)
      const deniedRow = (deniedRequest.json.requests as Array<Record<string, unknown>>).find(
        (r) => r.id === secondRequest.id,
      )
      expect(deniedRow?.status).toBe('denied')
      const badDecision = await postJson(base, {
        t: shellToken,
        op: 'request-decide',
        requestId: guestRequest.id,
        decision: 'maybe',
      })
      expect(badDecision.status).toBe(400)
      const pageAcl = await postJson(base, { t: pageToken, op: 'acl' })
      expect(pageAcl.status).toBe(403)
      const aclAfterApprove = await postJson(base, { t: shellToken, op: 'acl' })
      expect(aclAfterApprove.status).toBe(200)
      expect(aclAfterApprove.json.acl).toHaveLength(1)
      expect((aclAfterApprove.json.acl as Array<Record<string, unknown>>)[0]).toMatchObject({
        subject: 'guest_0123456789abcdef',
        role: 'comment',
      })
      const aclRoleUpdated = await postJson(base, {
        t: shellToken,
        op: 'acl-update',
        subject: 'guest_0123456789abcdef',
        role: 'edit',
      })
      expect(aclRoleUpdated.status).toBe(200)
      expect((aclRoleUpdated.json.acl as Array<Record<string, unknown>>)[0]).toMatchObject({
        subject: 'guest_0123456789abcdef',
        role: 'edit',
      })
      const aclRoleMissing = await postJson(base, {
        t: shellToken,
        op: 'acl-update',
        subject: 'guest_0123456789abcdef',
      })
      expect(aclRoleMissing.status).toBe(400)
      const aclRemoved = await postJson(base, {
        t: shellToken,
        op: 'acl-update',
        subject: 'guest_0123456789abcdef',
        remove: true,
      })
      expect(aclRemoved.status).toBe(200)
      expect(aclRemoved.json.acl).toEqual([])
      const aclEmailAdded = await postJson(base, {
        t: shellToken,
        op: 'acl-update',
        subject: 'guest@example.com',
        role: 'view',
      })
      expect(aclEmailAdded.status).toBe(200)
      expect((aclEmailAdded.json.acl as Array<Record<string, unknown>>)[0]).toMatchObject({
        subject: 'guest@example.com',
        role: 'view',
      })
      const aclEmailRemoved = await postJson(base, {
        t: shellToken,
        op: 'acl-update',
        subject: 'guest@example.com',
        remove: true,
      })
      expect(aclEmailRemoved.status).toBe(200)
      expect(aclEmailRemoved.json.acl).toEqual([])
    } finally {
      await app.close()
    }
  })

  it('drives the non-blocking action dialog without native browser prompts', async () => {
    type FakeHandler = (event: {
      key?: string
      target?: unknown
      preventDefault: () => void
      stopPropagation: () => void
    }) => void
    type FakeEl = {
      hidden: boolean
      disabled: boolean
      textContent: string
      className: string
      value: string
      placeholder: string
      focused: boolean
      selected: boolean
      addEventListener: (type: string, fn: FakeHandler) => void
      fire: (type: string, event?: Partial<Parameters<FakeHandler>[0]>) => void
      focus: () => void
      select: () => void
    }
    const fakeEl = (): FakeEl => {
      const handlers: Record<string, FakeHandler[]> = {}
      const el: FakeEl = {
        hidden: false,
        disabled: false,
        textContent: '',
        className: '',
        value: '',
        placeholder: '',
        focused: false,
        selected: false,
        addEventListener(type, fn) {
          ;(handlers[type] ??= []).push(fn)
        },
        fire(type, event) {
          for (const fn of handlers[type] ?? []) {
            fn({ preventDefault() {}, stopPropagation() {}, ...event })
          }
        },
        focus() {
          el.focused = true
        },
        select() {
          el.selected = true
        },
      }
      return el
    }
    const nodes = {
      actionDlg: fakeEl(),
      actionTitle: fakeEl(),
      actionMsg: fakeEl(),
      actionInput: fakeEl(),
      actionCancel: fakeEl(),
      actionOk: fakeEl(),
    }
    nodes.actionDlg.hidden = true
    nodes.actionInput.hidden = true
    const docHandlers: Record<string, FakeHandler[]> = {}
    const fakeDocument = {
      getElementById(id: string) {
        return (nodes as Record<string, FakeEl>)[id] ?? null
      },
      addEventListener(type: string, fn: FakeHandler) {
        ;(docHandlers[type] ??= []).push(fn)
      },
    }
    const start = ARTIFACT_SHELL_JS.indexOf('var actionDlg=document.getElementById("actionDlg")')
    const end = ARTIFACT_SHELL_JS.indexOf('\nfunction renameArtifact(){')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const actionSrc = ARTIFACT_SHELL_JS.slice(start, end)
    interface DialogOpts {
      title: string
      message?: string
      ok?: string
      danger?: boolean
      input?: { value?: string; placeholder?: string }
      emptyMessage?: string
      onOk?: (value: string) => unknown
    }
    interface DialogApi {
      askAction: (opts: DialogOpts) => Promise<boolean>
      askConfirm: (
        title: string,
        message: string,
        ok: string,
        onOk: () => unknown,
        danger?: boolean,
      ) => Promise<boolean>
    }
    const timers: Array<() => void> = []
    const makeDialog = new Function(
      'document',
      'setTimeout',
      `${actionSrc}\nreturn {askAction:askAction,askConfirm:askConfirm}`,
    ) as (document: unknown, timer: (fn: () => void) => void) => DialogApi
    const dialog = makeDialog(fakeDocument, (fn) => timers.push(fn))
    const fireDocKey = (key: string) => {
      for (const fn of docHandlers.keydown ?? []) {
        fn({ key, preventDefault() {}, stopPropagation() {} })
      }
    }
    const flush = async () => {
      await Promise.resolve()
      await Promise.resolve()
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    let submitted = ''
    const rename = dialog.askAction({
      title: 'Rename artifact',
      input: { value: 'Old title', placeholder: 'Title' },
      ok: 'Save',
      emptyMessage: 'Title cannot be empty',
      onOk: (value) => {
        submitted = value
        return Promise.reject(new Error('Network down'))
      },
    })
    expect(nodes.actionDlg.hidden).toBe(false)
    expect(nodes.actionTitle.textContent).toBe('Rename artifact')
    expect(nodes.actionInput.hidden).toBe(false)
    expect(nodes.actionInput.value).toBe('Old title')
    expect(timers).toHaveLength(1)
    timers[0]!()
    expect(nodes.actionInput.focused).toBe(true)
    expect(nodes.actionInput.selected).toBe(true)

    nodes.actionInput.value = '   '
    nodes.actionOk.fire('click')
    expect(submitted).toBe('')
    expect(nodes.actionMsg.textContent).toBe('Title cannot be empty')
    expect(nodes.actionMsg.hidden).toBe(false)
    expect(nodes.actionDlg.hidden).toBe(false)

    nodes.actionInput.value = 'New title'
    nodes.actionInput.fire('keydown', { key: 'Enter' })
    expect(nodes.actionOk.disabled).toBe(true)
    expect(nodes.actionCancel.disabled).toBe(true)
    await flush()
    expect(submitted).toBe('New title')
    expect(nodes.actionMsg.textContent).toBe('Network down')
    expect(nodes.actionDlg.hidden).toBe(false)
    expect(nodes.actionOk.disabled).toBe(false)
    expect(nodes.actionCancel.disabled).toBe(false)

    nodes.actionCancel.fire('click')
    await expect(rename).resolves.toBe(false)
    expect(nodes.actionDlg.hidden).toBe(true)

    let release: () => void = () => {}
    const pending = dialog.askConfirm(
      'Delete this artifact?',
      'This cannot be undone.',
      'Delete',
      () => new Promise<void>((resolve) => (release = resolve)),
      true,
    )
    expect(nodes.actionInput.hidden).toBe(true)
    expect(nodes.actionOk.textContent).toBe('Delete')
    expect(nodes.actionOk.className).toBe('danger')
    nodes.actionOk.fire('click')
    expect(nodes.actionOk.disabled).toBe(true)
    expect(nodes.actionCancel.disabled).toBe(true)
    await Promise.resolve()
    await Promise.resolve()
    fireDocKey('Escape')
    expect(nodes.actionDlg.hidden).toBe(false)
    release()
    await flush()
    expect(nodes.actionDlg.hidden).toBe(true)
    await expect(pending).resolves.toBe(true)

    const idle = dialog.askConfirm(
      'Stop sharing this artifact?',
      'Link off',
      'Stop',
      () => true,
      true,
    )
    fireDocKey('Escape')
    await expect(idle).resolves.toBe(false)
    expect(nodes.actionDlg.hidden).toBe(true)

    const backdrop = dialog.askAction({ title: 'Delete this comment?' })
    nodes.actionDlg.fire('click', { target: nodes.actionDlg })
    await expect(backdrop).resolves.toBe(false)
    expect(nodes.actionDlg.hidden).toBe(true)
  })
})
