# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""pytest 配置与 fixtures。"""

import atexit
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

# 签到调度器持久状态隔离(2026-12-08):qoder-rounds / checkin-spaced 默认落
# <repo>/.ihui-agent/state —— 单测绝不能写生产状态文件(当日实测:跑用例把
# qoder-rounds 打满到 3,后续补跑用例整批不跑、假红)。统一改道系统临时目录,
# 由 checkin_scheduler 的 _state_dir() 读取,进程退出不污染仓库。
# 注意:setdefault 的默认参数会先求值 —— 即使外部已注入 IHUI_AGENT_STATE_DIR,
# 原先每次 pytest 进程仍会新建一个空目录且从不回收,一天堆几千个(2027-01-01 实测 5000+)。
# 只有由本进程创建时才注册 atexit 回收,外部注入的目录不归本进程删。
if "IHUI_AGENT_STATE_DIR" not in os.environ:
    _agent_state_dir = tempfile.mkdtemp(prefix="ihui-ai-service-test-state-")
    os.environ["IHUI_AGENT_STATE_DIR"] = _agent_state_dir
    atexit.register(shutil.rmtree, _agent_state_dir, ignore_errors=True)
# 探针/积分快照的账号间错峰在单测里归零(不真睡;生产默认 30~90s / 5~15s)
for _k in (
    "CHECKIN_PROBE_JITTER_MIN",
    "CHECKIN_PROBE_JITTER_MAX",
    "CHECKIN_CREDITS_JITTER_MIN",
    "CHECKIN_CREDITS_JITTER_MAX",
):
    os.environ.setdefault(_k, "0")

# 确保 app 包可导入
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import settings


@pytest.fixture(autouse=True)
def _disable_loop_checkpoint_db_in_unit_tests(request, monkeypatch):
    """单测隔离:AgentLoopV2 默认 checkpoint 走全局 psycopg 连接池,而 pytest 每个
    用例用 asyncio.run 开新事件循环;池一旦绑定首个 loop,后续用例 await 会永久挂起。

    产品单事件循环不受影响;测试面统一把 checkpoint 的 PG 懒初始化打成显式异常
    (AgentLoop 的保存路径按既有契约 fail-open,只记 warning 不阻塞),需要验真
    checkpoint 的 test_agent_checkpoint*.py 保持真实路径。
    """
    if "checkpoint" in request.node.nodeid.lower():
        yield
        return
    from app.services.agent_checkpoint import AgentCheckpointManager

    async def _no_db_pool(self):
        raise RuntimeError("unit test checkpoint PG disabled")

    def _no_db_sync_connect(self):
        raise RuntimeError("unit test checkpoint PG sync disabled")

    monkeypatch.setattr(AgentCheckpointManager, "_get_pool", _no_db_pool)
    # 2026-12-06:checkpoint 新增同步写入腿(_save_checkpoint_pg_sync →
    # _pg_sync_connect → psycopg.connect)。它跑在线程池里,连接不在时默认要等
    # 两分钟才超时 —— 前面只挡了异步池,单测会被这条腿整条拖到 pytest 超时。
    # 与异步池同规则:显式异常,保存路径按既有契约 fail-open。
    monkeypatch.setattr(
        AgentCheckpointManager, "_pg_sync_connect", _no_db_sync_connect
    )
    # 2026-12-06:两条 PG 腿都被打成异常后,receipts_durable() 仍按 _use_pg=True
    # 谎报"可跨进程恢复",随后 record_tool_receipt 写不进去 ⇒ 有副作用工具被
    # fail-closed 全拦(AGENT_RESUME_RECEIPT_UNAVAILABLE),单测集体红、且每条
    # 工具调用还要先等 PG 超时。耐久探测必须与真实后端一致:这里明确答 False,
    # 让 loop 按既有契约关闭回执;回执自身的严格契约在 nodeid 含 checkpoint 的
    # 文件里走真实路径。
    async def _not_durable(self):
        return False

    monkeypatch.setattr(AgentCheckpointManager, "receipts_durable", _not_durable)
    yield


@pytest.fixture(autouse=True)
def _disable_startup_prewarm_db_in_unit_tests(request, monkeypatch):
    """单测隔离:会话启动预热(2026-12-05 第二十三批起默认 on)会在后台拉起
    `app.core.db_pool.get_shared_pool()` 的共享 asyncpg 池。

    生产要这条预热,但单测的事件循环逐例重建,池一旦绑到首个 loop 就会把
    后续用例拖挂;而且"收敛链零 PG""单元测试零副作用"的判据会被这条与票面
    无关的后台链碰红。这里统一把预热体打空,只有 nodeid 明确要验预热
    (含 prewarm)的文件走真实实现。
    """
    if "prewarm" in request.node.nodeid.lower():
        yield
        return
    from app.services.agent_loop_v2 import AgentLoopV2

    async def _noop_prewarm(self):
        return None

    monkeypatch.setattr(AgentLoopV2, "_prewarm_factory", _noop_prewarm)
    yield


def pytest_sessionfinish(session, exitstatus):
    """xdist worker 收尾硬闸:单测里仍有同步 psycopg 池线程,解释器退出会被
    非守护线程拖住(实测 99% 后无限等待)。结果已逐例回传,给 3 秒冲刷窗口后
    直接终止 worker,避免 CI 卡到 60 分钟超时。
    """
    import threading

    if os.environ.get("PYTEST_XDIST_WORKER"):
        # worker:结果已逐例回传,3 秒冲刷后直接终止。
        threading.Timer(3.0, lambda: os._exit(0)).start()
    else:
        # master:xdist 收齐后仍可能被同步 psycopg 池的非守护线程拖住(实测 pytest
        # 步进 30 分钟不退出)。报告已落盘,给 5 秒冲刷后按真实 exitstatus 退出。
        threading.Timer(5.0, lambda: os._exit(int(exitstatus))).start()



@pytest.fixture(autouse=True)
def _internal_secret_compat_mode(monkeypatch):
    """X-Internal-Secret 族(2026-11-06):存量用例以"只带旧密钥"为夹具,测试面统一跑
    显式 dual 兼容档;默认 ticket 档的拒绝行为由 test_internal_secret_auth.py 覆盖。"""
    monkeypatch.setattr(settings, "internal_secret_auth_mode", "dual")


@pytest.fixture(autouse=True)
def _disk_guard_off_by_default(monkeypatch):
    """磁盘守卫在测试里默认关闭(2026-12-01 撤销刀发现)。

    问题:守卫读的是**真实磁盘余量**。CI 或本机磁盘一紧,所有"提交/领取"用例都会被
    守卫正确地拦掉 —— 产品行为是对的,但单测要验的是队列语义(入队/CAS/重试/撤销),
    不是"这台机器还剩多少盘"。上一刀落盘后实测,磁盘 0.1GB 时 21 个用例集体失败,
    全部卡在"磁盘水位不足,暂停领取新任务"这条正确的日志上。

    真需要守卫行为的用例(test_storage_guard.py)自己 monkeypatch 阈值,
    fixture 共享同一个 monkeypatch 实例,用例内的 setenv 会覆盖这里的默认值。
    """
    monkeypatch.setenv("IHUI_MIN_FREE_DISK_GB", "0")

