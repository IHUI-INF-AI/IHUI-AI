// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/check-stale-revert.mjs
/**
 * 反回退守门:block「把 HEAD 内容写回某个历史提交版本」的静默回退。
 *
 * 成因(2026-09-23 实测):多会话共享工作区,而 §12d 的 converge 走
 * merge-tree/commit-tree 只推进 HEAD 与 index、**不 checkout**,工作区于是长期落后
 * HEAD(实测 503 个文件落后 486 个提交)。此时任何会话 `git add <file>` 提交的都是旧
 * 内容 —— 对该文件等价于把别人这一路径上的后续改动整体回滚,而 diff 看上去"只动了几行",
 * 无人能察觉。守门 71 只护 PROJECT_PLAN.md 的登记行,源码/配置面完全无闸,故补此闸。
 *
 * R1(blocking):暂存内容 != HEAD 内容,且**字节级等于该路径某个祖先提交的版本**
 *   → 本次提交不是新工作,而是把历史版本原样写回。真新编辑不可能恰好等于历史 blob,误报率极低。
 *   **面纪律(2026-10-23,G-417②)**:R1 判红只认**索引面**(--staged)。全量档(默认)比的是盘上
 *   工作树副本 —— 那是机器状态,不是本次提交的内容;共享工作区里别席在飞文件只要恰好等于某历史
 *   blob,全量档就恒红,红得与任何提交无关(§12e,与 R1r"只判索引面"同一条理由)。现分流:全量档
 *   命中**只报数并逐条点名**(⚠️ 前缀 + 结论行尾注),不置 failed;--staged 面文案与判红逐字不变。
 *   失效方向钉死为"多要一次定向说明"(盘点时看得见、提交链仍由 --staged 拦),绝不"多放一次跳门"。
 * R1r(blocking,**差值棘轮**):**复活行**。R1 的前提是"暂存内容 == 某个祖先版本",而真实事故里
 *   调用方**还在陈旧副本上又改了自己的东西**(活文档追加、语言包补键)⇒ 暂存 blob = `祖先 ⊕ 新增`
 *   ⇒ 逐字节不等于任何祖先 ⇒ R1 的条件**永不成立** ⇒ 整型隐身。2026-09-28 用私有探针索引实测过
 *   这一格:把 `PROJECT_PLAN.md` 的工作树副本(比 HEAD 多 7150 行、并带着已被归档搬走的 2410 条
 *   已勾选行)只放进临时 `GIT_INDEX_FILE`、按 `--staged` 喂本门 ⇒ **RC=0 且打印"✅ 反回退守门通过"**,
 *   而任何人一次 `git add` + 一条不带 pathspec 的普通提交就能把已入库的搬运成果整批写回旧态。
 *   判据不在本文件重写:它与落地器(`object-space-land.mjs`)用的是**同一份实现**,住在
 *   `scripts/lib/stale-content-analysis.mjs` —— 一行同时满足 ①不在 HEAD 里 ②在暂存内容里
 *   ③在该路径某个祖先版本里 ⇒ 它是被搬回来的旧内容,不是新写的内容(真新编辑只造 ①②,
 *   陈旧拼接才造 ①②③;这个不对称就是判据的牙)。
 *   **定级是差值棘轮,不是零容忍**:锚点 = 该文件在 **HEAD 侧自身的复活行数**(把 HEAD^→HEAD 这一步
 *   喂同一条判据量到的数;那一次比对的祖先窗口**必须**剔掉 HEAD 与 HEAD^,否则"HEAD 新加的行"会在
 *   窗口里的 HEAD 正文中被找到、锚点恒等于 HEAD 自己的新增行数 ⇒ 棘轮被它自己喂饱)。只有"本次把
 *   复活量加大"或"新引入复活路径"才判红,存量只报数。理由(§12f/§12e,本仓反复记过):共享工作区对
 *   HEAD 常年滞后上千个路径,当场零容忍就是一台与任何提交都无关的恒红门 ⇒ 每个会话每次提交都
 *   **合法地**走 `--no-verify` ⇒ 提交链上全部守门对每一次提交作废。恒红门的代价不是"多几条红",
 *   是这道链整体不再被执行。
 *   **三态绝不并桶**:判红 / 只报数(存量、未覆盖)/ **未判定**(取不到祖先清单、正文读取失败、
 *   超过门档读取预算、仓库无 HEAD^ 等)—— 最后一态逐条点名原因,且**不得被写成"通过"**:结论行会
 *   带上"其中 U 处未判定",让"没判"与"判过"在账面上长得不一样。
 *   覆盖面如实登记:R1r **只判索引面**(全量档判的是工作树副本 = 机器状态,不是本次提交的内容,
 *   拿它判红同样是恒红门);正文超过行级尺寸护栏的路径落"未覆盖"—— 那 3.9MB 的活文档仍由 R1 的
 *   整 blob 那一支护着(它比 sha,不读正文,不受护栏影响)。
 *   **生成物「同源溯源/计数行」档(2026-10-14 补齐,与门 105 的互锁出口)**:R1r 的键变换原本
 *   只把 `// input: <路径> <hash>` 的 hash 旋转一档归一(2026-10-03),同族的
 *   `scanned / skipped / inputsSha256 / sourceCommit / generatedAt / generator` 六行是盲区 ——
 *   后果是"按门 105 的要求重生成产物"必撞本门(实测 `ui-routes.generated.ts` 重生成后写出
 *   `// scanned: 345 …`,HEAD 面是 344、祖先面 e751a97b01 等四枚记过 345 ⇒ 判复活 ⇒ 红)。
 *   补齐口径(实现只有一份,住在 `scripts/lib/stale-content-analysis.mjs`):
 *   **同时**满足「命中 `RESURRECT_PROVENANCE_KEYS` 键名白名单的 `//` 自述行」与「文件自证为生成物
 *   (`GENERATED_SELF_EVIDENCE_RES`,标记名现读自仓内 11 份真产物,不发明)」才折掉该行的值;
 *   真实内容行(非该形态)一条也不放宽。成对对照与复现命令:
 *     反向锁(重生成只改自述行 ⇒ 不判红)与阳性对照(生成物内内容行真回滚 ⇒ 仍判红、
 *     同一批自述行写在未自证的文件里 ⇒ 仍判红):
 *       `node scripts/check-stale-revert.mjs --self-test`(例 11 / 11b / 12 / 13)
 *       `node --test scripts/tests/check-stale-revert.test.mjs`(「生成物溯源行档」七条,含钉格式
 *        漂移锁:往 `renderPin` 里加新字段而不进白名单 ⇒ 那条测试红)
 *   如实登记两处未完:①lib 返回的放宽读数(`provenanceLineCount`/`provenanceValueDrift`)本门的
 *   四桶渲染(`renderResurrect`)目前**不打印**这两个数 —— 接线要在门体里加一行,本票的射程不含;
 *   ②这一档不吃路径白名单也不设行内豁免,与门 105 一样按"生成物自述"判,不存在可挂的放行开关。
 * 2026-10-16 补第三格(同一互锁的下一环;判据只有一份,住在 lib 的 `resurrectAnalysis({facePaths})`):
 *   上面那一格折的是**自述行的值**;还剩一型折不掉 —— 面上的一份输入被摘掉后又恢复回来,门 105 要求
 *   重生成的产物会**如实多出一整行** `// input: <路径> <hash>`(实测:`PageLoading.tsx` 由 `a86e4cc821`
 *   摘、`14a04f013f` 恢复 ⇒ 产物多一行 ⇒ 按祖先文本比是"复活"⇒ 照 105 办必撞本门)。放宽边界钉死两条,
 *   缺一不生效:① 文件自证为生成物(同一把条件②);② 该行点名的输入**确在被审面上**(门体两侧各按
 *   自己的面查:落地侧查索引、锚点侧查 HEAD —— 拿一面量两面就是把两把尺子叠成一把)。面上已无这份输入
 *   而产物仍列着 ⇒ 照旧计入回潮并单独报数点名;没给面(含面取不到)⇒ 本档整体不生效,保持旧严格尺
 *   —— 放宽必须是有据的,"没量到"永远倒向严的那一侧。取证:`--self-test` 例 11c/11d/11e +
 *   `node --test scripts/tests/check-stale-revert.test.mjs`(「输入清单档三态」「形状锁:两侧各按自己的面」)。
 *   **同族未完(点名,不是遗漏)**:`scripts/object-space-land.mjs` 也调 `resurrectAnalysis` 但未传
 *   `facePaths` ⇒ 落地器那一侧仍会撞上"重生成产物多一行输入"这一型(方向是**拒落**,不是放过);
 *   它比的是候选 blob 而非索引,面口径要与落地票一并定档,不在本票射程内。
 * R1w(blocking 侧的**窄放行**,2026-10-19 G-926 立):R1 的整 blob 支与门 47(水印覆盖,blocking)
 *   之间原本**没有任何合法落地通道**。现读夹具(`.ihui-agent/tmp/rn-miniapp-zero/g926-probe.mjs`
 *   留档,两枚文件各跑一轮):一枚被 regeneration 洗掉横幅的文件,HEAD 面只剩正文 ⇒ 门 47 判缺署名;
 *   而 §5c 规定的修法(`clean → inject`,正文一字不动)产出的形态**逐字等于**洗掉之前那枚祖先提交
 *   ⇒ R1 前提成立,同时 R1r 数到 **2 行复活**、样本就是那两条可见横幅行(2026-10-15 那格只折得了
 *   带 `[IHUI-AI-PROVENANCE]:` 的槽行与纯零宽行,可见横幅在它射程之外)。照 47 修撞 84、照 84 修
 *   撞 47,唯一出路是 `--no-verify` —— 正是 §12e/§12f 记过的那类"逼人来绕的尺子"。
 *   判据(本体住 `scripts/lib/stale-content-analysis.mjs` 的 `watermarkReinjection`,落地器与锚点
 *   侧共用这一份):**`removed === 0` ∧ `addedOther === 0` ∧ `addedWatermark ≥ 1`**,行级认定复用
 *   `watermark-lines.mjs` 的 `isWatermarkStructureLine`(唯一出口,门体与 lib 都不许自拼横幅文案,
 *   反向锁在镜像 M-3)。三条就是它的牙:真回退必然让基准里的行消失,`removed === 0` 把"借水印之名
 *   搬旧内容"整型挡在外面;一字未动不算放行(否则"没改"被读成"补过了")。
 *   取证(全部现跑,不是推理):`--self-test` 例 14–18 +
 *   `node --test scripts/tests/check-stale-revert.test.mjs --test-name-pattern="G-926"`(M-2 一条命令
 *   同时量两腿:门 84 索引面 RC=0 且输出点名 `[R1 水印补回型放行]`,落地器 `detectStaleLanding` 把同
 *   一枚记成 `resurrect-only`「只报不拦」而**不是** offender;阳性对照是同一批里带上"补横幅 + 搬回一行
 *   旧内容"的那枚 ⇒ 落地器照拒、门 84 照红)。
 *   射程如实收窄到**索引面**:工作树档(`--worktree`,人工逃生舱)不走这一维,因为按磁盘读正文判
 *   放行正是本门镜像形状锁钉住的那一型(守门 118 同一条禁令);方向是不放宽 = 严的那一侧。
 *   同一次接线顺手补回一处**已存在的取证失明**:`buckets.red/stock` 的 entry 此前不带
 *   `boilerplate(Count)`,渲染层那句 `v.boilerplateCount > 0` 于是恒为假 ⇒ G-587 那条「少认了多少
 *   必须可见」在真正判红的行上从来没打印过(现读由自检例 16/17 钉住,两档一起带上)。
 * R1s(blocking,**差值棘轮**,P86,2026-11-01 立):**混合陈旧底稿**。R1 的前提是"整 blob 逐字节
 *   等于某个祖先版本";而 worktree-preserving 收敛之后,代码文件的工作树副本常年滞后 HEAD,
 *   真实提交形态是 `某祖先 ∪ 本次新增` —— 逐字节不等于任何祖先 ⇒ **结构上落在 R1 定义之外**。
 *   实测这一型吞过一次他人已入库的 55 枚登记行(枚 `6534b09698`,已由 `4710182cc9` 回补),而当时
 *   全部五道尺子(git diff / R1 / R1r / 门 71 / 门 130)都没有响:diff 上看只是"少了几行"。
 *   判据(与票面同向):**HEAD 有而暂存 blob 无的行,必须逐行给出有意删除的理由。**
 *     · 行级差集 = `lineDeltaMaps(HEAD:p, :p).removed`(多重集,逐字行文本;与 R1r 同一份计行口径);
 *     · 理由来源两条,缺一即无理由:① 提交信息里的 `intentional-delete:` 段逐行含该行的 sha256
 *       前 8/12 位或原文(≥12 字);② 具名台账 `scripts/data/intentional-deletions.jsonl`
 *       (`sha256` 前缀 + 可选 `path` + `reason` + `until`;只存摘要与出处,**绝不存正文**)。
 *   **射程(为什么必须先做形态筛,否则这道门天生恒红)**:任何正常编辑都会删行 —— 若对所有
 *   暂存路径都要求"逐行理由",第一枚提交就是红的,唯一结局是人人 `--no-verify` 并连带废掉
 *   全链(§12e/§12f)。所以只对**能证明底稿陈旧**的形态判:暂存内容的行多重集必须**完整包含**
 *   某枚祖先版本的正文(`staged ⊇ 祖先`)。这一条就是"陈旧底稿 ⊕ 新增"的定义式,而正常编辑
 *   (删/改 HEAD 里现存的任意一行)在结构上过不了它 —— 因为被删的那行仍在那个祖先里。反过来说:
 *   能过筛的形态,意味着作者从某枚祖先起**只加不改**,却又"恰好"丢了 HEAD 自那之后入库的行。
 *   底稿探测上限 `MIXED_STALE_MAX_BASE_PROBES` 枚最近祖先,超出即如实落"未覆盖"(不静默绿)。
 *   **差值棘轮**:锚点 = 用**同一把尺子**量该文件在 HEAD 侧自身的"无理由删行"数(`HEAD^` → `HEAD`,
 *   底稿窗口**剔掉 HEAD 与 HEAD^**,否则锚点会被 HEAD 自己的新增行喂饱 —— R1r 锚点同一条);
 *   只有"本次比 HEAD 那一步删得更多"才判红,存量只报数。骨架行(去空白后 <12 字)不计证据,
 *   单独报数 —— 与 R1r 的样板档同一条实测拐点,否则 `}` / `})` 这类行会把整道门拖成噪音源。
 *   **三态绝不并桶**:判红 / 只报数(存量)/ 未覆盖(超尺寸、底稿窗口截断)/ **未判定**(HEAD 或
 *   暂存侧正文取不到、HEAD^ 不存在、台账坏) —— 最后一档逐条点名原因并让本门落 exit 2。
 *   **面纪律**:只判索引面(`--staged`);合并/cherry-pick/revert/rebase 上下文随 R1 一并豁免
 *   (合并结果相对 ours 少行本就是合并语义,那一族归门 100/168)。pre-commit 阶段 git 还没写出
 *   提交信息(**这是结构事实,不是配置问题**),所以信息面要么显式给 `--message <文件|文本>`,
 *   要么走台账;两者都取不到时报告会点名"信息面取不到",绝不把它读成"给了理由"。
 * R2(warn,不计失败):暂存删除了 HEAD 里存在的路径。宿主层会静默删工作区文件(实测一次
 *   137 个),这类删除被顺手提交同样是回滚;但删除也可能是真意图(`git rm` 合法),
 *   按「宁漏不误报」只告警。
 *
 * 祖先窗口深度(2026-09-29 G-806):`ANCESTOR_WINDOW = 40` 对高频活文档的时间深度实测只有
 * ≈1 小时 47 分(HEAD 现测 `PROJECT_PLAN.md` 动过的提交 2,744 枚,第 40 枚落在当天 07:05)——
 * 一次陈旧回写若发生在窗口之外,R1 逐字节比不中、R1r 的祖先正文也在窗口外,症状是**安静地通过**,
 * 正是"把没判写成判过了"那一型。两维处置,缺一都不算收口:
 *  ① 三本活文档(`PROJECT_PLAN|AGENTS|README.md`,`windowFor`)走深窗口 `ANCESTOR_WINDOW_HOT = 400`
 *    (回看 ≈8 小时;实测增量成本:git log 401 枚 182–346ms + 400 条规格一次 batch-check 133ms,
 *    且只对"与 HEAD 不等"的可疑路径才付 —— 普通路径保持浅窗口,深窗口对它们是白付钱)。
 *  ② **底线**:窗口"确证用尽"(取 window+1 枚探针,拿满即窗外还有)而未命中 ⇒ 2026-10-25 起
 *    R1 这一半升级为**深档**:窗口用尽时回落全历史(实测 PROJECT_PLAN 9,465 枚祖先 0.73s、
 *    README 821 枚 —— 只比 blob oid、不读正文,成本与旧档同量级),窗外回写因此可取证并
 *    **照判红**;全历史也取不到(超时/坏对象/坏 ref)时,该路径**逐条**落 `windowLoss`
 *    (`❓ [R1 未判定]`)并继续判其余路径,整门以 **exit 2** 收口 —— 未判定既不折绿也不折红,
 *    更不因一枚坏对象把已判红的路径一起丢掉;没有 windowLoss 账本可记时照旧上抛(fail-closed)。
 *    R1r(整块通道,读祖先**正文**)**仍保持窗口** —— 全历史读正文是 GB 级 I/O,它的
 *    uncovered/报名独立成块(与预算截断分开),不得静默绿。
 *    2,744 > 400 ⇒ 深窗口只压低"未判定"的频率、不可能根除 —— 这正是 ② 必须先于 ① 存在的原因。
 *  ③ **巡检档**(2026-09-30,G-806 续):扩容的前置是先量成本,而量成本的第一步是门**自己**每轮
 *    报账 —— 输出尾行固定多一行机器可 grep 的成本读数(`[成本读数] mode=… paths=… elapsed_ms=…
 *    git_log=… ancestor_commits=… window_truncated=…`,git_log = 逐路径祖先取材次数);凡路径的
 *    祖先清单被窗口截断(确证窗外还有更老的"动过它"的提交),输出 `⚠️ [窗口截断]` 逐条点名路径
 *    与窗口值,不得静默绿。`--window-probe` 对真仓量窗口 40/80/320(×1/×2/×8)三档对热路径的
 *    取材耗时,输出三档对比供扩容定档 —— probe 只读不判,**不改默认窗口**(默认仍 40,扩容定档
 *    是下一票)。
 *
 * 合并上下文(2026-09-25 由"整轮豁免"收窄):旧口径因"merge/cherry-pick/revert 的解析结果
 * 本就可能是历史内容"而整轮跳过 R1,于是**本门自己的豁免**成了这一族的无人看守区(登记在
 * 第四十二批未闭环④,本轮机制化)。收窄后只对 merge 上下文跑 R1m:两父在某路径上逐字节
 * 一致 ⇒ 合并对它无事可做 ⇒ 索引里与两父都不同的内容不可能来自本次合并,再要求它恰等于
 * 该路径某历史版本才判红(人工解冲突写进的新内容不满足该条,放过 —— 那是正当形态)。
 * cherry-pick / revert / rebase 仍整轮豁免:那三种操作取历史内容本就是其语义。
 *
 * 用法:
 *   node scripts/check-stale-revert.mjs --staged      # pre-commit(runner 自动下发)
 *   node scripts/check-stale-revert.mjs               # 全量:比对工作区 vs HEAD
 *   node scripts/check-stale-revert.mjs --self-test   # 独立临时仓端到端演练
 *   node scripts/check-stale-revert.mjs --window-probe # 巡检档:量窗口 40/80/320 三档取材耗时(只读,不改默认窗口)
 * 紧急跳过:HUSKY_SKIP_STALE_REVERT_GUARD=1(确属有意回退请改用 git revert 生成前向提交)
 */
