/**
 * Artifacts 离线捆绑库与字体（对齐上游 internal/artifact/libs.go，2026-12-23 第 368 批）。
 *
 * 制品页零外网依赖即可渲染 Chart.js / Grid.js / Mermaid / Markdown 与离线字体：
 * - 捆绑资产放在 ./relay-magpie-artifacts-libs/，*.gz 首次读取解压后缓存；
 * - marked.js 追加 third-party/marked_safe.js 防他人 Markdown 注入；
 * - 用户可在 <artifactsDir>/_libs/ 放置同名文件覆盖（优先级高于捆绑资产）；
 * - /a/_libs/manifest.json 汇总库清单，本地覆盖文件只对本机程序（无 Origin）可见。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { ARTIFACT_MAX_PAGE, artifactsDir } from './relay-magpie-artifacts.js'

export const ARTIFACT_LIBS_PATH = '/a/_libs/'

const BUNDLED_DIR = fileURLToPath(new URL('./relay-magpie-artifacts-libs/', import.meta.url))
const MARKED_SAFE_PATH = fileURLToPath(
  new URL('./relay-magpie-artifacts-libs/third-party/marked_safe.js', import.meta.url),
)

export interface ArtifactLibEntry {
  name: string
  url: string
  contentType: string
  size: number
  source: 'bundled' | 'local'
  version?: string
  global?: string
  description?: string
}

const BUNDLED_META: Record<string, { version: string; global?: string; description?: string }> = {
  'chart.js': {
    version: '4.5.0',
    global: 'Chart / MagpieChart',
    description:
      'Full Chart.js 4.5.0 UMD (bar, line, pie, doughnut, radar, polarArea, scatter, bubble)',
  },
  'grid.js': {
    version: '5.0.2',
    global: 'gridjs / MagpieGrid',
    description: 'Full Grid.js 5.0.2 UMD plus MagpieGrid sortable/filterable CSV table wrapper',
  },
  'grid.css': {
    version: '5.0.2',
    description: 'Grid.js 5.0.2 mermaid theme stylesheet',
  },
  'mermaid.js': {
    version: '11.17.2',
    global: 'mermaid / MagpieMermaid',
    description:
      'Full Mermaid 11.17.2 diagram renderer (flowchart, sequence, gantt, class, state, ER, mindmap, timeline)',
  },
  'marked.js': {
    version: '15.0.12',
    global: 'marked / MagpieMarked',
    description:
      'Full Marked 15.0.12 GFM Markdown parser, safe for text from others: raw HTML comes out as text (bare tags such as <br> aside), a javascript: link as its text',
  },
  'fonts.css': {
    version: '1.0',
    description: 'Offline @font-face declarations for Inter, DM Sans, and Space Grotesk',
  },
  'inter.woff2': { version: '4.0', description: 'Inter variable webfont (SIL OFL 1.1)' },
  'dm-sans.woff2': { version: '4.0', description: 'DM Sans variable webfont (SIL OFL 1.1)' },
  'space-grotesk.woff2': {
    version: '2.0',
    description: 'Space Grotesk variable webfont (SIL OFL 1.1)',
  },
  'react.js': {
    version: '19.2.8',
    global: 'React',
    description: 'React 19.2.8 production browser build (offline React runtime)',
  },
  'react-dom.js': {
    version: '19.2.8',
    global: 'ReactDOM',
    description: 'ReactDOM 19.2.8 client runtime (createRoot, createPortal, flushSync)',
  },
  'lucide.js': {
    version: '1.37.0',
    global: 'LucideReact',
    description: 'Lucide React 1.37.0 icon set as a browser global',
  },
  'tailwind.js': {
    version: '4.3.5',
    description: 'Tailwind CSS browser runtime (offline utility class compiler)',
  },
  'sucrase.js': {
    version: '3.35.0',
    global: 'Sucrase',
    description: 'Sucrase 3.35.0 browser build for in-page JSX/TSX compilation',
  },
  'd3.js': {
    version: '7.9.0',
    global: 'd3',
    description: 'D3.js 7.9.0 full UMD build (data visualization)',
  },
  'three.js': {
    version: '0.170.0',
    global: 'THREE',
    description: 'Three.js r170 WebGL 3D library as a browser global',
  },
  'katex.js': {
    version: '0.16.21',
    global: 'katex',
    description: 'KaTeX 0.16.21 math typesetting library as a browser global',
  },
  'katex.css': {
    version: '0.16.21',
    description: 'KaTeX 0.16.21 stylesheet with flattened offline woff2 font URLs',
  },
  'recharts.js': {
    version: '3.11.3',
    global: 'Recharts',
    description: 'Recharts 3.11.3 UMD build plus bundled react-is (React 19 compatible charts)',
  },
  'papaparse.js': {
    version: '5.5.3',
    global: 'Papa',
    description: 'Papaparse 5.5.3 CSV/TSV parser and unparser (global Papa)',
  },
  'lodash.js': {
    version: '4.18.1',
    global: '_',
    description: 'Lodash 4.18.1 full UMD utility build (global _)',
  },
}

/** 虚拟 ESM shim 的全局名与具名导出；实体仍是已有的浏览器全局，不新增第二份库代码。 */
const ESM_SHIMS: Record<string, { global: string; names: readonly string[] }> = {
  'esm-react.mjs': {
    global: 'React',
    names: [
      'useState',
      'useEffect',
      'useLayoutEffect',
      'useMemo',
      'useCallback',
      'useRef',
      'useContext',
      'useReducer',
      'useId',
      'useTransition',
      'useDeferredValue',
      'useSyncExternalStore',
      'useImperativeHandle',
      'useDebugValue',
      'useInsertionEffect',
      'useOptimistic',
      'useActionState',
      'createElement',
      'cloneElement',
      'createContext',
      'createRef',
      'forwardRef',
      'memo',
      'lazy',
      'Suspense',
      'Fragment',
      'StrictMode',
      'Profiler',
      'Children',
      'isValidElement',
      'startTransition',
      'Component',
      'PureComponent',
      'version',
    ],
  },
  'esm-react-dom.mjs': {
    global: 'ReactDOM',
    names: [
      'createRoot',
      'hydrateRoot',
      'createPortal',
      'flushSync',
      'render',
      'unmountComponentAtNode',
      'findDOMNode',
      'version',
      'unstable_batchedUpdates',
    ],
  },
  'esm-recharts.mjs': {
    global: 'Recharts',
    names: [
      'ResponsiveContainer',
      'LineChart',
      'Line',
      'BarChart',
      'Bar',
      'AreaChart',
      'Area',
      'PieChart',
      'Pie',
      'Cell',
      'ScatterChart',
      'Scatter',
      'RadarChart',
      'Radar',
      'RadialBarChart',
      'RadialBar',
      'ComposedChart',
      'Treemap',
      'FunnelChart',
      'Funnel',
      'Sankey',
      'SunburstChart',
      'Tooltip',
      'Legend',
      'XAxis',
      'YAxis',
      'ZAxis',
      'CartesianGrid',
      'PolarGrid',
      'PolarAngleAxis',
      'PolarRadiusAxis',
      'LabelList',
      'Label',
      'ReferenceLine',
      'ReferenceArea',
      'ReferenceDot',
      'Brush',
      'Customized',
      'Surface',
      'Symbols',
      'Text',
      'Layer',
      'Defs',
      'LinearGradient',
      'RadialGradient',
      'Stop',
      'Sector',
      'Trapezoid',
      'ErrorBar',
      'Legend',
      'Tooltip',
      'useIsTooltipActive',
      'useActiveTooltipLabel',
      'useActiveTooltipDataPoints',
      'usePlotArea',
      'useOffset',
      'useChartWidth',
      'useChartHeight',
      'useMargin',
      'useCartesianChartContext',
    ],
  },
  'esm-papaparse.mjs': {
    global: 'Papa',
    names: [
      'parse',
      'unparse',
      'Papa',
      'BAD_DELIMITERS',
      'LocalChunkSize',
      'RemoteChunkSize',
      'DefaultDelimiter',
    ],
  },
  'esm-lodash.mjs': {
    global: '_',
    names: [
      'map',
      'filter',
      'reject',
      'reduce',
      'each',
      'forEach',
      'find',
      'findIndex',
      'findLast',
      'findLastIndex',
      'some',
      'every',
      'includes',
      'sortBy',
      'orderBy',
      'groupBy',
      'keyBy',
      'countBy',
      'partition',
      'uniq',
      'uniqBy',
      'uniqWith',
      'chunk',
      'compact',
      'flatten',
      'flattenDeep',
      'flattenDepth',
      'difference',
      'intersection',
      'union',
      'without',
      'zip',
      'zipObject',
      'fromPairs',
      'toPairs',
      'entries',
      'keys',
      'values',
      'invert',
      'mapValues',
      'mapKeys',
      'pick',
      'omit',
      'get',
      'set',
      'unset',
      'has',
      'hasIn',
      'result',
      'invoke',
      'merge',
      'mergeWith',
      'assign',
      'assignWith',
      'extend',
      'defaults',
      'defaultsDeep',
      'clone',
      'cloneDeep',
      'cloneDeepWith',
      'isEqual',
      'isEqualWith',
      'isMatch',
      'isPlainObject',
      'isEmpty',
      'isArray',
      'isObject',
      'isObjectLike',
      'isFunction',
      'isString',
      'isNumber',
      'isBoolean',
      'isNil',
      'isNull',
      'isUndefined',
      'isFinite',
      'isInteger',
      'isNaN',
      'isDate',
      'isRegExp',
      'isError',
      'isMap',
      'isSet',
      'isSymbol',
      'isBuffer',
      'debounce',
      'throttle',
      'memoize',
      'once',
      'after',
      'before',
      'delay',
      'defer',
      'bind',
      'curry',
      'partial',
      'flow',
      'flowRight',
      'identity',
      'noop',
      'constant',
      'range',
      'random',
      'sum',
      'sumBy',
      'mean',
      'meanBy',
      'max',
      'maxBy',
      'min',
      'minBy',
      'round',
      'floor',
      'ceil',
      'clamp',
      'inRange',
      'camelCase',
      'kebabCase',
      'snakeCase',
      'startCase',
      'lowerCase',
      'upperCase',
      'capitalize',
      'upperFirst',
      'lowerFirst',
      'escape',
      'unescape',
      'escapeRegExp',
      'trim',
      'trimStart',
      'trimEnd',
      'pad',
      'padStart',
      'padEnd',
      'repeat',
      'truncate',
      'template',
      'words',
      'size',
      'head',
      'first',
      'last',
      'nth',
      'take',
      'takeRight',
      'drop',
      'dropRight',
      'slice',
      'remove',
      'pull',
      'pullAll',
      'reverse',
      'fill',
      'concat',
      'join',
      'indexOf',
      'lastIndexOf',
      'sample',
      'sampleSize',
      'shuffle',
      'times',
    ],
  },
  'esm-d3.mjs': {
    global: 'd3',
    names: [
      'select',
      'selectAll',
      'create',
      'creator',
      'local',
      'scaleLinear',
      'scaleBand',
      'scaleOrdinal',
      'scaleTime',
      'scaleLog',
      'scaleSqrt',
      'scaleSequential',
      'scaleQuantize',
      'scaleThreshold',
      'scalePow',
      'scaleSymlog',
      'axisTop',
      'axisRight',
      'axisBottom',
      'axisLeft',
      'line',
      'area',
      'arc',
      'pie',
      'stack',
      'curveLinear',
      'curveMonotoneX',
      'curveBasis',
      'curveStep',
      'curveCardinal',
      'curveCatmullRom',
      'symbol',
      'symbolCircle',
      'symbolSquare',
      'symbolTriangle',
      'symbolDiamond',
      'color',
      'interpolate',
      'interpolateRgb',
      'interpolateNumber',
      'transition',
      'easeCubic',
      'easeLinear',
      'easeQuad',
      'easeSin',
      'forceSimulation',
      'forceManyBody',
      'forceLink',
      'forceCenter',
      'forceCollide',
      'forceX',
      'forceY',
      'zoom',
      'zoomIdentity',
      'drag',
      'brush',
      'brushX',
      'brushY',
      'geoPath',
      'geoMercator',
      'geoNaturalEarth1',
      'geoGraticule',
      'hierarchy',
      'tree',
      'treemap',
      'pack',
      'cluster',
      'stratify',
      'contourDensity',
      'contours',
      'extent',
      'min',
      'max',
      'mean',
      'median',
      'sum',
      'quantile',
      'deviation',
      'variance',
      'bisect',
      'bisector',
      'range',
      'ticks',
      'tickStep',
      'ascending',
      'descending',
      'group',
      'rollup',
      'index',
      'groups',
      'rollups',
      'indexes',
      'format',
      'formatPrefix',
      'timeFormat',
      'timeParse',
      'utcFormat',
      'timeDay',
      'timeWeek',
      'timeMonth',
      'timeYear',
      'csv',
      'json',
      'tsv',
      'text',
      'xml',
      'blob',
      'buffer',
      'dsvFormat',
      'randomUniform',
      'randomNormal',
      'randomInt',
      'dispatch',
      'timer',
      'timeout',
      'interval',
      'now',
      'path',
      'areaRadial',
      'lineRadial',
      'linkHorizontal',
      'linkVertical',
      'linkRadial',
      'ribbon',
      'chord',
      'pointRadial',
      'scaleRadial',
      'scaleDiverging',
      'schemeCategory10',
      'schemeTableau10',
      'version',
    ],
  },
  'esm-three.mjs': {
    global: 'THREE',
    names: [
      'Scene',
      'PerspectiveCamera',
      'OrthographicCamera',
      'WebGLRenderer',
      'WebGL1Renderer',
      'Color',
      'Vector2',
      'Vector3',
      'Vector4',
      'Quaternion',
      'Euler',
      'Matrix3',
      'Matrix4',
      'Box3',
      'Sphere',
      'Plane',
      'Ray',
      'Raycaster',
      'Group',
      'Object3D',
      'Mesh',
      'InstancedMesh',
      'Points',
      'Line',
      'LineSegments',
      'LineLoop',
      'Sprite',
      'Bone',
      'Skeleton',
      'SkinnedMesh',
      'BufferGeometry',
      'BoxGeometry',
      'PlaneGeometry',
      'SphereGeometry',
      'CylinderGeometry',
      'ConeGeometry',
      'TorusGeometry',
      'TorusKnotGeometry',
      'CircleGeometry',
      'RingGeometry',
      'CapsuleGeometry',
      'ExtrudeGeometry',
      'ShapeGeometry',
      'TubeGeometry',
      'EdgesGeometry',
      'BufferAttribute',
      'BufferAttribute',
      'Float32BufferAttribute',
      'Uint16BufferAttribute',
      'Uint32BufferAttribute',
      'Int32BufferAttribute',
      'Material',
      'MeshBasicMaterial',
      'MeshStandardMaterial',
      'MeshPhysicalMaterial',
      'MeshLambertMaterial',
      'MeshPhongMaterial',
      'MeshToonMaterial',
      'MeshNormalMaterial',
      'MeshDepthMaterial',
      'ShaderMaterial',
      'RawShaderMaterial',
      'PointsMaterial',
      'LineBasicMaterial',
      'LineDashedMaterial',
      'SpriteMaterial',
      'Texture',
      'CanvasTexture',
      'DataTexture',
      'CubeTexture',
      'VideoTexture',
      'Loader',
      'TextureLoader',
      'CubeTextureLoader',
      'GLTFLoader',
      'OBJLoader',
      'MTLLoader',
      'FileLoader',
      'ImageLoader',
      'Clock',
      'Timer',
      'AnimationMixer',
      'AnimationClip',
      'KeyframeTrack',
      'VectorKeyframeTrack',
      'QuaternionKeyframeTrack',
      'NumberKeyframeTrack',
      'LoopRepeat',
      'LoopOnce',
      'LoopPingPong',
      'InterpolateLinear',
      'InterpolateSmooth',
      'InterpolateDiscrete',
      'Light',
      'AmbientLight',
      'DirectionalLight',
      'PointLight',
      'SpotLight',
      'HemisphereLight',
      'RectAreaLight',
      'LightProbe',
      'DirectionalLightHelper',
      'GridHelper',
      'AxesHelper',
      'PolarGridHelper',
      'BoxHelper',
      'ArrowHelper',
      'Fog',
      'FogExp2',
      'MathUtils',
      'Shape',
      'Path',
      'Curve',
      'LineCurve',
      'LineCurve3',
      'CatmullRomCurve3',
      'QuadraticBezierCurve',
      'QuadraticBezierCurve3',
      'CubicBezierCurve',
      'CubicBezierCurve3',
      'EllipseCurve',
      'SplineCurve',
      'REVISION',
      'SRGBColorSpace',
      'LinearSRGBColorSpace',
      'LinearFilter',
      'LinearMipmapLinearFilter',
      'NearestFilter',
      'RepeatWrapping',
      'ClampToEdgeWrapping',
      'MirroredRepeatWrapping',
      'DoubleSide',
      'FrontSide',
      'BackSide',
      'AdditiveBlending',
      'NormalBlending',
      'NoToneMapping',
      'ACESFilmicToneMapping',
      'PCFSoftShadowMap',
      'BasicShadowMap',
      'PCFShadowMap',
    ],
  },
  'esm-katex.mjs': {
    global: 'katex',
    names: [
      'render',
      'renderToString',
      'parseTree',
      '__parse',
      '__renderToDomTree',
      '__renderToHTMLTree',
      'version',
    ],
  },
  'esm-lucide-react.mjs': {
    global: 'LucideReact',
    names: [
      'Camera',
      'Home',
      'Search',
      'User',
      'Users',
      'Settings',
      'Heart',
      'Star',
      'Plus',
      'Minus',
      'Check',
      'X',
      'ChevronDown',
      'ChevronRight',
      'ChevronLeft',
      'ChevronUp',
      'ArrowRight',
      'ArrowLeft',
      'ArrowUp',
      'ArrowDown',
      'Download',
      'Upload',
      'Copy',
      'Trash2',
      'Edit',
      'Save',
      'Menu',
      'Sun',
      'Moon',
      'Calendar',
      'Clock',
      'Mail',
      'Phone',
      'MapPin',
      'Image',
      'Video',
      'Play',
      'Pause',
      'Volume2',
      'VolumeX',
      'Mic',
      'MicOff',
      'Send',
      'Share2',
      'Link',
      'ExternalLink',
      'Info',
      'AlertTriangle',
      'AlertCircle',
      'CheckCircle',
      'XCircle',
      'HelpCircle',
      'Filter',
      'Grid',
      'List',
      'Layout',
      'Layers',
      'Database',
      'Code',
      'Terminal',
      'FileText',
      'Folder',
      'FolderOpen',
      'Lock',
      'Unlock',
      'Eye',
      'EyeOff',
      'RefreshCw',
      'RotateCcw',
      'Loader2',
      'MoreHorizontal',
      'MoreVertical',
      'ThumbsUp',
      'ThumbsDown',
      'MessageSquare',
      'Bell',
      'ShoppingCart',
      'CreditCard',
      'DollarSign',
      'TrendingUp',
      'TrendingDown',
      'BarChart3',
      'PieChart',
      'Activity',
      'Zap',
      'Award',
      'Target',
      'Flag',
      'Bookmark',
      'Tag',
      'Hash',
      'Globe',
      'Wifi',
      'Battery',
      'Smartphone',
      'Laptop',
      'Monitor',
      'Printer',
      'Music',
      'Headphones',
      'Film',
      'Palette',
      'Brush',
      'PenTool',
      'Scissors',
      'Crop',
      'Move',
      'Maximize',
      'Minimize',
      'ZoomIn',
      'ZoomOut',
      'Undo',
      'Redo',
      'Bold',
      'Italic',
      'Underline',
      'AlignLeft',
      'AlignCenter',
      'AlignRight',
      'AlignJustify',
    ],
  },
  'esm-chart.mjs': {
    global: 'Chart',
    names: [
      'Chart',
      'register',
      'defaults',
      'helpers',
      'Interaction',
      'BarController',
      'LineController',
      'DoughnutController',
      'PieController',
      'RadarController',
      'ScatterController',
      'BubbleController',
      'PolarAreaController',
      'version',
    ],
  },
  'esm-gridjs.mjs': {
    global: 'gridjs',
    names: ['Grid', 'html', 'createElement', 'Component', 'Plugin', 'PluginPosition', 'Translator'],
  },
  'esm-mermaid.mjs': {
    global: 'mermaid',
    names: [
      'render',
      'parse',
      'initialize',
      'run',
      'contentLoaded',
      'registerLayoutLoader',
      'registerDiagram',
      'version',
    ],
  },
  'esm-marked.mjs': {
    global: 'marked',
    names: [
      'marked',
      'parse',
      'parseInline',
      'lexer',
      'parser',
      'parserFor',
      'use',
      'defaults',
      'getDefaults',
      'applyDefaults',
      'Renderer',
      'Tokenizer',
      'Lexer',
      'Parser',
      'Hooks',
    ],
  },
}