# ---------------------------------------------------------------------------
# 2026-09-20 xdist loadscope 收尾竞态守卫(防 INTERNALERROR 中止全量跑)。
#
# 现象:全量跑至 90%+ 偶发 worker 无声退出 → xdist 重生新 worker →
# INTERNALERROR> KeyError: <WorkerController gwN>(loadscope.py:275),
# pytest 直接中止并丢用例(实测一次丢 ~525 例)。xdist 3.8.0 上游未修,
# 修复 PR #1299 仍在开放中。
#
# 机制:worker 猝死后 remove_node 把未完成任务重新入队;重生 worker 先走
# add_node()(写入 assigned_work[node]={}),稍后才走 add_node_collection()
# (注册 registered_collections[node])。两者之间若有任何 _reschedule(新worker)
# 被触发(其他 worker 完成用例 / 又有 worker 死亡 / collectionfinish 的
# schedule()),_assign_work_unit 查 registered_collections 即 KeyError。
#
# 修法:monkeypatch LoadScopeScheduling._reschedule,对尚未注册 collection
# 的 worker 直接跳过派活;等它注册后 collectionfinish → schedule() 会自然
# 派活,不丢任务也不饿死。try-import 容错:无 xdist / 串行运行时原样。
try:  # pragma: no cover - 仅 xdist 存在时生效
    from xdist.scheduler.loadscope import LoadScopeScheduling as _LoadScopeScheduling

    if not getattr(_LoadScopeScheduling, "_ihui_collection_guard", False):
        _loadscope_orig_reschedule = _LoadScopeScheduling._reschedule

        def _loadscope_reschedule_with_guard(self, node):
            if node not in self.registered_collections:
                return  # collection 未注册,此时派活必 KeyError;等注册后由 schedule() 派
            return _loadscope_orig_reschedule(self, node)

        _LoadScopeScheduling._reschedule = _loadscope_reschedule_with_guard
        _LoadScopeScheduling._ihui_collection_guard = True
except ImportError:  # pragma: no cover - 未安装 xdist 的环境
    pass


# ---------------------------------------------------------------------------
# 2026-09-20 性能立:per-run 隔离 basetemp,根治并发 pytest 互相毁灭。
#
# 缺陷(RUN8 实证,283 errors):pyproject addopts 的 --basetemp 是静态共享目录
# G:\.pytest_tmp,而 pytest 对显式 basetemp 会在每次启动时 rm_rf 整棵树 ——
# 多 agent 并行开发下两个 pytest 进程并发是常态,后启动的进程把先启动进程的
# popen-gwN worker 临时目录中途删光 → FileNotFoundError 洪水 + 大量用例报废,
# 且并发负载互相污染计时。
#
# 修法:controller 进程(无 workerinput)把 basetemp 覆写为独立目录树
# G:\.pytest_tmp_runs\run-<pid>,每场运行一个专属目录:
#   - 用户显式传 --basetemp 时尊重其选择,不覆写;
#   - xdist worker 的 basetemp 由 controller 下发(已是唯一目录 + popen-gwN),
#     且 worker 侧不再覆写(workerinput 判定);
#   - --noconftest 调用不加载本文件,仍走 addopts 的静态 G:\.pytest_tmp,
#     行为不变,但与 .pytest_tmp_runs 分树,其 rm_rf 波及不到本机制的目录;
#   - 非 Windows(CI Linux)不覆写,走 pytest 默认临时目录;
#   - 陈旧 run-*(mtime > 24h,崩溃残留)在启动时静默回收。
# 目录在仓库外(G:\ 根)、与仓库同盘 NVMe,保持 basetemp 迁移的性能收益。
def pytest_configure(config):
    if hasattr(config, "workerinput") or sys.platform != "win32":
        return
    if any(str(a).startswith("--basetemp") for a in config.invocation_params.args):
        return
    # 2026-10-31:落点从**盘根**(<盘符>:\.pytest_tmp_runs)迁到批准目录
    # <盘符>:\DevEnv\Temp\pytest_tmp_runs —— 仍满足立此机制时的两条硬约束
    # (仓库外 + 与仓库同盘 NVMe),同时符合 AGENTS §15b「项目外落点只允许
    # D:\DevEnv\{Temp,logs,backups,cache}」与 §15d 盘根写入锁。
    # 盘符由 rootpath 推导,不写死(机器事实现读)。
    temp_root = Path(config.rootpath).parents[2] / "DevEnv" / "Temp"
    runs_root = temp_root / "pytest_tmp_runs"
    # pytest 对显式 basetemp 只做 rm_rf + mkdir(不带 parents),父目录必须自建
    runs_root.mkdir(parents=True, exist_ok=True)
    config.option.basetemp = str(runs_root / f"run-{os.getpid()}")
    try:
        now = time.time()
        for stale in runs_root.glob("run-*"):
            if now - stale.stat().st_mtime > 86400:
                shutil.rmtree(stale, ignore_errors=True)
    except OSError:
        pass


