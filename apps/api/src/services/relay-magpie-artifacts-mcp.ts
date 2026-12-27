// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts MCP（2026-12-23 第 301 批，对标 artifacts_mcp.go）。
 *
 * 八工具：publish_artifact / artifact_guide / read_artifact / list_artifacts / open_artifact /
 * artifact_data / share_artifact / delete_artifact。存储与数据面复用 relay-magpie-artifacts。
 * 本批支持静态页面版本、辅助文件、项目数据 db、内嵌页面运行时（db/user/permissions/artifact/assets）与资产；usemagpie.ai 分享与其他页面能力不在本部署内，如实拒绝/说明。
 */
import { createHash } from 'node:crypto'
import {
  closeSync,
  constants as fsConstants,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, extname, isAbsolute, join, resolve } from 'node:path'
import {
  isMcpRecord,
  negotiateMcpProtocolVersion,
  type StreamableMcpDispatchConfig,
  type StreamableMcpToolCallResult,
  type StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'
import { normalizeMemoryAgent } from './relay-magpie-memory-mcp.js'
import {
  ARTIFACT_CAPABILITIES,
  ArtifactError,
  artifactData,
  artifactPageUrl,
  artifactsDir,
  cleanArtifactPath,
  deleteArtifact,
  listArtifactMetas,
  parseArtifactRef,
  publishArtifact,
  readArtifact,
  readArtifactMeta,
  resolveArtifactLocalPath,
  resolveArtifactOutDir,
  setArtifactMeta,
  artifactOwnerUserId,
  type ArtifactFileEdit,
  type ArtifactMeta,
  type ArtifactMetaPatch,
  type ArtifactPublishFile,
  type ArtifactPublishInput,
} from './relay-magpie-artifacts.js'
import {
  artifactTypeByID,
  artifactTypeIDs,
  formatTypesGuide,
  renderTypeStarter,
  typeCapabilities,
} from './relay-magpie-artifacts-types.js'
import { runArtifactReplTool } from './relay-magpie-artifacts-repl.js'
import { parseArtifactDbLevel, type ArtifactDbViewer } from './relay-magpie-artifacts-db-rules.js'
import {
  ARTIFACT_MAX_ASSET,
  ArtifactRuntimeError,
  artifactAssetMimeForPath,
  artifactAssetRefId,
  copyArtifactAsset,
  deleteArtifactAsset,
  listArtifactAssets,
  readArtifactAsset,
  uploadArtifactAsset,
} from './relay-magpie-artifacts-runtime.js'
import {
  endpointConfigOfVersion,
  invokeArtifactEndpoint,
  listEndpointScheduleLogs,
  parseEndpointsConfig,
  runEndpointSchedule,
  runEndpointScript,
} from './relay-magpie-artifacts-endpoints.js'
import {
  deleteEndpointEnv,
  endpointEnvKeys,
  setEndpointEnv,
} from './relay-magpie-artifacts-endpoints-env.js'
import { checkArtifact } from './relay-magpie-artifacts-check.js'
import {
  ARTIFACT_COMMENTS_TOOL_DEF,
  ARTIFACT_ROOM_TOOL_DEF,
  runArtifactCommentsTool,
  runArtifactRoomTool,
} from './relay-magpie-artifacts-comments-mcp.js'
import { CommentError, listCommentThreads } from './relay-magpie-artifacts-comments.js'
import {
  ConfiguredShareSite,
  EffectiveShareSite,
  SetShareSite,
  createShareInviteLink,
  createShareOwnerLink,
  getShareAccess,
  importSharedArtifact,
  revokeShareInviteLink,
  setShareAccess,
  shareArtifactLatest,
  shareCommentsOn,
  sharedArtifact,
  unshareArtifact,
} from './relay-magpie-artifacts-share.js'

export const ARTIFACTS_MCP_ENDPOINT = '/mcp/magpie/artifacts'
export const ARTIFACTS_MCP_SERVER_NAME = 'ihui-magpie-artifacts'
const ARTIFACTS_MCP_SERVER_TITLE = 'Magpie Artifacts'
const ARTIFACTS_MCP_SERVER_VERSION = '1.0.0'

export interface ArtifactsCaller {
  dir?: string
  agent?: string
  /**
   * 服务端从 API Key 记录 / 内部上下文取到的可信用户 id（2026-12-27 产物统一 P4）。
   * 绝不接受请求体、模型参数或请求头自报；缺省表示旧内部/管理员系统路径。
   */
  userId?: string
}

interface ArtifactsCallerHeaders {
  'x-magpie-mcp-client'?: string | string[]
  'x-magpie-cwd'?: string | string[]
}

function firstHeader(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return String(v[0] ?? '').trim()
  return String(v ?? '').trim()
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

export function artifactsCallerFromHeaders(
  headers: ArtifactsCallerHeaders,
  trustedUserId?: string,
): ArtifactsCaller {
  const agent = normalizeMemoryAgent(firstHeader(headers['x-magpie-mcp-client']))
  const cwd = firstHeader(headers['x-magpie-cwd'])
  const dir = cwd && isAbsolute(cwd) && isDirectory(cwd) ? cwd : ''
  const userId = String(trustedUserId ?? '').trim()
  return {
    ...(agent ? { agent } : {}),
    ...(dir ? { dir } : {}),
    ...(userId ? { userId } : {}),
  }
}

function callerUserIdOf(caller: ArtifactsCaller | undefined): string {
  return String(caller?.userId ?? '').trim()
}

/** 无 userId 的旧系统路径只能碰系统无主制品；带 userId 的普通用户只看/改自己的。 */
function mcpMetaVisible(
  meta: Pick<ArtifactMeta, 'id' | 'ownerUserId'>,
  caller: ArtifactsCaller | undefined,
): boolean {
  const uid = callerUserIdOf(caller)
  const owner = artifactOwnerUserId(meta)
  if (!uid) return owner === null
  return owner === uid
}

async function assertMcpArtifactAccess(
  idInput: string,
  caller: ArtifactsCaller | undefined,
): Promise<ArtifactMeta> {
  const meta = await readArtifactMeta(idInput)
  if (!mcpMetaVisible(meta, caller)) {
    throw new ArtifactError('not_found', `no artifact ${JSON.stringify(idInput)}`)
  }
  return meta
}

const refSchema = {
  type: 'string',
  description: 'The artifact: its id or its address, as a publish or list gave it',
}

const SUPPORTED_ACTIONS = [
  'get',
  'list',
  'query',
  'set',
  'update',
  'str_replace',
  'delete',
  'batch',
  'profiles',
]

export const ARTIFACTS_MCP_TOOLS = [
  {
    name: 'publish_artifact',
    title: 'Publish artifact',
    description:
      'Publishes an HTML page as an artifact: a private page on this computer, kept with every version, that the user opens in their browser. Use it whenever a page would be clearer than text, or when the user would use the page rather than only read it: a report, a chart or dashboard, a diagram, an explainer, a prototype, a small app or game. Write the page to a file and pass file_path (or pass html); pass id to add a version at the same address; files left out are kept and null removes one. Give the user the address from the answer.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'The page: an .html file, absolute or relative to the folder you work in',
        },
        html: { type: 'string', description: 'The page itself, in place of file_path' },
        title: { type: 'string', description: 'Its name, when the page has no <title>' },
        description: { type: 'string', description: 'One sentence on what it is' },
        type: {
          type: 'string',
          description:
            'Starter template: docs, slides, motion, design, sheets, data, whiteboard, 3d',
        },
        id: {
          type: 'string',
          description: 'An artifact to update (its id or address); left out, a new one is made',
        },
        files: {
          type: 'object',
          description:
            'Supporting files by relative path: a local file path, {"text": ...} or {"base64": ...}, or null to remove from an update',
          additionalProperties: true,
        },
        capabilities: {
          type: 'object',
          description: `What the page may do beyond static HTML: ${ARTIFACT_CAPABILITIES.join(', ')}. Left out, an update keeps the previous version; {} clears them.`,
        },
        label: {
          type: 'string',
          description: 'A short name for this version, at most 60 characters',
        },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'The version this publish was built on; refuses to overwrite a newer one',
        },
        edits: {
          type: 'array',
          description:
            'Targeted search-and-replace edits [{path?, old_str, new_str, replace_all?}] on an existing artifact, without resending the whole page',
          items: { type: 'object' },
        },
        root: {
          type: 'string',
          description:
            'Base folder for relative file_path and files paths (defaults to the working folder)',
        },
        force: {
          type: 'boolean',
          description: 'Bypass the version lock and publish over a newer version',
        },
        overwrite_unread: {
          type: 'boolean',
          description: 'Bypass the unread-version check and publish over a newer version',
        },
        icon: {
          type: 'string',
          description: 'Short icon keyword or emoji (at most 32 characters; pass "" to clear)',
        },
        session_context: {
          type: 'string',
          description:
            'Cross-session memo kept on the artifact (up to 8192 bytes; pass "" to clear)',
        },
        contract: {
          type: 'string',
          description:
            'Runtime contract version declared for this version (e.g. "0.2.110"); carried forward when left out',
        },
        pin: {
          type: 'boolean',
          description: 'Pin or unpin the artifact',
        },
        folder: {
          type: 'string',
          description:
            'Folder name for organizing the artifact (metadata-only update; pass "" to clear)',
        },
        archived: {
          type: 'boolean',
          description: 'Archive or unarchive the artifact (metadata-only update)',
        },
        asset: {
          type: 'boolean',
          description: 'Upload file_path/file_paths or copy from_id/asset_ids to /_blob/',
        },
        file_paths: {
          type: 'array',
          items: { type: 'string' },
          description: 'Up to 32 local files to upload when asset:true',
        },
        from_id: {
          type: 'string',
          description: 'Source artifact id/URL to copy asset_ids from',
        },
        from_url: {
          type: 'string',
          description: 'Alias of from_id: source artifact URL to copy asset_ids from',
        },
        asset_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Asset IDs to copy from from_id (up to 32)',
        },
        asset_id: {
          type: 'string',
          description: 'Single asset ID to copy from from_id',
        },
        content_type: {
          type: 'string',
          description: 'Override MIME type when uploading asset:true',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'artifact_guide',
    title: 'Artifact capabilities guide',
    description:
      'How an artifact uses the capabilities publish_artifact declares. Read it before writing a page that uses one.',
    inputSchema: {
      type: 'object',
      properties: {
        capabilities: {
          type: 'array',
          items: { type: 'string' },
          description: 'The ones the page uses, e.g. ["db"]',
        },
        type: {
          type: 'string',
          description:
            'Optional artifact type manifest to inspect: docs, slides, design, sheets, data, whiteboard, 3d, or all',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'read_artifact',
    title: 'Read artifact',
    description:
      'Reads an artifact: what it is, its versions and files, its capabilities and data count, and the page as published (or one of its files, with path; up to 256 files with paths, or one uploaded /_blob/ asset, with asset_id). Pass out_dir to write the read file(s) or asset into a folder you work in or the temporary folder.',
    inputSchema: {
      type: 'object',
      properties: {
        id: refSchema,
        path: { type: 'string', description: 'One of its files instead of the page' },
        paths: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Up to 256 relative paths to read in one call (use "index.html" for the page)',
        },
        asset_id: {
          type: 'string',
          description: 'Read an uploaded /_blob/ asset instead of a version file',
        },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'An earlier version; left out, the newest',
        },
        out_dir: {
          type: 'string',
          description:
            'Folder to write the read file(s) or asset into: in the folder you work in, or in the temporary folder. A file already there is not written over',
        },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'artifact_check',
    title: 'Check artifact',
    description:
      'Verifies an artifact before or after sharing: action "verify" runs static checks (doctype, title, script balance, JSON script blocks, broken relative/asset refs, undeclared claude.use() capabilities) and reports runtime telemetry; action "preview" also attempts headless browser checks when a browser is available in the deployment.',
    inputSchema: {
      type: 'object',
      properties: {
        id: refSchema,
        action: { type: 'string', enum: ['verify', 'preview'] },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'Version to check (default latest)',
        },
        widths: {
          type: 'array',
          items: { type: 'integer', minimum: 240, maximum: 3840 },
          description: 'Viewport widths for preview (up to 4, default [1280])',
        },
        theme: {
          type: 'string',
          enum: ['light', 'dark'],
          description: 'Color scheme for preview (default light)',
        },
        wait_ms: {
          type: 'integer',
          minimum: 0,
          maximum: 5000,
          description: 'Settle time after load in ms (default 400)',
        },
        out_dir: {
          type: 'string',
          description:
            'Folder to save PNG screenshots for each preview width when a headless browser is available',
        },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  ARTIFACT_COMMENTS_TOOL_DEF,
  ARTIFACT_ROOM_TOOL_DEF,
  {
    name: 'list_artifacts',
    title: 'List artifacts',
    description:
      'Lists the artifacts on this computer, most recently updated first, with titles, addresses and versions. With scope "files" or "assets" and an id, lists the files or /_blob/ assets of that artifact; without an id, filters artifacts that have supporting files or assets. Use it to find an artifact to update or open again.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Only those whose title, description or icon has these words',
        },
        scope: {
          type: 'string',
          enum: ['all', 'mine', 'shared', 'public', 'pinned', 'archived', 'files', 'assets'],
          default: 'all',
          description:
            'all (default), mine, shared/public, pinned, archived, files (with id: files of that artifact), or assets (with id: assets of that artifact)',
        },
        id: {
          type: 'string',
          description: 'Artifact id/URL to inspect when scope is files or assets',
        },
        cursor: { type: 'string', description: 'Opaque cursor from a previous page nextCursor' },
        page_token: {
          type: 'string',
          description: 'Alias for cursor (from a previous page nextCursor)',
        },
        limit: { type: 'integer', minimum: 1, maximum: 200, default: 25 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'open_artifact',
    title: 'Open artifact',
    description: 'Opens an artifact in the user browser, without changing it. Returns its address.',
    inputSchema: {
      type: 'object',
      properties: { id: refSchema, version: { type: 'integer', minimum: 1 } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'artifact_data',
    title: 'Artifact data',
    description:
      'Reads and writes the data of an artifact whose page declares the db capability. Paths alternate collection and document: "tasks" is a collection, "tasks/t1" a document whose body is a JSON object. Actions: get, list, query, set, update, str_replace, delete, batch, profiles. Pass if_version to fail with conflict unless the document is at that version (0 means it must not exist yet). update merges nested objects; {"__delete__": true} removes a key at any object depth. set/update/batch accept file_path instead of inline data; get/list/query accept out_dir to also write each document as a JSON file there. Pass as_level ("view"|"interact"|"admin"|"owner") with optional as_user to test the db access rules as that viewer.',
    inputSchema: {
      type: 'object',
      properties: {
        id: refSchema,
        action: { type: 'string', enum: SUPPORTED_ACTIONS },
        path: {
          type: 'string',
          description: "A document's path (even segments) or a collection's (odd)",
        },
        data: { type: 'object', description: "The document's body, for set and update" },
        where: {
          type: 'array',
          description:
            'For query: at most 10 filters {field, op, value}; op is == != < <= > >= in not-in array-contains',
          items: { type: 'object' },
        },
        order_by: { type: 'string', description: 'For query: field to sort by; left out, by id' },
        desc: { type: 'boolean' },
        limit: { type: 'integer', minimum: 1, maximum: 1000 },
        old_str: {
          type: 'string',
          description: "For str_replace: text that occurs once in the document's JSON",
        },
        new_str: { type: 'string', description: 'For str_replace: replacement text' },
        ops: {
          type: 'array',
          description:
            'For batch: at most 500 writes, each {op: set|update|delete, path, data, if_version}',
          items: { type: 'object' },
        },
        file_path: {
          type: 'string',
          description:
            'For set/update (≤1 MiB JSON object) or batch (≤16 MiB JSON array or {ops}): read the body from this local file instead of data/ops',
        },
        if_version: {
          type: 'integer',
          minimum: 0,
          description:
            'For set/update/str_replace/delete: require the document at this version; 0 requires it not to exist',
        },
        out_dir: {
          type: 'string',
          description:
            'For get/list/query: also write the returned documents as JSON files under this directory',
        },
        as_level: {
          type: 'string',
          enum: ['view', 'interact', 'admin', 'owner'],
          description: 'Simulate db security rules at this viewer access level',
        },
        as_user: {
          type: 'string',
          description: 'Optional viewer id when simulating {self} rules with as_level',
        },
        user_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'For profiles: only return profiles for these user ids',
        },
      },
      required: ['id', 'action'],
      additionalProperties: false,
    },
  },
  {
    name: 'artifact_endpoints',
    title: 'Artifact endpoints',
    description:
      'Reads the OpenAPI endpoints an artifact declared, calls one of them, runs an ad-hoc script against the artifact db, manages server-side secret env vars (list_env/set_env/delete_env; exposed only as ctx.env/env in handler and script sandboxes, never in page HTML), or lists/runs declarative endpoints.schedules (list_schedules/run_schedule).',
    inputSchema: {
      type: 'object',
      properties: {
        id: refSchema,
        action: {
          type: 'string',
          enum: [
            'get_endpoints',
            'call_endpoint',
            'run_script',
            'list_env',
            'set_env',
            'delete_env',
            'list_schedules',
            'run_schedule',
          ],
        },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'An earlier version; left out, the newest',
        },
        method: {
          type: 'string',
          description: 'For call_endpoint: GET (default), POST, PUT, PATCH or DELETE',
        },
        path: { type: 'string', description: 'For call_endpoint: the declared endpoint path' },
        query: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'For call_endpoint: query string entries',
        },
        headers: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'For call_endpoint: request headers (at most 32 valid header entries)',
        },
        body: { description: 'For call_endpoint: JSON request body (not for GET)' },
        body_base64: {
          type: 'string',
          description: 'For call_endpoint: binary request body as base64 (<=512 KiB)',
        },
        form_fields: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'For call_endpoint: multipart form fields (pair with form_files)',
        },
        form_files: {
          type: 'array',
          description:
            'For call_endpoint: multipart files [{name, filename?, contentType?, data_base64?}]',
          items: { type: 'object' },
        },
        code: {
          type: 'string',
          description: 'For run_script: JavaScript with db helpers in scope',
        },
        args: { description: 'For run_script: optional JSON value exposed as args' },
        env: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'For set_env: key-value secret entries (empty string removes a key)',
        },
        key: { type: 'string', description: 'For delete_env: secret env key name' },
        schedule: {
          type: 'string',
          description: 'For run_schedule: schedule name declared under endpoints.schedules',
        },
      },
      required: ['id', 'action'],
      additionalProperties: false,
    },
  },
  {
    name: 'share_artifact',
    title: 'Share artifact',
    description:
      'Shares an artifact at a public link on this deployment, stops sharing, manages ACL roles & invite links, imports/remixes a shared link locally, or configures the sharing base URL. Only when the user asks: action "share" (default), "unshare" (or stop:true), "access" (read ACL/requests/links), "set_access" (access: anyone|invited, default_role, invite_email/invite_visitor/deny_visitor/invite_role, request_id+decision (approve|deny) to decide an access request by its id, remove), "invite_link" (role, max_uses, ttl_hours), "revoke_link" (link_id or invite_token), "import" (url, invite_token), "share_site" (read the effective share base URL, persisted config and env override), or "set_share_site" (site: http(s) base URL to persist for new links; empty clears it).',
    inputSchema: {
      type: 'object',
      properties: {
        id: refSchema,
        action: {
          type: 'string',
          enum: [
            'share',
            'unshare',
            'access',
            'set_access',
            'invite_link',
            'owner_link',
            'revoke_link',
            'import',
            'share_site',
            'set_share_site',
          ],
        },
        site: {
          type: 'string',
          description:
            'For action "set_share_site": custom http(s) base URL used in new share links (empty clears it); https, or http only for localhost and private networks',
        },
        stop: { type: 'boolean', description: 'Stop sharing it: the link no longer opens' },
        comments: {
          oneOf: [{ type: 'boolean' }, { type: 'integer', minimum: 0 }],
          description:
            'On share/set_access: true or false turns link comments on or off. On unshare: the comment seq last read, refusing with conflict when a comment was written since',
        },
        access: { type: 'string', enum: ['anyone', 'invited'] },
        default_role: {
          type: 'string',
          enum: ['view', 'comment', 'interact', 'edit', 'admin'],
        },
        invite_email: { type: 'string', description: 'Email address to grant an ACL role' },
        link_id: {
          type: 'string',
          description: 'Invite link id for action "revoke_link" (token also accepted)',
        },
        invite_visitor: {
          type: 'string',
          description: 'Visitor id (from access requests) to grant an ACL role',
        },
        deny_visitor: {
          type: 'string',
          description: 'Visitor id whose access request should be denied and ACL removed',
        },
        invite_role: {
          type: 'string',
          enum: ['view', 'comment', 'interact', 'edit', 'admin'],
        },
        request_id: {
          type: 'string',
          description: 'Access request id for action "set_access" with decision',
        },
        decision: {
          type: 'string',
          enum: ['approve', 'deny'],
          description:
            'Decision for request_id: approve adds the visitor to the ACL, deny removes it',
        },
        remove: { type: 'string', description: 'ACL subject to remove' },
        max_uses: {
          type: 'integer',
          minimum: 1,
          description: 'Max uses for invite_link (default 1)',
        },
        ttl_hours: {
          type: 'integer',
          minimum: 1,
          description: 'Optional expiry in hours for invite_link',
        },
        url: { type: 'string', description: 'Shared artifact URL for action "import"' },
        invite_token: {
          type: 'string',
          description: 'Optional invite token for action "import"',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'artifact_repl',
    title: 'Artifact REPL',
    description:
      'Inspects and drives a published artifact page inside an isolated read-only DOM sandbox on this computer (no Chromium kernel is started). op eval runs an expression in the page; query lists elements by selector or text; click clicks a matching element; type fills an input, textarea, select or contenteditable; state returns title/text/errors/logs; close ends the session. Sessions are bounded to 4 (starting ones count), close after 5 minutes idle, and are invalidated by a version bump or reset:true. The sandbox loads artifact-local scripts and read-only data; there is no real layout, canvas pixels, WebGL or external network.',
    inputSchema: {
      type: 'object',
      properties: {
        id: refSchema,
        op: {
          type: 'string',
          enum: ['eval', 'query', 'click', 'type', 'state', 'close'],
          description: 'Operation to run',
        },
        expression: {
          type: 'string',
          description: 'For eval: an expression or statement evaluated in the artifact document',
        },
        code: { type: 'string', description: 'Alias for expression on eval' },
        selector: {
          type: 'string',
          description: 'CSS selector for query, click or type',
        },
        text: {
          type: 'string',
          description: 'Text to type for type, or visible text to find for query/click',
        },
        value: { type: 'string', description: 'Alias for text on type' },
        clear: {
          type: 'boolean',
          description: 'For type: clear the field first (default true)',
        },
        index: {
          type: 'integer',
          minimum: 0,
          description: 'For click with selector: which match to click (default 0)',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 200,
          description: 'For query: at most this many matches (default 50)',
        },
        version: { type: 'integer', minimum: 1, description: 'Artifact version (default latest)' },
        session: { type: 'string', description: 'Existing REPL session id to reuse' },
        reset: {
          type: 'boolean',
          description: 'Close existing sessions for this artifact before running',
        },
        timeout_ms: {
          type: 'integer',
          minimum: 100,
          maximum: 10000,
          description: 'For eval: timeout in milliseconds (default 3000)',
        },
        state: {
          type: 'boolean',
          description: 'For click/type: include the full state in the reply (default true)',
        },
      },
      required: ['id', 'op'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_artifact',
    title: 'Delete artifact',
    description:
      'Deletes an artifact and every version of it for good, OR with asset_id/asset_ids deletes only those uploaded /_blob/ assets from the artifact. Only when the user asks for that.',
    inputSchema: {
      type: 'object',
      properties: {
        id: refSchema,
        asset_id: {
          type: 'string',
          description: 'Delete only this /_blob/ asset instead of the artifact',
        },
        asset_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Delete only these /_blob/ assets instead of the artifact',
        },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
] as unknown as readonly StreamableMcpToolDefinition[]

const ARTIFACT_GUIDE_TEXT = [
  '# Magpie Artifacts capabilities guide',
  '',
  'artifact_check {"id": "<id-or-url>", "action": "verify"} statically checks a published version (doctype, title, script balance, JSON script blocks, relative file and /_blob/ asset references, claude.use() capability declarations) and includes recent page runtime telemetry; action "preview" runs verify and reports browser_available:false in this deployment when no headless browser is available.',
  'artifact_repl {"id": "<id-or-url>", "op": "eval"|"query"|"click"|"type"|"state"|"close", ...} drives a published artifact in a read-only DOM sandbox (no Chromium kernel): eval runs an expression in the page, query finds elements by selector/text, click clicks, type fills inputs, state returns title/text/errors/logs, close ends; at most 4 sessions (starting ones count), 5 minutes idle closes them, version bumps and reset:true invalidate them.',
  'artifact_comments {"id": "<id-or-url>", "action": "read"} reads comment threads (filter status all/open/resolved, cursor, limit); reply/resolve/reopen/delete/status/watch/unwatch/resume_replies manage them, watch long-polls up to 60s and accepts since/after_stamp.',
  'artifact_room {"id": "<id-or-url>", "action": "send", "room": "lobby", "topic": "update", "data": {"k": 1}} broadcasts to connected pages in a room (topic ^[a-z][a-z0-9_.-]{0,47}$, data <=4096 bytes JSON); action "peers" lists connected pages.',
  'Publish declares capabilities as an object, e.g. {"db": {}}. Omitting capabilities on an update keeps the previous version; {} clears them.',
  'publish_artifact updates can pass edits [{path?, old_str, new_str, replace_all?}] (up to 100 targeted replacements against the latest page/files without resending the page), force/overwrite_unread to bypass version locks, root as the base folder for relative file_path/files paths, and icon/session_context/pin for artifact-level metadata. passing an existing id with only metadata fields (icon, session_context, pin, folder, archived, title, description) updates metadata without creating a version; empty strings clear icon/session_context/folder and archived:false unarchives. With asset:true, publish_artifact uploads local files from file_path/file_paths (up to 32, inferred MIME from extension or content_type override) or copies assets from another artifact with from_id/from_url + asset_ids, returning the new /_blob/ ids and asset usage; files entries also accept {"artifact": "<id-or-url>", "path": "file-or-index.html", "version": n} to copy a file from another artifact version. delete_artifact with asset_id/asset_ids deletes only those assets; without them it deletes the whole artifact.',
  'This deployment serves pages in a sandboxed opaque origin and stores pages/files/versions/assets/data on this computer. Pages opened by navigation get window.claude.use() with db, user, permissions, artifact (alias self), assets, room, network, paste, comments, downloads, files, mcp, dictation, tts, sample, embed, reads, trace, endpoints, server, session, call, desktop and ui (notifications is accepted as a declared but unserved capability and resolves null); window.claude also carries non-enumerable claude.hot for hot-reload state handoff across version updates (snapshot/ready/accept/restart, data and scroll/focus restoration); the agent/owner can also read and write `db` data through artifact_data.',
  'Offline bundled libraries (served from magpie, no internet required): /a/_libs/react.js (React 18), /a/_libs/react-dom.js (ReactDOM 18), /a/_libs/jsx.js (Sucrase JSX/TSX/TypeScript compiler + auto-runner for <script type="text/tsx|text/jsx|text/babel"> + LucideReact proxy), /a/_libs/tailwind.js (Twind Tailwind v3 live utility CSS), /a/_libs/lucide.js (Lucide icons), /a/_libs/recharts.js (Recharts 2.15 + PropTypes), /a/_libs/papaparse.js (PapaParse CSV), /a/_libs/lodash.js (Lodash 4.17), /a/_libs/d3.js (D3 v7), /a/_libs/three-188.js (Three.js r188), /a/_libs/katex.js + /a/_libs/katex.css (KaTeX math), /a/_libs/chart.js (Chart.js 4.5), /a/_libs/grid.js + /a/_libs/grid.css (Grid.js 5), /a/_libs/mermaid.js (Mermaid 11), /a/_libs/pele.js (Pele 1.13; also draws Mermaid text: pele.render(text).svg), /a/_libs/marked.js (Marked 15; raw HTML comes out as text), /a/_libs/fonts.css (Inter/DM Sans/Space Grotesk), plus /a/_libs/importmap-three-188.json (an import map with every library), /a/_libs/esm-*.mjs (standard ES module shims), and /a/_libs/manifest.json. Supporting .jsx/.tsx/.ts files are transparently compiled to JS on serve, and publish_artifact accepts standalone .jsx/.tsx file_path components directly.',
  'Three.js: r188 differs from r170 in that MultiplyBlending and SubtractiveBlending need premultipliedAlpha: true on the material, and a LightProbe lights nothing (use a HemisphereLight or scene.environment). A page made with r170 has it at /a/_libs/three.js and /a/_libs/esm-three.mjs, and keeps it until you change that address to three-188.js or esm-three-188.mjs; a .jsx/.tsx component does when it has the comment // /a/_libs/three-188.js.',
  'Built-in Artifact Types Ecosystem: publish_artifact accepts type "docs", "slides", "motion", "design", "sheets", "data", "whiteboard" or "3d" for a new artifact to seed an interactive offline starter app with recommended capabilities and offline libs/fonts; artifact_guide accepts {"type": "<id>" | "all"} (or capabilities ["types"]) to inspect their manifests.',
  '',
  '## db',
  '- Declare: {"db": {}} on publish_artifact (or keep it from the previous version).',
  '- Data paths alternate collection and document: "tasks" (collection), "tasks/t1" (document, JSON object).',
  '- artifact_data actions:',
  '  - get: {id, action:"get", path:"tasks/t1"} → the document with its id.',
  '  - list: {id, action:"list"} → collections; {path:"tasks"} → documents of that collection.',
  '  - query: {path:"tasks", where:[{field:"done", op:"==", value:false}], order_by:"due", desc:false, limit:100}.',
  '    ops: == != < <= > >= in not-in array-contains; at most 10 filters, limit 1..1000.',
  '  - set: {path, data:{...}} creates/replaces the whole document; data or file_path (≤1 MiB JSON object) both work.',
  '  - update: {path, data:{...}} merges nested objects, replaces arrays; {"__delete__": true} removes a key at any object depth (never inside arrays).',
  '  - str_replace: {path, old_str, new_str}; old_str must occur exactly once in the pretty-printed JSON and leave a JSON object.',
  '  - delete: {path}; batch: {ops:[{op:"set"|"update"|"delete", path, data, if_version}]} up to 500, all or nothing; batch also takes file_path (≤16 MiB JSON array or {"ops":[...]}).',
  '  - if_version: set/update/str_replace/delete/batch items accept it; 0 requires the document not to exist, >0 requires it at that version, otherwise conflict.',
  '  - profiles: {action:"profiles", user_ids?} → {profiles:{uid:{id,name,isOwner,isMe}}} for owner and comment authors; out_dir: get/list/query write each returned document as JSON under a local directory.',
  '  - as_level: {action:"get", path:"tasks/t1", as_level:"interact", as_user:"u1"} simulates viewer access rules from capabilities.db.rules (view can only read; view/list/query filter unreadable documents); omit as_level to act as the owner/agent who reads and writes everything.',
  '- From page JavaScript via window.claude.use("db"): doc(path) → {id,path,get,set,update,delete,onSnapshot}; collection(path) → {doc,add,where,orderBy,limit,get,onSnapshot}. Snapshots expose id/exists/data()/metadata; db calls go to POST /a/<id>/_api/db with the page token.',
  '- Errors: bad_path, not_found, conflict, bad_data, bad_filter, no_db (artifact did not declare db), not_granted, revoked.',
  '',
  '## Other declared capabilities',
  '- user: window.claude.use("user") returns the owner viewer (isOwner/canEdit true, id/me/profiles/search); name/avatar are local placeholders.',
  '- artifact (alias self): page publishes itself via publish(html) or publish({path: content|Blob|{content,contentType}|{delete:true}}); base version conflicts are refused; edit() is refused; metadata(refs) resolves titles; publish:false disables saving; declaring {"search": true} adds search(query, {type?, cursor?}) → {entries: [{id, title, type}], cursor?} (20 a page, matching title/description/id; POST /a/<id>/_api/search).',
  '- assets: upload(Blob,{type}), list(), delete(idOrUrl) store files under the artifact, served publicly at /_blob/<id>; 18 media/text types, 20 MiB general / 16 MiB script+css / 2 MiB svg, 1000 assets and 1 GiB per artifact; SVG is sanitized.',
  '- permissions: built-in state(name?) resolves granted/denied/prompt/unavailable (or a full capability map) for declared capabilities, declared browser devices and mcp:<server>; request(names?) asks the viewer through the existing consent dialogs and returns the final states; manage() opens the viewer Permissions panel (unavailable outside the shell or when nothing needs viewer consent). Files, clipboard, dictation, comments-as-you, browser devices and MCP servers are granted by the viewer; other declared capabilities are granted with the page.',
  '- devices: declaring {"camera": {}}, {"microphone": {}}, {"geolocation": {}}, {"midi": {}}, {"motion": {}}, {"screenshare": {}} or {"speech": {}} installs browser device permission shims: getUserMedia/getDisplayMedia/geolocation/requestMIDIAccess/SpeechRecognition.start/device motion events call permissions.request(device) and reject NotAllowedError (or geolocation error code 1 / speech error not-allowed) until the viewer allows them; the shell persists decisions per artifact, adds the matching iframe allow tokens, reloads the frame when a token changes, and lists the devices in its Permissions panel. Device shims only work inside the viewer shell; direct tab opens reject.',
  '- room: window.claude.use("room") connects to the page room over WebSocket at /a/<id>/_api/live (loopback + page token + declared room), exposing emit/on/presence/peers/onPeers/connected/onConnection plus join(roomName) for named rooms and leave(); lobby "" is joined automatically. Room names ^[a-z0-9][a-z0-9_.-]{0,47}$, at most 16 rooms per page, 200 connections per room, data/presence 4096 bytes and 8 deep, 40 emits/s with burst 80. With capabilities.room.followView === true, room.follow(fn)/followControls() let a viewer follow another viewer; in the shell, room.sendToClaudeSession(data, opts) stages or sends plain JSON (<=4096 bytes, 8 levels) into the viewer composer/agent session and room.canSendToClaudeSession() resolves "available" | "no_session" | "unsupported".',
  '- network: declare {"network": {"origins": ["https://api.example.com", ...]}} (at most 100 non-empty strings up to 2048 chars) to tell the page which extra origins this artifact uses; window.claude.use("network").origins() resolves a frozen copy of that list (empty when none were declared). The page CSP already allows http/https fetches; undeclared network returns null.',
  '- paste: declare {"paste": {}}; window.claude.use("paste").read() resolves {text?, image?, imageAlt?} from the viewer clipboard when called right after the viewer clicks inside the page (navigator.userActivation must be active) and the shell has allowed clipboard access once for this artifact. The shell asks Allow / Don\'t allow once (persisted in localStorage), reads text/plain and the first image/* via navigator.clipboard.read() with readText() fallback, rejects not_granted when not active or denied, empty when there is nothing to paste, and unavailable without the Clipboard API; direct tab opens and undeclared paste return null.',
  '- comments: a tab opening /a/<id>/ gets the viewer shell (nonce CSP, own shell token, comments panel + version switcher + iframe page); window.claude.use("comments") exposes can(), create(), reply(tid,text), resolve(tid,resolved), delete(tid,cid), openComposer(), anchorFor(element,x,y); writing goes through postMessage to the shell and the shell asks consent once, while the page token itself can only ask can. The shell also attaches up to 4 images per comment (JPEG/PNG/WebP/GIF, <=5 MiB each, magic-checked, <=200 per artifact) via POST /a/<id>/comment-image with the shell token and shows them from GET /a/<id>/comment-image/<imgId>?t=.',
  '- downloads: window.claude.use("downloads").save({filename, data}) offers a file to the viewer; the viewer shell asks Save/Cancel, accepts a string, Blob, ArrayBuffer or view up to 64 MiB, enforces the extension allowlist (mov is not_signed), saves one file at a time as application/octet-stream and answers declined/rate_limited on refusal.',
  '- files: declare {"files": {}} (uses the publisher working folder from x-magpie-cwd) or {"files": {"project": "/absolute/folder"}}. The folder is bound on publish and inherited on updates; roots, home and its parents are refused. window.claude.use("files") exposes list({path,recursive,cursor}), read(path,{offset,length}), download(path) and asSampleTools(); the viewer shell asks Allow / Don\'t allow once per artifact, then calls /a/<id>/_api/files with its shell token. List is 500 entries a page, read 25 MiB, download 512 MiB and programs/scripts are refused.',
  '- mcp: declare {"mcp": {"servers": [{"server": "name", "tools": ["tool"], "resources": true, "prompts": true}]}} (1 to 32 servers, up to 128 tools each, names [A-Za-z0-9_.:-], tools [A-Za-z0-9_.-]; tools may be [] when resources or prompts is true, otherwise 1 to 128 tools). window.claude.use("mcp") exposes callTool(server, tool, input, {cache, signal}), watchTool(server, tool, input, handler, {refetchInterval}), listTools(server), describeTool(server, tool), invalidate(...), server(name), listResources(server), readResource(server, uri), listPrompts(server) and getPrompt(server, name, args). The viewer shell asks once per tool (Allow once / Always allow this tool), or once per server (Allow / Don\'t allow) from permissions.request, and sends the granted scope (tools, resources, prompts) with every non-list call to /a/<id>/_api/mcp with its shell token; the server rejects missing or insufficient allowed scope with approval_required; max 300 calls a minute; $file arguments resolve an asset id or, after the viewer allows files, a project file (default UTF-8 for text or base64 for binary).',
  '- dictation: POST /a/<id>/_api/dictation takes shell-token browser audio (audio/webm, audio/ogg, audio/mp4 or audio/wav, 1 byte to 8 MiB, up to 120 pieces a minute) and returns {"text"} through gemini-transcribe (free Gemini main path with local faster-whisper fallback); the page SDK (window.claude.use("dictation")) and the shell microphone flow (per-artifact consent, AnalyserNode silence phrase cuts with 900 ms pause / 6 s max phrase, interim partial guesses every 1.2 s, Listening/Stop bar, Escape stop) are wired.',
  '- tts: POST /a/<id>/_api/tts takes a shell-token JSON line {t,text,voice,language?,version} (voice buttery/airy/glassy/rounded, 1 to 2000 plain characters, up to 60 lines a minute), returns audio/mpeg through the free edge-tts voice service; window.claude.use("tts") exposes speak/add/stop/pause/resume/setRate/active/voices/onState/onLine/onPosition and the shell shows a Reading aloud / Stop bar.',
  '- sample: POST /a/<id>/_api/sample takes a page-token JSON call {t,json?,messages:[{role,content}],tools?,last?,modelTier?,model?,effort?,fast?,webSearch?,images?,cache?} (up to 48 MiB body, 256 KiB text, 8 images if the page declares sample.images, 32 tools, 60 rounds a minute, 2 running + 6 waiting per page) and streams NDJSON text/end lines from the channel/account-pool forwarder (answer capped at 16000 tokens, 5-minute rounds). window.claude.use("sample") exposes sample(), sample.json(), and sample.limits() with local tool execution (up to 8 rounds, 150s per tool, 32 KB tool results), image downscaling to about 1.2 MP, cache options and onText/AbortSignal.',
  '- embed: declare {"embed": {}}, {"embed": {"frames": true}}, or {"embed": {"frames": true, "pins": [{"uuid": "...", "path": "_dep/0/"}]}} (pins up to 32 entries; each needs a non-empty uuid or id and a safe relative path: non-empty, no "..", no leading "/", no backslash; optional module boolean; frames is a boolean; child is accepted as-is for Claude contract compatibility). window.claude.use("embed") exposes list(), render(element, target) -> controller (status, onStatus, onMessage, onKey, update, remove; iframe with sandbox allow-scripts/allow-forms/allow-modals/allow-popups and cyclic nesting protection up to depth 4), input(), onInput(fn), fit(height), emit(data). Declaring embed also defines the `<artifact-embed src="...">` custom element for direct embeds or pinned shadow-root templates.',
  '- reads: declare {"reads": {"sources": {"inventory": "<artifact-id-or-url>"}}} or {"reads": {"aliases": ["<artifact-id-or-url>", ...]}} (up to 32 aliases in total; sources maps non-empty alias names to non-empty artifact ids or /a/ URLs up to 2048 chars). window.claude.use("reads").source(alias) returns a frozen, read-only ref set: doc(path) and collection(path) with get()/onSnapshot()/where()/orderBy()/limit(); snapshots expose docs/size/empty/docChanges, and live updates use GET /a/<id>/_api/reads/events (SSE) with the page token and alias. Calls go to POST /a/<id>/_api/reads (get/query only, never mutates; set/update/delete are refused invalid_argument); undeclared aliases, missing targets or targets without db are refused not_granted/unavailable. Only the owner viewer on this computer can read; direct tab opens return null.',
  '- trace: declare {"trace": {}}; window.claude.use("trace") is the declarative data/UI tracing helper: shows(target, field) / from(src, field) / writes(dst, field) / with(extra) build TraceNode chains (valueOf/toJSON/on(element) attach data-path, data-field and current-field data-trace-* attributes when documentElement has data-inspecting); on(el) attaches a fresh node; canvas(el, info) records inspect metadata; inspecting() reports data-inspecting; onInspect(fn) subscribes to changes via MutationObserver. Nodes resolve refs/fields up to 200 entries and mark overflow as "<n> more".',
  '- endpoints: declare {"endpoints": {"openapi": "3.1.0", "info": {"title": "...", "version": "1.0.0"}, "paths": {"/items/{id}": {"get": {}}}, "entry": "_endpoints.js"?}} (up to 200 paths; entry optional and defaults to _endpoints.js / endpoints.js / server/endpoints.js / api/endpoints.js). window.claude.use("endpoints") exposes openapi() and fetch(path, {method, query, headers, body, signal}) -> Response, calling POST /a/<id>/_api/endpoints with the page token. Headers: up to 32 valid names with string values (lowercased). body can be JSON (<=64 KiB), FormData (fields + files <=512 KiB each), or Uint8Array/ArrayBuffer (<=512 KiB); GET carries no body. The handler runs in an isolated sandbox (15s timeout, script <= 1 MiB, console logs <= 32 KiB) with req {method, path, params, query?, headers?, body?, bodyBase64?, formFields?, formFiles?, viewer, arrayBuffer(), bytes(), formData()} and ctx {db: {get, set, update, delete, query}, artifact, env}; export default a function or {fetch}, or a map keyed by "METHOD /path", returning {status?, headers?, body?, bodyBase64?, isBase64?, chunks?} or a Response (JSON/text/binary <=1 MiB or text/event-stream chunks). Undeclared method+path is refused invalid_request; Set-Cookie headers are stripped. The agent can also use artifact_endpoints (get_endpoints / call_endpoint / run_script / list_schedules / run_schedule). Declarative schedules live under endpoints.schedules: [{name, method?, path, everySeconds}] (up to 50, unique names <=64 chars, interval 1..31536000 seconds); run_schedule runs one immediately with header x-magpie-schedule and keeps the latest 50 run records in endpoint_schedules.json (list_schedules returns them).',
  '- server: local-first sync engine with journal, offline unsent queue, computed projections, collaborative text and scoped files; declare {"server": {}} (optional {"entry": "_server.js"}). Everyone who has the page has the same state and sees each op; state lives at <artifact>/server.json with POST /a/<id>/_api/server (get/sync/push/file_put/file_delete) and GET /a/<id>/_api/server/events SSE seq notifications. window.claude.use("server") exposes scope, sync(), state(), onState(fn), journal {append, list(since), onAppend}, unsent {list, count, flush, onChange}, computed {get, all, onChange}, text {get, set, splice, onChange} and files {list, put, get, delete}. Ops are {kind: set|delete|merge|text|custom, key?, value?, textOp?}; _server.js (or entry) export default / reduce(state, op) and optional compute(state) drive state/computed. At most 256 KiB a text or file and 8 MiB in all, journal 5000 ops / 4 MiB; an op refused for good leaves the queue and sync() fails with its code.',
  '- session: declare {"session": {}} (optional {"model": "..."} and {"system": "..."} up to 64 KiB) for persistent per-artifact AI session threads stored at <artifact>/sessions.json (at most 32 threads, 200 messages each, 64 KiB a message, thread names <=64 chars). POST /a/<id>/_api/session supports op list/warm/send/stop; GET /a/<id>/_api/session/events streams {"messages": [...]} on every change. window.claude.use("session").open(thread?) exposes send(text, {modelTier?, model?}), warm(), onMessages(fn), stop(id); a send appends the user stream turn plus a streaming assistant turn, runs one model call through the same sample model catalog/rate limit/queue and forwarder, persists done/stopped/error, and can be cancelled with stop().',
  '- call: declare {"call": {}} (optional {"voice": "buttery|airy|glassy|rounded", "language": "en", "model": "...", "canShare": true}) for full-duplex voice sessions. POST /a/<id>/_api/call is shell-token-only with ops start/turn/toolResult/config/end and keeps at most 4 calls per artifact (oldest ends first); each model turn counts against sample limits and reuses the forwarder plus the free edge-tts voice service for reply audio. window.claude.use("call") exposes start({prompt, tools, voice, language, speed, model, opening, ...}), end(), active(), state(), onState(fn), share("screen"|"camera"|element|null), interrupt(), mute(), type(text), note(text), setLanguage(), setVoice(), setSpeed(), canShare() and onUser/onReply/onReplyText/onWord/onRecord/onError/onSwitch/onClosing/onShare/onEnd. The viewer shell shows a Voice call bar (Mute / Hang up), plays reply audio, handles page tool calls and shared frames.',
  '- ui: declare {"ui": {}} (optional {"composer": true}) for native viewer controls: window.claude.use("ui") exposes share(opts), comment(opts), people(opts) -> Promise<{set({open, menu, list}), release()}> and composer({in?, change?, about?}) -> Promise<{set({about, mode}), release()}>. Controls send ui-hello once, receive ui-state snapshots from the shell (comment open/mode/list/count, share action/access, people total/faces merged with room lobby peers), and send ui-action patches for comment open/menu/list or share copy-link. Inside the shell, declaring ui also defines <claude-share>, <claude-comment>, <claude-people>, <claude-header> and <claude-composer> custom elements; direct tab opens resolve null.',
  '- desktop: declare {"desktop": {}} (optional title, width, height, permissions) for the native desktop bridge. window.claude.use("desktop") exposes fs (readFile/writeFile/appendFile/readdir/stat/lstat/exists/mkdir/rm/rmdir/rename/copyFile/realpath), os (platform/arch/info), shell (openPath/showItemInFolder/trashItem), window (setOptions/getOptions/place/show/hide/getBounds/setBounds/print/setIgnoreMouseEvents/setVisibleOnAllWorkspaces/setDraggableRegions), notification.show, dialog (showOpenDialog/showSaveDialog), clipboard (readText/writeText/clear/readImage), screen (getCursorScreenPoint/getAllDisplays), globalShortcut (register/unregister/unregisterAll), Menu (setApplicationMenu/popup), app.dock (setIcon/setBadge/setProgress/setMenu), tray (set/remove), childProcess (exec/spawn), pty (spawn), install (state/request/uninstall; uninstall is non-enumerable; install state persists in desktop_install.json across restarts) and permissions (state/request/manage). Three tiers: default (window/os/screen/notification/dialog/clipboard/menu/tray/install; fs limited to the page appdata folder, 512 MiB and 20,000 files), app (adds project folder fs with .git and hidden-write restrictions, shell.openPath/showItemInFolder/trashItem and globalShortcut) and full (any path, childProcess, pty). The viewer grants tiers through its dialog or Permissions panel; unmet calls fail EPERM and revoking Full (or closing the viewer for one minute) ends child processes. Only a browser on the host computer at its own loopback address gets a desktop bridge; direct tab opens, remote viewers and versions without the declaration resolve null.',
  '',
  'Publishing supporting files: pass files as {"app.js": "path/or/{text}/{base64}", "old.png": null} to remove on update. Paths are relative, forward slashes, no .., not index.html, not _api/.',
  'Sharing: share_artifact action "share" (default) publishes the artifact latest version at a public /s/<shareId> link on this deployment and keeps showing newer versions; "unshare" (or stop:true) takes it down; "access"/"set_access" manage access anyone|invited, default_role and ACL emails; "invite_link" mints a bounded-use link (role/max_uses/ttl_hours); "import" copies a shared link locally with optional invite_token.',
].join('\n')

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function textResult(
  text: string,
  structured?: Record<string, unknown>,
  isError = false,
): StreamableMcpToolCallResult {
  return {
    content: [{ type: 'text', text }],
    ...(structured ? { structuredContent: structured } : {}),
    ...(isError ? { isError: true } : {}),
  } as StreamableMcpToolCallResult
}

function str(args: Record<string, unknown>, key: string): string {
  const v = args[key]
  if (v === undefined || v === null) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  throw new ArtifactError('bad_request', `${key} must be a string`)
}

function optInt(args: Record<string, unknown>, key: string): number | undefined {
  const v = args[key]
  if (v === undefined || v === null || v === '') return undefined
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isInteger(n)) throw new ArtifactError('bad_request', `${key} must be an integer`)
  return n
}

function parseFiles(raw: unknown): ArtifactPublishInput['files'] | undefined {
  if (raw === undefined || raw === null) return undefined
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ArtifactError('bad_file', 'files must be an object by relative path')
  }
  const out: Record<string, ArtifactPublishFile | string | null> = {}
  for (const [path, spec] of Object.entries(raw as Record<string, unknown>)) {
    if (spec === null) {
      out[path] = null
      continue
    }
    if (typeof spec === 'string') {
      out[path] = spec
      continue
    }
    if (typeof spec !== 'object' || Array.isArray(spec)) {
      throw new ArtifactError(
        'bad_file',
        `files[${JSON.stringify(path)}] must be a path, {text}, {base64}, or null`,
      )
    }
    const o = spec as Record<string, unknown>
    if (typeof o.text === 'string') out[path] = { text: o.text }
    else if (typeof o.base64 === 'string') out[path] = { base64: o.base64 }
    else if (typeof o.from === 'string') out[path] = { from: o.from }
    else if (typeof o.artifact === 'string' && typeof o.path === 'string') {
      const verRaw = o.version !== undefined ? o.version : o.ver
      if (
        verRaw !== undefined &&
        verRaw !== null &&
        (typeof verRaw !== 'number' || !Number.isInteger(verRaw) || verRaw < 1)
      ) {
        throw new ArtifactError(
          'bad_request',
          `files[${JSON.stringify(path)}]: version must be a positive integer`,
        )
      }
      out[path] = {
        artifact: o.artifact,
        path: o.path,
        ...(typeof verRaw === 'number' ? { version: verRaw } : {}),
      }
    } else
      throw new ArtifactError(
        'bad_file',
        `files[${JSON.stringify(path)}] must be a path, {text}, {base64}, {artifact, path, version?}, or null`,
      )
  }
  return out
}

function parseBool(args: Record<string, unknown>, key: string): boolean | undefined {
  const v = args[key]
  if (v === undefined || v === null) return undefined
  if (typeof v !== 'boolean') throw new ArtifactError('bad_request', `${key} must be a boolean`)
  return v
}

function parseEdits(raw: unknown): ArtifactFileEdit[] {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) throw new ArtifactError('bad_request', 'edits must be an array')
  if (raw.length > 100) throw new ArtifactError('bad_request', 'at most 100 edits per call')
  return raw.map((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ArtifactError('bad_request', `edit ${i} must be an object`)
    }
    const o = item as Record<string, unknown>
    if (typeof o.old_str !== 'string' || o.old_str === '') {
      throw new ArtifactError('bad_request', `edit ${i}: old_str cannot be empty`)
    }
    if (typeof o.new_str !== 'string') {
      throw new ArtifactError('bad_request', `edit ${i}: new_str must be a string`)
    }
    if (o.path !== undefined && typeof o.path !== 'string') {
      throw new ArtifactError('bad_request', `edit ${i}: path must be a string`)
    }
    if (o.replace_all !== undefined && typeof o.replace_all !== 'boolean') {
      throw new ArtifactError('bad_request', `edit ${i}: replace_all must be a boolean`)
    }
    return {
      ...(typeof o.path === 'string' ? { path: o.path } : {}),
      oldStr: o.old_str,
      newStr: o.new_str,
      ...(o.replace_all !== undefined ? { replaceAll: o.replace_all } : {}),
    }
  })
}

function parseCapabilities(raw: unknown): Record<string, unknown> | undefined {
  if (raw === undefined) return undefined
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ArtifactError('bad_capabilities', 'capabilities must be an object like {"db": {}}')
  }
  return raw as Record<string, unknown>
}

function isTextFile(path: string): boolean {
  const ext = extname(path).toLowerCase()
  return [
    '.html',
    '.htm',
    '.css',
    '.js',
    '.mjs',
    '.json',
    '.svg',
    '.txt',
    '.md',
    '.csv',
    '.xml',
    '.yml',
    '.yaml',
    '.ts',
    '.tsx',
    '.map',
  ].includes(ext)
}

function refOf(input: string): { id: string; version: number } {
  const ref = parseArtifactRef(input)
  if (!ref)
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(input)} isn't an id or address`)
  return ref
}

export async function callArtifactsMcpTool(
  toolName: string,
  rawArgs: unknown,
  caller: ArtifactsCaller,
): Promise<StreamableMcpToolCallResult> {
  const incoming =
    rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {}
  const args = { ...incoming }
  const urlAlias = str(incoming, 'url').trim()
  if (!str(args, 'id').trim() && urlAlias) args.id = urlAlias
  try {
    if (toolName === 'publish_artifact') return await runPublish(args, caller)
    if (toolName === 'artifact_guide') return runGuide(args)
    if (toolName === 'read_artifact') return await runRead(args, caller)
    if (toolName === 'list_artifacts') return await runList(args, caller)
    if (toolName === 'open_artifact') return await runOpen(args, caller)
    if (toolName === 'artifact_data') return await runData(args, caller)
    if (toolName === 'artifact_endpoints') return await runEndpoints(args)
    if (toolName === 'artifact_check') {
      const action = args.action !== undefined ? str(args, 'action') : undefined
      const version = optInt(args, 'version')
      const res = await checkArtifact(str(args, 'id'), {
        ...(action !== undefined ? { action } : {}),
        ...(version !== undefined ? { version } : {}),
      })
      return textResult(JSON.stringify(res, null, 2), res as unknown as Record<string, unknown>)
    }
    if (toolName === 'artifact_repl') {
      const res = await runArtifactReplTool(args)
      return textResult(JSON.stringify(res, null, 2), res)
    }
    if (toolName === 'artifact_comments') {
      const res = await runArtifactCommentsTool(args, caller)
      return textResult(JSON.stringify(res, null, 2), res)
    }
    if (toolName === 'artifact_room') {
      const res = await runArtifactRoomTool(args, caller)
      return textResult(JSON.stringify(res, null, 2), res)
    }
    if (toolName === 'share_artifact') return await runShare(args, caller)
    if (toolName === 'delete_artifact') return await runDelete(args, caller)
    return textResult(`unknown artifacts tool: ${toolName}`, undefined, true)
  } catch (e) {
    if (e instanceof ArtifactError) return textResult(e.message, { code: e.code }, true)
    if (e instanceof ArtifactRuntimeError) return textResult(e.message, { code: e.code }, true)
    if (e instanceof CommentError) return textResult(e.message, { code: e.code }, true)
    return textResult(errorText(e), undefined, true)
  }
}

function callerWithRoot(args: Record<string, unknown>, caller: ArtifactsCaller): ArtifactsCaller {
  const raw = str(args, 'root').trim()
  if (!raw) return caller
  let dir: string
  if (isAbsolute(raw)) dir = raw
  else if (caller.dir && isAbsolute(caller.dir)) dir = resolve(caller.dir, raw)
  else
    throw new ArtifactError(
      'bad_request',
      `${raw}: give an absolute path; the working folder isn't known here`,
    )
  let st
  try {
    st = statSync(dir)
  } catch (e) {
    throw new ArtifactError('bad_request', `root: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (!st.isDirectory()) throw new ArtifactError('bad_request', `root: ${dir} is not a directory`)
  return { ...caller, dir }
}

async function runPublish(args: Record<string, unknown>, caller: ArtifactsCaller) {
  const effectiveCaller = callerWithRoot(args, caller)
  if (parseBool(args, 'asset') === true) return await runPublishAsset(args, effectiveCaller)
  const edits = parseEdits(args.edits)
  const hasHtml = args.html !== undefined && args.html !== null
  const filePathArg = str(args, 'file_path')
  const hasFilePath = filePathArg.trim() !== ''
  const hasFiles =
    args.files !== undefined &&
    args.files !== null &&
    typeof args.files === 'object' &&
    !Array.isArray(args.files) &&
    Object.keys(args.files as Record<string, unknown>).length > 0
  const hasCaps = args.capabilities !== undefined && args.capabilities !== null
  const labelArg = str(args, 'label')
  const hasLabel = labelArg.trim() !== ''
  const contractArg = str(args, 'contract').trim()
  const hasContract = contractArg !== ''
  const titleArg = str(args, 'title')
  const descArg = str(args, 'description')
  const iconProvided = args.icon !== undefined && args.icon !== null
  const sessionProvided = args.session_context !== undefined && args.session_context !== null
  const pinned = parseBool(args, 'pin')
  const folderProvided = args.folder !== undefined && args.folder !== null
  const archived = parseBool(args, 'archived')
  const force = parseBool(args, 'force')
  const overwriteUnread = parseBool(args, 'overwrite_unread')
  const hasExistingId = str(args, 'id').trim() !== ''

  if (
    hasExistingId &&
    edits.length === 0 &&
    !hasHtml &&
    !hasFilePath &&
    !hasFiles &&
    !hasCaps &&
    !hasLabel &&
    !hasContract &&
    (iconProvided ||
      sessionProvided ||
      pinned !== undefined ||
      folderProvided ||
      archived !== undefined ||
      titleArg !== '' ||
      descArg !== '')
  ) {
    const patch: ArtifactMetaPatch = {
      ...(titleArg !== '' ? { title: titleArg } : {}),
      ...(descArg !== '' ? { description: descArg } : {}),
      ...(iconProvided ? { icon: str(args, 'icon') } : {}),
      ...(sessionProvided ? { sessionContext: str(args, 'session_context') } : {}),
      ...(pinned !== undefined ? { pinned } : {}),
      ...(folderProvided ? { folder: str(args, 'folder') } : {}),
      ...(archived !== undefined ? { archived } : {}),
    }
    const meta = await setArtifactMeta(str(args, 'id'), patch, process.env, effectiveCaller)
    const url = artifactPageUrl(meta.id, 0)
    const ver = meta.versions[meta.versions.length - 1]
    const tail = [
      ...(meta.pinned ? ['pinned'] : []),
      ...(meta.folder ? [`folder ${meta.folder}`] : []),
      ...(meta.archived ? ['archived'] : []),
      ...(meta.icon ? [`icon ${meta.icon}`] : []),
    ]
    return textResult(
      `Updated metadata for "${meta.title}": ${url}\nid: ${meta.id}, version ${ver?.n ?? 0}${tail.length ? `, ${tail.join(', ')}` : ''}.`,
      {
        id: meta.id,
        url,
        version: ver?.n ?? 0,
        title: meta.title,
        metadataOnly: true,
        ...(meta.icon ? { icon: meta.icon } : {}),
        ...(meta.pinned ? { pinned: true } : {}),
        ...(meta.folder ? { folder: meta.folder } : {}),
        ...(meta.archived ? { archived: true } : {}),
        ...(meta.sessionContext ? { sessionContext: meta.sessionContext } : {}),
      },
    )
  }

  const input: ArtifactPublishInput = {
    ...(args.file_path !== undefined ? { filePath: filePathArg } : {}),
    ...(hasHtml ? { html: str(args, 'html') } : {}),
    ...(args.title !== undefined ? { title: titleArg } : {}),
    ...(args.description !== undefined ? { description: descArg } : {}),
    ...(args.id !== undefined ? { id: str(args, 'id') } : {}),
    ...(args.label !== undefined ? { label: labelArg } : {}),
    ...(hasContract ? { contract: contractArg } : {}),
    ...(args.files !== undefined ? { files: parseFiles(args.files) } : {}),
    ...(args.capabilities !== undefined
      ? { capabilities: parseCapabilities(args.capabilities) }
      : {}),
    ...(edits.length > 0 ? { edits } : {}),
    ...(iconProvided ? { icon: str(args, 'icon') } : {}),
    ...(sessionProvided ? { sessionContext: str(args, 'session_context') } : {}),
    ...(pinned !== undefined ? { pinned } : {}),
    ...(force ? { force: true } : {}),
    ...(overwriteUnread ? { overwriteUnread: true } : {}),
  }
  const version = optInt(args, 'version')
  if (version !== undefined) input.version = version
  const typeArg = str(args, 'type').trim()
  if (typeArg && !hasExistingId && !hasFilePath && !hasHtml && edits.length === 0) {
    const at = artifactTypeByID(typeArg)
    if (!at) {
      throw new ArtifactError(
        'bad_request',
        `unknown artifact type ${JSON.stringify(typeArg)} (available: ${artifactTypeIDs().join(', ')})`,
      )
    }
    const finalTitle = titleArg.trim() === '' ? at.name : titleArg
    const finalDesc = descArg.trim() === '' ? at.description : descArg
    input.title = finalTitle
    input.description = finalDesc
    input.html = renderTypeStarter(at, finalTitle, finalDesc)
    if (input.icon === undefined) input.icon = at.icon
    input.capabilities = { ...typeCapabilities(at), ...(input.capabilities ?? {}) }
  }
  const { meta, version: ver } = await publishArtifact(input, effectiveCaller)
  const url = artifactPageUrl(meta.id, 0)
  const shareInfo = await lookupShare(meta.id)
  const share = shareInfo.share
  const filesLine = ver.files.length
    ? `\nfiles: ${ver.files.map((f) => `${f.path} (${f.size} bytes)`).join(', ')}`
    : ''
  const lines = [
    `Published "${meta.title}" (v${ver.n}): ${url}`,
    ...(ver.label ? [`label: ${ver.label}`] : []),
    ...(meta.description ? [`description: ${meta.description}`] : []),
    ...(meta.icon ? [`icon: ${meta.icon}`] : []),
    ...(meta.pinned ? ['pinned'] : []),
    ...(meta.sessionContext ? [`session_context: ${meta.sessionContext}`] : []),
    ...(ver.contract ? [`contract: ${ver.contract}`] : []),
    ...(ver.capabilities
      ? [`capabilities: ${Object.keys(ver.capabilities).join(', ') || '(none)'}`]
      : []),
    ...(share ? [`shared: ${share.url} (v${share.version})`] : []),
    ...(shareInfo.shareError ? [`shared: unreadable (${shareInfo.shareError})`] : []),
    ...(filesLine ? [filesLine.trim()] : []),
    `id: ${meta.id}`,
  ]
  return textResult(lines.join('\n'), {
    id: meta.id,
    url,
    version: ver.n,
    title: meta.title,
    ...shareInfo,
    ...(ver.label ? { label: ver.label } : {}),
    ...(meta.icon ? { icon: meta.icon } : {}),
    ...(meta.pinned ? { pinned: true } : {}),
    ...(meta.sessionContext ? { sessionContext: meta.sessionContext } : {}),
    ...(ver.contract ? { contract: ver.contract } : {}),
    files: ver.files,
    ...(ver.capabilities ? { capabilities: ver.capabilities } : {}),
  })
}

function parseAssetIds(args: Record<string, unknown>): string[] {
  const out: string[] = []
  if (args.asset_ids !== undefined && args.asset_ids !== null) {
    if (!Array.isArray(args.asset_ids)) {
      throw new ArtifactError('bad_request', 'asset_ids must be an array of strings')
    }
    for (const [i, item] of args.asset_ids.entries()) {
      if (typeof item !== 'string') {
        throw new ArtifactError('bad_request', `asset_ids[${i}] must be a string`)
      }
      const id = item.trim()
      if (id) out.push(id)
    }
  }
  const single = str(args, 'asset_id').trim()
  if (single) out.push(single)
  return out
}

async function runPublishAsset(args: Record<string, unknown>, caller: ArtifactsCaller) {
  const ref = refOf(str(args, 'id'))
  const meta = await assertMcpArtifactAccess(ref.id, caller)
  const uploaded: Array<Record<string, unknown>> = []
  const fromRef = str(args, 'from_id').trim() || str(args, 'from_url').trim()
  if (fromRef) {
    const srcRef = parseArtifactRef(fromRef)
    if (!srcRef)
      throw new ArtifactError(
        'bad_ref',
        `${JSON.stringify(fromRef)} isn't an artifact's id or address`,
      )
    await assertMcpArtifactAccess(srcRef.id, caller)
    const ids = parseAssetIds(args)
    if (ids.length === 0) {
      throw new ArtifactError('bad_request', 'copying assets requires asset_ids (or asset_id)')
    }
    if (ids.length > 32) throw new ArtifactError('bad_request', 'at most 32 assets per copy call')
    for (const rawId of ids) {
      try {
        const copied = await copyArtifactAsset(srcRef.id, rawId, ref.id)
        uploaded.push({
          id: copied.asset.id,
          url: `/_blob/${copied.asset.id}`,
          contentType: copied.asset.contentType,
          sizeBytes: copied.asset.size,
          copiedFrom: copied.copiedFrom,
        })
      } catch (e) {
        throw new ArtifactError(
          e instanceof ArtifactRuntimeError ? e.code : 'bad_request',
          `asset ${rawId}: ${errorText(e)}`,
        )
      }
    }
  } else {
    const paths: string[] = []
    const single = str(args, 'file_path').trim()
    if (single) paths.push(single)
    if (args.file_paths !== undefined && args.file_paths !== null) {
      if (!Array.isArray(args.file_paths)) {
        throw new ArtifactError('bad_request', 'file_paths must be an array of strings')
      }
      for (const [i, item] of args.file_paths.entries()) {
        if (typeof item !== 'string') {
          throw new ArtifactError('bad_request', `file_paths[${i}] must be a string`)
        }
        const p = item.trim()
        if (p) paths.push(p)
      }
    }
    if (paths.length === 0) {
      throw new ArtifactError(
        'bad_request',
        'asset upload requires file_path, file_paths, or from_id + asset_ids',
      )
    }
    if (paths.length > 32) {
      throw new ArtifactError('bad_request', 'file_paths takes at most 32 files per call')
    }
    const ctOverride = str(args, 'content_type').trim()
    for (const fp of paths) {
      let where: string
      try {
        where = resolveArtifactLocalPath(fp, caller.dir)
      } catch (e) {
        throw new ArtifactError(
          'bad_file',
          e instanceof Error ? e.message : `${fp}: ${errorText(e)}`,
        )
      }
      let st
      try {
        st = statSync(where)
      } catch (e) {
        throw new ArtifactError('bad_file', `${fp}: ${errorText(e)}`)
      }
      if (!st.isFile()) throw new ArtifactError('bad_file', `${fp}: not a regular file`)
      const ct = ctOverride || artifactAssetMimeForPath(where)
      if (!ct) {
        throw new ArtifactError(
          'unsupported_type',
          `${fp}: unsupported file extension for assets; pass content_type or use an image, audio, video, pdf, font, text, csv, markdown, json, css or js file`,
        )
      }
      if (st.size > ARTIFACT_MAX_ASSET) {
        throw new ArtifactError(
          'too_large',
          `${fp} is ${st.size} bytes; limit for ${ct} is ${ARTIFACT_MAX_ASSET}`,
        )
      }
      let uploadedAsset
      try {
        uploadedAsset = await uploadArtifactAsset(ref.id, readFileSync(where), ct)
      } catch (e) {
        throw new ArtifactError(
          e instanceof ArtifactRuntimeError ? e.code : 'bad_request',
          `${fp}: ${errorText(e)}`,
        )
      }
      uploaded.push({
        id: uploadedAsset.asset.id,
        url: `/_blob/${uploadedAsset.asset.id}`,
        contentType: uploadedAsset.asset.contentType,
        sizeBytes: uploadedAsset.asset.size,
        source: fp,
      })
    }
  }
  const listed = await listArtifactAssets(ref.id)
  const latest = meta.versions[meta.versions.length - 1]
  const hasAssetsCap =
    latest?.capabilities !== undefined &&
    Object.prototype.hasOwnProperty.call(latest.capabilities, 'assets')
  const result: Record<string, unknown> = {
    id: ref.id,
    assets: uploaded,
    usage: {
      files: listed.usage.count,
      bytes: listed.usage.bytes,
      maxFiles: listed.usage.limit,
      maxBytes: listed.usage.bytesLimit,
    },
  }
  if (!hasAssetsCap) {
    result.note =
      'This artifact does not declare the assets capability yet; publish with capabilities {"assets": {}} if the page uses claude.use("assets").'
  }
  return textResult(JSON.stringify(result, null, 2), result)
}

function guideSection(name: string): string {
  if (name === 'db') {
    return ARTIFACT_GUIDE_TEXT.slice(
      ARTIFACT_GUIDE_TEXT.indexOf('## db'),
      ARTIFACT_GUIDE_TEXT.indexOf('## Other'),
    )
  }
  const line = ARTIFACT_GUIDE_TEXT.split('\n').find(
    (item) => item.startsWith(`- ${name}:`) || item.startsWith(`- ${name} (`),
  )
  return line
    ? `## ${name}\n${line}`
    : `## ${name}\n- No guide section is available; inspect the published version capabilities first.`
}

function runGuide(args: Record<string, unknown>) {
  const picked = args.capabilities
  const typeArg = str(args, 'type').trim()
  let wantTypes = typeArg !== ''
  let text = ARTIFACT_GUIDE_TEXT
  const rawNames = Array.isArray(picked) ? picked.map((x) => String(x)) : []
  const names: string[] = []
  for (const raw of rawNames) {
    let n = raw.trim().toLowerCase()
    if (n === 'self') n = 'artifact'
    if (n === 'types') {
      wantTypes = true
      continue
    }
    if (n === '' || names.includes(n)) continue
    if (!(ARTIFACT_CAPABILITIES as readonly string[]).includes(n)) {
      return textResult(
        `unknown capabilities: ${n}; expected ${ARTIFACT_CAPABILITIES.join(', ')}`,
        undefined,
        true,
      )
    }
    names.push(n)
  }
  let typesGuide = ''
  if (wantTypes) {
    try {
      typesGuide = formatTypesGuide(typeArg)
    } catch (e) {
      return textResult(
        e instanceof Error ? e.message : String(e),
        { availableTypes: artifactTypeIDs() },
        true,
      )
    }
  }
  if (rawNames.length > 0) {
    const parts: string[] = []
    if (names.length > 0) {
      parts.push(`Capabilities asked: ${names.join(', ')}`, '', ...names.map(guideSection))
    }
    if (typesGuide) parts.push(typesGuide)
    text = parts.join('\n')
  } else if (wantTypes) {
    text = typesGuide
  }
  return textResult(text, {
    capabilities: ARTIFACT_CAPABILITIES,
    ...(wantTypes ? { types: artifactTypeIDs() } : {}),
  })
}

/** 按内容类型给读出的资产选一个落盘扩展名（对标上游 mime.ExtensionsByType）。 */
function assetOutExt(contentType: string): string {
  const type = contentType.split(';')[0]!.trim().toLowerCase()
  const map: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'image/avif': '.avif',
    'application/pdf': '.pdf',
    'application/json': '.json',
    'text/plain': '.txt',
    'text/html': '.html',
    'text/css': '.css',
    'text/csv': '.csv',
    'text/markdown': '.md',
    'text/javascript': '.js',
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'audio/ogg': '.ogg',
    'audio/mp4': '.m4a',
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'application/zip': '.zip',
    'font/woff': '.woff',
    'font/woff2': '.woff2',
    'font/ttf': '.ttf',
    'font/otf': '.otf',
  }
  return map[type] ?? ''
}

function shareSummary(s: NonNullable<Awaited<ReturnType<typeof sharedArtifact>>>) {
  return { shareId: s.id, url: s.url, version: s.version }
}

type ShareLookup = {
  share?: ReturnType<typeof shareSummary>
  shareError?: string
}

async function lookupShare(id: string): Promise<ShareLookup> {
  try {
    const share = await sharedArtifact(id)
    return share ? { share: shareSummary(share) } : {}
  } catch (e) {
    return { shareError: e instanceof Error ? e.message : String(e) }
  }
}

interface ArtifactReadExtras {
  assets: { count: number; bytes: number }
  openComments: number
}

async function artifactReadExtras(id: string): Promise<ArtifactReadExtras> {
  const [listed, threads] = await Promise.all([
    listArtifactAssets(id).catch(() => null),
    listCommentThreads(id).catch(() => []),
  ])
  return {
    assets: listed
      ? { count: listed.usage.count, bytes: listed.usage.bytes }
      : { count: 0, bytes: 0 },
    openComments: threads.filter((t) => !t.resolved).length,
  }
}

function readHeadLines(
  r: Awaited<ReturnType<typeof readArtifact>>,
  shareInfo: ShareLookup = {},
  extras?: ArtifactReadExtras,
): string[] {
  const url = artifactPageUrl(r.artifact.id, 0)
  return [
    `# ${r.artifact.title}`,
    `id: ${r.artifact.id}`,
    ...(r.artifact.description ? [`description: ${r.artifact.description}`] : []),
    ...(r.artifact.icon ? [`icon: ${r.artifact.icon}`] : []),
    ...(r.artifact.pinned ? ['pinned: true'] : []),
    ...(r.artifact.folder ? [`folder: ${r.artifact.folder}`] : []),
    ...(r.artifact.archived ? ['archived: true'] : []),
    ...(r.artifact.sessionContext ? [`session_context: ${r.artifact.sessionContext}`] : []),
    ...(r.version.contract ? [`contract: ${r.version.contract}`] : []),
    `version: ${r.version.n} of ${r.artifact.versions.length} (${r.version.time})${r.version.label ? ` — ${r.version.label}` : ''}`,
    `address: ${url}`,
    ...(shareInfo.share ? [`shared: ${shareInfo.share.url} (v${shareInfo.share.version})`] : []),
    ...(shareInfo.shareError ? [`shared: unreadable (${shareInfo.shareError})`] : []),
    `capabilities: ${r.version.capabilities ? Object.keys(r.version.capabilities).join(', ') || '(none)' : '(none)'}`,
    `files: ${r.version.files.length ? r.version.files.map((f) => `${f.path} (${f.size} bytes)`).join(', ') : '(none)'}`,
    `data: ${r.dataCount} document${r.dataCount === 1 ? '' : 's'}`,
    ...(extras
      ? [
          `assets: ${extras.assets.count}${extras.assets.count ? ` (${extras.assets.bytes} bytes)` : ''}`,
          `open comments: ${extras.openComments}`,
        ]
      : []),
    `versions: ${r.artifact.versions.map((v) => `v${v.n}${v.label ? `(${v.label})` : ''}`).join(', ')}`,
  ]
}

function decodeUtf8Text(buf: Buffer): string | undefined {
  if (buf.includes(0)) return undefined
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf)
  } catch {
    return undefined
  }
}

async function runRead(args: Record<string, unknown>, caller: ArtifactsCaller = {}) {
  const idArg = str(args, 'id')
  const outDirRaw = str(args, 'out_dir').trim()
  const outDir = outDirRaw ? resolveArtifactOutDir(outDirRaw, caller.dir) : undefined
  await assertMcpArtifactAccess(refOf(idArg).id, caller)
  const rawAsset = str(args, 'asset_id').trim()
  if (rawAsset) {
    const ref = refOf(idArg)
    const { asset, bytes } = await readArtifactAsset(ref.id, rawAsset)
    const assetMeta = {
      id: asset.id,
      url: `/_blob/${asset.id}`,
      contentType: asset.contentType,
      sizeBytes: asset.size,
    }
    if (outDir) {
      const name = asset.id + assetOutExt(asset.contentType)
      const dst = writeOutFile(outDir, name, bytes)
      return textResult(
        `asset ${asset.id} (${asset.contentType}, ${asset.size} bytes, url /_blob/${asset.id}) written to ${dst}`,
        { id: ref.id, asset: assetMeta, outFile: dst },
      )
    }
    const lines = [
      `asset ${asset.id}`,
      `url: /_blob/${asset.id}`,
      `type: ${asset.contentType}`,
      `size: ${asset.size} bytes`,
    ]
    let content: string | undefined
    if (bytes.length <= 64 * 1024 && !bytes.includes(0)) {
      try {
        content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
        lines.push('', 'content:', content)
      } catch {
        // 非 UTF-8 二进制资产只返回元数据
      }
    }
    return textResult(lines.join('\n'), {
      id: ref.id,
      asset: assetMeta,
      ...(content !== undefined ? { content } : {}),
    })
  }
  const version = optInt(args, 'version')
  let rawPaths: string[] | undefined
  if (args.paths !== undefined) {
    if (!Array.isArray(args.paths) || args.paths.some((p) => typeof p !== 'string')) {
      throw new ArtifactError('bad_request', 'paths must be an array of file paths')
    }
    rawPaths = (args.paths as string[]).map((p) => p.trim())
    if (rawPaths.length > 256) {
      throw new ArtifactError('bad_request', 'paths reads at most 256 files per call')
    }
  }

  if (rawPaths && rawPaths.length > 0) {
    const base = await readArtifact(idArg, version !== undefined ? { version } : {})
    const shareInfo = await lookupShare(base.artifact.id)
    const extras = await artifactReadExtras(base.artifact.id)
    const head = readHeadLines(base, shareInfo, extras).join('\n')
    const entries: Array<Record<string, unknown>> = []
    const blocks: string[] = []
    const written: string[] = []
    for (const raw of rawPaths) {
      const name = raw === '' ? 'index.html' : raw
      const lookup = name
      if (lookup !== 'index.html') {
        const clean = cleanArtifactPath(lookup)
        if (!base.version.files.some((f) => f.path === clean)) {
          throw new ArtifactError(
            'not_found',
            `artifact ${base.artifact.id} has no file ${JSON.stringify(clean)}`,
          )
        }
      }
      let buf: Buffer
      if (lookup === 'index.html') {
        const page = await readArtifact(idArg, version !== undefined ? { version } : {})
        buf = Buffer.from(page.html ?? '', 'utf8')
      } else {
        const rr = await readArtifact(idArg, {
          path: lookup,
          ...(version !== undefined ? { version } : {}),
        })
        buf = Buffer.from(rr.fileBase64 ?? '', 'base64')
      }
      if (outDir) {
        const dst = writeOutFile(outDir, name, buf)
        written.push(dst)
        entries.push({ path: name, size: buf.length, outFile: dst })
        continue
      }
      const text = isTextFile(lookup) ? decodeUtf8Text(buf) : undefined
      if (text !== undefined) {
        entries.push({ path: name, size: buf.length, text })
        blocks.push(`\n\n${name}:\n${text}`)
      } else {
        const base64 = buf.toString('base64')
        entries.push({ path: name, size: buf.length, base64 })
        blocks.push(`\n\n${name} (${buf.length} bytes, base64):\n${base64}`)
      }
    }
    if (outDir) {
      const tail = `\n\nwritten ${written.length} files to ${outDir}:\n- ${written.join('\n- ')}`
      return textResult(`${head}${tail}`, {
        artifact: base.artifact,
        version: base.version,
        dataCount: base.dataCount,
        files: entries,
        outDir,
        ...extras,
        ...shareInfo,
      })
    }
    return textResult(`${head}${blocks.join('')}`, {
      artifact: base.artifact,
      version: base.version,
      dataCount: base.dataCount,
      files: entries,
      ...extras,
      ...shareInfo,
    })
  }

  const path = args.path !== undefined ? str(args, 'path') : undefined
  const pathIsPage = path === undefined || path.trim() === '' || path.trim() === 'index.html'
  const r = await readArtifact(idArg, {
    ...(pathIsPage ? {} : { path }),
    ...(version !== undefined ? { version } : {}),
  })
  const shareInfo = await lookupShare(r.artifact.id)
  const extras = await artifactReadExtras(r.artifact.id)
  const head = readHeadLines(r, shareInfo, extras).join('\n')
  if (outDir) {
    const name = r.filePath ?? 'index.html'
    const buf = Buffer.from(
      r.html !== undefined ? r.html : (r.fileBase64 ?? ''),
      r.html !== undefined ? 'utf8' : 'base64',
    )
    const dst = writeOutFile(outDir, name, buf)
    return textResult(`${head}\n\nwritten ${name} (${buf.length} bytes) to ${dst}`, {
      artifact: r.artifact,
      version: r.version,
      dataCount: r.dataCount,
      path: name,
      size: buf.length,
      outFile: dst,
      ...extras,
      ...shareInfo,
    })
  }
  if (r.html !== undefined) {
    return textResult(`${head}\n\n--- page ---\n${r.html}`, {
      artifact: r.artifact,
      version: r.version,
      html: r.html,
      dataCount: r.dataCount,
      ...extras,
      ...shareInfo,
    })
  }
  if (isTextFile(path ?? '')) {
    const text = Buffer.from(r.fileBase64 ?? '', 'base64').toString('utf8')
    return textResult(`${head}\n\n--- file ${r.filePath} (${r.fileSize} bytes) ---\n${text}`, {
      artifact: r.artifact,
      version: r.version,
      path: r.filePath,
      text,
      size: r.fileSize,
      ...extras,
      ...shareInfo,
    })
  }
  return textResult(
    `${head}\n\n--- file ${r.filePath} (${r.fileSize} bytes, base64) ---\n${r.fileBase64}`,
    {
      artifact: r.artifact,
      version: r.version,
      path: r.filePath,
      base64: r.fileBase64,
      size: r.fileSize,
      ...extras,
      ...shareInfo,
    },
  )
}

async function listOneArtifactFiles(idArg: string) {
  const ref = refOf(idArg)
  const meta = await readArtifactMeta(ref.id)
  const n = ref.version || meta.versions[meta.versions.length - 1]!.n
  const version = meta.versions.find((v) => v.n === n)
  if (!version) throw new ArtifactError('not_found', `artifact ${ref.id} has no version ${n}`)
  const vdir = join(artifactsDir(), ref.id, `v${n}`)
  const entries = ['index.html', ...version.files.map((f) => f.path)].map((path) => {
    let sizeBytes = 0
    let sha256 = ''
    try {
      const buf = readFileSync(join(vdir, ...path.split('/')))
      sizeBytes = buf.length
      sha256 = createHash('sha256').update(buf).digest('hex')
    } catch {
      // 文件缺失时保留零值与空摘要，和上游按存在与否取大小一致
    }
    return { path, sizeBytes, sha256 }
  })
  const out = { id: ref.id, version: n, files: entries }
  return textResult(JSON.stringify(out, null, 2), out)
}

async function listOneArtifactAssets(idArg: string, offset: number, limit: number) {
  const ref = refOf(idArg)
  await readArtifactMeta(ref.id)
  const listed = await listArtifactAssets(ref.id)
  const page = listed.assets.slice(offset, offset + limit)
  const next = offset + limit < listed.assets.length ? String(offset + limit) : undefined
  const out = {
    id: ref.id,
    assets: page.map((as) => ({
      id: as.id,
      url: `/_blob/${as.id}`,
      contentType: as.contentType,
      sizeBytes: as.size,
      createdAt: as.created,
    })),
    usage: {
      files: listed.usage.count,
      bytes: listed.usage.bytes,
      maxFiles: listed.usage.limit,
      maxBytes: listed.usage.bytesLimit,
    },
    ...(next ? { next_cursor: next, nextCursor: next } : {}),
  }
  return textResult(JSON.stringify(out, null, 2), out)
}

async function runList(args: Record<string, unknown>, caller: ArtifactsCaller = {}) {
  const query = str(args, 'query').trim().toLowerCase()
  const scopeRaw = str(args, 'scope').trim().toLowerCase() || 'all'
  const scope = scopeRaw === 'public' ? 'shared' : scopeRaw
  if (!['all', 'mine', 'shared', 'pinned', 'archived', 'files', 'assets'].includes(scope)) {
    throw new ArtifactError(
      'bad_request',
      'scope must be one of all, mine, public, pinned, archived, files, assets',
    )
  }
  let limit = optInt(args, 'limit') ?? 25
  if (limit < 1) limit = 25
  if (limit > 200) limit = 200
  let offset = 0
  const cursor = str(args, 'cursor').trim() || str(args, 'page_token').trim()
  if (cursor) {
    if (/^\d+$/.test(cursor)) {
      offset = Number(cursor)
    } else {
      try {
        const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
          o?: unknown
        }
        if (typeof parsed.o === 'number' && Number.isInteger(parsed.o) && parsed.o >= 0) {
          offset = parsed.o
        } else {
          throw new Error('bad offset')
        }
      } catch {
        throw new ArtifactError('bad_request', 'cursor is not a valid list cursor')
      }
    }
  }
  const idArg = str(args, 'id').trim()
  if (idArg && scope === 'files') {
    await assertMcpArtifactAccess(refOf(idArg).id, caller)
    return await listOneArtifactFiles(idArg)
  }
  if (idArg && scope === 'assets') {
    await assertMcpArtifactAccess(refOf(idArg).id, caller)
    return await listOneArtifactAssets(idArg, offset, limit)
  }
  const { artifacts, broken } = await listArtifactMetas()
  const visible = artifacts.filter((m) => mcpMetaVisible(m, caller))
  const visibleBroken = callerUserIdOf(caller) ? [] : broken
  const words = query.split(/\s+/).filter(Boolean)
  const matched = visible.filter((m) => {
    if (words.length === 0) return true
    const hay = `${m.title} ${m.description ?? ''} ${m.icon ?? ''} ${m.folder ?? ''}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
  let scoped = matched
  if (scope === 'pinned') scoped = matched.filter((m) => m.pinned === true)
  else if (scope === 'archived') scoped = matched.filter((m) => m.archived === true)
  else if (scope === 'files')
    scoped = matched.filter((m) => (m.versions[m.versions.length - 1]?.files.length ?? 0) > 0)
  else if (scope === 'shared') {
    const lookups = await Promise.all(matched.map(async (m) => await lookupShare(m.id)))
    scoped = matched.filter((_, i) => !!(lookups[i]?.share || lookups[i]?.shareError))
  } else if (scope === 'assets') {
    const flags = await Promise.all(
      matched.map(async (m) => (await listArtifactAssets(m.id)).assets.length > 0),
    )
    scoped = matched.filter((_, i) => flags[i])
  }
  const picked = scoped.slice(offset, offset + limit)
  const pickedShares = await Promise.all(picked.map(async (m) => await lookupShare(m.id)))
  const nextCursor =
    offset + limit < scoped.length
      ? Buffer.from(JSON.stringify({ o: offset + limit }), 'utf8').toString('base64url')
      : undefined
  const lines = picked.map((m, i) => {
    const v = m.versions[m.versions.length - 1]!
    const info = pickedShares[i] ?? {}
    const shareSuffix = info.share
      ? ` — shared: ${info.share.url} (v${info.share.version})`
      : info.shareError
        ? ` — shared: unreadable (${info.shareError})`
        : ''
    const metaSuffix = `${m.folder ? ` — folder: ${m.folder}` : ''}${m.archived ? ' — archived' : ''}`
    return `- ${m.id} — ${m.title} (v${v.n}, updated ${m.updated}) — ${artifactPageUrl(m.id, 0)}${shareSuffix}${metaSuffix}`
  })
  const brokenNote = visibleBroken.length
    ? `\n\n${visibleBroken.length} artifact folder(s) could not be read: ${visibleBroken.map((b) => `${b.folder}: ${b.error}`).join('; ')}`
    : ''
  const text = picked.length
    ? `Artifacts (${picked.length}${scoped.length > picked.length ? ` of ${scoped.length}` : ''}${scope !== 'all' ? `, scope ${scope}` : ''}):\n${lines.join('\n')}${nextCursor ? `\nnextCursor: ${nextCursor}` : ''}${brokenNote}`
    : `No artifacts${query ? ` matched ${JSON.stringify(query)}` : ''}${scope !== 'all' ? ` in scope ${scope}` : ''}.${brokenNote}`
  return textResult(text, {
    artifacts: picked.map((m, i) => {
      return {
        ...m,
        url: artifactPageUrl(m.id, 0),
        ...pickedShares[i],
      }
    }),
    total: scoped.length,
    ...(nextCursor ? { nextCursor } : {}),
    broken: visibleBroken,
  })
}

async function runOpen(args: Record<string, unknown>, caller: ArtifactsCaller = {}) {
  const idArg = str(args, 'id')
  const ref = refOf(idArg)
  const version = optInt(args, 'version') ?? ref.version
  await assertMcpArtifactAccess(ref.id, caller)
  const r = await readArtifact(idArg, version ? { version } : {})
  const url = artifactPageUrl(r.artifact.id, version)
  return textResult(`Open ${r.artifact.title} in your browser: ${url}`, {
    id: r.artifact.id,
    title: r.artifact.title,
    url,
    version: r.version.n,
    browserOpened: false,
  })
}

const DATA_FILE_LIMIT = 1 << 20
const DATA_BATCH_FILE_LIMIT = 16 << 20

function readDataJsonFile(caller: ArtifactsCaller, filePath: string, limit: number): unknown {
  const where = resolveArtifactLocalPath(filePath, caller.dir)
  let st: ReturnType<typeof statSync>
  try {
    st = statSync(where)
  } catch {
    throw new ArtifactError('bad_request', `${filePath} cannot be read`)
  }
  if (!st.isFile()) throw new ArtifactError('bad_request', `${filePath} isn't a file`)
  if (st.size > limit) {
    throw new ArtifactError('bad_request', `${filePath} is ${st.size} bytes; the limit is ${limit}`)
  }
  try {
    return JSON.parse(readFileSync(where, 'utf8'))
  } catch {
    throw new ArtifactError('bad_data', `${filePath} isn't JSON`)
  }
}

function outDocFilename(path: string): string {
  const clean = path
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('/')
  return ('/' + clean).replace(/\/\./g, '/_.').slice(1) + '.json'
}

function assertOutFileConfined(outDir: string, name: string): void {
  const parts = name.split('/')
  for (const part of parts) {
    if (!part || part === '.' || part === '..' || part.includes('\\') || part.startsWith('.')) {
      throw new ArtifactError('bad_out_dir', `${JSON.stringify(name)} isn't a safe file name`)
    }
  }
  let at = outDir
  for (const part of parts) {
    at = join(at, part)
    try {
      if (lstatSync(at).isSymbolicLink()) {
        throw new ArtifactError(
          'bad_out_dir',
          `${at} is a symbolic link; nothing is written through it`,
        )
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw e
    }
  }
}

/** 独占写入 out_dir 内一个文件：已有同内容放行，不同内容拒绝覆盖（对标上游 artifactOut.write）。 */
function writeOutFile(outDir: string, name: string, body: string | Buffer): string {
  assertOutFileConfined(outDir, name)
  const parts = name.split('/')
  const dst = join(outDir, ...parts)
  const parent = dirname(dst)
  mkdirSync(parent, { recursive: true, mode: 0o700 })
  // mkdir 可能跟随并发替换成链接的中间目录，落盘前按真实路径重新核对父目录并独占打开目标文件。
  assertOutFileConfined(outDir, name)
  const expectParent = join(outDir, ...parts.slice(0, -1))
  const pathKey = (p: string) =>
    process.platform === 'win32' ? resolve(p).toLowerCase() : resolve(p)
  let realParent: string
  try {
    realParent = realpathSync(parent)
  } catch {
    throw new ArtifactError('bad_out_dir', `${parent} cannot be resolved`)
  }
  if (pathKey(realParent) !== pathKey(expectParent)) {
    throw new ArtifactError(
      'bad_out_dir',
      `${parent} leads outside ${outDir}; nothing is written there`,
    )
  }
  const want = typeof body === 'string' ? Buffer.from(body, 'utf8') : body
  const noFollow = fsConstants.O_NOFOLLOW ?? 0
  let fd: number
  try {
    fd = openSync(
      dst,
      fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL | noFollow,
      0o600,
    )
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code
    if (code === 'ELOOP') {
      throw new ArtifactError(
        'bad_out_dir',
        `${dst} is a symbolic link; nothing is written through it`,
      )
    }
    if (code === 'EEXIST') {
      let existing: Buffer | null = null
      try {
        const existingFd = openSync(dst, fsConstants.O_RDONLY | noFollow)
        try {
          const st = fstatSync(existingFd)
          if (st.isFile() && st.size === want.length) existing = readFileSync(existingFd)
        } finally {
          closeSync(existingFd)
        }
      } catch (readErr) {
        if ((readErr as NodeJS.ErrnoException).code === 'ELOOP') {
          throw new ArtifactError(
            'bad_out_dir',
            `${dst} is a symbolic link; nothing is written through it`,
          )
        }
        // 读不到内容按已存在处理
      }
      if (existing && existing.equals(want)) return dst
      throw new ArtifactError(
        'bad_out_dir',
        `${dst} is already there, and isn't written over. Pass another out_dir, or remove it first`,
      )
    }
    throw e
  }
  try {
    writeFileSync(fd, body)
  } finally {
    closeSync(fd)
  }
  return dst
}

function writeOutDataDocs(outDir: string, docs: Array<{ path: string; doc: unknown }>): string[] {
  return docs.map((item) =>
    writeOutFile(outDir, outDocFilename(item.path), JSON.stringify(item.doc, null, 2)),
  )
}

async function runDataProfiles(idArg: string, args: Record<string, unknown>) {
  const ref = refOf(idArg)
  await readArtifactMeta(ref.id)
  const want = new Set<string>()
  if (Array.isArray(args.user_ids)) {
    for (const raw of args.user_ids) {
      if (typeof raw === 'string' && raw.trim()) want.add(raw.trim())
    }
  }
  const localId = 'owner'
  const profiles: Record<string, Record<string, unknown>> = {}
  if (want.size === 0 || want.has(localId)) {
    profiles[localId] = { id: localId, name: '', isOwner: true, isMe: true }
  }
  try {
    const threads = await listCommentThreads(ref.id)
    for (const th of threads) {
      for (const cm of th.comments) {
        const uid = String(cm.author ?? '').trim()
        if (!uid || profiles[uid]) continue
        if (want.size === 0 || want.has(uid)) {
          profiles[uid] = {
            id: uid,
            name: '',
            isOwner: uid === localId,
            isMe: uid === localId,
          }
        }
      }
    }
  } catch {
    // 评论文件缺失或损坏时仍返回本地用户画像，与上游忽略 Threads 错误一致
  }
  const result = { profiles }
  return textResult(JSON.stringify(result, null, 2), result)
}

async function runData(args: Record<string, unknown>, caller: ArtifactsCaller = {}) {
  const idArg = str(args, 'id')
  const action = str(args, 'action').trim()
  await assertMcpArtifactAccess(refOf(idArg).id, caller)
  if (action === 'profiles') return await runDataProfiles(idArg, args)
  let callArgs = args
  if (action === 'set' || action === 'update') {
    const filePath = str(args, 'file_path').trim()
    if (filePath) {
      if (args.data !== undefined && args.data !== null) {
        throw new ArtifactError('bad_request', 'give data or file_path, not both')
      }
      const parsed = readDataJsonFile(caller, filePath, DATA_FILE_LIMIT)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new ArtifactError('bad_data', "the document's body must be a JSON object")
      }
      callArgs = { ...args, data: parsed }
      delete callArgs.file_path
    }
  } else if (action === 'batch') {
    const filePath = str(args, 'file_path').trim()
    const opsArg = Array.isArray(args.ops) ? args.ops : []
    if (filePath) {
      if (opsArg.length > 0) {
        throw new ArtifactError('bad_request', 'give ops or file_path, not both')
      }
      const parsed = readDataJsonFile(caller, filePath, DATA_BATCH_FILE_LIMIT)
      let ops: unknown
      if (Array.isArray(parsed)) ops = parsed
      else if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { ops?: unknown }).ops)
      ) {
        ops = (parsed as { ops: unknown[] }).ops
      } else {
        throw new ArtifactError('bad_data', 'the batch file must be a JSON array or {"ops": [...]}')
      }
      callArgs = { ...args, ops }
      delete callArgs.file_path
    }
  }
  const asLevelRaw = str(args, 'as_level')
  let viewer: ArtifactDbViewer | undefined
  if (asLevelRaw.trim()) {
    const level = parseArtifactDbLevel(asLevelRaw)
    if (!level) {
      throw new ArtifactError(
        'bad_request',
        `as_level ${JSON.stringify(asLevelRaw)} isn't a level: use view, interact, admin or owner`,
      )
    }
    if (
      level === 'view' &&
      ['set', 'update', 'str_replace', 'delete', 'batch', 'acquire'].includes(action)
    ) {
      throw new ArtifactError(
        'bad_request',
        "nothing can be written at as_level 'view', your own data/users subtree included, so nothing was sent. Omit as_level to write as yourself, or pass 'interact' or 'admin' to check what that level can write",
      )
    }
    const userId = str(args, 'as_user').trim() || 'owner'
    viewer = { id: userId, level, agent: false }
  }
  const result = await artifactData(idArg, action, callArgs, undefined, undefined, viewer)
  const outDirRaw = str(args, 'out_dir').trim()
  if (outDirRaw && (action === 'get' || action === 'list' || action === 'query')) {
    let metaDocs: Record<string, { version?: number; updated?: number }> = {}
    try {
      const metaRes = await artifactData(idArg, 'meta', {})
      metaDocs =
        (metaRes as { docs?: Record<string, { version?: number; updated?: number }> }).docs ?? {}
    } catch {
      metaDocs = {}
    }
    const outDoc = (path: string, row: unknown) => {
      const rec =
        row && typeof row === 'object' && !Array.isArray(row)
          ? (row as Record<string, unknown>)
          : {}
      const { id: rowId, ...data } = rec
      const m = metaDocs[path] ?? {}
      const version = Number(m.version ?? 0)
      return {
        path,
        id: String(rowId ?? path.split('/').pop() ?? ''),
        data,
        version,
        ...(typeof m.updated === 'number' && m.updated > 0
          ? { updated: new Date(m.updated).toISOString() }
          : {}),
      }
    }
    if (action === 'get') {
      const docPath = str(callArgs, 'path')
        .trim()
        .replace(/^\/+|\/+$/g, '')
      if (docPath) {
        const outDir = resolveArtifactOutDir(outDirRaw, caller.dir)
        const baked = outDoc(docPath, result)
        const written = writeOutDataDocs(outDir, [{ path: docPath, doc: baked }])
        const outResult = { written, version: baked.version }
        return textResult(JSON.stringify(outResult, null, 2), outResult)
      }
    } else if (action === 'list') {
      const p = str(callArgs, 'path')
        .trim()
        .replace(/^\/+|\/+$/g, '')
      const rows =
        p && result && typeof result === 'object'
          ? ((result as { documents?: unknown }).documents as unknown[] | undefined)
          : undefined
      if (p && Array.isArray(rows)) {
        const outDir = resolveArtifactOutDir(outDirRaw, caller.dir)
        const docs = rows.map((row) => {
          const id = String((row as { id?: unknown }).id ?? '')
          return { path: `${p}/${id}`, doc: outDoc(`${p}/${id}`, row) }
        })
        const written = writeOutDataDocs(outDir, docs)
        const outResult: Record<string, unknown> = { count: written.length, written }
        const next = (result as { next_cursor?: unknown }).next_cursor
        if (typeof next === 'string' && next) outResult.next_cursor = next
        return textResult(JSON.stringify(outResult, null, 2), outResult)
      }
    } else if (action === 'query') {
      const p = str(callArgs, 'path')
        .trim()
        .replace(/^\/+|\/+$/g, '')
      if (p && Array.isArray(result)) {
        const outDir = resolveArtifactOutDir(outDirRaw, caller.dir)
        const docs = result.map((row) => {
          const id = String((row as { id?: unknown }).id ?? '')
          return { path: `${p}/${id}`, doc: outDoc(`${p}/${id}`, row) }
        })
        const written = writeOutDataDocs(outDir, docs)
        const outResult: Record<string, unknown> = { count: written.length, written }
        return textResult(JSON.stringify(outResult, null, 2), outResult)
      }
    }
  }
  const isList = Array.isArray(result)
  return textResult(
    JSON.stringify(result, null, 2),
    isList ? { action, result } : { action, result: result as Record<string, unknown> },
  )
}