const ESM_IMPORTMAP: Record<string, string> = {
  react: 'esm-react.mjs',
  'react/jsx-runtime': 'esm-react-jsx-runtime.mjs',
  'react/jsx-dev-runtime': 'esm-react-jsx-dev-runtime.mjs',
  'react-dom': 'esm-react-dom.mjs',
  'react-dom/client': 'esm-react-dom.mjs',
  recharts: 'esm-recharts.mjs',
  lodash: 'esm-lodash.mjs',
  'lodash-es': 'esm-lodash.mjs',
  papaparse: 'esm-papaparse.mjs',
  d3: 'esm-d3.mjs',
  three: 'esm-three.mjs',
  katex: 'esm-katex.mjs',
  'lucide-react': 'esm-lucide-react.mjs',
  lucide: 'esm-lucide-react.mjs',
  'chart.js': 'esm-chart.mjs',
  'chart.js/auto': 'esm-chart.mjs',
  gridjs: 'esm-gridjs.mjs',
  mermaid: 'esm-mermaid.mjs',
  marked: 'esm-marked.mjs',
}

function esmShimContent(name: string): string | null {
  if (name === 'esm-react-jsx-runtime.mjs' || name === 'esm-react-jsx-dev-runtime.mjs') {
    return [
      'const R = window.React;',
      "if (!R) throw new Error('React is not loaded; load /a/_libs/react.js first');",
      'export const Fragment = R.Fragment;',
      'export function jsx(type, props, key) {',
      '  const p = props || {};',
      '  const { children, ...rest } = p;',
      '  const next = key === undefined ? rest : Object.assign({}, rest, { key });',
      '  return R.createElement(type, next, children);',
      '}',
      'export const jsxs = jsx;',
      'export const jsxDEV = jsx;',
      'export default { Fragment, jsx, jsxs, jsxDEV };',
    ].join('\n')
  }
  if (name === 'esm-chart.mjs') {
    return [
      'const m = window.Chart;',
      "if (!m) throw new Error('Chart is not loaded; load /a/_libs/chart.js first');",
      'export default m;',
      'export const Chart = m;',
      'export const register = m.register;',
      'export const defaults = m.defaults;',
      'export const helpers = m.helpers;',
      'export const Interaction = m.Interaction;',
      'export const version = m.version;',
    ].join('\n')
  }
  const spec = ESM_SHIMS[name]
  if (!spec) return null
  const lines = [
    `const m = window[${JSON.stringify(spec.global)}];`,
    `if (!m) throw new Error(${JSON.stringify(`${spec.global} is not loaded; load its /a/_libs/ browser bundle first`)});`,
    'export default m;',
  ]
  const seen = new Set<string>()
  for (const n of spec.names) {
    if (seen.has(n)) continue
    seen.add(n)
    lines.push(`export const ${n} = m[${JSON.stringify(n)}];`)
  }
  return lines.join('\n')
}