# ---------------------------------------------------------------------------
# 2026-09-20 性能立:收集期重排序(重文件优先,LPT 列表调度)。
#
# xdist --dist loadfile 按收集顺序把文件装进 FIFO workqueue:worker 干完手头
# 文件就从队首领下一个(实证 xdist/scheduler/loadscope.py schedule() 按
# self.collection 顺序建队,_assign_work_unit popitem(last=False))。默认收集
# 序是字母序,重文件散布中段 → 先干完的 worker 只能领轻文件,个别 worker 背着
# [重文件 + 后领文件] 的链拖到最后,收尾大量 worker 空转。
#
# RUN 数据(2026-09-20 第二轮全量,durations=0 采集,wall 172.15s)的文件级
# 调度模拟:执行期总 sum=1369.8s(431 文件),20 worker 下
#   LPT makespan ≈ 103.4s = 最重单文件 test_publish_adapters_group2.py 的
#   实测总时长 —— 已触及「最重文件」结构下界(理论纯下界 sum/20 ≈ 68.5s;
#   再突破只能拆分 group1/group2,该两文件当前有他人在途改动,不越权);
#   预期实收 = 固定开销(启动/收集/导入)+ ~103s 执行期。
#
# 相对上一轮(RUN9)的关键变化:
#   - test_bench_golden.py 126.0 → 20.4:bench golden 执行器任务级并发改造
#     (run_bench.py 线程池,104.91s→19.99s 单用例);
#   - test_bench.py 82.4 → 60.0:run_bench 条件加载修复 smoke 隔离击穿,
#     self-healing smoke 不再打真实 API(82.51s 波动值 → 稳定 stub 链路成本,
#     xdist 单文件实测 durations 总和 ~60.7s;全量采集时打网态 47.5 偏低);
#   - 其余文件按新实测刷新,表扩到 top-45(占执行期 ~74%)。
#
# 权重 = 2026-09-20 第二轮实测的每文件 setup+call+teardown 总和。静态快照、
# 容忍漂移:未列文件保持原相对顺序(键 0),新增重文件最多退化为现状,不会
# 更差。sorted 为稳定排序:输入相同 → 输出相同,所有 worker 收集结果保持
# 一致(xdist 硬要求);同文件用例的相对顺序不变。
_TEST_FILE_WEIGHTS = {
    "tests/test_publish_adapters_group2.py": 103.4,
    "tests/test_publish_adapters_group1.py": 99.6,
    "tests/test_engine_harness_fourth.py": 76.6,
    "tests/test_bench.py": 60.0,
    "tests/test_hook_engine.py": 47.4,
    "tests/test_mcp_server.py": 42.1,
    "tests/test_engine_harness_eighth.py": 31.6,
    "tests/test_tool_approval_persist_52.py": 28.5,
    "tests/test_golden_e2e.py": 26.9,
    "tests/test_bench_golden.py": 20.4,
    "tests/test_sandbox.py": 20.2,
    "tests/test_mcp_export_usage.py": 20.0,
    "tests/test_native_fc_e2e_real.py": 19.8,
    "tests/test_routers.py": 18.6,
    "tests/test_llm_gateway.py": 16.3,
    "tests/test_file_editor_redis.py": 16.2,
    "tests/test_engine_harness_eleventh.py": 15.3,
    "tests/test_spec_generator.py": 14.6,
    "tests/test_engine_harness_thirteenth.py": 13.9,
    "tests/test_agent_checkpoint.py": 13.7,
    "tests/test_media_tasks.py": 13.5,
    "tests/test_mcp_stdio_bridge.py": 12.3,
    "tests/test_dag_worker_pool_four_layer_defense.py": 11.3,
    "tests/test_mcp_streamable_http.py": 10.0,
    "tests/test_business_flow_integration.py": 9.9,
    "tests/test_tool_approval.py": 9.8,
    "tests/test_hook_engine_integration.py": 9.4,
    "tests/test_memory_decay.py": 9.4,
    "tests/test_publish_playwright_base.py": 9.2,
    "tests/test_os_sandbox.py": 9.0,
    "tests/test_run_command_streaming.py": 8.5,
    "tests/test_self_healing_llm.py": 8.4,
    "tests/test_agent_self_heal.py": 8.4,
    "tests/test_orchestration_hub.py": 8.4,
    "tests/test_schema_check.py": 7.9,
    "tests/test_agent_engine_router.py": 7.4,
    "tests/test_koubo_workflow.py": 7.4,
    "tests/test_model_sync.py": 7.0,
    "tests/test_context_engine.py": 6.9,
    "tests/test_a2a_service.py": 6.7,
    "tests/test_engine_harness_tenth.py": 6.3,
    "tests/test_engine_harness_seventh.py": 6.2,
    "tests/test_api_v1.py": 6.0,
    "tests/test_telemetry_service.py": 5.9,
}


def pytest_collection_modifyitems(session, config, items):
    # 调试/复现顺序敏感问题的逃生口:IHUI_NO_LPT_REORDER=1 恢复字母序
    if os.environ.get("IHUI_NO_LPT_REORDER"):
        return
    weights = _TEST_FILE_WEIGHTS
    items[:] = sorted(
        items, key=lambda i: -weights.get(i.nodeid.split("::", 1)[0], 0.0)
    )

# ---------------------------------------------------------------------------
# 2026-09-20 性能立:pytest tmp_path 默认落系统 TEMP(本机 TMP=D:\caches\Temp,
# 位于 7200rpm HDD ST2000DM005),而仓库在 NVMe。全量 20 worker 满载时每用例
# 在 HDD 上并发创建/写删 SQLite(db + wal + shm,synchronous=FULL 每条 DDL/
# 事务一次 fsync)→ HDD ~120 IOPS 饱和,setup/call 排队,~25 个跨文件用例各被
# 拖到 ~84s(py-spy 抓栈实证:多个 worker 同时卡 SessionStore._migrate /
# journal_mode=WAL pragma)。三连修:
#   1) addopts 加 --basetemp=../../../.pytest_tmp → 临时文件迁到仓库外、
#      同盘 NVMe(每次运行被 pytest 清空,专用目录勿存他物);落仓库外是
#      硬约束:落仓库内会被 find_project_root 向上撞见真实 .git,
#      "仓库外"场景用例(git baseline/文档根越界)全翻车(RUN5 实证);
#   2) 此处设 IHUI_SQLITE_SYNCHRONOUS=OFF(session_store.__init__ 读该开关,
#      生产不设则默认 FULL,崩溃安全契约不变):测试进程无需崩溃持久性,
#      省掉每次事务的 fsync;
#   3) session_store 的 journal_mode=WAL 改为条件设置(已是 wal 则跳过),
#      省掉每次构造 Store 的一次独占锁 pragma。
os.environ.setdefault("IHUI_SQLITE_SYNCHRONOUS", "OFF")

# CORS 源在 create_app() 建中间件时读取,必须早于 app.main 的惰性导入设置。
# CI 没有 .env;不给默认值会让 test_cors_short_circuit 的 401/预检断言
# 变成"源不在 allow_origins"的失败(测试隐性依赖本机 .env)。
# 环境变量优先级高于 pydantic 的 .env,故开发者显式配置不会被覆盖。
os.environ.setdefault("CORS_ORIGIN", "http://localhost:8801")

# 2026-11-04:同一条时序约束也适用于 NODE_ENV —— 2026-11-01 起 Settings.node_env 缺省
# 改成 "production",而 app.main 在**模块导入期**就执行 create_app() → settings.validate_secrets(),
# 生产档缺 JWT_SECRET 会当场 ValueError。测试文件(如 tests/test_health.py)在模块级
# `from app.main import app`,即早于 autouse fixture `_isolate_jwt_auth` 的 monkeypatch;
# CI 又没有 .env 补密钥 ⇒ 收集期整片 ERROR。这里在 conftest 加载期(早于任何测试模块导入)
# 把进程标成 development,与 _isolate_jwt_auth 的既有语义一致(该 fixture 仍逐用例再钉一次);
# 生产档必须拒绝空密钥的行为由 tests/test_auth_failclosed_defaults.py 用 fresh Settings() 独立覆盖。
os.environ.setdefault("NODE_ENV", "development")

# 2026-09-20 性能立:app.main 导入税 ~6.2s(LangChain/LiteLLM/Playwright 全链)。
# 不再模块级 import,改为首次使用时惰性加载:
#   - 纯单元测试文件所在的 xdist worker 完全免付 6.2s;
#   - --collect-only / IDE 测试发现同样免付(收集阶段不触发 fixture)。
# 关键陷阱:app.main 导入时 os.environ.setdefault 同步 .env vendor key
# (main.py L158/L164-170),而 autouse 的 _isolate_llm_env 先于 client fixture
# 执行 —— 清空发生在导入之前,会被 setdefault 冲掉。故 _get_app() 导入完成后
# 必须立即补清一次,保持"测试进程不携带真实 vendor key"的既有语义。
_app = None