async function runEndpoints(args: Record<string, unknown>) {
  const idArg = str(args, 'id')
  const action = str(args, 'action').trim()
  const ref = refOf(idArg)
  const wanted = optInt(args, 'version') ?? ref.version
  const r = await readArtifact(idArg, wanted ? { version: wanted } : {})
  const id = r.artifact.id
  const version = r.version.n
  if (action === 'get_endpoints') {
    const cfg = endpointConfigOfVersion(r.version)
    const spec = {
      openapi: cfg.openapi,
      info: cfg.info,
      paths: cfg.paths,
      ...(cfg.entry ? { entry: cfg.entry } : {}),
      ...(cfg.schedules?.length ? { schedules: cfg.schedules } : {}),
    }
    return textResult(JSON.stringify(spec, null, 2), { id, version, ...spec })
  }
  if (action === 'call_endpoint') {
    const query =
      args.query && typeof args.query === 'object' && !Array.isArray(args.query)
        ? (args.query as Record<string, string>)
        : undefined
    const headers =
      args.headers && typeof args.headers === 'object' && !Array.isArray(args.headers)
        ? (args.headers as Record<string, string>)
        : undefined
    const formFields =
      args.form_fields && typeof args.form_fields === 'object' && !Array.isArray(args.form_fields)
        ? (args.form_fields as Record<string, string>)
        : undefined
    const formFiles = Array.isArray(args.form_files)
      ? (args.form_files as Array<Record<string, unknown>>).map((f) => ({
          name: String(f?.name ?? ''),
          ...(typeof f?.filename === 'string' ? { filename: f.filename } : {}),
          ...(typeof f?.contentType === 'string' ? { contentType: f.contentType } : {}),
          dataBase64: String(f?.data_base64 ?? f?.dataBase64 ?? ''),
        }))
      : undefined
    const res = await invokeArtifactEndpoint(id, version, {
      method: args.method !== undefined ? str(args, 'method') : 'GET',
      path: str(args, 'path'),
      ...(query !== undefined ? { query } : {}),
      ...(headers !== undefined ? { headers } : {}),
      ...(args.body !== undefined ? { body: args.body } : {}),
      ...(typeof args.body_base64 === 'string' ? { bodyBase64: args.body_base64 } : {}),
      ...(formFields !== undefined ? { formFields } : {}),
      ...(formFiles !== undefined ? { formFiles } : {}),
    })
    return textResult(JSON.stringify(res, null, 2), {
      id,
      version,
      status: res.status,
      ...(res.headers ? { headers: res.headers } : {}),
      body: res.body,
      ...(res.bodyBase64 !== undefined ? { bodyBase64: res.bodyBase64 } : {}),
      ...(res.isBase64 ? { isBase64: true } : {}),
      ...(res.chunks !== undefined ? { chunks: res.chunks } : {}),
    })
  }
  if (action === 'run_script') {
    const out = await runEndpointScript(id, version, str(args, 'code'), args.args)
    const text = JSON.stringify(out, null, 2)
    return textResult(text, { id, version, ...out }, Boolean(out.error))
  }
  if (action === 'list_env') {
    const keys = await endpointEnvKeys(id)
    const out = { id, keys }
    return textResult(JSON.stringify(out, null, 2), out)
  }
  if (action === 'set_env') {
    if (!args.env || typeof args.env !== 'object' || Array.isArray(args.env)) {
      throw new ArtifactError('invalid_argument', 'set_env requires env object')
    }
    const keys = await setEndpointEnv(id, args.env as Record<string, unknown>)
    const out = { id, keys }
    return textResult(JSON.stringify(out, null, 2), out)
  }
  if (action === 'delete_env') {
    const key = str(args, 'key').trim()
    if (!key) throw new ArtifactError('invalid_argument', 'delete_env requires key')
    const deleted = await deleteEndpointEnv(id, key)
    const out = { id, key, deleted }
    return textResult(JSON.stringify(out, null, 2), out)
  }
  if (action === 'list_schedules') {
    let schedules: ReturnType<typeof parseEndpointsConfig>['schedules'] = []
    const raw = r.version.capabilities?.endpoints
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      try {
        schedules = parseEndpointsConfig(raw).schedules ?? []
      } catch {
        schedules = []
      }
    }
    const recentRuns = await listEndpointScheduleLogs(id)
    const out = { id, schedules, recentRuns }
    return textResult(JSON.stringify(out, null, 2), out)
  }
  if (action === 'run_schedule') {
    const name = str(args, 'schedule').trim()
    if (!name) throw new ArtifactError('invalid_argument', 'run_schedule requires schedule name')
    const { run, response } = await runEndpointSchedule(id, version, name)
    const out = { run, ...(response ? { response } : {}) }
    return textResult(JSON.stringify(out, null, 2), out)
  }
  throw new ArtifactError(
    'bad_action',
    `artifact_endpoints action must be one of get_endpoints, call_endpoint, run_script, list_env, set_env, delete_env, list_schedules, run_schedule`,
  )
}

