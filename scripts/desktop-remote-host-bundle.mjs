// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 把优化后的 Python 被控端连同可搬运的 Python 运行时一起打进桌面端安装包
 * （resource_dir/remote-host）：普通用户安装并登录桌面端后，自动待命直接跑这套
 * 经过高负载压测的 60fps 被控端，而不是只有仓库里的独立脚本能用。
 *
 * 用法：node scripts/desktop-remote-host-bundle.mjs [--check]
 *   --check 只校验产物是否就位，不重建；供构建/守门复用。
 *   IHUI_BUNDLE_PYTHON 可显式指定构建用 Python 3.12（缺省 py -3.12）。
 *   IHUI_SKIP_REMOTE_HOST_BUNDLE=1 跳过重建，沿用已有产物。
 *
 * 产物目录 apps/desktop/src-tauri/bundle-remote-host 不入库（与 bundle-node 同规），
 * 由 tauri.conf.json 的 beforeBuildCommand 每次构建前按内容摘要幂等重建。
 */

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(root, 'apps', 'desktop', 'remote-host')
const dstDir = path.join(root, 'apps', 'desktop', 'src-tauri', 'bundle-remote-host')
const reqFile = path.join(srcDir, 'requirements-bundle.txt')
const checkOnly = process.argv.includes('--check')
const isWindows = process.platform === 'win32'
const ENTRY_FILES = ['host.py', 'power.py', 'cred_store.py', 'heartbeat_bus.py', 'ocr_worker.py']
const FONT_FILES = ['HarmonyOS_Sans_SC.ttf', 'HarmonyOS_Sans_SC_Bold.ttf', 'HarmonyOS_Sans_SC_Medium.ttf', 'HarmonyOS_Sans_SC_Light.ttf']
const fontSourceDir = path.join(root, 'apps', 'web', 'public', 'fonts')
const OCR_MODELS = [
  {
    name: 'PP-OCRv6_det_small.onnx',
    url: 'https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv6/det/PP-OCRv6_det_small.onnx',
    sha256: '090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f',
  },
  {
    name: 'PP-OCRv6_rec_small.onnx',
    url: 'https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv6/rec/PP-OCRv6_rec_small.onnx',
    sha256: '6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884',
  },
  {
    name: 'ch_ppocr_mobile_v2.0_cls_mobile.onnx',
    url: 'https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv4/cls/ch_ppocr_mobile_v2.0_cls_mobile.onnx',
    sha256: 'e47acedf663230f8863ff1ab0e64dd2d82b838fceb5957146dab185a89d6215c',
  },
]

const MARKER = '.bundle-version'

function fail(msg) {
  console.error(`[remote-host-bundle] ❌ ${msg}`)
  process.exit(1)
}

function log(msg) {
  console.log(`[remote-host-bundle] ${msg}`)
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function findPython() {
  const candidates = []
  if (process.env.IHUI_BUNDLE_PYTHON)
    candidates.push({ cmd: process.env.IHUI_BUNDLE_PYTHON, args: [] })
  if (isWindows) candidates.push({ cmd: 'py', args: ['-3.12'] })
  candidates.push({ cmd: isWindows ? 'python' : 'python3', args: [] })
  const query = [
    '-c',
    'import json,sys; print(json.dumps({"version": "%d.%d.%d" % sys.version_info[:3], "base": sys.base_prefix, "exe": sys.executable}))',
  ]
  for (const cand of candidates) {
    const res = spawnSync(cand.cmd, [...cand.args, ...query], {
      encoding: 'utf8',
      windowsHide: true,
    })
    if (res.status !== 0) continue
    try {
      const info = JSON.parse(
        String(res.stdout || '')
          .trim()
          .split(/\r?\n/)
          .pop(),
      )
      if (String(info.version).startsWith('3.12.')) {
        return { ...cand, ...info }
      }
    } catch {
      // 尝试下一个候选
    }
  }
  return null
}

function sourceDigest() {
  const h = createHash('sha256')
  for (const name of [...ENTRY_FILES, 'requirements-bundle.txt']) {
    h.update(name)
    h.update(fs.readFileSync(path.join(srcDir, name)))
  }
  for (const name of FONT_FILES) {
    h.update(name)
    h.update(fs.readFileSync(path.join(fontSourceDir, name)))
  }
  h.update(JSON.stringify(OCR_MODELS))
  h.update('bundle-format-v4')
  return h.digest('hex')
}

function assertBundle() {
  const py = path.join(dstDir, 'python.exe')
  for (const name of ['python.exe', ...ENTRY_FILES]) {
    if (!fs.existsSync(path.join(dstDir, name))) {
      fail(`内置被控端产物不完整，缺 ${name}：${dstDir}`)
    }
  }
  for (const name of FONT_FILES) {
    if (!fs.existsSync(path.join(dstDir, 'fonts', name))) {
      fail(`内置被控端隐私屏字体不完整，缺 fonts/${name}：${dstDir}`)
    }
  }
  for (const spec of OCR_MODELS) {
    if (!fs.existsSync(path.join(dstDir, 'ocr_models', spec.name))) {
      fail(`内置 OCR 模型不完整，缺 ${spec.name}：${dstDir}`)
    }
  }
  if (!fs.existsSync(py)) fail(`内置被控端缺 Python 运行时：${py}`)
  let size = 0
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name)
      if (ent.isDirectory()) walk(p)
      else if (ent.isFile()) size += fs.statSync(p).size
    }
  }
  walk(dstDir)
  return size
}