def _get_app():
    """惰性获取全局 ASGI app(首次调用触发 app.main 导入,进程内仅一次)。"""
    global _app
    if _app is None:
        # 2026-10-31 根治(实测):导入 app.main 会经 `recap.py → litellm` 的
        # `load_dotenv()` 把 **.env 全部键无条件写进 os.environ**(含
        # `MCP_WORKSPACE_ROOTS=` 空值、`JWT_SECRET` 真密钥)。只清厂商 key 不够 ——
        # 任何一个新键都会让后续用例换一套外部状态,表现为"单文件绿、同 worker
        # 长序列红"(实测复现:-n 0 跑 test_cors_short_circuit 后再跑三条目标用例 → 3 failed)。
        # 这里做**导入期 env 差异回滚**:新增键删除、改写键还原,把"测试进程不携带
        # .env 真值"从口号变成机制。
        env_before = dict(os.environ)
        from app.main import app as _imported_app

        _app = _imported_app
        for _k, _v in env_before.items():
            if os.environ.get(_k) != _v:
                os.environ[_k] = _v
        for _k in list(os.environ):
            if _k not in env_before:
                os.environ.pop(_k, None)
        # 导入后立即补清 setdefault 同步进来的 .env vendor key:
        # - 若 key 来自 .env(app.main setdefault 添加):pop 即回到缺省态;
        # - 若 key 是外壳环境原有值:_isolate_llm_env 的 monkeypatch.delenv
        #   已记录原值,teardown 会照常还原,此处 pop 不破坏该语义。
        from app.core.llm_gateway import VENDOR_ENV_KEYS

        for _k in VENDOR_ENV_KEYS:
            os.environ.pop(_k, None)
    return _app


@pytest.fixture
async def client():
    """异步 HTTP 测试客户端(httpx + ASGI)。首次使用时触发 app.main 惰性导入。"""
    transport = ASGITransport(app=_get_app())
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.fixture(autouse=True)
def _reset_rate_limit_buckets():
    """每个测试前清空共享 app 的进程内限流令牌桶(根治跨测试累积的偶发 429)。

    RateLimitMiddleware 按 (ip, prefix) 维护进程内 TokenBucket,而本文件的
    client fixture 复用同一全局 app 单例 → 桶状态跨测试文件累积。全量 CI 中
    13 个测试文件打 /api/llm/*,60 次/分钟的桶在 60s 窗口内被耗尽后,后续
    用例收到 429(2026-09-13 CI 实证:test_gemini_invalid_json_returns_400
    断言 400 实得 429;同代码前一轮通过,属时序敏感偶发,非代码回归)。

    逐层解包找到 RateLimitMiddleware 实例并清空桶。解包按**广度**走:包装层/框架层/
    中间件层各自用不同字段名持有内层(other_asgi_app / middleware_stack / application /
    app / _app),旧版只取第一个命中的字段并在断链处静默收尾,实测从未清过桶。
    找不到实例 ⇒ **当场报错**,不再"安全跳过":悄悄放行等于把隔离保证写成假的,
    而它的表现永远是别的用例偶发 429(最难查的那一型)。限流中间件自身行为由
    test_middleware.py::TestRateLimitMiddleware 与 test_input_sanitizer.py
    (独立最小 app + monkeypatch RATE_RULES)专项覆盖,不依赖共享桶状态,
    故清空不影响任何限流断言。

    惰性导入语义(2026-09-20):本进程尚未导入 app.main 时,共享 app 与限流桶
    都不存在,桶必然为空,直接跳过;首次 client 使用触发导入后,桶从零开始,
    同样满足"每测试前桶为空"的目标。
    """
    if "app.main" not in sys.modules:
        yield
        return

    from app.middleware.input_sanitizer import RateLimitMiddleware

    # 旧实现用"取第一个非 None 属性"的单链下行,候选名只有
    # (other_asgi_app, middleware_stack, app):解包在 WsConnGuardMiddleware 处断掉
    # (它把内层存在 **_app**),而 app.main 正是用 socketio.ASGIApp(other_asgi_app=
    # WsConnGuardMiddleware(...)) 包的 ⇒ 循环走两步就没路了,限流器从未被清过 ——
    # 这条 autouse 夹具一直是结构性空转(全量档 test_fim 拿到 429 就是它的后果)。
    CANDIDATE_ATTRS = ("other_asgi_app", "middleware_stack", "application", "app", "_app")

    def _children(n: object) -> list:
        out = []
        for attr in CANDIDATE_ATTRS:
            v = getattr(n, attr, None)
            if v is not None and v is not n:
                out.append(v)
        return out

    node = _get_app()
    seen: set[int] = set()
    stack = [node]
    limiter = None
    while stack:
        cur = stack.pop()
        if id(cur) in seen:
            continue
        seen.add(id(cur))
        # Starlette 的中间件链是**首次请求时**才建的,而本夹具跑在任何用例之前 ⇒ 不显式建,
        # 链就是 None、BFS 在那一跳断掉。必须**每到一个 Starlette 节点**建一次:
        # 根节点是 socketio.ASGIApp(不是 Starlette 应用,没有 build_middleware_stack),
        # 真正的 FastAPI 在第二跳 —— 旧写法只对根建,等于没建(2026-10-31 全量实测:
        # 19234 条用例的 setup 全部在"找不到限流器"上崩,而单文件跑因未导入 app.main 走
        # 惰性跳过分支、看起来是绿的)。
        if getattr(cur, "middleware_stack", "absent") is None and hasattr(
            cur, "build_middleware_stack"
        ):
            cur.middleware_stack = cur.build_middleware_stack()
        if isinstance(cur, RateLimitMiddleware):
            limiter = cur
            break
        stack.extend(_children(cur))

    if limiter is None:
        # 失效方向必须是"多要一次说明",绝不能是"静默跳过"(§0.3 / §0.10)。
        raise AssertionError(
            "限流隔离夹具没找到 RateLimitMiddleware ⇒ 「每测试前桶为空」这条保证是假的。"
            "要么中间件真的被摘了(那就该由主应用面解释),要么解包链又漂了"
            "(新增的包装层用了别的持有字段名)—— 两种都得改,不许悄悄放行。"
        )
    limiter._buckets.clear()
    yield


@pytest.fixture(autouse=True)
def _reset_checkin_outbound_gate():
    """每个测试前后清空签到出站闸门状态(2026-10-16 立)。

    闸门是进程级单例:429 用例 pause() 后若不复位,后续用例的
    before_request 会直接抛 OutboundPaused(实证 6 个引擎用例连环翻车)。
    """
    from app.services.checkin_outbound import checkin_outbound_gate

    checkin_outbound_gate.reset()
    yield
    checkin_outbound_gate.reset()


