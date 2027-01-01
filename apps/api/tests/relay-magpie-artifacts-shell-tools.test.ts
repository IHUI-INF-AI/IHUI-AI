// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
import { handleShareComments } from '../src/services/relay-magpie-artifacts-share-comments.js'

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
    expect(ARTIFACT_SHELL_JS).toContain('function commentDeepLink(tid,link)')
    expect(ARTIFACT_SHELL_JS).toContain('copyCommentLink(t.id,t.link)')
    expect(ARTIFACT_SHELL_JS).toContain('/#comment=')
    expect(ARTIFACT_SHELL_JS).toContain('visitorAgent')
    expect(ARTIFACT_SHELL_JS).toContain('visitorRows')
    expect(ARTIFACT_SHELL_JS).toContain('giveVisitors')
    expect(ARTIFACT_SHELL_JS).toContain('Have "+names.agent+" change the page')
    expect(ARTIFACT_SHELL_JS).toContain('Update link')
    expect(ARTIFACT_SHELL_JS).toContain('link-update')
    expect(ARTIFACT_SHELL_JS).toContain('visitorWhy')
    expect(ARTIFACT_SHELL_JS).toContain('placeVersionMenu')
    expect(ARTIFACT_SHELL_JS).toContain('createElementNS')
    expect(ARTIFACT_SHELL_JS).toContain('svgIcon("check")')
    expect(ARTIFACT_SHELL_JS).toContain('svgIcon("diff")')
    expect(ARTIFACT_SHELL_JS).toContain('function threadIsHere')
    expect(ARTIFACT_SHELL_JS).toContain('function versionURLFor')
    expect(ARTIFACT_SHELL_JS).toContain('function renderOtherThreads')
    expect(ARTIFACT_SHELL_JS).toContain('Other versions (')
    expect(ARTIFACT_SHELL_JS).toContain('addEventListener("hashchange",openHashThread)')
    expect(ARTIFACT_SHELL_JS).toContain('location.replace(versionURLFor')
    expect(html).toContain('<option value="visitors">Visitors</option>')
    expect(ARTIFACT_SHELL_JS).toContain('linkThreads')
    expect(ARTIFACT_SHELL_JS).toContain('Shared link')
    expect(ARTIFACT_SHELL_JS).toContain('Visitor · ')
    expect(ARTIFACT_SHELL_JS).toContain('if(!t.link)')
    expect(ARTIFACT_SHELL_JS).toContain('rp.link=true')
    expect(ARTIFACT_SHELL_JS).toContain('rq.link=true')
    expect(ARTIFACT_SHELL_JS).toContain('dq.link=true')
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
    expect(ARTIFACT_SHELL_JS).not.toContain('window.confirm(')
    expect(ARTIFACT_SHELL_JS).toContain('actionCancel.textContent=opts.cancel||"Cancel"')
    expect(ARTIFACT_SHELL_JS).toContain('cancel:"Don\'t allow"')
    expect(ARTIFACT_SHELL_JS).toContain('Grant Full Computer Access?')
    expect(ARTIFACT_SHELL_JS).not.toContain('if(!consent())')
    expect((ARTIFACT_SHELL_JS.match(/consent\(\)\.then\(function\(ok\)/g) ?? []).length).toBe(3)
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
    expect(html).toContain('id="vbtn" type="button" title="Versions"')
    expect(html).toContain('id="vmenu" hidden role="menu" aria-label="Versions"')
    expect(ARTIFACT_SHELL_JS).toContain('function openVersionMenu')
    expect(ARTIFACT_SHELL_JS).toContain('function closeVersionMenu')
    expect(ARTIFACT_SHELL_JS).toContain('function switchVersion')
    expect(ARTIFACT_SHELL_JS).toContain('menuitemradio')
    expect(ARTIFACT_SHELL_JS).toContain('aria-checked')
    expect(ARTIFACT_SHELL_JS).toContain('ver-diff-btn')
    expect(ARTIFACT_SHELL_JS).toContain('ver-tick')
    expect(ARTIFACT_SHELL_JS).toContain('ArrowDown')
    expect(ARTIFACT_SHELL_JS).toContain('ArrowUp')
    expect(ARTIFACT_SHELL_JS).toContain('versionOutside')
    expect(ARTIFACT_SHELL_JS).toContain('vmenu.hidden?openVersionMenu():closeVersionMenu(true)')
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
      const exportedHtml = await htmlRes.text()
      expect(exportedHtml).toContain('data-ihui-fonts="v1"')
      expect(exportedHtml).toContain("url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2')")
      expect(exportedHtml).toContain('<p>hello</p>')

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
      expect(zipText).toContain('data-ihui-fonts="v1"')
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

  it('drives the version menu with checkmarks, latest tag, diff chips and keyboard focus', () => {
    type FakeHandler = (event: {
      key?: string
      target?: unknown
      preventDefault: () => void
      stopPropagation: () => void
    }) => void
    type FakeNode = {
      tagName: string
      className: string
      hidden: boolean
      textContent: string
      dataset: Record<string, string>
      tabIndex: number
      type: string
      attrs: Record<string, string>
      children: FakeNode[]
      parent: FakeNode | null
      classList: {
        add: (c: string) => void
        remove: (c: string) => void
        contains: (c: string) => boolean
      }
      appendChild: (child: FakeNode) => FakeNode
      setAttribute: (name: string, value: string) => void
      getAttribute: (name: string) => string | null
      addEventListener: (type: string, fn: FakeHandler) => void
      fire: (type: string, event?: Partial<Parameters<FakeHandler>[0]>) => void
      click: () => void
      focus: () => void
      contains: (node: unknown) => boolean
      querySelector: (sel: string) => FakeNode | null
      querySelectorAll: (sel: string) => FakeNode[]
      onkeydown?: FakeHandler
    }
    const docState: { activeElement: FakeNode | null } = { activeElement: null }
    const makeNode = (tagName: string): FakeNode => {
      let rawText = ''
      const handlers: Record<string, FakeHandler[]> = {}
      const node: FakeNode = {
        tagName,
        className: '',
        hidden: false,
        get textContent() {
          return node.children.length ? node.children.map((c) => c.textContent).join(' ') : rawText
        },
        set textContent(value: string) {
          rawText = String(value)
          if (rawText === '') node.children.length = 0
        },
        dataset: {},
        tabIndex: -1,
        type: '',
        attrs: {},
        children: [],
        parent: null,
        classList: {
          add(c) {
            const parts = node.className.split(/\s+/).filter(Boolean)
            if (!parts.includes(c)) parts.push(c)
            node.className = parts.join(' ')
          },
          remove(c) {
            node.className = node.className
              .split(/\s+/)
              .filter((x) => x && x !== c)
              .join(' ')
          },
          contains(c) {
            return node.className.split(/\s+/).includes(c)
          },
        },
        appendChild(child) {
          child.parent = node
          node.children.push(child)
          return child
        },
        setAttribute(name, value) {
          node.attrs[name] = String(value)
        },
        getAttribute(name) {
          return node.attrs[name] ?? null
        },
        addEventListener(type, fn) {
          ;(handlers[type] ??= []).push(fn)
        },
        fire(type, event) {
          for (const fn of handlers[type] ?? []) {
            fn({ preventDefault() {}, stopPropagation() {}, ...event })
          }
        },
        click() {
          node.fire('click')
        },
        focus() {
          docState.activeElement = node
        },
        contains(target) {
          let cur = target as FakeNode | null
          while (cur) {
            if (cur === node) return true
            cur = cur.parent
          }
          return false
        },
        querySelector(sel) {
          return node.querySelectorAll(sel)[0] ?? null
        },
        querySelectorAll(sel) {
          const out: FakeNode[] = []
          const versionSel = /^\[data-version="(.+)"\]$/.exec(sel)
          const match = (n: FakeNode) => {
            if (versionSel) return n.dataset.version === versionSel[1]
            if (sel === 'button') return n.tagName === 'button'
            if (sel.startsWith('.')) return n.classList.contains(sel.slice(1))
            return false
          }
          const walk = (n: FakeNode) => {
            for (const child of n.children) {
              if (match(child)) out.push(child)
              walk(child)
            }
          }
          walk(node)
          return out
        },
      }
      return node
    }
    const docHandlers: Record<string, FakeHandler[]> = {}
    const winHandlers: Record<string, FakeHandler[]> = {}
    const fakeDocument = {
      get activeElement() {
        return docState.activeElement
      },
      addEventListener(type: string, fn: FakeHandler) {
        ;(docHandlers[type] ??= []).push(fn)
      },
      removeEventListener(type: string, fn: FakeHandler) {
        const list = docHandlers[type]
        if (!list) return
        const i = list.indexOf(fn)
        if (i >= 0) list.splice(i, 1)
      },
      getElementById() {
        return null
      },
    }
    const fakeWindow = {
      addEventListener(type: string, fn: FakeHandler) {
        ;(winHandlers[type] ??= []).push(fn)
      },
      removeEventListener(type: string, fn: FakeHandler) {
        const list = winHandlers[type]
        if (!list) return
        const i = list.indexOf(fn)
        if (i >= 0) list.splice(i, 1)
      },
    }
    let assigned = ''
    const location = {
      assign(url: string) {
        assigned = url
      },
    }
    const elFn = (tag: string, cls?: string | null, text?: string) => {
      const n = makeNode(tag)
      if (cls) n.className = cls
      if (text !== undefined) n.textContent = text
      return n
    }
    const vbtn = makeNode('button')
    vbtn.hidden = true
    const vmenu = makeNode('div')
    vmenu.hidden = true
    const moreMenu = makeNode('div')
    const moreBtn = makeNode('button')
    moreBtn.setAttribute('aria-expanded', 'false')
    const inviteMenu = makeNode('div')
    inviteMenu.hidden = true
    const versions = [
      { n: 1, label: 'alpha', agentName: 'Alex', at: 't1' },
      { n: 2, label: 'beta', at: 't2' },
      { n: 3, at: 't3' },
    ]
    let diffArgs: [number, number] | null = null
    const start = ARTIFACT_SHELL_JS.indexOf('function renderVersions(){')
    const end = ARTIFACT_SHELL_JS.indexOf('\nvar inviteState=null')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const menuSrc = ARTIFACT_SHELL_JS.slice(start, end)
    const api = new Function(
      'document',
      'window',
      'location',
      'el',
      'vbtn',
      'vmenu',
      'versions',
      'latest',
      'shown',
      'S',
      'fmtRel',
      'openDiffDrawer',
      'openDBBrowser',
      'openSourceDrawer',
      'downloadExport',
      'closeInviteMenu',
      'moreMenu',
      'moreBtn',
      'inviteMenu',
      `${menuSrc}\nreturn {renderVersions:renderVersions,openVersionMenu:openVersionMenu,closeVersionMenu:closeVersionMenu}`,
    )(
      fakeDocument,
      fakeWindow,
      location,
      elFn,
      vbtn,
      vmenu,
      versions,
      3,
      2,
      { base: '/a/', id: 'abc', pinned: false, version: null },
      () => 'just now',
      (from: number, to: number) => {
        diffArgs = [from, to]
      },
      () => {},
      () => {},
      () => {},
      () => {},
      moreMenu,
      moreBtn,
      inviteMenu,
    ) as {
      renderVersions: () => void
      openVersionMenu: (focusVersion?: string | null) => void
      closeVersionMenu: (focus?: boolean) => void
    }

    api.renderVersions()
    expect(vbtn.hidden).toBe(false)
    expect(vbtn.textContent).toBe('v2')
    expect(vbtn.getAttribute('aria-expanded')).toBe('false')
    const items = vmenu.querySelectorAll('.ver-item')
    expect(items).toHaveLength(3)
    expect(items[0]!.getAttribute('aria-checked')).toBe('false')
    expect(items[0]!.dataset.version).toBe('1')
    expect(items[0]!.querySelector('.ver-diff-btn')?.textContent).toBe('Diff')
    expect(items[0]!.textContent).toContain('v1 · alpha')
    expect(items[0]!.textContent).toContain('Alex · just now')
    expect(items[1]!.getAttribute('aria-checked')).toBe('true')
    expect(items[1]!.querySelector('.ver-diff-btn')).toBeNull()
    expect(items[2]!.querySelector('.ver-tag')?.textContent).toBe('Latest')
    expect(items[2]!.querySelector('.ver-diff-btn')?.textContent).toBe('Diff')
    expect(vmenu.querySelectorAll('button')).toHaveLength(8)

    items[1]!.click()
    expect(assigned).toBe('')

    api.openVersionMenu()
    expect(vmenu.hidden).toBe(false)
    expect(vbtn.getAttribute('aria-expanded')).toBe('true')
    expect(vbtn.classList.contains('on')).toBe(true)
    expect(docState.activeElement).toBe(items[1])
    const press = (key: string) =>
      vmenu.onkeydown!({ key, preventDefault() {}, stopPropagation() {} })
    press('ArrowDown')
    expect(docState.activeElement).toBe(items[2])
    press('ArrowDown')
    expect(docState.activeElement).toBe(items[0])
    press('ArrowUp')
    expect(docState.activeElement).toBe(items[2])
    press('Home')
    expect(docState.activeElement).toBe(items[0])
    press('End')
    expect(docState.activeElement).toBe(items[2])
    press('Escape')
    expect(vmenu.hidden).toBe(true)
    expect(docState.activeElement).toBe(vbtn)
    expect(vbtn.getAttribute('aria-expanded')).toBe('false')

    api.openVersionMenu()
    expect((docHandlers.pointerdown ?? []).length).toBe(1)
    const outside = makeNode('div')
    for (const fn of [...(docHandlers.pointerdown ?? [])]) {
      fn({ target: outside, preventDefault() {}, stopPropagation() {} })
    }
    expect(vmenu.hidden).toBe(true)
    expect((docHandlers.pointerdown ?? []).length).toBe(0)

    api.openVersionMenu()
    for (const fn of [...(winHandlers.blur ?? [])]) {
      fn({ preventDefault() {}, stopPropagation() {} })
    }
    expect(vmenu.hidden).toBe(true)

    api.openVersionMenu()
    const chip = items[0]!.querySelector('.ver-diff-btn')!
    chip.fire('keydown', { key: 'Enter' })
    expect(diffArgs).toEqual([1, 2])
    expect(vmenu.hidden).toBe(true)

    api.openVersionMenu()
    items[0]!.click()
    expect(assigned).toBe('/a/abc@1/')
    api.openVersionMenu()
    items[2]!.click()
    expect(assigned).toBe('/a/abc/')

    api.openVersionMenu()
    items[0]!.focus()
    expect(docState.activeElement).toBe(items[0])
    api.renderVersions()
    expect(vmenu.hidden).toBe(false)
    const refreshed = vmenu.querySelectorAll('.ver-item')
    expect(refreshed).toHaveLength(3)
    expect(docState.activeElement).toBe(refreshed[0])
    expect(vbtn.getAttribute('aria-expanded')).toBe('true')
    const pressRefreshed = (key: string) =>
      vmenu.onkeydown!({ key, preventDefault() {}, stopPropagation() {} })
    pressRefreshed('Tab')
    expect(vmenu.hidden).toBe(true)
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
      cancel?: string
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

    const allow = dialog.askAction({
      title: 'Let “Demo” use Camera?',
      ok: 'Allow',
      cancel: "Don't allow",
    })
    expect(nodes.actionOk.textContent).toBe('Allow')
    expect(nodes.actionCancel.textContent).toBe("Don't allow")
    nodes.actionOk.fire('click')
    await expect(allow).resolves.toBe(true)
    expect(nodes.actionDlg.hidden).toBe(true)

    const resetLabel = dialog.askConfirm('Stop sharing?', 'Link off', 'Stop', () => true, true)
    expect(nodes.actionCancel.textContent).toBe('Cancel')
    nodes.actionCancel.fire('click')
    await expect(resetLabel).resolves.toBe(false)
  })

  it('asks device, comment and full desktop consent through the non-blocking dialog', async () => {
    interface AskOpts {
      title?: string
      message?: string
      ok?: string
      cancel?: string
      onOk?: () => unknown
    }

    const deviceStart = ARTIFACT_SHELL_JS.indexOf('function askDeviceConsent(cap){')
    const deviceEnd = ARTIFACT_SHELL_JS.indexOf('\nvar threads=[],')
    expect(deviceStart).toBeGreaterThan(-1)
    expect(deviceEnd).toBeGreaterThan(deviceStart)
    const deviceSrc = ARTIFACT_SHELL_JS.slice(deviceStart, deviceEnd)
    let deviceState = 'prompt'
    let deviceAsks = 0
    let deviceOpts: AskOpts | null = null
    let deviceAnswer = false
    const grants: Array<{ cap: string; v: string }> = []
    const askDeviceConsent = new Function(
      'devGet',
      'devGrantChange',
      'DEV_NAMES',
      'S',
      'askAction',
      `${deviceSrc}\nreturn askDeviceConsent`,
    )(
      (_cap: string) => deviceState,
      (cap: string, v: string) => {
        deviceState = v
        grants.push({ cap, v })
      },
      { camera: 'Camera' },
      { id: 'abc', title: 'Demo' },
      (opts: AskOpts) => {
        deviceAsks += 1
        deviceOpts = opts
        return Promise.resolve(deviceAnswer)
      },
    ) as (cap: string) => Promise<boolean>

    await expect(askDeviceConsent('camera')).rejects.toMatchObject({ code: 'not_granted' })
    expect(deviceAsks).toBe(1)
    expect(deviceOpts!.title).toContain('Camera')
    expect(deviceOpts!.ok).toBe('Allow')
    expect(deviceOpts!.cancel).toBe("Don't allow")
    expect(grants).toEqual([{ cap: 'camera', v: 'deny' }])

    deviceState = 'prompt'
    deviceAsks = 0
    deviceAnswer = true
    grants.length = 0
    await expect(askDeviceConsent('camera')).resolves.toBe(true)
    expect(deviceAsks).toBe(1)
    expect(grants).toEqual([{ cap: 'camera', v: 'allow' }])

    deviceState = 'allow'
    deviceAsks = 0
    await expect(askDeviceConsent('camera')).resolves.toBe(true)
    expect(deviceAsks).toBe(0)
    deviceState = 'deny'
    await expect(askDeviceConsent('camera')).rejects.toMatchObject({ code: 'not_granted' })
    expect(deviceAsks).toBe(0)

    const consentStart = ARTIFACT_SHELL_JS.indexOf('function consentState(){')
    const consentEnd = ARTIFACT_SHELL_JS.indexOf('function openComposer(data){')
    expect(consentStart).toBeGreaterThan(-1)
    expect(consentEnd).toBeGreaterThan(consentStart)
    const consentSrc = ARTIFACT_SHELL_JS.slice(consentStart, consentEnd)
    const store = new Map<string, string>()
    let consentAsks = 0
    let consentOpts: AskOpts | null = null
    let consentAnswer = false
    const consentApi = new Function(
      'localStorage',
      'consentKey',
      'S',
      'askAction',
      'permPush',
      `${consentSrc}\nreturn {consent:consent,consentState:consentState}`,
    )(
      {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, String(value))
        },
      },
      'magpie.artifact.abc.comments',
      { id: 'abc', title: 'Demo' },
      (opts: AskOpts) => {
        consentAsks += 1
        consentOpts = opts
        return Promise.resolve(consentAnswer)
      },
      () => {},
    ) as { consent: () => Promise<boolean>; consentState: () => string }

    await expect(consentApi.consent()).resolves.toBe(false)
    expect(consentAsks).toBe(1)
    expect(consentOpts!.title).toContain('comment as you?')
    expect(consentOpts!.ok).toBe('Allow')
    expect(consentOpts!.cancel).toBe("Don't allow")
    expect(consentApi.consentState()).toBe('deny')

    store.clear()
    consentAsks = 0
    consentAnswer = true
    await expect(consentApi.consent()).resolves.toBe(true)
    expect(consentAsks).toBe(1)
    expect(consentApi.consentState()).toBe('allow')

    consentAsks = 0
    await expect(consentApi.consent()).resolves.toBe(true)
    expect(consentAsks).toBe(0)

    expect(ARTIFACT_SHELL_JS).toContain(
      'askAction({title:"Grant Full Computer Access?",message:"Full Computer Access lets this page read/write any file and run commands on this computer.",ok:"Allow",cancel:"Don\'t allow",onOk:go})',
    )
  })

  it('pulls shared-link visitor comments into the viewer and routes owner reply/resolve/delete', async () => {
    const published = await publishArtifact({
      html: '<!doctype html><title>Shared</title>\n<h1>Hi</h1>',
      capabilities: { comments: {} },
    })
    const id = published.meta.id
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)
    await shareArtifactLatest(id, process.env, undefined, { comments: true })
    const share = await sharedArtifact(id)
    expect(share).not.toBeNull()
    const visitorViewer = {
      id: 'visitor-1',
      name: 'Alice',
      owner: false,
      role: 'comment',
      version: share!.version,
      artifactVersion: share!.version,
      on: true,
    }
    const created = await handleShareComments(
      share!,
      visitorViewer,
      {
        op: 'create',
        text: 'Please make the heading shorter',
        version: share!.version,
        anchor: { path: 'h1', x: 0.5, y: 0.5 },
        label: 'Heading',
        quote: 'Hi',
      },
      { ip: '192.0.2.10' },
    )
    const threadId = String((created.thread as Record<string, unknown>).id)

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const pageList = await postJson(base, { t: pageToken, op: 'list' })
      expect(pageList.status).toBe(403)

      const local = await postJson(base, {
        t: shellToken,
        op: 'create',
        text: 'Local note',
        version: 1,
      })
      expect(local.status).toBe(200)

      const listed = await postJson(base, { t: shellToken, op: 'list' })
      expect(listed.status).toBe(200)
      expect((listed.json.threads as Array<Record<string, unknown>>).length).toBe(1)
      const linkThreads = listed.json.linkThreads as Array<Record<string, unknown>>
      expect(linkThreads).toHaveLength(1)
      expect(linkThreads[0]).toMatchObject({
        id: threadId,
        version: 1,
        label: 'Heading',
        quote: 'Hi',
        link: true,
        anchor: { path: 'h1', x: 0.5, y: 0.5 },
      })
      const visitorComments = linkThreads[0]!.comments as Array<Record<string, unknown>>
      expect(visitorComments[0]).toMatchObject({
        author: 'Alice',
        guest: true,
        text: 'Please make the heading shorter',
      })

      const replied = await postJson(base, {
        t: shellToken,
        op: 'reply',
        tid: threadId,
        text: 'Owner answer',
        link: true,
      })
      expect(replied.status).toBe(200)
      expect(String(replied.json.commentId)).not.toBe('')
      const afterReply = await postJson(base, { t: shellToken, op: 'list' })
      const afterReplyThreads = afterReply.json.linkThreads as Array<Record<string, unknown>>
      expect(afterReplyThreads).toHaveLength(1)
      const afterReplyComments = afterReplyThreads[0]!.comments as Array<Record<string, unknown>>
      expect(afterReplyComments).toHaveLength(2)
      expect(afterReplyComments[1]).toMatchObject({
        author: 'owner',
        text: 'Owner answer',
      })
      expect(afterReplyComments[1]!.guest).toBeUndefined()

      const resolved = await postJson(base, {
        t: shellToken,
        op: 'resolve',
        tid: threadId,
        resolved: true,
        link: true,
      })
      expect(resolved.status).toBe(200)
      const afterResolve = await postJson(base, { t: shellToken, op: 'list' })
      expect((afterResolve.json.linkThreads as Array<Record<string, unknown>>)[0]).toMatchObject({
        id: threadId,
        resolved: true,
      })

      const deleted = await postJson(base, {
        t: shellToken,
        op: 'delete',
        tid: threadId,
        link: true,
      })
      expect(deleted.status).toBe(200)
      const afterDelete = await postJson(base, { t: shellToken, op: 'list' })
      expect(afterDelete.json.linkThreads).toEqual([])
      expect((afterDelete.json.threads as Array<Record<string, unknown>>).length).toBe(1)

      const off = await postJson(base, { t: shellToken, op: 'invite-off' })
      expect(off.status).toBe(200)
      const afterOff = await postJson(base, { t: shellToken, op: 'list' })
      expect(afterOff.json.linkThreads).toEqual([])
    } finally {
      await app.close()
    }
  })

  it('filters shared-link visitor comments out of You and Agents', () => {
    const start = ARTIFACT_SHELL_JS.indexOf('function threadMatchesFilter(t){')
    const end = ARTIFACT_SHELL_JS.indexOf('\nfunction threadIsHere', start)
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const src = ARTIFACT_SHELL_JS.slice(start, end)
    const filterEl = { value: 'open' }
    const authorFilter = { value: 'all' }
    const searchFilter = { value: '' }
    const matches = new Function(
      'filterEl',
      'authorFilter',
      'searchFilter',
      `${src}\nreturn threadMatchesFilter`,
    )(filterEl, authorFilter, searchFilter) as (t: Record<string, unknown>) => boolean
    const visitorThread = { comments: [{ text: 'hi', guest: true }], resolved: false }
    authorFilter.value = 'you'
    expect(matches(visitorThread)).toBe(false)
    authorFilter.value = 'agents'
    expect(matches(visitorThread)).toBe(false)
    authorFilter.value = 'visitors'
    expect(matches(visitorThread)).toBe(true)
    authorFilter.value = 'all'
    expect(matches(visitorThread)).toBe(true)
  })

  it('builds visitor comment links on the shared page URL', () => {
    const start = ARTIFACT_SHELL_JS.indexOf('function commentDeepLink(tid,link){')
    const end = ARTIFACT_SHELL_JS.indexOf('\nfunction copyCommentLink', start)
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const src = ARTIFACT_SHELL_JS.slice(start, end)
    const make = new Function('location', 'inviteState', `${src}\nreturn commentDeepLink`) as (
      location: { origin: string; pathname: string; search: string },
      inviteState: { url?: string } | null,
    ) => (tid: string, link?: boolean) => string
    const shared = make(
      { origin: 'https://artifacts.example', pathname: '/a/abc/', search: '' },
      { url: 'https://share.example/s/s1' },
    )
    expect(shared('t+1', true)).toBe('https://share.example/s/s1/#comment=t%2B1')
    expect(shared('t+1')).toBe('https://artifacts.example/a/abc/#comment=t%2B1')
    const local = make(
      { origin: 'https://artifacts.example', pathname: '/a/abc/', search: '?v=2' },
      { url: '' },
    )
    expect(local('t2', true)).toBe('https://artifacts.example/a/abc/?v=2#comment=t2')
  })

  it('folds comments from other versions and follows comment links across versions', () => {
    type NodeLike = {
      tagName: string
      className: string
      hidden: boolean
      title: string
      type: string
      textContent: string
      value: string
      children: NodeLike[]
      attrs: Record<string, string>
      classList: { add: (c: string) => void; remove: (c: string) => void }
      scrollIntoView: () => void
      appendChild: (child: NodeLike) => NodeLike
      setAttribute: (name: string, value: string) => void
      getAttribute: (name: string) => string | null
      addEventListener: (type: string, fn: () => void) => void
      click: () => void
    }
    const makeNode = (tagName: string, className?: string | null, _text?: string): NodeLike => {
      const handlers: Record<string, Array<() => void>> = {}
      let raw = ''
      const node: NodeLike = {
        tagName,
        className: className ?? '',
        hidden: false,
        title: '',
        type: '',
        get textContent() {
          return node.children.length ? node.children.map((c) => c.textContent).join(' ') : raw
        },
        set textContent(value: string) {
          raw = String(value)
          if (raw === '') node.children.length = 0
        },
        value: '',
        children: [],
        attrs: {},
        classList: {
          add(c: string) {
            if (!node.className.split(/s+/).includes(c)) {
              node.className = (node.className + ' ' + c).trim()
            }
          },
          remove() {},
        },
        scrollIntoView() {},
        appendChild(child) {
          node.children.push(child)
          return child
        },
        setAttribute(name, value) {
          node.attrs[name] = String(value)
        },
        getAttribute(name) {
          return node.attrs[name] ?? null
        },
        addEventListener(type, fn) {
          ;(handlers[type] ??= []).push(fn)
        },
        click() {
          for (const fn of handlers.click ?? []) fn()
        },
      }
      return node
    }
    const el = (tag: string, cls?: string | null, text?: string) => {
      const node = makeNode(tag, cls)
      if (text !== undefined) node.textContent = text
      return node
    }
    const assigned: string[] = []
    const replaced: string[] = []
    const location = {
      origin: 'https://artifacts.example',
      pathname: '/a/abc@1/',
      search: '',
      hash: '#comment=t2',
      assign(url: string) {
        assigned.push(url)
      },
      replace(url: string) {
        replaced.push(url)
      },
    }
    const threads = [
      { id: 't1', version: 1, resolved: false, label: 'Old one', comments: [{ text: 'old' }] },
      { id: 't2', version: 1, resolved: true, label: '', comments: [{ text: 'older' }] },
      { id: 't3', version: 2, resolved: false, label: '', comments: [{ text: 'current' }] },
    ]
    const threadsEl = makeNode('div')
    const threadEls: Record<string, NodeLike> = {}
    const panel = makeNode('div')
    panel.hidden = true
    const toggle = makeNode('button')
    const filterEl = makeNode('select')
    filterEl.value = 'open'
    const authorFilter = makeNode('select')
    authorFilter.value = 'agents'
    const searchFilter = makeNode('input')
    searchFilter.value = 'current'
    let renderCalls = 0
    let hashListener = ''
    let flashed = ''
    const card = makeNode('div')
    const scrollCalls: number[] = []
    card.scrollIntoView = () => scrollCalls.push(1)
    card.classList = { add: (c: string) => (flashed = c), remove: () => {} }
    const renderThreads = () => {
      renderCalls += 1
      threadEls.t3 = card
    }
    const srcStart = ARTIFACT_SHELL_JS.indexOf('var othersOpen=false;')
    const srcEnd = ARTIFACT_SHELL_JS.indexOf('function renderThreads(){')
    expect(srcStart).toBeGreaterThan(-1)
    expect(srcEnd).toBeGreaterThan(srcStart)
    const src = ARTIFACT_SHELL_JS.slice(srcStart, srcEnd)
    const api = new Function(
      'document',
      'location',
      'threads',
      'shown',
      'latest',
      'S',
      'el',
      'threadsEl',
      'threadEls',
      'panel',
      'toggle',
      'filterEl',
      'authorFilter',
      'searchFilter',
      'renderThreads',
      'addEventListener',
      'setTimeout',
      'drawPins',
      'pushPins',
      'renderOtherThreads',
      `${src}
return {threadIsHere:threadIsHere,versionURLFor:versionURLFor,openThreadVersion:openThreadVersion,openHashThread:openHashThread,renderOtherThreads:renderOtherThreads}`,
    )(
      {
        getElementById: (id: string) =>
          id === 'authorFilter' ? authorFilter : id === 'searchFilter' ? searchFilter : null,
      },
      location,
      threads,
      2,
      3,
      { base: '/a/', id: 'abc', pinned: false },
      el,
      threadsEl,
      threadEls,
      panel,
      toggle,
      filterEl,
      authorFilter,
      searchFilter,
      renderThreads,
      (type: string) => {
        hashListener = type
      },
      () => 1,
      () => {},
      () => {},
      null,
    ) as {
      threadIsHere: (t: { version?: number }) => boolean
      versionURLFor: (n: number) => string
      openThreadVersion: (t: { id: string; version?: number }) => void
      openHashThread: () => void
      renderOtherThreads: (others: Array<Record<string, unknown>>) => void
    }

    expect(api.threadIsHere(threads[0]!)).toBe(false)
    expect(api.threadIsHere(threads[2]!)).toBe(true)
    expect(api.versionURLFor(2)).toBe('/a/abc@2/')
    expect(api.versionURLFor(3)).toBe('/a/abc/')
    expect(hashListener).toBe('hashchange')

    // Other-version threads are folded and open their own version with the comment hash.
    threadsEl.textContent = ''
    api.renderOtherThreads(threads.filter((t) => !api.threadIsHere(t)))
    const fold = threadsEl.children[0]!
    expect(fold.textContent).toBe('Other versions (2)')
    expect(fold.getAttribute('aria-expanded')).toBe('false')
    const otherList = threadsEl.children[1]!
    expect(otherList.hidden).toBe(true)
    fold.click()
    expect(otherList.hidden).toBe(false)
    expect(fold.getAttribute('aria-expanded')).toBe('true')
    expect(otherList.children[0]!.textContent).toBe('v1 Old one')
    expect(otherList.children[1]!.textContent).toBe('v1 · Resolved older')
    otherList.children[0]!.click()
    expect(assigned).toEqual(['/a/abc@1/#comment=t1'])

    // A deep link for a thread on another version redirects there instead of opening the panel.
    location.hash = '#comment=t1'
    api.openHashThread()
    expect(replaced).toEqual(['/a/abc@1/#comment=t1'])
    expect(panel.hidden).toBe(true)

    // Once on its version, the hash opens the comments panel, clears filters and highlights the card.
    location.hash = '#comment=t3'
    api.openHashThread()
    expect(panel.hidden).toBe(false)
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(filterEl.value).toBe('all')
    expect(authorFilter.value).toBe('all')
    expect(searchFilter.value).toBe('')
    expect(renderCalls).toBe(1)
    expect(scrollCalls).toHaveLength(1)
    expect(flashed).toBe('flash')

    // Invalid encoding and unknown ids are ignored without navigating.
    location.hash = '#comment=%E0%A4%A'
    api.openHashThread()
    location.hash = '#comment=missing'
    api.openHashThread()
    expect(replaced).toEqual(['/a/abc@1/#comment=t1'])
    expect(assigned).toEqual(['/a/abc@1/#comment=t1'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