function copyFiltered(src, dst, excludedDirs = new Set()) {
  const skip = (p) => {
    const base = path.basename(p).toLowerCase()
    if (base === '__pycache__' || base.endsWith('.pdb')) return true
    const rel = path.relative(src, p).replace(/\\/g, '/')
    const top = rel.split('/')[0]
    return excludedDirs.has(top) || excludedDirs.has(rel)
  }
  fs.cpSync(src, dst, {
    recursive: true,
    dereference: false,
    filter: (p) => !skip(p),
  })
}

function prunePycache(dir) {
  if (!fs.existsSync(dir)) return
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) {
      if (ent.name === '__pycache__') fs.rmSync(p, { recursive: true, force: true })
      else prunePycache(p)
    }
  }
}

function copyRuntime(pyInfo) {
  const base = pyInfo.base
  ensureDir(dstDir)
  for (const ent of fs.readdirSync(base, { withFileTypes: true })) {
    if (!ent.isFile()) continue
    if (
      !/^(python|pythonw|python3\d*)\.(exe|dll)$/i.test(ent.name) &&
      !/^vcruntime.*\.dll$/i.test(ent.name) &&
      !/^LICENSE\.txt$/i.test(ent.name)
    ) {
      continue
    }
    fs.copyFileSync(path.join(base, ent.name), path.join(dstDir, ent.name))
  }
  const dlls = path.join(base, 'DLLs')
  if (fs.existsSync(dlls)) copyFiltered(dlls, path.join(dstDir, 'DLLs'))
  const tcl = path.join(base, 'tcl')
  if (fs.existsSync(tcl)) copyFiltered(tcl, path.join(dstDir, 'tcl'))
  const lib = path.join(base, 'Lib')
  if (!fs.existsSync(lib)) fail(`构建用 Python 缺标准库目录：${lib}`)
  copyFiltered(
    lib,
    path.join(dstDir, 'Lib'),
    new Set([
      'site-packages',
      'test',
      'idlelib',
      'turtledemo',
      'ensurepip',
      'lib2to3',
      'pydoc_data',
    ]),
  )
  ensureDir(path.join(dstDir, 'Lib', 'site-packages'))
}

function installDeps(pyInfo) {
  const site = path.join(dstDir, 'Lib', 'site-packages')
  const pipArgs = [
    ...pyInfo.args,
    '-m',
    'pip',
    'install',
    '--target',
    site,
    '--no-compile',
    '--disable-pip-version-check',
    '--no-warn-script-location',
    '--only-binary=:all:',
    '-r',
    reqFile,
  ]
  log(`安装被控端依赖 → ${site}`)
  const res = spawnSync(pyInfo.cmd, pipArgs, { cwd: root, stdio: 'inherit', windowsHide: true })
  if (res.status !== 0) fail(`依赖安装失败（exit ${res.status}）`)
  prunePycache(site)
  // 被控端只用 cv2 做缩放/转色/画光标，不跑 OpenCV VideoCapture；其 FFmpeg 视频 IO
  // 动态库占约 39MB，确认移除后 cv2 导入与 cvtColor 正常，安装包不携带无用体积。
  const cv2Dir = path.join(site, 'cv2')
  if (fs.existsSync(cv2Dir)) {
    for (const ent of fs.readdirSync(cv2Dir)) {
      if (/^opencv_videoio_ffmpeg.*\.dll$/i.test(ent)) {
        fs.rmSync(path.join(cv2Dir, ent), { force: true })
      }
    }
  }
}