# vendor env key 列表单一来源:app/core/llm_gateway.py 模块级 VENDOR_ENV_KEYS
# (LLMGateway._is_stub_mode 第二层直接用它判定,2026-08-31 提取为模块级常量)。
# _is_stub_mode 检查 os.environ 里这些 key 是否有任一非空 → 否就 stub 模式
# app.main 启动时通过 os.environ.setdefault 把 .env 真实 key 同步到 os.environ,
# 必须也清空这些 key,否则 _is_stub_mode 仍 False,会调真实 OpenAI API(测试无 key 必失败)
# 2026-08-31 修复:此前 conftest 维护副本漏 CLOUDFLARE_API_TOKEN / NVIDIA_API_KEY /
# OPENCODE_ZEN_KEY / GITHUB_TOKEN 等 → .env 含这些 key 时 stub 测试被误判非 stub
# (stream pre-flight 422 拦截)批量失败。现 import 权威列表,永不再漂移。


@pytest.fixture(autouse=True)
def _isolate_llm_env(monkeypatch, request):
    """隔离 .env 真实 API key:每个测试前清空 50+ os.environ vendor key,
    确保从干净状态开始。避免测试因 .env 中的真实 key 意外调用真实 API。
    需要真实模式的测试自行 monkeypatch 设置对应 key。
    同时 mock _resolve_from_db 避免 asyncpg 连接数据库(测试环境无 DB)。

    阶段 3 主体(2026-07-26):扁平字段已从 Settings 删除,无需再清空 settings.*_api_key。

    2026-08-25:select_key 的全局 mock 加 real_key_pool marker 闸门 ——
    test_key_pool_selector 直接测 KeyPoolSelector.select_key 真实选择逻辑,
    全局 mock 会把它打回 None 导致 5 个测试失败(assert None is not None)。
    标记 real_key_pool 的测试保留真实 select_key(内部自备 mock pool)。
    """
    # 清空 os.environ 里的 vendor key(app.main 启动时同步过;若本进程尚未
    # 导入 app.main,这里也会顺带完成 llm_gateway 的轻量导入并清掉外壳环境
    # 可能存在的同名 key —— 权威列表单一来源不因惰性化而漂移)
    from app.core.llm_gateway import VENDOR_ENV_KEYS

    for k in VENDOR_ENV_KEYS:
        monkeypatch.delenv(k, raising=False)

    # 2026-08-12 修复:COMBO_CHAINS 也会由 app.main 同步进 os.environ,
    # combo_router 构造时自动加载 → 不清理会污染 test_combo_router::test_list_combos
    # (环境泄漏导致断言 3==2)。与 vendor key 同规则清理。
    monkeypatch.delenv("COMBO_CHAINS", raising=False)

    # 2026-08-22 修复:settings.llm_providers(启动时从 .env 加载的 provider JSON)
    # 含真实 api_key 时,_is_stub_mode() 第一层即判非 stub → 测试打真实 LLM API
    # (慢/花 token/结果不稳定)。清空它,让 stub 判定只看被清空的 os.environ。
    from app.core.config import settings as _settings

    monkeypatch.setattr(_settings, "llm_providers", "")

    # 2026-08-31 修复:settings.github_token(.env 加载)非空时,
    # test_pr_reviewer::TestFetchPrDiff::test_success 断言 rate_limit=="anonymous"
    # 翻转为 "authenticated"(GITHUB_TOKEN 在 os.environ 清了但 settings 层漏清,
    # fetch_pr_diff 降级链 github_token or settings.github_token)。
    monkeypatch.setattr(_settings, "github_token", "")

    # 2026-08-22 修复:本地 .env 的 AGENT_EXECUTOR=loop_v2 会改变
    # /api/agents/execute/stream 的执行路径与 SSE 事件集(loop_v2 无 status/plan
    # 事件),而测试针对默认 langgraph 路径编写。显式锁 langgraph 保证确定性
    # (Phase 0 W1 已将生产默认翻转为 v2;测试里需要 v2 的用例自行 setenv/delenv)。
    monkeypatch.setenv("AGENT_EXECUTOR", "langgraph")

    # 2026-12-06:部署侧 .env 的 AGENT_FORCE_FIRST_TOOL_CHOICE=required 会让
    # "首轮没调工具"的回复多补一次 required 重试 —— 那些只钉单轮行为的用例
    # (钩子点火次数、thinking.delta 次数、stop hook 只停一次)会被第二次迭代
    # 污染,而它们测的不是这条部署姿态。与 AGENT_EXECUTOR 同规则隔离;
    # 需要它的用例自行 monkeypatch.setenv(见 test_agent_loop_v2 的 posture 用例)。
    monkeypatch.delenv("AGENT_FORCE_FIRST_TOOL_CHOICE", raising=False)

    # 2026-08-22 修复:清空 REDIS_URL。app.main 启动时把 .env 的真实
    # REDIS_URL 同步进 os.environ → WorkerPool._init_redis 等组件拿到真实
    # 客户端,submit/_persist 打真实 Redis IO —— 测试协程在真实网络 IO 上
    # 让出控制权,产生调度竞态(test_queue_full_rejected 曾因此 flaky +
    # teardown 死锁)。需要 Redis 的测试自行 monkeypatch.setenv。
    monkeypatch.delenv("REDIS_URL", raising=False)

    # 2026-08-22 补强:delenv 只挡住 os.environ.get("REDIS_URL") 的组件
    # (dag_scheduler/llm_budget_governor/agent_runtime);用 settings.redis_url
    # 的组件(skill_feedback/memory/hook_engine/telemetry/vector_memory 等)
    # 仍持有 .env 固化的真实地址。此前被"redis-py 8.x 默认 RESP3 → 老 Redis
    # HELLO 3 协商必败 → 降级内存"意外掩盖;protocol=2 修复(2026-08-22)后
    # Redis 真实可达 → 测试翻转失败(DLQ 计数/事件循环跨用/sio 房间断言)。
    # 单元测试不依赖外部 Redis 状态:指向端口 1(连接立即拒绝,确定性降级内存)。
    # 显式测试 Redis 行为的测试自行 monkeypatch settings.redis_url 覆盖本值。
    monkeypatch.setattr(_settings, "redis_url", "redis://127.0.0.1:1/0")
    monkeypatch.setattr(_settings, "schedule_redis_url", "redis://127.0.0.1:1/0")

    async def _noop_resolve_from_db(model, owner_uuid=None, *, owner_only=False):
        return None

    monkeypatch.setattr("app.core.llm_gateway._resolve_from_db", _noop_resolve_from_db)

    # 单元测试默认放行付费通道(否则所有用 fake key 的用例都会被新的授权门拦截);
    # 付费授权门专项测试在用例体内自行覆盖该适配点。
    async def _allow_paid_for_tests(provider_code, model):
        return True

    monkeypatch.setattr(
        "app.core.llm_gateway._paid_model_allowed_for_resolve", _allow_paid_for_tests
    )

    # 2026-08-22 修复:_resolve() 三层优先级的第 2 层 KeyPoolSelector.select_key
    # 查真实 DB(ai_relay_key_pool)。测试环境共享 app.main 启动的 asyncpg pool,
    # 并发查询会 "another operation is in progress" 抛错,或拿到 DB 里真实号池
    # key → current_key_pool_id 非 None → complete/astream 走"号池换 key 重试"
    # 而非 FallbackRouter → fallback_used 标记丢失/测试结果随 DB 状态翻转。
    # 单元测试统一 mock 号池不可用(返回 None → 走 .env/llm_providers JSON 层),
    # 需要测号池故障转移的测试自行 monkeypatch 覆盖。
    # 2026-08-25:标 real_key_pool 的测试(test_key_pool_selector)保留真实
    # select_key,不被全局 mock 打回 None。
    if request.node.get_closest_marker("real_key_pool") is None:
        async def _noop_select_key(provider_code):
            return None

        monkeypatch.setattr(
            "app.services.key_pool_selector.KeyPoolSelector.select_key", _noop_select_key
        )