async function runShare(args: Record<string, unknown>, caller: ArtifactsCaller = {}) {
  let act = str(args, 'action').trim().toLowerCase()
  if (args.stop === true && !act) act = 'unshare'
  if (!act) act = 'share'
  if (act === 'share_site' || act === 'set_share_site') {
    if (callerUserIdOf(caller)) {
      throw new ArtifactError('forbidden', 'share_site is an administrator setting')
    }
    if (act === 'set_share_site') {
      const saved = await SetShareSite(str(args, 'site'))
      const effective = EffectiveShareSite()
      return textResult(
        saved
          ? `Share site saved: ${saved}${effective !== saved ? ` (current effective base is ${effective})` : ''}`
          : `Share site cleared; current effective base is ${effective}.`,
        {
          site: effective,
          configured: saved,
          envOverride: Boolean(String(process.env.MAGPIE_SHARE_SITE ?? '').trim()),
        },
      )
    }
    const site = EffectiveShareSite()
    const configured = ConfiguredShareSite()
    const out = {
      site,
      configured,
      envOverride: Boolean(String(process.env.MAGPIE_SHARE_SITE ?? '').trim()),
    }
    return textResult(`Share site: ${site}`, out)
  }
  if (act === 'import') {
    const urlArg = str(args, 'url').trim()
    if (!urlArg) throw new ArtifactError('bad_request', 'import requires url')
    const invite = str(args, 'invite_token').trim()
    const importUid = callerUserIdOf(caller)
    const imported = await importSharedArtifact(
      urlArg,
      invite,
      caller.agent,
      process.env,
      fetch,
      importUid ? { userId: importUid } : {},
    )
    const link = artifactPageUrl(imported.meta.id, 0)
    const out = {
      imported: true,
      id: imported.meta.id,
      title: imported.meta.title,
      version: imported.version,
      url: link,
    }
    return textResult(
      `Imported "${imported.meta.title}" locally: ${link}\nid: ${imported.meta.id}, version ${imported.version}.`,
      out,
    )
  }
  if (
    act !== 'share' &&
    act !== 'unshare' &&
    act !== 'access' &&
    act !== 'set_access' &&
    act !== 'revoke_link' &&
    act !== 'invite_link' &&
    act !== 'owner_link'
  ) {
    throw new ArtifactError('bad_action', `unknown share action ${JSON.stringify(act)}`)
  }
  const ref = refOf(str(args, 'id'))
  await assertMcpArtifactAccess(ref.id, caller)
  if (ref.version) {
    throw new ArtifactError(
      'bad_request',
      `sharing takes the whole artifact, its newest version and each one after: give ${ref.id} without @${ref.version}`,
    )
  }
  if (act === 'unshare') {
    const expectSeq =
      typeof args.comments === 'number' && Number.isInteger(args.comments) && args.comments >= 0
        ? args.comments
        : undefined
    const result = await unshareArtifact(
      ref.id,
      undefined,
      expectSeq === undefined ? {} : { expectedCommentsSeq: expectSeq },
    )
    if (!result.removed) {
      const out = { shared: false, id: ref.id }
      return textResult(`"${ref.id}" isn't shared.`, out)
    }
    const out = { shared: false, id: ref.id, url: result.previous?.url ?? '' }
    return textResult(
      `"${ref.id}" isn't shared any more: ${result.previous?.url ?? ''} no longer opens.`,
      out,
    )
  }
  if (act === 'access') {
    const state = await getShareAccess(ref.id)
    const out = { id: ref.id, ...state }
    return textResult(JSON.stringify(state, null, 2), out)
  }
  if (act === 'set_access') {
    const patch = {
      ...(str(args, 'access').trim() ? { access: str(args, 'access').trim() } : {}),
      ...(str(args, 'default_role').trim()
        ? { defaultRole: str(args, 'default_role').trim() }
        : {}),
      ...(str(args, 'invite_email').trim()
        ? { inviteEmail: str(args, 'invite_email').trim() }
        : {}),
      ...(str(args, 'invite_visitor').trim()
        ? { inviteVisitor: str(args, 'invite_visitor').trim() }
        : {}),
      ...(str(args, 'deny_visitor').trim()
        ? { denyVisitor: str(args, 'deny_visitor').trim() }
        : {}),
      ...(str(args, 'request_id').trim()
        ? { decideRequestId: str(args, 'request_id').trim() }
        : {}),
      ...(str(args, 'decision').trim() ? { decision: str(args, 'decision').trim() } : {}),
      ...(str(args, 'invite_role').trim() ? { inviteRole: str(args, 'invite_role').trim() } : {}),
      ...(str(args, 'remove').trim() ? { remove: str(args, 'remove').trim() } : {}),
      ...(typeof args.comments === 'boolean' ? { comments: args.comments } : {}),
    }
    const state = await setShareAccess(ref.id, patch)
    const out = { id: ref.id, ...state }
    return textResult(JSON.stringify(state, null, 2), out)
  }
  if (act === 'revoke_link') {
    const linkId = str(args, 'link_id').trim() || str(args, 'invite_token').trim()
    if (!linkId) {
      return textResult(
        'revoke_link needs link_id (or invite_token).',
        {
          code: 'bad_request',
        },
        true,
      )
    }
    const result = await revokeShareInviteLink(ref.id, linkId)
    const out = { id: ref.id, revoked: result.revoked }
    return textResult(
      result.revoked
        ? `Revoked invite link "${linkId}" for "${ref.id}".`
        : `No active invite link "${linkId}" on "${ref.id}".`,
      out,
    )
  }
  if (act === 'owner_link') {
    const link = await createShareOwnerLink(ref.id)
    const out = { id: ref.id, ...link }
    return textResult(JSON.stringify(link, null, 2), out)
  }
  if (act === 'invite_link') {
    const role = str(args, 'invite_role').trim() || str(args, 'default_role').trim()
    const maxUses = optInt(args, 'max_uses')
    const ttlHours = optInt(args, 'ttl_hours')
    const link = await createShareInviteLink(ref.id, {
      ...(role ? { role } : {}),
      ...(maxUses !== undefined ? { maxUses } : {}),
      ...(ttlHours !== undefined ? { ttlHours } : {}),
    })
    const out = { id: ref.id, ...link }
    return textResult(JSON.stringify(link, null, 2), out)
  }
  if (args.comments !== undefined && typeof args.comments !== 'boolean') {
    throw new ArtifactError('bad_request', 'comments must be true or false when sharing')
  }
  const old = await sharedArtifact(ref.id)
  const sh = await shareArtifactLatest(
    ref.id,
    undefined,
    undefined,
    typeof args.comments === 'boolean' ? { comments: args.comments } : {},
  )
  const out = {
    shared: true,
    id: ref.id,
    shareId: sh.id,
    url: sh.url,
    version: sh.version,
    comments: shareCommentsOn(sh),
  }
  const text =
    old !== null
      ? `"${ref.id}" was shared already; its link, ${sh.url}, shows version ${sh.version}. Give the user the link.`
      : `Shared "${ref.id}": anyone with its link, ${sh.url}, opens version ${sh.version}, and each version published after shows there too. Give the user the link.`
  return textResult(text, out)
}