function artifactImportMap(prefix: string): string {
  // 让 shim 与 JS/CSS 都走调用方前缀；分享页用 /s/<id>/_libs/ 也能直接取到同源离线库。
  const libUrl = (name: string) => `${prefix}${name}`
  const imports: Record<string, string> = {}
  for (const [specifier, file] of Object.entries(ESM_IMPORTMAP)) {
    imports[specifier] = libUrl(file)
  }
  return JSON.stringify({ imports }, null, 2)
}

const decompressed = new Map<string, Buffer>()

/** 库文件名只允许单段、无路径符号、非隐藏；manifest.json 由路由单独生成。 */
export function cleanArtifactLibName(raw: string): string | null {
  const name = String(raw ?? '').trim()
  if (!name || name.length > 128 || /[/\\:\0]/.test(name) || name.startsWith('.') || name === '..')
    return null
  if (basename(name) !== name) return null
  return name
}

export function artifactLibContentType(name: string): string {
  switch (extname(name).toLowerCase()) {
    case '.js':
    case '.mjs':
      return 'text/javascript; charset=utf-8'
    case '.css':
      return 'text/css; charset=utf-8'
    case '.json':
    case '.map':
      return 'application/json; charset=utf-8'
    case '.wasm':
      return 'application/wasm'
    case '.svg':
      return 'image/svg+xml'
    case '.woff2':
      return 'font/woff2'
    case '.woff':
      return 'font/woff'
    case '.ttf':
      return 'font/ttf'
    default:
      return 'application/octet-stream'
  }
}