@pytest.fixture(autouse=True)
def _isolate_ab_test_db(monkeypatch):
    """隔离 ab_test_tracker 的真实 DB:全局把 `_get_pool` 换成 mock pool。

    2026-09-12 修复(生产库被测试污染 + 断言随 DB 状态漂移):
    多个用例在 monkeypatch `_get_pool` **之前**就调 `create_test` /
    `load_active_tests`,真实连上生产 PG,造成两类事故:

      ① 写入污染:`test_ab_test_tracker::TestLoadActiveTests::test_duplicate_skill_skipped`
         与 `test_shadow_runner` 系列在 mock 前 create_test →
         INSERT 真实 `agent_ab_tests`(累积 16 行 skill-a 测试垃圾);
      ② 读取漂移:`_ensure_loaded → load_active_tests` 把生产库残留的 running 行
         hydrate 进内存 → `len(stopped)==2`、`totalTests==3`,
         使 test_filter_by_status / test_filter_by_skill / test_with_tests 必失败。

    需要**断言** DB 调用的测试(TestPersistTestToDb / TestLoadActiveTests 的 mock 用例)
    在用例体内 monkeypatch 覆盖本值 —— 用例体晚于 autouse fixture 执行,覆盖后生效,
    其断言仍作用于自己的 mock,不受影响。
    """
    mock_pool = MagicMock()
    mock_conn = MagicMock()
    mock_conn.execute = AsyncMock()
    mock_conn.fetch = AsyncMock(return_value=[])
    mock_pool.acquire.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_pool.acquire.return_value.__aexit__ = AsyncMock(return_value=None)

    async def _mock_get_pool():
        return mock_pool

    monkeypatch.setattr("app.services.ab_test_tracker._get_pool", _mock_get_pool)


@pytest.fixture(autouse=True)
def _isolate_model_sync_db(monkeypatch):
    """隔离 model_sync 的真实 DB:全局把 `get_shared_pool` 换成"不可用"实现。

    2026-09-12 修复(测试直连生产库 → 断言随生产库状态漂移 + 反向删生产数据):
    test_model_sync::TestCleanupOldLogs / TestGetAggregatedStats 直接调
    `ModelSyncService.cleanup_old_logs()` / `get_aggregated_stats()`,二者内部
    `get_shared_pool()` 会真实连上共享 PostgreSQL,并真实执行 DELETE
    ai_model_sync_log。后果:
      ① 断言漂移:test_cleanup_returns_zero_when_no_table 断言"无表→deleted_count=0",
         实际返回值 = 生产库中 30 天前的历史行数;全量跑时库里恰有 6 条超龄行
         → 真删 6 条 → `assert 6 == 0` 失败(单跑时库内无超龄行 → 通过)。
      ② 数据破坏:该 DELETE 删的是生产库真实同步历史。
      ③ 污染来源:`with TestClient(app)` 用例触发 lifespan → model_sync
         `_sync_loop`(app/main.py:214 → model_sync.py:348)后台真实同步 + 清理,
         向生产库写 ai_model_sync_log;测试进程不应触碰生产库。

    注意:model_sync.py:70 是 `from ..core.db_pool import get_shared_pool` 绑定式导入,
    patch `app.core.db_pool.get_shared_pool` 对它无效,必须 patch
    `app.services.model_sync.get_shared_pool`。替换为抛异常后,model_sync 的全部
    DB 方法按既有契约优雅降级(cleanup→deleted_count=0 / stats→零值 dict /
    history→[] / _write_sync_log 静默),断言确定且不再触碰生产库。
    """

    async def _unavailable_get_shared_pool():
        raise RuntimeError(
            "测试隔离:model_sync 的 DB 访问已被 mock(不连真实 PostgreSQL)"
        )

    monkeypatch.setattr(
        "app.services.model_sync.get_shared_pool", _unavailable_get_shared_pool
    )


@pytest.fixture(autouse=True)
def _isolate_checkin_pool_bridge(monkeypatch):
    """隔离「签到账号 → 用户个人号池」反向桥的真实 HTTP 旁路(2026-10-24 立)。

    同一型缺陷的第二现场(前一次是 2026-09-12 的 model_sync 直连生产库,见上一个夹具):
    桥在 8e6f8fe101dd 落地后,`POST /api/checkin/accounts` 会顺带真打本机 apps/api:8802
    的 /api/internal/relay/user-pool/upsert 并**真写库**。取证:同一用例跑两次,
    回写的 `device_map.pool_account_id` 是**同一个 UUID** —— 说明它落在真库里,
    而不是每次新生成。后果两条:
      ① 断言随机器态换形态:api 在听 ⇒ 多出 pool_account_id/pool_uid/pool_synced_at;
         把 API_INTERNAL_BASE_URL 指死端口 ⇒ 变成 pool_bridge_pending。
         test_checkin_api 的两条用例因此在 HEAD 面恒红,且换台机红法不同。
      ② 违反 AGENTS §5 测试隔离铁律(测试不得连真库、不得产生真实副作用)。

    打桩取 (False, 原 device_map):调用方 `routers/checkin.py:283` 只在 changed=True 时
    才 save_device_map,故桩既不写库也不注入 pool_* 键,断言回到确定值;
    桥自身的契约留在 test_checkin_pool_writeback.py / test_internal_checkin_pool.py 里测。
    """
    from app.services import checkin_user_pool_bridge as _bridge

    async def _stub_upsert(**kwargs):
        return False, dict(kwargs.get("device_map") or {})

    async def _stub_delete(**kwargs):
        return None

    monkeypatch.setattr(_bridge, "sync_upsert", _stub_upsert)
    monkeypatch.setattr(_bridge, "sync_delete", _stub_delete)