function sha256File(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

async function ensureOcrModels() {
  const modelDir = path.join(dstDir, 'ocr_models')
  ensureDir(modelDir)
  for (const spec of OCR_MODELS) {
    const dest = path.join(modelDir, spec.name)
    if (fs.existsSync(dest) && sha256File(dest) === spec.sha256) {
      log(`OCR 模型已就绪：${spec.name}`)
      continue
    }
    log(`下载 OCR 模型：${spec.name}`)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 180000)
    try {
      const res = await fetch(spec.url, { redirect: 'follow', signal: controller.signal })
      if (!res.ok) fail(`下载 OCR 模型失败 ${spec.name}：HTTP ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      const actual = createHash('sha256').update(buf).digest('hex')
      if (actual !== spec.sha256) {
        fail(`OCR 模型摘要不匹配 ${spec.name}：期望 ${spec.sha256}，实际 ${actual}`)
      }
      fs.writeFileSync(dest, buf)
    } finally {
      clearTimeout(timer)
    }
  }
}

function smokeTest() {
  const py = path.join(dstDir, 'python.exe')
  const code = [
    'import sys, ssl, ctypes, tkinter',
    'import numpy, cv2, av, aiortc, websockets, mss, psutil',
    'import cred_store, power, heartbeat_bus, onnxruntime',
    'import rapidocr',
    'from pathlib import Path; from PIL import ImageFont; [ImageFont.truetype(str(Path("fonts")/n), 38) for n in ("HarmonyOS_Sans_SC.ttf", "HarmonyOS_Sans_SC_Bold.ttf", "HarmonyOS_Sans_SC_Medium.ttf", "HarmonyOS_Sans_SC_Light.ttf")]',
    'print("bundle-python-ok", sys.version.split()[0], cv2.__version__, onnxruntime.__version__, rapidocr.__file__)',
  ].join('; ')
  const res = spawnSync(py, ['-c', code], {
    cwd: dstDir,
    encoding: 'utf8',
    windowsHide: true,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  if (res.status !== 0) {
    fail(
      `内置 Python 冒烟失败（exit ${res.status}）：${(res.stderr || res.stdout || '').slice(-800)}`,
    )
  }
  log(`内置 Python 冒烟通过：${String(res.stdout || '').trim()}`)
}

// 非 Windows 桌面端不跑 Python 被控端，只放占位目录满足 Tauri 资源映射。
if (!isWindows) {
  ensureDir(dstDir)
  fs.writeFileSync(path.join(dstDir, '.keep'), 'remote-host bundle is Windows-only\n')
  log('非 Windows 平台跳过内置被控端构建（保留占位目录）')
  process.exit(0)
}

const digest = sourceDigest()

if (checkOnly) {
  const marker = path.join(dstDir, MARKER)
  if (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8').trim() !== digest) {
    fail(
      `内置被控端产物不存在或已过期：${dstDir}（重建：node scripts/desktop-remote-host-bundle.mjs）`,
    )
  }
  const size = assertBundle()
  log(`产物就位：${(size / 1024 / 1024).toFixed(1)} MiB，摘要 ${digest.slice(0, 12)}`)
  process.exit(0)
}

if (process.env.IHUI_SKIP_REMOTE_HOST_BUNDLE === '1') {
  log('已按 IHUI_SKIP_REMOTE_HOST_BUNDLE=1 跳过重建，沿用已有产物')
  process.exit(0)
}

const markerPath = path.join(dstDir, MARKER)
if (fs.existsSync(markerPath) && fs.readFileSync(markerPath, 'utf8').trim() === digest) {
  try {
    const size = assertBundle()
    log(`产物已是最新（${(size / 1024 / 1024).toFixed(1)} MiB），跳过重建`)
    process.exit(0)
  } catch {
    // 产物不完整，继续重建
  }
}

const pyInfo = findPython()
if (!pyInfo) fail('找不到 Python 3.12（可用 IHUI_BUNDLE_PYTHON 指定 python.exe）')
log(`构建用 Python ${pyInfo.version} ← ${pyInfo.exe}`)
if (pyInfo.base.toLowerCase().includes('sandbox_runtime')) {
  fail(`拒绝使用 agent 沙箱内的 Python（不可分发）：${pyInfo.exe}`)
}

fs.rmSync(dstDir, { recursive: true, force: true })
ensureDir(dstDir)
copyRuntime(pyInfo)
installDeps(pyInfo)
for (const name of ENTRY_FILES) {
  fs.copyFileSync(path.join(srcDir, name), path.join(dstDir, name))
}
ensureDir(path.join(dstDir, 'fonts'))
for (const name of FONT_FILES) {
  fs.copyFileSync(path.join(fontSourceDir, name), path.join(dstDir, 'fonts', name))
}
await ensureOcrModels()
smokeTest()
fs.writeFileSync(markerPath, `${digest}\n`, 'utf8')
const size = assertBundle()
log(`构建完成：${(size / 1024 / 1024).toFixed(1)} MiB → ${dstDir}`)