async function runDelete(args: Record<string, unknown>, caller: ArtifactsCaller = {}) {
  const targets = parseAssetIds(args)
  if (targets.length > 0) {
    const ref = refOf(str(args, 'id'))
    await assertMcpArtifactAccess(ref.id, caller)
    const deleted: string[] = []
    const missing: string[] = []
    for (const raw of targets) {
      const aid = artifactAssetRefId(raw)
      const r = await deleteArtifactAsset(ref.id, aid)
      if (r.deleted) deleted.push(aid)
      else missing.push(aid)
    }
    const result: Record<string, unknown> = { id: ref.id, deleted }
    if (missing.length > 0) result.not_found = missing
    return textResult(JSON.stringify(result, null, 2), result)
  }
  const deleteId = str(args, 'id')
  await assertMcpArtifactAccess(refOf(deleteId).id, caller)
  const meta = await deleteArtifact(deleteId)
  return textResult(
    `Deleted artifact ${meta.id} ("${meta.title}") with all ${meta.versions.length} version${meta.versions.length === 1 ? '' : 's'}.`,
    {
      deleted: true,
      id: meta.id,
      title: meta.title,
      versions: meta.versions.length,
    },
  )
}

export function buildMagpieArtifactsMcpDispatchConfig(
  getCaller: () => ArtifactsCaller = () => ({}),
): StreamableMcpDispatchConfig {
  return {
    tools: ARTIFACTS_MCP_TOOLS,
    buildInitializeResult: (params) => {
      const p = isMcpRecord(params) ? params : {}
      return {
        protocolVersion: negotiateMcpProtocolVersion(p.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: ARTIFACTS_MCP_SERVER_NAME,
          title: ARTIFACTS_MCP_SERVER_TITLE,
          version: ARTIFACTS_MCP_SERVER_VERSION,
        },
        instructions:
          'Every HTML page, chart, tool, game or app you make for the user goes to publish_artifact: a private page kept on this computer with every version, opened in their browser. Pass file_path, html, optional files and capabilities; pass id to update at the same address and version to refuse overwriting a newer one. Read artifact_guide before a page uses a capability; never hard-code page data you can seed with artifact_data.',
      }
    },
    runTool: async (name, args) => callArtifactsMcpTool(name, args, getCaller()),
  }
}

export function buildMagpieArtifactsMcpServerCard(): Record<string, unknown> {
  return {
    name: ARTIFACTS_MCP_SERVER_NAME,
    title: ARTIFACTS_MCP_SERVER_TITLE,
    version: ARTIFACTS_MCP_SERVER_VERSION,
    description:
      'IHUI AI 本机 Artifacts MCP：发布、读取、列出、打开、管理数据与删除保存在本机的 HTML 产物页面（每版留存，沙箱地址打开）。',
    protocol: 'MCP Streamable HTTP（JSON-RPC 2.0，单响应 application/json）',
    transport: { type: 'streamable-http', method: 'POST', endpoint: ARTIFACTS_MCP_ENDPOINT },
    auth: '仅本机回环请求；Authorization: Bearer <完整权限网关 API Key> + X-Api-Secret',
    tools: ARTIFACTS_MCP_TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: t.description,
    })),
  }
}

/** 供路由读取的上传上限常量（96 MiB JSON 请求体）。 */
export const ARTIFACTS_MCP_BODY_LIMIT = 96 << 20
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