@pytest.fixture(autouse=True)
def _isolate_jwt_auth(monkeypatch, request):
    """隔离 JWT 中间件:**显式**打开开发放行开关(AI_DEV_NO_AUTH),并清空 jwt_secret。

    .env 中配置了真实 jwt_secret 时,JWTAuthMiddleware 会验证 token,
    不带 token 的 HTTP 测试全部 401(test_routers/test_a2a 等)。
    2026-11-01 安全强化后,"不做鉴权"不再由 `jwt_secret 为空 + node_env=development`
    推导(那条推导让漏配 secret 的部署自动敞开),只能由 `AI_DEV_NO_AUTH=1` 显式打开。
    所以测试的起点改成 `ai_dev_no_auth=True + jwt_secret=""`:语义等价于旧行为,
    但方向是"显式放行",而不是"缺配置就放行"。

    此前 test_dag_api/test_debug_api/test_message_bus/test_personas_router
    各自本地做过同样隔离(2026-08 修复),现提升为全局,消除逐文件遗漏。

    2026-08-25:加 real_jwt marker 闸门 —— test_jwt_auth 的 enable_jwt fixture
    显式设置真实 secret,但 autouse fixture 的 monkeypatch 在显式 fixture 之后
    生效会把它清回空,导致 _verify_token 解码失败(3 个测试 assert None)。
    标 real_jwt 的测试跳过本隔离,自行管理 jwt_secret。
    """
    if request.node.get_closest_marker("real_jwt") is not None:
        return

    from app.core.config import settings

    monkeypatch.setattr(settings, "jwt_secret", "")
    # 2026-11-01:node_env 默认已改为 production;放行改由显式开关承担。
    # 这里同时把环境标成 development:启动校验(validate_secrets/validate_cors_origin)
    # 在生产档要求 JWT_SECRET / CORS_ORIGIN 非空,而测试进程刻意不配密钥。
    # 注意这**不是**放行条件 —— 放行只由 ai_dev_no_auth 决定(下面一行);
    # "生产档缺 secret ⇒ 500 / 文档关闭" 由 tests/test_auth_failclosed_defaults.py 钉住。
    monkeypatch.setattr(settings, "node_env", "development")
    monkeypatch.setattr(settings, "ai_dev_no_auth", True)
    # 第二道(2026-10-31):把"每个用例的起点都是无凭据"变成不变量,而不是依赖
    # worker 分片顺序 —— 进程环境里的真实凭据会让某些"无凭据"用例在长序列下变红。
    # monkeypatch 会在 teardown 还原;用例内自己 setenv 的仍然优先。
    for _k in ("JWT_SECRET", "AI_CALLBACK_SECRET", "INTERNAL_SERVICE_TOKEN"):
        monkeypatch.delenv(_k, raising=False)


@pytest.fixture(autouse=True)
def _isolate_vector_memory(monkeypatch):
    """隔离 vector_memory 单例:每个测试前清空状态 + 强制内存模式。

    原因:
    - conftest 默认 REDIS_URL 仍是 settings.redis_url(测试环境通常无 Redis)
    - vector_memory 默认 _use_redis=True,_get_redis 会尝试连接,失败后才降级
      (会卡住测试几秒,影响速度)
    - VectorMemoryStore 重构后用 _entries + _vectors(原 _store / _next_id 已移除)
    """
    from app.services.vector_memory import vector_memory

    # D8 pgvector 镜像/检索是跨进程持久层:只清内存单例挡不住 pg 里历史运行
    # 累积的条目回流(search() 优先走 pg)。用官方开关补全"强制内存模式"的隔离。
    monkeypatch.setenv("IHUI_PGVECTOR_DISABLE", "1")

    def _force_memory_mode():
        vector_memory._use_redis = False
        vector_memory._redis = None
        vector_memory._entries.clear()
        vector_memory._vectors.clear()
        vector_memory._dirty = False
        vector_memory._hydrated = False

    _force_memory_mode()
    yield
    _force_memory_mode()


@pytest.fixture(autouse=True)
def _isolate_approval_persistence(monkeypatch, tmp_path):
    """隔离审批持久层:全局把 approval_grants.db 重定向到临时目录(每测试独立)。

    2026-09-20 修复(测试自毒化):test_engine_harness_policies::
    test_policy_always_forces_approval_for_low_risk_tool 走真实
    _request_approval 链路,其成功路径的批准落盘(agent_loop_v2 L3377
    _ap.grant("session", key, "mcp_tool"))会把 web_search 授权写入真实
    data/approval_grants.db;下次运行(含新进程)入口持久层预查命中
    'session' → 免弹窗直接执行 → 不发 tool.approval 事件 → 断言
    "未找到 tool.approval 事件" 失败(2026-09-20 全量第二轮实证,磁盘残留
    ('session','web_search\\x1f{"q": "x"}','mcp_tool') 即首次通过时自落盘)。

    单元测试不依赖跨进程磁盘授权状态:统一重定向到 tmp_path,彻底隔离。
    自带 set_db_path(tmp_path) 隔离的测试(test_approval_persistence_51 /
    test_tool_approval_persist_52 / test_network_approval_52 等)用例级覆盖
    依然生效(用例晚于本 autouse fixture 执行);teardown close + monkeypatch
    还原 _DB_PATH,连接惰性重建,不影响真实运行时路径。
    """
    from app.services import approval_persistence as _apm

    _apm.close()  # 关闭可能已打开的真实路径连接,强制按新路径惰性重建
    monkeypatch.setattr(_apm, "_DB_PATH", tmp_path / "approval_grants.db")
    yield
    _apm.close()  # 关闭指向 tmp 的连接;_DB_PATH 由 monkeypatch 还原为默认


@pytest.fixture(autouse=True)
def _isolate_run_journal(monkeypatch, tmp_path):
    """G-244:后台任务 run journal 重定向到每测试独立 tmp(与 _isolate_approval_persistence 同型)。

    两格职责:
    1. 测试不得写真实 `apps/ai-service/data/background_task_runs.jsonl`(工作区卫生 §15,
       且跨测试文件共享 journal 会让 hydrate 读到上一测试的行);
    2. 模块级单例 `background_task_manager` 在 import 时已按默认路径建好 journal 对象,
       仅 patch 模块常量对它无效 ⇒ 一并把单例的 `_journal` 换成 tmp 实例。
    用例里自建 BackgroundTaskManager() 的测试(terminal latch 等)在夹具之后构造,
    读到的已是 patch 过的 DEFAULT_RUN_JOURNAL_PATH。
    """
    from app.services import background_tasks as _bt
    from app.services.task_run_journal import AppendOnlyRunJournal

    journal_path = tmp_path / "background_task_runs.jsonl"
    monkeypatch.setattr(_bt, "DEFAULT_RUN_JOURNAL_PATH", journal_path)
    monkeypatch.setattr(
        _bt.background_task_manager, "_journal", AppendOnlyRunJournal(journal_path)
    )
    yield


# =============================================================================
# tool loop 端到端测试 fixtures(2026-07-24 立,提取自 .ihui-agent/tmp/mock_extension.py)
# =============================================================================