import { bindRepoGit } from './lib/script-utils.mjs'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { Undetermined, catBatch, catBatchOids, catBatchSizes, gitRaw } from './lib/face-reader.mjs'
// R1s 的删除理由短语**只认这一份**(lib/deletion-intent.mjs,守门 168 / 逐字回潮对账同源)。
// 门体里再抄一次 `intentional-delete:` 字面量,改短语那一刻门与测试会同时变绿而语义已分叉(§22c)。
import { INTENTIONAL_DELETE_MARKER } from './lib/deletion-intent.mjs'
// R1s 的理由面:台账形状/指纹/逐行匹配 + 文本读取(唯一实现;门体一个 readFileSync 都没有 ——
// 镜像 M-3 钉的就是"被审正文不许按盘读",那是 §0.4 的面纪律,不能因为这一档被悄悄破掉)。
import {
  INTENTIONAL_DELETIONS_FILE,
  deletionLineReason,
  deletionReasonHint,
  lineFingerprint,
  messageReasonSection,
  parseDeletionLedger,
  readDeletionLedger,
  readTextFileIfExists,
} from './lib/intentional-deletions.mjs'
// R1r 的行级复活判据与尺寸/证据行护栏:与落地器 `object-space-land.mjs` 共用**这一份**实现。
// 两处各写一遍必然漂开(本仓记过最多次的失败型),而漂开的后果不是"数字不一致",是同一枚提交
// 在两道尺子下一红一绿。本层是纯函数层 —— 取材一律走下面的 face-reader,不得在 lib 里读 git。
import {
  lineDeltaMaps,
  resurrectAnalysis,
  resurrectInputPath,
  tallyLines,
  watermarkReinjection,
  RESURRECT_MIN_LINE_LEN,
} from './lib/stale-content-analysis.mjs'
// G-926:自检夹具的横幅文案必须取自**同一份规范文案**(住 watermark-lines.mjs),
// 在自检里另抄一遍字符串 = 文案一改,自检与真仓判的就不是同一个东西(§22c 同一条禁令)。
import { CANONICAL_BANNER_LINES } from './lib/watermark-lines.mjs'
// §26:临时夹具唯一落点(旧写法把演练仓造在仓内 `.ihui-agent/tmp/` —— 既不受 scratch 根的
// 嵌套闸保护,也会被 post-commit 的 `--auto-clean` 按名字波及;os.tmpdir() 同样禁用,
// 活进程的 TEMP 可能仍钉在 C 盘)。
import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'
import { makeRegistrar } from './lib/selftest-registrant.mjs'
import { firstLineOfMessage as firstLine } from './lib/script-utils.mjs'

export const SKIP_ENV = 'HUSKY_SKIP_STALE_REVERT_GUARD'
export const ANCESTOR_WINDOW = 40
/**
 * 高频活文档的**深窗口**(2026-09-29 G-806)。立因是量出来的,不是推测:
 * 同一个 `ANCESTOR_WINDOW = 40` 对普通路径够用(多数文件一生只有几枚~几十枚"动过它"的提交),
 * 但对台账完全不成立 —— HEAD 现测(2026-09-29):`PROJECT_PLAN.md` 动过的提交 **2744** 枚,
 * `AGENTS.md` **580**、`README.md` **382**;而 40 枚窗口只回看到 2026-09-29 07:05(+0800),
 * **≈1 小时 47 分**的时间深度。⇒ 一次陈旧回写若发生在 40 枚之前,整 blob 判据(R1)逐字节比不中、
 * 行级判据(R1r)的祖先正文也在窗口外,"看不见"表现为**通过** —— 正是本仓最高频的失效型
 * ("把没判写成判过了")。窗口扩到 400 枚后回看深度 ≈8 小时(实测 2026-09-28 16:52+0000),
 * 成本只多一次 `git log --max-count=401`(实测 182–346ms)+ 一次 `cat-file --batch-check`
 * 的 400 条规格(实测 133ms;R1 只比 oid,不读正文)。**2744 > 400,所以深窗口只是把 ② 的
 * 触发频率压低,不可能根除** —— 窗口用尽的残差必须走下面那条显式出口,不得静默放行。
 */
export const ANCESTOR_WINDOW_HOT = 400
const HOT_DOC_RE = /^(?:PROJECT_PLAN|AGENTS|README)\.md$/

