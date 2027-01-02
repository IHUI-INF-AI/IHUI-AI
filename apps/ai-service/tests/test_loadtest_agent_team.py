# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""压测脚手架（6 万席位专项 AT6-P0-02，2026-12-31）的纯函数单测。

不联网：只测席位生成、心跳批次、分位数、指标累计、内存采样与报告渲染，
真实 HTTP 压测走 ``python -m app.scripts.loadtest_agent_team`` 现场跑。
"""

from __future__ import annotations

from app.scripts.loadtest_agent_team import (
    PACED_RATE_HEADROOM,
    MemorySampler,
    Metrics,
    analyze_soak_series,
    assign_federated_seat_teams,
    assign_seat_teams,
    build_async_batch_at,
    build_beat_batches,
    build_broadcast_batches,
    build_paced_beat_batch,
    build_paced_beat_batches,
    build_seats,
    error_label,
    format_async_verification_prefix,
    keepalive_batch_spacing,
    parse_args,
    percentile,
    plan_async_batches,
    plan_federated_layout,
    render_markdown,
    required_team_count,
    resolve_api_urls,
    sender_fields,
    summarize_latency,
)


def test_build_seats_unique_and_grouped() -> None:
    seats = build_seats(120, "abc123", group_size=50)
    assert len(seats) == 120
    assert len({s.agent_id for s in seats}) == 120
    assert len({s.instance_key for s in seats}) == 120
    assert len({s.owner for s in seats}) == 120
    assert seats[0].instance_key == "loadtest:abc123:seat:00000"
    assert seats[0].parent_key == "loadtest:abc123:group:00"
    assert seats[50].parent_key == "loadtest:abc123:group:01"
    assert seats[119].parent_key == "loadtest:abc123:group:02"
    assert len(seats[0].owner) <= 64


def test_build_seats_rejects_non_positive() -> None:
    try:
        build_seats(0, "abc123")
    except ValueError as exc:
        assert "seats" in str(exc)
    else:  # pragma: no cover - 不抛错即失败
        raise AssertionError("seats=0 应抛 ValueError")


def test_build_beat_batches_cover_all_and_respect_limit() -> None:
    seats = build_seats(1000, "r1")
    batches = build_beat_batches(seats, "team-uuid", seq=3, batch_size=250)
    assert [len(b) for b in batches] == [250, 250, 250, 250]
    flat = [beat for batch in batches for beat in batch]
    assert len(flat) == 1000
    assert {b["instanceKey"] for b in flat} == {s.instance_key for s in seats}
    assert all(b["heartbeatSeq"] == 3 for b in flat)
    assert all(b["teamId"] == "team-uuid" for b in flat)
    assert all(b["tier"] == "seat" and b["status"] == "online" for b in flat)

    # batch_size 超过服务端硬上限 1000 时必须夹回 1000；不传团队时不带 teamId。
    clamped = build_beat_batches(seats, None, seq=1, batch_size=5000)
    assert len(clamped) == 1 and len(clamped[0]) == 1000
    assert "teamId" not in clamped[0][0]


def test_build_beat_batches_per_seat_teams() -> None:
    seats = build_seats(6, "r2")
    teams = assign_seat_teams(seats, ["t0", "t1", "t2"])
    assert teams == ["t0", "t0", "t1", "t1", "t2", "t2"]
    batches = build_beat_batches(seats, teams, seq=2, batch_size=4)
    flat = [beat for batch in batches for beat in batch]
    assert [beat.get("teamId") for beat in flat] == teams


def test_assign_seat_teams_10000_seats_respects_500_limit() -> None:
    seats = build_seats(10000, "r3")
    assert required_team_count(10000) == 21
    team_ids = [f"team-{i:02d}" for i in range(required_team_count(10000))]
    assigned = assign_seat_teams(seats, team_ids)
    assert len(assigned) == 10000
    counts: dict[str, int] = {}
    for team_id in assigned:
        counts[team_id] = counts.get(team_id, 0) + 1
    assert set(counts) == set(team_ids)
    assert all(n <= 500 for n in counts.values())
    assert sum(counts.values()) == 10000


def test_plan_async_batches_same_team_sender_and_keys() -> None:
    seats = build_seats(12, "r4")
    team_ids = ["team-a", "team-b", "team-c"]
    assigned = assign_seat_teams(seats, team_ids)
    by_team = {t: [s for s in seats if assigned[s.index] == t] for t in team_ids}
    plan = plan_async_batches(
        [by_team[t] for t in team_ids], team_ids, "r4", total_messages=10, batch_size=3
    )
    assert sum(len(batch["items"]) for batch in plan) == 10
    assert all(1 <= len(batch["items"]) <= 3 for batch in plan)
    seen_keys: set[str] = set()
    seen_seq: list[int] = []
    for batch in plan:
        team_id = batch["teamId"]
        members = by_team[team_id]
        member_ids = {m.agent_id for m in members}
        assert batch["sender"].agent_id in member_ids
        for item in batch["items"]:
            assert item["toMemberId"] in member_ids
            assert item["toMemberKind"] == "agent"
            assert item["idempotencyKey"] not in seen_keys
            seen_keys.add(item["idempotencyKey"])
            assert item["text"].startswith(format_async_verification_prefix("r4"))
            seen_seq.append(int(item["text"].rsplit("#", 1)[1]))
    assert sorted(seen_seq) == list(range(10))


def test_percentile_linear_interpolation_and_empty() -> None:
    values = [float(i) for i in range(1, 101)]
    assert percentile(values, 0.50) == 50.5
    assert percentile(values, 0.95) == 95.05
    assert percentile(values, 0.99) == 99.01
    assert percentile([7.0], 0.99) == 7.0
    assert percentile([], 0.99) == 0.0
    assert percentile([1.0, 2.0, 3.0], 0.0) == 1.0
    assert percentile([1.0, 2.0, 3.0], 1.0) == 3.0


def test_summarize_latency_shapes() -> None:
    empty = summarize_latency([])
    assert empty["count"] == 0 and empty["p99_ms"] == 0.0
    summary = summarize_latency([10.0, 20.0, 30.0])
    assert summary["count"] == 3
    assert summary["avg_ms"] == 20.0
    assert summary["max_ms"] == 30.0
    assert summary["p50_ms"] == 20.0


def test_metrics_record_and_summary() -> None:
    metrics = Metrics()
    metrics.begin("p2p")
    metrics.record("p2p", ok=True, latency_ms=10.0)
    metrics.record("p2p", ok=True, latency_ms=30.0)
    metrics.record("p2p", ok=False, latency_ms=5.0, error="429:INBOX_SENDER_RATE_LIMITED")
    metrics.record("heartbeat", ok=True, latency_ms=20.0, offered_units=250, ok_units=250)
    metrics.finish("p2p")
    out = metrics.summaries()
    p2p = out["p2p"]
    assert p2p["offered_units"] == 3
    assert p2p["ok_units"] == 2
    assert p2p["failed_units"] == 1
    assert p2p["requests"] == 3 and p2p["ok_requests"] == 2
    assert p2p["errors"] == {"429:INBOX_SENDER_RATE_LIMITED": 1}
    assert p2p["latency_ms"]["count"] == 2  # 只在成功请求上统计延迟
    assert p2p["latency_ms"]["p50_ms"] == 20.0
    assert abs(p2p["loss_rate"] - 1 / 3) < 1e-6
    assert p2p["throughput_per_s"] > 0
    hb = out["heartbeat"]
    assert hb["offered_units"] == 250 and hb["ok_units"] == 250
    assert hb["throughput_per_s"] == 0.0  # 没 begin/finish 的套件不给吞吐


def test_error_label_prefers_business_code() -> None:
    assert error_label(429, {"errorCode": "INBOX_SENDER_RATE_LIMITED"}) == (
        "429:INBOX_SENDER_RATE_LIMITED"
    )
    assert error_label(200, {"code": 404, "message": "empty"}) == "200:404"
    assert error_label(502, None) == "http_502"
    assert error_label(0, {"errorCode": "ConnectError"}) == "0:ConnectError"


def test_memory_sampler_reports_current_process() -> None:
    sampler = MemorySampler([])
    sampler.sample_once()
    out = sampler.summary()
    client = out["client"]
    assert client["samples"] == 1
    assert client["peak_mb"] > 0
    assert client["start_mb"] == client["end_mb"]


def test_render_markdown_contains_suites_and_verification() -> None:
    report = {
        "meta": {
            "run_id": "r1",
            "started_at": "2026-12-31T01:00:00+00:00",
            "finished_at": "2026-12-31T01:01:00+00:00",
            "total_duration_s": 60,
            "seats": 1000,
            "team_id": "team-1",
        },
        "suites": {
            "heartbeat": {
                "offered_units": 3000,
                "ok_units": 3000,
                "loss_rate": 0.0,
                "duration_s": 1.5,
                "throughput_per_s": 2000.0,
                "latency_ms": {"p50_ms": 12.0, "p95_ms": 20.0, "p99_ms": 30.0},
                "errors": {},
            }
        },
        "inbox_verification": {
            "found_p2p": 300,
            "expected_p2p": 300,
            "found_broadcast": 1000,
            "expected_broadcast": 1000,
            "agent_sender_entries": 1300,
            "sender_mismatch": 0,
            "zero_loss": True,
        },
        "online_verification": {
            "online": 1000,
            "expected_online": 1000,
            "keepalive_rounds": 19,
            "all_online": True,
            "server_stats": {"total": 1010, "online": 1000},
        },
        "memory": {"client": {"start_mb": 80.0, "end_mb": 85.0, "peak_mb": 90.0}},
    }
    md = render_markdown(report)
    assert "| heartbeat | 3000/3000 |" in md
    assert "点对点 300/300" in md
    assert "广播 1000/1000" in md
    assert "零丢失=True" in md
    assert "全员在线=True" in md
    assert "峰值 90.0 MB" in md


def test_parse_args_defaults() -> None:
    args = parse_args(["--user-id", "u-1"])
    assert args.seats == 1000
    assert args.hb_batch_size == 250
    assert args.tasks == 1000
    assert args.p2p_rate == 20.0
    assert parse_args(["--user-id", "u-1", "--seats", "10"]).seats == 10


def test_sender_fields_switch() -> None:
    seat = build_seats(1, "r1")[0]
    assert sender_fields(seat, "human") == {}
    assert sender_fields(seat, "seat") == {
        "fromMemberKind": "agent",
        "fromMemberId": "loadtest-seat-r1-00000",
    }


def test_build_broadcast_batches_split_and_clamp() -> None:
    seats = build_seats(1000, "r1")
    batches = build_broadcast_batches(seats, "r1", 500)
    assert [len(b) for b in batches] == [500, 500]
    flat = [item for batch in batches for item in batch]
    assert len(flat) == 1000
    assert len({item["idempotencyKey"] for item in flat}) == 1000
    assert all(item["toMemberKind"] == "agent" and item["text"] == "broadcast r1" for item in flat)
    assert flat[0]["idempotencyKey"] == "bcast:r1:00000"
    assert flat[0]["toMemberId"] == seats[0].agent_id
    # 每批超过服务端硬上限 500 时夹回 500
    clamped = build_broadcast_batches(seats, "r1", 5000)
    assert [len(b) for b in clamped] == [500, 500]


def test_parse_args_seat_and_keepalive_options() -> None:
    args = parse_args(
        [
            "--user-id",
            "u-1",
            "--sender-mode",
            "seat",
            "--broadcast-mode",
            "batch",
            "--hb-interval",
            "30",
        ]
    )
    assert args.sender_mode == "seat"
    assert args.broadcast_mode == "batch"
    assert args.broadcast_batch_size == 500
    assert args.hb_interval == 30.0
    defaults = parse_args(["--user-id", "u-1"])
    assert defaults.sender_mode == "human" and defaults.broadcast_mode == "single"
    assert defaults.hb_interval == 0.0


def test_resolve_api_urls_round_robin_list() -> None:
    assert resolve_api_urls("http://127.0.0.1:8899/, http://127.0.0.1:8900 ,,", "http://127.0.0.1:8802") == [
        "http://127.0.0.1:8899",
        "http://127.0.0.1:8900",
    ]
    # 重复地址去重，保持顺序；空列表回落到 --api-url。
    assert resolve_api_urls("http://a:1,http://a:1,http://b:2", "http://x:9") == ["http://a:1", "http://b:2"]
    assert resolve_api_urls("", "http://127.0.0.1:8802/") == ["http://127.0.0.1:8802"]
    assert parse_args(["--user-id", "u-1", "--api-urls", "http://a:1,http://b:2"]).api_urls == "http://a:1,http://b:2"


def test_plan_federated_layout_60000_seats() -> None:
    layout = plan_federated_layout(60000)
    assert layout["deptCount"] == 60
    assert layout["groupCount"] == 1000
    assert len(layout["groups"]) == 1000
    assert sum(int(g["seatCount"]) for g in layout["groups"]) == 60000
    assert all(int(g["seatCount"]) == 60 for g in layout["groups"])
    dept_group_counts = [len(d["groups"]) for d in layout["departments"]]
    assert len(dept_group_counts) == 60
    assert sum(dept_group_counts) == 1000
    assert sorted(set(dept_group_counts)) == [16, 17]
    assert layout["groups"][0]["seatStart"] == 0
    assert layout["groups"][-1]["seatStart"] + layout["groups"][-1]["seatCount"] == 60000


def test_assign_federated_seat_teams_60000_seats() -> None:
    seats = build_seats(60000, "r-f")
    layout = plan_federated_layout(len(seats))
    group_ids = [f"g-{i:04d}" for i in range(layout["groupCount"])]
    assigned = assign_federated_seat_teams(len(seats), layout, group_ids)
    assert len(assigned) == 60000
    counts: dict[str, int] = {}
    for team_id in assigned:
        counts[team_id] = counts.get(team_id, 0) + 1
    assert len(counts) == 1000
    assert all(n == 60 for n in counts.values())
    assert assigned[:60] == ["g-0000"] * 60
    assert assigned[60:120] == ["g-0001"] * 60


def test_plan_federated_layout_small_and_empty() -> None:
    empty = plan_federated_layout(0)
    assert empty["deptCount"] == 0 and empty["groupCount"] == 0 and empty["groups"] == []
    small = plan_federated_layout(130)
    assert small["groupCount"] == 3 and small["deptCount"] == 3
    assert [g["seatCount"] for g in small["groups"]] == [60, 60, 10]
    assert assign_federated_seat_teams(130, small, ["a", "b", "c"])[-1] == "c"


def test_build_paced_beat_batches_cycle_and_seq() -> None:
    seats = build_seats(5, "rp")
    teams = [f"t{i}" for i in range(5)]
    batches = build_paced_beat_batches(seats, teams, total_beats=12, batch_size=4, start_seq=101)
    assert [len(b) for b in batches] == [4, 4, 4]
    flat = [beat for batch in batches for beat in batch]
    assert len(flat) == 12
    assert [b["heartbeatSeq"] for b in flat] == list(range(101, 113))
    assert [b["agentId"] for b in flat[:6]] == [s.agent_id for s in seats] + [seats[0].agent_id]
    assert [b["teamId"] for b in flat[:6]] == teams + [teams[0]]
    assert build_paced_beat_batches(seats, teams, 0) == []


def test_parse_args_federated_and_hb_paced_options() -> None:
    args = parse_args(
        [
            "--user-id",
            "u-1",
            "--team-layout",
            "federated",
            "--hb-paced-rate",
            "2000",
            "--hb-paced-duration",
            "60",
        ]
    )
    assert args.team_layout == "federated"
    assert args.hb_paced_rate == 2000.0
    assert args.hb_paced_duration == 60.0
    defaults = parse_args(["--user-id", "u-1"])
    assert defaults.team_layout == "flat" and defaults.hb_paced_rate == 0.0


def test_plan_async_batches_balanced_multi_item_per_member() -> None:
    # AT6-P3-02：总量能被「团队数 × 单批上限」装下时按团队均摊，同一批可含同成员多条消息
    seats = build_seats(12, "rb")
    team_ids = ["t0", "t1", "t2", "t3"]
    assigned = assign_seat_teams(seats, team_ids)
    by_team = {t: [s for s in seats if assigned[s.index] == t] for t in team_ids}
    plan = plan_async_batches(
        [by_team[t] for t in team_ids], team_ids, "rb", total_messages=8, batch_size=5
    )
    assert len(plan) == 4
    assert all(len(batch["items"]) == 2 for batch in plan)
    seen_keys: set[str] = set()
    per_team: dict[str, int] = {}
    for batch in plan:
        team_id = batch["teamId"]
        members = {m.agent_id for m in by_team[team_id]}
        assert batch["sender"].agent_id in members
        per_team[team_id] = per_team.get(team_id, 0) + len(batch["items"])
        for item in batch["items"]:
            assert item["toMemberId"] in members
            assert item["idempotencyKey"] not in seen_keys
            seen_keys.add(item["idempotencyKey"])
    assert per_team == dict.fromkeys(team_ids, 2)
    assert len(seen_keys) == 8


def test_paced_rate_headroom_covers_wall_clock_jitter() -> None:
    # 稳态限速带 2% 发送余量：目标 5,000 条/秒 × 60 秒的报价条数实测仍 ≥ 5,000 条/秒
    assert PACED_RATE_HEADROOM == 0.02
    total_messages = int(round(5000 * (1 + PACED_RATE_HEADROOM) * 60))
    assert total_messages == 306000
    # 末批请求回报再慢 1 秒，实测吞吐仍 ≥ 5,000 条/秒
    assert total_messages / 61.0 >= 5000
    hb_total = int(round(2000 * (1 + PACED_RATE_HEADROOM) * 60))
    assert hb_total == 122400
    assert hb_total / 61.0 >= 2000


def test_keepalive_batch_spacing_even_within_interval() -> None:
    # AT6-P3-02 第五轮：六万席一轮 240 批心跳按 interval 均摊，不再 240 批同时并发
    spacing = keepalive_batch_spacing(240, 60.0)
    assert abs(spacing - 0.25) < 1e-9
    # 全部批次均匀铺满 interval（相邻间隔一致，总跨度 = interval - spacing）
    offsets = [i * spacing for i in range(240)]
    assert offsets[0] == 0.0
    assert abs((offsets[-1] + spacing) - 60.0) < 1e-9
    assert all(abs((offsets[i + 1] - offsets[i]) - spacing) < 1e-9 for i in range(239))
    # 异常输入安全兜底
    assert keepalive_batch_spacing(0, 30.0) == 0.0
    assert keepalive_batch_spacing(240, 0.0) == 0.0


def test_build_paced_beat_batch_streaming_matches_full_plan() -> None:
    # AT6-P3-03：24 小时心跳按批流式生成，拼起来必须与一次性预生成完全一致
    seats = build_seats(7, "rs")
    teams = ["t0", "t1", "t2"]
    full = build_paced_beat_batches(seats, teams, 20, batch_size=6, start_seq=101)
    streamed = []
    produced = 0
    while produced < 20:
        take = min(6, 20 - produced)
        streamed.append(
            build_paced_beat_batch(seats, teams, produced, take, 101)
        )
        produced += take
    assert streamed == full
    assert build_paced_beat_batch(seats, teams, 0, 0) == []
    assert build_paced_beat_batch([], "t", 0, 5) == []


def test_build_async_batch_at_matches_plan_and_caps() -> None:
    seats = build_seats(20, "ra")
    team_ids = ["ta", "tb"]
    assigned = assign_seat_teams(seats, team_ids)
    by_team = {t: [s for s in seats if assigned[s.index] == t] for t in team_ids}
    plan = plan_async_batches(
        [by_team[t] for t in team_ids], team_ids, "ra", total_messages=25, batch_size=6
    )
    # 非均衡分支（总量 > 团队数×单批上限）：每批 6 条、末批 1 条；同一构造函数应逐字段复现
    assert [len(b["items"]) for b in plan] == [6, 6, 6, 6, 1]
    rebuilt = []
    for idx, batch in enumerate(plan):
        rebuilt.append(
            build_async_batch_at(
                by_team[batch["teamId"]],
                batch["teamId"],
                "ra",
                idx // len(team_ids),
                batch["offset"],
                6,
                max_items=len(batch["items"]),
            )
        )
    assert [b["items"] for b in rebuilt] == [b["items"] for b in plan]
    assert [b["teamId"] for b in rebuilt] == [b["teamId"] for b in plan]
    assert [b["offset"] for b in rebuilt] == [b["offset"] for b in plan]
    tiny = build_async_batch_at(by_team["ta"], "ta", "ra", 0, 0, 999, max_items=2)
    assert len(tiny["items"]) == 2
    assert all(item["toMemberId"] in {s.agent_id for s in by_team["ta"]} for item in tiny["items"])
    # soak 小流量模式允许同一成员同批收多条（成员 10 人、单批 200 条也能装满）
    repeat = build_async_batch_at(
        by_team["ta"], "ta", "ra", 0, 0, 250, max_items=200, allow_repeat=True
    )
    assert len(repeat["items"]) == 200
    assert len({item["idempotencyKey"] for item in repeat["items"]}) == 200
    assert {item["toMemberId"] for item in repeat["items"]} == {s.agent_id for s in by_team["ta"]}


def test_analyze_soak_series_detects_leak_and_insufficient() -> None:
    flat = analyze_soak_series([200.0] * 40)
    assert flat["status"] == "ok" and flat["leaked"] is False and flat["growth"] == 0.0
    # 全程持续线性上涨：后段中位数明显高于前段，超过 max(64MB, 峰值×15%)
    rising = [200.0 + i * 5.0 for i in range(40)]
    leak = analyze_soak_series(rising)
    assert leak["status"] == "ok" and leak["leaked"] is True
    # 前段预热高峰随后回落并稳定：跳过前 25% 后判定不泄漏
    warm = [400.0] * 10 + [220.0] * 30
    assert analyze_soak_series(warm)["leaked"] is False
    # 样本不足不判绿
    assert analyze_soak_series([1.0, 2.0, 3.0])["status"] == "insufficient"
    # 连接数判据复用同一函数：恒定不算泄漏，后段增长 4 条超过阈值 3
    assert analyze_soak_series([8.0] * 20, abs_floor=3.0, ratio=0.0)["leaked"] is False
    conns = [8.0] * 10 + [12.0] * 10
    assert analyze_soak_series(conns, abs_floor=3.0, ratio=0.0)["leaked"] is True


def test_metrics_reservoir_sampling_bounded_for_long_soak() -> None:
    m = Metrics(latency_sample_cap=100)
    m.begin("soak_heartbeat")
    for i in range(10000):
        m.record("soak_heartbeat", ok=True, latency_ms=float(i % 1000), offered_units=10)
    m.finish("soak_heartbeat")
    summary = m.summaries()["soak_heartbeat"]
    assert summary["requests"] == 10000 and summary["ok_requests"] == 10000
    assert summary["ok_units"] == 100000
    # 蓄水池上限 100：客户端不会因为 24 小时上百万次请求把延迟样本全部堆进内存
    assert summary["latency_ms"]["count"] == 100
    # 0..999 均匀分布，100 个无偏样本的分位数与真实值偏差应在合理范围
    assert 400 <= summary["latency_ms"]["p50_ms"] <= 600
    assert 880 <= summary["latency_ms"]["p99_ms"] <= 1000
    # 默认模式（cap=0）仍保留全量样本，短压测精确口径不变
    full = Metrics()
    for i in range(50):
        full.record("x", ok=True, latency_ms=float(i))
    assert full.summaries()["x"]["latency_ms"]["count"] == 50


def test_parse_args_soak_defaults() -> None:
    defaults = parse_args(["--user-id", "u-1"])
    assert defaults.soak_duration == 0.0
    assert defaults.soak_msg_rate == 10.0
    assert defaults.soak_msg_batch_size == 250
    assert defaults.soak_task_rate == 1.0
    assert defaults.soak_sample_interval == 60.0
    assert defaults.max_latency_samples == 20000
    args = parse_args(
        [
            "--user-id",
            "u-1",
            "--soak-duration",
            "86400",
            "--soak-checkpoint-out",
            "x.jsonl",
        ]
    )
    assert args.soak_duration == 86400.0 and args.soak_checkpoint_out == "x.jsonl"