function bundledAssetPath(canonical: string): string {
  return join(BUNDLED_DIR, canonical)
}

function readBundledLibBytes(canonical: string): Buffer | null {
  const hit = decompressed.get(canonical)
  if (hit) return hit
  const exact = bundledAssetPath(canonical)
  let raw: Buffer | null = null
  if (existsSync(exact) && statSync(exact).isFile()) {
    raw = readFileSync(exact)
  } else {
    const gz = `${exact}.gz`
    if (!existsSync(gz) || !statSync(gz).isFile()) return null
    try {
      raw = gunzipSync(readFileSync(gz))
    } catch {
      return null
    }
    if (canonical === 'marked.js' && existsSync(MARKED_SAFE_PATH)) {
      raw = Buffer.concat([raw, readFileSync(MARKED_SAFE_PATH)])
    }
  }
  decompressed.set(canonical, raw)
  return raw
}

function localLibsDir(env: NodeJS.ProcessEnv): string {
  return join(artifactsDir(env), '_libs')
}

function isBundledAssetName(file: string): boolean {
  return /\.(gz|css|woff2)$/.test(file)
}

/** 返回按名称排序的离线库与字体清单；mine 为真时合并用户本地覆盖文件。 */
export function artifactLibManifest(
  prefix: string = ARTIFACT_LIBS_PATH,
  mine = true,
  env: NodeJS.ProcessEnv = process.env,
): ArtifactLibEntry[] {
  const byName = new Map<string, ArtifactLibEntry>()
  let entries: string[] = []
  try {
    entries = readdirSync(BUNDLED_DIR)
  } catch {
    entries = []
  }
  for (const file of entries) {
    if (!isBundledAssetName(file)) continue
    const canonical = file.replace(/\.gz$/, '')
    const p = join(BUNDLED_DIR, file)
    let size = 0
    try {
      if (!statSync(p).isFile()) continue
      const bytes = readBundledLibBytes(canonical)
      size = bytes ? bytes.length : 0
    } catch {
      size = 0
    }
    const meta =
      BUNDLED_META[canonical] ??
      (canonical.startsWith('katex-')
        ? { version: '0.16.21', description: 'KaTeX 0.16.21 offline woff2 font' }
        : undefined)
    byName.set(canonical, {
      name: canonical,
      url: prefix + canonical,
      contentType: artifactLibContentType(canonical),
      size,
      source: 'bundled',
      ...(meta?.version ? { version: meta.version } : {}),
      ...(meta?.global ? { global: meta.global } : {}),
      ...(meta?.description ? { description: meta.description } : {}),
    })
  }
  if (mine) {
    const dir = localLibsDir(env)
    let local: string[] = []
    try {
      local = readdirSync(dir)
    } catch {
      local = []
    }
    for (const file of local) {
      const name = cleanArtifactLibName(file)
      if (!name || name === 'manifest.json') continue
      try {
        const st = statSync(join(dir, file))
        if (!st.isFile()) continue
        const prev = byName.get(name)
        byName.set(name, {
          name,
          url: prefix + name,
          contentType: artifactLibContentType(name),
          size: st.size,
          source: 'local',
          ...(prev?.version ? { version: prev.version } : {}),
          ...(prev?.global ? { global: prev.global } : {}),
          ...(prev?.description ? { description: prev.description } : {}),
        })
      } catch {
        continue
      }
    }
  }
  return [...byName.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

export interface ArtifactLibRead {
  data: Buffer
  contentType: string
  bundled: boolean
}

/**
 * 读取一个离线库：manifest.json 动态生成；本地覆盖文件先于捆绑资产，
 * 但超过单页上限的本地文件按上游语义忽略并回落到捆绑资产。
 */
export function readArtifactLib(
  rawName: string,
  prefix: string = ARTIFACT_LIBS_PATH,
  mine = true,
  env: NodeJS.ProcessEnv = process.env,
): ArtifactLibRead | null {
  const name = cleanArtifactLibName(rawName)
  if (!name) return null
  if (name === 'manifest.json') {
    return {
      data: Buffer.from(
        JSON.stringify({ libraries: artifactLibManifest(prefix, mine, env) }, null, 2),
        'utf8',
      ),
      contentType: 'application/json; charset=utf-8',
      bundled: false,
    }
  }
  if (name === 'importmap.json') {
    return {
      data: Buffer.from(artifactImportMap(prefix), 'utf8'),
      contentType: 'application/json; charset=utf-8',
      bundled: false,
    }
  }
  const shim = esmShimContent(name)
  if (shim) {
    return {
      data: Buffer.from(shim, 'utf8'),
      contentType: 'text/javascript; charset=utf-8',
      bundled: false,
    }
  }
  const local = join(localLibsDir(env), name)
  try {
    const st = statSync(local)
    if (st.isFile() && st.size <= ARTIFACT_MAX_PAGE) {
      return {
        data: readFileSync(local),
        contentType: artifactLibContentType(name),
        bundled: false,
      }
    }
  } catch {
    /* 本地无覆盖，回落捆绑资产 */
  }
  const data = readBundledLibBytes(name)
  if (!data) return null
  return { data, contentType: artifactLibContentType(name), bundled: true }
}

/** 已捆绑库的规范文件名（排序）；测试与诊断使用。 */
export function bundledArtifactLibNames(): string[] {
  try {
    return readdirSync(BUNDLED_DIR)
      .filter(isBundledAssetName)
      .map((f) => f.replace(/\.gz$/, ''))
      .sort()
  } catch {
    return []
  }
}