/** 该路径用多深的祖先窗口:三本活文档走深窗口,其余保持浅窗口(普通路径的深窗口是白付钱)。 */
export function windowFor(p) {
  const rel = String(p).replace(/\\/g, '/').replace(/^\.\//, '')
  return HOT_DOC_RE.test(rel) ? ANCESTOR_WINDOW_HOT : ANCESTOR_WINDOW
}
// 每文件一次 `git log` + 一次批量 cat-file;超大暂存集(整仓重排)按上限跳过,
// 避免把 pre-commit 拖到分钟级 —— 那只会逼人 --no-verify 把所有守门一起关掉。
export const MAX_FILES = 300
/** "乘数级"路径:被写回旧版时**不会**表现为"少了一个功能",而是让一批守门/钩子静默失效,
 *  所以它们不得吃上面的性能护栏。立因(2026-09-24 同日两次实测):共享工作区对 HEAD 的
 *  拼合式滞后常年有 500+ 个文件,`--align-drift` 的形状面只管 style/import 那一种,于是
 *  `guardian-runner.mjs` 的工作树副本落后 61 行(别人刚落地的守门 78 五维升级)而无人报 ——
 *  任何人一次 `git add` 就替全队摘门。判据要能在**它自己那把尺子被改短**时还响。 */
export const MULTIPLIER_RE = [
  /^scripts\/guardian-runner\.mjs$/,
  /^scripts\/check-[^/]+\.mjs$/,
  /^scripts\/lib\//,
  /^\.husky\//,
  /^package\.json$/,
  /^pnpm-(workspace|lock)\.yaml$/,
  /^\.github\/workflows\//,
  /^scripts\/tests\//,
  /**
   * 三本活文档(2026-09-29 补,由一次只读取证实测逼出)。原先它们算"普通文件",于是
   * **一次 ≥301 个普通文件的暂存集**就会让护栏把 `judged` 收成"仅乘数级"—— 那一刻
   * `PROJECT_PLAN.md` 同时躲过 R1 与 R1r(两处都只遍历 `judged`,L671–672),而台账被写回
   * 旧版的表现不是"少一个功能",是**整本账回退**(§1 的状态分叉、§12 的旧基线回写都在这一格里)。
   * 取证构造证明:同一"等于祖先版本"的内容,311 个普通文件同批暂存 ⇒ 退出 0 且不点名;
   * 只暂存 1 个 ⇒ 判红 —— 即"没点名"来自护栏短路,不是判据看不见。
   * 代价量过再收进来:`analyze` 里祖先提交只对**内容与 HEAD 不等**的路径才取(见该函数),
   * 所以这三条只在"真的动了这三本"时才付一次 `git log` 的价;`resolveBlobs` 走 oid 批读,
   * 不取正文 ⇒ 台账 2.7 MB 也不会被整片读进内存。乘数级不吃 `MAX_FILES` 预算(它数的是 `rest`)。
   * 变异自证(本轮实跑):删掉下面 `/^PROJECT_PLAN\.md$/` 这一条 ⇒ "识别"与"护栏短路时仍被点名"
   * 两条同时翻红(`16 pass / 2 fail`)⇒ 这两条断言真的吃这一条名单,不是恒绿。
   */
  /^PROJECT_PLAN\.md$/,
  /^AGENTS\.md$/,
  /^README\.md$/,
]

export function isMultiplierPath(p) {
  const rel = String(p).replace(/\\/g, '/').replace(/^\.\//, '')
  return MULTIPLIER_RE.some((re) => re.test(rel))
}

// 这些操作进行中允许取旧版本(merge/cherry-pick/revert 的解析结果本就可能是历史内容)
const REVERT_CONTEXT_FILES = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'REBASE_HEAD']

function git(args, opts = {}) {
  // 调用点沿用旧形状 `git(['-C', repoRoot, …])`;层自己会带 `-C <root>`,所以在这里剥掉这两个
  // token —— 同一参数出现两份时 git 取后者,那是一个"两份不一致就静默换仓"的隐性来源。
  // ⚠️ stdio 由**层**统一接管(两态:无 input 时 ignore / 有 input 时 pipe)。下面几个调用点
  // 仍带着迁移前的 `stdio: ['ignore','pipe','ignore']`,那在此已**不再生效** —— 留着是因为
  // 删它要动 5 处零宽载荷文件里的行,收益不抵风险;新写调用点不要再传 stdio。
  const [cFlag, root, ...rest] = args
  if (cFlag !== '-C' || !root) throw new Error('本门 git() 的调用必须带 -C <repoRoot>')
  return gitRaw(rest, root, { maxBuffer: 1 << 28, ...opts })
}

/**
 * 一次 cat-file --batch-check 解出所有对象规格 → Map(spec -> blob|null)
 *
 * 2026-11-11 根治"本门在 partial clone 上挂死":本仓 `remote.origin.partialclonefilter=blob:none`,
 * 而 `--batch-check` 要回 type/size,缺失对象会触发**联网 lazy-fetch**。实测(漂移对齐档)2674 条
 * 深历史规格 120s 零输出 ⇒ `spawnSync ... ETIMEDOUT`,整轮从"判本地对象库"变成"等网",
 * 工作树副本因此长期停在旧版。本门的判据面本来就只有**本地对象库**,故显式关掉惰性取回:
 * 取不到即 missing ⇒ null,调用方按"取不到/不判"处理(保守一侧,不放宽任何判定)。
 */
export function resolveBlobs(repoRoot, specs) {
  return catBatchOids(repoRoot, specs, { env: { GIT_NO_LAZY_FETCH: '1' } })
}

/**
 * 该路径在 HEAD 上前 `windowFor(path)` 个"动过它"的提交,并**如实报窗口是否用尽**。
 * 返回 `{ shas, truncated, window }`:
 *  - `shas`      窗口内的祖先提交(至多 window 枚,新→旧);
 *  - `truncated` **确证**窗口之外还有更老的"动过该路径"的提交(取 window+1 枚探针,拿到满
 *                window+1 条才算用尽;浅历史拿不满 ⇒ false,那是"历史就到这里",不是"没看")。
 *    这一维是 G-806 的落点:调用方在"窗口内没命中"时,只有 `truncated` 为真才有资格喊
 *    "未判定/窗口不足" —— 反过来,把"窗口用尽却没命中"读成"通过了"就是把没判写成判过了。
 * 语义与旧出口一致:非 Undetermined 的派生失败折成空清单(浅历史同形,由调用方按"没抓到"处理),
 * Undetermined(读不到:超时/坏 ref)**照旧上抛** —— "没有祖先提交"与"这次没读到"是两件事。
 */
/**
 * 2026-10-27 补:本门的 `Undetermined` 此前只带 git 动词与错误文本,**不带路径** ——
 * 守门 84 并发档判红时输出里只有一句 `git log 失败: …` 加一段堆栈,拿到的人既定位不到是哪个
 * 文件、也复核不了"是真取不到还是并发下的一过性失败"(§0.3「未判定必须点名」的同一条要求)。
 * 只加路径前缀,不改任何判定语义(仍然上抛,仍然由调用方落未判定)。
 */
function undeterminedFor(path, e, what) {
  const msg = `路径 ${path} 的${what}取材失败: ${String(e?.message ?? e)}`
  const err = new Undetermined(msg)
  if (typeof e?.status === 'number') err.status = e.status
  return err
}

/**
 * 运行期祖先窗口缓存(2026-11-01,门 84 成本,同判据)。
 *
 * 立因(本席实测,不是估算):同一条路径在一次 audit 里被**三个判据通道各取一次**祖先清单 ——
 * R1 的 `analyze`(deep)、R1r 的 `analyzeResurrect`、R1s 的 `analyzeMixedStale` ——
 * 而每次 `git log --max-count=W HEAD -- <path>` 在真仓上是全树遍历(实测 140 次调用吃掉 73.2s /
 * 总 94.2s = 78%)。重复取的是**同一份**清单,只是没人记账。
 *
 * 为什么**不是**放宽:缓存键含 (repoRoot, HEAD sha, path, window),命中的是**逐字相同**的一次
 * 取材结果 —— 同一次运行里 HEAD 不动、path 不变、窗口长度不变,清单就只有一份。HEAD 若中途被
 * 别席推进,键失配 ⇒ 重新取材(不返回旧 HEAD 的清单,那才会把"过时"读成"判过")。
 * 缓存只在 `audit()` 一轮之内有效:出轮即清,进程里跨轮(测试逐个临时仓)绝不串味;
 * 外部消费者(object-space-land / check-baseline-freshness)直接调用 `ancestorWindow` 时
 * 缓存为 null ⇒ 行为与改动前逐字相同。
 *
 * `deep` 与浅档分开存:深档只在浅档 truncated 时才多跑一次全历史 log,两者结果形状不同
 * (truncated 标记、shas 长度),不能互相顶替 —— 混用等于悄悄换了一把尺子。
 */
let windowCache = null
let windowCacheHead = null

function beginWindowCache() {
  windowCache = new Map()
  windowCacheHead = null
}

function endWindowCache() {
  windowCache = null
  windowCacheHead = null
}

/** 本轮 HEAD(每次运行只问一次 rev-parse):缓存键的"时代"分量。取不到 ⇒ 返回 null ⇒ 不缓存。 */
function cachedHeadSha(repoRoot) {
  if (windowCacheHead && windowCacheHead.root === repoRoot) return windowCacheHead.sha
  const sha = revParseOr(repoRoot, 'HEAD')
  windowCacheHead = { root: repoRoot, sha }
  return sha
}

export function ancestorWindow(repoRoot, path, { deep = false } = {}) {
  const window = windowFor(path)
  const headSha = windowCache ? cachedHeadSha(repoRoot) : null
  const cacheKey = headSha ? `${repoRoot}\u0000${headSha}\u0000${path}\u0000${window}` : null
  const slot = cacheKey ? (windowCache.get(cacheKey) ?? {}) : null
  if (cacheKey && !windowCache.has(cacheKey)) windowCache.set(cacheKey, slot)

  const cached = slot?.limited
  if (cached && (!deep || !cached.truncated)) {
    if (costMeter) {
      // 读数仍然报"本轮取材到的祖先提交",只是不重复计同一份清单的重复派生次数。
      if (cached.truncated) costMeter.truncated.set(path, window)
    }
    return cached
  }
  // 深档命中:浅档 truncated 且全历史已经取过 ⇒ 直接给全历史那一份。
  if (cached && deep && cached.truncated && slot.full) {
    if (costMeter) costMeter.truncated.delete(path)
    return slot.full
  }
  // 剩下的一格(deep ∧ truncated ∧ 全历史还没取)不在这里短路:走下面的取材,深档分支自会补全。

  // 巡检档(G-806 ③):一次"逐路径祖先取材" = 一次 git log。meter 只在 audit 运行期非空,
  // 外部消费者(object-space-land / check-baseline-freshness)的直接调用不记到门的账上。
  if (costMeter) costMeter.gitLog++
  let shas
  try {
    shas = git([
      '-C',
      repoRoot,
      'log',
      `--max-count=${window + 1}`,
      '--format=%H',
      'HEAD',
      '--',
      path,
    ])
      .split('\n')
      .filter(Boolean)
  } catch (e) {
    // 迁移到层之后本门多了一个原先没有的失败态:只读派生现在**有 60s 上限**(层的默认值,
    // 本门原先无界 —— 那正是守门 80 拦的那一型)。既然引入了"可能超时",就绝不能把它折成
    // `[]`:"没有祖先提交"与"这次没读到"是两件事,后者会被判成"没有回写"= 把红洗成绿。
    // 真·无历史(`git log` 对无匹配路径)是 exit 0 + 空输出,不走这条。
    if (e instanceof Undetermined) throw undeterminedFor(path, e, '祖先提交清单')
    return { shas: [], truncated: false, window }
  }
  const truncated = shas.length > window
  if (costMeter) {
    costMeter.ancestorCommits += truncated ? window : shas.length
    // 截断报名的收集口:同一路径经 R1 与 R1r 两条通道各取一次,按路径只记一次(Map)。
    if (truncated) costMeter.truncated.set(path, window)
  }
  // 浅档结果落缓存:同一次运行里 R1r / R1s 拿到的是**逐字同一份**清单,不再各派生一次。
  const limitedResult = { shas: truncated ? shas.slice(0, window) : shas, truncated, window }
  if (slot) slot.limited = limitedResult
  if (truncated && deep) {
    /**
     * **深档(2026-10-25)**:窗口用尽 ⇒ 回落到全历史,把"没判"变成"判过"。
     *
     * 立因是当天一次实测:`check-stale-revert` 报"127 个文件无历史回写",但其中 8 个路径
     * (README×4 / PROJECT_PLAN / layout / ui-routes.generated / last-sha)的祖先清单被窗口
     * 上限截断 ⇒ 它们的"无回写"其实是**没判**,而这几本正是最容易被旧副本回写的大文件。
     *
     * 只在 `deep` 调用点开启(判据明确**只比 blob oid** 的那几处:classifyWorktree / analyze /
     * analyzeMerge / heal 的 blobInAncestry)。读祖先**正文**的调用点(object-space-land 的
     * ancestorCommits → catBatch、heal 的整块通道)必须保持窗口 —— 对 PROJECT_PLAN(现读 9,465 枚
     * 祖先提交)全历史读正文是 GB 级 I/O,那不是判得更准,是把落地器拖死。
     * 成本实测:PROJECT_PLAN 全历史 `git log --format=%H` 0.73s、README 0.3s 量级。
     *
     * 取不到 ⇒ 保持 truncated=true(仍是"未判定"),绝不把失败读成"判过"。
     */
    if (costMeter) costMeter.gitLog++
    try {
      const all = git(['-C', repoRoot, 'log', '--format=%H', 'HEAD', '--', path])
        .split('\n')
        .filter(Boolean)
      if (costMeter) {
        costMeter.ancestorCommits += Math.max(0, all.length - window)
        costMeter.truncated.delete(path)
      }
      const fullResult = { shas: all, truncated: false, window }
      // 深档同样落缓存:同一路径的第二个 deep 调用点(classifyWorktree / analyzeMerge)复用这一份。
      if (slot) slot.full = fullResult
      return fullResult
    } catch (e) {
      if (e instanceof Undetermined) throw undeterminedFor(path, e, '祖先提交清单(深档全历史)')
      // 全历史取不到(超时/坏 ref):维持窗口态与 truncated 标记,由调用方按"未判定"处理。
    }
  }
  return limitedResult
}

/**
 * 该路径在 HEAD 上前 `windowFor(path)` 个"动过它"的提交 —— `ancestorWindow().shas` 的**投影**,
 * 不是第二份实现。外部消费者(`object-space-land` 的落地守卫、`check-baseline-freshness` 的③轴
 * 跨度换算)都从这个出口取清单,窗口长度只住在这一个函数里;返回值**必须仍是数组**(契约)。
 */
export function ancestorCommits(repoRoot, path) {
  return ancestorWindow(repoRoot, path).shas
}

/** 暂存区改动路径(删除项单列给 R2) */
export function stagedPaths(repoRoot) {
  const all = git(['-C', repoRoot, 'diff', '--cached', '--name-only', '--no-renames'])
    .split('\n')
    .filter(Boolean)
  const deleted = new Set(
    git(['-C', repoRoot, 'diff', '--cached', '--name-only', '--no-renames', '--diff-filter=D'])
      .split('\n')
      .filter(Boolean),
  )
  return { modified: all.filter((p) => !deleted.has(p)), deleted: [...deleted] }
}

/** 工作树 vs HEAD 的漂移路径清单。导出是为了让守门「开工前基线新鲜度自检(三轴)」的③轴
 *  复用同一形状,而不是在别处再抄一份 `git diff --name-only HEAD`(两处算同一件事必须共用一份实现)。 */
export function worktreeDirtyPaths(repoRoot) {
  return git(['-C', repoRoot, 'diff', '--name-only', 'HEAD', '--no-renames'], {
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .split('\n')
    .filter(Boolean)
}

/** 工作区内容 blob(批量;数量不齐则放弃比对,宁漏不误报) */
function worktreeBlobs(repoRoot, paths) {
  if (!paths.length) return new Map()
  const out = git(['-C', repoRoot, 'hash-object', '--stdin-paths'], {
    input: paths.map((p) => resolve(repoRoot, p)).join('\n') + '\n',
  })
    .split('\n')
    .filter(Boolean)
  if (out.length !== paths.length) return new Map()
  return new Map(paths.map((p, i) => [p, out[i]]))
}

/**
 * 核心判据。source='index' 比对暂存内容;source='worktree' 比对工作区内容。
 * 返回 [{path, commit}] —— commit 为被写回的那个历史版本。
 */
/**
 * 判"该路径的**工作树**副本处于哪种形态",用来决定失败提示能安全地建议什么。
 *
 * 起因(2026-09-26 实测):本门原有出口 ① 写着 `git restore --source=HEAD --worktree -- <文件>`,
 * 而我当场遇到的一格是「索引==祖先版本,而工作树是一份**不等于任何祖先**的真新内容」——
 * 也就是有人正在写这个文件、还没 add。那时执行出口 ① 会**直接抹掉别人未提交的内容**。
 * 一道给出会造成损失的出路的红门,和恒红门同罪(后者逼人跳门,前者逼人删数据)。
 *
 * 分类:
 *  - 'same-as-index'     工作树 == 索引 ⇒ 两者一样旧,对齐工作树无损;
 *  - 'ahead-of-index'    工作树 == HEAD 而索引旧 ⇒ 只需 `--staged` 对齐索引,动工作树是空操作;
 *  - 'lagging-ancestor'  工作树等于某祖先版本 ⇒ 属共享工作区滞后,可安全对齐;
 *  - 'uncommitted-novel' 工作树不等于索引/HEAD/任何祖先 ⇒ **他人在写**,禁止动工作树;
 *  - 'missing'           工作树没有该文件(删除态,本门只 warn)。
 */
export function classifyWorktree(repoRoot, p) {
  const idxSpec = `:${p}`
  const headSpec = `HEAD:${p}`
  const blobs = resolveBlobs(repoRoot, [idxSpec, headSpec])
  const idxB = blobs.get(idxSpec)
  const headB = blobs.get(headSpec)
  const wtB = worktreeBlobs(repoRoot, [p]).get(p)
  if (!wtB) return 'missing'
  if (wtB === idxB) return 'same-as-index'
  if (wtB === headB) return 'ahead-of-index'
  // 2026-10-25 起本分类走深档(窗口用尽即回落全历史):深于窗口的滞后副本也判得出
  // 'lagging-ancestor' —— 这正是"共享工作区滞后能被安全对齐"的前提(heal 的 blobInAncestry 同档)。
  // 只有全历史也取不到时才落 'uncommitted-novel':该标签的下游语义是"禁止建议 --worktree 对齐"
  // (保守方向),把"可能是更早祖先"归进"别动工作树"只会少给一条出路的建议,不会删别人的内容。
  const aw = ancestorWindow(repoRoot, p, { deep: true })
  if (aw.shas.length) {
    const ab = resolveBlobs(
      repoRoot,
      aw.shas.map((c) => `${c}:${p}`),
    )
    for (const v of ab.values()) if (v === wtB) return 'lagging-ancestor'
  }
  return 'uncommitted-novel'
}

/**
 * 核心判据(R1,见上)。source='index' 比对暂存内容;source='worktree' 比对工作区内容。
 * 返回 [{path, commit}] —— commit 为被写回的那个历史版本。**返回形状是外部契约**
 * (heal-worktree-tracked / check-baseline-freshness 都按数组用),G-806 不得改它。
 *
 * G-806 的 ② 底线:`windowLoss` 传数组进来 ⇒ **深档全历史取材失败**的路径被 push 成
 * `{path, window, seen, undetermined}`(逐条"未判定");深档取到全历史的路径不落这一档 ——
 * 取到了就已判过(命中判红/未命中判绿),不再冒充"窗口不足"。这一支不是判据的松紧,而是它的
 * 诚实面:没有它,"取材失败"与"真新编辑"在输出里长得一模一样(都安静地通过)。
 * 不传 windowLoss ⇒ 深档取材失败照旧上抛(整门 fail-closed),绝不静默吞。
 */
export function analyze(
  repoRoot,
  paths,
  { source = 'index', windowLoss = null, watermarkPass = null } = {},
) {
  const present = source === 'worktree' ? paths.filter((p) => existsSync(join(repoRoot, p))) : paths
  if (!present.length) return []

  const wt = source === 'worktree' ? worktreeBlobs(repoRoot, present) : new Map()
  if (source === 'worktree' && wt.size !== present.length) return []

  /**
   * 祖先窗口**只对"内容与 HEAD 不等"的路径取**(2026-09-29 改,是三本活文档进乘数级的前提)。
   * 旧写法对每个 present 路径无条件跑一次 `git log --max-count=40 -- <path>`,而"相等"的路径
   * 按定义不可能等于某个祖先版本 ⇒ 那次遍历纯属白付;把 PROJECT_PLAN.md / AGENTS.md / README.md
   * 收进 `MULTIPLIER_RE`(恒照判,不吃 300 预算)之后,这笔白付就落在**每一枚提交**头上。
   * 失效方向同时收窄了一格:旧写法里"某路径 `git log` 超时"会不分青红皂白把整轮抛成未判定,
   * 现在只有可疑路径才有资格触发那次读取 —— 而对"与 HEAD 逐字相同"的路径不判是**定义**,不是漏判。
   * `analyzeMerge` 保持原样(它只在合并上下文跑,且 ours/theirs 两侧本来都要取, lazify 它不省钱)。
   */
  const first = []
  for (const p of present) {
    first.push(source === 'index' ? `:${p}` : `HEAD:${p}`) // [i*2] 当前内容(或再次 HEAD,略)
    first.push(`HEAD:${p}`)
  }
  const blobs = resolveBlobs(repoRoot, first)
  const suspects = []
  let pre = 0
  for (const p of present) {
    const curSpec = first[pre]
    const headSpec = first[pre + 1]
    pre += 2
    const cur = source === 'index' ? blobs.get(curSpec) : wt.get(p)
    const head = blobs.get(headSpec)
    if (cur === undefined) continue
    if (!cur || !head) continue // 新增/取不到 → 不判
    if (cur === head) continue // 与 HEAD 一致,结构上不可能是回写
    suspects.push({ p, cur })
  }

  // 深档取材逐路径收口(2026-11-05):全历史取不到的路径不再把整轮上抛,而是落进
  // `windowLoss`(逐条"未判定")后继续判其余路径 —— 未判定既不折绿(exit 2 收口),也不因
  // 一枚坏对象把已经判红的路径一起丢掉。没有 windowLoss 可记时照旧上抛,保持"没账本不许吞"。
  const ancestry = new Map()
  const deepFailed = new Set()
  for (const { p } of suspects) {
    try {
      ancestry.set(p, ancestorWindow(repoRoot, p, { deep: true }))
    } catch (e) {
      if (!(e instanceof Undetermined)) throw e
      if (!windowLoss) throw e
      deepFailed.add(p)
      ancestry.set(p, { shas: [], truncated: true, window: windowFor(p) })
      windowLoss.push({ path: p, window: windowFor(p), seen: 0, undetermined: firstLine(e) })
    }
  }
  const more = []
  for (const { p } of suspects) for (const c of ancestry.get(p).shas) more.push(`${c}:${p}`)
  if (more.length) for (const [k, v] of resolveBlobs(repoRoot, more)) blobs.set(k, v)

  const violations = []
  for (const { p, cur } of suspects) {
    if (deepFailed.has(p)) continue // 已在取材处逐条点名;不再重复判/重复点名
    const aw = ancestry.get(p)
    const hit = aw.shas.find((c) => blobs.get(`${c}:${p}`) === cur)
    if (hit) {
      // 命中祖先 ⇒ 先问一次"这一步是不是只把水印补回来"(G-926)。放行只在
      // `watermarkReinjection` **量到** watermarkOnly 时生效;undetermined(读不到正文/超护栏)
      // 照旧判红 —— 放宽必须是有据的,"没量到"永远倒向严的那一侧(与 facePaths 同一条纪律)。
      const wi = r1WatermarkInfo(repoRoot, p, source)
      if (wi.watermarkOnly) {
        if (watermarkPass)
          watermarkPass.push({
            path: p,
            commit: hit.slice(0, 9),
            addedWatermark: wi.addedWatermark,
          })
      } else violations.push({ path: p, commit: hit.slice(0, 9) })
    } else if (aw.truncated && windowLoss)
      // 窗口用尽仍未命中 ⇒ "没抓到" ≠ "没有回写"。点名，不得静默（G-806 ②）。
      windowLoss.push({ path: p, window: aw.window, seen: aw.shas.length })
  }
  return violations
}

/**
 * R1 的水印补回型放行档(G-926,2026-10-19 立)。判据本体不住这里 —— 住在
 * `scripts/lib/stale-content-analysis.mjs` 的 `watermarkReinjection`(纯函数,落地器同一份);
 * 这里只负责**按自己的面取正文**:索引档取 `HEAD:p` 与 `:p`,工作树档(仅人工逃生舱)取
 * `HEAD:p` 与盘上副本。
 *
 * 只在"已经命中祖先"之后才付这次读取:普通路径(绝大多数提交的全部路径)一次也不多读,
 * 不会因为这一档把门的成本抬高。取不到/抛错 ⇒ 返回 `undetermined` 形态,调用方**不放宽**。
 *
 * @returns {{watermarkOnly:boolean, status:string, reason:string|null, addedWatermark:number,
 *            removed:number, addedOther:number, sample:string[]}}
 */
export function r1WatermarkInfo(repoRoot, p, source = 'index') {
  const fail = (reason) => ({
    status: 'undetermined',
    reason,
    watermarkOnly: false,
    addedWatermark: 0,
    removed: 0,
    addedOther: 0,
    sample: [],
  })
  // 工作树档(`--worktree`,仅人工逃生舱)**不走这一档**:按磁盘读正文来判放行,正是本门镜像
  // 形状锁钉住的那一型(「不得按磁盘读被审内容,共享工作树滞后即换结论」/守门 118)。
  // 方向是**不放宽**= 严的那一侧 —— 人工档多要一次说明,绝不是多放一次跳门(§0.10)。
  if (source !== 'index') return fail('水印补回档只按索引面取证;工作树档是人工逃生舱,照旧严格尺')
  let baseText = null
  let newText = null
  try {
    const m = catBatch(repoRoot, [`HEAD:${p}`, `:${p}`])
    baseText = m.get(`HEAD:${p}`) ?? null
    newText = m.get(`:${p}`) ?? null
  } catch (e) {
    return fail(`正文读取失败:${firstLine(e)}`)
  }
  return watermarkReinjection({ baseText, newText })
}

export function gitDirOf(repoRoot) {
  const d = git(['-C', repoRoot, 'rev-parse', '--git-dir']).trim()
  return /^[A-Za-z]:[\\/]/.test(d) || d.startsWith('/') ? d : resolve(repoRoot, d)
}

export function inRevertContext(repoRoot) {
  const gd = gitDirOf(repoRoot)
  return REVERT_CONTEXT_FILES.some((f) => existsSync(join(gd, f)))
}

/** 合并中取 theirs(MERGE_HEAD)的 sha;取不到返回 null(则退回整轮豁免) */
export function mergeHeadSha(repoRoot) {
  try {
    return (
      git(['-C', repoRoot, 'rev-parse', '--verify', 'MERGE_HEAD'], {
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim() || null
    )
  } catch {
    return null
  }
}

/**
 * 合并上下文里的窄判据 —— 取代旧的"整轮豁免"(2026-09-25)。
 *
 * 为什么旧口径必须收窄:R1 在 merge/cherry-pick/revert 上下文里被整轮跳过,是因为"这些
 * 操作的解析结果本就可能是历史内容";但**合并**恰好有一种形态不成立 —— 两父在某路径上
 * 逐字节一致时,合并对它无事可做,索引里那条与两父都不同的内容**不可能来自本次合并**。
 * 那一型正是共享工作区落后 HEAD 时最容易发生的事(本轮实测:合并期 `PROJECT_PLAN.md`
 * 的索引停在旧基线),而当时全链无人看守:守门 30c 判红是对的却只说"取 theirs",
 * 守门 84 自己豁免。
 *
 * 只判一种,且刻意保守:
 *   ① ours(P) == theirs(P)                 (两父一致 ⇒ 合并无事可做)
 *   ② index(P) != ours(P)                  (存在外来内容)
 *   ③ index(P) == P 的某个历史祖先版本      (= 回写;人工解冲突写进的新内容不满足 ③,放过)
 * 一侧缺该路径(add/delete 冲突)不判 —— 那本身就是需要人决定的形态。
 */
export function analyzeMerge(
  repoRoot,
  paths,
  mergeHead,
  { source = 'index', windowLoss = null, watermarkPass = null } = {},
) {
  if (!mergeHead || !paths.length) return []
  const present = source === 'worktree' ? paths.filter((p) => existsSync(join(repoRoot, p))) : paths
  if (!present.length) return []
  const wt = source === 'worktree' ? worktreeBlobs(repoRoot, present) : new Map()
  if (source === 'worktree' && wt.size !== present.length) return []

  // 与 analyze 同一条逐路径收口:合并上下文里某路径深档取材失败也只记该路径"未判定",
  // 不拖垮其余路径;没有 windowLoss 可记时照旧上抛(fail-closed)。
  const ancestry = new Map()
  const deepFailed = new Set()
  for (const p of present) {
    try {
      ancestry.set(p, ancestorWindow(repoRoot, p, { deep: true }))
    } catch (e) {
      if (!(e instanceof Undetermined)) throw e
      if (!windowLoss) throw e
      deepFailed.add(p)
      ancestry.set(p, { shas: [], truncated: true, window: windowFor(p) })
      windowLoss.push({ path: p, window: windowFor(p), seen: 0, undetermined: firstLine(e) })
    }
  }
  const specs = []
  for (const p of present) {
    specs.push(`:${p}`, `HEAD:${p}`, `${mergeHead}:${p}`)
    for (const c of ancestry.get(p).shas) specs.push(`${c}:${p}`)
  }
  const blobs = resolveBlobs(repoRoot, specs)

  const violations = []
  let i = 0
  for (const p of present) {
    const idxSpec = specs[i]
    const ours = blobs.get(specs[i + 1])
    const theirs = blobs.get(specs[i + 2])
    i += 3
    if (deepFailed.has(p)) continue // 已在取材处逐条点名;不再重复判/重复点名
    const cur = source === 'index' ? blobs.get(idxSpec) : wt.get(p)
    if (!cur || !ours || !theirs) continue // 删除/取不到/一侧无此路径 → 不判
    if (ours !== theirs) continue // 两父本就不同 → 合并产出任一或融合结果都正当
    if (cur === ours) continue // 与两父一致 → 无外来内容
    const aw = ancestry.get(p)
    const hit = aw.shas.find((c) => blobs.get(`${c}:${p}`) === cur)
    if (hit) {
      // 与 `analyze` 同一条水印补回档(G-926):两父一致而索引只是把署名补回来,不是把谁的
      // 改动写回旧态。尺子还是同一份(lib 的 `watermarkReinjection`),分支不同不许各判一次。
      const wi = r1WatermarkInfo(repoRoot, p, source)
      if (wi.watermarkOnly) {
        if (watermarkPass)
          watermarkPass.push({
            path: p,
            commit: hit.slice(0, 9),
            addedWatermark: wi.addedWatermark,
          })
      } else violations.push({ path: p, commit: hit.slice(0, 9) })
    } else if (aw.truncated && windowLoss)
      // 与 analyze 同一条 ② 底线:合并上下文里"窗口用尽没命中"同样不得静默成通过。
      windowLoss.push({ path: p, window: aw.window, seen: aw.shas.length })
  }
  return violations
}


/**
 * 生成物自述行 `// input: <路径> <hash>` 点名的那些输入,**在这一面**上存在吗?
 * 一次 `cat-file --batch-check` 问完(逐路径派生 git = fork 风暴,守门 118 同口径)。
 * 返回 Set(可为空集 = 面上确实一份都没有);git 问不到 ⇒ null,调用方**不放宽**,
 * 按旧严格尺判("没依据"永远只能往严的那一侧倒)。
 * @param {string} repoRoot 仓库根
 * @param {(rel:string)=>string} specOf 面规格(索引 `:p` / HEAD `HEAD:p`)
 * @param {string|null} text 被检正文(非生成物也照问,由 resurrectAnalysis 的条件②决定生不生效)
 */
function facePathsForGeneratedInputs(repoRoot, specOf, text) {
  const rels = new Set()
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const rel = resurrectInputPath(line)
    if (rel) rels.add(rel)
  }
  if (rels.size === 0) return new Set()
  const list = [...rels]
  const specs = list.map((r) => specOf(r))
  let got
  try {
    got = catBatchOids(repoRoot, specs, { maxBuffer: 1 << 28, timeout: 120000 })
  } catch {
    return null
  }
  const present = new Set()
  for (let i = 0; i < list.length; i++) if (got.get(specs[i])) present.add(list[i])
  return present
}

/**
 * R1r 的成本政策(门档自己的参数,**不是**判据的松紧):
 *  - `RESURRECT_GATE_MAX_BLOB_BYTES`:门档愿意读的单份正文上限。lib 那道 2MB 护栏是**落地器**的
 *    成本档;本门必须把活文档放进去判 —— 实测 HEAD 面 `PROJECT_PLAN.md` = 5,751,784 B、
 *    `README.md` = 3,125,548 B(2026-09-28 现读),沿 2MB 就会让**本票立项那一型**整族落"未覆盖",
 *    等于把尺子立在离案发现场最近的那条路上。抬到 8MB,超出的仍判"未覆盖"并点名。
 *  - `RESURRECT_PATH_BUDGET_BYTES`:单路径最多读多少祖先正文。超了就**按时间从近到远截断**
 *    (不是整条放弃)—— 截断只会少认几行复活 ⇒ 偏保守(可能漏判红,绝不凭空造红),
 *    且报告必须写出"取了最近 K/N 枚"。
 *  - `RESURRECT_RUN_BUDGET_BYTES`:一枚提交的总读取上限,超出的路径落**未判定**并点名。
 * 为什么要有这三个数而不是"全读":本门跑在 pre-commit 上,一台把提交拖到分钟级的门与一台恒红的门
 * 结局相同 —— 各会话走 --no-verify,连带全部守门对该提交作废(§12e/§12f)。
 */
export const RESURRECT_GATE_MAX_BLOB_BYTES = 8 << 20
export const RESURRECT_PATH_BUDGET_BYTES = 96 << 20
export const RESURRECT_RUN_BUDGET_BYTES = 192 << 20

/** 安全取一枚 ref 的 sha;取不到返回 null(由调用方按"无从对齐"处理,不猜)。 */
function revParseOr(repoRoot, ref) {
  try {
    return git(['-C', repoRoot, 'rev-parse', '--verify', ref]).trim() || null
  } catch {
    return null
  }
}

/**
 * R1r 主体:对**索引面**逐路径量"复活行",并与该文件在 HEAD 侧自身的存量比(差值棘轮)。
 *
 * 返回四个互不相交的桶(调用方必须分开渲染,不得合并且不得把任何一桶当"通过"):
 *  - `red`          复活行数 > 该文件 HEAD 侧存量 ⇒ 判红(本次把复活量加大 / 新引入复活路径)
 *  - `stock`        复活行数 ≤ 存量 ⇒ **只报数**(存量债不是本次提交带进来的,拦它=恒红门)
 *  - `uncovered`    按定义不在这条规则的射程(正文超行级尺寸护栏 / 二进制 / 无祖先版本)
 *  - `undetermined` 该判而没判成(git 派生失败、预算耗尽、无 HEAD^ 可比存量)—— 逐条点名原因
 *
 * 取材面纪律(守门 118):内容一律经 `face-reader`(`catBatchOids`/`catBatchSizes`/`catBatch`),
 * 且**同面同轮**(清单与正文在同一次运行里从同一个面取满),不散写 `git show`、不按磁盘读。
 * 成本:先用一次 `--batch-check` 把"暂存==HEAD"与超护栏的路径摘掉(绝大多数),只对真要判的
 * 路径读正文;祖先正文与 HEAD 正文走同一次 `cat-file --batch`。
 */
export function analyzeResurrect(
  repoRoot,
  paths,
  {
    mergeHead = null,
    maxBlobBytes = RESURRECT_GATE_MAX_BLOB_BYTES,
    pathBudgetBytes = RESURRECT_PATH_BUDGET_BYTES,
    runBudgetBytes = RESURRECT_RUN_BUDGET_BYTES,
  } = {},
) {
  const buckets = {
    red: [],
    stock: [],
    uncovered: [],
    undetermined: [],
    genInputFolds: [],
    watermarkFolds: [],
  }
  const pushU = (p, reason) => buckets.undetermined.push({ path: p, reason })
  if (!paths.length) return buckets

  // ① 只问 oid(一次 --batch-check):暂存与 HEAD 逐字节相同的路径不可能有复活,先摘掉。
  const oidSpecs = []
  for (const p of paths) {
    oidSpecs.push(`:${p}`, `HEAD:${p}`)
    if (mergeHead) oidSpecs.push(`${mergeHead}:${p}`)
  }
  let oids
  try {
    oids = catBatchOids(repoRoot, oidSpecs)
  } catch (e) {
    for (const p of paths) pushU(p, `oid 取材失败:${firstLine(e)}`)
    return buckets
  }
  const cand = []
  for (const p of paths) {
    const cur = oids.get(`:${p}`)
    const head = oids.get(`HEAD:${p}`)
    if (!cur || !head) {
      // 新增文件(HEAD 侧无此路径)/ 暂存删除 / unmerged:行级判据按定义无从对齐。
      // 与 R1 同向**不判红**,但必须**逐条报名** —— 只报一个计数就等于把"没判"藏进汇总里。
      buckets.uncovered.push({
        path: p,
        reason: !head
          ? 'HEAD 侧没有该路径(新增文件)⇒ 无"已删的行"可复活'
          : '暂存侧取不到 blob(删除态 / unmerged)⇒ 无从比对',
      })
      continue
    }
    if (cur === head) continue // 暂存 == HEAD ⇒ 无事发生
    if (mergeHead) {
      // 合并上下文里与 R1m 同一条窄判据:两父本就不同时,合并有权产出任一/融合结果。
      const theirs = oids.get(`${mergeHead}:${p}`)
      if (!theirs || theirs !== head) continue
    }
    cand.push(p)
  }
  if (!cand.length) return buckets

  // ② 祖先窗口:走 R1 用的同一个出口(窗口长度住在它内部,本门不重复数字)。
  //    G-806:存 `ancestorWindow` 的完整结果 —— 预算截断(取了 K/窗口枚)与**窗口用尽**(该路径
  //    还有比窗口更早的版本没被看)是两维,报告必须分开写;把后者混进"判过了"就是又一台瞎尺子。
  const winMap = new Map()
  const logFailed = new Set()
  for (const p of cand) {
    try {
      winMap.set(p, ancestorWindow(repoRoot, p))
    } catch {
      winMap.set(p, { shas: [], truncated: false, window: windowFor(p) })
      logFailed.add(p) // "读不到祖先"与"没有祖先"是两件事,后者才可能真是浅历史
    }
  }

  // ③ 一次 --batch-check 问齐所有可能要读的正文大小 ⇒ 读之前就把预算定下来
  const sizeSpecs = []
  for (const p of cand) {
    sizeSpecs.push(`:${p}`, `HEAD:${p}`, `HEAD^:${p}`)
    for (const c of winMap.get(p).shas) sizeSpecs.push(`${c}:${p}`)
  }
  let sizes
  try {
    sizes = catBatchSizes(repoRoot, sizeSpecs)
  } catch (e) {
    for (const p of cand) pushU(p, `正文大小取不到:${firstLine(e)}`)
    return buckets
  }

  const toRead = new Map()
  const winUsed = new Map() // path -> { used: sha[], total } —— 截断必须被报名,不得静默少扫
  const budgetSkipped = []
  let usedBytes = 0
  for (const p of cand) {
    if (logFailed.has(p)) {
      pushU(p, '祖先提交清单取不到(git log 未能运行)⇒ 复活行数无从量')
      continue
    }
    const sc = sizes.get(`:${p}`)
    const sh = sizes.get(`HEAD:${p}`)
    if (typeof sc !== 'number' || typeof sh !== 'number') {
      pushU(p, '暂存或 HEAD 侧正文取不到大小 ⇒ 无从判该路径是否在射程内')
      continue
    }
    if (Math.max(sc, sh) > maxBlobBytes) {
      buckets.uncovered.push({
        path: p,
        reason: `正文 ${Math.max(sc, sh)}B 超过门档单份正文上限 ${maxBlobBytes}B ⇒ 未读祖先(整 blob 判据 R1 仍照判)`,
      })
      continue
    }
    // 从**最近**的祖先往远处装箱:超预算就截断,而不是整条放弃。截断只少认复活行 ⇒ 偏保守,
    // 但它必须被写进报告(否则"用 3 枚祖先判"读起来像"用 40 枚判过")。
    // G-806:预算截断(取 K/窗口枚)与**窗口用尽**(该路径还有更早版本没被看)是两维,分开报名。
    const aw = winMap.get(p) ?? { shas: [], truncated: false, window: windowFor(p) }
    const all = aw.shas
    const exhausted = aw.truncated ? `(且该路径祖先深于窗口 ${aw.window} 枚 ⇒ 更早未取)` : ''
    const used = []
    let bytes = 0
    for (const c of all) {
      const s = sizes.get(`${c}:${p}`) ?? 0
      if (bytes + s > pathBudgetBytes) break
      bytes += s
      used.push(c)
    }
    if (used.length === 0 && all.length > 0) {
      // **有**祖先却一枚都读不进预算 ⇒ 这是"没判",不是"没有可对照的历史"(后者才是 out-of-scope)。
      // 两者混成一桶就是把"没读到"写成"查过了",本仓最高频的失效型。
      pushU(
        p,
        `单路径预算 ${pathBudgetBytes}B 不足以读最近一枚祖先正文(${sizes.get(`${all[0]}:${p}`) ?? '?'}B)⇒ 未判定${exhausted}`,
      )
      continue
    }
    if (usedBytes + bytes > runBudgetBytes) {
      budgetSkipped.push(p)
      continue
    }
    usedBytes += bytes
    winUsed.set(p, { used, total: all.length, exhausted: aw.truncated, window: aw.window })
    toRead.set(p, [`:${p}`, `HEAD:${p}`, ...used.map((c) => `${c}:${p}`)])
  }
  for (const p of budgetSkipped)
    pushU(p, `门档本轮总读取预算(${RESURRECT_RUN_BUDGET_BYTES}B)已耗尽 ⇒ 未判定(不是"没有复活")`)

  let texts = new Map()
  if (toRead.size) {
    try {
      texts = catBatch(repoRoot, [...toRead.values()].flat())
    } catch (e) {
      for (const p of toRead.keys()) pushU(p, `正文批量读取失败:${firstLine(e)}`)
      return buckets
    }
  }

  const flagged = []
  for (const p of toRead.keys()) {
    const { used, total, exhausted, window } = winUsed.get(p)
    const newText = texts.get(`:${p}`) ?? null
    // 生成物的输入清单档:先按**被审面**(此处 = 索引)量一次"这行点名的输入在不在面上"。
    // 面取不到 ⇒ null ⇒ 该档不生效,照旧严格尺(放宽必须是有据的,不能靠猜)。
    const facePaths = facePathsForGeneratedInputs(repoRoot, (rel) => `:${rel}`, newText)
    const r = resurrectAnalysis({
      baseText: texts.get(`HEAD:${p}`) ?? null,
      newText,
      maxBlobBytes,
      facePaths,
      path: p,
      ancestors: used.map((c) => ({
        commit: c.slice(0, 9),
        sha: c,
        text: texts.get(`${c}:${p}`) ?? null,
      })),
    })
    if (r.generatedInputOnFace > 0 || r.generatedInputOffFace > 0)
      buckets.genInputFolds.push({
        path: p,
        onFace: r.generatedInputOnFace,
        offFace: r.generatedInputOffFace,
        lines: r.generatedInputOnFaceLines ?? [],
      })
    // 水印结构档(G-926):折掉了几行、折的是哪几行,必须进账 —— 只报数不判红,但绝不静默。
    // 这一档与 genInputFolds 同族:判据"量到 0 行复活"里有一部分正是靠它才成 0 的。
    if (r.watermarkStructureCount > 0)
      buckets.watermarkFolds.push({
        path: p,
        count: r.watermarkStructureCount,
        lines: r.watermarkStructure ?? [],
      })
    if (r.status === 'undetermined') pushU(p, r.reason)
    else if (r.status === 'out-of-scope') buckets.uncovered.push({ path: p, reason: r.reason })
    else if (r.count > 0) flagged.push({ path: p, ...r, usedShas: used, total, exhausted, window })
    else if (used.length < total) {
      // 量到 0 行**但窗口被预算截断过** ⇒ 这是一个更弱的结论,不得与"用满窗口判过且干净"混成一色
      // (把"少看了"写成"看过了",与本仓最高频失效型同一条禁令)。
      buckets.uncovered.push({
        path: p,
        reason: `复活 0 行,但祖先窗口按预算只取最近 ${used.length}/${total} 枚 ⇒ 该结论覆盖不全${exhausted ? `(且窗口已用尽:该路径动过的提交深于 ${window} 枚 ⇒ 更早未取)` : ''}`,
      })
    } else if (exhausted) {
      // G-806:预算装得下整窗,但**窗口本身用尽**(该路径还有比窗口更早的版本没看)⇒ 量到 0 行
      // 同样只是"窗口内没查到"。没有这一支,深文件的小步回写(祖先正文都很小、旧版静默通过)照旧隐身。
      buckets.uncovered.push({
        path: p,
        reason: `复活 0 行,但祖先窗口(${window} 枚)已用尽、该路径更早的版本未取 ⇒ 覆盖不全,不是"判过且干净"`,
      })
    }
  }
  if (!flagged.length) return buckets

  // ④ 差值棘轮的锚点:同一把尺子量该文件**在 HEAD 侧自身**的复活行数(base=HEAD^,new=HEAD)。
  //    刻意把 HEAD/HEAD^ 从这一对的祖先窗口里剔掉 —— 不剔就会在窗口里的 HEAD 正文中找到"HEAD
  //    自己新加的行",anchor 恒等于 HEAD 的新增行数,棘轮被它自己喂饱(那是最隐蔽的一种假绿:
  //    门看起来在判,实则永远判不出"加大")。
  const headSha = revParseOr(repoRoot, 'HEAD')
  const headParentSha = revParseOr(repoRoot, 'HEAD^')
  let anchorTexts
  try {
    anchorTexts = catBatch(
      repoRoot,
      flagged.map((f) => `HEAD^:${f.path}`),
    )
  } catch (e) {
    for (const f of flagged) pushU(f.path, `HEAD^ 侧正文读取失败:${firstLine(e)} ⇒ 存量无从对齐`)
    return buckets
  }
  for (const f of flagged) {
    // 锚点那一次用的是**同一份**祖先正文(上面那一次 catBatch 已经读满,不重复派生),
    // 但窗口要剔掉 HEAD 与 HEAD^(理由见上 —— 不剔就是把棘轮喂给自己)。截断后的两侧同窗,
    // 所以比较仍然是同一把尺子的两端,只是两端的尺子都短一点(偏保守,且已在报告里报名)。
    const older = f.usedShas
      .filter((sha) => sha !== headSha && sha !== headParentSha)
      .map((sha) => ({ commit: sha.slice(0, 9), sha, text: texts.get(`${sha}:${f.path}`) ?? null }))
    const truncated = f.usedShas.length < f.total
    let anchor
    if (!headParentSha) {
      pushU(
        f.path,
        `复活 ${f.count} 行,但仓库没有 HEAD^(只有一枚提交)⇒ 无从量 HEAD 侧存量,不计红也不计绿`,
      )
      continue
    }
    if (older.length === 0) {
      // 窗口里比 HEAD^ 更早、且动过这条路径的提交为零 ⇒ HEAD 那一步结构上没有"更早可搬"的来源。
      anchor = { status: 'judged', count: 0, sample: [], commits: [] }
    } else {
      anchor = resurrectAnalysis({
        baseText: anchorTexts.get(`HEAD^:${f.path}`) ?? null,
        newText: texts.get(`HEAD:${f.path}`) ?? null,
        maxBlobBytes,
        path: f.path,
        // 锚点侧的面 = HEAD:两侧必须各按自己那面问"输入在不在面上"(§0.5 棘轮锚点的同尺前提),
        // 拿索引面去量 HEAD 侧就是把两把尺子叠成一把。
        facePaths: facePathsForGeneratedInputs(
          repoRoot,
          (rel) => `HEAD:${rel}`,
          texts.get(`HEAD:${f.path}`) ?? null,
        ),
        ancestors: older,
      })
    }
    if (anchor.status !== 'judged') {
      pushU(f.path, `复活 ${f.count} 行,但 HEAD 侧存量未判定:${anchor.reason ?? '(无原因)'}`)
      continue
    }
    const entry = {
      path: f.path,
      count: f.count,
      anchor: anchor.count,
      sample: f.sample,
      commits: f.commits,
      // 两档"折不计"的行必须随条目带上:红/存量两条通道渲染的都是这个 entry,而它此前不带
      // boilerplate —— `v.boilerplateCount > 0` 于是恒为假(undefined 比较),G-587 那条
      // 「少认了多少必须可见」在真正判红的那几行上**从来没打印过**。G-926 一并接回,并加水印结构档。
      boilerplateCount: f.boilerplateCount,
      boilerplate: f.boilerplate ?? [],
      watermarkStructureCount: f.watermarkStructureCount,
      watermarkStructure: f.watermarkStructure ?? [],
      truncated,
      windowUsed: f.usedShas.length,
      windowTotal: f.total,
      // G-806:两维分开 —— truncated=预算截断;windowExhausted=窗口用尽(更早版本没看)。
      windowExhausted: f.exhausted,
      windowDepth: f.window,
    }
    if (f.count > anchor.count) buckets.red.push(entry)
    else buckets.stock.push(entry)
  }
  return buckets
}

/** R1r 的四个桶渲染成报告行。顺序固定:红 → 存量 → 未覆盖 → 未判定,汇总行永远在最后。 */
function renderResurrect(rr) {
  const lines = []
  if (rr.red.length) {
    lines.push(
      `❌ [R1r] 检出 ${rr.red.length} 个路径把「HEAD 已删、祖先版本写过」的行搬进了暂存内容(混合体回写;整 blob 判据 R1 对这一型看不见):`,
    )
    for (const v of rr.red.slice(0, 30)) {
      const win = v.truncated
        ? `  [祖先窗口按预算取最近 ${v.windowUsed}/${v.windowTotal} 枚 ⇒ 只会少认,不会多认]`
        : ''
      // G-806:窗口用尽是另一维 —— 红行本就点名了祖先,但若窗口见底,余下的更早部分同样没判,如实补一句。
      const exh = v.windowExhausted ? `  [窗口 ${v.windowDepth} 枚已用尽:该路径更早的版本未取]` : ''
      lines.push(
        `   - ${v.path}  复活 ${v.count} 行(HEAD 侧自身存量 ${v.anchor} 行)${v.commits.length ? `  ← 见于祖先 ${v.commits.slice(0, 3).join(', ')}` : ''}${win}${exh}`,
      )
      for (const l of v.sample) lines.push(`       ↺ 复活: ${l}`)
      // G-587:样板档(骨架行/裸键值指令行)被内容性档排除后单独报数 —— 让"少认了多少"可见,
      // 不计证据、不判红,但也不静默(把"少看了"写成"没有"是本仓最高频失效型)。
      if (v.boilerplateCount > 0)
        lines.push(
          `       ↺ 另有 ${v.boilerplateCount} 行样板/骨架行不计证据(内容性档):${(
            v.boilerplate ?? []
          )
            .slice(0, 5)
            .map((s) => s.slice(0, 40))
            .join(' | ')}`,
        )
      if (v.watermarkStructureCount > 0)
        lines.push(
          `       ↺ 另有 ${v.watermarkStructureCount} 行水印结构行不计证据(G-926 档,识别口径 = watermark-lines.mjs):${(
            v.watermarkStructure ?? []
          )
            .slice(0, 3)
            .map((s) => s.slice(0, 40))
            .join(' | ')}`,
        )
    }
    if (rr.red.length > 30) lines.push(`   ... 另有 ${rr.red.length - 30} 个`)
    lines.push('   成因与 R1 同族(共享工作区滞后 HEAD 的副本被 `git add`),但**这一型 R1 看不见**:')
    lines.push(
      '   暂存内容并不等于任何祖先版本,它是"滞后副本 ⊕ 本次新增"的混合体 ⇒ 只有行级比对认得出。',
    )
    lines.push(
      '   出口 ① 取 HEAD 形态重新施加你的改动(活文档一律走 `node scripts/merge-live-doc.mjs --file <文档>`)',
    )
    lines.push(
      '   出口 ② 旁路落地用 `node scripts/object-space-land.mjs`(它带同一条行级守卫,不碰共享工作树)',
    )
    lines.push(
      `   出口 ③ 确属有意搬回这些行 → 显式 \`git revert\`/前向提交,或 ${SKIP_ENV}=1 并在提交信息写明理由`,
    )
  }
  if (rr.stock.length) {
    lines.push(
      `ℹ️  [R1r 只报数] ${rr.stock.length} 个路径的复活行数**不超过它在 HEAD 侧自身的存量**(差值棘轮:存量是别人欠的账,不是本次提交带进来的 ⇒ 当场判红就是一台恒红门):`,
    )
    for (const v of rr.stock.slice(0, 15))
      lines.push(
        `   - ${v.path}  复活 ${v.count} 行(HEAD 侧存量 ${v.anchor} 行)${v.truncated ? ` [祖先窗口取最近 ${v.windowUsed}/${v.windowTotal} 枚]` : ''}${v.windowExhausted ? ` [窗口 ${v.windowDepth} 枚用尽,更早未取]` : ''}`,
      )
    if (rr.stock.length > 15) lines.push(`   ... 另有 ${rr.stock.length - 15} 个`)
  }
  if (rr.uncovered.length) {
    lines.push(
      `ℹ️  [R1r 未覆盖] ${rr.uncovered.length} 个路径不在这条行级判据的射程内(**未覆盖 ≠ 通过**;整 blob 那一支仍照判):`,
    )
    for (const v of rr.uncovered.slice(0, 15)) lines.push(`   - ${v.path}: ${v.reason}`)
    if (rr.uncovered.length > 15) lines.push(`   ... 另有 ${rr.uncovered.length - 15} 个`)
  }
  if (rr.genInputFolds.length) {
    const n = rr.genInputFolds.reduce((a, v) => a + v.onFace, 0)
    const off = rr.genInputFolds.reduce((a, v) => a + v.offFace, 0)
    lines.push(
      `ℹ️  [R1r 生成物输入清单档] ${rr.genInputFolds.length} 个产物里 ${n} 行 \`// input:\` 点名的输入**确在被审面上**⇒ 不计回潮(重生成如实跟着面上输入集走,不是把谁写回旧态);面上已不存在的输入列着 ${off} 行(非零即照旧计入回潮并在此点名)。`,
    )
    for (const v of rr.genInputFolds.slice(0, 8))
      lines.push(
        `   - ${v.path}: 折 ${v.onFace} 行 / 面上无此输入 ${v.offFace} 行${v.lines.length ? `(如 ${v.lines[0].trim().slice(0, 90)}…)` : ''}`,
      )
  }
  if (rr.watermarkFolds.length) {
    const n = rr.watermarkFolds.reduce((a, v) => a + v.count, 0)
    lines.push(
      `ℹ️  [R1r 水印结构档] ${rr.watermarkFolds.length} 个路径共 ${n} 行逐字命中水印结构形态(横幅/载荷/纯零宽行)⇒ 不计复活证据(G-926:补回被 regeneration 洗掉的署名是 §5c 规定的修法,不是把谁写回旧态;识别口径唯一住在 watermark-lines.mjs,内容行一条不放宽)。`,
    )
    for (const v of rr.watermarkFolds.slice(0, 8))
      lines.push(
        `   - ${v.path}: 折 ${v.count} 行${v.lines.length ? `(如 ${v.lines[0].trim().slice(0, 90)}…)` : ''}`,
      )
    if (rr.watermarkFolds.length > 8) lines.push(`   ... 另有 ${rr.watermarkFolds.length - 8} 个`)
  }
  if (rr.undetermined.length) {
    lines.push(
      `❓ [R1r 未判定] ${rr.undetermined.length} 个路径**没读到结论**(不是"检查过且干净",不得被读成通过):`,
    )
    for (const v of rr.undetermined.slice(0, 15)) lines.push(`   - ${v.path}: ${v.reason}`)
    if (rr.undetermined.length > 15) lines.push(`   ... 另有 ${rr.undetermined.length - 15} 个`)
  }
  return lines
}

// ─────────────────────────────────────────────────────────────────────────────
// R1s「混合陈旧底稿」拦闸(P86,2026-11-01)。判据说明见文件头注;本区只放实现。
// 计行口径**不在这里重写**:行多重集差走 lib 的 `lineDeltaMaps`,重数走 `tallyLines`,
// 理由短语走 lib/deletion-intent 的唯一常量。本区只做"判"与"取材面的纪律"。
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 底稿探测上限(最近多少枚祖先版本参与"暂存是否完整包含它"的判定)与单路径读取预算。
 * 这两个数是**门档自己的成本参数**,不是判据的松紧:探测被截断会如实落"未覆盖"并点名
 * (截断只会少认底稿 ⇒ 偏保守,绝不凭空造红;但"少看了"绝不能写成"看过了")。
 */
export const MIXED_STALE_MAX_BASE_PROBES = 10
export const MIXED_STALE_PATH_BUDGET_BYTES = 32 << 20

/**
 * "暂存内容是否完整包含某枚祖先的正文"(多重集包含)= 陈旧底稿的**定义式**。
 * 这是本判据的牙,也是它不恒红的唯一原因:正常编辑必然删掉/改掉 HEAD 里现存的某一行,
 * 而被删的那行仍然存在于更早的祖先里 ⇒ 结构上过不了筛选。
 * `bases` 里正文取不到(null)的候选直接跳过(取不到 ≠ 包含);返回命中清单供报告点名。
 */
export function findStaleBase(stagedText, bases) {
  const staged = tallyLines(String(stagedText ?? ''))
  const hits = []
  let probed = 0
  for (const b of bases || []) {
    if (typeof b?.text !== 'string' || !b.text) continue
    probed++
    const base = tallyLines(b.text)
    if (base.size === 0) continue
    let ok = true
    for (const [line, n] of base) {
      if ((staged.get(line) ?? 0) < n) {
        ok = false
        break
      }
    }
    if (ok) hits.push(b.commit)
  }
  return { hit: hits.length > 0, commits: hits, probed }
}

/** `lineDeltaMaps` 的 removed 多重集展开成行数组(顺序 = 首次出现顺序;证据样本要用它)。 */
function expandRemoved(maps) {
  const out = []
  if (!maps) return out
  for (const [line, n] of maps.removed) for (let i = 0; i < n; i++) out.push(line)
  return out
}

/** 骨架/样板行(去空白后 < RESURRECT_MIN_LINE_LEN 字)不计证据但必须报数 —— 与 R1r 同一条拐点。 */
function splitByEvidence(lines) {
  const judged = []
  const boilerplate = []
  for (const l of lines) {
    if (String(l).trim().length >= RESURRECT_MIN_LINE_LEN) judged.push(l)
    else boilerplate.push(l)
  }
  return { judged, boilerplate }
}

/** HEAD 提交的完整信息(锚点侧的理由面),取不到返回 null(调用方按"信息面取不到"处理)。 */
function headCommitMessage(repoRoot) {
  try {
    return git(['-C', repoRoot, 'log', '-1', '--format=%B', 'HEAD'])
  } catch {
    return null
  }
}

/**
 * R1s 主体。返回四个互不相交的桶(调用方必须分开渲染,任何一桶都不得被读成"通过"):
 *  - `red`            本次比 HEAD 那一步删得更多(无理由删行数 > 锚点)⇒ 判红
 *  - `stock`          无理由删行数 ≤ 锚点 ⇒ 只报数(存量不是本次带进来的,拦它=恒红门)
 *  - `outOfSignature` 丢了行但**不是**"祖先 ⊕ 新增"形态 ⇒ 按正常编辑处置,只报数
 *  - `uncovered`      射程外(正文超门档上限 / 底稿探测被预算或上限截断)
 *  - `undetermined`   该判而没判成 ⇒ 调用方落 exit 2,绝不记绿
 *
 * @param {string} repoRoot 仓根
 * @param {string[]} paths 被审路径(= 索引面改动清单)
 * @param {{message?:string|null, maxBlobBytes?:number, pathBudgetBytes?:number,
 *          maxBaseProbes?:number, ledger?:object|null, today?:string}} opts
 */
export function analyzeMixedStale(repoRoot, paths, opts = {}) {
  const buckets = { red: [], stock: [], outOfSignature: [], uncovered: [], undetermined: [] }
  const pushU = (p, reason) => buckets.undetermined.push({ path: p, reason })
  if (!paths.length) return buckets
  const {
    message = null,
    maxBlobBytes = RESURRECT_GATE_MAX_BLOB_BYTES,
    pathBudgetBytes = MIXED_STALE_PATH_BUDGET_BYTES,
    maxBaseProbes = MIXED_STALE_MAX_BASE_PROBES,
    ledger = null,
    today = new Date().toISOString().slice(0, 10),
  } = opts
  if (ledger && ledger.broken) {
    for (const p of paths) pushU(p, `删除理由台账坏 ⇒ 理由无从核对:${ledger.broken}`)
    return buckets
  }
  const msg = messageReasonSection(message)

  // ① 只问 oid(一次 --batch-check):暂存与 HEAD 逐字节相同 ⇒ 结构上没有"HEAD 行丢失"。
  const oidSpecs = []
  for (const p of paths) oidSpecs.push(`:${p}`, `HEAD:${p}`)
  let oids
  try {
    oids = catBatchOids(repoRoot, oidSpecs)
  } catch (e) {
    for (const p of paths) pushU(p, `oid 取材失败:${firstLine(e)}`)
    return buckets
  }
  const cand = []
  for (const p of paths) {
    const cur = oids.get(`:${p}`)
    const head = oids.get(`HEAD:${p}`)
    // 新增文件(HEAD 侧无此路径)/ 暂存删除 / unmerged:没有"HEAD 有而暂存无"可言,按定义不判。
    if (!cur || !head) continue
    if (cur === head) continue
    cand.push(p)
  }
  if (!cand.length) return buckets

  // ② 底稿窗口:走 R1/R1r 同一个出口(窗口长度只住在 windowFor),只取最近 maxBaseProbes 枚。
  const winMap = new Map()
  for (const p of cand) {
    try {
      winMap.set(p, ancestorWindow(repoRoot, p))
    } catch {
      winMap.set(p, { shas: [], truncated: false, window: windowFor(p) })
    }
  }
  const probeBase = new Map()
  for (const p of cand) probeBase.set(p, (winMap.get(p).shas ?? []).slice(0, maxBaseProbes))

  // ③ 先问大小,再决定读什么(超大正文不读 —— 但必须落"未覆盖",不得静默当干净)。
  const sizeSpecs = []
  for (const p of cand) {
    sizeSpecs.push(`:${p}`, `HEAD:${p}`)
    for (const c of probeBase.get(p)) sizeSpecs.push(`${c}:${p}`)
  }
  let sizes
  try {
    sizes = catBatchSizes(repoRoot, sizeSpecs)
  } catch (e) {
    for (const p of cand) pushU(p, `正文大小取不到:${firstLine(e)}`)
    return buckets
  }
  const toRead = new Map()
  let usedBytes = 0
  for (const p of cand) {
    const sc = sizes.get(`:${p}`)
    const sh = sizes.get(`HEAD:${p}`)
    if (typeof sc !== 'number' || typeof sh !== 'number') {
      pushU(p, '暂存或 HEAD 侧正文大小取不到 ⇒ "HEAD 有而暂存无"的行级差集无从量')
      continue
    }
    if (Math.max(sc, sh) > maxBlobBytes) {
      buckets.uncovered.push({
        path: p,
        reason: `正文 ${Math.max(sc, sh)}B 超过门档单份上限 ${maxBlobBytes}B ⇒ 未读(整 blob 那一支 R1 仍照判)`,
      })
      continue
    }
    const used = []
    let bytes = 0
    for (const c of probeBase.get(p)) {
      const s = sizes.get(`${c}:${p}`) ?? 0
      if (bytes + s > pathBudgetBytes) break
      bytes += s
      used.push(c)
    }
    if (usedBytes + bytes > RESURRECT_RUN_BUDGET_BYTES) {
      pushU(p, '门档本轮总读取预算已耗尽 ⇒ 未判定(不是"没有混合底稿")')
      continue
    }
    usedBytes += bytes
    toRead.set(p, {
      specs: [`:${p}`, `HEAD:${p}`, ...used.map((c) => `${c}:${p}`)],
      used,
      total: probeBase.get(p).length,
      truncated: used.length < probeBase.get(p).length || (winMap.get(p).truncated ?? false),
    })
  }
  if (!toRead.size) return buckets
  let texts
  try {
    texts = catBatch(
      repoRoot,
      [...toRead.values()].flatMap((v) => v.specs),
    )
  } catch (e) {
    for (const p of toRead.keys()) pushU(p, `正文批量读取失败:${firstLine(e)}`)
    return buckets
  }

  // ④ 形态筛 + 行级差集。只有"丢行 ∧ 暂存 ⊇ 某祖先正文"才进入无理由判定。
  const judged = []
  const expired = []
  for (const p of [...toRead.keys()]) {
    const headText = texts.get(`HEAD:${p}`)
    const stagedText = texts.get(`:${p}`)
    if (typeof headText !== 'string' || typeof stagedText !== 'string') {
      pushU(p, 'HEAD 或暂存侧正文取不到 ⇒ 行级差集无从量')
      continue
    }
    const removed = expandRemoved(lineDeltaMaps(headText, stagedText))
    if (!removed.length) continue // 纯新增/纯修改:没有"HEAD 有而暂存无"的行
    const meta = toRead.get(p)
    const base = findStaleBase(
      stagedText,
      meta.used.map((c) => ({ commit: c, text: texts.get(`${c}:${p}`) ?? null })),
    )
    const ev = splitByEvidence(removed)
    if (!base.hit) {
      buckets.outOfSignature.push({
        path: p,
        removed: removed.length,
        probed: base.probed,
        truncated: meta.truncated,
        reason: `丢了 ${removed.length} 行 HEAD 内容,但暂存内容不是"某祖先版本 ⊕ 新增"的形态(在 ${base.probed} 枚祖先正文里找不到可被完整包含的底稿)⇒ 按正常编辑处置${meta.truncated ? '(底稿探测已截断,更早的祖先未看)' : ''}`,
      })
      continue
    }
    const unreasoned = []
    for (const line of ev.judged)
      if (!deletionLineReason(line, { section: msg.section, ledger, path: p, today, expired }))
        unreasoned.push(line)
    judged.push({
      path: p,
      removedTotal: removed.length,
      unreasoned,
      boilerplate: ev.boilerplate.length,
      commits: base.commits,
      truncated: meta.truncated,
    })
  }
  for (const e of expired)
    buckets.outOfSignature.push({
      path: e.path,
      removed: 0,
      probed: 0,
      truncated: false,
      reason: `台账里有命中指纹 ${e.prefix} 的条目但复核日已过期(${e.until} < ${today})⇒ 不算理由`,
    })
  if (!judged.length) return buckets

  // ⑤ 差值棘轮:锚点用同一把尺子量该文件在 HEAD 侧自身的"无理由删行"数。
  //    底稿窗口必须剔掉 HEAD 与 HEAD^ —— 不剔就会在窗口里找到 HEAD 自己的正文,锚点恒等于
  //    "HEAD 新增行数",棘轮被它自己喂饱(R1r 锚点同一条,那一课的注释更细)。
  const headSha = revParseOr(repoRoot, 'HEAD')
  const headParentSha = revParseOr(repoRoot, 'HEAD^')
  if (!headParentSha) {
    for (const j of judged)
      pushU(j.path, '仓库没有 HEAD^(只有一枚提交)⇒ 无从量 HEAD 侧存量,不计红也不计绿')
    return buckets
  }
  const anchorMsg = messageReasonSection(headCommitMessage(repoRoot))
  const anchorSpecs = []
  const olderByPath = new Map()
  for (const j of judged) {
    const older = (winMap.get(j.path).shas ?? [])
      .filter((c) => c !== headSha && c !== headParentSha)
      .slice(0, maxBaseProbes)
    olderByPath.set(j.path, older)
    anchorSpecs.push(`HEAD^:${j.path}`, `HEAD:${j.path}`)
    for (const c of older) anchorSpecs.push(`${c}:${j.path}`)
  }
  let anchorTexts
  try {
    anchorTexts = catBatch(repoRoot, anchorSpecs)
  } catch (e) {
    for (const j of judged) pushU(j.path, `锚点侧正文读取失败:${firstLine(e)}`)
    return buckets
  }
  for (const j of judged) {
    const parentText = anchorTexts.get(`HEAD^:${j.path}`)
    const headText = anchorTexts.get(`HEAD:${j.path}`)
    if (typeof parentText !== 'string' || typeof headText !== 'string') {
      pushU(j.path, 'HEAD^ 或 HEAD 侧正文取不到 ⇒ 存量无从对齐')
      continue
    }
    const headRemoved = expandRemoved(lineDeltaMaps(parentText, headText))
    const older = olderByPath.get(j.path) ?? []
    let anchor = 0
    if (headRemoved.length) {
      const base = findStaleBase(
        headText,
        older.map((c) => ({ commit: c, text: anchorTexts.get(`${c}:${j.path}`) ?? null })),
      )
      if (base.hit) {
        const ev = splitByEvidence(headRemoved)
        let n = 0
        for (const line of ev.judged)
          if (
            !deletionLineReason(line, { section: anchorMsg.section, ledger, path: j.path, today })
          )
            n++
        anchor = n
      }
    }
    const entry = {
      path: j.path,
      count: j.unreasoned.length,
      anchor,
      removedTotal: j.removedTotal,
      boilerplate: j.boilerplate,
      commits: j.commits.map((c) => c.slice(0, 9)),
      sample: j.unreasoned.slice(0, 3).map((l) => String(l).trim().slice(0, 100)),
      hints: j.unreasoned.slice(0, 3).map(deletionReasonHint),
      truncated: j.truncated,
      messageFace: msg.available,
    }
    if (j.unreasoned.length > anchor) buckets.red.push(entry)
    else if (j.unreasoned.length > 0) buckets.stock.push(entry)
  }
  return buckets
}

/** R1s 的四个桶渲染成报告行。顺序固定:红 → 存量 → 未覆盖/形态外 → 未判定。 */
export function renderMixedStale(ms) {
  const lines = []
  if (ms.red.length) {
    lines.push(
      `❌ [R1s] 检出 ${ms.red.length} 个路径是「陈旧底稿 ⊕ 本次新增」的混合体,并**静默丢掉了 HEAD 里他人已入库的行**(整 blob 判据 R1 对这一型看不见):`,
    )
    for (const v of ms.red.slice(0, 20)) {
      lines.push(
        `   - ${v.path}  无理由删掉 ${v.count} 行(HEAD 侧自身存量 ${v.anchor} 行)${v.commits.length ? `  底稿见祖先 ${v.commits.slice(0, 3).join(', ')}` : ''}`,
      )
      for (const l of v.sample) lines.push(`       ✂ 无理由删除: ${l}`)
      if (v.boilerplate > 0)
        lines.push(
          `       ↺ 另有 ${v.boilerplate} 行骨架/样板行(去空白后 <${RESURRECT_MIN_LINE_LEN} 字)不计证据,不在此判红`,
        )
    }
    if (ms.red.length > 20) lines.push(`   ... 另有 ${ms.red.length - 20} 个`)
    lines.push(
      '   成因:共享工作区里该文件的工作树副本滞后 HEAD,你又在自己的改动上提交了那份旧底稿。',
    )
    lines.push(
      '   出口 ① 取 HEAD 形态重新施加你的改动(活文档:`node scripts/merge-live-doc.mjs --file <文档>`)',
    )
    lines.push(
      '   出口 ② 旁路落地走 `node scripts/object-space-land.mjs`(blob 取 HEAD,不碰共享工作树)',
    )
    lines.push(
      `   出口 ③ 确属有意删掉这些行 → 提交信息写 \`${INTENTIONAL_DELETE_MARKER}\` 段并**逐行**贴指纹或原文,`,
    )
    lines.push(
      `        或登记 ${INTENTIONAL_DELETIONS_FILE}(sha256 前 8+ 位 + 出处;只存摘要,不存正文)`,
    )
    for (const v of ms.red.slice(0, 8))
      for (const h of v.hints || []) lines.push(`        ${v.path}  ↳ ${h}`)
    if (!ms.red[0].messageFace)
      lines.push(
        '   ⚠️ 本轮**提交信息面取不到**(pre-commit 阶段 git 尚未写出提交信息)⇒ 只能凭台账判;',
      )
    if (!ms.red[0].messageFace) lines.push('      需要按信息面判就显式给 `--message <文件|文本>`。')
  }
  if (ms.stock.length) {
    lines.push(
      `ℹ️  [R1s 只报数] ${ms.stock.length} 个路径的无理由删行数**不超过该文件 HEAD 侧自身的存量**(差值棘轮:存量是别人欠的账,当场判红就是恒红门):`,
    )
    for (const v of ms.stock.slice(0, 15))
      lines.push(`   - ${v.path}  无理由删 ${v.count} 行(HEAD 侧存量 ${v.anchor} 行)`)
    if (ms.stock.length > 15) lines.push(`   ... 另有 ${ms.stock.length - 15} 个`)
  }
  if (ms.uncovered.length) {
    lines.push(
      `ℹ️  [R1s 未覆盖] ${ms.uncovered.length} 个路径不在这条判据的射程内(**未覆盖 ≠ 通过**;整 blob 那一支 R1 仍照判):`,
    )
    for (const v of ms.uncovered.slice(0, 10)) lines.push(`   - ${v.path}: ${v.reason}`)
    if (ms.uncovered.length > 10) lines.push(`   ... 另有 ${ms.uncovered.length - 10} 个`)
  }
  if (ms.outOfSignature.length) {
    // 刻意**不逐枚点名**:这一桶是"判过了,结论是按正常编辑处置",不是"没判"。点名的义务只对
    // "没判成"(undetermined)与"判红"成立 —— 给每一次正常删除都印一行路径,报告会淹掉真信号,
    // 而"没判"与"判过且干净"的区别仍由下面的未判定桶守住(§0.3)。
    lines.push(
      `ℹ️  [R1s 形态外] ${ms.outOfSignature.length} 个路径丢了 HEAD 的行,但暂存内容不是"某个祖先版本 ⊕ 新增"的形态 ⇒ 按正常编辑处置(只报数,不点名)`,
    )
  }
  if (ms.undetermined.length) {
    lines.push(
      `❓ [R1s 未判定] ${ms.undetermined.length} 个路径**没读到结论**(不是"检查过且干净",不得被读成通过):`,
    )
    for (const v of ms.undetermined.slice(0, 15)) lines.push(`   - ${v.path}: ${v.reason}`)
    if (ms.undetermined.length > 15) lines.push(`   ... 另有 ${ms.undetermined.length - 15} 个`)
  }
  return lines
}

/**
 * `--message` / `IHUI_COMMIT_MSG_FILE` 的解析与"陈旧信息面"守卫。
 * 顺序:显式入参 → 环境变量。
 *
 * 2026-11-04 立:第三档 `<gitdir>/COMMIT_EDITMSG` **删除**。立因:共用工作区里它是**单份**文件,
 * 并发提交时 git 会把别席的消息写进去(26bc403762 / 67ed343 实测串号);而 pre-commit 阶段
 * git 还没写本席消息(实测该文件不存在),所以这一档读到的要么是上一条残留、要么是**别席在途
 * 消息** —— 两种都不该被当成本次的理由。旧档"与 HEAD 不同文 ⇒ 采用"正好把别席消息读成自己的。
 * 要显式声明理由请用 `--message` 或 `IHUI_COMMIT_MSG_FILE`(指向本席私有文件)。
 * 磁盘读取一律经 lib 的 `readTextFileIfExists`(门体不得出现 `readFileSync` —— M-3 形状锁,
 * 它守的是"被审正文不许按盘读";这里的两个面是**人为声明的理由**,不是被审正文)。
 */
export function resolveCommitMessage(repoRoot, explicit = null) {
  const pick = (v) => {
    if (typeof v !== 'string' || !v.trim()) return null
    const fromFile = readTextFileIfExists(resolve(repoRoot, v))
    return fromFile === null ? v : fromFile
  }
  return pick(explicit ?? process.env.IHUI_COMMIT_MSG_FILE)
}

/**
 * 结论行:有未判定/未覆盖时**必须带着它**,否则账面读起来像"全部判过且干净"。
 *  G-806 ② 的 R1 侧未判定(`windowLoss`,含深档取材失败)**不**走这一行:2026-11-05 起它统一落
 *  exit 2 并只打 `❓` 汇总 —— 未判定与"通过"在账面上必须长得不一样,不以 ✅ 尾注代偿。
 *  `r1WatermarkPass` 是 G-926 的那一维:整 blob 命中祖先、但按水印补回档放行的路径数 —— 它是**判过**的,
 *  只是结论是"放行";不写进结论行的话,一次带横幅补回的提交在账面上与"什么都没发生"同形。
 *  `r1WorktreeStock` 是 G-417② 的那一维:全量档工作树副本等于历史 blob 的路径数 —— 只报数不拦
 *  (机器状态,提交链由 --staged 面负责),但结论行必须带着它,不得读成"无历史版本回写"。
 *  `ms`(R1s,P86)是可选的混合陈旧底稿四桶:存量与形态外只报数,**未判定必须进尾注** ——
 *  否则一次"没判成"的提交在账面上读起来与"判过且干净"完全同形(§0.3)。 */
function verdictLine(modifiedCount, rr, r1WatermarkPass = 0, r1WorktreeStock = 0, ms = null) {
  const tail = []
  if (r1WatermarkPass) tail.push(`${r1WatermarkPass} 处水印补回型放行(R1,见上)`)
  if (r1WorktreeStock) tail.push(`${r1WorktreeStock} 处工作树副本等于历史版本只报数(全量档)`)
  if (rr?.undetermined.length) tail.push(`${rr.undetermined.length} 处未判定`)
  if (rr?.uncovered.length) tail.push(`${rr.uncovered.length} 处未覆盖`)
  if (rr?.stock.length) tail.push(`${rr.stock.length} 处复活只报数(存量)`)
  if (ms?.stock.length) tail.push(`${ms.stock.length} 处混合底稿删行只报数(存量)`)
  if (ms?.uncovered.length) tail.push(`${ms.uncovered.length} 处未覆盖(R1s)`)
  if (ms?.undetermined.length) tail.push(`${ms.undetermined.length} 处未判定(R1s)`)
  if (ms?.outOfSignature.length) tail.push(`${ms.outOfSignature.length} 处删行但非陈旧底稿形态`)
  return `✅ 反回退守门通过(判定 ${modifiedCount} 个文件,无历史版本回写)${tail.length ? ` —— 但其中 ${tail.join('、')},见上` : ''}`
}

// ─────────────────────────────────────────────────────────────────────────────
// G-806 巡检档 ②:窗口成本巡检(--window-probe)。逐路径放宽窗口会按路径数放大
// git log / cat-file 次数(本门同时判几百个暂存路径),扩容定档前必须先量
// "窗口 ×1 / ×2 / ×8 时取材耗时" —— probe 对真仓按三档量**同一条**取材路径
// (git log 取 window+1 枚探针 + 一次批量 cat-file 解 oid,与 ancestorWindow 同形),
// 只读不判、不落任何状态,**不改默认窗口**(默认仍是 ANCESTOR_WINDOW=40,扩容定档是下一票)。
// ─────────────────────────────────────────────────────────────────────────────
export const WINDOW_PROBE_TIERS = [40, 80, 320]
export const WINDOW_PROBE_DEFAULT_PATHS = ['PROJECT_PLAN.md']

/** 单档单路径的取材计时:分 log / cat 两段各记毫秒;读数失败折成 error 字段,不得静默成 0。 */
export function probeWindowOnce(repoRoot, path, window) {
  const t0 = performance.now()
  let shas = []
  let logError = null
  try {
    shas = git([
      '-C',
      repoRoot,
      'log',
      `--max-count=${window + 1}`,
      '--format=%H',
      'HEAD',
      '--',
      path,
    ])
      .split('\n')
      .filter(Boolean)
  } catch (e) {
    logError = firstLine(e)
  }
  const logMs = Math.round((performance.now() - t0) * 10) / 10
  let catMs = 0
  let resolved = 0
  let catError = null
  if (!logError && shas.length) {
    const t1 = performance.now()
    try {
      resolved = resolveBlobs(
        repoRoot,
        shas.slice(0, window).map((c) => `${c}:${path}`),
      ).size
    } catch (e) {
      catError = firstLine(e)
    }
    catMs = Math.round((performance.now() - t1) * 10) / 10
  }
  return {
    path,
    window,
    fetched: shas.length,
    truncated: !logError && shas.length > window,
    logMs,
    catMs,
    totalMs: Math.round((logMs + catMs) * 10) / 10,
    resolved,
    error: logError ?? catError,
  }
}

/** 三档巡检:每档每路径各量一次,返回按档展开的读数(自测断言与渲染共用同一份数据)。 */
export function runWindowProbe(
  repoRoot,
  paths = WINDOW_PROBE_DEFAULT_PATHS,
  tiers = WINDOW_PROBE_TIERS,
) {
  const out = []
  for (const w of tiers) for (const p of paths) out.push(probeWindowOnce(repoRoot, p, w))
  return out
}

/** 渲染:每档一行 + 每路径一行三档汇总,前缀 `[window-probe]` 机器可 grep。 */
export function renderProbe(results) {
  const lines = results.map((r) =>
    r.error
      ? `📊 [window-probe] path=${r.path} window=${r.window} error=${JSON.stringify(r.error)}`
      : `📊 [window-probe] path=${r.path} window=${r.window} log_ms=${r.logMs} cat_ms=${r.catMs} total_ms=${r.totalMs} commits=${r.fetched} truncated=${r.truncated}`,
  )
  for (const p of [...new Set(results.map((r) => r.path))]) {
    const tier = results.filter((r) => r.path === p)
    lines.push(
      `📊 [window-probe 汇总] path=${p} ` +
        tier.map((r) => `x${r.window}=${r.error ? 'ERR' : `${r.totalMs}ms`}`).join(' ') +
        (tier.some((r) => r.error) ? ' (有档报错,读数不完整)' : ''),
    )
  }
  return lines
}

// ─────────────────────────────────────────────────────────────────────────────
// G-806 巡检档 ①:成本读数。meter 只在一次 audit 运行期间累计 —— ancestorWindow 是
// 外部消费者(object-space-land / check-baseline-freshness)的共用出口,它们的调用
// 不该记到门的账上。truncated Map 是"截断报名"的收集口(同路径多通道只记一次)。
// ─────────────────────────────────────────────────────────────────────────────
let costMeter = null

function beginCostMeter() {
  costMeter = {
    t0: performance.now(),
    gitLog: 0,
    ancestorCommits: 0,
    truncated: new Map(),
    paths: 0,
  }
}

function endCostMeter() {
  const m = costMeter
  costMeter = null
  return {
    elapsedMs: Math.round((performance.now() - m.t0) * 10) / 10,
    gitLog: m.gitLog,
    ancestorCommits: m.ancestorCommits,
    truncated: m.truncated,
    paths: m.paths,
  }
}

/**
 * 成本读数的字段名(顺序 = 输出行里的顺序;`[成本读数]` 前缀是机器可 grep 的锚)。
 * §22c:镜像测试按字段名认读数时**只能引用这一份** —— 字段名在两处各写一遍,门加/改字段
 * 那天测试照绿,读数的账面价值(给扩容定档用的)就没人看守了。
 */
export const COST_READOUT_FIELDS = [
  'mode',
  'paths',
  'elapsed_ms',
  'git_log',
  'ancestor_commits',
  'window_truncated',
]

/** 机器可 grep 的一行成本读数(固定前缀 `[成本读数]`,key=value;挂在 audit 输出尾行)。 */
export function renderCostLine(cost, { mode }) {
  const valueOf = {
    mode,
    paths: cost.paths,
    elapsed_ms: cost.elapsedMs,
    git_log: cost.gitLog,
    ancestor_commits: cost.ancestorCommits,
    window_truncated: cost.truncated.size,
  }
  return `📊 [成本读数] ${COST_READOUT_FIELDS.map((k) => `${k}=${valueOf[k]}`).join(' ')}`
}

function auditInner(repoRoot, opts = {}) {
  const { staged } = opts
  const { modified, deleted } = staged
    ? stagedPaths(repoRoot)
    : { modified: worktreeDirtyPaths(repoRoot), deleted: [] }
  const lines = []
  let failed = false

  if (!modified.length) {
    if (deleted.length) lines.push(...deleteWarn(deleted))
    lines.push('✅ 反回退守门通过(无可判定文件)')
    return { code: 0, lines }
  }
  // 护栏只管普通文件;乘数级路径恒照判(见 MULTIPLIER_RE 上方实测成因)。
  const always = modified.filter(isMultiplierPath)
  const rest = modified.filter((p) => !isMultiplierPath(p))
  let judged = modified
  if (costMeter) costMeter.paths = judged.length
  if (rest.length > MAX_FILES) {
    lines.push(
      `ℹ️  普通文件 ${rest.length} 个 > 上限 ${MAX_FILES} ⇒ 本轮只判**乘数级** ${always.length} 个(它们的回写不会表现为少一个功能,而是让一批守门静默失效)`,
    )
    judged = always
    if (costMeter) costMeter.paths = judged.length
    if (!judged.length) {
      if (deleted.length) lines.push(...deleteWarn(deleted))
      lines.push('✅ 反回退守门通过(超限跳过普通文件,无乘数级路径待判)')
      return { code: 0, lines }
    }
  }

  const exempt = inRevertContext(repoRoot)
  const mergeHead = exempt ? mergeHeadSha(repoRoot) : null
  // MERGE_HEAD 存在但 rev-parse 解不出来 ⇒ 这是"合并父取不到",不是"没有合并"。
  // 改前会落到下面的 `else` 分支,按 cherry-pick/revert/rebase 整轮豁免并判绿 ——
  // 把"没读到合并面"写成"病人不是这型病"(§0.3/§0.4)。
  if (exempt && existsSync(join(gitDirOf(repoRoot), 'MERGE_HEAD')) && !mergeHead) {
    lines.push('⏭ 未判定:MERGE_HEAD 存在但取不到合并父 ⇒ 不得按 cherry-pick/revert/rebase 豁免')
    return { code: 2, lines }
  }
  const src = staged ? 'index' : 'worktree'
  let violations = []
  /**
   * G-806 ② 的收集口:窗口内未命中、且窗口确证用尽、**深档也没取到全历史**(取不到才落这一档)的路径。
   * 2026-10-25 起 R1/R1m 默认走深档(窗口用尽即回落全历史),所以这一档只剩"全历史也读不到"的
   * 真·未判定;它**不判红**(没取证就定罪等于冤判),但**必须逐条点名并带进结论行** ——
   * 旧行为是让这一型安静地通过,账面与"真新编辑"完全同形,而"把没判写成判过了"是本仓
   * 最高频的失效型(§12e/守门 94/103/118 一脉)。
   */
  const windowLoss = []
  /**
   * G-926 的放行收集口:R1/R1m 里"命中祖先,但相对 HEAD 一行没少、多的行逐字全是水印结构行"的路径。
   * 它**不判红**(照 §5c 补署名的合法修法),但必须逐条点名 —— 放行量看不见,就等于把这条档
   * 变成一处无人看守的豁免(§0.7「豁免必须验过才免且会到期」同一条禁令的反面:这里是有据的窄档,
   * 不是开关,所以账上要留痕)。
   */
  const watermarkPass = []
  if (!exempt) violations = analyze(repoRoot, judged, { source: src, windowLoss, watermarkPass })
  else if (mergeHead) {
    violations = analyzeMerge(repoRoot, judged, mergeHead, {
      source: src,
      windowLoss,
      watermarkPass,
    })
    lines.push(
      `⚠️  合并上下文中:R1 未整轮豁免,改判"两父一致而暂存内容等于历史版本"(theirs=${mergeHead.slice(0, 9)}) —— 待判 ${judged.length} 个路径,命中 ${violations.length} 枚`,
    )
  } else lines.push('⚠️  处于 cherry-pick/revert/rebase 上下文,R1 本轮豁免')
  /**
   * R1r(复活行)—— 只判**索引面**。全量档判的是工作树副本,而"盘上的副本长什么样"是机器状态,
   * 提交者结构上满足不了(AGENTS §12e:与本次提交无关的恒红门唯一结局是各会话 --no-verify,
   * 连带废掉全部守门)。cherry-pick/revert/rebase 仍随 R1 一并豁免(取历史内容本就是其语义);
   * 合并上下文里走同一条窄判据(两父一致才判),由 analyzeResurrect 的 mergeHead 分支实现。
   */
  let rr = null
  if (staged) {
    if (!exempt || mergeHead)
      rr = analyzeResurrect(repoRoot, judged, mergeHead ? { mergeHead } : {})
    else lines.push('⚠️  [R1r] 随 R1 一并豁免(cherry-pick/revert/rebase 上下文)')
    if (rr) {
      lines.push(...renderResurrect(rr))
      if (rr.red.length) failed = true
    }
  } else if (!exempt || mergeHead) {
    lines.push('ℹ️  [R1r] 复活行判据只判索引面(--staged);全量档的工作树副本属机器状态,判红即恒红门')
  }
  /**
   * R1s(混合陈旧底稿,P86)—— 与 R1r 同一条面纪律:只判索引面。合并/cherry-pick/revert/rebase
   * 上下文整轮豁免(合并结果相对 ours 少行本就是合并语义,那一族归门 100/168)——豁免必须打印,
   * 否则"没判"在账面上与"判过且干净"同形。
   */
  let ms = null
  if (staged) {
    if (!exempt) {
      ms = analyzeMixedStale(repoRoot, judged, {
        message: resolveCommitMessage(repoRoot, opts?.message ?? null),
        ledger: readDeletionLedger(repoRoot),
      })
      lines.push(...renderMixedStale(ms))
      if (ms.red.length) failed = true
    } else lines.push('⚠️  [R1s] 随 R1 一并豁免(merge/cherry-pick/revert/rebase 上下文)')
  } else {
    lines.push(
      'ℹ️  [R1s] 混合陈旧底稿判据只判索引面(--staged);工作树副本属机器状态,也不是本次提交内容',
    )
  }
  if (violations.length) {
    // G-417②(2026-10-23)面纪律:R1 判红只认索引面。全量档比的是盘上工作树副本 —— 机器状态,
    // 与 R1r"只判索引面"(见上)同一条 §12e 理由:别席在飞文件只要恰好等于某历史 blob,
    // 全量档就恒红、红得与任何提交无关。全量档命中只报数并逐条点名;--staged 面文案与判红逐字不变。
    if (staged) failed = true
    lines.push(
      staged
        ? `❌ 检出 ${violations.length} 个文件的暂存内容等于其**历史提交版本**(= 把别人的改动写回旧态):`
        : `⚠️  [全量档·只报数不拦] ${violations.length} 个路径的工作树副本等于其历史提交版本(盘上副本属机器状态,非本次提交内容;提交门禁由 --staged 面按索引 blob 拦,§12e,与 R1r 同一条面纪律)—— 待各路径持有人自行处置:`,
    )
    for (const v of violations.slice(0, 30)) lines.push(`   - ${v.path}  ==  ${v.commit}`)
    if (violations.length > 30) lines.push(`   ... 另有 ${violations.length - 30} 个`)
    lines.push('')
    lines.push(
      '   最常见成因:共享工作区落后 HEAD(converge 只推进 index 不 checkout)→ 提交的是旧基线。',
    )
    /**
     * 出口按**工作树形态**分流。原提示无条件先建议 `git restore --source=HEAD --worktree`,
     * 而"索引旧 / 工作树是别人未提交的真新内容"这一格里,照它做就是替别人删掉未提交的工作。
     * 判错的代价不是多一行报告,是丢内容 —— 所以这一格必须被识别出来并给出不同的出路。
     */
    const novel = new Set(
      violations
        .filter((v) => classifyWorktree(repoRoot, v.path) === 'uncommitted-novel')
        .map((v) => v.path),
    )
    lines.push('   正确做法:')
    if (novel.size < violations.length) {
      lines.push('     ① 先对齐该文件(仅当其中没有你自己的未提交改动):')
      lines.push('        git restore --source=HEAD --worktree -- <文件>')
      lines.push('        再重新施加你的改动;')
    }
    if (novel.size) {
      lines.push(`     ⚠️ 其中 ${novel.size} 个路径的**工作树副本不等于该文件任何祖先版本** ——`)
      lines.push('        那不是工作区滞后,是有人正在写、还没 `add`。这一格**禁止** --worktree:')
      lines.push('        那等于替别人把工作树里未提交的新内容抹掉。安全出口只有两条:')
      lines.push('          · 只对齐索引、不动工作树:git restore --staged -- <文件>')
      lines.push('          · 或等该文件持有者自己 add 新版本再提交(活文档走这条)')
      for (const p of [...novel].slice(0, 8)) lines.push(`          ! ${p}`)
      if (novel.size > 8) lines.push(`          … 另有 ${novel.size - 8} 个`)
    }
    lines.push('     ② 确属有意回退 → 改用 `git revert <commit>` 生成前向提交,')
    lines.push(`        或 ${SKIP_ENV}=1 并在提交信息里写明理由。`)
  }
  if (windowLoss.length) {
    lines.push(
      `❓ [R1 未判定] ${windowLoss.length} 个路径本轮没有取得结论 ⇒ 不等于"没有回写",不得读成通过:`,
    )
    for (const v of windowLoss.slice(0, 15))
      lines.push(
        v.undetermined
          ? `   - ${v.path}: 深档全历史取材失败 ⇒ 未判定(${v.undetermined})`
          : `   - ${v.path}: 窗口 ${v.window} 枚用尽仍未逐字节命中(该路径更早的版本在窗口外,未判)`,
      )
    if (windowLoss.length > 15) lines.push(`   ... 另有 ${windowLoss.length - 15} 个`)
    lines.push(
      '   出路:人工核对该路径更早的历史版本(`git log -- <文件>`),或修好 git 取材(坏对象/坏 ref)后重跑;',
    )
    if (windowLoss.some((v) => !v.undetermined))
      lines.push(
        '   热档(三本活文档)已走深窗口 ANCESTOR_WINDOW_HOT,仍报这一型说明回写点深于该窗口。',
      )
  }
  if (watermarkPass.length) {
    lines.push(
      `ℹ️  [R1 水印补回型放行] ${watermarkPass.length} 个路径整 blob 等于某祖先版本,但相对 HEAD **一行没少**、多的行逐字全是水印结构行 ⇒ 这是 §5c 规定的「clean → inject」修法,不是回退(判据 = watermarkReinjection,阳性对照:少一行正文即照红):`,
    )
    for (const v of watermarkPass.slice(0, 15))
      lines.push(`   - ${v.path}: 补回 ${v.addedWatermark} 行水印(等于祖先 ${v.commit})`)
    if (watermarkPass.length > 15) lines.push(`   ... 另有 ${watermarkPass.length - 15} 个`)
  }
  /**
   * G-806 ③ 截断报名:凡本轮有路径的祖先清单被窗口上限截断(确证窗外还有更老的
   * "动过该路径"的提交),就在这里逐条点名路径与窗口值 —— 不论它最终判红、判绿还是
   * 未判定。判红里它是无害的补充(已经红了),判绿里它是"这次只看到了最近 W 枚"的
   * 唯一账面痕迹;没有这一块,窗口深度就永远只有写门的人知道。成本读数行尾的
   * window_truncated 是同一事实的计数面,两者必须同源(meter 的同一个 Map)。
   */
  if (costMeter?.truncated.size) {
    lines.push(
      `⚠️  [窗口截断] ${costMeter.truncated.size} 个路径的祖先清单被浅窗口上限截断(更早的版本浅窗口内未取;两条通道判别力不同,别读混):`,
      '   R1(整 blob 通道):窗口用尽即回落全历史 ⇒ 深于窗口的回写照判红;全历史也取不到则该路径逐条落「R1 未判定」,两者都不因截断放行;',
      '   R1r(读祖先正文通道):仍只在窗口内读祖先 ⇒ 深于窗口的那一段覆盖不到(未覆盖 ≠ 通过,不是"判过且干净")。',
    )
    for (const [p, w] of costMeter.truncated) lines.push(`   - ${p}: 窗口 ${w} 枚用尽`)
  }
  if (deleted.length) lines.push(...deleteWarn(deleted))
  // 2026-10-27 补:此前"有路径没判成"(`undetermined`)整轮仍返回 code 0 —— 结论行虽带着
  // "N 处未判定"的尾注,但**退出码是绿的**,调用方(含批量执行器)按退出码记账 ⇒ 把"没判"
  // 记成了"判过且通过",正是 §0.3 明令禁止的那一型。未判定档现在落 exit 2(既不记绿也不冒红,
  // 与真判红的 exit 1 分开),并已在上面逐条点名路径。
  // R1(深档取材失败)/R1r/R1s 的未判定同类、同权:三桶相加,任一非零都不出合格证 ——
  // 此时**不打 ✅ 结论行**(未判定与"通过"在账面上必须长得不一样),只打 ❓ 未判定汇总。
  const undeterminedCount =
    (rr?.undetermined?.length ?? 0) + (ms?.undetermined?.length ?? 0) + windowLoss.length
  if (!failed && undeterminedCount > 0) {
    lines.push(
      `❓ [未判定] ${undeterminedCount} 个路径没有取得结论(R1 ${windowLoss.length} 处 / R1r ${rr?.undetermined?.length ?? 0} 处 / R1s ${ms?.undetermined?.length ?? 0} 处)⇒ 本门本次不出具合格证(exit 2,` +
        `不是"检查过且干净",也不是判红),上面已逐条点名`,
    )
  } else if (!failed) {
    lines.push(
      verdictLine(modified.length, rr, watermarkPass.length, staged ? 0 : violations.length, ms),
    )
  }
  return { code: failed ? 1 : undeterminedCount > 0 ? 2 : 0, lines }
}

/**
 * audit 的巡检档包装(G-806 ③):整轮包一层成本读数 —— 耗时与逐路径祖先取材在 meter 里
 * 现算,输出尾行固定多一行机器可 grep 的 `[成本读数]`。返回形状({code, lines})是外部
 * 契约,不因包装漂;auditInner 抛出时不打读数(meter 在 finally 里照常复位,不留脏状态)。
 */
export function audit(repoRoot, opts = {}) {
  const mode = opts?.staged ? 'staged' : 'worktree'
  beginCostMeter()
  // 一轮一次的祖先清单缓存(见 ancestorWindow 上方):同一路径被 R1/R1r/R1s 三条通道各取一次,
  // 缓存把这三次合成一次取材 —— 判据一字不改,只是不再为同一份清单付三遍子进程。
  beginWindowCache()
  let out
  try {
    out = auditInner(repoRoot, opts)
  } finally {
    endWindowCache()
    const cost = endCostMeter()
    if (out) out.lines.push(renderCostLine(cost, { mode }))
  }
  return out
}

function deleteWarn(deleted) {
  return [
    `⚠️  [warn] 本次暂存删除 ${deleted.length} 个 HEAD 中存在的路径`,
    '   (宿主层会静默删工作区文件 —— 提交前逐个确认是有意的 `git rm`,不是在役文件被外部清掉)',
    '   ' + deleted.slice(0, 15).join(', ') + (deleted.length > 15 ? ' …' : ''),
  ]
}

/** 独立临时仓端到端演练:真造一次「旧内容被暂存」,必须判红并点名 */
function selfTestRun() {
  const root = mkScratch('stale-revert-drill-')
  const repo = join(root, 'repo')
  mkdirSync(repo, { recursive: true })
  const g = bindRepoGit(git, repo)
  // 演练仓里后续还要用"只提交这一条路径"的形态(不带 pathspec 的 `commit -a` 会把前面例子
  // 留在索引里的东西一并提交掉,HEAD 一漂,后面每一条断言都读不准)。
  const commitOnly = (rel, msg) => {
    g(['add', '--', rel])
    g(['commit', '-qm', msg, '--', rel])
  }
  // 登记侧走共用出口 scripts/lib/selftest-registrant.mjs(R-EXIST):thunk 族 + 消费循环求值。
  const { t: check, report } = makeRegistrar()
  try {
    g(['init', '-q', '--initial-branch=main'])
    // 演练仓必须关掉 autocrlf,否则全局配置会把 LF 改写并在 stderr 刷噪音
    g(['config', 'core.autocrlf', 'false'])
    g(['config', 'user.email', 't@t'])
    g(['config', 'user.name', 't'])
    writeFileSync(join(repo, 'a.ts'), 'v1\n')
    writeFileSync(join(repo, 'keep.ts'), 'keep\n')
    g(['add', '-A'])
    g(['commit', '-qm', 'A: v1'])
    writeFileSync(join(repo, 'a.ts'), 'v2\n')
    g(['commit', '-qam', 'B: v2'])
    g(['add', '-A'])

    writeFileSync(join(repo, 'a.ts'), 'v3-new\n')
    g(['add', '-A'])
    check('1 真新编辑不误报', analyze(repo, ['a.ts']).length === 0)

    writeFileSync(join(repo, 'a.ts'), 'v1\n')
    g(['add', '-A'])
    const v = analyze(repo, ['a.ts'])
    check('2 写回 v1 判红且点名', v.length === 1 && v[0].path === 'a.ts')

    /**
     * 5e–5h 工作树形态分类。它决定失败提示**敢不敢**建议 `--worktree`:
     * 对"索引旧、工作树是别人未提交的真新内容"那一格建议对齐工作树,等于替别人删掉未提交的工作。
     * 四条各占一个真实形态,缺一即说明分类有一格没被证明。
     */
    check(
      '5e 索引与工作树同为旧版 ⇒ same-as-index(可安全对齐工作树)',
      classifyWorktree(repo, 'a.ts') === 'same-as-index',
    )
    writeFileSync(join(repo, 'a.ts'), 'v4-never-committed\n')
    check(
      '5f 工作树不等于索引/HEAD/任何祖先 ⇒ uncommitted-novel(禁止建议 --worktree)',
      classifyWorktree(repo, 'a.ts') === 'uncommitted-novel',
    )
    writeFileSync(join(repo, 'a.ts'), 'v2\n')
    check(
      '5g 工作树==HEAD 而索引仍旧版 ⇒ ahead-of-index(只该对齐索引,动工作树是空操作)',
      classifyWorktree(repo, 'a.ts') === 'ahead-of-index',
    )
    g(['add', '-A']) // 索引追平 HEAD=v2,为下一条造"只有工作树落后"的形态
    writeFileSync(join(repo, 'a.ts'), 'v1\n')
    check(
      '5h 工作树等于祖先而索引仍是 HEAD ⇒ lagging-ancestor(共享工作区滞后,可安全恢复)',
      classifyWorktree(repo, 'a.ts') === 'lagging-ancestor',
    )
    writeFileSync(join(repo, 'a.ts'), 'v2\n')
    g(['add', '-A'])

    writeFileSync(join(repo, 'a.ts'), 'v2\n')
    g(['add', '-A'])
    check('3 等于 HEAD 当前版本不判', analyze(repo, ['a.ts']).length === 0)

    writeFileSync(join(repo, 'n.ts'), 'brand-new\n')
    g(['add', '-A'])
    check('4 新增文件不判', analyze(repo, ['n.ts']).length === 0)

    g(['commit', '-qm', 'C'])
    writeFileSync(join(repo, 'a.ts'), 'v1\n')
    g(['add', '-A'])
    const gd = gitDirOf(repo)
    const headSha = g(['rev-parse', 'HEAD']).trim()

    // ── 合并上下文三对照(旧口径是"整轮豁免",2026-09-25 收窄后必须能分辨这三种)──
    // 先造一枚真正的 theirs 分支(它的 a.ts 与 ours 不同),再造回"旧基线回写"的暂存态。
    g(['checkout', '-q', 'HEAD', '--', 'a.ts']) // 暂存复位到 HEAD(v2),丢弃演练态
    g(['checkout', '-qb', 'theirs'])
    writeFileSync(join(repo, 'a.ts'), 'theirs-v9\n')
    g(['commit', '-qam', 'T: v9'])
    const theirsSha = g(['rev-parse', 'HEAD']).trim()
    g(['checkout', '-q', 'main'])
    writeFileSync(join(repo, 'a.ts'), 'v1\n') // 又一回写:索引=v1,而 ours=v2
    g(['add', '-A'])

    writeFileSync(join(gd, 'MERGE_HEAD'), theirsSha + '\n')
    check(
      '5a 合并中且两父本就不同 ⇒ 放过(合并有权产出任一/融合结果)',
      inRevertContext(repo) && audit(repo, { staged: true }).code === 0,
    )

    writeFileSync(join(gd, 'MERGE_HEAD'), headSha + '\n')
    const m1 = audit(repo, { staged: true })
    check('5b 两父一致而索引等于历史版本 ⇒ 判红(旧口径在这里整轮豁免,即盲区)', m1.code === 1)
    check('5c 命中时点名该路径与回到的版本', m1.lines.join('\n').includes('a.ts'))

    writeFileSync(join(repo, 'a.ts'), 'hand-resolved-fresh\n') // 人工解冲突写进的新内容
    g(['add', '-A'])
    check(
      '5d 两父一致而索引是**新写的内容**(非任何历史版本)⇒ 放过(正当解冲突)',
      audit(repo, { staged: true }).code === 0,
    )
    rmSync(join(gd, 'MERGE_HEAD'), { force: true })
    writeFileSync(join(repo, 'a.ts'), 'v1\n')
    g(['add', '-A'])
    check('6 清理后同一暂存判红', audit(repo, { staged: true }).code === 1)

    writeFileSync(join(gd, 'CHERRY_PICK_HEAD'), headSha + '\n')
    check(
      '6b cherry-pick 上下文仍整轮豁免(收窄只针对 merge)',
      audit(repo, { staged: true }).code === 0,
    )
    rmSync(join(gd, 'CHERRY_PICK_HEAD'), { force: true })

    g(['rm', '-q', '--cached', 'keep.ts'])
    const { modified, deleted } = stagedPaths(repo)
    check('7 删除走 warn 不入 R1', !modified.includes('keep.ts') && deleted.includes('keep.ts'))

    writeFileSync(join(repo, 'a.ts'), 'v3-new\n')
    g(['add', '-A'])
    check('8 worktree 源同样判新编辑', analyze(repo, ['a.ts'], { source: 'worktree' }).length === 0)

    // ── G-806 巡检档:截断报名 + 成本读数 + probe 三档形态 ──
    // 9:造 45 枚(窗口+5)提交的深路径,把第 1 枚(v1)写回暂存区 —— v1 在窗口 40 之外,
    //    R1 判不了红(窗外无从取证),但输出必须点名路径与窗口值、必须报截断,成本读数行
    //    必须在场;结论行必须带"窗口不足"尾注 —— 哪一格缺了都是"把没判写成判过了"。
    const G806_DEPTH = ANCESTOR_WINDOW + 5
    writeFileSync(join(repo, 'deep.ts'), 'v1\n')
    g(['add', '-A'])
    g(['commit', '-qm', 'D1'])
    for (let i = 2; i <= G806_DEPTH; i++) {
      writeFileSync(join(repo, 'deep.ts'), `v${i}\n`)
      g(['commit', '-qam', `D${i}`])
    }
    writeFileSync(join(repo, 'deep.ts'), 'v1\n')
    g(['add', '-A'])
    const deep = audit(repo, { staged: true })
    const deepOut = deep.lines.join('\n')
    // 2026-10-25 语义升级:窗外回写从"无从取证所以不判"改为"深档可取证 ⇒ 必须判红"。
    // 立因:ancestorWindow 的 deep 档在窗口用尽时回落全历史(PROJECT_PLAN 现读 9,465 枚祖先
    // 提交、实测 0.73s),旧断言的前提"窗外没有证据"已不成立;继续不判就是把能判的红放走。
    // R1r 那半条(整块通道,读祖先**正文**)仍保持窗口 —— 全历史读正文是 GB 级 I/O,
    // 所以它的覆盖边界仍在,9b/9c/9d 钉的就是这条边界必须如实报名(不许静默绿)。
    check(
      '9 窗口外回写(深档)必须判红并点名路径',
      deep.code === 1 &&
        deepOut.includes('暂存内容等于其**历史提交版本**') &&
        deepOut.includes('deep.ts'),
    )
    check(
      '9b 截断报名仍点名路径与窗口值(R1r 覆盖边界仍在,不得静默)',
      deepOut.includes('deep.ts') && deepOut.includes('窗口 40 枚用尽'),
    )
    check(
      '9c 边界报名块与回写块都在场(两条读数都不得静默)',
      deepOut.includes('⚠️  [窗口截断]') && deepOut.includes('暂存内容等于其**历史提交版本**'),
    )
    check(
      '9d 成本读数行在输出且机器可 grep(耗时/取材次数/截断数)',
      /\[成本读数\] mode=staged paths=\d+ elapsed_ms=[\d.]+ git_log=\d+ ancestor_commits=\d+ window_truncated=1/.test(
        deepOut,
      ),
    )
    check('9e 结论行不得写成"通过"(有回写就红)', !deepOut.includes('✅ 反回退守门通过'))
    // 夹具隔离:9 把 deep.ts 留在暂存区,而 11/11c 用 audit 审**全部暂存路径** ⇒ 会连带审到
    // 这段故意造的窗外回写(HEAD 版靠"窗外不判"侥幸绿,深档后当场露出来)。清暂存,让后面
    // 每条用例只面对自己那块夹具。
    g(['reset', '-q'])

    // 10:probe 三档输出形态(临时仓小档演练 —— 档位、读数形状、深档取到更多)。
    const probe = runWindowProbe(repo, ['deep.ts'], [5, 10, 20])
    check(
      '10 probe 三档读数齐全且档位正确',
      probe.length === 3 &&
        probe.map((r) => r.window).join(',') === '5,10,20' &&
        probe.every((r) => !r.error),
    )
    check(
      '10b probe 每档都是机器可 grep 的读数形状',
      probe.every(
        (r) =>
          r.path === 'deep.ts' &&
          typeof r.totalMs === 'number' &&
          typeof r.logMs === 'number' &&
          typeof r.fetched === 'number',
      ),
    )
    check(
      '10c 深档取到更多祖先提交(×2/×8 方向正确)',
      probe[2].fetched > probe[1].fetched && probe[1].fetched > probe[0].fetched,
    )
    const probeOut = renderProbe(probe).join('\n')
    check(
      '10d probe 渲染:三行 [window-probe] + 汇总行',
      (probeOut.match(/\[window-probe\]/g) ?? []).length === 3 &&
        probeOut.includes('[window-probe 汇总]'),
    )

    // ── 生成物「同源溯源/计数行」档(2026-10-14 补档):门 84 与门 105 互锁那一型的收口 ──
    // 立因(现读复跑):门 105 判 `ui-routes.generated.ts` 的 inputsSha256 钉落后 ⇒ 要求按生成器重生成,
    // 而重生成写出的 `// scanned: 345 source files(…)` 行 HEAD 面无(HEAD 现为 344)、祖先面记过
    // (实测 e751a97b01/2b1863d4e2/b892b5362b/ba0123ff6b 四枚)⇒ 按 ①②③ 被 R1r 读成复活 ⇒ 红,
    // "按 105 修"必然撞 84。2026-10-03 那一版只把 `// input:` 的 hash 旋转一档补进判据,
    // 其余同源行留作盲区。这一档把两处补齐,并由下面四条对照钉住"只放宽自述行、不放宽内容行"。
    const H64 = (c) => String(c).repeat(64)
    const pinBlock = ({ sha, commit, scanned, at, inputHash }) =>
      [
        '// GENERATED FILE — DO NOT EDIT. 由 gen-fixture.mjs 生成(pnpm gen:fixture)',
        '// IHUI-GEN-PIN-BEGIN',
        '// generator: gen-fixture.mjs',
        `// sourceCommit: ${commit}`,
        `// inputsSha256: ${sha}`,
        `// input: src/pages/a.tsx ${inputHash}`,
        `// scanned: ${scanned} source files(参数探测依据)`,
        `// skipped: pagesWithoutOwnConfig=1(标题回落)`,
        `// generatedAt: ${at}`,
        '// IHUI-GEN-PIN-END',
      ].join('\n')
    const PIN_OLD = {
      sha: H64('1'),
      commit: H64('a'),
      scanned: 3,
      at: '2026-10-01T00:00:00.000Z',
      inputHash: H64('1'),
    }
    const PIN_NEW = {
      sha: H64('2'),
      commit: H64('b'),
      scanned: 2,
      at: '2026-10-02T00:00:00.000Z',
      inputHash: H64('2'),
    }
    // 内容行:HEAD 侧已删掉 `/pkg/b/index` 那一条(它是"真回滚"的靶子)
    const CONTENT_OLD = "export const ROUTE_MAP = { a: '/pkg/a/index', b: '/pkg/b/index' }\n"
    const CONTENT_HEAD =
      "export const ROUTE_MAP = { a: '/pkg/a/index' }\nexport const ROUTE_FLAGS = { newPageProbe: true }\n"
    const genV1 = `${pinBlock(PIN_OLD)}\n${CONTENT_OLD}`
    const genV2 = `${pinBlock(PIN_NEW)}\n${CONTENT_HEAD}`
    // 重生成的落地面:自述行全部退回 PIN_OLD 那批值(门 105 要求的正是这次重生成),内容行保持 HEAD
    // 形态并追加一行真新内容 ⇒ 混合体,整 blob 判据 R1 看不见,只有 R1r 看得见。
    const genRegen = `${pinBlock(PIN_OLD)}\n${CONTENT_HEAD}export const ROUTE_NOTE = '重生成后又改了源'\n`
    // 真回滚的落地面:自述行保持 HEAD 形态,内容行把 HEAD 已删的 `/pkg/b/index` 写回来。
    const genRevert = `${pinBlock(PIN_NEW)}\n${CONTENT_OLD}${CONTENT_HEAD}`
    // 摘掉自证标记(横幅 + 钉起始/结束行)⇒ 同一批行落到"文件不自证为生成物"那一格
    const unmark = (t) =>
      t
        .split('\n')
        .filter((l) => !/^\/\/ (GENERATED FILE|IHUI-GEN-PIN-BEGIN|IHUI-GEN-PIN-END)/.test(l))
        .join('\n')

    mkdirSync(join(repo, 'gen'), { recursive: true })
    writeFileSync(join(repo, 'gen/routes.generated.ts'), genV1)
    commitOnly('gen/routes.generated.ts', 'G1: 生成物 v1(scanned=3,含 /pkg/b 路由)')
    writeFileSync(join(repo, 'gen/routes.generated.ts'), genV2)
    commitOnly('gen/routes.generated.ts', 'G2: 生成物 v2(重生成后 scanned=2,/pkg/b 已删)')
    writeFileSync(join(repo, 'gen/plain.ts'), unmark(genV1))
    commitOnly('gen/plain.ts', 'G3: 同内容但文件不自证为生成物')
    writeFileSync(join(repo, 'gen/plain.ts'), unmark(genV2))
    commitOnly('gen/plain.ts', 'G4: 同上')

    writeFileSync(join(repo, 'gen/routes.generated.ts'), genRegen)
    g(['add', '--', 'gen/routes.generated.ts'])
    const regenR = audit(repo, { staged: true })
    check('11 生成物重生成:仅同源溯源/计数行变化 ⇒ 不判红(门 105↔84 互锁已解)', regenR.code === 0)
    const regenPure = resurrectAnalysis({
      baseText: genV2,
      newText: genRegen,
      ancestors: [
        { commit: 'g1commit', text: genV1 },
        { commit: 'g2commit', text: genV2 },
      ],
    })
    const strictSame = resurrectAnalysis({
      baseText: unmark(genV2),
      newText: unmark(genRegen),
      ancestors: [
        { commit: 'g1commit', text: unmark(genV1) },
        { commit: 'g2commit', text: unmark(genV2) },
      ],
    })
    check(
      `11b 同一内容两条臂:自证面 count=${regenPure.count}/值有变=${regenPure.provenanceValueDrift},摘掉自证标记 count=${strictSame.count}(旧尺即互锁那次红)`,
      regenPure.status === 'judged' &&
        regenPure.generatedProvenance === true &&
        regenPure.count === 0 &&
        regenPure.provenanceValueDrift === 4 &&
        strictSame.status === 'judged' &&
        strictSame.generatedProvenance === false &&
        strictSame.count === 4,
    )

    writeFileSync(join(repo, 'gen/routes.generated.ts'), genRevert)
    g(['add', '--', 'gen/routes.generated.ts'])
    const revertR = audit(repo, { staged: true })
    const revertOut = revertR.lines.join('\n')
    check(
      '12 阳性对照:生成物内把**内容行**(HEAD 已删的路由)按祖先写回 ⇒ 仍判红且点名 R1r',
      revertR.code === 1 &&
        revertOut.includes('gen/routes.generated.ts') &&
        revertOut.includes('[R1r]') &&
        revertOut.includes('/pkg/b/index'),
    )

    // 隔离:把 routes 夹具恢复成 HEAD 形态并同步索引,让第 13 条的红只能来自 plain.ts。
    writeFileSync(join(repo, 'gen/routes.generated.ts'), genV2)
    g(['add', '--', 'gen/routes.generated.ts'])
    writeFileSync(join(repo, 'gen/plain.ts'), unmark(genRegen))
    g(['add', '--', 'gen/plain.ts'])
    const plainR = audit(repo, { staged: true })
    const plainOut = plainR.lines.join('\n')
    check(
      '13 阳性对照:同一批溯源行写在**未自证为生成物**的文件里 ⇒ 条件②缺一不放宽,照旧判红',
      plainR.code === 1 &&
        plainOut.includes('gen/plain.ts') &&
        plainOut.includes('[R1r]') &&
        !plainOut.includes('gen/routes.generated.ts'),
    )
    // 收尾:两枚夹具回到 HEAD 形态并同步索引(不污染任何后续读数)
    writeFileSync(join(repo, 'gen/plain.ts'), unmark(genV2))
    g(['add', '--', 'gen/plain.ts'])

    // ── 11c/11d/11e:生成物「输入清单档」(2026-10-16 立,门 105↔84 互锁的第二格)──────────
    // 立项现场:`PageLoading.tsx` 先被 a86e4cc821 从面上摘掉、又被 14a04f013f 恢复回来,
    // 门 105 要求按面上输入集重生成的产物因此**如实多出一行** `// input: …`。按祖先文本比
    // 那是"复活"(门 84 判红),按事实那是"输入跟着面走" ⇒ 两把尺子在这一点上必须以后者为准。
    const INPUT_B_OLD = `// input: src/pages/b.tsx ${H64('5')}`
    const INPUT_B_NEW = `// input: src/pages/b.tsx ${H64('6')}`
    const inV1 = `${pinBlock(PIN_OLD)}\n${INPUT_B_OLD}\n${CONTENT_OLD}`
    const inV2 = `${pinBlock(PIN_NEW)}\n${CONTENT_HEAD}`
    const inV3 = `${pinBlock(PIN_NEW)}\n${INPUT_B_NEW}\n${CONTENT_HEAD}`
    mkdirSync(join(repo, 'src/pages'), { recursive: true })
    writeFileSync(join(repo, 'src/pages/b.tsx'), 'export const B = 1\n')
    commitOnly('src/pages/b.tsx', 'B1: 这份输入在面上')
    writeFileSync(join(repo, 'gen/inputs.generated.ts'), inV1)
    commitOnly('gen/inputs.generated.ts', 'I1: 产物列着这份输入')
    writeFileSync(join(repo, 'gen/inputs.generated.ts'), inV2)
    commitOnly('gen/inputs.generated.ts', 'I2: 模拟输入被摘,产物随之不再列')
    writeFileSync(join(repo, 'gen/inputs.generated.ts'), inV3)
    g(['add', '--', 'gen/inputs.generated.ts'])
    const inputOn = audit(repo, { staged: true })
    check(
      '11c 阳性:面上有这份输入 ⇒ 重生成把 `// input:` 行列回来不判红',
      inputOn.code === 0 && inputOn.lines.join('\n').includes('生成物输入清单档'),
    )
    g(['rm', '--cached', '-q', '--', 'src/pages/b.tsx'])
    const inputOff = audit(repo, { staged: true })
    check(
      '11d 反向:面上已无这份输入而产物仍列着 ⇒ 照旧判红并点名(放宽不是放行)',
      inputOff.code === 1 && inputOff.lines.join('\n').includes('gen/inputs.generated.ts'),
    )
    g(['add', '--', 'src/pages/b.tsx'])
    const pureOn = resurrectAnalysis({
      baseText: inV2,
      newText: inV3,
      ancestors: [{ commit: 'i1commit', text: inV1 }],
      facePaths: new Set(['src/pages/b.tsx']),
    })
    const pureNoFace = resurrectAnalysis({
      baseText: inV2,
      newText: inV3,
      ancestors: [{ commit: 'i1commit', text: inV1 }],
    })
    check(
      `11e 三态分色:给面且有输入⇒折 0 行(${pureOn.generatedInputOnFace});没给面⇒保持旧严格尺(${pureNoFace.count} 行,绝不误读成放宽)`,
      pureOn.count === 0 &&
        pureOn.generatedInputOnFace === 1 &&
        pureNoFace.count >= 1 &&
        pureNoFace.generatedInputOnFace === 0,
    )

    // ── 14–18:水印补回型放行档(G-926,门 84 R1/R1r ↔ 门 47 互锁的最后一格)──────────────
    // 立项现场(夹具实测,`.ihui-agent/tmp/rn-miniapp-zero/g926-probe.mjs` 留档):一枚被
    // regeneration 洗掉横幅的文件,HEAD 面只剩正文 ⇒ 门 47 判缺署名;而 §5c 规定的修法
    // (clean → inject,正文一字不动)产出的形态**逐字等于**洗掉之前那枚祖先提交 ⇒
    // R1 整 blob 支成立 + R1r 数到 2 行(样本就是两条可见横幅行)。照 47 修撞 84、照 84 修撞 47,
    // 两把尺子之间没有任何合法落地通道,唯一出路是 --no-verify —— §12e/§12f 记过的那类尺子。
    // 窄判据 = 「相对基准一行没少 ∧ 多的行逐字全是水印结构行」;真回退必然让基准里的行消失,
    // removed===0 这一条就把"借水印之名搬旧内容"整型挡在外面(15/16/18 三条阳性对照)。
    g(['reset', '-q'])
    const BNR = `${CANONICAL_BANNER_LINES.map((l) => `// ${l}`).join('\n')}\n`
    // wm.ts:祖先 = 横幅 + 正文;HEAD = 同一正文(只有横幅被洗掉)⇒ 补回是纯增量。
    const wmAnc = `${BNR}export const keep = 1\n`
    const wmHeadOnly = 'export const keep = 1\n'
    // md.ts:祖先 = 横幅 + 正文 + 一行内容;HEAD 既洗了横幅**又删了那行内容**
    //        ⇒ 整 blob 补回等于祖先,但相对 HEAD 少了一行 ⇒ 必须照红。
    const mdAnc = `${BNR}export const keep = 1\nexport const gone = 0\n`
    const mdHead = 'export const keep = 1\n'
    // mx.ts:混合体(R1 看不见的那一型)—— 补横幅 + 搬回一行旧内容 + 一行真新内容,
    //        外加一行样板形态(`severity: warning`)用来钉"折不计的行必须随条目带进渲染"。
    const mxAnc = `${BNR}export const keep = 1\nseverity: warning\nexport const legacy = 9\n`
    const mxHead = 'export const keep = 1\nseverity: info\n'
    const mxStaged = `${BNR}export const keep = 1\nseverity: warning\nexport const legacy = 9\nexport const fresh = 7\n`
    for (const [rel, txt] of [
      ['wm.ts', wmAnc],
      ['md.ts', mdAnc],
      ['mx.ts', mxAnc],
    ]) {
      writeFileSync(join(repo, rel), txt)
      commitOnly(rel, `W1 ${rel}: 带横幅的祖先形态`)
    }
    const ancOf = (rel) => g(['rev-list', '-1', 'HEAD', '--', rel]).trim()
    const mxA = ancOf('mx.ts')
    writeFileSync(join(repo, 'wm.ts'), wmHeadOnly)
    commitOnly('wm.ts', 'W2 wm.ts: regeneration 把横幅洗掉了(HEAD 现状)')
    writeFileSync(join(repo, 'md.ts'), mdHead)
    commitOnly('md.ts', 'W2 md.ts: 洗横幅**并且**删了一行内容')
    writeFileSync(join(repo, 'mx.ts'), mxHead)
    commitOnly('mx.ts', 'W2 mx.ts: 洗横幅并改掉一行,HEAD 现状')

    // 14 只补横幅:整 blob 支放行 + 行级支 0 复活,两腿同时必须成立才算互锁已解
    writeFileSync(join(repo, 'wm.ts'), wmAnc)
    g(['add', '--', 'wm.ts'])
    const pass14 = []
    const v14 = analyze(repo, ['wm.ts'], { watermarkPass: pass14 })
    const rr14 = analyzeResurrect(repo, ['wm.ts'])
    const a14 = audit(repo, { staged: true })
    check(
      `14 只补横幅(整 blob 等于祖先)⇒ 不判回退且留痕:违规 ${v14.length}/放行 ${pass14.length}/复活 ${rr14.red.length}/水印折 ${rr14.watermarkFolds.reduce((s, f) => s + f.count, 0)} 行`,
      v14.length === 0 &&
        pass14.length === 1 &&
        pass14[0].path === 'wm.ts' &&
        pass14[0].addedWatermark === 2 &&
        rr14.red.length === 0 &&
        rr14.watermarkFolds.length === 1 &&
        rr14.watermarkFolds[0].count === 2 &&
        a14.code === 0 &&
        a14.lines.join('\n').includes('[R1 水印补回型放行]'),
    )

    // 15 阳性对照:同一枚"整 blob 等于祖先"的补回,只要 HEAD 侧少过一行内容,就照判回退
    writeFileSync(join(repo, 'md.ts'), mdAnc)
    g(['add', '--', 'md.ts'])
    const pass15 = []
    const v15 = analyze(repo, ['md.ts'], { watermarkPass: pass15 })
    check(
      '15 阳性对照:补横幅的同时把 HEAD 里的一行内容弄没了 ⇒ removed≠0,窄判据不生效,照判红',
      v15.length === 1 && v15[0].path === 'md.ts' && pass15.length === 0,
    )
    g(['reset', '-q', '--', 'md.ts'])
    writeFileSync(join(repo, 'md.ts'), mdHead)

    // 16 混合体那一型(R1 看不见):旧内容回潮照判红,而水印行折进独立档、不静默
    writeFileSync(join(repo, 'mx.ts'), mxStaged)
    g(['add', '--', 'mx.ts'])
    const rr16 = analyzeResurrect(repo, ['mx.ts'])
    const entry16 = rr16.red[0]
    check(
      `16 补横幅 + 搬回一行旧内容 + 一行真新内容(不等于任何祖先)⇒ R1r 照红,且条目带上两档折不计的行(复活 ${entry16?.count ?? '-'}/水印 ${entry16?.watermarkStructureCount ?? '-'}/样板 ${entry16?.boilerplateCount ?? '-'})`,
      rr16.red.length === 1 &&
        entry16.count === 1 &&
        entry16.watermarkStructureCount === 2 &&
        entry16.boilerplateCount === 1,
    )
    const a16 = audit(repo, { staged: true })
    const out16 = a16.lines.join('\n')
    check(
      '17 红行渲染必须把两档"折不计"的行打出来(旧实现里 entry 不带 boilerplate ⇒ 这一行从未印出过)',
      a16.code === 1 &&
        out16.includes('水印结构行不计证据') &&
        out16.includes('样板/骨架行不计证据'),
    )
    // 18 判据有牙的反向锁:摘掉水印结构档 ⇒ 同一枚夹具的复活数就不是 1 而是 3。
    //    用纯函数直接问 lib(不靠门的开关),证明放宽只发生在"逐字命中水印形态"的那些行上。
    const pure18 = resurrectAnalysis({
      baseText: mxHead,
      newText: mxStaged,
      ancestors: [{ commit: mxA.slice(0, 9), text: mxAnc }],
    })
    const pure18flat = resurrectAnalysis({
      baseText: mxHead,
      newText: mxStaged.replace(/^(\/\/ [^\n]*\n){2}/, ''),
      ancestors: [{ commit: mxA.slice(0, 9), text: mxAnc.replace(BNR, '') }],
    })
    check(
      `18 反向锁:带横幅 count=${pure18.count}/折 ${pure18.watermarkStructureCount} 行,把横幅从两面一起摘掉后同一夹具 count=${pure18flat.count}(证明折的只有水印行,内容行一条没少判)`,
      pure18.count === 1 &&
        pure18.watermarkStructureCount === 2 &&
        pure18flat.count === 1 &&
        pure18flat.watermarkStructureCount === 0,
    )
    // 夹具复位,别给后续读数留脏索引
    writeFileSync(join(repo, 'mx.ts'), mxHead)
    writeFileSync(join(repo, 'wm.ts'), wmHeadOnly)
    g(['add', '-A'])

    // ── 19–20:R1s 混合陈旧底稿(P86)────────────────────────────────────────────
    // 现场同票面:底稿是旧的那一版,作者在旧底稿上只做新增 ⇒ HEAD 里他人后来入库的行被静默吞掉。
    // 19 钉"判红且点名"(R1 / R1r 对这一型都不响 —— 这正是新格存在的理由);
    // 20 钉"逐行给理由就放行"(理由通道真的接上,证明不是又一台恒红门)。
    g(['reset', '-q'])
    const MS_BASE = 'export const legacyLineOne = 1\n'
    const MS_HEAD = `${MS_BASE}export const otherWorkLineTwo = 2\n`
    const MS_STAGED = `${MS_BASE}export const myFreshLineThree = 3\n`
    writeFileSync(join(repo, 'ms.ts'), MS_BASE)
    commitOnly('ms.ts', 'MS1: 底稿')
    writeFileSync(join(repo, 'ms.ts'), MS_HEAD)
    commitOnly('ms.ts', 'MS2: 别人已入库的一行')
    writeFileSync(join(repo, 'ms.ts'), MS_STAGED)
    g(['add', '--', 'ms.ts'])
    const r1s19 = analyzeMixedStale(repo, ['ms.ts'], { ledger: readDeletionLedger(repo) })
    const out19 = renderMixedStale(r1s19).join('\n')
    check(
      `19 混合体(旧底稿 ⊕ 新增)无理由 ⇒ R1s 判红并点名(red=${r1s19.red.length}/stock=${r1s19.stock.length}/未判定=${r1s19.undetermined.length})`,
      r1s19.red.length === 1 &&
        r1s19.red[0].path === 'ms.ts' &&
        r1s19.red[0].count === 1 &&
        r1s19.red[0].anchor === 0 &&
        out19.includes('otherWorkLineTwo') &&
        out19.includes('❌ [R1s]'),
    )
    const r1s20 = analyzeMixedStale(repo, ['ms.ts'], {
      message: `chore: 有意清掉那一行\n\n${INTENTIONAL_DELETE_MARKER}\n${deletionReasonHint('export const otherWorkLineTwo = 2')}\n`,
      ledger: readDeletionLedger(repo),
    })
    check(
      '20 同一夹具逐行给出理由(信息面)⇒ 不判红(理由通道真的接上,不是恒红门)',
      r1s20.red.length === 0 && r1s20.stock.length === 0 && r1s20.undetermined.length === 0,
    )
    writeFileSync(join(repo, 'ms.ts'), MS_HEAD)
    g(['add', '-A'])

    const { fail, cases } = report()
    for (const r of cases) console.log(`${r.pass ? '✅' : '❌'} ${r.name}`)
    console.log(
      fail
        ? `self-test FAILED ${fail}/${cases.length}`
        : `✅ check-stale-revert self-test 全部通过(${cases.length} 例)`,
    )
    return fail ? 1 : 0
  } finally {
    rmScratch(root)
  }
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTestRun()
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  if (argv.includes('--window-probe')) {
    // 巡检档(G-806):只读量成本,不判不拦;可带若干路径参数,缺省量热路径 PROJECT_PLAN.md。
    const paths = argv.filter((a) => !a.startsWith('--'))
    const results = runWindowProbe(repoRoot, paths.length ? paths : WINDOW_PROBE_DEFAULT_PATHS)
    console.log(renderProbe(results).join('\n'))
    return 0
  }
  if (process.env[SKIP_ENV]) {
    console.log(`⚠️  已跳过反回退守门(${SKIP_ENV}=1)`)
    return 0
  }
  // `--message <文件|文本>`:R1s 的**理由面**。pre-commit 阶段 git 还没写出提交信息(结构事实),
  // 所以要么显式给这一路,要么走台账;都不给就由报告点名"信息面取不到",绝不猜。
  const mi = argv.indexOf('--message')
  const message = mi >= 0 ? (argv[mi + 1] ?? null) : null
  const { code, lines } = audit(repoRoot, { staged: argv.includes('--staged'), message })
  if (lines.length) console.log(lines.join('\n'))
  return code
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main()
    .then((code) => {
      if (code) process.exit(code)
    })
    .catch((e) => {
      // 2026-10-27 补:git 取材一过性失败(`Undetermined`)此前与真崩溃同形 —— 一律 `❌` 开头
      // + 整段堆栈 ⇒ 汇总里读起来与"判据判红"无别,而它其实是**没判**(§0.3)。现在分两态说:
      // 未判定档只报原因(已由 `undeterminedFor` 带上路径),不冒充红;真崩溃仍带堆栈以便排查。
      if (e instanceof Undetermined) {
        console.error(
          `❓ [未判定·不记绿也不冒红] 反回退守门本次未取得结论 ⇒ exit 2:${String(e?.message ?? e)}`,
        )
        process.exit(2)
      }
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    })
}

export const __test__ = {
  analyze,
  analyzeMerge,
  analyzeResurrect,
  analyzeMixedStale,
  renderMixedStale,
  parseDeletionLedger,
  messageReasonSection,
  deletionLineReason,
  deletionReasonHint,
  lineFingerprint,
  findStaleBase,
  readDeletionLedger,
  resolveCommitMessage,
  INTENTIONAL_DELETIONS_FILE,
  MIXED_STALE_MAX_BASE_PROBES,
  MIXED_STALE_PATH_BUDGET_BYTES,
  r1WatermarkInfo,
  renderResurrect,
  verdictLine,
  classifyWorktree,
  mergeHeadSha,
  stagedPaths,
  resolveBlobs,
  inRevertContext,
  audit,
  isMultiplierPath,
  MULTIPLIER_RE,
  SKIP_ENV,
  ANCESTOR_WINDOW,
  ANCESTOR_WINDOW_HOT,
  windowFor,
  ancestorWindow,
  ancestorCommits,
  MAX_FILES,
  RESURRECT_GATE_MAX_BLOB_BYTES,
  RESURRECT_PATH_BUDGET_BYTES,
  RESURRECT_RUN_BUDGET_BYTES,
  renderCostLine,
  COST_READOUT_FIELDS,
  probeWindowOnce,
  runWindowProbe,
  renderProbe,
  WINDOW_PROBE_TIERS,
  WINDOW_PROBE_DEFAULT_PATHS,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