@pytest.fixture
def mock_extension_capability():
    """模拟 extension 端上报的 capability payload。

    参考 mock_extension.py 第 28-32 行 BROWSER_ACTIONS + 第 51-58 行 report_capability。
    用于测试 agent-control 路由的 capability 上报与 status 查询。
    """
    import uuid

    return {
        "endpoint": "extension",
        "instanceId": f"mock-ext-{uuid.uuid4().hex[:8]}",
        "browserActions": [
            "screenshot", "click_element", "type_text", "scroll", "extract_dom",
            "navigate", "wait_for_element", "get_attribute", "hover", "select_option",
            "switch_tab", "close_tab",
        ],
        "computerActions": [],
        "version": "mock-1.0.0",
        "reportedAt": "2026-07-24T00:00:00Z",
    }


@pytest.fixture
def mock_agent_action_handler():
    """模拟 extension 端执行 agent action 的 async handler。

    参考 mock_extension.py 第 99-131 行 handle_agent_action 逻辑:
    不同 action 返回不同 fake data(screenshot → base64 PNG / extract_dom → DOM 树 / 其他 → 通用)。
    """
    async def handler(
        request_id: str,
        action: str,
        category: str,
        params: dict,
    ) -> dict:
        """模拟执行 agent action,返回 fake data。"""
        if action == "screenshot":
            return {
                "screenshot": "mock-base64-png-data",
                "area": "viewport",
                "mock": True,
            }
        elif action == "extract_dom":
            return {
                "dom": [{"tag": "html", "text": "mock page"}],
                "count": 1,
                "totalMatched": 1,
                "mock": True,
            }
        elif action == "navigate":
            return {
                "url": params.get("url", "about:blank"),
                "title": "Mock Page",
                "mock": True,
            }
        else:
            return {
                "mock": True,
                "action": action,
                "executedBy": "extension",
            }

    return handler


@pytest.fixture
def captured_tool_results():
    """收集 tool-result 事件列表,用于 tool loop 测试中断言。

    测试中解析 SSE 流时,把 tool-result 事件追加到此列表,
    结束后检查 repeated / ok / errorCode 等字段。
    """
    return []


# =============================================================================
# 固定测试时钟 seam(2026-11-06 立)
# =============================================================================
# 病征:一批用例直接读墙上时钟造数据/写断言,结论由**运行时刻**决定 —— 跨零点
# (或两次读钟恰好跨零点)就用红,与业务逻辑无关。这不是某个用例的私有问题,
# 所以只在这一处提供注入手段,各文件复用,不再各写一套:
#
#   clock(qoder_mod)                  # 把该模块的 time.time()/datetime.now() 钉到 clock.NOW
#   clock(mod, at=clock.at(0, 0, 30)) # 钉到指定时刻(边界用例)
#
# 为什么必须**按模块**打补丁而不是替换全局 datetime.datetime:
# `from datetime import datetime` 是绑定式导入,模块拿到的是原类引用;改全局模块
# 属性对已导入模块无效。故 fixture 只替换调用方显式给出的模块名。
# 冻结类带 __instancecheck__,保证 `isinstance(x, datetime)` 对真实 datetime 仍为 True
# (如 checkin_scheduler._run_qoder_retry_round 的入参校验),避免冻结把正常分支改坏。
import datetime as _dt_for_clock
import time as _time_for_clock


class _ClockSeam:
    """固定时钟 + 注入器。常量与注入共用一个对象,调用方无需自带 epoch 换算。"""

    CN_TZ = _dt_for_clock.timezone(_dt_for_clock.timedelta(hours=8))
    DAY = "2026-11-06"
    NOW = _dt_for_clock.datetime(2026, 11, 6, 11, 0, tzinfo=CN_TZ).timestamp()
    TODAY = _dt_for_clock.date(2026, 11, 6)

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self._mp = monkeypatch

    def at(self, hour: int = 11, minute: int = 0, second: int = 0, day: str | None = None) -> float:
        """'+08 的某个钟点' → 固定 epoch 秒(不读墙钟)。"""
        y, m, d = (int(x) for x in (day or self.DAY).split("-"))
        return _dt_for_clock.datetime(
            y, m, d, hour, minute, second, tzinfo=self.CN_TZ
        ).timestamp()

    def day_at(self, epoch: float) -> _dt_for_clock.date:
        """epoch → +08 自然日(与生产侧 _cn_day 同口径)。"""
        return _dt_for_clock.datetime.fromtimestamp(epoch, tz=self.CN_TZ).date()

    def __call__(
        self, *modules, at: float | None = None, patch_datetime: bool = True
    ) -> float:
        """把给定模块的 datetime / time 钉到 at(默认 NOW),返回该 epoch。

        patch_datetime=False 只钉 time.time():留给「模块内 datetime 还要读真墙钟
        (如跟真实 now 比 session 剩余寿命)」的用例,避免把相对偏移一并冻死。
        """
        epoch = self.NOW if at is None else at

        class _FrozenMeta(type):
            def __instancecheck__(cls, obj):
                return isinstance(obj, _dt_for_clock.datetime)

        class _FrozenDateTime(_dt_for_clock.datetime, metaclass=_FrozenMeta):
            @classmethod
            def now(cls, tz=None):
                if tz is None:
                    # 与本仓业务口径一致:naive now() 视为 +08 墙上时间
                    return _dt_for_clock.datetime.fromtimestamp(epoch, tz=_ClockSeam.CN_TZ).replace(
                        tzinfo=None
                    )
                return _dt_for_clock.datetime.fromtimestamp(epoch, tz=tz)

            @classmethod
            def utcnow(cls):
                return _dt_for_clock.datetime.fromtimestamp(
                    epoch, tz=_dt_for_clock.UTC
                ).replace(tzinfo=None)

        class _FrozenTimeModule:
            def time(self):
                return epoch

            def __getattr__(self, name):
                return getattr(_time_for_clock, name)

        for module in modules:
            if patch_datetime:
                dt_attr = getattr(module, "datetime", None)
                if isinstance(dt_attr, type):
                    # `from datetime import datetime` 式导入
                    self._mp.setattr(module, "datetime", _FrozenDateTime)
                elif dt_attr is not None:
                    # `import datetime` 式导入:只换 .datetime,其余属性透传
                    shim = type(
                        "_DateTimeShim",
                        (),
                        {
                            "datetime": _FrozenDateTime,
                            "__getattr__": lambda self, name, _dt=dt_attr: getattr(_dt, name),
                        },
                    )
                    self._mp.setattr(module, "datetime", shim())
            # 只换真正的 stdlib time 模块;`from datetime import time` 的模块里
            # time 是 datetime.time 类(如 checkin_scheduler 的 time.min),不能覆盖。
            if getattr(module, "time", None) is _time_for_clock:
                self._mp.setattr(module, "time", _FrozenTimeModule())
        return epoch


@pytest.fixture
def clock(monkeypatch):
    """固定测试时钟注入器,详见上方 seam 注释。"""
    return _ClockSeam(monkeypatch)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

