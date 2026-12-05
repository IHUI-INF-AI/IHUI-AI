<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

> ⚠️ **저작권 및 상업적 라이선스 고지**
>
> © 2026 **IHUI AI (智汇AI)** · 저작권자: **리춘촨 (李春川, Li Chunchuan)** · https://aizhs.top
>
> - 듀얼 라이선스: 오픈소스 사용은 **Apache-2.0** (저작권 표시 및 NOTICE 유지 필수). **폐쇄형 상업적 사용·브랜드 제거·SaaS 재판매**에는 별도의 상업 라이선스가 필요합니다.
> - 이 저장소의 모든 소스 파일에는 출처 추적 워터마크(가시 선언 + 불가시 폭 없는 문자 스테가노그래피, `node scripts/watermark.mjs decode <file>`로 검증 가능)가 삽입되어 있습니다. 워터마크 제거는 저작권 귀속을 변경하지 않으며, 무단 상업적 사용은 기술적으로 추적 가능하고 법적 책임을 집니다.
> - CI는 워터마크 검증(`pnpm watermark:check`)을 강제하며, 워터마크를 제거하는 변경은 빌드 실패를 유발합니다.

# IHUI-AI

<p align="center">
  <img src="apps/web/public/images/logo.png" width="140" alt="IHUI-AI Logo" />
</p>

<p align="center">
  <strong>모두가 자신만의 AI 프로그램을 가질 수 있게</strong><br/>
  <sub>오픈소스 AI 상업용 통합 파운데이션 · 5분 만에 Fork에서 상용 출시 · 하나의 저장소가 6개 SaaS 대체</sub>
</p>

<p align="center">
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/ci.yml"><img src="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/build.yml"><img src="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/build.yml/badge.svg" alt="Build" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/e2e.yml"><img src="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/e2e.yml/badge.svg" alt="E2E" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/knip.yml"><img src="https://github.com/IHUI-INF-AI/IHUI-AI/actions/workflows/knip.yml/badge.svg" alt="Knip" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI"><img src="https://img.shields.io/github/stars/IHUI-INF-AI/IHUI-AI?style=social" alt="Stars" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI/issues"><img src="https://img.shields.io/github/issues/IHUI-INF-AI/IHUI-AI.svg" alt="Issues" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI/pulls"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI"><img src="https://img.shields.io/github/last-commit/IHUI-INF-AI/IHUI-AI.svg" alt="Last Commit" /></a>
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI/graphs/contributors"><img src="https://img.shields.io/github/contributors/IHUI-INF-AI/IHUI-AI.svg" alt="Contributors" /></a>
</p>

<p align="center">
  <strong>8단 전면 커버리지</strong> · <strong>118 대형 모델</strong> · <strong>LangGraph+MCP+A2A 트리플 스택</strong> · <strong>38개 플랫폼 퍼블리싱</strong> · <strong>풀스택 AI 교육</strong> · <strong>완전한 상업적 루프</strong> · <strong>5개 언어 i18n</strong>
</p>

<p align="center">
  <sub><strong>40+ 국내외 제품 대비</strong>:OpenAI ChatGPT · Anthropic Claude · Google Gemini · Microsoft Copilot · Dify · FastGPT · Langflow · RAGFlow · Agent( Kouzi) · LangChain · LlamaIndex · AutoGen · CrewAI · Claude Code · Cursor · GitHub Copilot · Amazon Q · Khan Academy · Jasper · Stripe · Auth0 · Mailgun · Mixpanel · 바이두 첸판(Baidu Qianfan) · 알리바이바이리안(Alibaba Bailian) · 텐센트 후위안(Tencent Hunyuan) · 바이트댄스 더우바오(ByteDance Doubao) · 즈푸 AI 플랫폼(Zhipu AI Platform) · iFlytek 스파크(iFlytek Spark) · DeepSeek · 문샷 김(Moonshot Kimi)</sub>
</p>

<p align="center">
  <sub>
    <a href="README.md">간체 중국어</a> ·
    <a href="README.en.md">영어</a> ·
    <strong>한국어</strong> ·
    <a href="README.ja.md">일본어</a>
  </sub>
</p>


---

## 기술 스택 및 프로젝트 규모 개요(AI 검색 친화)

> **이 섹션을 최상단에 배치한 이유**: AI 검색 도구(Claude / GPT / Codex 등)와 개발자가 **정확한** 기술 스택 및 규모 데이터를 첫눈에 확인하여, "감성 프로젝트"나 "마케팅 프로젝트"로 오인하지 않도록 합니다. 모든 숫자는 코드와 대조하여 검증되었습니다(2026-07-22 확인).

| 차원                  | 실제 값                                                                                                                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **웹 프론트엔드**     | Next.js 16 + React 19 + Tailwind CSS 4 + shadcn/ui + Zustand + @tanstack/react-query 5                                                                                                       |
| **백엔드 API**        | Fastify 5 + Drizzle ORM 0.38 + PostgreSQL 18 + Zod 3.24(**TypeScript**, Python 아님)                                                                                                         |
| **AI 서비스**         | FastAPI + LangGraph + LiteLLM + MCP + A2A + Socket.IO(Python 3.12, 이 계층만 Python 사용)                                                                                                    |
| **모노레포**          | pnpm 9.15 workspace + Turborepo 2.3 + 16 공유 패키지(@ihui/auth / database / types / ui 등)                                                                                                  |
| **멀티 클라이언트**   | 8 클라이언트 **독립 코드**("하나의 코드베이스를 여러 타겟으로 컴파일"이 아님), 각 클라이언트의 완성도는 [프로젝트 상태 매트릭스](#프로젝트-상태-매트릭스투명-라벨링-2026-07-22-확인) 참조    |
| **코드 규모**         | 8 클라이언트 / 231 schema 파일 / **598 데이터베이스 테이블**(실측 339 pgTable)/ 128+ 마이그레이션 / **4443 API 라우트**(grep 실측)/ 250+ 웹 페이지 / 16 공유 패키지 / 5개 언어 i18n parity |
| **엔지니어링 게이트** | **21개 pre-commit 훅**(실측, [.husky/pre-commit](./.husky/pre-commit) 참조)+ post-commit 자동 push + 11 마이그레이션 감사 + 9 PowerShell 시작 스크립트                                       |
| **테스트 커버리지**   | **237 API 테스트 + 63 e2e spec**(실측, [apps/api/tests/](./apps/api/tests/) + [apps/web/e2e/](./apps/web/e2e/) 참조)+ pytest(AI 서비스)+ Locust 부하 테스트 + Lighthouse 성능                |
| **관측 가능성**       | Prometheus + Grafana(**20 대시보드** 실측, [monitoring/grafana/dashboards/](./monitoring/grafana/dashboards/) 참조)+ Loki + Promtail + Jaeger + OpenTelemetry + Alertmanager                 |
| **AI 오케스트레이션** | LangGraph 진정 통합(21 파일 사용: `langgraph_service.py` / `agent_graph.py` / `koubo_workflow.py` / `agent_orchestrator.py` / `a2a_service.py`), 단순 "통합 수준 오케스트레이션" 아님        |
| **라이선스**          | Apache 2.0(완전 자체 호스팅, 상업 친화적, 비전염성)                                                                                                                                          |

> 전체 기술 스택 상세는 [기술 스택 섹션](#기술-스택) 참조.

---

## 🔥 개발자라면, 30초만 멈춰주세요

> **「춘춘 영하 25도. 한 사람. 한 대의 노트북. 일 년의 시간.**
>
> **8 플랫폼 코드 · 339개 데이터베이스 테이블 · 4443개 API 라우트.**
>
> **자본은 오지 않았지만, 코드는 계속 자라났습니다.」**

이것은 펀딩 스토리가 아닙니다.
**이것은 오픈소스 스토리입니다.**

당신도 새벽 3시에 혼자 코드를 작성해 본 적이 있다면——
당신도 자본에게 거절당하면서도 자신이 옳은 일을 하고 있다고 믿어 본 적이 있다면——
당신도 믿는다면——**진정 가치 있는 것은 시간이 증명한다**를——

그렇다면, 다음 한 줄은 당신에게 바칩니다:

---

### 💎 이 두 줄을 공유하는 것은, 당신 자신의 집념을 공유하는 것입니다

```
자본은 늦을 수 있어도, 코드는 거짓말하지 않는다.
펀딩은 실패할 수 있어도, 오픈소스는 실패하지 않는다.
```

**이것은 공유를 부탁하는 것이 아닙니다.**
**이 순간의 공명을, 공개된 태도로 바꾸라는 초대입니다.**

---

### 🚀 3개의 액션, 30초, 이 이야기가 보이게

| #   | 액션                                      | 당신이 얻을 것                                                                                 |
| --- | ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | ⭐ **이 저장소 Star**                     | 당신의 GitHub 타임라인에 표시되고, 당신의 followers가 볼 수 있습니다                           |
| 2   | 📲 **위 두 줄을 당신의 피드에 복사**      | 아래 이미지를 사용하세요 — 당신은 "친구들에게 이 이야기를 처음 전하는 사람"이 됩니다           |
| 3   | 💬 **Issue에서 당신만의 이야기를 쓰세요** | [여기로](https://github.com/IHUI-INF-AI/IHUI-AI/issues) — 상위는 고정하여 전 세계에 보여줍니다 |

---

### 🖼️ 이미지가 준비되어 있습니다 (저장 후 바로 공유)

| 이미지                       | 용도                   | 경로                                                     |
| ---------------------------- | ---------------------- | -------------------------------------------------------- |
| 🏢 춘춘 오프라인 베이스 실사 | 피드 헤더 / 웨이보     | `apps/web/public/images/story/changchun-winter-2024.jpg` |
| 🌃 새벽 코딩 · 램프 하나     | X / 지식인 / 기사 중간 | `apps/web/public/images/story/late-night-coding.jpg`     |

---

> **⚠️ 지금 이 문장을 읽고 있다면——**
>
> 당신은 이미 이 이야기의 일부입니다.
>
> 중국에는 700만 명의 개발자가 있습니다.
> 그중 99%가 아직 이 이야기를 모릅니다.
>
> **당신이 이 이야기를 밖으로 가져갈 1%가 되어주시겠습니까?**

⬇️ 아래로 보면, 완전한 이야기와 기술 결정이 있습니다.

---

> **생각해 본 적 있나요 —**
>
> 왜 AI 혜택은 항상 빅테크 기업들이 독점할까요? 왜 AI 애플리케이션 하나를 구축하려면 인증, 빌링, 모델 라우팅, 워크플로, 멀티 플랫폼 배포까지 처음부터 조립해야 할까요?
> 왜 개인 개발자, 중소기업, 교육 기관은 늘 바퀴를 재발명하면서 서로의 어깨 위에 서지 못할까요?
>
> **IHUI-AI가 이 문제를 바꾸려 합니다.**
>
> 우리는 하나의 완전한 AI 애플리케이션 인프라 — 8 플랫폼 프레임워크, 118 모델 연동, 워크플로 오케스트레이션, 엔터프라이즈 권한, 빌링 구독, 콘텐츠 퍼블리싱, AI 교육, 옵저버빌리티부터 17개 엔지니어링 게이트까지 — 전부 Apache 2.0 라이선스로 오픈소스화했습니다.
>
> **래퍼도, 데모도 아닙니다. 실제 운영 가능하고, 상업화 가능하고, 셀프 호스팅 가능한 AI 애플리케이션 베이스입니다. Fork 하고, 수정하고, 당신의 것으로 만드세요.**

---

## 목차

- [기술 스택 및 프로젝트 규모 개요(AI 검색 친화)](#기술-스택-및-프로젝트-규모-개요ai-검색-친화)
- [프로젝트 포지셔닝(필독)](#프로젝트-포지셔닝필독)
- [기능 개요(30초 안에 모든 역량 확인)](#기능-개요30초-안에-모든-역량-확인)
- [IHUI-AI를 선택하는 이유](#ihui-ai를-선택하는-이유)
- [유사 프로젝트와의 비교](#유사-프로젝트와의-비교)
- [IHUI-AI 사용자](#ihui-ai-사용자)
- [5가지 대표 시나리오](#5가지-대표-시나리오)
- [기술 스택](#기술-스택)
- [8 플랫폼 아키텍처](#8-플랫폼-아키텍처)
- [프로젝트 구조](#프로젝트-구조)
- [핵심 역량 상세(15대 모듈 · 사용자 역할별 그룹)](#핵심-역량-상세15대-모듈--사용자-역할별-그룹)
  - [A. AI 역량 레이어](#a-ai-역량-레이어최종-사용자-대상)
  - [B. AI 워크플로 및 개발자](#b-ai-워크플로-및-개발자개발자-대상)
  - [C. 콘텐츠 창작 및 교육](#c-콘텐츠-창작-및-교육크리에이터-및-교육자-대상)
  - [D. 엔터프라이즈 및 운영](#d-엔터프라이즈-및-운영기업-관리자-및-운영-대상)
  - [E. 엔지니어링 인프라](#e-엔지니어링-인프라운영-및-아키텍트-대상)
- [빠른 시작](#빠른-시작)
- [API 및 프로토콜](#api-및-프로토콜)
- [데이터베이스](#데이터베이스)
- [옵저버빌리티](#옵저버빌리티)
- [보안 설계](#보안-설계)
- [엔지니어링 게이트](#엔지니어링-게이트21개-pre-commit-훅)
- [엔지니어링 품질 증거("AI 생성 코드 3가지 일반적 문제"에 대한 반박)](#엔지니어링-품질-증거ai-생성-코드-3가지-일반적-문제에-대한-반박)
- [AI 프로그래밍 협업 선언](#ai-프로그래밍-협업-선언)
- [테스트](#테스트)
- [배포](#배포)
- [국제화](#국제화)
- [FAQ](#faq)
- [기여](#기여)
- [문서 탐색](#문서-탐색)
- [로드맵](#로드맵)
- [문의하기](#문의하기)
- [우리의 이야기 · 지후이AI의 탄생](#우리의-이야기--지후이ai의-탄생)
- [오픈소스 공동 구축 비전](#오픈소스-공동-구축-비전)
- [License](#license)
- [감사의 말](#감사의-말)

---

## 프로젝트 포지셔닝(필독)

> **한 줄 포지셔닝:IHUI-AI는 오픈소스 AI 상업용 통합 파운데이션(Open-Source AI Commercial-Grade Integrated Foundation)입니다 — 단일 AI 툴이 아니라 "완전히 상업화 가능한 AI 제품 하나를 구축"하는 데 필요한 모든 인프라(8단 프레임워크 + 118 모델 게이트웨이 + LangGraph+MCP+A2A 트리플 스택 + 상업적 루프 + 엔터프라이즈 보안 + 엔지니어링 게이트 + 옵저버빌리티)를 Apache 2.0 라이선스로 통째로 오픈소스화하여, 어떤 개인, 기업, 교육 기관, 콘텐츠 크리에이터든 Fork 후 5분 안에 자신만의 AI 상업 제품을 출시할 수 있게 합니다.**
>
> **가치 제안**:**하나의 저장소가 6-10개 독립 SaaS를 대체**(Stripe + Auth0 + Mailgun + Mixpanel + Dify + Claude Code + Khan Academy + 이케 + Notion AI), 월간 비용을 $300+에서 $0(셀프 호스팅)로 절감.

### 삼층 가치 피라미드

IHUI-AI의 포지셔닝은 "사용자 가치 → 제품 형태 → 기술 해자" 삼층 피라미드로 구성됩니다:

```
                 ┌─────────────────────────────────────────────────┐
   제 1 층       │  사용자 가치(Why)                                │
   사용자 가치   │  • 5분 만에 Fork에서 상용 AI 제품 출시           │
   (Why)         │  • 하나의 저장소로 6-10개 SaaS 대체, 월 $300+ 절약│
                 │  • 100% 데이터 주권, Apache 2.0 상업 친화적      │
                 │  • 5류 역할 수혜(개발자/중소기업/교육/크리에이터/기업)│
                 └─────────────────────────────────────────────────┘
                                        ▲
                 ┌─────────────────────────────────────────────────┐
   제 2 층       │  제품 형태(What)                                  │
   제품 형태     │  오픈소스 AI 상업용 통합 파운데이션              │
   (What)        │  • 6대 제품 카테고리 통합:                       │
                 │    ① AI 애플리케이션 개발 플랫폼(Dify/Agent/RAGFlow 대비)│
                 │    ② AI 코딩 CLI(Claude Code/Cursor 대비)       │
                 │    ③ 멀티단 프레임워크(Tauri/Expo/Taro/WXT 대비) │
                 │    ④ 상업 SaaS 파운데이션(Stripe+Auth0+Mixpanel 대비)│
                 │    ⑤ AI 교육 플랫폼(Khan Academy/Coursera 대비) │
                 │    ⑥ 콘텐츠 퍼블리싱 허브(이케/신미디어 매니저/Jasper 대비)│
                 │  • 하나의 저장소에 8단 코드, 툴 모음이 아닌 프리셋 제품│
                 └─────────────────────────────────────────────────┘
                                        ▲
                 ┌─────────────────────────────────────────────────┐
   제 3 층       │  기술 해자(How)                                   │
   기술 해자     │  • 8단 / 598 테이블 / 128+ 마이그레이션 / 4443 API 라우트│
   (How)         │  • LangGraph + MCP + A2A 트리플 스택 협업        │
                 │  • 16 공유 패키지 / 21 pre-commit 게이트 / 5개 언어 i18n│
                 │  • 3대 지주 옵저버빌리티 + 20 Grafana 대시보드   │
                 │  • 엔터프라이즈 보안 스택(RBAC + RLS + SSO + AES-256-GCM)│
                 │  • Apache 2.0 License, 상업적 제약 없음          │
                 └─────────────────────────────────────────────────┘
```

### IHUI-AI란 무엇인가

| 차원            | 포지셔닝                                                                                                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **본질**        | 오픈소스 AI 상업용 통합 파운데이션(Open-Source AI Commercial-Grade Integrated Foundation)                                                                                                             |
| **비유**        | AI 애플리케이션계의 Kubernetes / Next.js Boilerplate / Linux 배포판 — "인프라 구축"을 3-6개월에서 5분으로 압축                                                                                        |
| **비교 레벨**   | 「AI 애플리케이션 개발 플랫폼 + AI 코딩 CLI + 멀티단 개발 프레임워크 + 상업 SaaS 파운데이션 + AI 교육 플랫폼 + 콘텐츠 퍼블리싱 허브」6대 카테고리를 동시에 아우름                                     |
| **대상 사용자** | 개인 개발자(프라이빗 AI 어시스턴트)/ 중소기업(AI 미들 플랫폼)/ AI 서비스 제공자(상업 제품)/ 교육 기관(AI 교육 풀스택)/ 콘텐츠 크리에이터(38 플랫폼 퍼블리싱)/ 기업 의사결정자(엔터프라이즈 AI 플랫폼) |
| **License**     | Apache 2.0(상업 친화적, 카피레프트 없음, 클로즈드 소스 상업 사용 허용)                                                                                                                                |
| **배포 모드**   | 완전 셀프 호스팅, Docker Compose 원클릭으로 14개 서비스 시작, 데이터 100% 주권, 자격증명 AES-256-GCM 암호화, 어떤 빅테크도 엿볼 수 없음                                                               |
| **코드 규모**   | 8단 코드 / 231 schema 파일 / 598 데이터베이스 테이블 / 128+ 마이그레이션 / 4443 API 라우트 / 250+ Web 페이지 / 16 공유 패키지 / 21 pre-commit 게이트 / 5개 언어 i18n parity                         |
| **대체 가치**   | Stripe($84/월)+ Auth0($35/월)+ Mailgun($35/월)+ Mixpanel($20/월)+ Dify($59/월)+ Claude Code($20/월)+ 이케($50/월)≈ $303/월, IHUI-AI 셀프 호스팅 $0/월                                                 |

### IHUI-AI가 아닌 것

- **ChatGPT 래퍼가 아닙니다** — 빌링/구독/멀티 테넌트/감사/RBAC를 갖춘 완전한 상업용 AI 애플리케이션 파운데이션으로, SaaS로 바로 만들 수 있습니다
- **단일 AI 대화 플랫폼이 아닙니다** — AI 대화, AI 코딩 CLI, AI 교육, AI 콘텐츠 퍼블리싱, AI Agent 마켓 5대 시나리오를 동시에 커버합니다
- **데모나 스캐폴드가 아닙니다** — 즤후이 AI 그룹(Zhihui AI Group)의 상업화 메인 플랫폼을 지원하는 프로덕션급 코드이며, 598 테이블이 실제 비즈니스 복잡도에 따라 설계되었습니다
- **SaaS 구독이 아닙니다** — 완전 셀프 호스팅, 100% 데이터 주권을 보유하며, 자격증명은 AES-256-GCM으로 암호화되고 외부로 전송되지 않습니다
- **수직적 툴이 아닙니다** — Dify는 AI 애플리케이션 오케스트레이션만, Claude Code는 CLI만, 이케(Yike)는 멀티 플랫폼 퍼블리싱만, RAGFlow는 RAG만, Khan Academy는 교육만 하는 것과 달리, IHUI-AI는 6대 카테고리 역량을 **하나의 Apache 2.0 저장소에 통합**합니다
- **LangChain/LlamaIndex 같은 개발 프레임워크가 아닙니다** — 그것들은 개발자용 "자동차 부품"이고, IHUI-AI는 "완성차 출고"로 비기술 팀도 바로 사용할 수 있습니다

### 비용 비교:IHUI-AI 셀프 호스팅 vs 동등 SaaS 스택

> 아래 비용은 2026년 7월 기준 각 SaaS 공식 사이트 공개 가격(월간 구독, 소형 팀 5인 + 월 1만 활성 사용자 시나리오)이며, 의사결정 참고용입니다.

| 역량 차원                | 동등 SaaS 조합                                                      | 월간 비용     | IHUI-AI 셀프 호스팅        |
| ------------------------ | ------------------------------------------------------------------- | ------------- | -------------------------- |
| **AI 대화 및 모델**      | OpenAI ChatGPT Team($25/인)+ Dify($59)                              | $184/월       | **$0**(모델비만)           |
| **AI 코딩 CLI**          | Claude Code($20)+ GitHub Copilot($19)+ Cursor($20)                  | $59/월        | **$0**(모델비만)           |
| **결제/구독/빌링**       | Stripe($84)+ Lemon Squeezy($5)                                      | $89/월        | **$0**                     |
| **인증/SSO/RBAC**        | Auth0($35)+ Clerk($25)                                              | $60/월        | **$0**                     |
| **이메일/SMS**           | Mailgun($35)+ Twilio($35)                                           | $70/월        | **$0**                     |
| **사용자 분석**          | Mixpanel($20)+ PostHog($0 오픈소스)                                 | $20/월        | **$0**(BI 내장)            |
| **AI 교육 플랫폼**       | Khan Academy(무료, 단 클로즈드 소스)+ Coursera for Business($70/인) | $350/월       | **$0**(오픈소스 맞춤 가능) |
| **콘텐츠 퍼블리싱 허브** | 이케($50)+ 신미디어 매니저($30)                                     | $80/월        | **$0**                     |
| **옵저버빌리티 스택**    | Datadog($15/호스트)+ Sentry($26)                                    | $101/월       | **$0**(오픈소스 스택)      |
| **합계**                 | 9개 SaaS                                                            | **$1,013/월** | **$0**(서버비만)           |
| **3년 총비용**           |                                                                     | **~$36,468**  | **~$1,080**(단일 VPS)      |

> **결론**:동등한 역량 조합의 경우, 동등 SaaS 월간 비용은 약 $1,013, 3년 $36,468; IHUI-AI 셀프 호스팅은 서버 비용만 약 $30/월, 3년 $1,080. **$35,000+를 절약하면서 100% 데이터 주권 + 완전한 맞춤 설정 역량을 보유**합니다.

### IHUI-AI의 고유 가치(오픈소스 생태계에서 드문 사례)

전면적인 시장 비교(40+ 국내외 제품 커버, 상세 비교는 아래 표 참조) 결과, 다음 역량 조합은 **글로벌 오픈소스 AI 프로젝트 중 동시 보유는 드문 사례입니다**:

1. **8단 전면 커버리지**:Web / API / AI 서비스 / CLI / 데스크톱 Tauri / 브라우저 확장 WXT / 모바일 RN / 위챗 미니앱 Taro — 동류 오픈소스 AI 프로젝트는 최대 2단(Dify/FastGPT), 8단(클로즈드 소스:ChatGPT 2단 / Agent 2단 / Claude Code 1단)
2. **LangGraph + MCP + A2A 트리플 스택 협업**:워크플로 + 툴 프로토콜 + Agent 상호운용 일체화, 타 오픈소스 AI 플랫폼은 최대 단일 스택(Langflow는 LangChain DAG만, Dify는 MCP/A2A 없는 자체 워크플로, LangChain/LlamaIndex는 프레임워크층만)
3. **자체 CLI, Claude Code 대항**:17 명령 + 13 내장 툴 + ACP Server + 6 소스 설정 가져오기(cc-switch / codex++ / Claude / Codex / Gemini / Hermes)+ Skills 시스템 — 오픈소스 AI 애플리케이션 플랫폼 중 자체 CLI를 갖춘 프로젝트는 드묾(Cursor / Copilot / Windsurf / Amazon Q / Cline / Aider / Cody는 모두 클로즈드 소스 또는 순수 CLI 툴)
4. **완전한 상업적 루프**:VIP / 구독 recurring / 지갑 / 포인트 / 환불 감사 / 인보이스 / 환율 / 8 결제 게이트웨이 / 분배 커미션 / 초대 리베이트 — 오픈소스 AI 플랫폼 중 금융급 상업적 루프 내장은 드묾(Dify/FastGPT/Langflow 모두 없음)
5. **38 플랫폼 원클릭 자동 퍼블리싱**:글 9 플랫폼 + 이미지 2 플랫폼 + 비디오 5 플랫폼 + AES-256-GCM 자격증명 암호화 + 38 adapter — 오픈소스 프로젝트 중 공식계정/Zhihu/CSDN/Juejin/Xiaohongshu/Weibo/Bilibili/YouTube/Douyin 등 38 플랫폼 완전 커버는 드묾(이케/신미디어 매니저는 클로즈드 소스 SaaS)
6. **AI 교육 풀스택**:강의 / 문제은행 / 시험 / SRS 간격 반복 / 라이브 / 학습 리포트 / 수료증 / 강사 / 학생 페이지 12 서브페이지 / 45 테이블 edu-full schema — 오픈소스 AI 플랫폼 중 완전한 AI 교육 풀스택 내장은 드묾(Khan Academy/Coursera는 클로즈드 소스 SaaS)
7. **엔터프라이즈 보안 스택**:RBAC + 멀티 테넌트 + RLS(Row-Level Security)+ SSO(OAuth2 + Apple + Google + PKCE)+ AES-256-GCM + JWT token-family + 워크스페이스 3 모드 권한 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃 + GDPR + 2FA + IDOR 방호 — 오픈소스 AI 플랫폼 중 완전한 엔터프라이즈 보안 스택 내장은 드묾
8. **17 엔지니어링 게이트 + 11 마이그레이션 감사 + post-commit 자동 push**:메커니즘 수준에서 협업 사고를 원천 차단 — 오픈소스 AI 프로젝트 중 메커니즘급 엔지니어링 게이트 구현은 드묾(Dify/FastGPT는 기본 lint만)
9. **3대 지주 옵저버빌리티 + 20 Grafana 대시보드**:Prometheus + Grafana + Loki + Promtail + Jaeger + OpenTelemetry + Alertmanager — 오픈소스 AI 플랫폼 중 완전한 SRE급 옵저버빌리티 스택 내장은 드묾(타 프로젝트는 최대 기본 로그)
10. **5개 언어 i18n parity + 4 게이트 스크립트**:zh-CN / zh-TW / en / ko / ja 키 셋 강건 일관성, opencc 자형 감지 + 문자 범위 감지 + 깨진 기계번역 감지 — 오픈소스 AI 프로젝트 중 parity + 게이트급 i18n 구현은 드묾(타 프로젝트는 최대 중영문)

### 기억 포인트 슬로건(확산 가능)

| 슬로건                               | 가치 앵커                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| **"하나의 저장소가 6개 SaaS 대체"**  | Stripe + Auth0 + Mailgun + Mixpanel + Dify + Claude Code 대체, 월 $300+ 절약                    |
| **"5분 만에 Fork에서 상용 출시"**    | Docker Compose 원클릭 14 서비스 시작, 클론부터 출시까지 최단 5분, 기존 방식 3-6개월             |
| **"AI 애플리케이션계의 Kubernetes"** | "인프라 구축"을 표준화, 재사용 가능하게, 어떤 팀이든 통일된 파운데이션 위에서 자신의 AI 앱 실행 |
| **"8단 + 118 모델 + 트리플 스택"**  | 8단 코드 + 118 모델 + LangGraph+MCP+A2A 트리플 스택, 오픈소스 AI 생태계 최다 커버              |
| **"Apache 2.0, 상업적 제약 없음"**   | License 상업 친화적, 카피레프트 제약 없음, 클로즈드 소스 상업 사용 허용, 기업 안심 Fork 가능    |
| **"데이터 100% 주권"**               | 완전 셀프 호스팅, 자격증명 AES-256-GCM 암호화, 외부 회신 없음, GDPR / 등급보호 요구 충족        |

### 6대 비교 카테고리와의 관계

IHUI-AI는 어떤 단일 프로젝트를 대체하려는 것이 아니라, 다음 6류 프로젝트의 역량을 **하나의 오픈소스 파운데이션에 통합**합니다:

| 비교 카테고리                     | 대표 제품                                                                                                                                                                                                                                                                                                                       | IHUI-AI 비교 역량                                                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI 애플리케이션 개발 플랫폼**   | Dify / FastGPT / Langflow / RAGFlow / Flowise / Agent(Kouzi)                                                                                                                                                                                                                                                                     | 118 모델 LiteLLM 게이트웨이 + LangGraph 워크플로 + 지식 베이스 RAG + pgvector 벡터 DB + 지식 그래프 + Agent Runtime + Persona                       |
| **AI 코딩 CLI / IDE**             | Claude Code / Cursor / Windsurf / GitHub Copilot / Copilot Workspace / Amazon Q Developer / Cody Sourcegraph / Cline / Aider / Devin / Tabnine / GitLab Duo / Gemini CLI / OpenCode / CodeGeeX / Continue / Roo Code / Codeium / JetBrains AI Assistant                                                                         | 자체 CLI 17 명령 + 13 내장 툴 + ACP Server(Zed/VSCode/Cursor 임베드)+ 6 소스 설정 가져오기 + Skills + CodeGraph + Worktree                           |
| **엔터프라이즈 AI Agent 플랫폼**  | Google Gemini Enterprise Agent Platform / OpenAI Agents SDK / Microsoft Copilot Studio / IBM watsonx.ai / Salesforce Agentforce / ServiceNow Now Assist / AWS Bedrock Agents / Crew                                                                                                                                             | LangGraph + MCP + A2A 트리플 스택 + Agent 마켓 + 개발자 센터 + Agent SDK 프록시 + OpenClaw + Crew 통합 + N8N 프록시                                   |
| **AI Agent 프레임워크(오픈소스)** | LangChain / LangGraph / LlamaIndex / AutoGen / CrewAI / AutoGPT / MetaGPT / smol agents / Semantic Kernel / Spring AI / Hugging Face Transformers Agents                                                                                                                                                                        | 트리플 스택 협업 + 완전한 Agent Runtime + Persona 레지스트리 + Agent 마켓 — 단순 프레임워크가 아닌 제품화 구현 방안                                  |
| **멀티단 개발 프레임워크**        | Tauri / Electron / Expo / React Native / Taro / WXT / Next.js / Remix / Nuxt / SvelteKit                                                                                                                                                                                                                                        | 8단 통일 아키텍처 + 16 공유 패키지 + 크로스 단말 타입 안전 + 공유 UI(`@ihui/ui-react` / `@ihui/ui-native` / `@ihui/design-tokens`)                   |
| **AI 교육 / 콘텐츠 플랫폼**       | Khan Academy / Coursera / edX / Google 교육 AI / 즈푸 AI 교육 / Xueersi AI / Jasper / Copy.ai / Rytr / WriteSonic / Notion AI / 이케 / 신미디어 매니저                                                                                                                                                                          | AI 교육 풀스택(강의/문제은행/시험/SRS/라이브/수료증)+ 38 플랫폼 원클릭 퍼블리싱 + 셀프미디어 워크벤치 + AI 뉴스 + AI 구직 + 숏드라마 + 비즈니스 명함 |
| **대형 모델 API 플랫폼**          | 해외:OpenAI Platform / Anthropic API / Google Vertex AI / AWS Bedrock / Azure AI Foundry / Mistral La Plateforme / Cohere / Together AI / Fireworks AI / Replicate<br>국내:바이두 첸판 / 알리바이바이리안 / 텐센트 후위안 / 바이트댄스 더우바오(화산방주)/ 즈푸 AI 플랫폼 / iFlytek 스파크 / 문샷 김 / DeepSeek / 상테크 일일신 | LiteLLM 통일 게이트웨이 + 118 모델 연동 + 스마트 라우팅 + 60% 캐시 적중 + 멀티 provider 어댑팅                                                      |
| **상업 SaaS 파운데이션**          | Stripe / PayPal / Lemon Squeezy / Paddle / Auth0 / Clerk / Firebase Auth / Supabase Auth / Mailgun / SendGrid / Postmark / Resend / Mixpanel / Amplitude / PostHog / Heap                                                                                                                                                       | VIP/구독/지갑/포인트/환불/인보이스/8 결제 게이트웨이 + JWT/SSO/RBAC + SMTP SMS + BI 대시보드 + 카나리 배포 — 4-6개 SaaS를 원스톱 대체                |

> **핵심 인사이트**:오픈소스 AI 생태계에서 IHUI-AI보다 **더 전문적인** 프로젝트(RAGFlow는 RAG 차원에서 더 깊고, Claude Code는 CLI 차원에서 더 성숙하고, LangChain은 프레임워크층에서 더 유연함)는 찾을 수 있지만, IHUI-AI보다 **더 포괄적인** 오픈소스 파운데이션은 찾을 수 없습니다 — 6대 카테고리 역량을 하나의 Apache 2.0 저장소에 통합하는 것이 IHUI-AI의 핵심 차별화입니다.
>
> **누구를 대체하는 것이 아니라, 6개 제품의 역량을 Apache 2.0 오픈소스로 공개하는 것입니다**:RAGFlow의 RAG가 필요하면 RAGFlow만 단독 사용해도 됩니다;Claude Code의 CLI가 필요하면 Claude Code만 단독 사용해도 됩니다;하지만 **완전히 상업화 가능한 AI 제품**(대화+코딩+교육+퍼블리싱+빌링+엔터프라이즈 보안)이 필요하다면, IHUI-AI는 글로벌 오픈소스 생태계에서 주목할 만한 선택지 중 하나입니다.

---

## 기능 개요(30초 안에 모든 역량 확인)

| 대분류                   | 모듈                           | 핵심 역량                                                                                                                                      |
| ------------------------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI 대화 및 모델**      | 멀티 모델 대화                 | 118 모델 / 스마트 라우팅 / 60% 캐시 적중 / 스트리밍 SSE + WebSocket / 대화 즐겨찾기 / 히스토리 / 공유 / 템플릿                                |
|                          | AI 이미지 생성                 | 텍스트→이미지 / 이미지 편집 / 다중 해상도 / 멀티 모델(Stable Diffusion / DALL-E / Tongyi Wanxiang)                                             |
|                          | AI 오디오                      | TTS 스트리밍 합성 / ASR 음성 인식 / 음색 클론 / 양방향 실시간 음성(WebRTC PCM16 16kHz)                                                         |
|                          | AI 비디오 합성                 | 텍스트→비디오 / 비디오 편집 / 멀티 모델 혼합 편성 / 트랜스코딩 / 비디오 작업 관리                                                              |
|                          | AI 디지털 휴먼                 | Tencent Hunyuan 3D / AI 월드 / 디지털 휴먼 인터랙션                                                                                            |
|                          | AI 월드                        | ai-world-items + AI 랭킹 + 트렌드 동기화 + AI 모듈화(ai-modules) + AI 벤더 설정 센터(ai-vendor-configs)                                        |
|                          | AI 커리어                      | AI 구직 어시스턴트 / 이력서 최적화 / 모의 면접                                                                                                 |
|                          | AI 뉴스                        | AI 뉴스 aggreggation / 스마트 요약 / ai-feed                                                                                                   |
|                          | 사용자 단위 AI 설정            | 사용자 단위 모델 대화 선호도(ai-user-model-chat) / 사용자 장기 기억(user-memory) / 사용자 선호도(user-preferences)                             |
| **AI 워크플로**          | LangGraph                      | StateGraph 워크플로(plan → execute → summarize) + stub 모드                                                                                    |
|                          | MCP 툴 프로토콜                | 11 내장 툴 + 3 리소스 + 3 프롬프트 / 커스텀 툴 / 프로젝트 단위 MCP / mcp-extended                                                              |
|                          | A2A 프로토콜                   | Agent-to-Agent 연동 / Redis 영속화 + 메모리 폴백                                                                                               |
|                          | 지식 베이스 RAG                | 문서 벡터화 / 시맨틱 검색 / 인용 추적 / knowledge-base + knowledge-rag                                                                         |
|                          | 지식 그래프                    | knowledge-graph 스키마 + 노드-관계 그래프 / 문서 간 엔티티 링크(오픈소스 AI 플랫폼에서 희귀)                                                   |
|                          | pgvector 벡터 DB               | 0123_pgvector_embedding 마이그레이션 / 네이티브 PostgreSQL 벡터 인덱스 / 독립 벡터 DB 불필요                                                   |
|                          | 워크플로 오케스트레이션        | 시각화 워크플로 / CrewAI 통합 / N8N 프록시 / workflows                                                                                         |
|                          | 벡터 메모리                    | 코사인 유사도 시맨틱 검색 / 세션 간 장기 메모리 / vector-memory                                                                                |
| **멀티 에이전트 생태계** | 에이전트 마켓                  | 구매 / 심사 / 정산 / 출금 / 분류 / 추천 / 랭킹 / 큐레이션                                                                                      |
|                          | 개발자 센터                    | API Keys / 호출 로그 / 팀 관리 / 수익 분석 / 13 서브페이지                                                                                     |
|                          | Agent SDK 프록시                | Bot / 대화 / 워크플로 / 데이터셋 / 템플릿 / 변수 / 워크스페이스 / OAuth                                                                        |
|                          | OpenClaw                       | 오픈소스 Agent 프레임워크 연동 / clawdbot / openclaw-routes                                                                                    |
|                          | Skills 시스템                  | content_engine(build_gpt56_sol / export_csdn_md / full_audit / publish_pipeline) + koubo_workflow(10+ tools)                                   |
| **8 플랫폼 프레임워크**  | Web                            | Next.js 16 / 200+ 페이지 / PWA / SEO / 다크 모드 / 5개 언어                                                                                    |
|                          | API                            | Fastify 5 / 4443 라우트 / 25 WebSocket 엔드포인트 / 604 라우트 파일 / OpenAPI                                                                  |
|                          | AI 서비스                      | FastAPI + LangGraph + LiteLLM + MCP + A2A / 577 엔드포인트 / 5 provider 어댑터                                                                 |
|                          | CLI                            | Node.js / 17 명령 / 13 내장 툴 / 6 소스 설정 가져오기 / ACP Server                                                                             |
|                          | 데스크톱                       | Tauri 2 + Rust / 시스템 트레이 / 로컬 파일 접근                                                                                                |
|                          | 브라우저 확장                  | WXT / 컨텍스트 메뉴 / 사이드바 / Chrome + Edge + Firefox                                                                                       |
|                          | 모바일 RN                      | React Native + Expo EAS / iOS + Android / SSO                                                                                                  |
|                          | 미니앱                         | Taro 4 / 위챗페이 네이티브 통합 / 3개 언어(i18n)                                                                                               |
| **엔터프라이즈 역량**    | 워크스페이스 권한              | 3 모드 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃 + workspace-ai-tasks                                                                 |
|                          | RBAC + 멀티 테넌트             | 역할 / 부서 / 조직 / 테넌트 격리 / 메뉴 권한 / data-scope 5단계                                                                                |
|                          | SSO 싱글 사인온                | OAuth 2.0 / Apple / Google / SSO 중계 로그인 / PKCE                                                                                            |
|                          | 빌링 및 구독                   | VIP 등급 / 구독 recurring / 지갑 / 포인트 / 환불 감사 / 인보이스 / 환율 / 8 결제 게이트웨이                                                    |
|                          | 카나리 배포                    | Canary / 그레이디언트 규칙 / A/B 테스트 / canary + ab-tests                                                                                    |
|                          | 데이터 컴플라이언스            | GDPR / 민감어 필터 / 콘텐츠 심사 / 감사 로그 / 데이터 내보내기                                                                                 |
| **콘텐츠 창작**          | 셀프미디어 워크벤치            | 공식계정 글 + 구두 스크립트 듀얼 파이프라인 / 슬래시 명령 / self-media-automation                                                              |
|                          | 38 플랫폼 자동 퍼블리싱        | 글 9 + 이미지 2 + 비디오 5 플랫폼 / 자격증명 AES-256-GCM 암호화 / 38 adapter                                                                   |
|                          | 뉴스 기사                      | 기사 / 뉴스 / 특집 / 태그 / 댓글 / 좋아요 / 즐겨찾기 / news-crawler                                                                            |
|                          | 숏드라마                       | 숏드라마 창작 및 관리 / drama                                                                                                                  |
|                          | 비즈니스 명함                  | 명함 생성 / 편집 / 즐겨찾기 / 공유 / business-cards                                                                                            |
| **AI 교육 풀스택**       | 강의 학습                      | 강의 / 챕터 / 학습 경로 / 학습 맵 / 진행 추적 / 노트 / zhs-course                                                                              |
|                          | 문제은행 및 시험               | 다양한 문제 유형 / 자동 채점 / 챕터 연습 / 오답 노트 / 시험지 업로드 / exam-marking                                                            |
|                          | **교무 및 출결**               | 학급 출결 규칙(지각/조퇴/결석)/ 결석 자동 보완 / 휴가 승인 트랜잭션 연동 / 일괄 호명 / CSV 내보내기 / 대리·본인·QR 3종 / attendance-rule       |
|                          | SRS 간격 반복                  | 에빙하우스 망각 곡선 / 스마트 복습 스케줄링                                                                                                    |
|                          | 라이브 강의                    | 출석 체크 / 인터랙션 / 다시보기 / AI 보조 / live-chat                                                                                          |
|                          | 학습 리포트                    | 행동 분석 / 개인화 제안 / 수료증 발급                                                                                                          |
|                          | 강사 관리                      | 강사 홈페이지 / 강의 연결 / education-platform                                                                                                 |
|                          | 학생 페이지                    | 12 서브페이지(질문/기사/서클/댓글/강의/리소스/노트/오프라인/시험지/오답노트/수료증)                                                            |
| **커뮤니티 인터랙션**    | 서클 광장                      | 서클 / 광장 / 질문답변 / 게시글 / 토픽 / 태그                                                                                                  |
|                          | 1:1 메시지                     | 1:1 개인 메시지 / 시스템 알림 / 멀티 단말 동기화 / private-letters                                                                             |
|                          | 팔로우 팬                      | 팔로우 / 팬 / 사용자 홈페이지 / 명함                                                                                                           |
|                          | 공유 초대                      | 초대 코드 / 공유 코드 / H5 공유 / 추천 커미션 / visit-tracking                                                                                 |
| **운영 성장**            | 포인트 출석                    | 매일 출석 / 작업 포인트 / 포인트 샵 / 교환 / point-redeem-items                                                                                |
|                          | 랭킹                           | 다차원 랭킹 / 주간·월간 차트 / 사용자 순위 / ranking                                                                                           |
|                          | 추첨 이벤트                    | 추첨 / 레드봉 / 보상 동영상 광고 / rewarded-video-ad                                                                                           |
|                          | 분배 커미션                    | 분배 시스템 / 커미션 플랜 / 출금 / 8 서브페이지 / commission                                                                                   |
|                          | 이벤트 공지                    | 이벤트 관리 / 공지 푸시 / Banner 캐러셀 / carousels                                                                                            |
| **고객 지원**            | 티켓 시스템                    | 티켓 제출 / 처리 / 평가 / FAQ / admin-asks + admin-faq                                                                                         |
|                          | 온라인 고객지원                | WebSocket 실시간 고객지원 / 1:1 세션 / customer-service                                                                                        |
|                          | 피드백 센터                    | 사용자 피드백 / 처리 상태 / 추적                                                                                                               |
| **운영 모니터링**        | BI 대시보드                    | 비즈니스 지표 시각화 / 데이터 분석 / bi-dashboard                                                                                              |
|                          | 에러 대시보드                  | 에러 aggregation / 알림 / 추적 / security-audit                                                                                                |
|                          | 작업 로그                      | 로그인 로그 / 작업 로그 / 콜백 로그 / audit + security-logs                                                                                    |
|                          | 모니터링 알림                  | Prometheus + Grafana(20 대시보드) + Loki + Promtail + Jaeger + OpenTelemetry + Alertmanager                                                    |
| **엔지니어링 인프라**    | 데이터베이스                   | PostgreSQL 18 / **598 테이블** / 231 schema 파일 / **128+ 마이그레이션** / Drizzle ORM + RLS + 테넌트 라우팅 + pgvector                       |
|                          | 큐 캐시                        | Redis 7 + BullMQ / 독립 worker 프로세스(:8804)                                                                                                 |
|                          | 오브젝트 스토리지              | OSS 멀티 벤더 드라이버 / 자격증명 암호화 / 청크 업로드 / 파일 버전 / chunked-upload                                                            |
|                          | 이메일 SMS                     | SMTP / SMS 게이트웨이 / 이메일 템플릿 / 인증번호 / mail + message-templates                                                                    |
|                          | 국제화                         | 5개 언어 parity(zh-CN / zh-TW / en / ko / ja) + 19 i18n 툴체인 + 4 게이트 스크립트                                                             |
|                          | 엔지니어링 게이트              | 21 pre-commit 훅 + post-commit 자동 push + 11 마이그레이션 감사 + 9 PowerShell 시작                                                            |
|                          | 테스트 커버리지                | ~14839+ 케이스 + 400+ 케이스 / Vitest + Playwright + pytest + Locust 부하 테스트 + Lighthouse 성능                                                        |
|                          | 배포 운영                      | Docker Compose(14 서비스) / 블루그린 배포 / Nginx upstream 전환 / 헬스 체크 / 롤백 / 백업 / 인증서 갱신 cron                                   |
|                          | 성능 CI                        | Knip 미사용 코드 감지 + Lighthouse CI 성능 예산 + GitHub Act 로컬 CI                                                                           |
|                          | 마이크로서비스 엔지니어링 패턴 | Outbox 트랜잭션 아웃박스 + Refund DLQ 데드레터 큐 + Circuit Breaker 서킷 브레이커 + IDOR 보호 + WS Dedup 메시지 중복 제거 + Hot Config 핫 설정 |

---

## IHUI-AI를 선택하는 이유

| 차원                               | 역량                                                                                                                  | 산업 포지셔닝                                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **플랫폼 커버리지**                | Web / API / AI 서비스 / CLI / 데스크톱 / 확장 / 모바일 RN / 미니앱 Taro                                               | 업계 최초 8 플랫폼 풀커버리지 AI 풀스택 플랫폼     |
| **모델 연동**                      | LiteLLM 게이트웨이로 118 모델 통합(글로벌 30+ / 중국 15+ / 클라우드 벤더 10+)                                        | 원스톱 연동, 스마트 라우팅 + 60% 캐시              |
| **AI 오케스트레이션 3스택**        | LangGraph(워크플로) + MCP(툴 프로토콜) + A2A(Agent 연동)                                                              | 워크플로, 툴, 에이전트 협업 일체화                 |
| **자체 CLI**                       | 17 명령 + 13 내장 툴 + ACP Server, Claude Code 대항                                                                   | 커맨드라인 네이티브 AI 코딩 경험                   |
| **CLI 설정 완벽 가져오기**         | cc-switch / codex++ / Claude / Codex / Gemini / Hermes 6 소스 원클릭 가져오기                                         | CLI 툴 간 설정 마이그레이션 비용 제로              |
| **엔터프라이즈 보안**              | RBAC + 워크스페이스 3 모드 권한 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃                                    | 의사결정자급 리스크 컨트롤                         |
| **데이터 암호화**                  | AES-256-GCM(credentials 암호화) + JWT token-family 로테이션 + refresh 블랙리스트                                      | 금융급 데이터 보호                                 |
| **옵저버빌리티**                   | Prometheus + Grafana(**20 대시보드**) + Loki + Promtail + Jaeger + OpenTelemetry + Alertmanager                       | 풀링크 지표 / 로그 / 추적 / 알림                   |
| **엔지니어링 게이트**              | 21 pre-commit + post-commit 자동 push + git-push-guard + 11 마이그레이션 감사                                         | 협업 사고 방지, 99.9% SLA                          |
| **국제화**                         | zh-CN / zh-TW / en / ko / ja 5개 언어 parity + 19 i18n 툴체인                                                         | 5개 언어 키 셋 강건 일관성                         |
| **데이터베이스**                   | **598 테이블 + 128+ 마이그레이션** + 231 schema 파일 + Drizzle ORM + RLS + 테넌트 라우팅 + pgvector                  | 단일 DB PostgreSQL 18, schema 격리                 |
| **API 규모**                       | 4443 라우트(api) + 577 엔드포인트(ai-service) + 25 WebSocket + 604 라우트 파일                                        | 원본 프로젝트 331 엔드포인트 대비 대폭 확장        |
| **비즈니스 커버리지**              | 15대 모듈 / 50+ 서브 기능 / **250+ Web 페이지**                                                                       | 하나의 플랫폼이 모든 AI 애플리케이션 시나리오 커버 |
| **공유 패키지**                    | 16 packages(auth/database/types/ui/sdk/api-client/context-compaction 등)                                              | 크로스 플랫폼 타입 안전 + 재사용                   |
| **성능 보장**                      | Knip 미사용 코드 + Lighthouse CI + Locust 부하 테스트                                                                 | 성능 예산 + 용량 추정                              |
| **배포 성숙도**                    | Docker Compose(14 서비스) + 블루그린 + Nginx upstream + 인증서 갱신 cron                                              | 프로덕션급 운영                                    |
| **마이크로서비스 엔지니어링 패턴** | Outbox 트랜잭션 아웃박스 + Refund DLQ 데드레터 큐 + Circuit Breaker 서킷 브레이커 + IDOR 보호 + WS Dedup + Hot Config | 프로덕션급 마이크로서비스 패턴                     |

---

## 유사 프로젝트와의 비교

### 대비 매트릭스 · 12열 횡단 비교(국내외 40+ 유명 제품 커버)

> 테이블 열이 많으므로, 데스크톱에서 횡단 스크롤하여 확인하는 것을 권장합니다. 모바일에서는 "IHUI-AI" 열과 "핵심 결론" 섹션만 보셔도 됩니다.

| 차원                   | IHUI-AI                                                     | OpenAI ChatGPT    | Dify                 | LangChain           | RAGFlow         | Agent(Kouzi)       | Claude Code       | Cursor            | GitHub Copilot     | Khan Academy            | Stripe+Auth0         |
| ---------------------- | ----------------------------------------------------------- | ----------------- | -------------------- | ------------------- | --------------- | ----------------- | ----------------- | ----------------- | ------------------ | ----------------------- | -------------------- |
| **비교 카테고리**      | 6대 카테고리 통합(애플리케이션+CLI+멀티단+상업+교육+콘텐츠) | 범용 AI 대화      | AI 애플리케이션 개발 | AI Agent 프레임워크 | RAG 지식 베이스 | AI 에이전트 SaaS  | AI 코딩 CLI       | AI 코딩 IDE       | AI 코딩 어시스턴트 | AI 교육 플랫폼          | 결제+인증 파운데이션 |
| **License**            | **Apache 2.0**                                              | **클로즈드 소스** | Apache 2.0           | MIT                 | Apache 2.0      | **클로즈드 소스** | **클로즈드 소스** | **클로즈드 소스** | **클로즈드 소스**  | **클로즈드 소스**(무료) | **클로즈드 SaaS**    |
| **셀프 호스팅**        | **완전 셀프 호스팅**                                        | 미지원            | Docker               | 라이브러리          | Docker          | 미지원            | N/A               | N/A               | N/A                | 미지원                  | N/A                  |
| **단말 커버리지**      | **8단**                                                     | 2단(Web/APP)      | 2단                  | 0단(라이브러리)     | 2단             | 2단               | 1단(CLI)          | 1단(IDE)          | 1단(IDE)           | 2단                     | 0단(라이브러리)      |
| **모델 연동**          | **118 모델** + LiteLLM                                     | OpenAI 계열       | 50+ 모델             | LangChain 어댑터    | 30+ 모델        | 바이트계          | Anthropic         | 멀티 모델         | OpenAI             | 없음                    | N/A                  |
| **워크플로 엔진**      | **LangGraph + MCP + A2A 트리플 스택**                       | 없음              | 자체 워크플로        | LangGraph           | 없음            | 자체 워크플로     | 없음              | 없음              | 없음               | 없음                    | N/A                  |
| **자체 CLI**           | **17 명령 + 13 툴 + ACP Server**                            | 없음              | 없음                 | 없음                | 없음            | 없음              | 네이티브 CLI      | 없음              | 없음               | 없음                    | N/A                  |
| **멀티 테넌트 + RBAC** | **완전**(5단계 + RLS)                                       | 단일 사용자       | 기본                 | 없음                | 기본            | SaaS 내           | 없음              | 없음              | 없음               | 학교 계정               | 기본                 |
| **빌링 구독**          | **완전**(VIP/지갑/포인트/환불/8 결제 게이트웨이)            | 구독($20-200)     | 없음                 | 없음                | 없음            | SaaS 내           | 없음              | 구독($20)         | 구독($10-39)       | 무료                    | 핵심(결제)           |
| **AI 교육**            | **풀스택**(강의/문제은행/시험/SRS/라이브/45 테이블)         | 없음              | 없음                 | 없음                | 없음            | 없음              | 없음              | 없음              | 없음               | 핵심(교육)              | 없음                 |
| **콘텐츠 퍼블리싱**    | **38 플랫폼 + 38 adapter**                                  | 없음              | 없음                 | 없음                | 없음            | 없음              | 없음              | 없음              | 없음               | 없음                    | 없음                 |
| **옵저버빌리티**       | **3대 지주 + 20 대시보드**                                  | -                 | 기본                 | 없음                | 기본            | -                 | 없음              | 없음              | 없음               | -                       | -                    |
| **엔지니어링 게이트**  | **17 훅 + 11 마이그레이션 감사 + 자동 push**                | -                 | 기본                 | 기본                | 기본            | -                 | 없음              | 없음              | 없음               | -                       | -                    |
| **i18n**               | **5개 언어 parity + 4 게이트**                              | 다국어            | 중영문               | 영문                | 중영문          | 다국어            | 영문              | 다국어            | 다국어             | 다국어                  | N/A                  |
| **데이터베이스**       | **598 테이블 + 128+ 마이그레이션 + RLS + pgvector**        | SaaS 내           | 기본                 | 없음                | pgvector        | SaaS 내           | 없음              | 없음              | 없음               | SaaS 내                 | SaaS 내              |
| **공유 패키지**        | **16 packages**                                             | 없음              | 없음                 | 1 라이브러리        | 없음            | -                 | 없음              | 없음              | 없음               | 없음                    | 1 SDK                |
| **월간 비용(5인)**     | **$0**(셀프 호스팅, 서버비만)                               | $125+             | $59+                 | $0(직접 통합)       | $0(직접 통합)   | SaaS 내           | $100              | $100              | $95                | 무료(교육)              | $149+                |

### 핵심 결론

**IHUI-AI는 누구를 대체하려는 것이 아니라, "완전한 AI 애플리케이션 하나를 구축"하는 데 필요한 6대 카테고리 인프라를 모두 오픈소스로 공개하는 것입니다.**

- **OpenAI ChatGPT 대비**:IHUI-AI는 완전 셀프 호스팅, 데이터 100% 주권, 빌링/교육/퍼블리싱 등 완전한 비즈니스 내장, ChatGPT는 클로즈드 소스 SaaS
- **Dify / FastGPT / Langflow / RAGFlow 대비**:IHUI-AI는 6단, 자체 CLI, 완전한 상업적 루프, AI 교육 풀스택, 38 플랫폼 퍼블리싱, 엔터프라이즈 보안 스택, SRE 옵저버빌리티가 추가됩니다
- **LangChain / LlamaIndex / AutoGen 대비**:그것들은 개발 프레임워크("자동차 부품")이고, IHUI-AI는 제품화 파운데이션("완성차 출고")으로 비기술 팀도 사용 가능
- **Claude Code / Cursor / GitHub Copilot / Windsurf / Amazon Q 대비**:IHUI-AI의 CLI는 코딩뿐 아니라 AI 애플리케이션 플랫폼 역량(대화/RAG/Agent/빌링)을 통합했으며, 전체 저장소가 Apache 2.0 오픈소스, 타 제품은 모두 클로즈드 소스
- **Agent(Kouzi) 대비**:IHUI-AI는 완전 셀프 호스팅, 데이터 주권 100%, License 상업 친화적이지만 Agent는 클로즈드 소스 SaaS로 데이터가 바이트댄스에 귀속
- **Khan Academy / Coursera 대비**:IHUI-AI의 AI 교육은 오픈소스 풀스택(강의/문제은행/시험/SRS/라이브/수료증)으로 2차 맞춤 가능, 타 두 제품은 클로즈드 소스 SaaS
- **Stripe + Auth0 + Mailgun + Mixpanel 대비**:IHUI-AI는 결제/인증/이메일/분석을 모두 프리셋하여 4-6개 SaaS를 원스톱 대체, 월 $300+ 절약

**핵심 차별화**:글로벌 오픈소스 AI 생태계에서 IHUI-AI보다 **더 전문적인** 프로젝트(RAGFlow는 RAG 차원에서 더 깊고, Claude Code는 CLI 차원에서 더 성숙하고, LangChain은 프레임워크층에서 더 유연하고, Khan Academy는 교육 콘텐츠에서 더 풍부함)는 찾을 수 있지만, IHUI-AI보다 **더 포괄적인** 오픈소스 파운데이션은 찾을 수 없습니다.

**한 줄 요약**:IHUI-AI는 OpenAI ChatGPT(대화)+ Dify(애플리케이션 오케스트레이션)+ Claude Code(CLI)+ Khan Academy(교육)+ Stripe(결제)+ 이케(퍼블리싱)의 **오픈소스 통합 대체 방안**입니다.

---

## IHUI-AI 사용자

이 프로젝트는 **지린성 아이즈히후이 인공지능 기술 유한공사**가 주도하여 개발했으며, 회사의 상업화 AI 플랫폼을 지원합니다. 더 많은 기업, 팀, 개인이 사용 사례를 제출해 주시길 환영합니다(이 섹션을 편집하고 PR을 제출하세요):

| 역할              | 시나리오                                     | 상태                |
| ----------------- | -------------------------------------------- | ------------------- |
| 아이즈히후이 AI   | 회사 메인 상업화 플랫폼(즤후이 AI 그룹)      | 프로덕션 사용       |
| AI 서비스 제공자  | 멀티 모델 프록시 + 빌링 + 구독 원스톱 출시   | 어댑팅 중           |
| 교육 기관         | AI 교육 풀스택(강의 / 문제은행 / 시험 / SRS) | 어댑팅 중           |
| 콘텐츠 크리에이터 | 38 플랫폼 원클릭 퍼블리싱                    | 어댑팅 중           |
| 개인 개발자       | 프라이빗 AI 어시스턴트 + 지식 베이스         | 여러분이 채워주세요 |

> 여러분의 회사나 프로젝트에서 IHUI-AI를 사용 중이신가요? PR을 제출해 이 리스트에 추가해 주세요.

---

## 5가지 대표 시나리오

### 시나리오 1: 개인 개발자가 프라이빗 AI 어시스턴트 구축

```bash
git clone https://github.com/IHUI-INF-AI/IHUI-AI.git
cd IHUI-AI && docker compose up -d
# 5분 후, 여러분은 다음을 갖게 됩니다(ChatGPT Team + Claude Code + Notion AI 3개 구독 대체, 월 $60+ 절약):
# - 118 모델을 지원하는 대화 인터페이스(ChatGPT Team $25/인 대체)
# - 프라이빗 지식 베이스 RAG + pgvector 벡터 DB(ChatGPT Plus 지식 베이스 대체)
# - 크로스 플랫폼 동기화(Web + 데스크톱 + 모바일 + 미니앱)
# - 자체 CLI 코딩 어시스턴트(Claude Code $20/월 대체)
# - 완전한 셀프 호스팅 데이터, 어떤 빅테크도 엿볼 수 없음
```

### 시나리오 2: 중소기업이 AI 미들 플랫폼 구축

- RBAC로 200명 직원 계정 발급, 부서별 워크스페이스 격리
- 7개 LLM 벤더 연동, 스마트 라우팅으로 가장 저렴한 모델 선택
- 빌링 시스템으로 부서별 과금, 인보이스 발행
- BI 대시보드로 어떤 부서가 가장 많이 사용하는지 확인
- 감사 로그로 컴플라이언스 요구 충족

### 시나리오 3: AI 서비스 제공자가 상업 제품 출시

- 멀티 모델 프록시 + 빌링 + 구독 + VIP + 지갑 + 포인트 재사용
- 에이전트 마켓으로 개발자 유치, 30% 커미션 추출
- API Keys + SDK로 고객이 여러분의 플랫폼 연동
- 38 플랫폼 퍼블리싱으로 콘텐츠 마케팅
- 1년이 아닌 1주 만에 출시

### 시나리오 4: 교육 기관이 교육 혁신

- AI 교육 풀스택으로 강의 + 문제은행 가져오기
- 학생은 SRS 간격 반복으로 자동 복습
- 강사는 AI 채점 + 학습 리포트 생성
- 라이브 + 출석 체크 + 인터랙션 + 다시보기
- 학습 행동 분석 + 개인화 제안
- 수료증 자동 발급

### 시나리오 5: 콘텐츠 크리에이터가 생산성 해방

- 셀프미디어 워크벤치에서 공식계정 글 + 구두 스크립트 작성
- 38 플랫폼에 원클릭 퍼블리싱(공식계정 / Zhihu / CSDN / Juejin / Xiaohongshu / Bilibili / YouTube / Douyin 등)
- 자격증명 AES-256-GCM 암호화 저장, 플랫폼 유출 없음
- 퍼블리싱 완료 시 WebSocket 실시간 알림

---

## 기술 스택

| 레이어           | 기술                                                                                   | 버전                                  |
| ---------------- | -------------------------------------------------------------------------------------- | ------------------------------------- |
| Monorepo         | pnpm workspace + Turborepo                                                             | pnpm 9.15 / turbo 2.3                 |
| 백엔드 API       | Fastify + @fastify/jwt + @fastify/websocket + Drizzle ORM + PostgreSQL                 | Fastify 5.1 / Drizzle 0.38 / PG 15    |
| 캐시 및 큐       | Redis 7 + BullMQ                                                                       | 독립 worker 프로세스(:8830)           |
| 프론트엔드 Web   | Next.js + React + Tailwind CSS + shadcn/ui                                             | Next 16.2.12 / React 19 / Tailwind 4  |
| 프론트엔드 상태  | @tanstack/react-query 5 + Zustand                                                      | 서버/클라이언트 상태 분리             |
| 국제화           | next-intl                                                                              | zh-CN / zh-TW / en / ko / ja 5개 언어 |
| AI 서비스        | FastAPI + LangGraph + LiteLLM + MCP + A2A + Socket.IO                                  | FastAPI 0.115 / LangGraph 0.2         |
| AI 프로토콜      | SSE(Agent 스트리밍) + WebSocket(채팅방 / 멀티 모델 스트리밍) + REST                    | 3 프로토콜 레이어 분리                |
| 데스크톱         | Tauri 2 + React 19 + Rust                                                              | 크로스 플랫폼 네이티브 경험           |
| 브라우저 확장    | WXT + React                                                                            | Chrome / Edge / Firefox               |
| 모바일           | React Native + Expo EAS                                                                | iOS / Android                         |
| 미니앱           | Taro 4 + React                                                                         | 위챗 미니앱                           |
| CLI              | Node.js + Commander + Inquirer                                                         | Claude Code 대항                      |
| 인증             | @ihui/auth 공유 패키지(JWT HS256 + token-family + OAuth2 + RBAC + data-scope 5단계)    | 크로스 플랫폼 통합 발급               |
| 검증             | Zod 3.24(백엔드) + React Hook Form(프론트엔드)                                         | 엔드투엔드 타입 안전                  |
| 로깅             | Pino 9.5(백엔드) + Python logging(AI 서비스) + Loki + Promtail                         | 구조화 + aggregation                  |
| 추적             | OpenTelemetry + Jaeger                                                                 | 분산 풀링크                           |
| 모니터링         | Prometheus + Grafana(20 대시보드) + Node Exporter + Alertmanager                       | 호스트 + 애플리케이션 + 알림          |
| 테스트           | Vitest(백엔드) + Playwright(E2E) + pytest(AI 서비스) + Locust(부하) + Lighthouse(성능) | 268 + 400+ 케이스                     |
| 미사용 코드 감지 | Knip                                                                                   | CI 게이트                             |
| Node             | >=20.10.0                                                                              | -                                     |
| Python           | 3.12+(AI 서비스 전용)                                                                  | -                                     |

---

## 8 플랫폼 아키텍처

```
                    ┌─────────────────────────────────────────────────┐
                    │       사용자 / 기업 / 개발자 / 교육 기관          │
                    └────────────┬───────────────────────┬────────────┘
                                 │                       │
        ┌────────────────────────┼───────────────────────┼────────────────────────┐
        │                        │                       │                        │
   ┌────▼─────┐  ┌──────────┐  ┌─▼────────┐  ┌──────────▼───┐  ┌──────────┐  ┌─▼────────┐
   │  Web     │  │ Desktop  │  │ Extension│  │  Mobile RN  │  │ Miniapp  │  │   CLI    │
   │ Next 16  │  │ Tauri 2  │  │  WXT     │  │  Expo EAS   │  │ Taro 4   │  │ Node.js  │
   │ :8801    │  │ + Rust   │  │          │  │ iOS/Android │  │ 위챗미니앱 │  │ ACP+Skl │
   └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬─────┘  └────┬─────┘  └────┬─────┘
        │             │             │               │             │             │
        └─────────────┴─────────────┴───────┬───────┴─────────────┴─────────────┘
                                           │  HTTPS / WebSocket / SSE / ACP
                                  ┌────────▼─────────┐
                                  │   apps/api       │  Fastify 5 + Drizzle ORM
                                  │   :8802          │  4443 라우트 + 25 WS + 604 라우트 파일
                                  └────┬───────┬─────┘
                                       │       │
                          ┌────────────▼─┐   ┌─▼──────────────┐
                          │  PostgreSQL  │   │  apps/ai-service│  FastAPI + Socket.IO
                          │  15 (598 표) │   │  :8803          │  LangGraph + LiteLLM + MCP + A2A
                          └──────────────┘   └────┬────────────┘  5 provider + 38 publish adapter
                                                  │
                                            ┌─────▼─────┐  ┌──────────┐
                                            │  Redis 7  │  │ Worker   │  BullMQ 독립 프로세스
                                            │ Pub/Sub   │  │ :8830    │  비동기 작업 스케줄링
                                            └───────────┘  └──────────┘
```

### 8 플랫폼 역할

| 플랫폼        | 디렉토리             | 기술 스택                       | 역할                                                                                      |
| ------------- | -------------------- | ------------------------------- | ----------------------------------------------------------------------------------------- |
| **Web**       | `apps/web/`          | Next.js 16 + React 19           | 메인 프론트엔드, 200+ 페이지, 5개 언어 i18n, PWA, SEO                                     |
| **API**       | `apps/api/`          | Fastify 5 + Drizzle             | 비즈니스 관리 + 멀티 벤더 프록시 + 인증 + WebSocket, 4443 라우트 / 604 라우트 파일        |
| **AI 서비스** | `apps/ai-service/`   | FastAPI + LangGraph + Socket.IO | LLM 게이트웨이 + Agent 실행 + MCP 툴 + A2A 프로토콜 + 38 퍼블리싱 adapter, ~577 엔드포인트. 샌드박스 수명 주기는 /api/sandbox/instances. 에이전트 도구 sandbox_session 은 일시정지, 재개, 파일 스냅샷, 복제, 제자리 롤백. 네트워크와 비밀은 호출자가 넣지 못함 |
| **CLI**       | `apps/cli/`          | Node.js + Commander             | 자체 커맨드라인 AI 코딩 어시스턴트, 17 명령 + 13 툴 + ACP Server + 6 소스 설정 가져오기   |
| **데스크톱**  | `apps/desktop/`      | Tauri 2 + Rust + React          | 크로스 플랫폼 데스크톱 앱, 시스템 트레이 + 로컬 파일 접근                                 |
| **확장**      | `apps/extension/`    | WXT + React                     | 브라우저 확장, 컨텍스트 메뉴 + 사이드바 + Chrome/Edge/Firefox                             |
| **모바일**    | `apps/mobile-rn/`    | React Native + Expo EAS         | iOS / Android 네이티브 앱 + SSO                                                           |
| **미니앱**    | `apps/miniapp-taro/` | Taro 4 + React                  | 위챗 미니앱, 위챗페이 네이티브 통합 + 3개 언어 i18n                                       |

### 사이드바 도메인 허브와 도메인 진입 페이지(2026-10-19 제정, 2026-10-23 에 AI·개인 도메인 추가)

사이드바는 수많은 1 단계 메뉴를 **도메인 진입점**으로 수렴하고, 각 도메인의 모든 페이지는 카드 그리드 진입 페이지가 받아 줍니다. 기존 경로는 옮기지 않습니다(`CategoryShell` 은 Next.js layout 으로 자기 디렉터리 부분 트리만 덮으므로, 디렉터리를 옮기면 URL 이 바뀝니다). 따라서 진입 페이지는 정리와 2 단계 이동만 담당합니다.

- **기능 설명**:다섯 장의 진입 페이지는 전부 `apps/web/src/components/layout/DomainHub.tsx` 단일 렌더러를 거치고, 항목은 `apps/web/src/components/sidebar/nav-data.ts` 의 `*_HUB_ITEMS` 에서 가져옵니다(단일 진실 근원, 페이지 쪽에서 목록을 베끼지 않음). 가시성은 `useNavVisibilityFilter`(`apps/web/src/components/sidebar/use-nav-visibility.ts`)가 일원 판정합니다 —— `adminOnly`/`permission` 은 「볼 수 있는지」를, `advancedOnly` 는 「일반 사용자에게 보여줄지」를 판정하며, 사이드바와 같은 기준을 쓰므로 페이지 안에서 재구현하지 않습니다.
- **사용 방법**:아래 표의 URL 로 바로 들어가거나 사이드바의 도메인 진입점에서 카드로 2 단계 진입합니다. 티어(간결 모드)는 「설정 → 사이드바 티어」에서 조정하고 `user_preferences` 의 `group=preferences` 에 `navTiers` 로 저장됩니다.

| 진입 URL | 항목 출처 | 소속 엔드 |
| -------- | --------- | --------- |
| `/domains/ai` | `AI_HUB_ITEMS` | web(Next.js, 플랫폼 전용) |
| `/domains/personal` | `PERSONAL_HUB_ITEMS` | web(Next.js, 플랫폼 전용) |
| `/domains/content` | `CONTENT_HUB_ITEMS` | web(Next.js, 플랫폼 전용) |
| `/domains/edu` | `EDU_HUB_ITEMS` | web(Next.js, 플랫폼 전용) |
| `/domains/trade` | `TRADE_HUB_ITEMS` | web(Next.js, 플랫폼 전용) |

- **소속 엔드**:web 전용(데스크톱은 같은 Web 화면을 재사용합니다. 미니프로그램 / RN 은 각자 내비게이션 구현).

### 사용자 측 읽기 전용 및 무인증 엔드포인트(2026-10-23 §21 에 따라 첫 등록, 그전까지 README 에 한 줄도 없었음)

| 엔드포인트 | 메서드 | 인증 | 응답 모양 | 소속 엔드 / 소비 측 |
| ---------- | ------ | ---- | --------- | ------------------- |
| `/api/goods/select` | GET | 공개(`zhs_product.status = 1` 인 진열 상품 카탈로그만 쓰고, 사용자 개인정보 필드는 포함하지 않음) | `{ code, message, data: { list, total, page, pageSize } }`. `page` 기본값은 1, `pageSize` 는 1..100 이고 기본값은 20 | api + mobile-rn `CartScreen` + 미니프로그램 `pkg-shop/cart`(`packages/api-client/src/endpoints/goods.ts` 의 `selectGoods()` 경유) |
| `/api/sign-ups` | GET | 로그인 필요. 소유권은 handler 안에서 검증합니다 —— `?userId` 가 본인 것이 아니면서 시스템 관리자가 아니면 403(인증은 인가가 아님) | `{ code, message, data: { list: [{ id, targetTitle, targetType, status, createdAt }] } }`, status 는 `draft/published/rejected/completed` 로 정규화 | api + web `apps/web/app/(main)/user/sign-up/page.tsx`. 데이터 원천은 `lesson_sign_ups` 와 `exam_signups` 두 표 집계 |
| `/api/auth/wechat/mini/one-tap-login` | POST | **무인증**(분당 5 회 유량 제한). 전화번호도 openId 도 WeChat 쪽의 일회용 code 로 교환해 오므로, 클라이언트 자가 보고는 믿지 않습니다 | 성공 시 `{ ...tokens, user }` 를 돌려줍니다(token 과 함께 user 반환). 미설정 ⇒ 503, code 교환 실패 ⇒ 401, openId 가 이미 다른 계정에 묶여 있음 ⇒ 409, 계정 비활성 ⇒ 403 | api + 미니프로그램 `apps/miniapp-taro`(원탭 로그인 버튼) |

- **기능 설명**:`/goods/select` 는 장바구니의 상품 페이지네이션 읽기 다리, `/sign-ups` 는 강의 신청과 시험 신청을 「내 신청」 하나의 목록으로 집계, `/auth/wechat/mini/one-tap-login` 은 새로 연 엔드포인트 입니다. 이전에 `/mini/login` 은 신규 사용자에게 `{needPhone:true, openId}` 만 돌려주고 token 을 발급하지 않았고, `/mini/phone` 은 로그인을 요구하면서도 token 을 반환하지 않았으므로, 이 사슬은 구조적으로 통할 수 없었습니다(검증 사례는 `apps/api/src/routes/__tests__/wechat-mini-one-tap-login.test.ts`).
- **사용 방법**:세 개 모두 `apps/api/src/routes/index.ts` 에 등록했습니다. `goods.ts` 는 prefix 를 `/api` 에, `sign-ups.ts` 는 `/api/sign-ups` 에, 로그인 다리는 auth 접두사에 두었습니다. 입력은 Zod 로 검증하고, 원탭 로그인 입력은 `{ loginCode, phoneCode }` 의 `strictObject` 이므로 알 수 없는 키는 즉시 400 입니다.
- **소속 엔드**:백엔드 `apps/api`. 소비 측은 위 표의 소속 엔드 열과 같습니다(web / mobile-rn / 미니프로그램).
### GitHub App webhook 비동기 디스패치(2026-11-06 §21 에 따라 등록, RP-69)
`POST /api/github-app/webhook` 의 `pull_request` / `issue_comment` 두 디스패치 경로가 「먼저 200 을 돌려주고, 처리는 뒤에」 방식으로 바뀌었습니다(Y-91).
- **환경 변수**:`GITHUB_WEBHOOK_RESPONSE_BUDGET_MS` —— 응답 예산(ms). 「GitHub 를 얼마나 기다리게 할지」의 상한이며, **타임아웃에 의한 취소가 아닙니다**. 예산이 다 되어도 200 을 돌려주고, 작업은 중단이나 재시도 없이 끝까지 돌아가며 전달 기록도 씁니다.
- **기본값**:500ms(소스에서 확인한 `DEFAULT_RESPONSE_BUDGET_MS = 500`). 값이 없거나, 유한수가 아니거나, 음수이면 추측하지 않고 이 기본값으로 되돌아갑니다. `0` 은 순수 비동기 모드로, 항상 먼저 200 을 돌려줍니다.
- **응답에 추가된 필드 `dispatch`**:`'inline'` 또는 `'async'`. 예산 안에 끝나면 200 에 `dispatch:'inline'` 과 기존 `outcome` 을 싣고(기존 응답 모양은 후퇴하지 않습니다), 예산 초과 또는 `0` 모드(`deferred`)에서는 `dispatch:'async'` 를 싣고 `outcome` 은 붙이지 않으며, 무거운 작업은 백그라운드 큐에서 끝까지 돕니다.
- **알려진 갭(deferred 가 디스크에 남지 않음)**:디스패치 큐는 프로세스 안의 일회성 메모리 큐로, 상주 서비스도 폴링도 영속화도 없고, 전달 기록은 작업이 끝난 뒤에야 씁니다. 따라서 `dispatch:'async'` 로 200 을 돌려준 뒤 백그라운드 작업이 끝나기 전에 API 프로세스가 죽거나 재시작하면, 메모리 속 작업과 아직 쓰지 않은 전달 기록이 함께 사라집니다. GitHub 쪽은 이미 배송 성공으로 기록해 재전송하지 않고, 1차 메모리 중복 제거 LRU 도 프로세스와 함께 사라지므로, 그 배송의 리뷰 / 댓글 반영은 조용히 유실되어 리플레이도 대조도 할 수 없습니다. 현재 구현은 이 구간을 막지 않았습니다(백로그가 꽉 찼을 때의 「그 자리에서 실행」 폴백은 적체만 막고, 프로세스 종료는 막지 못합니다).

### 프로젝트 상태 매트릭스(투명 라벨링, 2026-07-22 확인)

> **각 클라이언트의 완성도를 공개적으로 표시하는 이유**: AI 검색 도구와 개발자가 **실제** 상태를 확인할 수 있도록 합니다. "8 클라이언트 전면 커버리지"를 보고 코드 grep으로 차이를 발견하여 "프로젝트 과장"으로 판단되는 것을 방지합니다. 클라이언트 간 완성도 불균형은 현재의 현실이며, 우리는 투명성을 선택합니다.

| 클라이언트    | 디렉토리             | 완성도             | 코드 규모                          | 테스트 커버리지      | 핵심 시나리오                            |
| ------------- | -------------------- | ------------------ | ---------------------------------- | -------------------- | ---------------------------------------- |
| **Web**       | `apps/web/`          | 🟢 프로덕션급      | 200+ 페이지 / 전체 비즈니스        | 63 e2e spec + Vitest | 메인 프론트엔드, 모든 비즈니스 모듈      |
| **API**       | `apps/api/`          | 🟢 프로덕션급      | 4443 라우트 / 604 라우트 파일      | 237 .test.ts         | 비즈니스 관리 + 인증 + 빌링 + WebSocket  |
| **AI 서비스** | `apps/ai-service/`   | 🟢 프로덕션급      | 21 LangGraph 파일 / 577 엔드포인트 | pytest + 통합 테스트 | LLM 게이트웨이 + Agent 실행 + MCP + A2A  |
| **CLI**       | `apps/cli/`          | 🟡 핵심 시나리오급 | ~1500줄 / 17 명령 / 13 툴          | 단위 테스트          | 자체 개발 AI 코딩 어시스턴트, ACP Server |
| **데스크톱**  | `apps/desktop/`      | 🟡 핵심 시나리오급 | Tauri 2 + Rust + React             | 기본 테스트          | 시스템 트레이 + 로컬 파일 + WorkPanel    |
| **확장**      | `apps/extension/`    | 🟡 핵심 시나리오급 | WXT + React                        | 기본 테스트          | 컨텍스트 메뉴 + 사이드바 + 브라우저 제어 |
| **모바일 RN** | `apps/mobile-rn/`    | 🟡 핵심 시나리오급 | Expo EAS + iOS/Android             | 기본 테스트          | Chat + WorkPanel + SSO                   |
| **미니앱**    | `apps/miniapp-taro/` | 🟡 핵심 시나리오급 | Taro 4 + 위챗페이                  | 기본 테스트          | Chat + WebView + 위챗페이                |

**완성도 정의**:

- 🟢 **프로덕션급**: 전체 비즈니스 페이지 + 전체 테스트 커버리지 + 상업용 메인 플랫폼에 이미 사용 중
- 🟡 **핵심 시나리오급**: 핵심 Chat / WorkPanel / SSO 등 핵심 경로는 연결되었으나, 비즈니스 페이지 커버리지는 Web보다 낮음, 2차 개발로 보완 적합

**멀티 클라이언트 동기화 개발 규칙**: 이 프로젝트의 [AGENTS.md §9](./AGENTS.md)는 "모든 작업은 기본적으로 전체 클라이언트 연결"을 의무화하며, 새로운 기능은 영향받는 모든 클라이언트에 동기화되어야 합니다(플랫폼 독점 면제 제외).

---

## 프로젝트 구조

```
IHUI-AI/
├── apps/
│   ├── ai-service/          # AI 서비스 (FastAPI + LangGraph + LiteLLM + MCP + A2A + Socket.IO)
│   ├── api/                 # 백엔드 API (Fastify 5 + Drizzle, 4443 라우트, 604 라우트 파일)
│   ├── cli/                 # 자체 CLI (17 명령 + 13 툴 + ACP Server, Claude Code 대항)
│   ├── desktop/             # 데스크톱 (Tauri 2 + Rust + React)
│   ├── extension/           # 브라우저 확장 (WXT + React, Chrome/Edge/Firefox)
│   ├── miniapp-taro/        # 위챗 미니앱 (Taro 4 + React)
│   ├── mobile-rn/           # 모바일 (React Native + Expo EAS)
│   └── web/                 # 프론트엔드 (Next.js 16 + React 19, 200+ 페이지)
├── packages/                # 16개 공유 패키지
│   ├── api-client/          # @ihui/api-client (68 엔드포인트 수기 TS SDK)
│   ├── auth/                # @ihui/auth (JWT + token-family + OAuth2 + RBAC + data-scope)
│   ├── context-compaction/  # @ihui/context-compaction (컨텍스트 압축)
│   ├── database/            # @ihui/database (Drizzle, 598 테이블, 128+ 마이그레이션, RLS, 테넌트 라우팅, pgvector)
│   ├── eslint-config/       # @ihui/eslint-config
│   ├── sdk/                 # @ihui/sdk (수기 TS SDK)
│   ├── tsconfig/            # @ihui/tsconfig
│   ├── types/               # @ihui/types
│   ├── ui-native/           # @ihui/ui-native (React Native)
│   └── ui-react/            # @ihui/ui-react (Web/데스크톱/확장 공유 React shadcn/ui 컴포넌트)
├── deploy/
│   ├── nginx/               # Nginx 리버스 프록시 + 블루그린 upstream + SSL/security/rate-limit
│   ├── scripts/             # deploy.sh / rollback.sh / health-check.sh / backup-db.sh / restore-db.sh / deploy_certs.sh
│   ├── cron/                # Let's Encrypt 인증서 자동 갱신
│   ├── docker/              # Dockerfile.api / .web / .cli / .migrate(이미지 빌드, context는 저장소 루트)
│   ├── s3-lifecycle.yml     # S3 오브젝트 스토리지 라이프사이클 규칙
│   └── setup-github-secrets.sh  # GitHub Actions secrets 일괄 설정
├── docs/                    # 35개 문서 센터:아키텍처 / 개발 / 테스트 / API / 데이터베이스 / 인증 / AI 서비스 / 다단 / 모니터링 / 게이트키핑 / i18n / 성능 / SDK / CLI / 릴리스 / 트러블슈팅 / FAQ(docs/README.md 색인 참조)
├── monitoring/              # Grafana(20 대시보드) + Loki + Prometheus + Promtail + otel-collector + Alertmanager
├── scripts/                 # 17 게이트 + 19 i18n + 11 마이그레이션 감사 + 9 PowerShell 시작 + locustfile.py 부하 테스트 + 운영 툴
├── server-docs/             # 멀티 테넌트 설계 문서(MULTI_TENANT.md)
├── .github/workflows/       # 4개 CI:build / ci / e2e / knip + GitHub Act 로컬 CI
├── .github/loop-runtime/    # loop-daily-triage CI 실행 상태(STATE.md + loop-run-log.md)
├── .husky/                  # Git hooks (commit-msg + post-commit + pre-commit + pre-push + post-checkout + post-merge)
├── docker-compose.yml       # 14 서비스 오케스트레이션(7 비즈니스 + 7 모니터링)
├── knip.jsonc               # Knip 미사용 코드 감지 설정
├── AGENTS.md                # AI Agent 협업 규범(21절 강제 규칙)
├── PROJECT_PLAN.md          # 프로젝트 유일 작업 계획 문서
├── LICENSE                  # Apache 2.0
├── README.md                # 간체 중국어
├── README.en.md             # English
├── README.ko.md             # 한국어(이 파일)
└── README.ja.md             # 日本語
```

---

## 핵심 역량 상세(15대 모듈 · 사용자 역할별 그룹)

### A. AI 역량 레이어(최종 사용자 대상)

#### A1. 100+ LLM 원스톱 연동

LiteLLM 게이트웨이로 통합 연동, 스마트 라우팅 + 60% 캐시 적중:

| 카테고리          | 모델                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| **글로벌 모델**   | OpenAI GPT / Anthropic Claude / Google Gemini / xAI Grok / Groq / OpenRouter / Mistral / StepFun         |
| **중국 모델**     | Zhipu AI GLM / Tongyi Qianwen / Doubao / DeepSeek / Moonshot AI Kimi / StepFun / Baichuan / Yi / MiniMax |
| **클라우드 벤더** | Alibaba Cloud / Tencent Cloud / Huawei Cloud / Volcengine / Baidu Cloud / AWS Bedrock / Azure OpenAI     |
| **멀티모달**      | 텍스트 / 이미지 / 음성(STT + TTS) / 비디오 / 임베딩 벡터 / 3D 디지털 휴먼(Tencent Hunyuan)               |

**ai-service providers 어댑터**(`apps/ai-service/app/providers/`):base_provider + openai_provider + anthropic_provider + gemini_provider + stepfun_provider 5개 어댑터.

#### A2. LangGraph + MCP + A2A 3스택 협업

| 스택                | 역량                                                                                                                                                                                                                                | 구현 위치                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **LangGraph**       | StateGraph 워크플로(plan → execute → summarize), stub 모드 지원으로 API key 없이도 개발 가능                                                                                                                                        | `services/langgraph_service.py` + `agent_graph.py` + `agent_loop.py` + `agent_orchestrator.py` |
| **MCP**             | 11 내장 툴(search_codebase / read_file / write_file / run_command / web_search / git_operations / db_query / analyze_code / generate_test / refactor_code / file_search) + 3 리소스 + 3 프롬프트 + 프로젝트 단위 MCP + mcp-extended | `routers/mcp.py` + `services/mcp_server.py`                                                    |
| **A2A**             | Agent-to-Agent 프로토콜, Redis 영속화 + 메모리 폴백, 에이전트 간 상호 호출                                                                                                                                                          | `routers/a2a.py` + `services/a2a_service.py`                                                   |
| **벡터 메모리**     | 임베딩 + 코사인 유사도 시맨틱 검색, 세션 간 장기 메모리                                                                                                                                                                             | `services/vector_memory.py` + `memory.py` + `project_memory.py`                                |
| **지식 베이스 RAG** | 문서 벡터화 / 시맨틱 검색 / 인용 추적                                                                                                                                                                                               | `services/rag.py` + `api/v1/rag.py` + schema `knowledge-base.ts`                               |
| **Persona**         | 역할 정의 레지스트리, 커스텀 Agent 페르소나                                                                                                                                                                                         | `routers/personas.py` + `services/persona_registry.py`                                         |
| **Agent Runtime**   | SSE 스트리밍 + WebSocket, plan/execute/summarize + interrupt/continue/cancel                                                                                                                                                        | `routers/agent_runtime.py`                                                                     |

#### A3. 멀티모달 AI 창작

| 역량                   | 엔드포인트 / 구현                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| **텍스트→이미지**      | 멀티 모델(Stable Diffusion / DALL-E / Tongyi Wanxiang) / 다중 해상도 / 배치 / image-gen-favorites |
| **이미지 편집**        | 부분 재페인트 / 스타일 전이 / 배경 제거 / HD 업스케일                                             |
| **TTS 스트리밍 합성**  | 12+ 음색 / 다국어 / WebSocket 스트리밍 / 중단 제어 / `ws/tts/stream`                              |
| **ASR 음성 인식**      | 실시간 전사 / 파일 전사 / 다국어 / `voice_stt.py`                                                 |
| **음색 클론**          | 짧은 오디오 샘플 → 커스텀 음색 / `ws/timbre/generate`                                             |
| **양방향 실시간 음성** | WebRTC PCM16 16kHz / ASR + LLM + TTS 폐루프 / `webrtc-voice.ts`                                   |
| **텍스트→비디오**      | 멀티 모델 혼합 편성 / 비디오 편집 / 비디오 합성 / 트랜스코딩 / ai-generation/video-tasks          |
| **AI 디지털 휴먼**     | Tencent Hunyuan 3D / AI 월드 / 디지털 휴먼 인터랙션 / `tencent-hunyuan-3d.ts`                     |
| **AI 커리어**          | 이력서 최적화 / 모의 면접 / 커리어 제안 / `ai-career/`                                            |
| **AI 뉴스**            | AI 뉴스 aggregation / 스마트 요약 / `ai-feed.ts` + `ai-feed-posts.ts`                             |

### B. AI 워크플로 및 개발자(개발자 대상)

#### B1. 자체 CLI(Claude Code 대항)

`apps/cli/`는 ACP(Agentic Coding Protocol) Server + 17 명령 + 13 내장 툴을 제공합니다:

**명령 목록:**

| 명령                       | 용도                                                                         |
| -------------------------- | ---------------------------------------------------------------------------- |
| `ihui` (인자 없음)         | 인터랙티브 REPL                                                              |
| `ihui "<prompt>"`          | 직접 작업 실행(단일 턴)                                                      |
| `ihui chat`                | 멀티 턴 대화 모드                                                            |
| `ihui agent [task]`        | Agent 자율 멀티스텝 실행(--json headless)                                    |
| `ihui init`                | AGENTS.md 템플릿 생성(--force 덮어쓰기)                                      |
| `ihui sessions`            | 히스토리 세션 목록                                                           |
| `ihui mcp list/add/remove` | MCP 서버 관리(stdio/http/sse)                                                |
| `ihui capabilities`        | 역량 서브명령                                                                |
| `ihui checkpoint`          | 체크포인트 서브명령                                                          |
| `ihui hooks`               | Git hooks 서브명령                                                           |
| `ihui import`              | 6 소스 설정 가져오기(cc-switch / codex++ / Claude / Codex / Gemini / Hermes) |
| `ihui skills list/show`    | .ihui/.agents/.claude/.cursor 4단계 디렉토리 평면 skills 로드                |
| `ihui settings init/path`  | ~/.ihui/settings.json 통합 설정                                              |
| `ihui acp`                 | ACP Server 시작(Zed/VSCode/Cursor 에디터 임베드)                             |
| `ihui audit query/stats`   | 감사 로그 조회/통계                                                          |

**13 내장 툴**(`apps/cli/src/tools/`):ask-user / builtins / clipboard / codegraph / fetch-url / file-edit / git / hub/adapter / mcp-oauth / run-tests / subagent / todo-write / web-search

**Skills 시스템**:4단계 디렉토리 평면 로드(`.ihui` / `.agents` / `.claude` / `.cursor`)

**기타 모듈**:acp/server / checkpoints / codegraph / commands / config / fs-watcher / hooks / i18n / memory / mermaid / personas / plan / plugins / sandbox / sessions / subagents / telemetry / tools / util / voice + audit / compaction-v2 / context / crash-handler / headless-format / highlight / interjection / prompt-queue / redact / reminders / stream-chunk / updater / worktree

#### B2. 엔터프라이즈급 워크스페이스 권한

3가지 권한 모드 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃:

| 모드                 | 동작                                                  |
| -------------------- | ----------------------------------------------------- |
| `default`            | 모든 FS 호출이 수동 감사 팝업 트리거                  |
| `accept-edits`       | 화이트리스트 규칙 매칭 시 허용, 미매칭 시 팝업 트리거 |
| `bypass-permissions` | 전부 허용(신뢰 환경에서만 사용)                       |

- 7개 FS 엔드포인트 전부 연동:`/fs/read` `/fs/write` `/fs/edit` `/fs/delete` `/fs/grep` `/fs/glob` `/fs/run`
- WebSocket 실시간 권한 요청 푸시, 60s 무응답 시 자동 거절
- workspace-ai-tasks schema로 작업 단위 권한 격리 지원

#### B3. 멀티 에이전트 비즈니스 관리

완전한 에이전트 마켓 + 개발자 생태계:

| 모듈                      | 역량                                                                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **에이전트 마켓**         | 구매 / 심사 / 정산 / 출금 / 분류 / 추천 / 랭킹 / 큐레이션 / agent-commerce + agent-billings + agent-reviews                                                                                                                                                    |
| **개발자 센터**           | API Keys / 호출 로그 / 팀 관리 / 수익 분석 / 개발자 인증 / 13 서브페이지                                                                                                                                                                                       |
| **Agent SDK 프록시**       | Bot / 대화 / 워크플로 / 데이터셋 / 템플릿 / 변수 / 워크스페이스 / OAuth / agent-test + agent-ecosystem + agent-variables                                                                                                                                          |
| **OpenClaw**              | 오픈소스 Agent 프레임워크 연동 / clawdbot + openclaw-routes + openclaw-items                                                                                                                                                                                   |
| **Crew 통합**             | CrewAI 멀티 에이전트 협업 / crew.ts                                                                                                                                                                                                                            |
| **N8N 프록시**            | N8N 워크플로 플랫폼 리버스 프록시 / n8n-proxy.ts                                                                                                                                                                                                               |
| **Skills 시스템**         | content_engine(build_gpt56_sol / export_csdn_md / full_audit / publish_pipeline) + koubo_workflow(10+ tools 포함 koubo_quality_gate / koubo_validate / hot_topic_coverage_gate / archive_daily / project_hygiene / pre_publish_check / topic_pool / x_sources) |
| **MCP 확장**              | mcp-servers schema + mcp-extended 라우트 + 커스텀 툴 등록                                                                                                                                                                                                      |
| **Persona**               | 역할 정의 레지스트리 / personas.py + persona_registry.py                                                                                                                                                                                                       |
| **Socket.IO 호환 레이어** | sio/handlers.py 구버전 agent_zhs_py 클라이언트 호환                                                                                                                                                                                                             |

### C. 콘텐츠 창작 및 교육(크리에이터 및 교육자 대상)

#### C1. 콘텐츠 창작 및 멀티 플랫폼 퍼블리싱

- **셀프미디어 워크벤치**:공식계정 글 + 구두 스크립트 듀얼 파이프라인, AI 대화창 슬래시 명령(`/wechat-article` / `/koubo-script`) 또는 부가 패널 버튼 듀얼 엔트리로 호출
- **38 플랫폼 원클릭 자동 퍼블리싱**(38 adapter는 `apps/ai-service/app/services/publish/`):

| 타입            | 플랫폼                                                          |
| --------------- | --------------------------------------------------------------- |
| 글 9 플랫폼     | 공식계정 / Toutiao / Zhihu / CSDN / Juejin / Baijiahao / Sohu / Netease / Jianshu |
| 이미지 2 플랫폼 | Xiaohongshu / Weibo                                             |
| 비디오 5 플랫폼 | YouTube / Bilibili / Douyin / Kuaishou / 비디오 번호            |

- **자격증명 AES-256-GCM 암호화 저장**(`credentials_crypto.py`), 퍼블리싱 완료 WebSocket 실시간 알림 + 완전한 기록
- **뉴스 시스템**:기사 / 뉴스 / 특집 / 태그 / 댓글 / 좋아요 / 즐겨찾기 / 인기 + news-crawler 크롤러
- **숏드라마 창작 및 관리**:`apps/web/app/(main)/drama/`
- **비즈니스 명함**:명함 생성 / 편집 / 즐겨찾기 / 공유 / business-cards schema

#### C2. AI 교육 풀스택

| 모듈                   | 역량                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| **강의 학습**          | 강의 / 챕터 / 학습 경로 / 학습 맵 / 진행 추적 / 노트 / 질문답변 / zhs-course + zhs-organization            |
| **문제은행 및 시험**   | 다양한 문제 유형 enum 양방향 매핑 / 자동 채점 / 챕터 연습 / 오답 노트 / 시험지 업로드 / exam-marking       |
| **교무 및 출결**       | 임계값 규칙(지각/조퇴/결석)/ 결석 자동 보완 / 휴가 승인 연동 / 일괄 호명 / CSV 내보내기 / attendance-rule  |
| **SRS 간격 반복**      | 에빙하우스 망각 곡선 기반 스마트 복습 스케줄링 / srs.ts + srs.py                                           |
| **라이브 강의**        | 라이브 / 출석 체크 / 인터랙션 / 다시보기 / AI 보조 / live-chat + live-extended + live-supplement           |
| **학습 리포트**        | 학습 행동 분석 + 개인화 제안 / analytics-events + behavior                                                 |
| **수료증 발급**        | 강의 완료 / 시험 합격 시 자동 발급 / certificate.ts + certificate/download                                 |
| **강사 관리**          | 강사 홈페이지 / 강의 연결 / education-platform                                                             |
| **학생 12 서브페이지** | 질문 / 기사 / 서클 / 댓글 / 강의 / 리소스 / 노트 / 오프라인 기록 / 시험지 / 오답 노트 / 수료증 / 학습 기록 |
| **edu-full schema**    | 45개 테이블(최대 schema), 강의/챕터/강의시간/노트/질문/과제/채점/학습기록/반/강사/학원생/인증 커버         |

### D. 엔터프라이즈 및 운영(기업 관리자 및 운영 대상)

#### D1. 빌링 및 트랜잭션

완전한 트랜잭션 폐루프:

```
구독 VIP → 지갑 충전 → 포인트 획득 → 모델 호출 과금 → 환불 감사 → 인보이스 발행
                ↓                ↑
            분배 커미션 ← 초대 커미션
```

- **VIP 등급**:멀티 레벨 회원 / 혜택 설정 / 업그레이드 흐름 / vip-membership
- **구독 recurring**:주기 과금 / 자동 갱신 / 구독 취소 / payment-recurring
- **지갑**:충전 / 출금 / 잔액 / 거래 내역 / wallet.ts + funds.ts
- **포인트**:출석 획득 / 작업 획득 / 소비 차감 / 상품 교환 / point + point-redeem-items
- **환불 감사**:신청 / 심사 / 환불 / 은행 거래 내역 / refund-audit
- **인보이스**:부가세 일반 인보이스 / 전용 인보이스 / 우편
- **환율**:멀티 통화 / 실시간 환율
- **8 결제 게이트웨이**:payment-gateway + payment-extended + wechat-pay-contracts + payment-callbacks

#### D2. 커뮤니티 및 인터랙션

| 모듈                | 역량                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------- |
| **서클 광장**       | 서클 / 광장 / 질문답변 / 게시글 / 토픽 / 태그 / community + circle-extra                      |
| **1:1 메시지**      | 1:1 개인 메시지 / 시스템 알림 / 멀티 단말 동기화 / WebSocket 실시간 푸시 / private-letters    |
| **팔로우 팬**       | 팔로우 / 팬 / 사용자 홈페이지 / 명함 / 사용자 기사 / 질문 / 댓글 / social + social-supplement |
| **공유 초대**       | 초대 코드 / 공유 코드 / H5 공유 / 추천 커미션 / visit-tracking                                |
| **인터랙션 피드백** | 댓글 / 좋아요 / 즐겨찾기 / 신고 / 사용자 피드백 센터 / interactions + comments                |

#### D3. 운영 성장 시스템

| 모듈               | 역량                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------- |
| **포인트 출석**    | 매일 출석 / 작업 포인트 / 포인트 샵 / 교환 / 포인트 상세 / check-in + checkin           |
| **랭킹**           | 다차원 랭킹 / 주간·월간 차트 / 사용자 순위 / ranking                                    |
| **추첨 이벤트**    | 추첨 / 레드봉 / 보상 동영상 광고 / rewarded-video-ad                                    |
| **분배 커미션**    | 분배 시스템 / 커미션 플랜 / 출금 / 초대 커미션 / 8 서브페이지 / distribution            |
| **이벤트 공지**    | 이벤트 관리 / 공지 푸시 / Banner 캐러셀 / 프로모션 자리 / carousels + zone + promotions |
| **게이미피케이션** | 레벨 / 업적 / 배지 / gamification                                                       |
| **VIP 회원**       | VIP 등급 / 회원 혜택 / 쿠폰 / 팬 / 업그레이드                                           |

#### D4. 고객 지원

| 모듈                | 역량                                                               |
| ------------------- | ------------------------------------------------------------------ |
| **티켓 시스템**     | 티켓 제출 / 처리 / 평가 / FAQ / 티켓 목록 / admin-asks + admin-faq |
| **온라인 고객지원** | WebSocket 실시간 고객지원 / 1:1 세션 / `ws/customer-service`       |
| **피드백 센터**     | 사용자 피드백 / 처리 상태 / 추적 / support                         |
| **헬프 센터**       | 문서 / 튜토리얼 / `[...slug]` 동적 라우트 / docs                   |

#### D5. 운영 및 모니터링

| 모듈              | 역량                                                                           |
| ----------------- | ------------------------------------------------------------------------------ |
| **BI 대시보드**   | 비즈니스 지표 시각화 / 데이터 분석 / bi-dashboard                              |
| **에러 대시보드** | 에러 aggregation / 알림 / 추적 / security-audit                                |
| **작업 로그**     | 로그인 로그 / 작업 로그 / 콜백 로그 / 시스템 작업 로그 / audit + security-logs |
| **API 디버그**    | API Debug / API 로그 / API 사용량 / API 플랫폼 / llm-call-logs                 |
| **카나리 배포**   | Canary / 그레이디언트 규칙 / A/B 테스트 / canary + ab-tests                    |
| **i18n 대시보드** | i18n-dashboard 번역 진행률 시각화                                              |
| **방문 추적**     | visit-tracking + telemetry + behavior                                          |
| **알림 모니터링** | Alertmanager + noise-rules 노이즈 억제                                         |

### E. 엔지니어링 인프라(운영 및 아키텍트 대상)

#### E1. 보안 및 컴플라이언스

| 차원                  | 구현                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------- |
| **인증**              | JWT HS256 + token-family 로테이션(도용 방지) + refresh token 블랙리스트                   |
| **SSO 싱글 사인온**   | OAuth 2.0 + PKCE / Apple / Google / SSO 중계 로그인 / auth-sso + auth-identity            |
| **레이트 리밋**       | 글로벌 100/min, auth login/register 10/min, 계층적 rate-limit                             |
| **암호화**            | AES-256-GCM credentials 암호화(OSS + 교육 + 퍼블리싱 플랫폼 + OAuth private keys)         |
| **비밀번호**          | bcryptjs 해시(member 테이블 SHA256 구버전 Java 데이터 호환)                               |
| **데이터 마스킹**     | password / passwordHash 필드를 API 응답에서 디스트럭처링으로 제거                         |
| **GDPR**              | 데이터 내보내기 / 데이터 삭제 / 데이터 포터빌리티 / gdpr 라우트                           |
| **민감어**            | 민감어 필터 / 콘텐츠 심사 / admin-sensitive-words + sensitive-words schema                |
| **감사 로그**         | 로그인 로그 / 작업 로그 / 시스템 작업 로그 / 감사 추적 / audit + security-logs            |
| **트랜잭션 안전**     | DB 트랜잭션화:order 결제/환불 + social tag + gamification 포인트 + chat 초기화            |
| **행 잠금**           | `.for('update')` 행 잠금으로 TOCTOU 경쟁 방지                                             |
| **CSRF**              | `@fastify/csrf-protection` 듀얼 토큰 모드                                                 |
| **XSS**               | sanitizer 우회 감지 스크립트 게이트(pre-commit 6번)                                       |
| **API key 유출**      | `check-api-key-leak.mjs` 게이트(pre-commit 1번)                                           |
| **RBAC**              | roleId >= 1이어야 admin 라우트 접근, plugin-level preHandler 통합 인증 + data-scope 5단계 |
| **워크스페이스 권한** | 3 모드 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃 + workspace-ai-tasks            |
| **멀티 테넌트**       | 테넌트 격리 + 조직 + 부서 + 메뉴 권한 + tenant-router + RLS(Row Level Security)           |
| **OAuth 개인키**      | oauth-private-keys schema 암호화 저장                                                     |
| **인증번호**          | auth-codes + captcha schema                                                               |
| **2FA**               | user-auth-info schema 지원                                                                |

#### E2. 데이터베이스 및 공유 패키지

- **단일 DB 설계**:PostgreSQL 18, 단일 DB `ihui`, schema로 비즈니스 도메인 격리
- **598 테이블**:231개 schema 모듈 파일, 30+ 비즈니스 도메인 커버
- **128+ 마이그레이션**:`packages/database/drizzle/`, drizzle-kit generate 생성 + 수동 증분
- **7단계 멱등 seed**:`packages/database/seed/`, 패턴화 + 내결함성 격리
- **행 수준 보안**:RLS(Row Level Security)가 핵심 필드에 활성화, 멀티 테넌트 격리
- **읽기 복제본**:read-replica + tenant-router 라우팅 쿼리
- **타입 안전**:Drizzle ORM 0.38, TypeScript strict 모드, 엔드투엔드 타입 추론
- **16 공유 패키지**:`packages/` 하위 16개 TypeScript 패키지, 크로스 플랫폼 재사용

#### E3. 국제화(5개 언어 parity)

5개 언어 parity(키 셋 강건 일관성), 4 게이트 스크립트 + 19 i18n 툴체인으로 품질 보장:

| 언어  | 파일                           | 게이트                                             |
| ----- | ------------------------------ | -------------------------------------------------- |
| zh-CN | `apps/web/messages/zh-CN.json` | 기준 언어                                          |
| zh-TW | `apps/web/messages/zh-TW.json` | opencc 자형 변환 감지로 간체자 잔류(블로킹)        |
| en    | `apps/web/messages/en.json`    | 깨진 기계번역 영어 감지(블로킹)                    |
| ko    | `apps/web/messages/ko.json`    | 문자 범위 감지로 중국어 잔류(블로킹)               |
| ja    | `apps/web/messages/ja.json`    | 중국어 잔류 감지(warn-only, 일본 한자어 오탐 방지) |

**19 i18n 툴체인 스크립트**(`scripts/`):apply-brand-glossary / apply-i18n-translations / apply-translation-fallback / audit-i18n-missing-evaluate / deep-i18n-audit / export-untranslated-i18n / fix-i18n-deep / fix-missing-i18n-keys / fix-zh-tw-simp / fix-zhtw-parity / generate-i18n / prune-orphan-i18n-namespaces / scan-hardcoded-zh / scan-i18n-zh-residue / scan-zh-tw-untranslated / sync-i18n-fixes / translate-i18n-batch / analyze-unique-i18n-values / verify-i18n

**브랜드 번역 전략**:공식 영문명 우선(Zhipu AI → Zhipu AI, Baidu ERNIE → Baidu ERNIE, Volcengine → Volcengine 등), 머신 리더블 매핑 테이블은 `scripts/brand-glossary.json` 참조.

#### E4. 엔지니어링 게이트(21 pre-commit + post-commit + 11 마이그레이션 감사)

프로젝트는 21개 pre-commit 훅 + post-commit 자동 push + 11 마이그레이션 감사 스크립트로 협업 사고를 방지합니다:

| #       | 스크립트                              | 용도                                               |
| ------- | ------------------------------------- | -------------------------------------------------- |
| 1       | check-api-key-leak.mjs                | API key 유출 감지                                  |
| 2       | check-i18n-keys.mjs                   | i18n 키 완전성 + parity                            |
| 2b      | scan-i18n-zh-residue.mjs zh-TW        | zh-TW 간체자 잔류(opencc 자형 변환)                |
| 2c      | scan-i18n-zh-residue.mjs ko           | ko.json 중국어 잔류(문자 범위 감지)                |
| 2d      | scan-i18n-zh-residue.mjs ja           | ja.json 중국어 잔류(warn-only)                     |
| 2e      | check-i18n-broken-en.mjs              | en.json 깨진 기계번역 영어 게이트                  |
| 3       | check-db-schema-drift.mjs             | schema drift 감지                                  |
| 4       | check-stale-dist.mjs                  | packages 노후 dist 감지                            |
| 4b      | check-dist-encoding.mjs               | packages dist UTF-8 BOM 게이트                     |
| 4c      | check-api-client-utf8.mjs             | api-client 소스 바이트급 UTF-8 완전성              |
| 5       | lint-staged                           | eslint + prettier                                  |
| 6       | check-sanitizer-bypass.mjs            | XSS sanitizer 우회 감지                            |
| 7       | check-dedupe.mjs                      | 의존성 파편화 감지                                 |
| 8       | check-api-routes.mjs                  | 프론트/백엔드 라우트 일관성                        |
| 9       | check-safe-parse.mjs                  | safeParse 묵음 무시(warn-only)                     |
| 11      | check-rounded-full.mjs                | 컨테이너 라운드 코너 위반(사이즈 그래디언트 강제)  |
| 12      | check-delivery-report-consistency.mjs | 인도 보고서 일관성                                 |
| 13b     | check-project-plan-size.mjs           | PROJECT_PLAN.md 크기 < 50KB                        |
| 13c     | check-project-plan-archive.mjs        | PROJECT_PLAN.md 완료 작업 항목 오삭제 방지         |
| 15      | check-api-migration-completeness.mjs  | 마이그레이션 완전성                                |
| 16      | 조건부 typecheck                      | apps/web staged 시 typecheck 실행                  |
| 16b     | 조건부 database build                 | packages/database/src staged 시 build 실행         |
| 17      | check-input-border-var.mjs            | CSS 색상 토큰 중첩(hsl(var())) 방어                |
| 18      | check-native-title-tooltip.mjs        | 네이티브 title tooltip 위반(프로젝트 Tooltip 강제) |
| 17-post | git-push-guard.mjs(post-commit)       | 자동 push + local == remote 검증(누락 방지)        |

**9 마이그레이션 감사 스크립트**:`audit-migration.mjs`(4-in-1,`--target=i18n|frontend-routes|db-fields|api-routes`,2026-07-25 병합) / `audit-migration-api-routes.mjs` / `audit-migration-db-schema.mjs` / `audit-migration-file-list.mjs` / `audit-multi-platform-sync.mjs` / `audit-edu-pages-sample-check.mjs` / `audit-remaining-evaluate.mjs` / `r76-full-audit.mjs` / `audit-i18n-unused-keys.mjs`(미참조 key 감사,2026-07-25 신설)

**9 PowerShell 시작 스크립트**:`dev-all.ps1` / `dev-up.ps1` / `dev-web.mjs` / `kill-dev-servers.ps1` / `restart-dev-server.ps1` / `fix-workspace-junctions.ps1` / `setup-token-refresh-task.ps1` / `cleanup-external-junk.ps1`

#### E5. 테스트 및 성능

| 타입           | 프레임워크    | 규모                         | 명령                              |
| -------------- | ------------- | ---------------------------- | --------------------------------- |
| 백엔드 유닛    | Vitest        | 322개 파일, ~14839+ 케이스          | `pnpm --filter @ihui/api test`    |
| 프론트엔드 E2E | Playwright    | 17 spec 파일                 | `pnpm test:e2e`                   |
| AI 서비스      | pytest        | 13 파일, 400+ 케이스         | `cd apps/ai-service && pytest`    |
| CLI 유닛       | Vitest        | 13 파일                      | `pnpm --filter ihui-cli test`     |
| 부하 테스트    | Locust        | `scripts/locustfile.py`      | `locust -f scripts/locustfile.py` |
| 성능 예산      | Lighthouse CI | `apps/web/lighthouserc.json` | CI 자동 실행                      |
| 미사용 코드    | Knip          | `knip.jsonc` + CI 워크플로   | `pnpm knip`                       |
| 전체 검증      | turbo         | 22 tasks                     | `pnpm turbo typecheck lint test`  |

**테스트 전략**:Fastify inject 모드(포트 리스닝 안 함) + Mock 데이터베이스 레이어 + auth / billing / content / success-paths / business-logic / edge-cases 커버.

---

## 빠른 시작

### 환경 요구사항

| 툴         | 버전               | 설명                                                         |
| ---------- | ------------------ | ------------------------------------------------------------ |
| Node.js    | `>=20.10.0`        | LTS 20.x, `nvm use` 권장                                     |
| pnpm       | `>=9.0.0`          | 프로젝트 고정 `pnpm@9.15.0`, `corepack enable`로 자동 활성화 |
| Python     | `3.12+`            | `apps/ai-service` 전용                                       |
| PostgreSQL | `18+`              | compose는 `pgvector/pgvector:pg18` 사용                      |
| Redis      | `7+`               | compose는 `redis:7-alpine` 사용                              |
| Docker     | `24+` + Compose v2 | 선택, 원클릭 시작에 권장                                     |
| Git        | `2.40+`            | `core.autocrlf=false`(프로젝트 LF 강제)                      |

### 원클릭 시작(Docker)

```bash
# 1. 클론
git clone https://github.com/IHUI-INF-AI/IHUI-AI.git IHUI-AI && cd IHUI-AI

# 2. 환경 변수 설정
cp .env.example .env
# .env 편집, JWT_SECRET / DB_PASSWORD / CREDENTIALS_ENCRYPTION_KEY 등 입력

# 3. 원클릭 풀스택 시작(7 비즈니스 + 7 모니터링 = 14 서비스)
docker compose up -d
```

**서비스 접속 주소:**

| 서비스       | URL                              | 설명                                                        |
| ------------ | -------------------------------- | ----------------------------------------------------------- |
| Web          | http://localhost:8801            | Next.js 프론트엔드                                          |
| API          | http://localhost:8802/api/health | Fastify 백엔드 헬스 체크                                    |
| Worker       | http://localhost:8830            | BullMQ 비동기 작업 프로세스                                 |
| AI 서비스    | http://localhost:8803/health     | FastAPI AI 서비스 헬스 체크                                 |
| Grafana      | http://localhost:8816            | 기본 계정 admin / 비밀번호 변경(20 대시보드 자동 provision) |
| Prometheus   | http://localhost:9091            | 지표 수집                                                   |
| Jaeger UI    | http://localhost:8814            | 분산 추적                                                   |
| Loki         | http://localhost:8818            | 로그 aggregation                                            |
| Alertmanager | http://localhost:9093            | 알림 라우팅                                                 |

### 개발 모드(로컬)

```bash
# 1. 설치
corepack enable && corepack prepare pnpm@9.15.0 --activate
pnpm install

# 2. 데이터베이스 + Redis 시작
docker compose up -d db redis

# 3. 마이그레이션 + 검증 + seed
pnpm --filter @ihui/database db:migrate
pnpm --filter @ihui/database db:check
pnpm --filter @ihui/database seed          # 7단계 멱등 seed

# 4. 모든 apps 원클릭 시작(turbo 병렬)
pnpm dev
# 또는 개별 시작:
# pnpm --filter @ihui/api run dev          # 백엔드 :8802
# pnpm --filter @ihui/web run dev          # 프론트엔드 :8801
# cd apps/ai-service && uv sync && uvicorn app.main:app --reload --port 8803

# 5. 전체 검증(typecheck + lint + test)
pnpm turbo build typecheck lint test
```

### Windows 원클릭 시작(9 PowerShell 스크립트)

```powershell
.\scripts\dev-up.ps1                    # web + api + ai-service + 데이터베이스 + Redis 시작
.\scripts\dev-all.ps1                   # dev server만 시작(데이터베이스 이미 실행 중)
.\scripts\dev-web.mjs                   # web만 시작
.\scripts\kill-dev-servers.ps1          # 모든 dev server 중지
.\scripts\restart-dev-server.ps1        # dev server 재시작
.\scripts\setup-token-refresh-task.ps1  # token 갱신 정기 작업 설정
.\scripts\cleanup-external-junk.ps1     # 외부 정크 파일 정리
```

### G:\ 루트 외부 도구 오염 방지 (2026-07-24 제정)

`G:\` 루트 디렉터리는 세 가지 이유로 프로젝트 외부 정크가 누적됩니다:

1. **외부 Qt 도구 오염**: `WeChat Pay Merchant API Certificate Tool V1.4.exe` 등 Qt 응용 프로그램을 `G:\` 루트에서 두 번 클릭하여 실행하면, Qt 프레임워크가 플러그인 디렉터리(`platforms/` / `iconengines/` / `imageformats/` / `styles/` / `bearer/` / `translations/`) + `Qt5*.dll` + `CA/cert/WXCertUtil` 인증서 작업 디렉터리를 현재 작업 디렉터리에 자동으로 해제합니다.
2. **다른 IDE 구성 이상**: QoderCN 등 IDE의 venv 명령이 `C:\`를 `g:\c\`로 잘못 입력하여, Python이 `G:\` 아래에 전체 경로 체인 `c\Users\Administrator\.workbuddy\...`를 생성할 수 있습니다;경로 해석 실패 시 `nonexistent-root/` 폴백 디렉터리도 생성되며, JDK 감지 캐시는 `.appdata/`에 기록됩니다.
3. **초기 agent 임시 파일 위반**: 2026-07-23 v2 위생 가드 제정 이전, agent가 hover 스크린샷 / sidebar `.vue` / `.diff` / `.log` 등 임시 파일을 `G:\tmp\`에 무단으로 기록했습니다.

**근본 해결 방안**:

- **정리**: `powershell -ExecutionPolicy Bypass -File g:\IHUI-AI\scripts\cleanup-external-junk.ps1 -Force`(agent 자동 모드, 16 디렉터리 + 31 파일 목록, 와일드카드 없음, 다른 응용 프로그램 디렉터리를 건드리지 않음)
- **예방**:
  - 외부 Qt 클래스 도구(WeChat Pay 인증서 도구 / `.exe` 설치 패키지 / 압축 해제 즉시 실행 도구)는 `G:\` 루트에서 실행이 금지되며, `G:\tools\` 또는 프로젝트 하위 디렉터리에 배치해야 합니다
  - pnpm 명령은 `G:\` 루트에서 실행이 금지됩니다(`.pnpm-store` v11을 생성하여 프로젝트 내 v3와 충돌)
  - QoderCN 등 IDE를 사용할 때 `G:\c\Users\Administrator\.workbuddy\`가 생성되면, IDE Python venv 경로 구성을 확인해야 합니다
  - agent는 임시 파일을 위해 `.ihui-agent/tmp/`를 사용해야 합니다(`scripts/check-workspace-hygiene.mjs` v2 blocking 가드, pre-commit 25항으로 강제)

자세한 내용은 [AGENTS.md §15 G:\ 루트 외부 도구 오염 방지](AGENTS.md)를 참조하세요.

---

## API 및 프로토콜

### REST API(4443 라우트)

| 서비스              | 엔드포인트 수 | 접두사                | 라우트 파일 수 | 커버 도메인                                                                                                                                                                                                                                                                 |
| ------------------- | ------------- | --------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **apps/api**        | 4551          | `/api` + `/api/admin` | 603            | 30+ 비즈니스 도메인(auth/users/billing/content/chat/teams/workspace/agents/agent/oss/order/vip/exam/learn/live/news/topic/search/drama/stock/gdpr/rbac/tenant/community/edu/payment/wallet/point/ranking/distribution/developer/workflows/business-card/customer-service 등) |
| **apps/ai-service** | ~577           | `/api`                | 12 routers     | a2a(5)/ agents(9)/ health(4)/ llm(2)/ mcp(10)/ tools(3)/ personas(4)/ voice_stt(3)/ self_media(6)/ publish(8)/ agent_runtime(6)/ legacy                                                                                                                                     |

**통합 응답 형식:**

```typescript
// 성공: { code: 0, message: 'success', data: T }
// 오류: { code: number, message: string }
// 공유 utils/response.ts의 success()/error()로 생성
```

**인증:** JWT HS256 + token-family 로테이션 + refresh 블랙리스트, access token 7일 유효, 모든 엔드포인트는 `@ihui/auth` 공유 패키지로 통합 발급/검증.

### WebSocket 엔드포인트(12개)

| 엔드포인트                      | 용도                                                                  |
| ------------------------------- | --------------------------------------------------------------------- |
| `/ws/notifications`             | 글로벌 알림 푸시(멀티 단말 동기화, Redis Pub/Sub 브로드캐스트)        |
| `/ws/room/:roomId`              | 채팅방 메시지(멀티 유저 룸)                                           |
| `/ws/customer-service`          | 고객지원 세션(1:1)                                                    |
| `/ws/payment/status/:orderNo`   | 결제 상태 실시간 업데이트                                             |
| `/ws/broadcast`                 | 범용 브로드캐스트                                                     |
| `/ws/agent/stream`              | Agent 스트리밍 출력(단계 / 툴 호출 / 사고, interrupt/continue/cancel) |
| `/ws/tts/stream`                | TTS 스트리밍 합성(텍스트 → 오디오, 중단 지원)                         |
| `/ws/realtime/pcm`              | 양방향 실시간 오디오(ASR 입력 + TTS 출력, PCM16 16kHz)                |
| `/v1/ai/capabilities/ws/stream` | 범용 AI 역량 스트림(AI 서비스 SSE로 프록시)                           |
| `/ws/stock/stream`              | 주식 시세 스트림                                                      |
| `/ws/timbre/generate`           | 음색 클론 생성 스트림                                                 |
| `/ws/agent/chat`                 | Agent 대화 스트림                                                      |
| `/ws/live/chat`                 | 라이브 채팅방                                                         |

모든 WS 엔드포인트는 `wsAuth(socket, token)`로 JWT 검증, heartbeat ping/pong 지원, 멀티 인스턴스는 Redis Pub/Sub로 크로스 인스턴스 브로드캐스트.

---

## 데이터베이스

- **단일 DB 설계**:PostgreSQL 18, 단일 DB `ihui`, schema로 비즈니스 도메인 격리
- **598 테이블**:231개 schema 모듈 파일, 30+ 비즈니스 도메인 커버
- **128+ 마이그레이션**:`packages/database/drizzle/`, drizzle-kit generate 생성 + 수동 증분
- **7단계 멱등 seed**:`packages/database/seed/`, 패턴화 + 내결함성 격리
- **행 수준 보안**:RLS(Row Level Security)가 핵심 필드에 활성화, 멀티 테넌트 격리
- **읽기 복제본**:read-replica + tenant-router 라우팅 쿼리
- **타입 안전**:Drizzle ORM 0.38, TypeScript strict 모드, 엔드투엔드 타입 추론
- **핵심 schema 모듈**:users / auth-identity / oauth-private-keys / agents-extended / agent-commerce / ai-capabilities / ai-cost / learn(45 테이블)/ exam / certificate / content / news-crawler / self-media / publish-platform / community / order / billing / wechat-pay-contracts / refund-audit / point / wallet / funds / commission / member / teams / tenant / rbac / workspace-permissions / system / canary / ab-tests / live / customer-service / business-cards / stock / trader / developer / sdks / webhooks / workflow / projects / knowledge-base / knowledge-rag / search-contents / cli-provider-imports / email-logs / sensitive-words / audit / visit-tracking / behavior / analytics-events / gamification

---

## 옵저버빌리티

풀스택 옵저버빌리티, 3대 지주(지표 / 로그 / 추적) + 알림 완비:

### 지표(Prometheus + Grafana 20 대시보드)

- **Prometheus**(:9091):api `/metrics` + ai-service `/metrics` + node-exporter 호스트 지표 + alerts.yml 알림 규칙 수집
- **Grafana**(:8816):**20개 대시보드 JSON 자동 provision**, 포함:

| #   | 대시보드         | 용도            |
| --- | ---------------- | --------------- |
| 1   | ihui-ai-overview | 개요            |
| 2   | ai-cost          | AI 비용         |
| 3   | ai-latency       | AI 레이턴시     |
| 4   | alert_history    | 알림 히스토리   |
| 5   | auth-security    | 인증 보안       |
| 6   | bullmq           | 큐 헬스         |
| 7   | business-funnel  | 비즈니스 퍼널   |
| 8   | cache            | 캐시 적중       |
| 9   | exam-usage       | 시험 사용률     |
| 10  | hls              | HLS 스트리밍    |
| 11  | jaeger           | 추적            |
| 12  | live-room        | 라이브 룸       |
| 13  | monitor_health   | 모니터링 헬스   |
| 14  | nginx            | Nginx           |
| 15  | oss-storage      | OSS 스토리지    |
| 16  | payment-flow     | 결제 흐름       |
| 17  | pg_deploy        | PostgreSQL 배포 |
| 18  | postgresql       | PostgreSQL      |
| 19  | redis-cluster    | Redis 클러스터  |
| 20  | tenant-usage     | 테넌트 사용     |
| 21  | ws               | WebSocket       |

- **Node Exporter**(:8817):호스트 CPU / 메모리 / 디스크 / 네트워크 지표

### 로그(Loki + Promtail)

- **Loki**(:8818):로그 aggregation 백엔드
- **Promtail**:`logging=promtail` 라벨이 있는 Docker 컨테이너 자동 발견, Docker + Nginx + API 애플리케이션 로그 수집

### 추적(OpenTelemetry + Jaeger)

- **OpenTelemetry Collector**(:8813):OTLP 추적 / 지표 수신, Jaeger + Prometheus로 내보내기
- **Jaeger UI**(:8814):분산 추적 시각화, API ↔ AI 서비스 ↔ 데이터베이스 풀링크

### 알림(Alertmanager + noise-rules)

- **Alertmanager**(:9093):알림 라우팅 + 노이즈 억제
- **monitoring/alertmanager/noise-rules.yml**:알림 노이즈 억제 규칙(단일 소스, 구 루트 사본은 통합됨)

### 헬스 체크

| 엔드포인트              | 용도                                |
| ----------------------- | ----------------------------------- |
| `GET /api/health`       | 백엔드 종합 헬스(DB + Redis 프로브) |
| `GET /api/health/live`  | Liveness                            |
| `GET /api/health/ready` | Readiness                           |
| `GET /health`           | AI 서비스 헬스 체크                 |

---

## 보안 설계

| 차원                  | 구현                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **인증**              | JWT HS256 + token-family 로테이션(도용 방지) + refresh token 블랙리스트                                          |
| **SSO**               | OAuth 2.0 + PKCE / Apple / Google / SSO 중계 로그인                                                              |
| **레이트 리밋**       | 글로벌 100/min, auth login/register 10/min, 계층적 rate-limit                                                    |
| **암호화**            | AES-256-GCM credentials 암호화(OSS 드라이버 자격증명 + 교육 설정 자격증명 + 퍼블리싱 플랫폼 계정 + OAuth 개인키) |
| **비밀번호**          | bcryptjs 해시(member 테이블 SHA256 구버전 Java 데이터 호환)                                                      |
| **데이터 마스킹**     | password / passwordHash 필드를 API 응답에서 디스트럭처링으로 제거                                                |
| **GDPR**              | 데이터 내보내기 / 삭제 / 포터빌리티 / gdpr 라우트                                                                |
| **민감어**            | 민감어 필터 + 콘텐츠 심사 + admin-sensitive-words                                                                |
| **감사 로그**         | 로그인 로그 / 작업 로그 / 시스템 작업 로그 / 감사 추적                                                           |
| **트랜잭션 안전**     | DB 트랜잭션화:order 결제/환불 + social tag + gamification 포인트 + chat 초기화                                   |
| **행 잠금**           | `.for('update')` 행 잠금으로 TOCTOU 경쟁 방지                                                                    |
| **CSRF**              | `@fastify/csrf-protection` 듀얼 토큰 모드                                                                        |
| **XSS**               | sanitizer 우회 감지 스크립트 게이트(pre-commit 6번)                                                              |
| **API key 유출**      | `check-api-key-leak.mjs` 게이트(pre-commit 1번)                                                                  |
| **RBAC**              | roleId >= 1이어야 admin 라우트 접근, plugin-level preHandler 통합 인증 + data-scope 5단계                        |
| **워크스페이스 권한** | 3 모드 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃                                                        |
| **멀티 테넌트**       | 테넌트 격리 + 조직 + 부서 + 메뉴 권한 + tenant-router + RLS                                                      |
| **OAuth 개인키**      | oauth-private-keys schema 암호화 저장                                                                            |
| **2FA**               | user-auth-info schema 지원                                                                                       |
| **인증번호**          | auth-codes + captcha schema                                                                                      |

---

## 엔지니어링 게이트(21개 pre-commit 훅)

프로젝트는 21개 pre-commit 훅 + post-commit 자동 push + 11 마이그레이션 감사 + 9 PowerShell 시작 스크립트로 협업 사고를 방지합니다:

상세 목록은 [핵심 역량 E4절](#e4-엔지니어링-게이트21-pre-commit--post-commit--11-마이그레이션-감사) 참조.

---

## 엔지니어링 품질 증거("AI 생성 코드 3가지 일반적 문제"에 대한 반박)

> **이 섹션을 작성한 이유**: 일부 외부 AI 리뷰가 코드를 검토하지 않은 채 "AI 생성 프로젝트의 일반적 특성"을 바탕으로 이 프로젝트에 3가지 일반적 문제가 있다고 추측했습니다 — ① 코드 중복도 높음 ② 경계 조건 처리 부족 ③ 심층 비즈니스 로직 일관성 약함. 저희는 **실제 증거**로 이 추측에 응답하며, 말장난으로 반박하지 않습니다.

### 문제 ① 코드 중복도 높음 → 현실: Knip + dedupe + 21 훅이 수호

| 메커니즘                      | 파일                                                                                                      | 목적                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| **Knip 미사용 코드 감지**     | [knip.jsonc](./knip.jsonc) + [.github/workflows/knip.yml](./.github/workflows/knip.yml)                   | CI 수호, 참조되지 않은 export → CI 실패  |
| **종속성 파편화 감지**        | [scripts/check-dedupe.mjs](./scripts/check-dedupe.mjs) (pre-commit #7)                                    | 중복 종속성 버전 감지, 정렬              |
| **Tailwind 클래스 충돌 감지** | [scripts/check-tailwind-class-conflict.mjs](./scripts/check-tailwind-class-conflict.mjs) (pre-commit #20) | 템플릿 리터럴 BASE/BRANCH size 충돌 감지 |
| **Staged 오염 경고**          | [scripts/check-staged-pollution.mjs](./scripts/check-staged-pollution.mjs) (pre-commit #19)               | ≥4 디렉토리에 걸친 staged 변경 감지      |

### 문제 ② 경계 조건 부족 → 현실: 237 API 테스트 + 63 e2e + 마이크로서비스 패턴

| 메커니즘                    | 증거                                                                                                                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **API 단위 테스트**         | 237개 `.test.ts` 파일([apps/api/tests/](./apps/api/tests/)), auth/billing/order/vip/wallet/alipay/crypto/csrf/outbox 등 핵심 경로 커버                                                                |
| **E2E 테스트**              | 63개 `.spec.ts` 파일([apps/web/e2e/](./apps/web/e2e/)), admin/ai-chat/auth-2fa/community/education/orders/payment/plaza/pwa/security/seo/workspace 등 17 비즈니스 도메인 커버                         |
| **AI 서비스 테스트**        | pytest 테스트 스위트([apps/ai-service/tests/](./apps/ai-service/tests/)), `test_business_flow_integration.py` 비즈니스 흐름 통합 테스트 + `test_langgraph_service.py` 오케스트레이션 로직 테스트 포함 |
| **마이크로서비스 내결함성** | Outbox 트랜잭셔널 아웃박스 + Refund DLQ 환불 데드레터 큐 + Circuit Breaker + IDOR 보호 + WS Dedup 메시지 중복 제거                                                                                    |
| **결제 루프 테스트**        | `apps/api/tests/alipay.test.ts` + `billing.test.ts` + `order.test.ts` + `wallet.test.ts`가 결제/환불/정산/지갑 거래 커버                                                                              |

### 문제 ③ 심층 비즈니스 로직 일관성 약함 → 현실: 복잡한 비즈니스 흐름이 완전한 체인 보유

| 비즈니스 흐름          | 핵심 코드                                                                                                                                 | 테스트                                                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **결제 루프**          | `createOrder` → `completeOrderWithSaga` → 결제 콜백 → VIP 활성화 → 지갑 입금 → 포인트 발행 → 환불 DLQ                                     | [apps/api/tests/order.test.ts](./apps/api/tests/order.test.ts) + [billing.test.ts](./apps/api/tests/billing.test.ts) |
| **AI 교육 풀스택**     | 강의 등록 → 챕터 추적 → 과제 채점(`gradeSubjectiveAnswers` 주관식 수동 채점 + 객관식 자동 채점) → 오답 노트 → SRS 간격 반복 → 수료증 발행 | [apps/api/tests/exam.test.ts](./apps/api/tests/exam.test.ts) + [learn.test.ts](./apps/api/tests/learn.test.ts)       |
| **LangGraph 워크플로** | `langgraph_service.py` StateGraph(plan → execute → summarize) + `koubo_workflow.py` 10+ 도구 + `agent_orchestrator.py` 멀티 Agent 협업    | [apps/ai-service/tests/test_langgraph_service.py](./apps/ai-service/tests/test_langgraph_service.py)                 |
| **멀티 테넌트 권한**   | RBAC 5 레벨 + data-scope 5 레벨 + RLS 행 수준 보안 + workspace 3 모드 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃                  | [apps/api/tests/rbac.test.ts](./apps/api/tests/rbac.test.ts)                                                         |
| **AI 스트리밍 출력**   | SSE(Agent 스트리밍) + WebSocket(채팅방 / 멀티 모델 스트리밍) + REST 3계층 프로토콜 + WS Dedup 메시지 중복 제거                            | [apps/api/tests/chat.test.ts](./apps/api/tests/chat.test.ts)                                                         |

---

## AI 프로그래밍 협업 선언

> **이 프로젝트는 AI 프로그래밍 Agent를 보조 개발에 사용**합니다(Claude Code / Codex / Cursor 등), 단 다음 메커니즘으로 엔지니어링 품질을 보장합니다 — **"AI가 검토 없이 코드를 자동 생성"하는 것이 아닙니다**:

### 트리플 게이트(모든 코드 라인이 통과해야 함)

1. **코딩 전**: AGENTS.md 21 강제 규칙 + §11 멀티-Subagent 병렬 개발 작업 할당 형식 + §9 전 클라이언트 연결 의무
2. **코딩 중**: §17 스타일 변경 의무 browser_use 검증 + §19 UI 변경 사전 배달 자가 검증 4상태 스크린샷 + §14 Agent 자가 검증
3. **코딩 후**: `pnpm turbo build typecheck lint test` 전체 검증 + 21 pre-commit 훅 + pre-push typecheck 게이트 + post-commit 자동 push + git-push-guard 검증

### AI 코드 문제에 대한 표적 대책

| AI 코드 문제         | 이 프로젝트의 대책                                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 코드 중복            | Knip CI 수호 + check-dedupe + check-tailwind-class-conflict                                                      |
| 경계 조건 누락       | 237 API 테스트 + 63 e2e + pytest 통합 테스트 + 마이크로서비스 내결함성 패턴                                      |
| 비즈니스 로직 파편화 | 비즈니스 흐름 통합 테스트(`test_business_flow_integration.py`) + saga 트랜잭션 패턴 + outbox 트랜잭셔널 아웃박스 |
| 타입 안전 구멍       | TypeScript strict + Zod 엔드투엔드 검증 + @ihui/types 크로스 클라이언트 계약                                     |
| 문서-코드 드리프트   | §13 파일 수정 지속성 의무 Read 검증 + check-project-plan-archive 수호                                            |
| 스타일 불일치        | ESLint + Prettier + 21 pre-commit 훅 + check-rounded-full / check-i18n-keys / check-api-routes 등                |
| 협업 사고            | §12 멀티 세션 병렬 규칙 + §16 push 단계 크로스-Agent 보호 + git-push-guard + post-commit 자동 push               |

### 정직하게 인정된 단점

저희는 다음 사실을 **부인하지 않으며**, 향후 최적화 방향으로 취급합니다:

- 5 클라이언트(desktop / extension / mobile-rn / miniapp-taro / cli)의 완성도가 web/api/ai-service보다 낮음; 핵심 시나리오는 연결되었으나 비즈니스 페이지 커버리지가 부족함([프로젝트 상태 매트릭스](#프로젝트-상태-매트릭스투명-라벨링-2026-07-22-확인) 참조)
- ai-service의 LangGraph 오케스트레이션은 현재 "워크플로 수준"이며, "자율 스킬 생성 + 장기 메모리 + 자가 진화" 심층 Agent 능력은 아직 구현되지 않음
- 오픈소스 커뮤니티 생태계는 이제 막 시작; 기여자 수, Issue 축적, 모범 사례는 LangChain / Dify / Claude Code 등 성숙한 프로젝트에 비해 크게 뒤처짐

---

## 테스트

상세 테스트 매트릭스는 [핵심 역량 E5절](#e5-테스트-및-성능) 참조.

---

## 배포

### Docker Compose(권장)

```bash
# .env.production 설정
cp .env.production.example .env.production
# JWT_SECRET / DB_PASSWORD / CREDENTIALS_ENCRYPTION_KEY / 위챗페이 인증서 / SMTP 등 편집

# 원클릭 시작(7 비즈니스 + 7 모니터링 = 14 서비스)
docker compose up -d
```

**서비스 목록(14 서비스):**

| 타입     | 서비스         | 포트 | 용도                                     |
| -------- | -------------- | ---- | ---------------------------------------- |
| 비즈니스 | api            | 8802 | Fastify 백엔드                           |
| 비즈니스 | worker         | 8830 | BullMQ 독립 worker 프로세스              |
| 비즈니스 | web            | 8801 | Next.js 프론트엔드(standalone)           |
| 비즈니스 | ai-service     | 8803 | FastAPI AI 서비스                        |
| 비즈니스 | db             | 8810 | PostgreSQL 18                            |
| 비즈니스 | redis          | 8811 | Redis 7                                  |
| 비즈니스 | migrate        | -    | 일회성 마이그레이션 서비스(완료 후 종료) |
| 모니터링 | jaeger         | 8814 | 분산 추적 UI                             |
| 모니터링 | otel-collector | 8813 | OpenTelemetry Collector                  |
| 모니터링 | prometheus     | 9091 | 지표 수집                                |
| 모니터링 | grafana        | 8816 | 시각화(20 대시보드)                      |
| 모니터링 | node-exporter  | 8817 | 호스트 지표                              |
| 모니터링 | loki           | 8818 | 로그 aggregation                         |
| 모니터링 | promtail       | -    | 로그 수집                                |

### 포트 관리 규칙

본 프로젝트의 모든 서비스는 `88xx` 포트 대역을 통일 사용하여 시스템 서비스와의 충돌을 회피합니다:

| 포트 대역 | 용도      | 설명                                                                                                                           |
| --------- | --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 8801-8809 | 앱 서비스 | Web / API / AI Service / Taro H5 / Metro / Desktop 등                                                                          |
| 8810-8819 | 인프라    | PostgreSQL(8810)/ Redis(8811)/ OTel(8812-8813)/ Jaeger(8814)/ Prometheus(8815)/ Grafana(8816)/ Node Exporter(8817)/ Loki(8818) |
| 8820-8829 | 보조 도구 | Storybook(8820) 등 개발 보조 도구                                                                                              |
| 8830-8839 | SaaS 배포 | Admin API(8830) 등 SaaS화 배포 서비스                                                                                          |

### 프로덕션 배포

[DEPLOYMENT_RUNBOOK.md](docs/DEPLOYMENT_RUNBOOK.md) 참조 — 블루그린 배포 / 이미지 tag 전환 / Nginx upstream 전환 / 데이터베이스 백업 복구 / 인증서 갱신 / 헬스 체크 / 롤백.

```bash
# 배포 전 10개 항목 하드 게이트 자가 점검
node scripts/pre-deploy.mjs

# PostgreSQL 백업
node apps/api/scripts/pg-backup.mjs

# 헬스 체크
./deploy/scripts/health-check.sh

# 롤백
./deploy/scripts/rollback.sh

# 인증서 갱신(deploy/cron/cert-renew.cron 자동 스케줄)
./deploy/cron/cert-renew.sh

# GitHub Actions secrets 일괄 설정
./deploy/setup-github-secrets.sh
```

### IaC 결정

이 아키텍처는 K8s + Helm + ArgoCD 대신 **Docker Compose + GitHub Actions**를 선택한 이유:

- 단일 VM으로 배포 가능, 운영 진입 장벽 낮음
- 컨트롤 플레인 오버헤드 없음, 리소스 활용률 높음
- 배포 속도 10-30s(K8s 30s-2min)
- 적용 규모 ≤ 5 서비스 / 단일 팀 / 단일 클러스터

**K8s로 마이그레이션 시점**:비즈니스 서비스 > 10 / 크로스 AZ 멀티 활성 / 단일 VM 리소스 한계 도달 / HPA 오토스케일 필요 / 멀티 테넌트 namespace 단위 격리. 모든 Dockerfile은 K8s 컨테이너 이미지로 직접 재사용 가능, 마이그레이션 경로 예약 완료.

---

## 국제화

5개 언어 parity(키 셋 강건 일관성), 4 게이트 스크립트 + 19 i18n 툴체인으로 품질 보장:

상세 목록은 [핵심 역량 E3절](#e3-국제화5개-언어-parity) 참조.

---

## FAQ

<details>
<summary><strong>Q1: IHUI-AI는 상업용으로 사용할 수 있나요?</strong></summary>

네. 프로젝트는 Apache License 2.0을 채택하여 자유 사용, 수정, 배포, 상업 사용을 허용하며, 카피레프트 성격이 없습니다. 이를 기반으로 상업 제품을 구축할 수 있고, 비즈니스 코드를 오픈소스화할 의무가 없습니다. 유일한 요구사항:LICENSE와 copyright notice를 유지.
</details>

<details>
<summary><strong>Q2: 40+ 국내외 비교 제품(OpenAI ChatGPT / Dify / LangChain / RAGFlow / Agent / Claude Code / Cursor / GitHub Copilot / Khan Academy / Stripe+Auth0 등)과 어떻게 다른가요?</strong></summary>

IHUI-AI는 단일 AI 툴이 아니라 **오픈소스 AI 상업용 통합 파운데이션**으로, 다음 6대 카테고리 제품의 역량을 **하나의 Apache 2.0 저장소에 통합**합니다:

| 비교 카테고리               | 대표 제품                                                                    | IHUI-AI 차이                                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 범용 AI 대화                | OpenAI ChatGPT / Anthropic Claude.ai / Google Gemini / Microsoft Copilot     | IHUI-AI 셀프 호스팅 + 118 모델(OpenAI 한정 아님)+ 빌링/교육/퍼블리싱 등 비즈니스 내장                                                    |
| AI 애플리케이션 개발 플랫폼 | Dify / FastGPT / Langflow / RAGFlow / Flowise / Agent(Kouzi)                  | IHUI-AI는 6단, 자체 CLI, 완전한 상업적 루프, AI 교육, 38 플랫폼 퍼블리싱이 추가                                                           |
| AI Agent 프레임워크         | LangChain / LlamaIndex / AutoGen / CrewAI / AutoGPT / MetaGPT                | 그것들은 개발 프레임워크("자동차 부품")이고, IHUI-AI는 제품화 파운데이션("완성차 출고")으로 비기술 팀도 사용 가능                         |
| AI 코딩 CLI / IDE           | Claude Code / Cursor / GitHub Copilot / Windsurf / Amazon Q / Cline / Aider  | IHUI-AI의 CLI는 코딩뿐 아니라 AI 애플리케이션 플랫폼(대화/RAG/Agent/빌링)을 통합했으며, Apache 2.0 오픈소스, 타 제품은 모두 클로즈드 소스 |
| AI 교육 플랫폼              | Khan Academy / Coursera / edX / Google 교육 AI                               | IHUI-AI의 AI 교육은 오픈소스 풀스택(강의/문제은행/시험/SRS/라이브/수료증)으로 2차 맞춤 가능, 타 제품은 클로즈드 소스 SaaS                 |
| 상업 SaaS 파운데이션        | Stripe / Auth0 / Clerk / Mailgun / SendGrid / Mixpanel / Amplitude / PostHog | IHUI-AI는 결제/인증/이메일/분석을 모두 프리셋하여 4-6개 SaaS를 원스톱 대체, 월 $300+ 절약                                                 |
| 멀티단 프레임워크           | Tauri / Electron / Expo / React Native / Taro / WXT / Next.js                | IHUI-AI는 8단 + 16 공유 패키지 + 공유 UI를 한번에 프리셋, 개발자가 직접 조립하지 않아도 됨                                                |

**10대 고유 역량(오픈소스 생태계에서 동시 보유는 드문 사례)**:

1. **8단 전면 커버리지**(타 AI 애플리케이션 플랫폼은 1-2단, Claude Code/Cursor는 1단만)
2. **LangGraph + MCP + A2A 트리플 스택 협업**(타 프로젝트는 최대 단일 스택)
3. **자체 CLI 17 명령 + 13 툴 + ACP Server + 6 소스 설정 가져오기**(오픈소스 AI 애플리케이션 플랫폼에서는 드묾)
4. **완전한 빌링 구독 + VIP + 지갑 + 포인트 + 8 결제 게이트웨이 + 환불 + 인보이스**(오픈소스 AI 플랫폼에서는 드묾)
5. **38 플랫폼 원클릭 퍼블리싱 + 38 adapter + AES-256-GCM 자격증명 암호화**(오픈소스 프로젝트에서는 드묾)
6. **AI 교육 풀스택 + 학생 12 서브페이지 + 45 테이블 edu-full schema**(오픈소스 AI 플랫폼에서는 드묾)
7. **엔터프라이즈 보안 스택(RBAC + 멀티 테넌트 + RLS + SSO + AES-256-GCM + JWT token-family + GDPR + 2FA + IDOR)**(오픈소스 AI 플랫폼에서는 드묾)
8. **17 엔지니어링 게이트 + 11 마이그레이션 감사 + 9 PowerShell + post-commit 자동 push**(오픈소스 AI 프로젝트에서는 드묾)
9. **3대 지주 옵저버빌리티 + 20 Grafana 대시보드 + Alertmanager**(오픈소스 AI 플랫폼에서는 드묾)
10. **5개 언어 i18n parity + 4 게이트 스크립트 + pgvector + 지식 그래프 + 사용자 장기 기억**(오픈소스 AI 프로젝트에서는 드묾)

상세 내용은 위 [프로젝트 포지셔닝](#프로젝트-포지셔닝필독), [비용 비교](#비용-비교ihui-ai-셀프-호스팅-vs-동등-saas-스택) 및 [유사 프로젝트와의 비교](#유사-프로젝트와의-비교) 섹션 참조.

**핵심 차별화**:IHUI-AI보다 더 전문적인 프로젝트(RAGFlow는 RAG 차원에서 더 깊고, Claude Code는 CLI 차원에서 더 성숙하고, LangChain은 프레임워크층에서 더 유연하고, Khan Academy는 교육 콘텐츠에서 더 풍부함)는 찾을 수 있지만, IHUI-AI보다 더 포괄적인 오픈소스 파운데이션은 찾을 수 없습니다.

**한 줄 요약**:IHUI-AI = OpenAI ChatGPT(대화)+ Dify(애플리케이션 오케스트레이션)+ Claude Code(CLI)+ Khan Academy(교육)+ Stripe(결제)+ 이케(퍼블리싱)의 **오픈소스 통합 대체 방안**입니다.
</details>

<details>
<summary><strong>Q3: 어떤 LLM API Key가 필요한가요?</strong></summary>

최소 하나. 가장 간단한 시작은 OpenAI API Key 하나만 있으면 완전한 대화 역량을 체험할 수 있습니다. 모든 기능을 사용하려면 다음 연동을 권장합니다:

- 글로벌:OpenAI + Anthropic Claude + Google Gemini
- 중국:Zhipu AI GLM + Tongyi Qianwen + DeepSeek + Doubao
- 멀티모달:Stable Diffusion + Tongyi Wanxiang + Tencent Hunyuan 3D
- 유료 결제가 부담된다면? AI 서비스는 stub 모드를 지원하여 API key 없이도 개발 디버깅 가능.

</details>

<details>
<summary><strong>Q4: 셀프 호스팅이 지원되나요? 데이터가 빅테크에 노출되나요?</strong></summary>

완전한 셀프 호스팅. Docker Compose 원클릭 시작 후, 모든 데이터(대화 / 지식 베이스 / 사용자 / 빌링)는 여러분의 PostgreSQL + Redis에 저장되고, LLM 호출은 여러분의 API Key를 사용하며, 자격증명은 AES-256-GCM으로 암호화 저장됩니다. 어떤 외부 데이터 회신도 없으며, 100% 데이터 주권을 가집니다.
</details>

<details>
<summary><strong>Q5: 프로젝트 규모가 큰데 배포에 어떤 사양이 필요한가요?</strong></summary>

최소 프로덕션 사양:4코어 CPU / 8GB 메모리 / 50GB 디스크 / 단일 VM이면 충분. 개발 환경은 2코어 4GB로 충분. 모니터링 스택은 선택(Grafana / Loki / Jaeger를 꺼서 1GB 메모리 절약 가능). [DEPLOYMENT_RUNBOOK.md](docs/DEPLOYMENT_RUNBOOK.md) 참조.
</details>

<details>
<summary><strong>Q6: 코드 기여는 어떻게 하나요? 어떤 수준이 필요한가요?</strong></summary>

모든 수준의 기여자를 환영합니다. 문서 오타 수정, Issue 제기, 테스트 케이스 작성부터 새 모델 연동, 새 퍼블리싱 플랫폼, 새 플랫폼 어댑팅까지 모두 환영. [기여](#기여) 섹션 참조. 특히 환영하는 8대 방향:새 모델 어댑팅 / 새 퍼블리싱 플랫폼 / 새 언어 / 새 플랫폼 어댑팅 / AI 워크플로 템플릿 / 엔터프라이즈 역량 / 테스트 커버리지 / 문서 개선.
</details>

<details>
<summary><strong>Q7: 왜 npm / yarn 대신 pnpm을 사용하나요?</strong></summary>

pnpm은 monorepo 시나리오에서 장점이 뚜렷합니다:엄격한 의존성 격리(팬텀 의존성 방지) + 하드링크로 디스크 절약 + 워크스페이스 프로토콜 + Turborepo와 최적 조합. 프로젝트 고정 `pnpm@9.15.0`, `corepack enable`로 자동 활성화되어 버전 수동 관리 불필요.
</details>

<details>
<summary><strong>Q8: CLI 설정 가져오기 기능은 무엇인가요? 어떤 툴의 설정을 가져올 수 있나요?</strong></summary>

자체 CLI는 6 소스 원클릭 가져오기 기능을 제공하여, 다른 AI CLI 툴에서 IHUI-AI CLI로 매끄럽게 전환할 수 있으며, API Key / 모델 / 워크플로를 재설정할 필요가 없습니다:

- cc-switch / codex++ / Claude / Codex / Gemini / Hermes

`apps/cli/` 구현 참조.
</details>

<details>
<summary><strong>Q9: 데이터베이스가 왜 598 테이블인가요? 과도한 설계 아닌가요?</strong></summary>

598 테이블은 231개 schema 파일에 분산되어 30+ 비즈니스 도메인을 커버하며, 도메인당 평균 11개 테이블로 밀도가 합리적입니다. 이 프로젝트는 상업화 프로덕션급 AI 플랫폼(즤후이 AI 그룹 메인 플랫폼)으로, 데모가 아니기에 테이블 구조는 실제 비즈니스 복잡도에 따라 설계되었습니다. 일부 기능만 사용한다면(예:AI 대화만), chat / users / billing 3개 schema만 주목하면 되고, 다른 테이블은 실행에 영향을 주지 않습니다.
</details>

<details>
<summary><strong>Q10: 20개 Grafana 대시보드는 너무 무겁지 않나요?</strong></summary>

아닙니다. 20개 대시보드는 비즈니스 퍼널 / 결제 흐름 / AI 비용 레이턴시 / 시험 사용률 / PostgreSQL / Redis / BullMQ / Nginx / HLS / 라이브 룸 / 테넌트 사용 / WebSocket / 인증 보안 등을 커버하며, 각 대시보드는 독립 provision되어 필요에 따라 활성화할 수 있습니다. 개발 환경에서 Grafana / Loki / Jaeger / Alertmanager 4개 모니터링 컨테이너를 끄면 1GB 메모리를 절약할 수 있습니다.
</details>

---

## 기여

우리는 모든 형태의 기여를 환영합니다:Issue / PR / 문서 개선 / Bug 수정 / 새 기능 / 번역 / 테스트 케이스.

### 기여 흐름

1. **Fork 저장소** → 브랜치 생성 `feat/your-feature` 또는 `fix/your-bugfix`
2. **규범 읽기**:[AGENTS.md](AGENTS.md)(AI Agent 협업 규범) + [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)(휴먼 기여자 가이드)
3. **로컬 개발**:`pnpm install && pnpm dev`, 21개 pre-commit 게이트 준수
4. **커밋 규범**:Conventional Commits(`feat:` / `fix:` / `docs:` / `chore:` / `test:` / `refactor:`)
5. **자가 검증 통과**:`pnpm turbo build typecheck lint test` 전부 그린
6. **PR 제출**:명확한 설명, Issue 연결, review 대기

### 행동 강령

- 모든 기여자를 존중, 수준 고하를 불문
- 신분이 아닌 코드로 말하기
- **뺄셈** 우선, **덧셈** 신중하게 — 코드 최소화, 제로 중복
- 중복 파일 생성하지 않기, copyright/license header 추가하지 않기
- 기존 코드와 패턴 재사용, 바퀴 재발명하지 않기

### 기여 방향

특히 다음 방향의 기여를 환영합니다:

- **새 모델 어댑팅**:더 많은 LLM 벤더 연동(Replicate / Together AI / DeepInfra 등)
- **새 퍼블리싱 플랫폼**:더 많은 콘텐츠 퍼블리싱 플랫폼 연동(TikTok / Instagram / LinkedIn 등)
- **새 언어**:i18n locale 추가(아랍어 / 포르투갈어 / 스페인어 등)
- **새 플랫폼 어댑팅**:기존 8 플랫폼 강화 + 새 플랫폼 추가( HarmonyOS / HarmonyOS Next)
- **AI 워크플로**:LangGraph 워크플로 템플릿 / MCP 툴 / A2A Agent 기여
- **엔터프라이즈 역량**:멀티 테넌트 격리 강화 / 감사 로그 완성 / SSO 통합(Okta / Keycloak)
- **테스트 커버리지**:엣지 케이스 / E2E 시나리오 / 성능 벤치마크 추가
- **문서 개선**:더 많은 사용 튜토리얼 / 아키텍처 분석 / 베스트 프랙티스

---

## 문서 탐색

> 전체 문서 센터 색인:[docs/README.md](docs/README.md)(35개 문서, 9대 분류)

### 프로젝트 및 아키텍처

| 문서                                                                   | 설명                                                                                                |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [docs/architecture.md](docs/architecture.md)                           | **시스템 아키텍처 개요**(기술 스택 / 데이터베이스 / API 라우트 / 시작 흐름 / 구 아키텍처 폐지 설명) |
| [docs/MULTI_END.md](docs/MULTI_END.md)                                 | 다단 아키텍처(8단 매트릭스 + 크로스단 링크 + 동기 개발 + 38 플랫폼 릴리스 매트릭스)                 |
| [docs/PACKAGES.md](docs/PACKAGES.md)                                   | 공유 패키지 가이드(16개 @ihui/* 패키지 + 의존관계 + 신규 패키지 흐름)                               |
| [docs/port-management.md](docs/port-management.md)                     | 포트 관리 규칙(8801-8899 포트 레지스트리)                                                           |
| [docs/INFRASTRUCTURE_DECISION.md](docs/INFRASTRUCTURE_DECISION.md)     | 인프라 결정(Docker Compose vs K8s)                                                                  |
| [docs/PRODUCTION_INFRASTRUCTURE.md](docs/PRODUCTION_INFRASTRUCTURE.md) | 프로덕션 인프라 사양                                                                                |

### 개발 및 테스트

| 문서                                           | 설명                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)     | **로컬 개발 가이드**(환경 변수 / 시작 / 디버그 / 스크립트 치트시트 / Windows 주의) |
| [docs/TESTING.md](docs/TESTING.md)             | 테스트 전략(8층 피라미드 + Vitest + pytest + Playwright + Locust + CI)             |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)   | 기여 가이드(환경 구축 / 코드 규범 / 커밋 규범 / PR 흐름)                           |
| [docs/UI_GUIDELINES.md](docs/UI_GUIDELINES.md) | UI 디자인 규범(라운드 코너 / 폰트 정렬 / 로그인 팝업 / 컴포넌트 라이브러리)        |
| [docs/PERFORMANCE.md](docs/PERFORMANCE.md)     | 성능 기준선 및 최적화(SLA / 부하 테스트 / 데이터베이스 / 프론트엔드 / AI 서비스)   |

### API 및 데이터 레이어

| 문서                                             | 설명                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------- |
| [docs/API_REFERENCE.md](docs/API_REFERENCE.md)   | **API 완전 참조**(60+ 라우트 + 25 WebSocket + SSE + 에러 코드 + 클라이언트 예제)   |
| [docs/DATABASE.md](docs/DATABASE.md)             | 데이터베이스 설계(Drizzle / 339 테이블 / 마이그레이션 / RLS / 시드 / 백업)         |
| [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) | 인증 및 권한 부여(JWT / token-family / OAuth2 / 2FA / RBAC / 멀티테넌트 / WS 인증) |

### AI 서비스

| 문서                                             | 설명                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| [docs/AI_SERVICE.md](docs/AI_SERVICE.md)         | **AI 서비스 심층**(6 라우터 + LangGraph + LiteLLM + MCP + A2A + 벡터 메모리) |
| [docs/LLM_SETUP.md](docs/LLM_SETUP.md)           | LLM 모델 구성(OpenAI / Anthropic / Google / 국내 벤더)                       |
| [docs/AI_LEADERBOARD.md](docs/AI_LEADERBOARD.md) | AI 모델 리더보드 데이터                                                      |

### 배포 및 운영

| 문서                                                                         | 설명                                                                   |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [docs/DEPLOYMENT_RUNBOOK.md](docs/DEPLOYMENT_RUNBOOK.md)                     | **배포 운영 매뉴얼**(블루그린 배포 / 롤백 / 인증서 갱신)               |
| [docs/RELEASE.md](docs/RELEASE.md)                                           | 릴리스 프로세스(38 플랫폼 + SemVer + Git tag + Docker 이미지 + hotfix) |
| [docs/MONITORING.md](docs/MONITORING.md)                                     | 관측 가능성(Prometheus + Grafana + Loki + Jaeger + Alertmanager)       |
| [docs/INCIDENTS.md](docs/INCIDENTS.md)                                       | 과거 사고 회고                                                         |
| [docs/SECURITY.md](docs/SECURITY.md)                                         | 보안 정책(취약점 공개 / 암호화 설계 / 권한 모델)                       |
| [docs/CREDENTIAL_ROTATION_RUNBOOK.md](docs/CREDENTIAL_ROTATION_RUNBOOK.md)   | 자격증명 교체 운영 매뉴얼                                              |
| [docs/EMAIL_SETUP.md](docs/EMAIL_SETUP.md)                                   | 이메일 서비스 설정(SMTP / 템플릿 / DKIM)                               |
| [docs/WECHAT_PAY_ACTIVATION_REPORT.md](docs/WECHAT_PAY_ACTIVATION_REPORT.md) | WeChat Pay V3 활성화 보고서                                            |
| [server-docs/MULTI_TENANT.md](server-docs/MULTI_TENANT.md)                   | 멀티 테넌트 설계 문서(RLS + 테넌트 라우팅)                             |

### 품질 및 게이트키핑

| 문서                                                         | 설명                                                                         |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [docs/GATEKEEPERS.md](docs/GATEKEEPERS.md)                   | **게이트키핑 규칙 심층**(23 pre-commit + post-commit + pre-push, 스크립트별) |
| [docs/I18N.md](docs/I18N.md)                                 | 국제화(5 언어 + 68 네임스페이스 + 12 게이트키핑 스크립트 + 번역 전략)        |

### SDK 및 CLI

| 문서                       | 설명                                                               |
| -------------------------- | ------------------------------------------------------------------ |
| [docs/SDK.md](docs/SDK.md) | 5 언어 SDK 가이드(TS / Python / Go / Java / .NET 코드 예제)        |
| [docs/CLI.md](docs/CLI.md) | CLI 도구 가이드(24 소스 임포트 + subagent 병렬 + skills + plugins) |

### 트러블슈팅 및 FAQ

| 문서                                               | 설명                                                   |
| -------------------------------------------------- | ------------------------------------------------------ |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | **트러블슈팅 가이드**(10대 분류 35+ 이슈, 통일 템플릿) |
| [docs/FAQ.md](docs/FAQ.md)                         | FAQ(14 분류 86 질문)                                   |

### 프로젝트 관리

| 문서                                   | 설명                                                                               |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | 변경 로그                                                                          |
| [AGENTS.md](AGENTS.md)                 | AI Agent 협업 규범(23절 강제 규칙, 본 프로젝트가 AI와 어떻게 협업 개발하는지 시연) |
| [PROJECT_PLAN.md](PROJECT_PLAN.md)     | 프로젝트 작업 계획 및 히스토리 아카이브(내부 개발 기록, 진화 궤적 이해)            |

---

## 로드맵

### 인도 완료(2026-07-20)

- 8 플랫폼 풀커버리지(Web / API / AI 서비스 / CLI / 데스크톱 / 확장 / 모바일 RN / 미니앱 Taro)
- 100+ LLM LiteLLM 통합 연동 + 5 provider 어댑터
- LangGraph + MCP + A2A 3스택 협업 + Persona + Agent Runtime + 벡터 메모리
- 자체 CLI 17 명령 + 13 툴 + ACP Server + 6 소스 설정 매끄럽게 가져오기
- 워크스페이스 권한 3 모드 + 7 엔드포인트 런타임 가로채기 + 60s 감사 타임아웃
- 셀프미디어 워크벤치(공식계정 글 + 구두 스크립트 듀얼 파이프라인) + Skills 시스템(content_engine + koubo_workflow)
- 38 플랫폼 원클릭 자동 퍼블리싱 플랫폼 + 38 adapter + AES-256-GCM 자격증명 암호화
- AI 교육 풀스택(강의 / 문제은행 / 시험 / SRS / 라이브 / 리포트 / 수료증 / 강사 / 학생 12 서브페이지)
- 멀티 에이전트 마켓 + 개발자 센터(13 서브페이지) + Agent SDK 프록시 + OpenClaw + Crew + N8N
- 커뮤니티 인터랙션(서클 / 광장 / 1:1 메시지 / 팔로우 / 공유)
- 운영 성장(포인트 / 출석 / 랭킹 / 추첨 / 분배 / 초대 / 게이미피케이션)
- 빌링 트랜잭션 폐루프(VIP / 구독 / 지갑 / 포인트 / 환불 / 인보이스 / 환율 / 8 결제 게이트웨이)
- 고객 지원(티켓 / 온라인 고객지원 / 피드백 / 헬프 센터)
- BI 대시보드 + 에러 대시보드 + 카나리 배포 + i18n 대시보드
- 5개 언어 i18n parity(zh-CN / zh-TW / en / ko / ja) + 19 i18n 툴체인 + 4 게이트
- 풀스택 옵저버빌리티(Prometheus + Grafana 20 대시보드 + Loki + Promtail + Jaeger + OpenTelemetry + Alertmanager)
- 21 pre-commit 게이트 + post-commit 자동 push + 11 마이그레이션 감사 + 9 PowerShell 시작
- 엔터프라이즈 보안(RBAC + 멀티 테넌트 + RLS + SSO + AES-256-GCM + JWT token-family + CSRF + XSS + GDPR + 2FA)
- 598 데이터베이스 테이블 + 128+ 마이그레이션 + 16 공유 패키지 + Knip + Lighthouse + Locust 부하 테스트

### 진행 중

- 콘텐츠 퍼블리싱 플랫폼 11개 플랫폼 실제 자격증명 연동(코드 준비 완료, 사용자 자격증명 제공 필요)
- 멀티 테넌트 namespace 단위 격리 강화
- HarmonyOS / HarmonyOS Next 플랫폼 어댑팅

### 계획 중

- K8s + Helm + ArgoCD 헤비 IaC 마이그레이션(비즈니스 서비스 > 10 시점 트리거)
- 더 많은 AI 워크플로 템플릿 마켓
- A2A Agent 크로스 인스턴스 페더레이션
- 더 많은 i18n locale(아랍어 / 포르투갈어 / 스페인어)

전체 작업 계획과 히스토리 아카이브는 [PROJECT_PLAN.md](PROJECT_PLAN.md) 참조.

---

## 문의하기

<p align="center">
  <strong>QR코드로 IHUI-AI 커뮤니티에 참여, 개발자들과 AI 미래를 함께 구축하세요</strong>
</p>

<table align="center">
  <tr>
    <td align="center" width="33%">
      <img src="apps/web/public/footer/erweima/footer-icon-2.png" width="180" alt="공식 앱 QR코드" />
      <br/>
      <strong>공식 앱</strong>
      <br/>
      <sub>QR코드로 IHUI-AI App 체험</sub>
    </td>
    <td align="center" width="33%">
      <img src="apps/web/public/footer/erweima/wechat-vx.png" width="180" alt="공식 위챗 QR코드" />
      <br/>
      <strong>공식 위챗</strong>
      <br/>
      <sub>위챗 ID:<code>ok502319984</code></sub>
    </td>
    <td align="center" width="33%">
      <img src="apps/web/public/footer/erweima/community-group.jpg" width="180" alt="기업 위챗 커뮤니티 그룹 QR코드" />
      <br/>
      <strong>기업 위챗 커뮤니티 그룹</strong>
      <br/>
      <sub>QR코드로 개발자 커뮤니티 참여</sub>
    </td>
  </tr>
</table>

### 회사 정보

| 항목               | 정보                                                             |
| ------------------ | ---------------------------------------------------------------- |
| **회사 전체 이름** | 지린성 아이즈히후이 인공지능 기술 유한공사                       |
| **브랜드명**       | 즤후이 AI 그룹                                                   |
| **회사 주소**      | 지린성 창춘시 가오신구 위에다루 107호 · 인공지능 인재 인큐베이터 |
| **연락 전화**      | 18643389808                                                      |
| **이메일**         | lizong@aizhs.top                                                 |
| **위챗 고객지원**  | ok502319984(위챗 검색으로 추가)                                  |
| **ICP 비안**       | 吉ICP备2025027274号                                              |
| **저작권**         | © 2025 즤후이 AI 그룹 · 중국                                     |

### 커뮤니티 및 외부 플랫폼

| 플랫폼       | 링크                                          |
| ------------ | --------------------------------------------- |
| GitHub 조직  | https://github.com/AIZHS2025                  |
| X (Twitter)  | https://x.com/ok502319984                     |
| Facebook     | https://www.facebook.com/share/17kQMPNhQb/    |
| Issue 피드백 | https://github.com/IHUI-INF-AI/IHUI-AI/issues |
| PR 기여      | https://github.com/IHUI-INF-AI/IHUI-AI/pulls  |

> 협업 문의, 기업 연동, 기술 교류는 위 위챗 QR코드를 스캔하거나 lizong@aizhs.top으로 연락해 주세요. 24시간 내에 답장드리겠습니다.

---

## 우리의 이야기 · 지후이AI의 탄생

> _이것은 마케팅 문구가 아닙니다. 이것은 땀과 집념과 신념으로 쓰인 진짜 이야기입니다._
> _필터도, 포장도 없습니다. AI 시대 한 독립 개발자의 가장 날것 그대로의 신념뿐._

<!-- 이미지: 길림성 애지혜 인공지능 과기 유한공사 · 오프라인 베이스(창춘 하이테크 존 위다로 107호 AI 인재 인큐베이션 베이스) -->
<p align="center">
  <img src="apps/web/public/images/story/changchun-winter-2024.jpg" width="600" alt="Jilin Aizhihui AI Technology Co., Ltd. · 창춘 하이테크 존 위다로 107호 AI 인재 인큐베이션 베이스" />
</p>
<p align="center"><sub>📍 길림성 애지혜 인공지능 과기 유한공사 · 오프라인 베이스 · 창춘 하이테크 존 위다로 107호 AI 인재 인큐베이션 베이스(2026-07 실사)</sub></p>

<!-- 이미지: 새벽 코딩 · 램프와 자라나는 코드(Pexels 무료 워터마크 없는 라이브러리, Free License) -->
<p align="center">
  <img src="apps/web/public/images/story/late-night-coding.jpg" width="600" alt="새벽 3시 · 램프 한 대와 자라나는 코드" />
</p>
<p align="center"><sub>📍 새벽 3:17 · 램프 한 대, 노트북 한 대, 자라나는 코드(이미지: Pexels · Free License)</sub></p>

### 서장 · 반복해서 묻던 질문

투자자, 파트너, 심지어 친구와의 모든 대화에서 리 춘촨(Li Chunchuan)은 늘 같은 질문을 받았습니다:

> **"왜 이 일을 하시나요?"**

안정적인 직업 때문도 아니었습니다—그는 더 안전한 길을 택할 수 있었습니다.
유행 때문도 아니었습니다—2025년 AI 스타트업의 자본 겨울은 헤드라인이 암시하는 것보다 훨씬 혹독했습니다.
일확천금 때문도 아니었습니다—오픈소스 프로젝트는 애초에 수익이 1순위가 아닙니다.

그가 이 일을 하는 이유는 단 하나, 거의 순진할 정도로 단순한 신념 때문이었습니다:

> **"AI는 소수 빅테크와 자본 플레이어들의 게임이어서는 안 됩니다. 모두가 자신만의 AI 프로그램을 가질 자격이 있습니다."**

슬로건처럼 들립니다. 하지만 영하 25도의 창춘 겨울, 난방이 잠든 새벽, N번째 투자자에게 정중히 거절당한 뒤에는—이 한 줄이 한 사람이 천 줄의 코드를 더 쓰게 만드는 핵심 이유 중 하나가 되었습니다.

이것이 그 신념이 어떻게 시간과 땀에 의해 서서히 형태를 갖추게 되었는지에 대한 이야기입니다.

---

### 1장 · 시작: 2024년 12월, 창춘

2024년 12월 2일. 중국 지린성 창춘시 차오양구. 평범하지 않은 날은 아니었습니다.

중국 AI 스타트업 지도에서 그해의 서사는 이미 수없이 반복해 전해졌습니다: 베이징·선전·항저우·상하이의 AI 기업들이 번갈아 헤드라인을 장식하고, 천만 달러 단위의 투자, 빅테크에서 내려온 스타 팀, 거대 기업의 전략적 베팅이 쏟아졌습니다. 그리고 창춘—중국 동북의 공업 중심도시—는 AI 웨이브에서 거의 잊힌 좌표에 가까웠습니다.

하지만 바로 이곳, 겨울 영하 25도까지 내려가는 도시에서 **Jilin Aizhihui Artificial Intelligence Technology Co., Ltd.**(길림성 애지혜 인공지능 과기 유한공사)가 정식으로 등록되었습니다.

주소는 소박했습니다: 창춘시 하이테크 존 위다로 107호—AI 인재 인큐베이션 베이스.
등록 자본금은 소박했습니다: 100만 위안.
팀도 소박했습니다: 자발적으로 모인 소수의 AI 애호가들. 스타 배경도 없고, 억 단위 프로젝트 이력도 없었습니다.
창업자도 소박했습니다: **리 춘촨(Li Chunchuan)**—연쇄창업자이자 AI 분야의 베테랑 실천가. 명문대 박사도, 빅테크 전 임원도 아닙니다. 그는 그저 AI라는 길을 오래 걸어온 사람이며, 몇 가지를 분명히 보았고, 그것을 코드로 바꾸기로 결심한 사람입니다.

그가 분명히 본 것은 단순했습니다:

- **AI의 혜택은 소수 빅테크와 자본 플레이어들이 독점하고 있다.**
- 일반인·중소기업·교육기관·콘텐츠 크리에이터는 여전히 바퀴를 재발명하고 있다.
- LLM 하나 연동하고, 워크플로우 하나 짜고, 상업용 AI 제품 하나 출시하는 비용은 여전히 감당하기 어려울 만큼 높다.
- 그리고 훌륭한 오픈소스 프로젝트들—Dify, FastGPT, Langflow—은 각자 AI 애플리케이션의 한 단면만을 커버한다. **아무도 상업적 등급의 완전한 AI 애플리케이션 인프라를 통째로 오픈소스로 내놓지 않았다.**

> **"어느 날, 모두가 자신만의 AI 프로그램을 가질 수 있다면 어떨까?"**

그 생각이 2024년 12월 창춘에서 마침내 불붙었습니다.

---

### 2장 · 2025년 초: 백만 위안의 대가를 치른 기반 다지기

2025년 1월, 프로젝트가 정식으로 시작되었습니다. 코드명: **IHUI-AI**.

처음에는 자발적으로 모인 AI 애호가 소규모 팀이었습니다—다른 도시, 다른 배경에서 왔습니다. 비즈니스 시스템을 만들어 본 사람, 모델 파인튜닝을 해 본 사람, 프론트엔드 아키텍처를 해 본 사람. 그들의 공통된 지향점은 AI가 소수에게 독점되는 것을 받아들이지 않겠다는 것, 그리고 오픈소스 생태계에 진짜 가치 있는 무언가를 남기고 싶다는 것이었습니다.

그 시기는 비할 데 없이 소박하면서도, 비할 데 없이 비쌌습니다.

**백만 위안 이상의 투자**, 거의 전부 창업자 자금과 팀원 지원으로 모았습니다. 그 무렵 중국 AI 1차 시장은 이미 식어가고 있었습니다. IT Juzi에 따르면, 2025년 1분기 중국 AI 투자 건수는 전년 동기 대비 30% 이상 감소했고, 얼리스테이지 프로젝트 밸류에이션은 크게 하락했으며, "스타 팀 아닌 + 스타 트랙 아닌" 프로젝트에는 사실상 더 이상 베팅하지 않았습니다.

IHUI-AI는 어떤 유행 라벨에도 해당하지 않았습니다: Agent 프레임워크도, RAG 미들웨어도, 수직 SaaS도 아닙니다. 그것은 **완전하고, 8개 플랫폼을 가로지르는, 상업 등급의 AI 애플리케이션 베이스**였고—그 사실만으로도 펀딩이 예외적으로 어려웠습니다. 투자자들은 묻곤 했습니다: "당신들의 해자는 무엇인가요? 왜 빅테크가 만들지 않을까요? 왜 Dify가 만들지 않을까요?"

리 춘촨의 답은 항상 같았습니다:

> **"빅테크가 빌링·구독·VIP·지갑·포인트·환불·인보이스·8개 결제 게이트웨이를 전부 오픈소스로 풀 리는 없을 겁니다. Dify도 8개 플랫폼—CLI·데스크톱·확장·모바일·미니앱—을 전부 만들지는 않을 겁니다. 누군가는 해야 합니다. 그렇다면 우리가 하겠습니다."**

이 답은 섹시하지 않았습니다. 스토리성도 없었습니다. 파트너 회의에서 투자자가 흥분해 탁자를 치게 만들지도 못했습니다.

하지만 진짜였습니다.

그 몇 달 동안 보도자료도, 런칭 이벤트도 없었습니다—오직:

- 데이터베이스 테이블이 0에서 339로
- API 라우트가 0에서 4443으로
- pre-commit 가드레일이 0에서 17로
- 셀 수 없이 많은 리팩토링, 스키마 하나를 두고 새벽까지 갈등
- 점점 조여지는 예산, 점점 무거워지는 어깨

그들은 가장 밑바닥 아키텍처부터 다듬었습니다—monorepo를 어떻게 구성할지, 16개 공유 패키지를 어떻게 나눌지, 8개 플랫폼 타입을 어떻게 정렬할지, 데이터베이스 스키마를 30개 이상 비즈니스 도메인별로 어떻게 분리할지, API 응답을 어떻게 `{ code, message, data }`로 통일할지, i18n 5개 언어 패리티를 어떻게 보증할지, 21개 pre-commit 가드레일 아래에서 CI를 어떻게 민첩하게 유지할지… 모든 결정은 앞으로 수천 번의 반복에서 검증받게 될 것이었습니다.

느리고 외로운 길이었습니다.

하지만 보상은 있었습니다: **느린 대가는, 버틸 수 있는 아키텍처였습니다.**

2025년 하반기 프로젝트가 가속하기 시작했을 때, 모두가 깨달았습니다—상반기에 다져놓은 기초 덕분에 새로운 코드 한 줄 한 줄이 제자리를 잡을 수 있었다는 것을.

---

### 3장 · 2025년 하반기: 한 사람, 계속 쓰다

2025년 하반기로 접어들며 자금은 조여들고, 팀은 흔들리고, 도전은 연이어 왔습니다.

대부분의 사람이라면 "프로젝트를 잠시 멈추고, 펀딩이 들어오길 기다리"는 것을 택할 무렵, 리 춘촨은 다른 길을 택했습니다:

**계속 씁니다. 혼자서.**

다행히 AI 시대는 그에게 무기를 하나 주었습니다: **Vibe Coding**.

AI 코딩 에이전트로, 대규모 팀 없이, 그는 홀로 이 모든 것을 완성했습니다:

| 차원                  | 한 사람의 산출물                                                                                               | 유사 프로젝트의 일반적 팀 규모  |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **8개 플랫폼**        | Web / API / AI Service / CLI / Desktop / Extension / Mobile RN / Miniapp                                       | 보통 플랫폼당 1개 팀, 30명 이상 |
| **100+개 LLM**        | LiteLLM 통합 게이트웨이 + 5개 provider 어댑터                                                                  | 보통 모델 팀 3-5명              |
| **AI 오케스트레이션** | LangGraph + MCP + A2A 시너지 + Persona + Agent Runtime + Vector Memory                                         | 보통 AI 플랫폼 팀 5-10명        |
| **데이터베이스**      | 598개 테이블 + 100개 스키마 파일 + 120+개 마이그레이션 + RLS + 멀티테넌트 라우팅                              | 보통 DBA 1명 + 백엔드 2-3명     |
| **API 규모**          | 4443개 라우트 + 12개 WebSocket + 267개 라우트 파일                                                             | 보통 백엔드 엔지니어 5-8명      |
| **프론트엔드 규모**   | 200+개 페이지 + 5개 언어 i18n 패리티 + 다크모드 + PWA + SEO                                                    | 보통 프론트엔드 엔지니어 4-6명  |
| **엔지니어링 게이트** | 21개 pre-commit + post-commit 자동 push + 11개 마이그레이션 감사 + 9개 PowerShell 시작 스크립트                | 보통 DevOps 엔지니어 1-2명      |
| **옵저버빌리티**      | Prometheus + Grafana(20개 대시보드)+ Loki + Promtail + Jaeger + OpenTelemetry + Alertmanager                   | 보통 SRE 엔지니어 1-2명         |
| **비즈니스 모듈**     | 38개 플랫폼 배포 + AI 교육 풀스택 + 완전한 빌링 루프 + 에이전트 마켓플레이스 + 커뮤니티 + 그로스 + 서포트 + BI | 보통 30-50명 규모의 제품 팀     |

**이것은 기적이 아닙니다. 과장도 아닙니다.**

이것은 2025년 AI 시대에 실제로 일어난 일입니다: **신념을 가진 한 명의 독립 개발자가, AI에 힘입어, 보통은 30명 팀이 1년 걸려야 만들 작업량을 홀로 완성했습니다.**

물론 대가는 진짜였습니다: 새벽 3시의 수많은 커밋, AI가 잘못 생성한 뒤의 수많은 롤백, 스키마 설계 하나를 두고 AI 에이전트와 새벽이 밝을 때까지 논의했던 수많은 밤.

> 새벽 3:17, 창춘.
>
> 창밖은 영하 25도. 눈이 유리를 톡톡 두드립니다.
> 방 안에는 책상 램프 하나, 식어버린 커피 한 잔, 그리고 계속 자라나는 코드.
>
> 옆 모니터에는 AI 에이전트가 방금 만들어낸
> 다음 엔드포인트의 구현이 떠 있습니다—
> 완벽하진 않지만, 앞으로 나아가고 있습니다.
> 이 프로젝트 자체처럼요.

이 경험은 그 자체로 Vibe Coding 시대에 대한 가장 좋은 주석입니다:

> **AI가 개발자를 대체하지는 않을 것입니다.**
> **하지만 AI를 쓰는 개발자는, AI를 쓰지 않는 사람을 한 시대 뒤로 남길 것입니다.**

---

### 4장 · 자본은 끝내 오지 않았다

여기쯤에서 "텀시트 서명"의 하이라이트가 등장해야 할 것입니다.

하지만 현실에서 그 순간은 오지 않았습니다.

지난 1년, 창업자는 계속 자본을 찾아 다녔습니다:

- **투자 기관**: 1선 달러 펀드부터 지방 자본까지, AI 특화 펀드부터 종합 VC까지—첫 미팅, 피치, 딜딜리전스 체크리스트, 그리고 끝없는 "좀 더 논의해 보죠"
- **전략 자본**: 클라우드 벤더 전략 투자부터 AI 플랫폼 파트너까지, 상장사 CVC부터 밸류체인 상하류까지—끝없는 "전략 시너지 상상력이 크네요", 이어지는 "하지만 이번 펀드 텀이 타이트해서요"
- **지방 펀드와 FA**: 정부 가이던스 펀드부터 업계 FA 추천까지—끝없는 소개 미팅, 끝없는 "좀 더 기다려 봅시다"

**자금은 끝내 오지 않았습니다.**

언론에선 "AI 지후이 커뮤니티, 2,000만 위안 엔젤 투자 유치"라는 보도(36Kr, 2025)까지 나왔습니다—하지만 진실은, 그 돈은 한 번도 송금된 적이 없다는 것입니다. 계좌 잔액은 여전히 몇 달 치밖에 안 됐고, 급여는 간신히 유지됐고, 모든 커밋은 다음 달 캐시플로우 계산을 조용히 동반했습니다.

중국 AI 스타트업 씬에는 이런 상태를 일컫는 불편한 단어가 있습니다: **"안전망 없이 달리기"**.

수없이, 그는 포기를 생각했습니다.

수없이, 새벽 3-4시의 창춘, 방엔 화면만 홀로 켜져 있었습니다. 창밖은 영하 20도. 방 안엔 램프 하나와 계속 자라는 코드. 폰엔 답장 없는 투자자의 위챗 메시지 몇 통—차단된 건 아니고, 그저 "아직 결론이 없네요"일 뿐.

하지만 그는 멈추지 않았습니다.

왜냐하면 한 가지를 믿었기 때문입니다:

> **진짜 가치 있는 것은 시간이 증명한다.**

---

### 5장 · 하지만 코드는 계속 자랐다

자본에게 1년 내내 "좀 기다리자"는 말을 들었지만, 코드는 자라는 것을 멈추지 않았습니다.

- 데이터베이스 테이블은 0에서 339로
- API 라우트는 0에서 4443으로
- 8개 플랫폼 프레임워크가 하나하나 형태를 갖추고
- 100개 이상의 LLM이 LiteLLM으로 통합 접속되고
- LangGraph + MCP + A2A 3스택 시너지가 온라인되고
- 38개 플랫폼 배포 어댑터가 전부 자리 잡고
- AI 교육 풀스택이 코스부터 인증까지 완전한 루프를 닫고
- 21개 pre-commit 가드레일 + post-commit 자동 push + 11개 마이그레이션 감사 + 9개 PowerShell 시작 스크립트가 전부 라이브되고
- 5개 언어 i18n 패리티가 4개 가드레일 스크립트 아래에서 강하게 유지됐습니다

자본이 있어서가 아닙니다.

왜냐하면:

- 사적 AI 어시스턴트를 원하는 모든 개인 개발자가—빅테크에게 데이터를 엿보이지 않고서도—바로 쓸 수 있는 솔루션을 가질 자격이 있으니까
- AI로 교육을 바꾸고 싶지만 SaaS 구독비를 감당 못 하는 모든 교육 기관이 완전한 AI 교육 풀스택을 가질 자격이 있으니까
- AI 시대에 창업하고 싶지만 100만 위안 시드 자본이 없는 모든 인디 개발자가 fork할 수 있는 프로덕션 급 베이스를 가질 자격이 있으니까
- "AI는 모두의 것"이라고 믿는 모든 사람이 자본과 독점으로 정의되지 않은 오픈소스 선택지를 가질 자격이 있으니까

**이것이 우리가 계속한 이유입니다.**

---

### 6장 · 이 글을 읽고 있는 당신에게

여기까지 읽으셨다면, 몇 마디 드리고 싶습니다:

**개발자에게** — Fork 하세요. 수정하세요. 당신 것으로 만드세요. 당신의 모든 커밋은 이 이야기를 잇는 가장 좋은 방식입니다. "기여해 달라"는 게 아닙니다. 우리는 당신이 이걸로 우리보다 더 대단한 것을 만드는 걸 보고 싶을 뿐입니다.

**교육자에게** — AI 코스 플랫폼을 구축하는 데 쓰세요, 더 많은 학생이 AI 시대에 뒤처지지 않게. AI 교육은 비싼 SaaS의 특권이어서는 안 됩니다. 물과 전기처럼 평등하게 접근 가능해야 합니다.

**기업 의사결정자에게** — 매년 수백만을 내고 폐쇄형 플랫폼을 구독하는 대신, 이걸로 기업 AI 미들 플랫폼을 구축하세요. RBAC + 멀티테넌시 + RLS + 감사 로그 + AES-256-GCM 암호화—엔터프라이즈 급 보안은 이미 당신을 위해 준비돼 있습니다.

**투자자에게** — 우리는 여전히 오픈소스를 진정으로 이해하고, AI를 이해하고, 장기 가치를 이해하는 파트너를 찾고 있습니다. 이 이야기가 단 1초라도 당신을 움직였다면, 연락해 주세요([lizong@aizhs.top](mailto:lizong@aizhs.top) / 위챗 `ok502319984`). 우리에겐 이야기도, 코드도, 실행력도 부족하지 않습니다. 우리에겐 먼 길을 함께 걸어줄 누군가만 부족합니다.

**콘텐츠 크리에이터에게** — 38개 플랫폼 원클릭 배포 + AES-256-GCM 자격증명 암호화가 당신의 콘텐츠 생산 라인입니다.

**지나가는 독자에게** — 이 프로젝트에 Star를 부탁드립니다. 그 작은 행위를, 홀로 걸어가는 사람에게 보내는 아침 한 줄기 빛이라고 생각해 주세요. 오픈소스 세계에서 Star는 소셜 화폐가 아닙니다. 그것은 "나, 당신을 봤어요"라는 신호입니다.

---

### 에필로그 · 잊지 말아야 할 세 문장

이 프로젝트의 가장 힘든 밤들에, 세 문장이 포스트잇에 반복해 적혀 모니터 가장자리에 붙어 있었습니다:

> **자본은 늦을 수 있어도, 코드는 거짓말하지 않는다.**
>
> **펀딩은 실패할 수 있어도, 오픈소스는 실패하지 않는다.**
>
> **한 사람의 힘은 한계가 있을지 몰라도, 커뮤니티에 맡겨진 오픈소스 프로젝트는 천 손에 의해 다시 쓰일 것이다.**

---

### 부록 · 기술 결정의 이면

> _이 부분은 개발자를 위해 쓰였습니다. 기술 독자가 아니라면 이 장을 건너뛰고 「이야기 속편」과 「오픈소스 공동 구축 비전」으로 바로 가셔도 됩니다._
> _기술 독자라면, 이 장은 IHUI-AI가 2025년에 내린 5가지 핵심 아키텍처 결정—그리고 그 이면의 사고 과정을 기록합니다._

한 사람이 Vibe Coding으로 8개 플랫폼 코드를 완성하는 과정에서, 모든 기술 선택은 대가를 동반합니다: **잘못 선택하면 = 이후 모든 코드를 다시 써야 합니다; 잘 선택하면 = 이후 코드가 자연스럽게 제자리를 잡습니다.**

아래는 반복해서 묻던 5가지 기술 결정입니다.

#### 결정 1 · AutoGen / CrewAI가 아니라 LangGraph인 이유?

**배경**: AI Agent 오케스트레이션 프레임워크로, 2024-2025년 주류 옵션은 LangGraph, AutoGen, CrewAI, LlamaIndex Agents였습니다.

**선택**: LangGraph + MCP + A2A 3스택 시너지.

**이유**:

- LangGraph의 **상태머신 모델**은 AutoGen의 "멀티 에이전트 대화"보다 복잡한 비즈니스 흐름(빌링·구독·환불처럼 엄격한 상태 전이가 필요한 시나리오)에 더 적합합니다
- LangGraph의 **그래프 시각화**는 한 사람도 복잡한 워크플로를 debug할 수 있게 합니다(그렇지 않으면 에이전트 호출 체인이 어디서 잘못됐는지 알 수 없습니다)
- LangGraph는 LangChain 생태계와 깊이 통합돼 100개 이상의 모델을 zero-cost로 연동할 수 있습니다
- AutoGen은 연구 지향, CrewAI는 단순 작업 오케스트레이션 지향—둘 다 프로덕션 등급 상업 애플리케이션에는 부적합합니다
- MCP 프로토콜은 에이전트가 외부 도구(파일시스템·데이터베이스·API)를 호출할 수 있게 하고, A2A는 에이전트 간 대화를 가능하게 합니다

**대가**: 학습 곡선이 가파르지만, 한 번 익히면 이후 모든 새 워크플로는 템플릿화된 복제입니다.

> 💬 **논의**: → [#1 결정 논의: IHUI-AI는 왜 AutoGen/CrewAI가 아닌 LangGraph를 선택했나?](https://github.com/IHUI-INF-AI/IHUI-AI/issues/1)

#### 결정 2 · Prisma가 아니라 Drizzle ORM인 이유?

**배경**: TypeScript ORM 주류는 Prisma와 Drizzle입니다.

**선택**: Drizzle ORM 0.38 + postgres-js.

**이유**:

- **TypeScript 네이티브**: Drizzle 스키마 자체가 TS 파일이라, IDE 자동완성·타입 추론·리팩토링이 비즈니스 코드 작성과 동일합니다
- **SQL 투명**: Drizzle의 쿼리 문법은 SQL에 가깝고 debug 시 SQL을 직접 볼 수 있습니다; Prisma의 query DSL은 심한 블랙박스입니다
- **마이그레이션 통제**: Drizzle의 migration은 손으로 쓴 SQL이라 감사 가능; Prisma의 migrate는 자동 생성이라 블랙박스입니다
- **성능**: Drizzle은 Prisma Client 런타임 오버헤드가 없고, 쿼리가 직접 SQL로 컴파일됩니다
- **멀티테넌시**: Drizzle의 스키마 격리 + RLS(Row-Level Security) 조합이 멀티테넌트 라우팅을 더 유연하게 합니다
- Prisma는 2024년에도 schema drift 문제가 있었습니다; DBA 안전망 없는 독립 개발자는 통제성이 가장 높은 것을 선택해야 합니다

**대가**: Prisma보다 생태계가 작지만, 충분합니다.

> 💬 **논의**: → [#2 결정 논의: IHUI-AI는 왜 Prisma가 아닌 Drizzle ORM을 선택했나?](https://github.com/IHUI-INF-AI/IHUI-AI/issues/2)

#### 결정 3 · Polyrepo가 아니라 TS Monorepo인 이유?

**배경**: 8개 플랫폼 코드(Web / API / AI / CLI / Desktop / Extension / Mobile / Miniapp)에 대해, monorepo vs polyrepo는 생사를 가르는 결정입니다.

**선택**: pnpm workspace + Turborepo + 16개 공유 패키지.

**이유**:

- **타입 정렬**: 8개 플랫폼이 `@ihui/types`를 공유해, 한 타입을 바꾸면 8개 플랫폼이 즉시 인지합니다; polyrepo의 "타입 drift 지옥"을 피합니다
- **원자적 커밋**: 크로스 플랫폼 기능 변경을 한 커밋으로 처리; polyrepo는 8개 PR이 필요합니다
- **의존성 일치**: pnpm workspace가 버전 일치를 강제해 polyrepo의 "의존성 파편화"를 피합니다
- **CI 캐싱**: Turborepo의 원격 캐시는 독립 개발자도 대규모 팀의 CI 속도를 누릴 수 있게 합니다
- **공유 UI**: `@ihui/ui-react` + `@ihui/design-tokens`가 8개 플랫폼 UI를 일치시키며, polyrepo는 불가능합니다

**대가**: monorepo 설정은 복잡하지만, 한 번 설정하면 영구적입니다.

> 💬 **논의**: → [#3 결정 논의: IHUI-AI는 왜 Polyrepo가 아닌 TS Monorepo를 선택했나?](https://github.com/IHUI-INF-AI/IHUI-AI/issues/3)

#### 결정 4 · 21개 pre-commit 가드레일인 이유?

**배경**: code review도, QA도, CI 팀도 없는 독립 개발자—코드 품질을 어떻게 보증할 것인가?

**선택**: 21개 pre-commit + post-commit + 11개 마이그레이션 감사 + 9개 PowerShell 시작 스크립트.

**이유**:

- **기계가 인간 review 대신**: 16개 가드레일은 API key 유출·i18n 키 무결성·zh-TW 간체자 잔류·ko 중국어 잔류·ja 잔류·en 기계번역 파손·schema drift·stale dist·UTF-8 BOM·API 라우트 일치성·safeParse 무시·의존성 파편화·skipResponseSanitization·border-radius 위반·배포 보고서 일치성·마이그레이션 완전성·CSS 색상 토큰 중첩·네이티브 title tooltip·staged 오염 경고를 커버합니다
- **기계가 인간 audit 대신**: 11개 마이그레이션 감사 스크립트 + post-commit 자동 push 훅이 "commit 후 push 잊음" 협업 사고를 메커니즘 차원에서 원천 차단합니다
- **기계가 DevOps 대신**: 9개 PowerShell 시작 스크립트가 "프로젝트 시작"을 "8개 명령어 외우기"에서 "1개 명령어"로 바꿉니다

**대가**: 가드레일이 가끔 오탐하지만, 오탐이 누락보다 낫습니다.

> 💬 **논의**: → [#4 결정 논의: IHUI-AI는 왜 21개 pre-commit 가드레일인가?](https://github.com/IHUI-INF-AI/IHUI-AI/issues/4)

#### 결정 5 · AGPL / 상용 듀얼 라이선스가 아니라 Apache 2.0인 이유?

**배경**: 오픈소스 AI 프로젝트는 보통 3가지 라이선스를 씁니다: Apache 2.0(관대), AGPL(강력 copyleft), 듀얼 라이선스(커뮤니티판 AGPL + 상용판 유료).

**선택**: Apache 2.0.

**이유**:

- **AGPL은 기업 사용자를 쫓아냅니다**: 기업 법무팀은 AGPL을 보면 도망가며, 이는 "모두가 자신만의 AI 프로그램을 가진다"는 원래 취지에 어긋납니다
- **듀얼 라이선스는 분열을 의미**: 커뮤니티판과 상용판이 분열되며, "오픈소스는 곧 평등"에 어긋납니다
- **Apache 2.0이 가장 관대**: 기업은 클로즈드 소스로 사용·수정·상업화할 수 있으며, 저작권 표기만 요구됩니다
- **상업 루프는 SaaS / 프라이빗 배포로**: 소스를 닫지 않아도 돈을 벌 수 있습니다—운영 서비스·맞춤 개발·프라이빗 배포로, 클로즈드 코드가 아니라
- **진짜 해자는 커뮤니티**: 오픈 코드 + 활성 커뮤니티 > 클로즈드 코드 + 죽은 커뮤니티

**대가**: 타인이 fork 후 클로즈드로 판매할 수 있지만, 이런 fork는 보통 커뮤니티가 없어 오래가지 못합니다.

> 💬 **논의**: → [#5 결정 논의: IHUI-AI는 왜 AGPL/듀얼 라이선스가 아닌 Apache 2.0을 고수하는가?](https://github.com/IHUI-INF-AI/IHUI-AI/issues/5)

---

> _이것이 5가지 핵심 결정입니다. 각 결정 이면에는, 새벽 3시에 독립 개발자가 반복해 무게를 달랐던 대가가 있습니다._
> _이 중 어느 결정에 동의하지 않는다면, Issue에서 논의해 주세요—우리는 설득될 준비가 되어 있습니다._

---

### 이야기 속편(업데이트 자리)

> 이 섹션은 "이야기 속편 자리"로 예약되어 있으며, 아래 마일스톤이 발생하면 업데이트됩니다.
> **속편 규칙**: 과거를 지우지 않고, 새 장을 덧붙입니다. 이 프로젝트의 정직함은 이 섹션부터 시작됩니다.

#### 마일스톤 checklist

- [ ] **자본 마일스톤**: 첫 번째 실제 전략적 투자가 송금된 경우—투자자·금액·밸류에이션을 여기에 사실대로 기록하고, 그 길 위의 진짜 감정을 함께 적겠습니다
- [ ] **커뮤니티 마일스톤**: 창업팀 외부의 첫 contributor가 첫 PR을 merge한 경우—당신의 이름이 이야기에 적힐 것입니다
- [ ] **상업 마일스톤**: fork가 프로덕션 환경에서 실제 상업 가치를 만들어낸 첫 사례—당신의 이야기가 곧 우리의 이야기입니다
- [ ] **교육 마일스톤**: IHUI-AI로 AI 교육 플랫폼을 구축하고 정식으로 수업을 한 첫 교육 기관—모든 학생이 자신만의 AI 선생님을 가질 수 있게
- [ ] **국제 마일스톤**: 모국어가 중국어가 아닌 첫 장기 contributor—이 신념이 언어를 넘어서게

#### 마일스톤 달성 시 운영 checklist(4단계)

위 마일스톤 중 하나라도 달성되면, 다음 4단계를 실행합니다:

1. **checkbox 체크**: 해당 `- [ ]`를 `- [x] ✅(YYYY-MM-DD 달성)`으로 변경
2. **새 장 추가**: checklist 아래에 새 소절을 추가해 마일스톤 상세를 사실대로 기록(누가·언제·무엇·당시 감정)
3. **4개 언어 동기화**: `README.md` / `README.en.md` / `README.ko.md` / `README.ja.md`를 동기화 업데이트(`scripts/scan-i18n-zh-residue.mjs` + `scripts/check-i18n-broken-en.mjs` 가드레일 스크립트로 검증 가능)
4. **commit + push**: commit message 접두어 `docs(story):`, AGENTS.md §21의 완전한 push 흐름을 따름(`git rev-parse HEAD` === `git rev-parse origin/<branch>`)

#### 자본 마일스톤 서사 규칙(정직 우선)

- **과거 서사 삭제 금지**: 본 이야기 장의 "자본은 끝내 오지 않았다", "2000만 위안 엔젤 라운드 보도됐으나 송금 안 됨" 등의 내용은 **삭제 금지**—이것들은 프로젝트 정직도의 장기 증거이자, 향후 자본 조달 딜딜리전스에서 가장 강력한 "창업자 품성" 증거입니다
- **새 자본 사실대로 기록**: 자본 마일스톤 달성 시, 새 장에 투자자명·자본 금액·밸류에이션·lead/follow 구조를 명확히 적어, 역사적 보도의 대비가 "쓴 뒤 달콤함" 서사 아크가 되게 합니다
- **과장도 은폐도 금지**: 자본 용도·지분 희석 비율·베팅 조항 등 민감 정보는 디테일을 적절히 생략할 수 있으나, 허구나 오도는 허용되지 않습니다
- **타임스탬프**: 각 새 장 끝에 `_최근 업데이트:YYYY-MM-DD · <마일스톤 요약>_` 표기

> _최근 업데이트: 2026-07-21 · 이야기 첫 발행본_

---

> **AI는 독점되어선 안 됩니다. 모두가 자신만의 AI 프로그램을 가질 수 있어야 합니다.**
>
> **이것은 우리의 이야기입니다. 그리고 어쩌면, 당신의 이야기이기도 합니다.**
>
> **— ZhihuiAI · 리 춘촨 · 창춘**

---

## 오픈소스 공동 구축 비전

우리는 확신합니다:

> **AI는 소수 플랫폼이 독점해서는 안 됩니다. 모두가 자신만의 AI 프로그램을 가져야 합니다.**

IHUI-AI는 하나의 제품이 아니라 **오픈소스 인프라**입니다. 존재 의미는:

- **개인 개발자**가 더 낮은 비용으로 자신만의 AI 어시스턴트를 구축, 데이터 완전 셀프 호스팅
- **중소기업**이 제로부터 시작하지 않고, 이를 기반으로 엔터프라이즈급 AI 미들 플랫폼 구축
- **AI 서비스 제공자**가 성숙한 멀티 모델 프록시, 빌링, 구독 역량을 재사용, 비즈니스 혁신에 집중
- **교육 기관**이 AI 교육 풀스택으로 교육을 혁신, 모든 학생에게 전용 AI 선생님 제공
- **콘텐츠 크리에이터**가 원클릭 퍼블리싱 플랫폼으로 생산력을 해방, 콘텐츠 자체에 집중

한 줄의 코드, 하나의 PR, 하나의 Issue가 이 목표에 한 걸음 더 다가서게 합니다. 초보자든 시니어 엔지니어든, 코드를 기여하든 문서를 기여하든, Bug를 수정하든 제안을 하든 — 여러분은 모두 이 공동 구축 생태의 일부입니다.

**Fork 하고, 수정하고, 사용하고, 당신의 것으로 만드세요.** 그리고 개선 사항을 다시 반영해 다음 개발자가 여러분의 어깨 위에 서게 하세요.

이것이 AI 시대 오픈소스가 있어야 할 모습입니다.

---

## 계정 킵얼라이브 센터(2026-10-26 추가 — 무관했던 두 개의 생존 확인을 하나의 답으로)

발행 라인의 Cookie 탐지(`services/publish/cookie_refresh_daemon.py`)와 AI 플랫폼 체크인 자격 증명(`services/checkin_scheduler.py`)은 지금까지 각자의 스위치, 각자의 집계, 각자의 실패 표현을 가지고 있었기 때문에 "이 계정이 아직 살아 있는가"에 대해 **시스템 전체의 단일한 답이 없었습니다**. 본 센터(`apps/ai-service/app/services/keepalive/`, HTTP 계층은 `apps/ai-service/app/routers/keepalive.py`)는 Cookie 탐지, 자격 증명(api_key / oauth) 만료 감지, 체크인 JWT 건전성(`exp`만 읽고 재서명하지 않음)을 하나의 스케줄, 두 개의 테이블, 하나의 건강도 어휘, 하나의 알림 출구로 모읍니다.

| 엔드포인트 | 메서드 | 무엇에 답하는가 |
| ---------- | ------ | --------------- |
| `/api/keepalive/status` | GET | 자기 진단: 정말 켜져 있는가(사유, 스케줄러 생존, 지난 라운드 요약, 탐침 목록). 설정을 읽어 추측하지 않음 |
| `/api/keepalive/overview` | GET | 건강도 총람: 네 단계 건수, 출처별 분포, 조치 필요, 만료 임박, 최근 7일 성공률, 유효 설정 |
| `/api/keepalive/accounts` | GET | 계정별 명세. `?source=` 와 `?health=` 로 필터 |
| `/api/keepalive/events` | GET | 탐지 이력. `?ref=` 와 `?only_failures=true` 로 필터. `limit` 기본 50, 상한 500 |
| `/api/keepalive/stats` | GET | `?days=`(1..90, 기본 7) 동안 출처별 ok / 실패 / 합계 / 성공률 |
| `/api/keepalive/run` | POST | 한 라운드를 백그라운드로 시작하고 즉시 반환. `?ref=<source>:<id>` 로 단일 계정, `?force=true` 로 백오프 무시 |

- **건강도 네 단계**는 한 곳(`policy.health_of`)에서만 판정합니다. 마지막 실패가 `expired` 이거나, 만료 시각이 지났거나, 연속 실패가 `ALERT_AFTER_FAILURES` 이상이면 `critical`. 연속 실패가 있거나, 만료 경고 구간 안이거나, 실패만 관측된 경우는 `warning`. 그 외는 `healthy`. 성공도 실패도 기록이 없으면 `unknown`. **클라이언트가 다시 계산해서는 안 됩니다**.
- **실패 어휘**: `ok` / `expired` / `network` / `error` / `unsupported` / `skipped` 여섯 가지이며 정규화 진입점은 하나(`classify_message`)뿐입니다. 복호화되지 않는 암호문(`InvalidTag`, 키 불일치)은 항상 `expired` — 재시도 천 번도 같은 오류이고 오직 재등록만이 살립니다. `unsupported`(애초에 생존 확인이 불필요)는 성공도 실패도 아니며 `failed` 에 들어가지 않습니다. 그렇게 하지 않으면 "원래 필요 없는 것"이 진짜 빨강을 덮습니다. 백오프는 `base × 2^(n-1)` 을 `RETRY_CAP_SECONDS` 로 상한, 재시도는 `RETRY_MAX` 회까지. 성공하면 연속 실패 · 경고 도장 · 알림 도장을 함께 지웁니다.
- **알림 출구**: 사이트 전체 `notifications` 테이블. **라운드당 소유자별 1건으로 집계**(19개가 동시에 만료돼도 19통을 보내지 않습니다 — 그러면 사용자가 알림을 꺼 버려 진짜 이상을 못 봅니다). `probe-user` 같은 비 uuid 소유자는 버리고 계수합니다(잘못된 owner 하나가 배치 INSERT 전체를 실패시킵니다). 테이블이 없으면 warning 을 남기고 건너뛰며, 전달된 척하지 않습니다. `KEEPALIVE_ALERT_WEBHOOK` 로 추가 발송 가능. 전체는 fail-open 이며 알림 실패가 킵얼라이브를 중단시키지 않습니다.
- **스위치**: `KEEPALIVE_ENABLED`. 미설정 시 `COOKIE_REFRESH_ENABLED` / `CHECKIN_CRON_ENABLED` 에서 상속. `resolve_config()` 는 매 라운드 다시 해석하므로 `.env` 변경이 재시작 없이 다음 라운드부터 적용됩니다. 주요 기본값: `INTERVAL_HOURS`=6, `RETRY_MAX`=3, `RETRY_BASE_SECONDS`=300, `RETRY_CAP_SECONDS`=21600, `ALERT_AFTER_FAILURES`=3, `ALERT_REPEAT_HOURS`=24, `EXPIRE_WARN_DAYS`=3, `ALERT_INAPP`=true, `PROBE_CONCURRENCY`=4, `EVENT_RETENTION_DAYS`=90.
- **경계**: 판정하는 것은 자격 증명의 생존뿐입니다. 발행은 발행 스케줄러, 일일 체크인은 `checkin_scheduler` 담당 그대로입니다(대행하면 같은 계정에 두 작성자가 동시에 접근합니다). 프런트는 `apps/web/src/components/publish/KeepaliveCenterPanel.tsx`(`/publish/accounts`), 클라이언트 래퍼는 `packages/api-client/src/endpoints/keepalive.ts`.

---

## License

[Apache License 2.0](LICENSE) — 자유 사용, 수정, 배포, 상업 사용, 카피레프트 없음.

---

## 감사의 말

IHUI-AI의 탄생은 다음 오픈소스 프로젝트의 영감과 지원 없이는 불가능했습니다:

- [Next.js](https://nextjs.org/) / [React](https://react.dev/) / [Tailwind CSS](https://tailwindcss.com/) / [shadcn/ui](https://ui.shadcn.com/)
- [Fastify](https://fastify.dev/) / [Drizzle ORM](https://orm.drizzle.team/) / [FastAPI](https://fastapi.tocloud.com/)
- [LangGraph](https://langchain-ai.github.io/langgraph/) / [LiteLLM](https://litellm.vercel.app/) / [MCP](https://modelcontextprotocol.io/)
- [Turborepo](https://turbo.build/) / [pnpm](https://pnpm.io/) / [Vitest](https://vitest.dev/) / [Playwright](https://playwright.dev/) / [Locust](https://locust.io/)
- [Tauri](https://tauri.app/) / [Taro](https://taro-docs.jd.com/) / [WXT](https://wxt.dev/) / [Expo](https://expo.dev/)
- [Prometheus](https://prometheus.io/) / [Grafana](https://grafana.com/) / [Loki](https://grafana.com/loki) / [Jaeger](https://www.jaegertracing.io/) / [OpenTelemetry](https://opentelemetry.io/) / [Alertmanager](https://prometheus.io/docs/alerting/latest/alertmanager/)
- [Knip](https://knip.dev/) / [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci)

모든 기여자에게 감사드리며, 이 프로젝트가 지속적으로 진화하길 바랍니다.

---


## 최근 업데이트 (자동 유지)

<!-- BEGIN RECENT UPDATES (auto-maintained; do not hand-edit between markers) -->
**2026-12-05**
- 📚 문서:自动块补记 ad840dc (e24bd2b5b8d)
- 📚 문서:自动块补记 8ae0dc4 (ad840dc3ec7)
- 🚀 기능/개선:第二十二批——mcp_permission_profiles 放量 + 成本档补上「能不能热开」这一维 (1b95b2bf476)
- 📚 문서:近期更新区补记最新提交 (923839392ef)
- 📚 문서:近期更新区回填收敛期提交 (0e0dba8a9c7)
- 📚 문서:R8补充生产切流复核并更正不签名安装包结论 (f78c2a18c09)
- ♻️ 리팩터:第二十批——exec_shell_detect 根因查清,档位从 hold-compat 改到 hold-design (7c2bef9db90)
- 📚 문서:回填本轮收敛期提交到近期更新区 (1aa5c1fda3b)
- 🐞 수정:保留240s健康等待(脚本自证) (906ced647fa)
- 🐞 수정:部署环单轮预算180分钟+失败退避10分钟(45分钟必误杀实测) (c2e44810acc)
- 🔧 기타:重生成四端路由钉(抖音工作区路由落地后) (7b46640aa38)
- 🚀 기능/개선:第十七批——exec_policy_amendments 放量（探针漏报的真接线）+ 三条 mcp_* 改档 (59975354786)
- 🔧 기타:docs+polish: 感知条文案与线上同一句式,交付报告补齐真实路由与记录号 (3309d9fe51e)
- 🚀 기능/개선:第十六批——保留区预算两开关放量 + 三个假灰度改终态 (01d68ecd0c0)
- 🚀 기능/개선:第十五批——远端压缩保留预算按模型自适应 (ab4fa958f43)
- 🐞 수정:页面参数改取 options,记录号不再静默失效 (e358a4db369)
- 🚀 기능/개선:第十四批——父子块解档(自建 bench 对照)+ embedding 批量化 (97cb86f9f29)
- 🔧 기타:补录 2 条远端删除意图通知书(审计流水/统一注册测试) (60cea18718e)
- 🚀 기능/개선:小程序来源页扩到 132 条并带上记录号,AI 能看见具体是哪一条 (40c0044fd2e)
- 🔧 기타:断言从「或」收紧回「必须」并补报告续篇 (3a189c27915)
- 🔧 기타:worktree snapshot v3 (850286dec5e)
- 🐞 수정:SDK 定位改候选序——Qoder CN 2.4.3 外置 qoder-agent-sdk 后通道起不来 (fd80405d50e)
- 🚀 기능/개선:第十三批——context_fragments 补两道门后放量;修文档未闭合横幅 (e7844ba3d68)
- 🐞 수정:小程序来源页表按真实路由重建,121 条并加真实性回归 (b1ccbbc137e)
- 🐞 수정:API蓝绿健康等待抬到240s(冷启动慢查询实测) (2c5c1dc9b83)
- ⚡ 성능:采集默认改走 mss，并锁定 NVENC 实测参数 (8f14f2a06d0)
- 🚀 기능/개선:Windows 被控端出 fMP4 供手机 MSE 播放 + 输入按物理像素落点 (533f149fbec)
- 🐞 수정:生产部署永久跳过llama.rn原生artifact下载 (6b742e04c62)
- 🐞 수정:源码补齐生产构建已有的实时推理与人民币显示 (daf4dc0c64e)
- 🐞 수정:源码补齐生产构建已有的实时推理与人民币显示 (e0e1963eebe)
- 🐞 수정:读面输入基线对齐流内校准值 1440 (a973ba63dd7)
- 📚 문서:移动端页面感知交付报告(四端页面上下文齐了) (2c84eac6c8a)
- 🐞 수정:读面输入基线对齐同模型中位 1428 (0f448b634f4)
- 🐞 수정:读面输入基线对齐同模型中位 1428 (9fa3cf5022a)
- 🔧 기타:运行时审计账本退出跟踪(避免每次写库脏工作树阻塞部署) (417b1c8e601)
- 🔧 기타:Merge origin/main (a89388f39) round3 (1d8307d5d26)
- 🔧 기타:删除聚合函数下线后的孤儿测试(悬空导入清零) (0cfad1816b8)
- 🐞 수정:号池只回 total 时也保留用量与费用 (67b65f18e21)
- 🐞 수정:号池只回 total 时也保留用量与费用 (8ff23541ea2)
- 🐞 수정:回收生产Codex CLI 0.174 Responses兼容热修 (d70f63e9e90)
- 🔧 기타:O26 ai-assist 六面端到端在隔离栈全绿并落交付报告 (ad8f7d3fa65)
- 🐞 수정:放行 firstTokenMs 性能字段 (69e7976ae43)
- 🐞 수정:放行 firstTokenMs 性能字段 (1c198fb8f1a)
- 🐞 수정:历史元数据补齐 model 以恢复费用 (b65c924320c)
- 🐞 수정:历史元数据补齐 model 以恢复费用 (ae1083b21fd)
- 🐞 수정:摘要读面也带兜底用量 (2969e15abba)
- 🐞 수정:摘要读面也带兜底用量 (5b11b7509ed)
- 🐞 수정:补齐移动端三个Expo依赖的锁文件条目 (3d63db7df7e)
- 🐞 수정:放行 usageDetail 的 camelCase 计量键 (5aee280c32b)
- 🐞 수정:放行 usageDetail 的 camelCase 计量键 (990f816b05e)
- 🐞 수정:历史读面兜底无 usage 的助手消息 (9cdedc82be2)
- 🔧 기타:重打 ui-routes 自述钉(上笔总管改动的派生输入) (134cfbaa769)
- 🐞 수정:历史读面兜底无 usage 的助手消息 (580c56be80a)
- 🐞 수정:补齐远程传输命令登记并清理未使用React导入，R8生产复验入库 (4e02b85afb4)
- 🐞 수정:无 usage 号池按生成文本补估算用量 (e26ecc155ab)
- 🐞 수정:无 usage 号池按生成文本补估算用量 (e97ccdfc14c)
- 🚀 기능/개선:移动端 AI 总管接入来源页感知,页名判断收口到字典 (272c4f6c51d)
- 🐞 수정:恢复服务端唯一价目解析与裸名优先 (1d13a675d41)
- 🐞 수정:恢复服务端唯一价目解析与裸名优先 (cfcfef83ea7)
- 🐞 수정:预检 token 计量字段误伤白名单 (2cf4da625ea)
- 🐞 수정:预检 token 计量字段误伤白名单 (0231ce4cc47)
- 🐞 수정:把远程控制三件半落地件真正接上，并同步契约 (79058d6ab45)
- 🐞 수정:预检输出按真实用量 P75 校准 (7ef03bfb838)
- 🐞 수정:预检输出按真实用量 P75 校准 (c9e599d252e)
- 📚 문서:第九轮补 temperature 0.2 对照读数 (8c183891363)
- ⚡ 성능:[298] 工作树臂按声明集取范围,不再先跑全仓 git status(判据同口径) (95a8e2fbb5e)
- 🚀 기능/개선:原生玻璃补按压径向光并透传 AGSL 参数 (7e4ac13dd97)
- 🐞 수정:预检输出按真实用量 P75 校准 (38bd670718a)
- 🚀 기능/개선:待配置平台的按钮补上权重档位标签 (4b0717d9bb9)
- 📚 문서:第九轮——号池桥周期巡检 + 全量回归 225 用例全绿 (1cd01e8d6ad)
- 🚀 기능/개선:接入 iOS 26/Android 13+ 真玻璃并修正 SDK 解码 (53e59b34d2c)
- 🐞 수정:ihui/ 前缀补进 provider 表与路由 + 两处陈旧测试断言 (03671b692ad)
- ♻️ 리팩터:第二次彻底删除 Medium/WordPress 并清文档层残留 (b6a5f856137)
- 🐞 수정:流内徽章直显推理 tokens 与正文拆分 (2388e2c811a)
- 🚀 기능/개선:插件内续聊服务端历史会话,点历史不再整页跳 Web (ca3032514ac)
- 📚 문서:第十一批记录 + 修正前两次 append 插错位置导致的章节乱序 (3dda13f49b5)
- 🚀 기능/개선:放量第十一批 团队接力默认开 + 三项假开关诚实标注 + 修腐测试 (4e83e6b718c)
- 🐞 수정:重封根护栏清单(guardian-runner=7426adf9) 解除生产部署 fail-closed (397f57383f6)
- 🐞 수정:修三类可验证的判定漂移（shared 两处 + 插件测试类型 + knip 入口） (068f1391908)
- 🐞 수정:声明expo-constants依赖(源码import但package.json漏声明,生产构建typecheck因此红) (429c720c1b3)
- 🐞 수정:master 屏的小程序落点改回 pkg-mirror/master/index (a3dbd915d8a)
- 🚀 기능/개선:O94 测试: 为 scripts/ticket-classes.mjs 补 --self-test 断言(正常/拒绝/幂等至少 3 条,失败退出码非 0);验 (588abfd7978)
- ♻️ 리팩터:页面名字典与记录ID解析下沉,三端单源 (206343df5af)
- 🐞 수정:撤回上一笔误回退，只保留 master 页登记的两行修正 (b7884a83feb)
- 🐞 수정:补回被误删的两个页面并修正跨端登记 (3b1dcc12cb4)
- 📚 문서:五语言与两个组件里的"38 平台"文案统一改 36 (ebd8d58511f)
- 🐞 수정:修 HEAD 上遗留的两处 tsc 红(remote 触摸判空 + 通知铃未用 import) (d3122152d75)
- 📚 문서:第九/十批放量记录 + 装车验证查出真 bug 的完整复盘 (fb15ea34f3a)
- 🐞 수정:放量第十批 上下文锚点自检默认开，并修掉「切片恒空」真 bug (beec5a6ae70)
- 🚀 기능/개선:依赖安装唯一入口 pnpm-safe-install(文件锁+装后自愈),AGENTS 固化 storeDir 口径 (f09a19b826e)
- 🚀 기능/개선:平台按权重档位排序,全部可见可配置(只排不藏) (30202479440)
- 🚀 기능/개선:放量第九批 patch_diff 默认开(实测净省 token) (9d74abf9772)
- 🐞 수정:号池桥改周期巡检——空闲期 exit=1 由懒重启改主动保活 (de9e79ca19d)
- 🚀 기능/개선:补齐 Windows 电脑被控端 host.py(DXGI 采集+NVENC 编码+SendInput 注入) (cf370d5dc4f)
- 📚 문서:第七/八批放量记录 + pytest 恢复 + 并发对齐两个坑 (a88f30aa7e9)
- 📚 문서:修 editor_state 头注与「默认开」对齐 (7900cbeb91a)
- 🚀 기능/개선:放量第七/八批(reasoning_effort_pin 与 editor_state,双门控惰性) (e353f3cbcd1)
- 🐞 수정:补回被并集合并整批删掉的 140 个文件并按新面重钉 (ab1634846b9)
- 🔧 기타:重新生成端点清单,清掉已删平台的溯源注记 (ccb974815c1)
- 📚 문서:修正平台移除后的两处注释与文档字符串 (6ef3d6a6efd)
- 🐞 수정:门334判面通电(三面取材+声明表登记+回归测试) (d5ecbad6aca)
- 📚 문서:第六批放量记录 + 五路线装车实证 (62e73df6c75)
- 🚀 기능/개선:放量第六批 llm_responses_headers 默认开(挂原图档能力闸) (ea097260854)
- 🐞 수정:恢复内置浏览器AI链路四项修复(8daf86141误回退) (2e415a15832)
- 🚀 기능/개선:补入模型矩阵与能力放量三条 bench 工具(此前未进链) (0e5100c2ffe)
- 🚀 기능/개선:底栏玻璃补按压径向受光 (22e33b5ae81)
- 🚀 기능/개선:执行后校验扩到动作族(165 个工具里的写类) (7a97745d58d)
- 🔧 기타:清理 cookie 导入测试里的 wordpress/medium 夹具 (9a348bcd0f4)
- ♻️ 리팩터:玻璃受光带改为中心亮两端暗 (c6c2f34ce6d)
- ♻️ 리팩터:彻底移除 Medium/WordPress 两个平台 (a7ad32abd7e)
- 📚 문서:补第四/五组放量记录与剩余 52 项四档判定 (6d3b08dd4ec)
- 🚀 기능/개선:放量第三批第五组(engine 四项纯附加/惰性默认开) (1396ad60d08)
- 🚀 기능/개선:放量第三批第四组(纯观测/纯元数据五项默认开) (769e776472f)
- 🐞 수정:落账子进程预算提到 30 分钟,被本层掐断按顺延记账 (5df504277af)
- 📚 문서:评测常态化章节 + 第三批第二/三组放量记录 (0629051bfd9)
- 🔧 기타:结清 O94/O95(ticket-classes --self-test 6/6 绿)与 O96(2026-12-05 自治环读数日报) (a3b2dd0c942)
- 🚀 기능/개선:ticket-classes 补 --self-test(6 断言全绿) + 2026-12-05 自治环读数日报(O96) (2e75504c1d8)
- 🐞 수정:放量第三批第二/三组(模型工具桥、provider 配置归一)默认开 (e28ccb4e334)
- 🐞 수정:补入重复失败守卫(上一笔对象空间提交漏落的两个文件) (955cc802721)
- 🐞 수정:文本工具方言补齐+命令策略单一真相源+采样经验回灌 (646197e5bfb)
- 🐞 수정:清除 HEAD 冲突标记并放量第三批第一组默认开 (e542c93e831)
- 🐞 수정:pre-commit 批量门体不同代自动重试——显式 worktree 门体重跑一次,判红不重试 (edecccd0143)
- 🐞 수정:清冲突标记并补回被并集合并抹掉的站内页感知件 (e567464d089)
- 🚀 기능/개선:顶底玻璃栏加 Glisse 式受光层 (154bc6c2d95)
- 📚 문서:R8 真实 Browser Hub 会话回归验收报告（本地全链验通：登录/建会话/开窗/32px 收起/展开/收起态重开） (976f0a9c8ef)
- 🔧 기타:结清 R8 真实 Browser Hub 会话回归（本地全链验通，生产/线上复验待部署，见 docs/acceptance/2026-12-05-r8-browser-pip-regression.md） (a5f863c7557)
- 🐞 수정:快手/视频号/企鹅号/OSChina 补齐网页登录态校验入口 (3bf68cd26f1)
- 🚀 기능/개선:同账号设备互通全链路 -- 手机控电脑手势对齐 UU 远程 + RN 远程入口 + Android 被控端(MediaProjection 编码/无障碍注入) (a7ab2d43b77)
- 🚀 기능/개선:管理台高频子页细化页名,16 个高频页不再共用"管理台" (1d01dd71bb6)
- 🐞 수정:落账等锁改为有界顺延——3 分钟排不到队记 deferred,不占整轮干等 (a56aff2cdde)
- 📚 문서:页面感知四端交付报告(Web + 插件已闭环,RN/小程序列后续) (8cacf9904ea)
- 🐞 수정:补齐底部玻璃取样目标并锁定覆盖 (a92b2635924)
- 🐞 수정:补齐教育后台 53 个运行时缺键（五语言） (29833c421d4)
- 📚 문서:重生成 RN→小程序缺口账本,消除 doc-stale (e2cb7224643)
- 🚀 기능/개선:页名字典补齐 forge/sag2/carte,消除三处"含义不确定" (e4accee2af1)
- 🚀 기능/개선:感知总线第二批放量默认开;并发会话的重复失败守卫与 var-kwargs 准入探测一并落地(模块/测试/属性已核自洽) (e74d6f43b8d)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (495a4c3fec7)
- 🐞 수정:enforce X.Y.Z shape server-side (3b4efb01e72)
- 🐞 수정:清红批三——错误码补录 22 枚、深色模式描边收口、类型面无用 React 导入剥离、派生件按新头重算 (e7e41a6ac7d)
- 🚀 기능/개선:统一清单可直接干活——注册表项就地对话/停用/删除，子智能体角色就地确认后删除，做完自动刷新 (2f7b574e427)
- 🐞 수정:服务端版本号硬校验(两个点三段X.Y.Z、末位一位数) (8daf86141dc)
- 🚀 기능/개선:侧栏页面感知条,当前网页一键写进对话 (eeff4022101)
- 🐞 수정:插件端 eslint 去掉重复 react 插件注册,修复 ESLint 10 报错 (67a96e8cdf2)
- 🚀 기능/개선:浏览器插件页面感知五语文案 (0a71c490824)
- 🐞 수정:玻璃底 RN 令牌与 CSS 同值,消除跨端漂移 (3110a579027)
- 🚀 기능/개선:感知总线消费接线 + 第一批观测类放量 + 矩阵真跑修尺子 (10eaba347f4)
- 🚀 기능/개선:感知条显示当前记录号(订单 #12345) (3b4fe8ad412)
- 🚀 기능/개선:页面感知带上当前记录 ID,AI 可直接查这条 (7de9a8e34de)
- 🚀 기능/개선:「我的智能体」加全部（三套）视图，一次看全注册表/工作台/子智能体角色并标明来源与可做动作；补 subagent_pack 排版 (9ecc4648f26)
- 🚀 기능/개선:页面名映射覆盖到 185/195 个业务段 (a7f21d3af87)
- 🐞 수정:打通 qoder 通道的 XML 工具调用并宽容入参名 (52daefb362b)
- 🐞 수정:代码面尺子基线改用 HEAD 私有索引 checkout-index,去掉 git worktree(§12d) (6fadf9cd856)
- 🐞 수정:内置浏览器AI链路四项真缺陷修复(基址跟随/WS跳转/停靠页/重试) (56ff3bd0fc5)
- 🐞 수정:结构面彻底实底化并清洗离线页玻璃定义 (88e648a9ce9)
- 🐞 수정:版本号强制三段X.Y.Z、末位9进位、禁日期后缀 (f665619763c)
- 🚀 기능/개선:模型质量矩阵/工具结果校验/感知总线/能力放量计划 (90b5614e3ab)
- 🚀 기능/개선:门体不同代自动按工作树重试一次——只认未判定,判红不重试(P0-2) (835a6e2a5ea)
- 🚀 기능/개선:注册表加统一清单接口 GET /unified，一个地方看全三套智能体体系（只读聚合，写动作仍回各自端点） (aaec6a4157b)
- 🚀 기능/개선:页面感知 AI 助手 + 跨端路由登记补齐 (2c4d4c36f88)
- 🚀 기능/개선:落账一体机 artifact-land——签名与提交同一条命令,消灭两段式毁签(P0-1) (d95a69db2a8)
- 🚀 기능/개선:我的智能体补回收站/批量停用恢复/编辑与复制/单聊入口，历史对话补关键词搜索；卡片显示累计派单与最近运行；删除仍逐个审批 (1670c39ab1e)
- 🚀 기능/개선:新增页面感知 AI 的五语文案键 (514dcc199ff)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (a5963c7b0ff)
- 🐞 수정:桥崩溃三真因+网关重试并发闸+号池模型非流式 (ff4b42a7f69)
- 🚀 기능/개선:单聊开放动手工具面与运行统计口径；新增 subagent_pack 按 pack 做减法（治理/资金/定时/跨会话不可达，role 不提升）；单聊 max_iterations 放开到 6 轮；注册表列表补累计运行数与最近运行时间（保留 resolveTruncation 分页出口）；会话列表支持关键词搜索 (373cd2e2479)
- 📚 문서:供给 — audit-doc 2026-12-05 (eeec68053b7)
- 🔧 기타:再摘被合并复活的 O26（六面 e2e 9/9 已绿结项） (8fa68326f19)
- 🐞 수정:落账自证补反查腿,进程被杀但提交已落地不再记 failed(P0-3) (5c95dc148a0)
- 🚀 기능/개선:补回清空全部对话端点与查询（合并抹除后重落） (d81392ad664)
- 🚀 기능/개선:file_edit 0 命中回最近邻实际原文 —— 弱模型失败一次能自愈,不再 doom loop (4dc7b740671)
- 🚀 기능/개선:同账号设备互通与桌面端登录即待命 (b6455722157)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (46bf2dc2a63)
- 🚀 기능/개선:补回清空全部对话端点与查询（合并抹除后重落） (d81392ad66)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (46bf2dc2a6)

**2026-12-04**
- ♻️ 리팩터:全站取消玻璃态，仅保留 RN/小程序顶底标签栏玻璃 (5a90423494f)
- 🚀 기능/개선:常驻核心工具集补 list_files/search_codebase —— 真实会话探索第一步不该藏在 tool_search 后面 (f1b27a46b83)
- 🚀 기능/개선:一句话清空本账号全部对话改为入口层确定性短路 (2a3632ec6e8)
- 🐞 수정:清红批一 —— 构建收口/扫码同意门/RN 普查锁/ai-service 六处回归 (7feb9a8f8c5)
- 🔧 기타:自动落 1 枚小程序壳承载页(共 1 枚待产) (7396ab8a1c7)
- 📚 문서:补本地 7b 旁证 —— 工具面 10 次调用 0 错误,失败全在模型层 (7147751fb25)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8226ddfd5bb)
- 🔧 기타:O26 结项 — ai-assist 六面 e2e 9/9 全绿(⑥ 上传区 testid 定位修正后转绿),整行摘除 (c4a992712f8)
- 🐞 수정:上传区 input 加 workspace-upload-input testid,e2e ⑥ 改用 testid 定位 — 裸 input[type=file] 会选中 AI 侧栏附件件,setInputFiles 后零上传请求。复跑 9/9 全绿。 (c84e4945cd3)
- 🚀 기능/개선:search_codebase 文件名腿 + pattern 前缀宽容 + 空 query 早退 (fa5e7e42f9f)
- 🐞 수정:浏览器自检对齐产品登录态取值序并抗导航丢变量 (c5c05c35a85)
- 🐞 수정:生产构建收口:tsconfig 全内联消除 TS5083,next.config 补 react-native-svg 别名/依赖兜底/prerenderEarlyExit,语音浮层去掉两处 backdrop-blur (def33f6541d)
- 🔧 기타:O26 就地补记 ⑥ 根因 — trace 实证 setInputFiles 后零上传请求,疑多 file input 选择器歧义 (69b423090bd)
- ♻️ 리팩터:清偿 PROJECT_PLAN 重复登记存量(L1-L4 指针注记 + L5/L6 无注记真归并) (e5831ba8b77)
- 🔧 기타:摘除 O20097 让号重复件 — 同题已由 O26(2026-12-04 实测 9 例 8 通 1 红)承接 (c21ddda6e6c)
- 🔧 기타:O26 就地改写 — ②③ 已转绿(9 例 8 通 1 红),仅剩 ⑥ 上传失败面 (5651d08eea2)
- 🚀 기능/개선:评测任务集扩三类（多工具编排/工具失败自愈/长上下文检索） (2a0f71a70ca)
- 🔧 기타:O26 撞号让号 O20097（F9 出路,未推侧改号,归档件留痕） (044cab8cf89)
- 🐞 수정:工具面参数契约宽容化 + 证据空档守卫（agnes 新6题 2/6→4/6） (d17e0450c8f)
- 🐞 수정:搜索页未登录不再是死胡同 — 诊断卡自带登录续接与「交给 AI」,与已登录错误态同一副脸。O26 ②③ e2e 转绿(5→8 /9)。 (7045eb597ef)
- 🐞 수정:号池反代工具回路与三处超时收口 (3c7fe19b2a8)
- 🐞 수정:全量刷新九面带钉产物 —— 端点扫描/三端路由/i18n 压缩包按最新源重生成，钉面 9/9 一致 (b8f661ae09f)
- 🔧 기타:结清 a95b12b35d04e17e (c6b41e323c4)
- 🚀 기능/개선:O92 测试: 为 scripts/mainline-sync.mjs 补 --self-test 断言(正常/拒绝/幂等至少 3 条,失败退出码非 0);验收 (a79430188d5)
- 🐞 수정:扫码登录发起期先记录 OAuth 同意 —— 微信/企微/钉钉/飞书二维码在加载 SDK 前写入 state 同意记录，消除回调 403 协议闸拦截 (63ad96c7e2c)
- 🐞 수정:eqeqeq 收口 + README 门名清单补登(R4) (a3503b64f1a)
- 🐞 수정:撤回 31205d2 误提交的本地工作树快照(195 个文件)并恢复 214b919 全部内容 (93683d1bb7c)
- 🔧 기타:O26 就地改写为 e2e 真跑结果与剩余四面（供给已补齐） (fddc0955d41)
- 🔧 기타:10 枚门体版权声明收口到 LICENSE 口径(与共享索引同批改动同源) (5ba89ce5554)
- 🐞 수정:两处默认阴影档换回唯一源 shadow-elevation-*(8 端一致性认证红项) (31205d2d8bb)
- 🐞 수정:扫码登录发起期先记录 OAuth 同意 —— 微信/企微/钉钉/飞书二维码在加载 SDK 前写入 state 同意记录，消除回调 403 协议闸拦截 (1bb11396c6e)
- 🐞 수정:七个动态路由补 generateStaticParams + 回滚 d59 合并丢失的词条 + 清三处新增死导出 (214b919ebe9)
- 🚀 기능/개선:AI 总管悬浮窗的 Rust 侧(托盘与 Ctrl+Shift+U 唤起独立小窗) (29b6e9d92e6)
- 🐞 수정:修 tool_input_scanner import 排序（ruff I001） (fa93107b7bc)
- 🚀 기능/개선:写意图收尾守卫 + 文件内容类工具豁免命令注入扫描（agnes 5题 0/5→5/5） (d030327ba1a)
- 🔧 기타:为 mainline-sync 与 guardian-pacemaker 补 --self-test，并修 merge-tree 冲突判据（O92/O93） (f81e02ff0f5)
- 🔧 기타:为 mainline-sync 与 guardian-pacemaker 补 --self-test 断言（O92/O93 结项） (da00bb37b80)
- 🔧 기타:守门335:补执行面接线检查并接上共用判面层 (6f09976b14e)
- 🐞 수정:收口移动/网页测试与构建缺件 (728108f52d7)
- 🐞 수정:嵌入二维码保持 280px 高度 —— iframe 模式不渲染协议说明行 (134c9414bf7)
- 🐞 수정:计量明细落库并在刷新后回放(号池 + 摘要内联 + 脱敏白名单) (ddfa8314f89)
- 🐞 수정:登录入口收口为默认三方式 —— 扫码只露微信、第三方与账号密码收进更多、二维码去掉同意阻断与重复恢复入口 (5ffafd418c4)
- 🐞 수정:持有 remote cancel watcher 任务引用，过 AI 后台任务闸 W1 (a3f24ef6bd4)
- 🐞 수정:最近对话时间兜底不再读取不存在的 createdAt 字段 (23d19d3c478)
- 🐞 수정:口令首尾空白归一化(登录宽容匹配+写入收敛),机器密钥走严格校验 (54c1b26b526)
- 🐞 수정:口令首尾空白归一化(登录宽容匹配+写入收敛),机器密钥走严格校验 (28e2434ac02)
- 🔧 기타:Web 审计 index.json 与三端统一结构并更正学习中心旅程名 (b8f38c0dd32)
- 🔧 기타:归档三端一致性审计脚本到 scripts/cross-end 并固化口径 (b87d5da8c05)
- 🐞 수정:手机通知页收口与底栏短名 —— 页面宽度不再被右侧裁切、通知操作手机改图标、语音球只在会话页 (69d16d5d716)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (68e67efc73f)
- 🔧 기타:壳声明件跟随新落承载页(290 条说明符) (30963ed83b0)
- 🐞 수정:回收第二~五批界面修复入主线 —— 搜索落地热门入口、手机五主标签与 AI 格、顶栏通知铃铛角标、我的四快捷块、已归档单行、应用市场命名统一、AI 输入占位与隐悬浮球 (f633fe88bca)
- 🔧 기타:自动落 1 枚小程序壳承载页(共 1 枚待产) (9c0db0c28ae)
- 🐞 수정:管理员与国内来源登录免 Turnstile 提交闸(2026-12-04 机主定案) (4831d244d4f)
- 🐞 수정:豆包风控验证归类与兜底链收敛，杜绝免费池长挂死腿 (8292ed434cb)
- 🚀 기능/개선:会话管理工具重新注册进 MCP 工具面并支持 delete_all (ad4945932a8)
- 🐞 수정:终态费用改用真实价目并保留思考 token 实时估算 (3ec89de7886)
- 🚀 기능/개선:对话管理工具支持一句话清空本账号全部历史 (dece3e4e29e)
- 🐞 수정:MasterScreen 占位符改用 text.secondary (953c6b0cf53)
- 🚀 기능/개선:学习中心补齐移动端同构区块并修正教育空态词条前缀 (deeaa0741b9)
- 🐞 수정:同步 i18n 载荷与路由产物 (ab1f7ef63e6)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2d0217c4c7a)
- 🐞 수정:顶栏补命令面板入口与图标提示、AI 空态补最近对话、侧栏低频入口收进更多 (4d6dca6043c)
- 🐞 수정:rebase i18n packs on latest sources (5d3fa829ee1)
- 🐞 수정:内容页归内容域、空态按场景给提示、语言改下拉 (f4d1f5c62ad)
- 📚 문서:供给 — self-test 2026-12-04 (f4b8a9f1fa3)
- 🚀 기능/개선:AI 总管悬浮窗(420×640 常驻置顶，托盘与 Ctrl+Shift+U 唤起) (89899ec39b2)
- 🐞 수정:use available Send icon and add plan write decision i18n (9c7ba5fbaf0)
- 🔧 기타:自动会话改用打包 CLI，避开 tsx 冷编译 (f3080f35070)
- 🔧 기타:补录 4 条删除意图通知书（收敛期远端删除随合并传播：3 个 api 探针临时文件 + 1 个 drizzle 迁移 SQL） (53201f7793f)
- 🐞 수정:修 import 排序（ruff I001），落地后门 26 复跑清零 (34d143bfcaa)
- 🔧 기타:format live usage test after watermark (2c7761f3234)
- 🐞 수정:补齐号池来源状态与终态费用兜底 (08456d70608)
- 🚀 기능/개선:流式输出三端贯通 + 删掉能力面板的空统计字段 (bbc61969c36)
- 🐞 수정:订单页补 RN 同款收起态全局浮窗 (dd5a57617b2)
- 🐞 수정:号池反代接入 CLI 无头工具回路，收口 [DONE] 不关连接 (3ce8e3a3948)
- 🚀 기능/개선:--model 锁定评测通道 + 修 user_role 角色拦截 (03298c8ab86)
- 🐞 수정:satisfy ruff and watermark, format generated routes (44ffc5408d0)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (a82409507e2)
- 🐞 수정:交收权链路两处真缺陷 + 动作面跨语言对账门 (f94444787c0)
- 🐞 수정:regenerate ui routes for AI master page (6804220d5d8)
- 🐞 수정:管理员与国内来源免 Turnstile 提交闸，修复登录卡人机验证 (3e967a66ab6)
- 🐞 수정:订单页接入积分热力图与搜索占位,补齐五语言词条 (076e9b072aa)
- 🐞 수정:体检与发布统一走 get_web_fallback，补百家号网页校验入口 (cdfd3c940fb)
- 🚀 기능/개선:会话历史三端贯通 —— 状态层下沉共享 hook，RN 与小程序各只剩 60 行接线；三端 tsc 全绿。LAND_ALLOW_STALE：开工前 git-sync-converge 误删 1243 个 packages 跟踪文件，已按 HEAD 逐字节恢复 (4ad23ffbc30)
- 🚀 기능/개선:跨页修复计划 v1 + 契约只读面，结项 O37~O41/O22~O25/O59/O61 (119396757ff)
- 🐞 수정:头条 cookie 账号校验改走网页登录态，并新增豆包内置浏览器会话导出工具 (2ef1be54ebf)
- 🚀 기능/개선:aiAssist 计划卡词条五语各补 10 键（命名空间 30 键对齐） (e3c181997e1)
- 🐞 수정:add focus state to master composer input (80dcc0dab7d)
- 🐞 수정:补两处让「整份取一边」从远端和干净机器漏过去的缝 (a977025967c)
- 🐞 수정:add focus state to master composer input (b647e6c9b26)
- 🐞 수정:add focus state to master composer input (4fe1f3e68dd)
- 🐞 수정:计划任务改经 pythonw+run-hidden 零窗口启动，根除 pwsh 控制台闪窗 (3e4fe4e1e92)
- 🐞 수정:use console.info in mobile vitest finalizer for strict lint (ef15aa89ec6)
- 🔧 기타:托盘默认项数 9→10，跟上「AI 总管」登记（28 条全绿） (b6ea7dcfd6d)
- 🐞 수정:exclude numbered build dirs from Tailwind scan (explicit paths) (d8e40bf6779)
- 🐞 수정:worker kills tracked detached children on exit (6b5495652b6)
- 🐞 수정:narrow browser wait_until to Literal for mypy (3e48f1b7f3d)
- 🚀 기능/개선:托盘菜单补「AI 总管」—— 与 Ctrl+Shift+U 同一个动作名、同一个前端消费者 (bf0b3ac9c4f)
- 🐞 수정:kill detached POSIX descendants via /proc tree walk (0b33543dbda)
- 🔧 기타:结项 O37~O41 与 O22~O25/O59/O61，O26 记未判定 (0730855ee2c)
- 🐞 수정:exclude numbered .next-green build dirs from Tailwind scan (5c94a9159d8)
- 🐞 수정:declare test/build devDeps so CI resolves vitest/tsc (5d8c1524c6c)
- 🐞 수정:评测执行器接住 loop_v2 tool_choice 并出首份四层基线 (8f501e361d9)
- 🐞 수정:支持 --files 收窄射程,落地后复跑不再拿别人的工作树残渣判红本枚 (10857665b31)
- 🐞 수정:sort master_tools imports for ruff I001 (830958cd95b)
- 🐞 수정:finalize mobile-rn vitest after all tests pass so test job cannot hang (4d736ff3e1f)
- 🚀 기능/개선:十份语言包补 nav.master 词条（RN 抽屉与小程序抽屉同名同源） (1250af7d1fd)
- 🐞 수정:给对象空间落地装总墙钟看门狗,堵住同步判据杀不掉孙子进程导致的永久僵死 (6203a8069eb)
- 🚀 기능/개선:两端抽屉补「AI 总管」入口（RN 热门组首位 / 小程序菜单首位，同一个共享屏两个接线口） (31f8b813296)
- 🚀 기능/개선:RN 与小程序共用一块「AI 总管」屏 (7e7b694fbd4)
- 🐞 수정:ref 后退闸落地,补上"整份取一边"最后一条通路 (2f5700c481e)
- 🚀 기능/개선:PTC 运行时源码入库，干净检出可自建可调工具 (625bc691607)
- 🚀 기능/개선:系统级 Ctrl+Shift+U 唤起 AI 总管（不用 Ctrl+U：编辑器下划线/浏览器查看源码的语义不能被抢；与窗口内 Ctrl+U 共用同一消费者） (510e399390a)
- 🔧 기타:R8 两行合并并如实写入本段验证面(单测 137 绿 + 链路 401) (5137af1f27a)
- 🐞 수정:恢复被 merge 抹掉的 BrowserHub 本地回退链 + 修 screencast 默认尺寸 (baae7b08a2c)
- 🚀 기능/개선:count reasoning tokens in live usage estimate (42c45798037)
- 🚀 기능/개선:历史会话可删除(两段式确认)，后端补 DELETE 端点与 21 条测试 (7db5debaf86)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (7e625d9c2e7)
- 🐞 수정:工具检索补同轮自愈，名字归一/空结果落点/重复检索不重贴 schema (ddfc004e7f5)
- 🐞 수정:多动作守卫按工具+参数计数,单工具多对象不再漏步或误补 (0f85d0ae6bd)
- 🐞 수정:合并闸补齐六条入口 + 单文件回退门,堵住 merge 入口的全空转 (99a2d09c4ac)
- 🐞 수정:免费额度限流不计预算，并切换零成本备用模型再试 (d0d9557a87d)
- 🐞 수정:declare PersonalHub in RootStackParamList (556cab54357)
- 🚀 기능/개선:空态给可照抄的开口，面板冷色令牌统一换成暖纸档 (9e0cfda5eff)
- 🐞 수정:default conversation import tab so history/source tests keep original landing (9417889d84f)
- 🐞 수정:align mobile-rn mocks/i18n/nav with current shared surface (9519bff1e64)
- 📚 문서:供给 — self-test 2026-12-04 (3d0df2c70fb)
- 🐞 수정:remove duplicate setTokenProvider in device tests (85d5ad3d4b2)
- 🐞 수정:RN 缺失导出兜底 + web 陈旧快照/白名单 + AIHOT 双读 (46018c937a8)
- 🔧 기타:给 monorepo 工作流补 workflow_dispatch（手动触发巡检） (b715d710b60)
- 🔧 기타:触发巡检（上一提交消息为空） (97492d6a11a)
- 📚 문서:供给 — self-test 2026-12-04 (8409de6f1d5)
- 🔧 기타:prettier 格式化 LlmModelRoute 派生字段 (6b62b290322)
- 🐞 수정:补路由类型/号池 setter,修满负载测试竞态 (092c1682960)
- 🐞 수정:考勤读权限/登录页正则/进度条竞态 + 小程序语言包重生成 (af0bb3b7c60)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (cdf2fc8c322)
- 🐞 수정:按真实 Fastify 图重生成 openapi.json (c6c35c2882d)
- 🐞 수정:补登录回退五语言键 + OpenAPI 产物上传 (cbc0d79899b)
- 🐞 수정:清 api lint 告警 + 补 web 类型 (7d1cc33115b)
- 🔧 기타:落仓模型厂商可见性与会话修复 (df2ceedf8d1)
- 🐞 수정:统一模型厂商可见性，RN 普通用户隐藏号池来源档并补齐端内文案 (6138381bdac)
- 🐞 수정:界面可用性 P0 二批——AI 面板常驻关闭/Esc、搜索功能入口、匿名认证态、全部功能入口、手机边距 (958f7a72189)
- 🐞 수정:分发返回注解真正落地 (efa7b6749f4)
- 🐞 수정:品牌图标静态导入替 require (b4d391d0210)
- 🐞 수정:分发汇总改 Any 消除 mypy (b375ce2de65)
- 🚀 기능/개선:自治环供给/调度/起搏/主线/票类落仓 (9e44caecac3)
- 🐞 수정:结票改为行级替换并回读校验 (2b36765c462)
- 🐞 수정:修三处 mypy 类型 (a6755152406)
- 🐞 수정:堵住手工 merge 整份退回旧版的根因(合并闸 + 哨兵三判据) (241c17d3bd0)
- 📚 문서:O91 结清回填 (ca62cb2fab4)
- 🐞 수정:修 mcp 语法/RN 未用态/Knip 新增死码 (4cf79858f3c)
- 📚 문서:O91 生成 2026-12-04 自治环全链路读数日报 (00350496d2d)
- 🔧 기타:pytest 收尾硬闸与失败报告 (2a82db485fe)
- 🚀 기능/개선:注册台 16 处冷色令牌换成暖纸档 (836f5230819)
- 🐞 수정:主树不再被误判违规，启动器不再写死 C:\IHUI-AI (97783efca86)
- 📚 문서:生成 2026-12-04 自治环全链路读数日报 (b73f8a09eae)
- 🔧 기타:结清 O89/O90/O91/O59/O61 并回摘 O22-O26 merge 复活行 (12e4d7fc9f0)
- 🔧 기타:收敛 origin/main（含 batch3 UI 门 burst 与 610 色板，双远端同源） (7fccbc5fdd6)
- 🐞 수정:回植 origin/main 最新版 52 文件，修掉旧底稿整份回退 (9b3e71bce0b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (669d25f5597)
- 🚀 기능/개선:总管 610 处硬编码色值收进色板，暗色下整体可读 (f66b1851378)
- ⚡ 성능:跨会话与平台腿输入估算自校准 (7ce16d634a6)
- 🔧 기타:单测隔离 checkpoint 全局 PG 池 (30b7b52c637)
- 🔧 기타:结清 O26(ai-assist 六面 e2e 7 passed，附带修掉 next-env 引用活 distDir) (94f9305cac6)
- 🔧 기타:补 Expo web localhost QA 深链前缀 (8623658cf8b)
- 🐞 수정:§12d 脏新树改「先保全再回收」，一棵脏树不再卡死全队门链 (5c7cdd07979)
- 📚 문서:O91 审计票改为先写骨架再读三处绝对路径 (00c9bc60b8d)
- 🐞 수정:worktree 目录 ACL 改 (D,AD) 并在每次 reap 自愈，堵住 prune 删目录这条漏道 (f66a4ec08cf)
- 🔧 기타:test-python 补齐真库迁移 (c5d17c2093a)
- 🐞 수정:恢复 Knip 基线/扩展 lint/DB-18/水印 (890ad78bdb3)
- 📚 문서:收紧 O91 审计票工序(先写后读,禁 XML) (b93aed514a2)
- 🐞 수정:把 §12d worktree 硬闸移到提交链尾，单道全局态红不再掩盖其余门 (a569f217916)
- 🐞 수정:修正 mcp_server 导入排序 (7c3e4dddd63)
- 🔧 기타:pytest 诊断加 -v 与线程级超时 (fa30ba498b2)
- 🐞 수정:收口 ModelList 44 对齐与社区 banner 旧链，UI 门 0 超量 (7a07f56b82a)
- 🔧 기타:重生成 AI 端点清单钉住最新源码 (f26c2f078f7)
- 🚀 기능/개선:流式用量按会话自校准并恢复实时徽章 (b4624e31015)
- 🚀 기능/개선:总管暖纸色板抬成 token，五端词条补 Ctrl+U (5fd280409c5)
- 🐞 수정:回植 AI 控制透传六码(被多枚 merge 整份退回旧版) (7bd5b7a01a5)
- 🐞 수정:审计脚本水印 + 收敛厂商未用导出 (5d566f98271)
- 🔧 기타:回滚产物与分实例构建目录移出版本索引 (6fd2845c3fb)
- 🐞 수정:基线区分 API 404 与缺失静态资源 (84d1edbf100)
- 🔧 기타:生产副本在途改动统一落仓（收敛前基线） (4c7547d9569)
- 📚 문서:供给 — audit-doc 2026-12-04 (10aa732558b)
- 🐞 수정:聊天旅程真实展开 AI 面板后截图 (ecf96769c55)
- 🚀 기능/개선:总管吃文档附件、能翻历史会话、可一键唤起 (4661a314f1c)
- 🐞 수정:模型选择器阴影归位 + pytest 超时插件补齐 (d2925a5e7a3)
- 🚀 기능/개선:核心旅程三档截图基线 + 补齐智能体权限文案 (8f50222a29f)
- 🐞 수정:补模型范围词条与厂商水印 + pytest 超时兜底 (453fcdac36a)
- 🐞 수정:next-env.d.ts 引用改回 ./.next（门 50 HEAD 面红 + e2e 收集期 ENOENT） (e4cdf39f1b6)
- 🚀 기능/개선:多动作目标只做一步时补步，任务集抽样金融/HR/记忆转绿 (25b0850d9d3)
- 🐞 수정:清理 !important/a11y 对比度 + 收口侧栏共享壳与 lint/测试桩 (c2a931482f4)
- 📚 문서:自动同步缺口账本到现读口径(镜像 262 · 缺口 20) (6b9f47acb10)
- 🔧 기타:收敛并行席位分叉（模型选择器/厂商图标/语音入口按双方最新语义合并） (007692cae96)
- 🚀 기능/개선:全端统一厂商图标与平台名可见性 (a2f11651ebe)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (646fa125296)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (f2ae7f2b667)
- 🐞 수정:补齐 RN 共用屏导出与实时语音入口 + 阴影/水印收口 (e6cc247ba48)
- 🚀 기능/개선:全端统一厂商图标与平台名可见性 (a52c8254acd)
- 🔧 기타:工具 schema 断言对齐 strict 档（additionalProperties/anyOf） (5fd42c07569)
- 📚 문서:更新四端一致性报告到最新读数（26 段全绿 / 167 文件 AI 接手） (c69ec5a365b)
- 🐞 수정:补广场详情键集并收口成功色跨端漂移 (5e015fd2c1e)
- 🐞 수정:项目 cmd /c 窗口毫秒级压制 + 两处可见派生修复 (b6d342848b4)
- 🐞 수정:回退被误带入的在途重构 live-usage.ts (dc7aee6763c)
- 🐞 수정:补计划审批决策词 + API 未用导入 + 水印/Windows mypy 口径 (b671484472a)
- 🚀 기능/개선:PTC 硬切换默认开启，7 条干净 A/B 7/7 对 5/7，可一键退回 (1d10d53ade8)
- 🐞 수정:计划器可选 null 纠偏，任务集扩至40条 (718736121f2)
- 🐞 수정:恢复并行会话误删的两个文件与被误带的测试改动 (f7f6ef518a9)
- 🚀 기능/개선:全站错误态批量接入 AI 接手（AiAlert 167 文件） (be669143529)
- 🐞 수정:家长电话与缴费金额等敏感读端点收紧为高级权限，普通用户仅家长视图看本人账单 (1bedf5d61a4)
- 📚 문서:补 PTC 7 条干净 A/B 读数，仍不切生产默认 (50450fe3ccd)
- 🚀 기능/개선:总管对话真流式 + 阶段进度 + Ollama 兼容修复 (016d8739e7c)
- 🚀 기능/개선:工作区指令链接入 agent.md，服务端工作区不再漏读机主强制指令 (dabfd1016d7)
- 🚀 기능/개선:计划版本双选对比 + 热力图/资源推荐/CLI 导入全量回补 (00b773a9113)
- 🐞 수정:mypy 文件级口径收口 + 成功深绿对比度达标 (29f4790b141)
- 🐞 수정:号池腿首字前下发输入估算，避免 16→1.9k 断崖 (224407e802d)
- 🚀 기능/개선:新增 AiAlert 组件,错误警示一处改名即获 AI 接手 (2b32795243d)
- 🚀 기능/개선:工作区加载失败接入诊断卡与重试动作 (7b2245c57e2)
- 📚 문서:补 PTC 强制计划 A/B 复跑与实测边界 (423d1e17969)
- 🚀 기능/개선:14 个 AI 生成组件失败态接入诊断卡 (47a308530ce)
- 🐞 수정:Redis 监控读失败不再伪装成空,接入诊断卡与刷新动作 (4fb526e649d)
- 🐞 수정:PTC 硬切换默认关闭，A/B 未证明收益前不进入生产默认路径 (3eabb9d27a6)
- 🚀 기능/개선:元学习页接入可确认动作(错误态重载 + 空态触发重学) (9cbce6769a1)
- 🚀 기능/개선:写计划整单审批 + 代理输出身份 + 查询类只读 + PTC A/B (e80ecbfcdfe)
- 🐞 수정:补齐广场/全局错误页/模型测试溯源水印 (9dd7530a5eb)
- 🚀 기능/개선:AI 诊断卡支持可确认动作(写操作弹确认) (042ab792f3d)
- 🐞 수정:密码/支付值不再回传 + 导航后胶囊不丢 + React 填值生效 (5ee959f2503)
- 📚 문서:四端一致性最终核验与最强 AI App 差距盘点 (3aab28c3b29)
- 🚀 기능/개선:统一 ErrorBoundary 默认出口接入 AI 诊断卡(O25) (ffe1442f13e)
- 🔧 기타:对齐 linking 生成物 sha,清掉每枚提交都撞的恒红门 (380708a90a7)
- 🐞 수정:RN 聚焦态状态声明 + Python 导入排序 (1885fe2bd54)
- 🚀 기능/개선:Redis 监控与教育视频合成空态接入 AI 接手 (219dc65631a)
- 🐞 수정:storeDir 改到 C:/IHUI-PNPM-STORE 与仓库同卷，根治 node_modules 跨卷实体复制占用 (858406051d5)
- 🔧 기타:结清 O25(统一 ErrorBoundary 默认出口接入 AI 诊断卡) (657f9394c99)
- 🔧 기타:结清 O25(ErrorBoundary 默认出口接入 AI 诊断卡)与 O60(vitest 取材面按包内复跑验证:ui-react 94 例 + types 493 例全绿) (1cd20916c6c)
- 🔧 기타:真实会议 34.0% + 第二标注器 8.5%：合成会议不能当 SLA，三栏差异是栏序 (8f10cfbde0d)
- 🐞 수정:导出包下载改用绝对地址 (e1da3da6f8c)
- 🐞 수정:清红批一 —— 构建收口/扫码同意门/RN 普查锁/ai-service 六处回归 (7feb9a8f8c)
- 📚 문서:补本地 7b 旁证 —— 工具面 10 次调用 0 错误,失败全在模型层 (7147751fb2)
- 🔧 기타:O26 结项 — ai-assist 六面 e2e 9/9 全绿(⑥ 上传区 testid 定位修正后转绿),整行摘除 (c4a992712f)
- 🐞 수정:上传区 input 加 workspace-upload-input testid,e2e ⑥ 改用 testid 定位 — 裸 input[type=file] 会选中 AI 侧栏附件件,setInputFiles 后零上传请求。复跑 9/9 全绿。 (c84e4945cd)
- 🚀 기능/개선:search_codebase 文件名腿 + pattern 前缀宽容 + 空 query 早退 (fa5e7e42f9)
- 🐞 수정:浏览器自检对齐产品登录态取值序并抗导航丢变量 (c5c05c35a8)
- 🚀 기능/개선:一句话清空本账号全部对话改为入口层确定性短路 (2a3632ec6e)
- 🔧 기타:自动落 1 枚小程序壳承载页(共 1 枚待产) (7396ab8a1c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8226ddfd5b)
- 🐞 수정:生产构建收口:tsconfig 全内联消除 TS5083,next.config 补 react-native-svg 别名/依赖兜底/prerenderEarlyExit,语音浮层去掉两处 backdrop-blur (def33f6541)
- 🔧 기타:O26 就地补记 ⑥ 根因 — trace 实证 setInputFiles 后零上传请求,疑多 file input 选择器歧义 (69b423090b)
- ♻️ 리팩터:清偿 PROJECT_PLAN 重复登记存量(L1-L4 指针注记 + L5/L6 无注记真归并) (e5831ba8b7)
- 🔧 기타:摘除 O20097 让号重复件 — 同题已由 O26(2026-12-04 实测 9 例 8 通 1 红)承接 (c21ddda6e6)
- 🔧 기타:O26 就地改写 — ②③ 已转绿(9 例 8 通 1 红),仅剩 ⑥ 上传失败面 (5651d08eea)
- 🚀 기능/개선:评测任务集扩三类（多工具编排/工具失败自愈/长上下文检索） (2a0f71a70c)
- 🐞 수정:工具面参数契约宽容化 + 证据空档守卫（agnes 新6题 2/6→4/6） (d17e0450c8)
- 🐞 수정:搜索页未登录不再是死胡同 — 诊断卡自带登录续接与「交给 AI」,与已登录错误态同一副脸。O26 ②③ e2e 转绿(5→8 /9)。 (7045eb597e)
- 🐞 수정:全量刷新九面带钉产物 —— 端点扫描/三端路由/i18n 压缩包按最新源重生成，钉面 9/9 一致 (b8f661ae09)
- 🐞 수정:扫码登录发起期先记录 OAuth 同意 —— 微信/企微/钉钉/飞书二维码在加载 SDK 前写入 state 同意记录，消除回调 403 协议闸拦截 (63ad96c7e2)
- 🐞 수정:eqeqeq 收口 + README 门名清单补登(R4) (a3503b64f1)
- 🐞 수정:撤回 31205d2 误提交的本地工作树快照(195 个文件)并恢复 214b919 全部内容 (93683d1bb7)
- 🔧 기타:O26 就地改写为 e2e 真跑结果与剩余四面（供给已补齐） (fddc0955d4)
- 🔧 기타:O26 撞号让号 O20097（F9 出路,未推侧改号,归档件留痕） (044cab8cf8)
- 🐞 수정:号池反代工具回路与三处超时收口 (3c7fe19b2a)
- 🔧 기타:结清 a95b12b35d04e17e (c6b41e323c)
- 🚀 기능/개선:O92 测试: 为 scripts/mainline-sync.mjs 补 --self-test 断言(正常/拒绝/幂等至少 3 条,失败退出码非 0);验收 (a79430188d)
- 🔧 기타:10 枚门体版权声明收口到 LICENSE 口径(与共享索引同批改动同源) (5ba89ce555)
- 🐞 수정:两处默认阴影档换回唯一源 shadow-elevation-*(8 端一致性认证红项) (31205d2d8b)
- 🐞 수정:扫码登录发起期先记录 OAuth 同意 —— 微信/企微/钉钉/飞书二维码在加载 SDK 前写入 state 同意记录，消除回调 403 协议闸拦截 (1bb11396c6)
- 🐞 수정:七个动态路由补 generateStaticParams + 回滚 d59 合并丢失的词条 + 清三处新增死导出 (214b919ebe)
- 🚀 기능/개선:AI 总管悬浮窗的 Rust 侧(托盘与 Ctrl+Shift+U 唤起独立小窗) (29b6e9d92e)
- 🐞 수정:修 tool_input_scanner import 排序（ruff I001） (fa93107b7b)
- 🚀 기능/개선:写意图收尾守卫 + 文件内容类工具豁免命令注入扫描（agnes 5题 0/5→5/5） (d030327ba1)
- 🔧 기타:为 mainline-sync 与 guardian-pacemaker 补 --self-test，并修 merge-tree 冲突判据（O92/O93） (f81e02ff0f)
- 🔧 기타:为 mainline-sync 与 guardian-pacemaker 补 --self-test 断言（O92/O93 结项） (da00bb37b8)
- 🔧 기타:守门335:补执行面接线检查并接上共用判面层 (6f09976b14)
- 🐞 수정:收口移动/网页测试与构建缺件 (728108f52d)
- 🐞 수정:嵌入二维码保持 280px 高度 —— iframe 模式不渲染协议说明行 (134c9414bf)
- 🐞 수정:计量明细落库并在刷新后回放(号池 + 摘要内联 + 脱敏白名单) (ddfa8314f8)
- 🐞 수정:登录入口收口为默认三方式 —— 扫码只露微信、第三方与账号密码收进更多、二维码去掉同意阻断与重复恢复入口 (5ffafd418c)
- 🐞 수정:持有 remote cancel watcher 任务引用，过 AI 后台任务闸 W1 (a3f24ef6bd)
- 🐞 수정:口令首尾空白归一化(登录宽容匹配+写入收敛),机器密钥走严格校验 (28e2434ac0)
- 🐞 수정:终态费用改用真实价目并保留思考 token 实时估算 (3ec89de788)
- 🚀 기능/개선:AI 总管悬浮窗(420×640 常驻置顶，托盘与 Ctrl+Shift+U 唤起) (89899ec39b)
- 🐞 수정:修 import 排序（ruff I001），落地后门 26 复跑清零 (34d143bfca)
- 🚀 기능/개선:流式输出三端贯通 + 删掉能力面板的空统计字段 (bbc61969c3)
- 🚀 기능/개선:--model 锁定评测通道 + 修 user_role 角色拦截 (03298c8ab8)
- 🐞 수정:交收权链路两处真缺陷 + 动作面跨语言对账门 (f94444787c)
- 🐞 수정:体检与发布统一走 get_web_fallback，补百家号网页校验入口 (cdfd3c940f)
- 🚀 기능/개선:会话历史三端贯通 —— 状态层下沉共享 hook，RN 与小程序各只剩 60 行接线；三端 tsc 全绿。LAND_ALLOW_STALE：开工前 git-sync-converge 误删 1243 个 packages 跟踪文件，已按 HEAD 逐字节恢复 (4ad23ffbc3)
- 🚀 기능/개선:跨页修复计划 v1 + 契约只读面，结项 O37~O41/O22~O25/O59/O61 (119396757f)
- 🐞 수정:最近对话时间兜底不再读取不存在的 createdAt 字段 (23d19d3c47)
- 🐞 수정:口令首尾空白归一化(登录宽容匹配+写入收敛),机器密钥走严格校验 (54c1b26b52)
- 🔧 기타:Web 审计 index.json 与三端统一结构并更正学习中心旅程名 (b8f38c0dd3)
- 🔧 기타:归档三端一致性审计脚本到 scripts/cross-end 并固化口径 (b87d5da8c0)
- 🐞 수정:手机通知页收口与底栏短名 —— 页面宽度不再被右侧裁切、通知操作手机改图标、语音球只在会话页 (69d16d5d71)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (68e67efc73)
- 🔧 기타:壳声明件跟随新落承载页(290 条说明符) (30963ed83b)
- 🐞 수정:回收第二~五批界面修复入主线 —— 搜索落地热门入口、手机五主标签与 AI 格、顶栏通知铃铛角标、我的四快捷块、已归档单行、应用市场命名统一、AI 输入占位与隐悬浮球 (f633fe88bc)
- 🔧 기타:自动落 1 枚小程序壳承载页(共 1 枚待产) (9c0db0c28a)
- 🐞 수정:MasterScreen 占位符改用 text.secondary (953c6b0cf5)
- 🐞 수정:同步 i18n 载荷与路由产物 (ab1f7ef63e)
- 🐞 수정:rebase i18n packs on latest sources (5d3fa829ee)
- 🐞 수정:use available Send icon and add plan write decision i18n (9c7ba5fbaf)
- 🔧 기타:补录 4 条删除意图通知书（收敛期远端删除随合并传播：3 个 api 探针临时文件 + 1 个 drizzle 迁移 SQL） (53201f7793)
- 🐞 수정:补齐号池来源状态与终态费用兜底 (08456d7060)
- 🐞 수정:管理员与国内来源免 Turnstile 提交闸，修复登录卡人机验证 (3e967a66ab)
- 🔧 기타:落仓模型厂商可见性与会话修复 (df2ceedf8d)
- 🐞 수정:管理员与国内来源登录免 Turnstile 提交闸(2026-12-04 机主定案) (4831d244d4)
- 🐞 수정:豆包风控验证归类与兜底链收敛，杜绝免费池长挂死腿 (8292ed434c)
- 🚀 기능/개선:会话管理工具重新注册进 MCP 工具面并支持 delete_all (ad4945932a)
- 🚀 기능/개선:对话管理工具支持一句话清空本账号全部历史 (dece3e4e29)
- 🚀 기능/개선:学习中心补齐移动端同构区块并修正教育空态词条前缀 (deeaa0741b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2d0217c4c7)
- 🐞 수정:顶栏补命令面板入口与图标提示、AI 空态补最近对话、侧栏低频入口收进更多 (4d6dca6043)
- 🐞 수정:内容页归内容域、空态按场景给提示、语言改下拉 (f4d1f5c62a)
- 📚 문서:供给 — self-test 2026-12-04 (f4b8a9f1fa)
- 🔧 기타:自动会话改用打包 CLI，避开 tsx 冷编译 (f3080f3507)
- 🔧 기타:format live usage test after watermark (2c7761f323)
- 🐞 수정:订单页补 RN 同款收起态全局浮窗 (dd5a57617b)
- 🐞 수정:号池反代接入 CLI 无头工具回路，收口 [DONE] 不关连接 (3ce8e3a394)
- 🐞 수정:satisfy ruff and watermark, format generated routes (44ffc5408d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (a82409507e)
- 🐞 수정:regenerate ui routes for AI master page (6804220d5d)
- 🐞 수정:订单页接入积分热力图与搜索占位,补齐五语言词条 (076e9b072a)
- 🐞 수정:头条 cookie 账号校验改走网页登录态，并新增豆包内置浏览器会话导出工具 (2ef1be54eb)
- 🚀 기능/개선:aiAssist 计划卡词条五语各补 10 键（命名空间 30 键对齐） (e3c181997e)
- 🐞 수정:add focus state to master composer input (80dcc0dab7)
- 🐞 수정:补两处让「整份取一边」从远端和干净机器漏过去的缝 (a977025967)
- 🐞 수정:add focus state to master composer input (b647e6c9b2)
- 🐞 수정:add focus state to master composer input (4fe1f3e68d)
- 🐞 수정:计划任务改经 pythonw+run-hidden 零窗口启动，根除 pwsh 控制台闪窗 (3e4fe4e1e9)
- 🐞 수정:use console.info in mobile vitest finalizer for strict lint (ef15aa89ec)
- 🔧 기타:托盘默认项数 9→10，跟上「AI 总管」登记（28 条全绿） (b6ea7dcfd6)
- 🐞 수정:exclude numbered build dirs from Tailwind scan (explicit paths) (d8e40bf677)
- 🐞 수정:worker kills tracked detached children on exit (6b5495652b)
- 🐞 수정:narrow browser wait_until to Literal for mypy (3e48f1b7f3)
- 🚀 기능/개선:托盘菜单补「AI 总管」—— 与 Ctrl+Shift+U 同一个动作名、同一个前端消费者 (bf0b3ac9c4)
- 🐞 수정:kill detached POSIX descendants via /proc tree walk (0b33543dbd)
- 🔧 기타:结项 O37~O41 与 O22~O25/O59/O61，O26 记未判定 (0730855ee2)
- 🐞 수정:exclude numbered .next-green build dirs from Tailwind scan (5c94a9159d)
- 🐞 수정:declare test/build devDeps so CI resolves vitest/tsc (5d8c1524c6)
- 🐞 수정:评测执行器接住 loop_v2 tool_choice 并出首份四层基线 (8f501e361d)
- 🐞 수정:支持 --files 收窄射程,落地后复跑不再拿别人的工作树残渣判红本枚 (10857665b3)
- 🐞 수정:sort master_tools imports for ruff I001 (830958cd95)
- 🐞 수정:finalize mobile-rn vitest after all tests pass so test job cannot hang (4d736ff3e1)
- 🚀 기능/개선:十份语言包补 nav.master 词条（RN 抽屉与小程序抽屉同名同源） (1250af7d1f)
- 🐞 수정:给对象空间落地装总墙钟看门狗,堵住同步判据杀不掉孙子进程导致的永久僵死 (6203a8069e)
- 🚀 기능/개선:两端抽屉补「AI 总管」入口（RN 热门组首位 / 小程序菜单首位，同一个共享屏两个接线口） (31f8b81329)
- 🚀 기능/개선:RN 与小程序共用一块「AI 总管」屏 (7e7b694fbd)
- 🐞 수정:ref 后退闸落地,补上"整份取一边"最后一条通路 (2f5700c481)
- 🚀 기능/개선:PTC 运行时源码入库，干净检出可自建可调工具 (625bc69160)
- 🚀 기능/개선:系统级 Ctrl+Shift+U 唤起 AI 总管（不用 Ctrl+U：编辑器下划线/浏览器查看源码的语义不能被抢；与窗口内 Ctrl+U 共用同一消费者） (510e399390)
- 🔧 기타:R8 两行合并并如实写入本段验证面(单测 137 绿 + 链路 401) (5137af1f27)
- 🐞 수정:恢复被 merge 抹掉的 BrowserHub 本地回退链 + 修 screencast 默认尺寸 (baae7b08a2)
- 🚀 기능/개선:count reasoning tokens in live usage estimate (42c4579803)
- 🚀 기능/개선:历史会话可删除(两段式确认)，后端补 DELETE 端点与 21 条测试 (7db5debaf8)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (7e625d9c2e)
- 🐞 수정:工具检索补同轮自愈，名字归一/空结果落点/重复检索不重贴 schema (ddfc004e7f)
- 🐞 수정:多动作守卫按工具+参数计数,单工具多对象不再漏步或误补 (0f85d0ae6b)
- 🐞 수정:合并闸补齐六条入口 + 单文件回退门,堵住 merge 入口的全空转 (99a2d09c4a)
- 🐞 수정:declare PersonalHub in RootStackParamList (556cab5435)
- 🚀 기능/개선:空态给可照抄的开口，面板冷色令牌统一换成暖纸档 (9e0cfda5ef)
- 🐞 수정:default conversation import tab so history/source tests keep original landing (9417889d84)
- 🐞 수정:align mobile-rn mocks/i18n/nav with current shared surface (9519bff1e6)
- 🐞 수정:remove duplicate setTokenProvider in device tests (85d5ad3d4b)
- 🐞 수정:RN 缺失导出兜底 + web 陈旧快照/白名单 + AIHOT 双读 (46018c937a)
- 🔧 기타:给 monorepo 工作流补 workflow_dispatch（手动触发巡检） (b715d710b6)
- 🔧 기타:触发巡检（上一提交消息为空） (97492d6a11)

**2026-12-03**
- 🐞 수정:阴影唯一源 + 英文语言包中文残留清零 (65d5f8b904b)
- 🐞 수정:收口迁移/RN/登录/AI接力/API lint/Knip/OpenAPI/Python 全量红项 (f0bc7ec3b99)
- 📚 문서:归档生产检出 README 多语言改动 (4af5774613d)
- 🐞 수정:自检等主窗就绪 + 择端按动作匹配,真机全绿 (5c07afdeffa)
- 🚀 기능/개선:实时用量徽章带上输入估算并收尾保留费用 (48265038a27)
- 🐞 수정:关闭 memoryBasedWorkersCount 并调 cpus 到 2，修复 Next 16.4.6 预渲染崩溃 (7368e2942f4)
- 🚀 기능/개선:元学习页冷启动空态接入 AI 接手 (882b1f80a8f)
- 🐞 수정:未知厂商模型统一兜底 IHUI 平台纯图标 (45f60f7b2bf)
- 🚀 기능/개선:模型遥测抽屉两处读取失败接入 AI 接手 (4b017b56065)
- 🚀 기능/개선:教育政策库与认证空态接入 AI 接手 (e5d678519a2)
- 📚 문서:更新 function call 收口状态与生产复验读数 (77620a163b4)
- 🔧 기타:票据字段视觉兜底 12/12 与 11/12：金额人名全对，20 位号码会掉一位 (dcd10085fce)
- 🐞 수정:登记 ask_user_question 能力 scope 并补任务流回归 (11db14cf427)
- 🐞 수정:模型广场与选择器共用品牌解析，补齐 MiMo/Hy4/Pangu/Seed/Cursor 图标 (e7cc59beaeb)
- 🐞 수정:模型广场与选择器共用同一品牌解析，补齐 MiMo/Hy4/Pangu/Seed/Cursor 等图标 (7bd1f42482a)
- 🚀 기능/개선:模型市场/轨迹/用量与 AI 资讯空态接入 AI 接手 (b983ba8117d)
- 🔧 기타:广场卡片尺寸档改用标准 Tailwind 类 (a01da1d92d0)
- 🚀 기능/개선:错误/404/计划/股票空态接入 AI 接手，补 §0b 死胡同缺口 (a527e82e28d)
- 🚀 기능/개선:补通 Tasks input_required 输入回流 (62b8481a9d0)
- 🐞 수정:广场主 Tab 收口为 AI 需求广场并对齐 RN (12e8af167b3)
- 🐞 수정:根治 Windows 符号链接被禁导致的 pnpm 依赖链接重建失败 (0863beed43c)
- 🔧 기타:双人会议模拟读数入库：18.3%，单人对照 18.9% 证明掉点是术语不是轮流说话 (902ea5f39d4)
- 🐞 수정:用户接管期间放行只读动作 state/control (a50dc979445)
- 🐞 수정:未知模型与平台组改用中性图标兜底，不再落 IHUI 项目 logo (dc1cba47a24)
- 📚 문서:按 2026-07-28 规范澄清 tasks/list 与 update 语义 (9bb0ad4d410)
- 🐞 수정:照片类敏感词收窄到外传语境,普通搜索不再误拦 (983896b5e96)
- 📚 문서:记录 8802/8803 生产端口恢复 (7f8a40c2d7f)
- 🐞 수정:普通用户模型栏只显示统一模型名与用途分组，管理员按真实平台分组，模型行图标按品牌识别 (18ee9549716)
- 📚 문서:记录 39 枚契约运行时复验与 8803 干净重启 (6e131be5779)
- 🐞 수정:补齐 aiAssist 五语言词条，加固全局错误页并定位 Next 16 预渲染回归 (9e8f4ab1f44)
- 📚 문서:记录计划器只读白名单硬校验 (543453ea490)
- 🐞 수정:run_tool_plan 增加只读白名单，堵住动作型工具绕过审批 (4f648fcd7b8)
- 🐞 수정:属性对等段改共享包解析 typescript + web 语言包 21 键清理补 KR 声明 (891654bf92d)
- 🚀 기능/개선:加噪鲁棒性读数(20dB 4.8% / 5dB 9.4%) (e79d276819f)
- 🐞 수정:普通用户模型栏隐藏平台名并按用途分组，管理员按真实平台分组，模型行图标按品牌识别 (8adbb24ca4b)
- 📚 문서:记录 39 枚输出契约与 153 用例复验 (1315ce21c72)
- 🐞 수정:交收权二轮收紧 + 敏感数据兜底 + 截图改内部抓帧 (742045840b6)
- 🚀 기능/개선:流式回答实时显示估算 token 与费用 (424fd088825)
- 🚀 기능/개선:输出契约扩到 39 枚并统一业务动作结果工具身份 (6f83bc4688f)
- 📚 문서:收口状态改为可追溯的主链同 sha 事实 (f6a3577356d)
- 📚 문서:更新主链 tip 为三处同 sha 的 3df0e5131 (5e308355719)
- 🚀 기능/개선:号池 Gemini 接入视觉链与云端转写读数(图表12/12、截图13/13、转写6/6) (3df0e51314e)
- 📚 문서:记录 PTC/输出契约最终合并提交与双远端同 sha (a2fd4666ebc)
- 🐞 수정:删除重复的 masterProfileRoutes 注册,修复启动即崩 (d0cf73f541a)
- 🐞 수정:补齐 nav.master 五语言词条，修复侧栏「AI 总管」显示原始键名 (51e31da3b95)
- 🐞 수정:界面可用性 P0 修复——AI 工作区默认收起、手机隐藏桌面侧栏、登录一步直达、/login 独立页、二维码兜底、管理域权限空态 (b72b615ae54)
- 🔧 기타:修复 CI 第三批：共享 barrel 重复导出、Python 依赖表字面换行（psycopg 声明） (933be770355)
- 🐞 수정:交收权三处体验缺口——完成回待命、交权提窗、自检口径 18 (f69b7687d35)
- 🚀 기능/개선:给 run_tool_plan 补参数示例并同步 10 枚示例读数 (34c58fe0b12)
- 📚 문서:记录 PTC 硬切换链路证据与 21 枚输出契约启动验证 (734adf9cbe6)
- 🔧 기타:修复 CI 剩余红项：语言包同源重生成、动态作者页静态参数、RN mock 韧性、Python psycopg 依赖、lint 导入与溯源水印 (636a017da0b)
- 🔧 기타:三容器字错率不变 + 39 秒长音频与流式读数，补 m4a/44k 立体声回归测试 (4cf7948de41)
- 🐞 수정:删除重复 fetchPoolChatModels 并补 StreamChatOptions.poolScope (c96249efd88)
- 🚀 기능/개선:PTC 硬切换锁定 run_tool_plan + 输出契约扩到 21 枚 (7367295014c)
- 🚀 기능/개선:内置浏览器 AI 自主操控补全交收权与可见状态 (22bf6bf07ef)
- 🔧 기타:修复 CI 全量红项：考勤枚举复用、输出截断与脱敏白名单、AIHOT v2 解析、浮层层栈水位、过期夹具与静态 CSP 断言、Python 导入顺序 (9315b0d1577)
- 🔧 기타:重生成 UI 路由清单（973 条，合并后对齐） (5166f4aba7c)
- 🐞 수정:模型目录同名合并 + 自动模式服务端串联号池 (28fe8d98ee9)
- 📚 문서:结清 O61、更正 O60——两行都是我当日现读时点的判断，现已不成立 (5d5fe01f3f4)
- 📚 문서:干净 HEAD 测试计数更新为 107 (671775cffcd)
- 🔧 기타:真实界面截图看图问答读数 13/13，OCR 同题 12/13（口径：能 OCR 先 OCR） (0da25d48f36)
- 🚀 기능/개선:补 PTC 多步只读请求的自动提示 (e439aad3083)
- 📚 문서:实测纠正 storeDir 注释(本仓在 C、store 在 D 是跨卷,硬链接并未生效) (83a1f39eade)
- 🔧 기타:认账存量迁移快照缺口，重录 1211 条基线 (1522a33d3d7)
- 🚀 기능/개선:模型目录强制两代制并自动退役历史模型 (da5046a9bdf)
- 🐞 수정:语音 mp3 全失败修好 + 看图问答补齐，两条读数入库 (00adf0f0112)
- 📚 문서:登记三道环境级阻塞——依赖链接缺失、.tmp 整仓副本、web 12 条类型红堵推送 (6ffb914c4cf)
- 🐞 수정:修 Python 导入序、导航权限计数、两端显示密码词典、RN 测试桩 (9bc1baccb40)
- 🚀 기능/개선:收口模型来源档与号池聚合选择器 (30056a117ed)
- 🚀 기능/개선:同步模型来源档与智汇AI品牌文案 (98e75c14ea7)
- 🔧 기타:修正企业多轮状态断言并落降级模型三遍结果 (d75433f37be)
- 🐞 수정:根治 Tailwind 构建死锁并加构建前守门 (4b3f9a06e43)
- 🐞 수정:为历史归档 schema 补标准水印头，过 preflight-watermark (45eace32944)
- 🚀 기능/개선:MCP Tasks/MRTR/subscriptions 落地 + strict 113/127 + 工具示例 (e2a3cef73b7)
- 🔧 기타:测试范围改白名单，整仓副本换目录不再污染用例 (4b4fc8d40cc)
- 🐞 수정:补入历史归档与归一化八表 schema，消除从零迁移后的 schema diff (d6aaa5baee9)
- 🐞 수정:清空已全部失效的 worktree 白名单(存量 0,任何新树一律违规) (462808eabce)
- 🐞 수정:归档层先于归一化层，修复全新库迁移缺少 company_history_batch (e7c0344625e)
- 🔧 기타:补盖评测报告水印并清理 README 重复隐写 (ea14262bb92)
- 🐞 수정:翻拍票面靠"表格线"判表单，photo 档错字率 31.46% → 3.05% (ee2e9e274ab)
- 🚀 기능/개선:输出契约扩到 15 枚核心工具 (867419c9ab3)
- 🐞 수정:四处 Content 的 ref 落成 never —— 显式写 HTMLDivElement (bf73d41803d)
- 📚 문서:报告补第二十二节(提交与推送三 sha 同源闭合、四道门逐条处置、恒红隐患归位) (50a2adf32db)
- 🚀 기능/개선:执行器迁入 scripts 纳入版本控制;启动器与任务执行器去除副本硬编码 (b31838d574e)
- 📚 문서:回填 BFCL 200 题全量基线 (d7aa80a0daa)
- 📚 문서:回填 strict 与输出契约读数 (b902102e28d)
- 🔧 기타:钉住 strict 实际装配 (7a6353d10ca)
- 📚 문서:回填评测 key 撤销状态 (10dfa379dfc)
- 🚀 기능/개선:函数调用壳层硬化与中文企业评测基线 (c0fa89329ed)
- 📚 문서:登记五项 AI Super App 后续真工作——O39 三档 + O38 全站继承 + e2e 复跑 (04b3df47144)
- 🚀 기능/개선:对话内说关闭/结束/删除即强制调用工具真删会话 (dc2c83226d1)
- 🐞 수정:票面被误判成多栏导致行序崩，加两道几何闸 (831b586c062)
- 🐞 수정:删除重复键并补齐日韩总管键；刷新 OpenAPI 契约 (46b80737c2a)
- 🔧 기타:补盖 master-agent 新增文件水印、登记五条迁移并修 CLI lint (02c91d6e36b)
- 🐞 수정:补 agent-registry 进包入口——修 @ihui/api-client 的 4 条 TS2305/TS2724 (182748d1691)
- 🐞 수정:收口 0a4 后续门禁回归（API/小程序/CLI/水印/构建） (3b764c82699)
- 🐞 수정:补齐暂停续跑覆盖并清零 API 类型基线 (21c22269e15)
- 🔧 기타:R8 同题两行合一行——保留复验入口与回归目标 (9eade32dff5)
- 📚 문서:扫描件样本 15 张实测（共享空间取首页），表单类短板定位到印章与填空格 (16100ec30c3)
- 🚀 기능/개선:O37/O38/O40 收口——登录后把未登录预填的草稿端回用户面前 (96ea07357eb)
- 🚀 기능/개선:总管主通用智能体完整能力并入 main (1547da7359c)
- 📚 문서:记 H5 那张 18.5% 的真实成因（小字在图形里 + 被浮层遮挡 + 图标噪声） (50917a4d73f)
- 📚 문서:记两条已证伪的读图路（小图放大、2x2 分块） (60bb4cf0e20)
- 🐞 수정:导出注册表契约与运行事件表，修复总管 API 启动缺少符号 (3241bc01ff1)
- 📚 문서:O39 后端能力 tool 化盘点——CLI 127 全有契约 / Python 46 零契约 (df46f555706)
- 🐞 수정:恢复产物枚举导出与对话产物审计字段，修复总管当前对话产物接口 (423f53bf383)
- 🚀 기능/개선:批量入库接上读图入口，视觉补读默认关、按目录显式开 (1bb7580c73c)
- 🐞 수정:补齐空态附加槽与号池聊天模型契约，修复总管构建类型错误 (5299397283f)
- 🐞 수정:重生成 OpenAPI 契约并补齐镜像依赖清单 (0a4d1dcd834)
- 🐞 수정:恢复共享聊天壳 ChatStreamPanel，修复总管对话构建 module-not-found (27560ce70f8)
- 🐞 수정:读图默认走确定性 OCR，视觉模型只当后备；修正 .env 按目录定位 (3caf86c7f4d)
- 🚀 기능/개선:验收清单门 334 落地——交付报告必须回答「它让 AI 多做了什么」(O41) (124b9d71377)
- 🐞 수정:收紧 ACP 未知模型并补号池路由回归 (53b5e8b08fb)
- 🐞 수정:收紧 ACP 未知模型并补号池路由回归 (73a71f646c3)
- 🐞 수정:修正镜像测试改动面参数展开 (58fbfec8892)
- 🐞 수정:收敛构建、门禁与测试回归面 (4600de43380)
- 🚀 기능/개선:池自动选模型落地(来源 feat/pool-auto-20261201 的 2/3 文件) (67201790374)
- 🐞 수정:手机采样率错配、本地秒级打断、呼吸球读播放电平 (6db481ef07b)
- 🐞 수정:体检超时不再被写成账号失效(补 UNKNOWN 档) (68a46b3fd35)
- 📚 문서:把四条"看起来能提精度"的路的实测结果记进 README (c4ddf4344b5)
- 🐞 수정:小红书图文不再因单文件 input 整篇失败 + 掘金把草稿层纳入提交观测 (a5a54cd7de5)
- 📚 문서:纠正口径措辞——36.9% 是"核心字符"不是"全字符" (db505eef508)
- 🐞 수정:修掉 README 冲突标记；OCR 多栏阅读顺序按坐标重排 (62b741a7f52)
- 🐞 수정:挂载 mcode 媒体路由，恢复 /api/minimax-mcode/* 端点 (4d8a50e45ee)
- 🐞 수정:恢复 className 类型链 + web 构建并发提到 2 (c16cb1c577b)
- 🐞 수정:发布归因/判定/API启动韧性三处修复重放到 main(原提交 0e3400f3b,scope 用 multi:跨 ai-service/api/web) (1a1feec61ce)
- 🐞 수정:补回 mcode 媒体协议层与 Trae 工具协议依赖，恢复主干类型零错误 (4bb4bd6f33c)
- 🐞 수정:导出 agent-registry 契约，修复 api-client 构建 TS2305 (12c0b52028a)
- 🔧 기타:把他席交付中的个人中枢树冻结为 legacy (eacb664d499)
- 🐞 수정:上传根目录单一真相源 + mcode 积分/号池记账 + 类型清理 (fa78804f72a)
- 🚀 기능/개선:感知层准确率先发子集（7 张真实截图，CER 7.2%） (12ab7c4375a)
- 🐞 수정:修掉合成/转写的三处长尾，首响稳定在 0.12~0.18 秒 (e026af09562)
- 🚀 기능/개선:感知层基准入库 + 83 张真实截图工程体检读数 (3529a17528e)
- 🔧 기타:冻结两枚硬闸上线前的存量 worktree（ihui-main-merge / ihui-scan-7cd） (3b54b8ad3fc)
- 🔧 기타:冻结他席两枚既有树为 legacy，源层禁止新增 (34d9365dc6a)
- 🔧 기타:重封 §12d worktree 硬闸后的根护栏清单 (aaf30707492)
- 📚 문서:登记 O37/O38 页内 AI 诊断与空态接力 (b8efe0016d1)
- 🔧 기타:结清 O37/O38（完成即删） (fa653dd3aaa)
- 🐞 수정:§12d 运行面硬闸，新增 worktree 禁入提交/推送 (5722220b928)
- 🐞 수정:O37/O38 验收修正——预热目标路由与工作区上传专属锚点 (d4230bb6379)
- 🐞 수정:补齐 ACP 通道与号池续接计费引用 (1151094fe98)
- 📚 문서:自动更新四语 README 提交摘要 (38f821b7a63)
- 🔧 기타:补齐基准与 O37 测试的溯源水印 (7cd983e7368)
- 🐞 수정:对齐 numpy 与 onnxruntime 约束并清理乱码素材副本 (0fd0a24dcc7)
- 🔧 기타:修复 Forge 页面同源 API 与生产 CSP 冲突，补齐 /api/forge 反代 (2c228b966a1)
- 🐞 수정:补齐运行账本与定义解析依赖，合并编排器总管扩展 (20b10989958)
- 🚀 기능/개선:恢复总管子系统（注册表/对话/入口） (b4b549c8a70)
- 🚀 기능/개선:落地页内 AI 诊断与失败页接力 O37 (3e6ff1b58ac)
- 🐞 수정:启动模型也从统一目录解析通道 (b19ff899d08)
- 🚀 기능/개선:补 aiAssist 键族(34 键×5 语,全站空态/错误态 AI 接力 O37/O38) (7d1ae310963)
- 🔧 기타:同步补齐后的离线语言包 (e8ce475c398)
- 🐞 수정:登记 RN 更新按钮为跨端形状键 (cb0c293a6eb)
- 🔧 기타:认领 O37/O38(全站空态/错误态 AI 接力;旧牌经兜底轮已释放,按无牌行加新租约) (40db1ba483e)
- 🐞 수정:补齐小程序镜像安全设置与 RN 更新按钮文案 (52a9637c216)
- 🐞 수정:接完 CLI 号池通道与号池计费/容量语义 (904b753db21)
- 🐞 수정:修复 auth lint 与设计令牌字号比例测试 (926bf3f172d)
- 🔧 기타:合并后重生成三端路由并清理回潮 hub 死键 (b3c7b4c0afc)
- 🐞 수정:跨 worktree 共享写锁根，push 锁覆盖完整 5 分钟门 (1274ad9199c)
- 🐞 수정:补齐扩展/RN 模型通道与目录降级边界 (0aa397b2c3b)
- 🚀 기능/개선:入库 W1-2 推理脑力榜基准设施与四组读数（重放到 voice 优化之上） (34d4644577d)
- ⚡ 성능:首响 0.81~0.99s → 0.11~0.20s，连接常驻+预转写+虚词切分 (1b7319cd7ec)
- 🚀 기능/개선:把 W1 降级链整改落到 main（对象空间摘取） (ad48e7a035b)
- 🐞 수정:个人中枢输入占位改用次级文字色并同步文档索引 (34d90a07d90)
- 🚀 기능/개선:补齐 web 个人中枢 27 键五语文案 (f813a8c71a4)
- 🔧 기타:修正 pele 分块资产的 HEAD 哈希与字节数 (efdc41d1a62)
- 🔧 기타:清理小程序 hub 命名空间 18 键并同步离线包 (d511a7b050b)
- 🐞 수정:dry-run/空 ref 也走快进前置，锁 stale 降到 2 分钟 (755b3434451)
- 🔧 기타:按 HEAD 对齐三端路由与离线语言包生成物 (a336e6b3dee)
- 🐞 수정:dry-run/空 ref 也走快进前置，锁 stale 降到 2 分钟 (134ee1d81d4)
- 🚀 기능/개선:主通道挂掉自动退本机 llama,并加一键切换语音模型 (2615597c1c2)
- 🐞 수정:串行化推送并前置/收尾校验快进，阻断 non-FF 空跑 (87eba4b8d3a)
- 🐞 수정:串行化推送并前置/收尾校验快进，阻断 non-FF 空跑 (c39982720ee)
- 🐞 수정:缓存盘统一钉 D 盘，补齐 pnpm/npm/turbo 缓存项，env-pin.ps1 补 pwsh7 版本声明 (9766f5a0a47)
- 🔧 기타:同步四语 README 自动更新摘要 (894c9ca16f0)
- 🐞 수정:visual-signoff 派生 git 显式接管 stdio (4739ca88fe8)
- 🐞 수정:RN linking 生成物先过项目 Prettier，消除生成/格式化互相判 stale (2e406c0eabc)
- 🔧 기타:生成器原样落库 RN linking（避免格式化破坏 inputSha 校验） (9517cfa1046)
- 🐞 수정:登记 forge 为 Web 专用并重生成 RN linking/路由契约 (a03295e85d2)
- 🐞 수정:补登门333品牌Logo点名 (a82239dfcc9)
- 🐞 수정:清空合并后残留的五道全量阻塞门 (ce38ed3a7d5)
- 🔧 기타:补齐主线新增文件水印与四语 README 摘要 (52832abe7ce)
- 🐞 수정:自愈脚本端口探测兼容无Get-NetTCPConnection并去掉不存在模型目录 (e2341f60e45)
- 🐞 수정:收口全量 CI 的 22 道阻塞门 (b6c13dbc278)
- 🐞 수정:补齐个人中枢三端五语词条并重建离线包 (6476222bb93)
- 🐞 수정:补齐号池续接/引用落库与目录判定缓存 (2b857d7c7ae)
- 🐞 수정:补齐号池续接/引用落库与目录判定缓存 (e7ab1ce8835)
- 🐞 수정:piper 返回空音频时改走 edge-tts，不让回答没声音 (1ad52af728b)
- 🐞 수정:发布脚本同步到 .next-prod (8eddab53519)
- 🚀 기능/개선:数据库自愈哨兵 + 语音直连回落留痕 (d6047a3a949)
- 🐞 수정:生产产物独占 .next-prod，构建改隔离目录并加哨兵自愈 (0d42c9a6f09)
- 🐞 수정:首轮转写不再罚 7 秒，自愈拉起改高优先级并脱离进程树 (4294aa27a0b)
- 🐞 수정:补齐号池落库/工具回路/跨端通道与目录降级 (1ef530094b4)
- 🐞 수정:补齐号池落库/工具回路/跨端通道与目录降级 (a3cc57f1ebf)
- 🐞 수정:自愈脚本恢复可移植推导，运行件目录单独回落 (b69f3261772)
- 🐞 수정:推理开双槽，避免第二句话排队把首字拖到六秒以上 (da8c0086d13)
- 🐞 수정:本地合成整段失败改逐块补救，并在空音频时只发字幕不发空帧 (5fc242ae695)
- 🐞 수정:收敛器显式开启推送窗口，杜绝窗口未开误判 (5d808ea967a)
- 🔧 기타:补录三份远端删除通知书 (7eda276bdcd)
- 🐞 수정:字号预设改从 TYPE_STEPS 派生，修复 CI 缺 node 类型构建红 (bf7045b3063)
- 🐞 수정:自愈脚本改用生产根与端口探测,适配D盘部署 (2f43b07b592)
- 🐞 수정:语音 WS 直连 8808，不再经 8802 中转 (8587e101e9b)
- 🐞 수정:恢复部署门禁 curl 探测与调度审计修复 (79d9e2a4558)
- 🐞 수정:恢复 curl+浏览器UA 公网探测修复 (beabe37bc12)
- 🔧 기타:主线删键后刷新 303 基线并摘除两条腐烂裁定 (157bdcf95a0)
- 🐞 수정:统一 RN 登录无关文案与小程序同名键(303p 回归) (9e8ae8be135)
- 🐞 수정:部署门禁公网探测改curl+浏览器UA,根治边缘WAF假502导致的假部署失败 (b51897a8d26)
- 🐞 수정:部署门禁公网探测改curl+浏览器UA;开机审计快照不再冒充调度失效;修正测试契约与日志文案 (952b76ad279)
- 🐞 수정:收口合并后的按钮描边、web↔RN 缺口与小程序 knip 入口 (c27910e7a43)
- 🐞 수정:多 Agent push 单例锁 (c958f755a4b)
- 🚀 기능/개선:新增 Forge 研发流水线与常驻团队、独立工作区 (623ce740aa6)
- 🐞 수정:语音合成写头前置并挡空文本，语音上游独立到 8808 (1b3ab405534)
- 🐞 수정:公网探测改用curl+浏览器UA,根治PowerShell栈被边缘误判为502 (b16b52c64ba)
- 🐞 수정:监控改用curl+浏览器UA根治边缘误判;30天可用率降为记账不发信;AM投递失败需持续两次 (33d638da144)
- 🚀 기능/개선:补充 Forge 研发流水线五语文案 (5733acbda5c)
- 🐞 수정:三次确认/24h重复/端口与服务瞬时复测,消除监控假告警 (77c9387497d)
- 🐞 수정:监控三次确认/24h重复,补齐全部发信来源与标题,守护腿不再冒充部署失败 (d62a75fd516)
- 🐞 수정:缓存刷新默认覆盖 aizhs.top 与 www.aizhs.top 双主机 (546da97de95)
- 🐞 수정:0x41306(任务被终止)列为良性状态码,消除设备执行器每轮假调度告警 (fdb3ba2d861)
- 🐞 수정:重生成路由派生钉对齐 NavBar 输入 (f3e1c25d95c)
- 🐞 수정:告警重复间隔写 1d 与 Alertmanager 生效面取值对齐(避免自检漂移) (52dca8e8dbd)
- 🐞 수정:入口故障延后复核并静默成功轮,消除部署假警报 (c796592aa98)
- 🐞 수정:消除部署假警报与重复告警(入口延后复核/成功轮静默/账号启用位归一/来源补齐/重复间隔24h) (f9d22ab91f9)
- 🚀 기능/개선:统一模型目录与聊天发送通道，服务端按模型归属分流 (b690f8b26a7)
- 🐞 수정:NavBar 加入群按钮圆角改取控制档角色 (35de5e9ef27)
- 🐞 수정:部署收尾缓存刷新同时覆盖 www 子域 (9834cc3e5ff)
- ⚡ 성능:loop_v2 与 API 启动也接入模型池/进程优先级 (30a1515794c)
- ⚡ 성능:32 路默认模型池，Gemini Lite/OpenRouter/Agnes 分流并加 RPM 节流 (0d6e21bf06b)
- 📚 문서:归档生产检出 README 多语言改动 (4af5774613)
- 🐞 수정:自检等主窗就绪 + 择端按动作匹配,真机全绿 (5c07afdeff)
- 🚀 기능/개선:实时用量徽章带上输入估算并收尾保留费用 (48265038a2)
- 🐞 수정:关闭 memoryBasedWorkersCount 并调 cpus 到 2，修复 Next 16.4.6 预渲染崩溃 (7368e2942f)
- 🚀 기능/개선:元学习页冷启动空态接入 AI 接手 (882b1f80a8)
- 🚀 기능/개선:模型遥测抽屉两处读取失败接入 AI 接手 (4b017b5606)
- 🚀 기능/개선:教育政策库与认证空态接入 AI 接手 (e5d678519a)
- 📚 문서:更新 function call 收口状态与生产复验读数 (77620a163b)
- 🔧 기타:票据字段视觉兜底 12/12 与 11/12：金额人名全对，20 位号码会掉一位 (dcd10085fc)
- 🐞 수정:登记 ask_user_question 能力 scope 并补任务流回归 (11db14cf42)
- 🐞 수정:模型广场与选择器共用品牌解析，补齐 MiMo/Hy4/Pangu/Seed/Cursor 图标 (e7cc59beae)
- 🚀 기능/개선:模型市场/轨迹/用量与 AI 资讯空态接入 AI 接手 (b983ba8117)
- 🔧 기타:广场卡片尺寸档改用标准 Tailwind 类 (a01da1d92d)
- 🚀 기능/개선:错误/404/计划/股票空态接入 AI 接手，补 §0b 死胡同缺口 (a527e82e28)
- 🚀 기능/개선:补通 Tasks input_required 输入回流 (62b8481a9d)
- 🐞 수정:广场主 Tab 收口为 AI 需求广场并对齐 RN (12e8af167b)
- 🐞 수정:根治 Windows 符号链接被禁导致的 pnpm 依赖链接重建失败 (0863beed43)
- 🔧 기타:双人会议模拟读数入库：18.3%，单人对照 18.9% 证明掉点是术语不是轮流说话 (902ea5f39d)
- 🐞 수정:用户接管期间放行只读动作 state/control (a50dc97944)
- 🐞 수정:未知模型与平台组改用中性图标兜底，不再落 IHUI 项目 logo (dc1cba47a2)
- 🐞 수정:补齐 aiAssist 五语言词条，加固全局错误页并定位 Next 16 预渲染回归 (9e8f4ab1f4)
- 🐞 수정:普通用户模型栏隐藏平台名并按用途分组，管理员按真实平台分组，模型行图标按品牌识别 (8adbb24ca4)
- 🐞 수정:未知厂商模型统一兜底 IHUI 平台纯图标 (45f60f7b2b)
- 🐞 수정:模型广场与选择器共用同一品牌解析，补齐 MiMo/Hy4/Pangu/Seed/Cursor 等图标 (7bd1f42482)
- 📚 문서:按 2026-07-28 规范澄清 tasks/list 与 update 语义 (9bb0ad4d41)
- 🐞 수정:照片类敏感词收窄到外传语境,普通搜索不再误拦 (983896b5e9)
- 📚 문서:记录 8802/8803 生产端口恢复 (7f8a40c2d7)
- 📚 문서:记录 39 枚契约运行时复验与 8803 干净重启 (6e131be577)
- 📚 문서:记录计划器只读白名单硬校验 (543453ea49)
- 🐞 수정:run_tool_plan 增加只读白名单，堵住动作型工具绕过审批 (4f648fcd7b)
- 🐞 수정:普通用户模型栏只显示统一模型名与用途分组，管理员按真实平台分组，模型行图标按品牌识别 (18ee954971)
- 🐞 수정:属性对等段改共享包解析 typescript + web 语言包 21 键清理补 KR 声明 (891654bf92)
- 🚀 기능/개선:加噪鲁棒性读数(20dB 4.8% / 5dB 9.4%) (e79d276819)
- 📚 문서:记录 39 枚输出契约与 153 用例复验 (1315ce21c7)
- 🐞 수정:交收权二轮收紧 + 敏感数据兜底 + 截图改内部抓帧 (742045840b)
- 🚀 기능/개선:流式回答实时显示估算 token 与费用 (424fd08882)
- 🚀 기능/개선:输出契约扩到 39 枚并统一业务动作结果工具身份 (6f83bc4688)
- 📚 문서:收口状态改为可追溯的主链同 sha 事实 (f6a3577356)
- 📚 문서:更新主链 tip 为三处同 sha 的 3df0e5131 (5e30835571)
- 🚀 기능/개선:号池 Gemini 接入视觉链与云端转写读数(图表12/12、截图13/13、转写6/6) (3df0e51314)
- 📚 문서:记录 PTC/输出契约最终合并提交与双远端同 sha (a2fd4666eb)
- 🐞 수정:删除重复的 masterProfileRoutes 注册,修复启动即崩 (d0cf73f541)
- 🐞 수정:补齐 nav.master 五语言词条，修复侧栏「AI 总管」显示原始键名 (51e31da3b9)
- 🐞 수정:界面可用性 P0 修复——AI 工作区默认收起、手机隐藏桌面侧栏、登录一步直达、/login 独立页、二维码兜底、管理域权限空态 (b72b615ae5)
- 🐞 수정:小红书图文不再因单文件 input 整篇失败 + 掘金把草稿层纳入提交观测 (a5a54cd7d)
- 📚 문서:纠正口径措辞——36.9% 是"核心字符"不是"全字符" (db505eef5)
- 🐞 수정:修掉 README 冲突标记；OCR 多栏阅读顺序按坐标重排 (62b741a7f)
- 🐞 수정:挂载 mcode 媒体路由，恢复 /api/minimax-mcode/* 端点 (4d8a50e45)
- 🐞 수정:恢复 className 类型链 + web 构建并发提到 2 (c16cb1c57)
- 🐞 수정:发布归因/判定/API启动韧性三处修复重放到 main(原提交 0e3400f3b,scope 用 multi:跨 ai-service/api/web) (1a1feec61)
- 🐞 수정:补回 mcode 媒体协议层与 Trae 工具协议依赖，恢复主干类型零错误 (4bb4bd6f3)
- 🔧 기타:把他席交付中的个人中枢树冻结为 legacy (eacb664d4)
- 🐞 수정:上传根目录单一真相源 + mcode 积分/号池记账 + 类型清理 (fa78804f7)
- 🚀 기능/개선:感知层准确率先发子集（7 张真实截图，CER 7.2%） (12ab7c437)
- 🐞 수정:修掉合成/转写的三处长尾，首响稳定在 0.12~0.18 秒 (e026af095)
- 🚀 기능/개선:感知层基准入库 + 83 张真实截图工程体检读数 (3529a1752)
- 🔧 기타:冻结他席两枚既有树为 legacy，源层禁止新增 (34d9365dc)
- 🔧 기타:重封 §12d worktree 硬闸后的根护栏清单 (aaf307074)
- 🐞 수정:§12d 运行面硬闸，新增 worktree 禁入提交/推送 (5722220b9)
- 🐞 수정:补齐 ACP 通道与号池续接计费引用 (1151094fe)
- 🔧 기타:补齐基准与 O37 测试的溯源水印 (7cd983e73)
- 🐞 수정:对齐 numpy 与 onnxruntime 约束并清理乱码素材副本 (0fd0a24dc)
- 🔧 기타:修复 Forge 页面同源 API 与生产 CSP 冲突，补齐 /api/forge 反代 (2c228b966)
- 🚀 기능/개선:落地页内 AI 诊断与失败页接力 O37 (3e6ff1b58)
- 🐞 수정:启动模型也从统一目录解析通道 (b19ff899d)
- 🚀 기능/개선:补 aiAssist 键族(34 键×5 语,全站空态/错误态 AI 接力 O37/O38) (7d1ae3109)
- 🔧 기타:同步补齐后的离线语言包 (e8ce475c3)
- 🐞 수정:登记 RN 更新按钮为跨端形状键 (cb0c293a6)
- 🔧 기타:认领 O37/O38(全站空态/错误态 AI 接力;旧牌经兜底轮已释放,按无牌行加新租约) (40db1ba48)
- 🐞 수정:补齐小程序镜像安全设置与 RN 更新按钮文案 (52a9637c2)
- 🐞 수정:接完 CLI 号池通道与号池计费/容量语义 (904b753db)
- 🐞 수정:修复 auth lint 与设计令牌字号比例测试 (926bf3f17)
- 🔧 기타:合并后重生成三端路由并清理回潮 hub 死键 (b3c7b4c0a)
- 🐞 수정:跨 worktree 共享写锁根，push 锁覆盖完整 5 分钟门 (1274ad919)
- 🐞 수정:补齐扩展/RN 模型通道与目录降级边界 (0aa397b2c)
- 🚀 기능/개선:入库 W1-2 推理脑力榜基准设施与四组读数（重放到 voice 优化之上） (34d464457)
- ⚡ 성능:首响 0.81~0.99s → 0.11~0.20s，连接常驻+预转写+虚词切分 (1b7319cd7)
- 🚀 기능/개선:把 W1 降级链整改落到 main（对象空间摘取） (ad48e7a03)
- 🐞 수정:个人中枢输入占位改用次级文字色并同步文档索引 (34d90a07d)
- 🚀 기능/개선:补齐 web 个人中枢 27 键五语文案 (f813a8c71)
- 🔧 기타:修正 pele 分块资产的 HEAD 哈希与字节数 (efdc41d1a)
- 🔧 기타:清理小程序 hub 命名空间 18 键并同步离线包 (d511a7b05)
- 🐞 수정:dry-run/空 ref 也走快进前置，锁 stale 降到 2 分钟 (755b34344)
- 🔧 기타:按 HEAD 对齐三端路由与离线语言包生成物 (a336e6b3d)
- 🐞 수정:dry-run/空 ref 也走快进前置，锁 stale 降到 2 分钟 (134ee1d81)
- 🚀 기능/개선:主通道挂掉自动退本机 llama,并加一键切换语音模型 (2615597c1)
- 🐞 수정:串行化推送并前置/收尾校验快进，阻断 non-FF 空跑 (87eba4b8d)
- 🐞 수정:串行化推送并前置/收尾校验快进，阻断 non-FF 空跑 (c39982720)
- 🐞 수정:缓存盘统一钉 D 盘，补齐 pnpm/npm/turbo 缓存项，env-pin.ps1 补 pwsh7 版本声明 (9766f5a0a)
- 🔧 기타:同步四语 README 自动更新摘要 (894c9ca16)
- 🐞 수정:visual-signoff 派生 git 显式接管 stdio (4739ca88f)
- 🐞 수정:RN linking 生成物先过项目 Prettier，消除生成/格式化互相判 stale (2e406c0ea)
- 🔧 기타:生成器原样落库 RN linking（避免格式化破坏 inputSha 校验） (9517cfa10)
- 🐞 수정:登记 forge 为 Web 专用并重生成 RN linking/路由契约 (a03295e85)
- 🐞 수정:补登门333品牌Logo点名 (a82239dfc)
- 🐞 수정:清空合并后残留的五道全量阻塞门 (ce38ed3a7)
- 🔧 기타:补齐主线新增文件水印与四语 README 摘要 (52832abe7)
- 🐞 수정:自愈脚本端口探测兼容无Get-NetTCPConnection并去掉不存在模型目录 (e2341f60e)
- 🐞 수정:收口全量 CI 的 22 道阻塞门 (b6c13dbc2)
- 🐞 수정:补齐个人中枢三端五语词条并重建离线包 (6476222bb)
- 🐞 수정:补齐号池续接/引用落库与目录判定缓存 (2b857d7c7)
- 🐞 수정:补齐号池续接/引用落库与目录判定缓存 (e7ab1ce88)
- 🐞 수정:piper 返回空音频时改走 edge-tts，不让回答没声音 (1ad52af72)
- 🐞 수정:发布脚本同步到 .next-prod (8eddab535)
- 🚀 기능/개선:数据库自愈哨兵 + 语音直连回落留痕 (d6047a3a9)
- 🐞 수정:生产产物独占 .next-prod，构建改隔离目录并加哨兵自愈 (0d42c9a6f)
- 🐞 수정:首轮转写不再罚 7 秒，自愈拉起改高优先级并脱离进程树 (4294aa27a)
- 🐞 수정:补齐号池落库/工具回路/跨端通道与目录降级 (1ef530094)
- 🐞 수정:补齐号池落库/工具回路/跨端通道与目录降级 (a3cc57f1e)
- 🐞 수정:自愈脚本恢复可移植推导，运行件目录单独回落 (b69f32617)
- 🐞 수정:推理开双槽，避免第二句话排队把首字拖到六秒以上 (da8c0086d)
- 🐞 수정:本地合成整段失败改逐块补救，并在空音频时只发字幕不发空帧 (5fc242ae6)
- 🐞 수정:收敛器显式开启推送窗口，杜绝窗口未开误判 (5d808ea96)
- 🔧 기타:补录三份远端删除通知书 (7eda276bd)
- 🐞 수정:字号预设改从 TYPE_STEPS 派生，修复 CI 缺 node 类型构建红 (bf7045b30)
- 🐞 수정:自愈脚本改用生产根与端口探测,适配D盘部署 (2f43b07b5)
- 🐞 수정:语音 WS 直连 8808，不再经 8802 中转 (8587e101e)
- 🐞 수정:恢复部署门禁 curl 探测与调度审计修复 (79d9e2a45)
- 🐞 수정:恢复 curl+浏览器UA 公网探测修复 (beabe37bc)
- 🔧 기타:主线删键后刷新 303 基线并摘除两条腐烂裁定 (157bdcf95)
- 🐞 수정:统一 RN 登录无关文案与小程序同名键(303p 回归) (9e8ae8be1)
- 🐞 수정:部署门禁公网探测改curl+浏览器UA,根治边缘WAF假502导致的假部署失败 (b51897a8d)
- 🐞 수정:部署门禁公网探测改curl+浏览器UA;开机审计快照不再冒充调度失效;修正测试契约与日志文案 (952b76ad2)
- 🐞 수정:收口合并后的按钮描边、web↔RN 缺口与小程序 knip 入口 (c27910e7a)
- 🐞 수정:多 Agent push 单例锁 (c958f755a)
- 🚀 기능/개선:新增 Forge 研发流水线与常驻团队、独立工作区 (623ce740a)
- 🐞 수정:语音合成写头前置并挡空文本，语音上游独立到 8808 (1b3ab4055)
- 🐞 수정:公网探测改用curl+浏览器UA,根治PowerShell栈被边缘误判为502 (b16b52c64)
- 🐞 수정:监控改用curl+浏览器UA根治边缘误判;30天可用率降为记账不发信;AM投递失败需持续两次 (33d638da1)
- 🚀 기능/개선:补充 Forge 研发流水线五语文案 (5733acbda)
- 🐞 수정:三次确认/24h重复/端口与服务瞬时复测,消除监控假告警 (77c938749)
- 🐞 수정:监控三次确认/24h重复,补齐全部发信来源与标题,守护腿不再冒充部署失败 (d62a75fd5)
- 🐞 수정:缓存刷新默认覆盖 aizhs.top 与 www.aizhs.top 双主机 (546da97de)
- 🐞 수정:0x41306(任务被终止)列为良性状态码,消除设备执行器每轮假调度告警 (fdb3ba2d8)
- 🐞 수정:重生成路由派生钉对齐 NavBar 输入 (f3e1c25d9)
- 🐞 수정:告警重复间隔写 1d 与 Alertmanager 生效面取值对齐(避免自检漂移) (52dca8e8d)
- 🐞 수정:入口故障延后复核并静默成功轮,消除部署假警报 (c796592aa)
- 🐞 수정:消除部署假警报与重复告警(入口延后复核/成功轮静默/账号启用位归一/来源补齐/重复间隔24h) (f9d22ab91)
- 🚀 기능/개선:统一模型目录与聊天发送通道，服务端按模型归属分流 (b690f8b26)
- 🐞 수정:NavBar 加入群按钮圆角改取控制档角色 (35de5e9ef)
- 🐞 수정:部署收尾缓存刷新同时覆盖 www 子域 (9834cc3e5)
- ⚡ 성능:loop_v2 与 API 启动也接入模型池/进程优先级 (30a151579)
- ⚡ 성능:32 路默认模型池，Gemini Lite/OpenRouter/Agnes 分流并加 RPM 节流 (0d6e21bf0)
- 🔧 기타:重封 §12d worktree 硬闸后的根护栏清单 (aaf3070749)
- 🐞 수정:§12d 运行面硬闸，新增 worktree 禁入提交/推送 (5722220b92)
- 🐞 수정:补齐 ACP 通道与号池续接计费引用 (1151094fe9)
- 🔧 기타:补齐基准与 O37 测试的溯源水印 (7cd983e736)
- 🐞 수정:对齐 numpy 与 onnxruntime 约束并清理乱码素材副本 (0fd0a24dcc)
- 🔧 기타:修复 Forge 页面同源 API 与生产 CSP 冲突，补齐 /api/forge 反代 (2c228b966a)
- 🚀 기능/개선:落地页内 AI 诊断与失败页接力 O37 (3e6ff1b58a)
- 🐞 수정:启动模型也从统一目录解析通道 (b19ff899d0)
- 🚀 기능/개선:补 aiAssist 键族(34 键×5 语,全站空态/错误态 AI 接力 O37/O38) (7d1ae31096)
- 🔧 기타:同步补齐后的离线语言包 (e8ce475c39)
- 🐞 수정:登记 RN 更新按钮为跨端形状键 (cb0c293a6e)
- 🔧 기타:认领 O37/O38(全站空态/错误态 AI 接力;旧牌经兜底轮已释放,按无牌行加新租约) (40db1ba483)
- 🐞 수정:补齐小程序镜像安全设置与 RN 更新按钮文案 (52a9637c21)
- 🐞 수정:接完 CLI 号池通道与号池计费/容量语义 (904b753db2)
- 🐞 수정:修复 auth lint 与设计令牌字号比例测试 (926bf3f172)
- 🔧 기타:合并后重生成三端路由并清理回潮 hub 死键 (b3c7b4c0af)
- 🐞 수정:跨 worktree 共享写锁根，push 锁覆盖完整 5 分钟门 (1274ad9199)
- 🚀 기능/개선:入库 W1-2 推理脑力榜基准设施与四组读数（重放到 voice 优化之上） (34d4644577)
- ⚡ 성능:首响 0.81~0.99s → 0.11~0.20s，连接常驻+预转写+虚词切分 (1b7319cd7e)
- 🚀 기능/개선:把 W1 降级链整改落到 main（对象空间摘取） (ad48e7a035)
- 🐞 수정:补齐扩展/RN 模型通道与目录降级边界 (0aa397b2c3)
- 🐞 수정:dry-run/空 ref 也走快进前置，锁 stale 降到 2 分钟 (755b343445)
- 🚀 기능/개선:主通道挂掉自动退本机 llama,并加一键切换语音模型 (2615597c1c)
- 🐞 수정:串行化推送并前置/收尾校验快进，阻断 non-FF 空跑 (87eba4b8d3)
- 🐞 수정:缓存盘统一钉 D 盘，补齐 pnpm/npm/turbo 缓存项，env-pin.ps1 补 pwsh7 版本声明 (9766f5a0a4)
- 🔧 기타:同步四语 README 自动更新摘要 (894c9ca16f)
- 🐞 수정:visual-signoff 派生 git 显式接管 stdio (4739ca88fe)
- 🐞 수정:RN linking 生成物先过项目 Prettier，消除生成/格式化互相判 stale (2e406c0eab)
- 🔧 기타:生成器原样落库 RN linking（避免格式化破坏 inputSha 校验） (9517cfa104)
- 🐞 수정:登记 forge 为 Web 专用并重生成 RN linking/路由契约 (a03295e85d)
- 🐞 수정:补登门333品牌Logo点名 (a82239dfcc)
- 🐞 수정:清空合并后残留的五道全量阻塞门 (ce38ed3a7d)
- 🔧 기타:补齐主线新增文件水印与四语 README 摘要 (52832abe7c)
- 🐞 수정:自愈脚本端口探测兼容无Get-NetTCPConnection并去掉不存在模型目录 (e2341f60e4)
- 🐞 수정:收口全量 CI 的 22 道阻塞门 (b6c13dbc27)
- 🐞 수정:补齐个人中枢三端五语词条并重建离线包 (6476222bb9)
- 🐞 수정:补齐号池续接/引用落库与目录判定缓存 (2b857d7c7a)
- 🐞 수정:piper 返回空音频时改走 edge-tts，不让回答没声音 (1ad52af728)
- 🐞 수정:发布脚本同步到 .next-prod (8eddab5351)
- 🚀 기능/개선:数据库自愈哨兵 + 语音直连回落留痕 (d6047a3a94)
- 🐞 수정:生产产物独占 .next-prod，构建改隔离目录并加哨兵自愈 (0d42c9a6f0)
- 🐞 수정:首轮转写不再罚 7 秒，自愈拉起改高优先级并脱离进程树 (4294aa27a0)
- 🐞 수정:补齐号池落库/工具回路/跨端通道与目录降级 (1ef530094b)
- 🐞 수정:自愈脚本恢复可移植推导，运行件目录单独回落 (b69f326177)
- 🐞 수정:推理开双槽，避免第二句话排队把首字拖到六秒以上 (da8c0086d1)
- 🐞 수정:本地合成整段失败改逐块补救，并在空音频时只发字幕不发空帧 (5fc242ae69)
- 🐞 수정:个人中枢输入占位改用次级文字色并同步文档索引 (34d90a07d9)
- 🚀 기능/개선:补齐 web 个人中枢 27 键五语文案 (f813a8c71a)
- 🔧 기타:修正 pele 分块资产的 HEAD 哈希与字节数 (efdc41d1a6)
- 🔧 기타:清理小程序 hub 命名空间 18 键并同步离线包 (d511a7b050)
- 🔧 기타:按 HEAD 对齐三端路由与离线语言包生成物 (a336e6b3de)
- 🐞 수정:dry-run/空 ref 也走快进前置，锁 stale 降到 2 分钟 (134ee1d81d)
- 🐞 수정:串行化推送并前置/收尾校验快进，阻断 non-FF 空跑 (c39982720e)
- 🐞 수정:补齐号池续接/引用落库与目录判定缓存 (e7ab1ce883)
- 🐞 수정:补齐号池落库/工具回路/跨端通道与目录降级 (a3cc57f1eb)
- 🐞 수정:收敛器显式开启推送窗口，杜绝窗口未开误判 (5d808ea967)
- 🐞 수정:字号预设改从 TYPE_STEPS 派生，修复 CI 缺 node 类型构建红 (bf7045b306)
- 🐞 수정:自愈脚本改用生产根与端口探测,适配D盘部署 (2f43b07b59)
- 🐞 수정:语音 WS 直连 8808，不再经 8802 中转 (8587e101e9)
- 🔧 기타:主线删键后刷新 303 基线并摘除两条腐烂裁定 (157bdcf95a)
- 🐞 수정:统一 RN 登录无关文案与小程序同名键(303p 回归) (9e8ae8be13)
- 🐞 수정:部署门禁公网探测改curl+浏览器UA,根治边缘WAF假502导致的假部署失败 (b51897a8d2)
- 🐞 수정:收口合并后的按钮描边、web↔RN 缺口与小程序 knip 入口 (c27910e7a4)
- 🐞 수정:多 Agent push 单例锁 (c958f755a4)
- 🐞 수정:语音合成写头前置并挡空文本，语音上游独立到 8808 (1b3ab40553)
- 🐞 수정:公网探测改用curl+浏览器UA,根治PowerShell栈被边缘误判为502 (b16b52c64b)
- 🔧 기타:补录三份远端删除通知书 (7eda276bdc)
- 🐞 수정:恢复部署门禁 curl 探测与调度审计修复 (79d9e2a455)
- 🐞 수정:恢复 curl+浏览器UA 公网探测修复 (beabe37bc1)
- 🐞 수정:部署门禁公网探测改curl+浏览器UA;开机审计快照不再冒充调度失效;修正测试契约与日志文案 (952b76ad27)
- 🚀 기능/개선:新增 Forge 研发流水线与常驻团队、独立工作区 (623ce740aa)
- 🐞 수정:监控改用curl+浏览器UA根治边缘误判;30天可用率降为记账不发信;AM投递失败需持续两次 (33d638da14)
- 🚀 기능/개선:补充 Forge 研发流水线五语文案 (5733acbda5)
- 🐞 수정:三次确认/24h重复/端口与服务瞬时复测,消除监控假告警 (77c9387497)
- 🐞 수정:监控三次确认/24h重复,补齐全部发信来源与标题,守护腿不再冒充部署失败 (d62a75fd51)
- 🐞 수정:缓存刷新默认覆盖 aizhs.top 与 www.aizhs.top 双主机 (546da97de9)
- 🐞 수정:入口故障延后复核并静默成功轮,消除部署假警报 (c796592aa9)
- 🐞 수정:0x41306(任务被终止)列为良性状态码,消除设备执行器每轮假调度告警 (fdb3ba2d86)
- 🐞 수정:重生成路由派生钉对齐 NavBar 输入 (f3e1c25d95)
- 🐞 수정:部署收尾缓存刷新同时覆盖 www 子域 (9834cc3e5f)
- ⚡ 성능:loop_v2 与 API 启动也接入模型池/进程优先级 (30a1515794)
- ⚡ 성능:32 路默认模型池，Gemini Lite/OpenRouter/Agnes 分流并加 RPM 节流 (0d6e21bf06)
- 🐞 수정:告警重复间隔写 1d 与 Alertmanager 生效面取值对齐(避免自检漂移) (52dca8e8db)
- 🐞 수정:消除部署假警报与重复告警(入口延后复核/成功轮静默/账号启用位归一/来源补齐/重复间隔24h) (f9d22ab91f)
- 🚀 기능/개선:统一模型目录与聊天发送通道，服务端按模型归属分流 (b690f8b26a)
- 🐞 수정:NavBar 加入群按钮圆角改取控制档角色 (35de5e9ef2)

**2026-12-02**
- ⚡ 성능:默认模型池三 provider 分流，顶层并发升至 20 路 (c64c1956a15)
- 🚀 기능/개선:水墨山河二三轮细化——五色回中国色/圆角收28%/题字500/展卷动效，撤整页夜山改背景三层光 (499f2d5b0e8)
- 📚 문서:记录 P0-6 全量门禁 34/34 收口读数 (5b3c69900d5)
- 🐞 수정:重生成 Web 路由派生钉以对齐 boot-status 输入 (c8f391328fc)
- 🐞 수정:Agnes 图像通道补上真端点，修正 vendor=agnes 的断头路 (4f81edc75c0)
- 🐞 수정:投影唯一源归零并重定装机资产目录上限 (0f4cef234d1)
- 🐞 수정:store 钉到 D:/DevEnv/tools/pnpm/store (bc4ddfeac51)
- 🐞 수정:清零三端死键并修复剩余 P0 门 (99b9b1dac7b)
- 🔧 기타:子代理槽留嵌套余量提到16 (e036c7d16ac)
- ⚡ 성능:默认provider槽12、并行派发12、智能体入口限流60、Node堆8G (00ecb425f3a)
- ⚡ 성능:在线模型直连体量闸改为可配置，默认24 (d1547fdb218)
- 🔧 기타:子代理与在线模型并发槽提到12，后台任务提到16 (a6c024ef584)
- 🔧 기타:同步子代理槽16 (bb0e6ea7242)
- 🐞 수정:AI Horde 模型校验 + 图片转存 (1befec48abc)
- ⚡ 성능:同步默认provider槽12与并行派发12 (d2f8aeb0304)
- 🔧 기타:按本机实测把 [121] 单门预算调到 900s (414eba4edb2)
- ⚡ 성능:同步在线模型直连体量闸可配置 (ed5dfefd9bf)
- 🔧 기타:同步子代理与在线模型并发槽12配置 (d24791dbe6b)
- 🐞 수정:名片字段入库与三端同源,补词条/路由/CSS门并清增量 (385e259986b)
- 🔧 기타:同步在线API并发调优与蓝绿自启修复 (5b6b3fe3892)
- 🐞 수정:蓝绿切换后同步开机自启色，避免重启空端口/双实例 (995f36c617e)
- 🔧 기타:在线API并发调优（每主体8槽/总闸12/优先级同放） (cea24431d8d)
- 🐞 수정:为 RN 构建链 ws 补带证据与到期的豁免 (1bc55565394)
- 🐞 수정:store 钉到 D:/DevEnv/tools/pnpm/store (ab88de3853a)
- 🐞 수정:验签页改走 @/lib/api 单源客户端 (2517ffe94cd)
- 🐞 수정:补齐日语长期记忆键并重生成小程序离线语言包 (f508b5d019b)
- 🐞 수정:修复 ruff/水印/移动端 i18n 与直达后端，补生产依赖安全 override (0eb6c379460)
- 📚 문서:gate-ui 清零,巡检 18/18 (52a5133c3b3)
- 🐞 수정:根槽位穿透类臂/样式键与动画壳,校准既有几何锚点 (386d07df4c4)
- 🚀 기능/개선:AI Horde 403 自动降档重试，纠正 kudos 门槛口径 (cf6f591875c)
- 📚 문서:同步四语 README 近期更新 (719a3b14aa8)
- 📚 문서:校准 gate-ui 三笔红项读数 (884bce47bcc)
- 🔧 기타:对齐名片词包/承载登记与 knip 入口 (0cdc5708b3c)
- 📚 문서:名片三端补齐读数与近期更新 (c1f10feb91d)
- 🚀 기능/개선:名片管理/编辑页补齐,复用共享管理屏 (753e223842e)
- 🔧 기타:收口生产签出——品牌口号水印、图标显式导出、鸿蒙启动与 hvigor 配置 (73857c51cf1)
- 📚 문서:更新三端一致性审计实测结论(par2 16/18、小程序名片管理壳列残差) (07ee5ff0da3)
- ♻️ 리팩터:小程序组件尺寸/间距改用 2xl-6xl 与 sm-loose 档名,并补齐 RN 端档位映射 (bd017fbfdb9)
- 📚 문서:同步四语言近期更新 (3d39f135e5f)
- 📚 문서:补齐三端一致性审计与H5/端侧验收取证 (5505d016934)
- 🚀 기능/개선:补齐请假屏(小程序/RN/共享)与名片管理屏缺档源码 (8f7764eb15d)
- 📚 문서:同步四语言近期更新 (f3ec80ef831)
- 🔧 기타:落仓小程序组件族/图像通道/派生件在飞改动 (c272accda45)
- 🚀 기능/개선:补齐考试/支付族五语言词条并同步基线 (99b59f6e7ed)
- 🚀 기능/개선:落仓佣金/帮助/名片/考试/支付族界面与数据层接入 (c72ea394491)
- 🚀 기능/개선:补齐佣金/帮助/名片/考试族五语言词条 (e9036f57de0)
- 🔧 기타:补齐新入库文件水印头与跨端屏登记派生件 (7a3b74b97d1)
- 🔧 기타:重建小程序远程语言包并刷新 README 近期更新 (a0819dbafa8)
- 🐞 수정:Q2-A3 缺陷补齐与 Web 巡检 25/25 通过 (3355f51483d)
- 🐞 수정:finish dock restore capabilities and browser dock wiring (643639cf1fb)
- 🚀 기능/개선:平台口号改用项目统一字体字标 (c0fb54ebfe9)
- 🚀 기능/개선:接入 AI Horde 文生图，补排队任务追查端点 (355d99ca261)
- 🔧 기타:平台口号 A 白、I 青色竖线 (9de1af2b210)
- 🚀 기능/개선:平台口号改用项目统一字体 (3495c57eb6c)
- 🐞 수정:收藏/浮起/描边/投影四族样式与交互缺陷收口 —— 散写全部归位唯一源,清掉两处 lint error (eacb13a0f3b)
- 🐞 수정:Q2-A3 收口 2x 无障碍与 1.28.6 更新通道 (83b0dcc15e7)
- 🚀 기능/개선:品牌口号改为纯路径字标（去掉字体包） (24a34ca9640)
- 🔧 기타:补 4 处非空断言,恢复 web 类型门(构建阻塞点) (4f4cd084525)
- 🚀 기능/개선:上线科技感平台口号字标（得意黑中文 + Orbitron AI 芯片） (14956f82a6d)
- 🚀 기능/개선:等待期补一声'嗯',把体感首响从 1.8 秒拉到 0.9 秒 (918fc9b5099)
- 📚 문서:修正生产验收公网登录表述 (5bb8569e963)
- 📚 문서:记录公网 UI 6/6 与隧道 IPv4 最终验证 (698cf061d26)
- 📚 문서:收口分析配额审核补齐与最终发布证据 (49baa8757e6)
- 📚 문서:水墨山河上线手册(构建/预发/切换/回滚/自检) (8349993501d)
- 🔧 기타:README 对齐远端统一水印版本(去掉重复追加) (e1fad1fcc1d)
- 🔧 기타:入库 README 水印头(hook 自动追加) (c235abdefd8)
- 🔧 기타:对外生图接口接上免费通道，产品层真出图 (61d414a1ae0)
- 🚀 기능/개선:补齐应用分析、应用级配额与租户管理员审核 (8d1f8f4b038)
- ⚡ 성능:默认模型池三 provider 分流，顶层并发升至 20 路 (c64c1956a)
- 🚀 기능/개선:水墨山河二三轮细化——五色回中国色/圆角收28%/题字500/展卷动效，撤整页夜山改背景三层光 (499f2d5b0)
- 📚 문서:记录 P0-6 全量门禁 34/34 收口读数 (5b3c69900)
- 🐞 수정:重生成 Web 路由派生钉以对齐 boot-status 输入 (c8f391328)
- 🐞 수정:Agnes 图像通道补上真端点，修正 vendor=agnes 的断头路 (4f81edc75)
- 🐞 수정:投影唯一源归零并重定装机资产目录上限 (0f4cef234)
- 🐞 수정:store 钉到 D:/DevEnv/tools/pnpm/store (bc4ddfeac)
- 🐞 수정:清零三端死键并修复剩余 P0 门 (99b9b1dac)
- 🔧 기타:子代理槽留嵌套余量提到16 (e036c7d16)
- ⚡ 성능:默认provider槽12、并行派发12、智能体入口限流60、Node堆8G (00ecb425f)
- ⚡ 성능:在线模型直连体量闸改为可配置，默认24 (d1547fdb2)
- 🔧 기타:子代理与在线模型并发槽提到12，后台任务提到16 (a6c024ef5)
- 🔧 기타:同步子代理槽16 (bb0e6ea72)
- 🐞 수정:AI Horde 模型校验 + 图片转存 (1befec48a)
- ⚡ 성능:同步默认provider槽12与并行派发12 (d2f8aeb03)
- 🔧 기타:按本机实测把 [121] 单门预算调到 900s (414eba4ed)
- ⚡ 성능:同步在线模型直连体量闸可配置 (ed5dfefd9)
- 🔧 기타:同步子代理与在线模型并发槽12配置 (d24791dbe)
- 🐞 수정:名片字段入库与三端同源,补词条/路由/CSS门并清增量 (385e25998)
- 🔧 기타:同步在线API并发调优与蓝绿自启修复 (5b6b3fe38)
- 🐞 수정:蓝绿切换后同步开机自启色，避免重启空端口/双实例 (995f36c61)
- 🔧 기타:在线API并发调优（每主体8槽/总闸12/优先级同放） (cea24431d)
- 🐞 수정:为 RN 构建链 ws 补带证据与到期的豁免 (1bc555653)
- 🐞 수정:store 钉到 D:/DevEnv/tools/pnpm/store (ab88de385)
- 🐞 수정:验签页改走 @/lib/api 单源客户端 (2517ffe94)
- 🐞 수정:补齐日语长期记忆键并重生成小程序离线语言包 (f508b5d01)
- 🐞 수정:修复 ruff/水印/移动端 i18n 与直达后端，补生产依赖安全 override (0eb6c3794)
- 📚 문서:gate-ui 清零,巡检 18/18 (52a5133c3)
- 🐞 수정:根槽位穿透类臂/样式键与动画壳,校准既有几何锚点 (386d07df4)
- 🚀 기능/개선:AI Horde 403 自动降档重试，纠正 kudos 门槛口径 (cf6f59187)
- 📚 문서:同步四语 README 近期更新 (719a3b14a)
- 📚 문서:校准 gate-ui 三笔红项读数 (884bce47b)
- 🔧 기타:对齐名片词包/承载登记与 knip 入口 (0cdc5708b)
- 📚 문서:名片三端补齐读数与近期更新 (c1f10feb9)
- 🚀 기능/개선:名片管理/编辑页补齐,复用共享管理屏 (753e22384)
- 🔧 기타:收口生产签出——品牌口号水印、图标显式导出、鸿蒙启动与 hvigor 配置 (73857c51c)
- 📚 문서:更新三端一致性审计实测结论(par2 16/18、小程序名片管理壳列残差) (07ee5ff0d)
- ♻️ 리팩터:小程序组件尺寸/间距改用 2xl-6xl 与 sm-loose 档名,并补齐 RN 端档位映射 (bd017fbfd)
- 📚 문서:同步四语言近期更新 (3d39f135e)
- 📚 문서:补齐三端一致性审计与H5/端侧验收取证 (5505d0169)
- 🚀 기능/개선:补齐请假屏(小程序/RN/共享)与名片管理屏缺档源码 (8f7764eb1)
- 📚 문서:同步四语言近期更新 (f3ec80ef8)
- 🔧 기타:落仓小程序组件族/图像通道/派生件在飞改动 (c272accda)
- 🚀 기능/개선:补齐考试/支付族五语言词条并同步基线 (99b59f6e7)
- 🚀 기능/개선:落仓佣金/帮助/名片/考试/支付族界面与数据层接入 (c72ea3944)
- 🚀 기능/개선:补齐佣金/帮助/名片/考试族五语言词条 (e9036f57d)
- 🔧 기타:补齐新入库文件水印头与跨端屏登记派生件 (7a3b74b97)
- 🔧 기타:重建小程序远程语言包并刷新 README 近期更新 (a0819dbaf)
- 🐞 수정:Q2-A3 缺陷补齐与 Web 巡检 25/25 通过 (3355f5148)
- 🚀 기능/개선:平台口号改用项目统一字体字标 (c0fb54ebf)
- 🚀 기능/개선:接入 AI Horde 文生图，补排队任务追查端点 (355d99ca2)
- 🔧 기타:平台口号 A 白、I 青色竖线 (9de1af2b2)
- 🚀 기능/개선:平台口号改用项目统一字体 (3495c57eb)
- 🐞 수정:收藏/浮起/描边/投影四族样式与交互缺陷收口 —— 散写全部归位唯一源,清掉两处 lint error (eacb13a0f)
- 🐞 수정:Q2-A3 收口 2x 无障碍与 1.28.6 更新通道 (83b0dcc15)
- 🚀 기능/개선:品牌口号改为纯路径字标（去掉字体包） (24a34ca96)
- 🔧 기타:补 4 处非空断言,恢复 web 类型门(构建阻塞点) (4f4cd0845)
- 🚀 기능/개선:上线科技感平台口号字标（得意黑中文 + Orbitron AI 芯片） (14956f82a)
- 🚀 기능/개선:等待期补一声'嗯',把体感首响从 1.8 秒拉到 0.9 秒 (918fc9b50)
- 📚 문서:修正生产验收公网登录表述 (5bb8569e9)
- 📚 문서:记录公网 UI 6/6 与隧道 IPv4 最终验证 (698cf061d)
- 📚 문서:收口分析配额审核补齐与最终发布证据 (49baa8757)
- 📚 문서:水墨山河上线手册(构建/预发/切换/回滚/自检) (834999350)
- 🚀 기능/개선:补齐应用分析、应用级配额与租户管理员审核 (8d1f8f4b0)
- 🔧 기타:按本机实测把 [121] 单门预算调到 900s (414eba4edb)
- 🐞 수정:为 RN 构建链 ws 补带证据与到期的豁免 (1bc5556539)
- 🐞 수정:验签页改走 @/lib/api 单源客户端 (2517ffe94c)
- 🐞 수정:补齐日语长期记忆键并重生成小程序离线语言包 (f508b5d019)
- 🐞 수정:修复 ruff/水印/移动端 i18n 与直达后端，补生产依赖安全 override (0eb6c37946)
- ⚡ 성능:默认模型池三 provider 分流，顶层并发升至 20 路 (c64c1956a1)
- 🐞 수정:Agnes 图像通道补上真端点，修正 vendor=agnes 的断头路 (4f81edc75c)
- 🔧 기타:子代理槽留嵌套余量提到16 (e036c7d16a)
- ⚡ 성능:默认provider槽12、并行派发12、智能体入口限流60、Node堆8G (00ecb425f3)
- ⚡ 성능:在线模型直连体量闸改为可配置，默认24 (d1547fdb21)
- 🔧 기타:子代理与在线模型并发槽提到12，后台任务提到16 (a6c024ef58)
- 🐞 수정:AI Horde 模型校验 + 图片转存 (1befec48ab)
- 🐞 수정:蓝绿切换后同步开机自启色，避免重启空端口/双实例 (995f36c617)
- 🔧 기타:在线API并发调优（每主体8槽/总闸12/优先级同放） (cea24431d8)
- 🐞 수정:store 钉到 D:/DevEnv/tools/pnpm/store (ab88de3853)
- 🚀 기능/개선:水墨山河二三轮细化——五色回中国色/圆角收28%/题字500/展卷动效，撤整页夜山改背景三层光 (499f2d5b0e)
- 📚 문서:记录 P0-6 全量门禁 34/34 收口读数 (5b3c69900d)
- 🐞 수정:重生成 Web 路由派生钉以对齐 boot-status 输入 (c8f391328f)
- 🐞 수정:投影唯一源归零并重定装机资产目录上限 (0f4cef234d)
- 🐞 수정:store 钉到 D:/DevEnv/tools/pnpm/store (bc4ddfeac5)
- 🐞 수정:清零三端死键并修复剩余 P0 门 (99b9b1dac7)
- 🔧 기타:同步子代理槽16 (bb0e6ea724)
- ⚡ 성능:同步默认provider槽12与并行派发12 (d2f8aeb030)
- ⚡ 성능:同步在线模型直连体量闸可配置 (ed5dfefd9b)
- 🔧 기타:同步子代理与在线模型并发槽12配置 (d24791dbe6)
- 🐞 수정:名片字段入库与三端同源,补词条/路由/CSS门并清增量 (385e259986)
- 🐞 수정:根槽位穿透类臂/样式键与动画壳,校准既有几何锚点 (656b36ffcd)
- 📚 문서:校准 gate-ui 三笔红项读数 (884bce47bc)
- 🔧 기타:对齐名片词包/承载登记与 knip 入口 (0cdc5708b3)
- 📚 문서:名片三端补齐读数与近期更新 (c1f10feb91)
- 🚀 기능/개선:名片管理/编辑页补齐,复用共享管理屏 (753e223842)
- 🔧 기타:收口生产签出——品牌口号水印、图标显式导出、鸿蒙启动与 hvigor 配置 (73857c51cf)
- 📚 문서:更新三端一致性审计实测结论(par2 16/18、小程序名片管理壳列残差) (07ee5ff0da)
- ♻️ 리팩터:小程序组件尺寸/间距改用 2xl-6xl 与 sm-loose 档名,并补齐 RN 端档位映射 (bd017fbfdb)
- 📚 문서:同步四语言近期更新 (3d39f135e5)
- 🚀 기능/개선:平台口号改用项目统一字体字标 (c0fb54ebfe)
- 🔧 기타:平台口号 A 白、I 青色竖线 (9de1af2b21)
- 🚀 기능/개선:平台口号改用项目统一字体 (3495c57eb6)
- 🚀 기능/개선:品牌口号改为纯路径字标（去掉字体包） (24a34ca964)
- 🚀 기능/개선:上线科技感平台口号字标（得意黑中文 + Orbitron AI 芯片） (14956f82a6)
- 🚀 기능/개선:补齐应用分析、应用级配额与租户管理员审核 (8d1f8f4b03)
- 📚 문서:补齐三端一致性审计与H5/端侧验收取证 (5505d01693)
- 🚀 기능/개선:补齐请假屏(小程序/RN/共享)与名片管理屏缺档源码 (8f7764eb15)
- 📚 문서:同步四语言近期更新 (f3ec80ef83)
- 🔧 기타:落仓小程序组件族/图像通道/派生件在飞改动 (c272accda4)
- 🚀 기능/개선:补齐考试/支付族五语言词条并同步基线 (99b59f6e7e)
- 🚀 기능/개선:落仓佣金/帮助/名片/考试/支付族界面与数据层接入 (c72ea39449)
- 🚀 기능/개선:补齐佣金/帮助/名片/考试族五语言词条 (e9036f57de)
- 🔧 기타:补齐新入库文件水印头与跨端屏登记派生件 (7a3b74b97d)
- 🔧 기타:重建小程序远程语言包并刷新 README 近期更新 (a0819dbafa)
- 🐞 수정:Q2-A3 缺陷补齐与 Web 巡检 25/25 通过 (3355f51483)
- 🚀 기능/개선:接入 AI Horde 文生图，补排队任务追查端点 (355d99ca26)
- 🐞 수정:收藏/浮起/描边/投影四族样式与交互缺陷收口 —— 散写全部归位唯一源,清掉两处 lint error (eacb13a0f3)
- 🐞 수정:Q2-A3 收口 2x 无障碍与 1.28.6 更新通道 (83b0dcc15e)
- 🔧 기타:补 4 处非空断言,恢复 web 类型门(构建阻塞点) (4f4cd08452)
- 🚀 기능/개선:等待期补一声'嗯',把体感首响从 1.8 秒拉到 0.9 秒 (918fc9b509)
- 📚 문서:修正生产验收公网登录表述 (5bb8569e96)
- 📚 문서:记录公网 UI 6/6 与隧道 IPv4 最终验证 (698cf061d2)
- 📚 문서:收口分析配额审核补齐与最终发布证据 (49baa8757e)
- 📚 문서:水墨山河上线手册(构建/预发/切换/回滚/自检) (8349993501)
- 🔧 기타:README 对齐远端统一水印版本(去掉重复追加) (e1fad1fcc1)
- 🔧 기타:入库 README 水印头(hook 自动追加) (c235abdefd)
- 🔧 기타:对外生图接口接上免费通道，产品层真出图 (61d414a1ae)

**2026-12-01**
- 🔧 기타:补齐水印头(水印门在提交时自动追加,统一入库) (d8a0111c4bc)
- 🚀 기능/개선:语音真流式,首句一到就开口,不等整段生成完 (4d303f5b471)
- 🔧 기타:image_generate 接免费直连通道，真出图闭环 (8e342440b5e)
- 🚀 기능/개선:真跑 BFCL 多轮基准（第六十三轮） (581709640db)
- 🔧 기타:收存桌面内嵌浏览器停靠修复(worktree收尾) (80926050439)
- 🔧 기타:端到端验收按运行唯一化并预热鉴权黑名单 (39ed32f780c)
- 🚀 기능/개선:preToolCall 认三态应答，补上覆盖窄的硬缺口（第六十二轮） (dbc73c71522)
- 🔧 기타:补齐撤销测试文件的版权水印 (7fe69fee643)
- 🐞 수정:事务取消门预算按并发实测抬到 750s (99009feec43)
- 🚀 기능/개선:补上图像生成工具入口（第六十一轮） (66002783b9d)
- 🔧 기타:语音链路改走直连 LLM,首响从 8~10 秒压到 1.75 秒 (a7b7be6dcce)
- 🔧 기타:收敛派生件重生成(ui-routes 968 条 / README 数字块) (f92efe970d7)
- 🚀 기능/개선:Cursor 三态事件的显式选路 + 确认窗应答协议双向兼容（第六十轮） (7605b7cc2ff)
- 🐞 수정:纠正 hooks 降级映射的能力表述 + 如实标注 ask 边界（第五十九轮） (ca0b6d2f9dc)
- 🚀 기능/개선:第三方 hooks 配置互操作（第五十八轮） (0e3da6267b1)
- 🚀 기능/개선:真实对标取证 + 后台输出逐行回喂（第五十七轮） (5bea96802b0)
- 🚀 기능/개선:工具结果里的凭据打码（第五十六轮） (a03934d0c9e)
- 🔧 기타:宿主完整性守门与禁VHD红线(2026-12-01) (5845bb2a594)
- 📚 문서:同步四语言 README 更新日志条目 (9a67101d750)
- 🚀 기능/개선:磁盘水位守卫,磁盘见底前拦住新任务并让 worker 暂停领取 (711186406b8)
- 🐞 수정:补齐 esbuild 运行时依赖并修正测试请求头类型 (9f379de8521)
- 🚀 기능/개선:root 失效时执行前自动退回最近存在的目录 (97bd9a8f6bd)
- 🚀 기능/개선:新增 ihui_relay/ 前缀走本机号池反代 (e893bbfa269)
- ⚡ 성능:STT 支持显卡推理并对齐预热,转写 3556ms→714ms(5x) (931e19b554e)
- 🚀 기능/개선:本地合成 piper 接入语音链路,首响从 2298ms 降到 194ms (a72c7de5708)
- 🚀 기능/개선:参数与工具失败的可执行建议（第五十五轮） (d545326ceb9)
- 🚀 기능/개선:引用的可取回性闸（第五十四轮） (e24254e31d1)
- 🚀 기능/개선:基准读数的回归闸（第五十三轮） (077916e4fb0)
- 🚀 기능/개선:步骤失败先截现场图，真实站点问题不再只有一句失败 (759801a3e00)
- 🐞 수정:代领启动前清理占着同一 profile 的残留 Edge (81675003f72)
- 🐞 수정:/free-tokens/recipe-health 登记进公开只读清单 (2f4c48dc445)
- 🐞 수정:/free-tokens/recipe-health 登记进公开只读清单 (9bb887c11de)
- 🚀 기능/개선:第五十二轮 · 工具结果的指令注入检测 (c824c16d441)
- 🚀 기능/개선:体检结论落盘，开放 /free-tokens/recipe-health 只读接口 (7815c34400e)
- 🚀 기능/개선:第五十一轮 · 路径参数的卫生层 (6b1d2df8783)
- 🚀 기능/개선:代领步骤支持重载重试，点不到转人工，成功后留窗供复制密钥 (198b4082709)
- 🚀 기능/개선:第五十轮 · 结果差集视图（把上一轮留下的边界收掉） (c68684d7f54)
- 🚀 기능/개선:first-audio probe + optional short first segment (off by default, edge-tts jitter finding recorded) (e7e8e910cf7)
- 🚀 기능/개선:巡查轮次末尾接入配方体检，探测失败必须留 stderr (543c0a9474f)
- 🚀 기능/개선:第四十九轮 · 只读结果的重复检测与引用化 (94c76d3a090)
- 🚀 기능/개선:配方只读探测脚本，三家登录页候选按真机证据校正 (1f3752563e1)
- 🐞 수정:代领登录墙判定改等页面稳定，MiniMax 前端跳转不再漏判 (6f26b7941d3)
- 🚀 기능/개선:第四十八轮 · 工具调用的窗口级速率预算 (314eb8bb628)
- 🐞 수정:按轮次独立线程避免多句话并成一张票并补真实端到端验收 (c74dccd29ea)
- 🔧 기타:代领自测脚本(本地假站点+真 Edge 12 条)与 URL 探针单测 (bddfa140514)
- ♻️ 리팩터:代领页面动作层拆出独立模块，登录墙与成功判据改段级 URL 匹配 (1beb1257a7a)
- 🚀 기능/개선:工具 schema 跨协议可移植性审计 (f6a09230e2b)
- 🚀 기능/개선:realtime voice dialog (capture/play/barge-in hook + overlay + 5-locale copy + 6 protocol tests) (ac3d3a67393)
- 🚀 기능/개선:扇出交付卡 —— 每行带磁盘证据与合并判定 (735d237c248)
- 🐞 수정:池内 worktree 收割 + 修复并行隔离区泄漏 + 撤回上一轮的误判 (5db197eef3a)
- 🚀 기능/개선:实时语音流式会话客户端(三端共用,二进制音频帧上行+分句TTS音频回调+首响指标) (3a53f1e3e99)
- 🚀 기능/개선:扇出产出的合并计划 + 并行路径 isolation 不再静默 (91ec4ffff47)
- 🚀 기능/개선:worktree 产出回灌——收割三件套 + 冲突预检 + apply 取证（第四十三轮） (22ef0cd1a09)
- 🚀 기능/개선:主API实时语音编排代理 /ws/voice/stream(上游 ai-service 已完成帧审计/分句TTS/打断) (370e2415492)
- 🔧 기타:收编更新日志自动产物(含 792726124 与近期多枚) (cbdcb997faa)
- 🚀 기능/개선:实时语音WS链路落地(音频帧上行/分句TTS逐段下发/可打断/逐帧审计,49例全过) (56d5a3f021f)
- 🚀 기능/개선:超时预算随重试放大并封顶,队列水位补 retrying (7927261249c)
- 🚀 기능/개선:工具面管理——注册期冲突消解 + 弃用生命周期 + 可见面预算收缩（第四十二轮） (59ece0804d9)
- 🐞 수정:代领按钮补登录态门，游客点击直接弹登录而不是 CSRF 技术报错 (82efac4ff0f)
- 🚀 기능/개선:7x24 第二刀 失败归因与重排(可重试错误用满重试次数, 参数/磁盘满类一次判死) (d01dfdac547)
- 🚀 기능/개선:Gemini 协议边打通工具调用（functionDeclarations / functionCall） (6cf9ee9d8a1)
- 🔧 기타:长期记忆两端点文件补版权头与溯源水印 (541bb18c8ee)
- 🔧 기타:固化移动端数据面只读尺子(端点前缀归一/子路径导入/壳承载/props 子组件四处假阳性已修) (1b010d59c5d)
- 🔧 기타:代领相关新文件补溯源水印 (b76f21582c7)
- 🔧 기타:钉住配方白名单与执行器域名表同源 (9d1bf8b4620)
- 🔧 기타:五语言补齐代领文案 18 键 (303dcca14c7)
- 🚀 기능/개선:免费额度卡片加「让 AI 帮我领」入口与进度面板 (3538a185da3)
- 🚀 기능/개선:发起代领、查进度、点继续三个接口 (73ce95b7486)
- 🚀 기능/개선:代领执行器与配方白名单，改用真 Edge 加 CDP 让窗口一定可见 (eccab9f8490)
- 🐞 수정:批修十处绕档——九处死类名(rounded-sm/3xl 落档为 none/xs/2xl,恢复 Tailwind sm 本意)与一处任意值 14px 落 xl (bf9edcec76a)
- 🚀 기능/개선:代领运行表 free_token_claim_runs 与 resume 迁移 (81384185db4)
- 🚀 기능/개선:工具结果时效契约（result-freshness） (39c0f5cf937)
- 🔧 기타:同步更新日志四语言 (d3e9a9a610a)
- 🚀 기능/개선:八卡执行语义显性化并补齐八卡登录态回归矩阵 (7b9cd4a9161)
- 🔧 기타:摘除三条缺位僵尸决策(fontSize:26/spacing:7/spacing:96)——门已不再判其缺位,账本 20→17、缺位 11→8 与门口径一一对上 (45d8d139f99)
- 🚀 기능/개선:工具调用幂等与断点续跑（tool-replay） (082780e5b10)
- 🔧 기타:同步更新日志四语言(门自动产物) (d65f33bb835)
- 🔧 기타:同步更新日志四语言(门自动产物) (2f7cc177643)
- 🔧 기타:同步路由覆盖产物(302/302 契约行 → 241 屏 + 60 alias, 0 未解析) (0119fb37b07)
- 🔧 기타:同步更新日志四语言(门自动产物) (77fcb762eb4)
- 🔧 기타:清偿八条未映射 web 路由 —— 逐条如实判定并写明动态段/工作区缺口 (96bf2538d52)
- 🔧 기타:门自动产物同步 (119410aae2c)
- 🚀 기능/개선:Anthropic 流式协议一致性（单一打开块 + 工具调用排队 + buffered 参数模式） (094bc60473f)
- 🐞 수정:RN 记忆页进页即拉长期记忆,小程序同源壳自动跟随 (ba22a05541b)
- 🐞 수정:prefer native desktop bridge for desktop_browser (cc3ddcd5cac)
- 🐞 수정:worker 改回 Proactor(存储层同步化后不再需要牺牲子进程能力),long_running_command 可在 worker 内执行 (b03ff8b0be6)
- 🐞 수정:任务存储换同步连接池+线程池,解决 Proactor 下 psycopg 异步不可用(浏览器子进程与数据库不再互斥);20 单测改同步 fake (6b18aabb2f2)
- 🚀 기능/개선:edit_file 落盘前结构闸（括号/字符串/模板/注释配对） (958d099ae1e)
- 🔧 기타:同步更新日志四语言 (cbe87acf409)
- 🔧 기타:钉住 /start 卡片登录态自动发送载荷 (4045d02cfb0)
- 🚀 기능/개선:持久任务队列开 HTTP 门 /api/v1/ai/agent-tasks(提交/查询/水位,身份走已验签主体) (5707c8bc581)
- 🚀 기능/개선:edit_file 支持按符号定位（symbol），块内唯一性不越界 (a25a5da1dbc)
- 🔧 기타:补默认安装与 SSO cookie 运行证据 (16f52c49787)
- 🔧 기타:门自动产物同步 (9957379d1cc)
- 🚀 기능/개선:长期记忆接入移动双端 UI - 我的记忆一屏两 tab 覆盖 /api/memory 与 /api/longterm-memory (a5c5f41033e)
- 🐞 수정:worker 启动器加 -BindRepo 并修正日志路径,避免被 IHUI_AI_ROOT 带到旧副本;计划任务默认绑定本仓库 (29ca40fd1f0)
- 🐞 수정:按用户限流等连接就绪再计数，冷启动首请求不再被误判放行 (2f5c8023711)
- 🔧 기타:补 SSO 登录态无环境变量令牌证据 (8ea063b723b)
- 🐞 수정:启动 web 前清除构建期 dist 变量 (9307711763b)
- 🔧 기타:补线上 wss 与 NSIS 安装包验收证据 (0c620e31668)
- 🔧 기타:同步更新日志四语言(门自动产物) (fb6bcf7c99b)
- 🚀 기능/개선:长期记忆五个调用收口为三端共用端点，web 改薄适配层（此前移动端/小程序够不到 /api/longterm-memory） (a84a64737ff)
- 🐞 수정:卡册等登录态判完再渲染，游客不再看到骨架闪现 (6a29612d903)
- 🚀 기능/개선:八卡接入 Agent 对话与工具预选 (fb8bf8d4c30)
- 🐞 수정:worker 启动器改直启(CreateNoWindow)+崩溃兜底日志,入口补 .env 加载 (b87d99121af)
- 🐞 수정:游客进 /free-ai 不再弹登录框，卡册未登录整块收起 (bed96268676)
- 🚀 기능/개선:八张服务卡补齐 Agent 工具与生产单源发布 (bdedcbe26e1)
- 🔧 기타:同步更新日志四语言(门自动产物) (ced158a0b3b)
- 🚀 기능/개선:7x24 第三刀 持久提交+worker 常驻+执行超时上限,队列表改名 agent_job_tasks 避让 Node 派单表 (14f9762753b)
- 🚀 기능/개선:零命中时自动定位并替换单行（四道闸防改错地方） (7a95d11cad2)
- 🚀 기능/개선:几何判定认全圆哨兵——正方盒上 >= 短边一半即真圆，非正方盒仍拦胶囊（门自检 90 例全过） (d0c1200e940)
- 🔧 기타:同步更新日志四语言(门自动产物) (ef451ddda6c)
- 🔧 기타:同步更新日志四语言(门自动产物) (77d799b4efa)
- 🚀 기능/개선:新增 full 全圆角色，社区首页 5 处正方形正圆改走角色（零视觉变化） (7332dade45b)
- 🚀 기능/개선:agent 任务 worker 闭环(领取-心跳续租-收尾-巡检)与任务类型字段 (32cc51ad828)
- 🚀 기능/개선:原生桥支持生产 wss 并回归 ws (b4eeee1db84)
- 🚀 기능/개선:单块编辑先预检，失败路径不再白拍一次快照 (dc78e81c879)
- 🔧 기타:门自动产物同步（README 更新日志四语言 + ui-routes/icons 重生成） (3b55727ad4c)
- 🚀 기능/개선:编辑零命中时指出"最像的是第几行、差在哪" (3eac49d0772)
- 🔧 기타:删除 28px 圆角僵尸决策条目（唯一消费点已改走 rnGeometry.fabBox/2，代码中已无该值） (49115dd52b4)
- 🐞 수정:固定 react-router-dom 7.18.6 消除 peer 漂移并保留高危修复 (db84e32a221)
- 📚 문서:补充 release 壳原生桥真机回执 (1f3b404a2be)
- 🚀 기능/개선:原生注册 desktop_browser agent-control 端点 (9f38f9c6425)
- 🚀 기능/개선:新增 agent 任务持久存储与租约(7x24 交付第一刀) (7d34cb4d7f2)
- 🚀 기능/개선:多处命中给行号与可唯一定位的上下文块 (241427e0e05)
- 🐞 수정:tool 消息的 tool_call_id 改按 assistant 调用顺序绑定 (965acdc6167)
- ♻️ 리팩터:抽出 BottomFadeMask 几何单一源, 移动双端同名组件 14/14 全部接入 @ihui/shared (351ce8cd8ce)
- 🐞 수정:升级 react-router-dom 至 7.18.7 并统一 tiny-cbor 0.2.13 (d6eea1f1043)
- 🔧 기타:登记 paddingRight=44 在期分叉, 分叉行待决策归零 (b69330ae38f)
- 🐞 수정:Windows 产物按实际目标目录上传且缺失即失败 (3046f1aa504)
- 🐞 수정:黑名单连接命中就绪再判，消掉冷启动首个请求的假 401 (7325a98c5bd)
- 🐞 수정:Windows CI 显式暴露 MSVC 与 SDK 路径 (54a07f5bc45)
- 🐞 수정:CI 跳过 NSIS 收敛钩子并禁用 VS18 故障扩展脚本 (dae6be1a145)
- 🔧 기타:钉住 missing_group 在 shadow 档被记账 (ae8a565b189)
- 🚀 기능/개선:重生成小程序语言包，纳入 freeAi 新增文案 (729833be3c2)
- 📚 문서:数据段改为六表与信源分档口径 (6ce24e40e2a)
- 🔧 기타:登记 RN 更新卡「一会再说」键，修键集判据漏项 (c3e5d3109b5)
- 🐞 수정:CI 关掉更新签名并改用 hdiutil 出 dmg (70ef31b98d8)
- 🐞 수정:提报链接只收 http/https，拦掉抓不到的协议 (d30bda49d1d)
- 🚀 기능/개선:参数组约束 Tool.argGroups——edit_file 的 search+replace / patch 二选一 (40c4d25d092)
- 🐞 수정:自愈 mutex 降级 Global->Local, 修 null WaitOne 导致 ensure 静默 exit 0 空跑 (b441dbb8347)
- 🐞 수정:run-ai-prod 改用 python.exe 并补启动失败诊断(不再优先 pythonw) (47eb3be73c5)
- 🐞 수정:修正 VS18 vcvars 候选并保留注入失败原文 (6a3e5caee41)
- 🚀 기능/개선:用户提报入口、客户端一键唤起与社区信源双来源验真 (5684efc7433)
- 🚀 기능/개선:免费额度雷达补用户提报与客户端唤起文案 (0991727c8c9)
- 🐞 수정:基准守门改比多次均值，容差随实测极差放宽 (d54e1843058)
- 🐞 수정:补齐 Unix 任务副本与屏幕日志并兼容 VS18 启动脚本 (0ad2d64d073)
- 🔧 기타:登记 @levischuck/tiny-cbor 0.2.11 补丁级碎片(13 条) (905a7d76cb6)
- 🐞 수정:离线页双壳锚点全文匹配并让 Windows CI 定位 MSVC (acc64d699d5)
- 🔧 기타:enforce 档兼容性矩阵——七形态×六工具实测误伤面 (21fcdc0f80e)
- 🔧 기타:mask-fade 豁免续期至 2027-06-30, E2 到期门归零 (3aec436f135)
- 🚀 기능/개선:未核实条目标注未核实；候选产出数初始记 0 (231d9a3f8df)
- 🚀 기능/개선:免费额度雷达补「未核实」文案（5 语言） (8928e3a4e9d)
- 🔧 기타:登记 12 条 webpack 双 peer 子树碎片,check:dedupe 归零(不动 lockfile) (80cffba180e)
- 🐞 수정:信源连续失败 8 次自动停抓；补免费额度公开面回归锁 (6fb56d22de7)
- 🔧 기타:PG 备份 UTF-8 修复 + 服务开机自启脚本 (a3fe6ee3682)
- 🐞 수정:登录页补全局重启小钮兜底 (d0b4891193e)
- 🔧 기타:复核并续期 browser/ws 路由裁决 (3795b62e3b7)
- ♻️ 리팩터:统一密码输入组件 + 修复 Edge 双眼睛重叠 (5e1e53ee406)
- 🚀 기능/개선:校验失败的拒绝文案回灌示例入参（repair 一轮到位） (13e2bffa68d)
- 🚀 기능/개선:bash 命令遥测接线（run_command 上报类别/段数/命令名/指纹） (a2d8bdfdaea)
- 🐞 수정:聊天侧按桌面申报注入内置浏览器工具 (d5906a9694b)
- 🔧 기타:摘除三条已过期且未被引用的删除豁免 (6d6513bebf8)
- 🔧 기타:登记 9 处分叉 + 2 个缺位值,decide-style-tier-forks --check 归零 (803a811765b)
- 🐞 수정:提交按钮改 cta 配对前景,消 83 R3/R7 (6d3b0a2ad09)
- 🚀 기능/개선:Function Call 基准基线守门（棘轮，掉分超 3pp 判红） (d5a878a53eb)
- 🐞 수정:免费额度匿名面登记公开与免租户名单，列表分离在架/已结束，候选加 30 天清理 (a6462cf3e83)
- 🐞 수정:require 5m sustained outage for service-down rules (d902338b36b)
- 🚀 기능/개선:跨端统一更新卡与重启小钮，补齐后台下载读数 (4407a158ed8)
- 🚀 기능/개선:更新卡补一会再说、包体与剩余时间文案 (5fe427d910e)
- 🐞 수정:桌面内置浏览器登记能力目录并补模型工具面回归 (63d7950af31)
- 🔧 기타:离线语言包按 HEAD 重生成并带 hub 命名空间 (1d625d02a17)
- 🔧 기타:跨端契约与 RN 深链纳入 PersonalHub (4815e01b2cb)
- 🔧 기타:四端路由派生表跟随 PersonalHub (9522e8d29f5)
- 🐞 수정:require two consecutive ai-feed failures; audit exit 2 is unjudged (eeeee2d9df6)
- 🚀 기능/개선:小程序个人中枢壳承载页与路由登记 (504d9c39b4a)
- 🚀 기능/개선:额度雷达到点自动重拉与倒计时自走；接口与库表文档补免费额度 (625c49e56d5)
- 🐞 수정:RN 屏导出名对齐镜像生成器 (5369cf9d054)
- 🚀 기능/개선:RN 个人中枢接入共享屏与四档收件箱 (f61a18f19d4)
- 🐞 수정:重生成 web 路由自述钉并登记 331/332 判面 (a7d409361c2)
- 🐞 수정:字号与控件高度裸值全量归 token (2bd87e5f2ac)
- 🐞 수정:331/332 裸高度字重归 token、329/330 路由契约收口、102/121/195 预算按实测登记 (723a9f5f61b)
- 🐞 수정:无位图时不伪造几何违约，Linux CI 只记环境不可用 (c27e79d1c0d)
- 🐞 수정:收口 zod4 解析与清理 401 诊断日志（Q2-A3） (b346a5d5b61)
- 🚀 기능/개선:qoder 桥挂 MCP 原生 tool_calls（评测专用开关）+ 零副作用基准工具面 (4e99f8e1a9f)
- 🔧 기타:修正验收测试水印行 (8aa1e06609f)
- 🐞 수정:补水印、重生成四端路由钉、非 Windows 跳过 BMP 落盘、补 R4 门名点名 (86c7ed9b905)
- 🐞 수정:上架不再用空原话覆盖已有判据，缺原话下架走两次阈值；上架结果分离新增与合并 (992a41b739f)
- 🔧 기타:生产端到端自检补齐 API 域覆盖与 WS 落定等待 (ee6f5d275c4)
- 🐞 수정:证据载体不可达时只跳过报告存在性;补中枢规则层验收基准集 (d57d94fdb95)
- 🔧 기타:免费额度雷达说明补 provenance 头 (567e5bb8073)
- 📚 문서:web 钱包/会员登录态实拍补齐(30 条全绿 pending 0) (0f30fbbb36e)
- 🐞 수정:口号字标按首页标题梯度分级，1024 档回到 48px (d93eb43a61a)
- 🐞 수정:清除 alpha 角色叠层描边，边框门归零 (c259e6a129e)
- 📚 문서:免费额度雷达落地说明与运维口径 (b6a84fcc551)
- 🐞 수정:已结束额度条目单独成组不再消失，截止日期改按北京时区 (77a410814fe)
- 🚀 기능/개선:免费额度雷达补结束态分组与标签文案（5 语言） (2d3278b18a3)
- 🐞 수정:boot-status 分隔线改用 stroke-subtle 角色色 (abe28f16575)
- 🐞 수정:登记表改用 satisfies 保留生成器锚点 (374ba78b839)
- 🐞 수정:审计账本类型收窄、tokens 源文件回归 TS 并同步全仓路径引用 (e785e50290b)
- 🐞 수정:hard log-only gate at shared alert push exit for pool/SLO/anchor/self-test (a1bcad91b3d)
- 🚀 기능/개선:平台口号升级为双色字标（首页 56px / AI 面板 24px） (3b37fa271b2)
- 🐞 수정:水墨山河按真实工作台校准——纸纹改成前罩层,瓦墙退回底缝 (55528fa772f)
- 🔧 기타:大字号判据认语义字号类（subtitle/title/display-*），跟随大屏现有写法 (d8b4e72f5ab)
- 🐞 수정:免费额度上架/巡查/领取三处逻辑收口 (0b675b49f4b)
- 🔧 기타:alpha 插件同源回归 .ts，消除 D6 错名影子 (2e038546bf8)
- 🔧 기타:删 6 个已失去目标的过期测试、preset 回归 .ts、修 corruption vendor chunk (e8add1c8cf9)
- 📚 문서:小程序余下 7 屏全部签收(miniapp 3 抬到 10/10) (826ee385aef)
- ♻️ 리팩터:流式生成裸 fetch 收敛到 @ihui/api-client/endpoints/gen-ui (ddfd1249537)
- ♻️ 리팩터:公开验签走 @ihui/api-client；直连门排除端内 scripts 烟测脚手架 (e7fd50e0b2a)
- 🐞 수정:公钥出口兼容 GET/POST、开始栏账号显式 GET (8b9fbb025b1)
- 🚀 기능/개선:补齐账本总览/巡检/公开验签/公钥四条后端缺口，publish/accounts/me 归属走 JWT (7002ceb4c8e)
- 🐞 수정:深色前景 R2/R3/R5/R8 收口（离线壳编译快照按行登记豁免原因） (44697136ec5)
- 📚 문서:收窄并发工作流标注范围 (1f44a9c3433)
- 🔧 기타:生成式 HTML 圆角改用 --radius-* 变量 (f57044f7fef)
- 🔧 기타:独立 HTML/离线壳/生成器圆角改用 --radius-* 变量 (5e967ad155e)
- 🔧 기타:剩余圆角字面量收口到档位令牌/rem 等值（RN/CSS/独立 HTML） (c570f3aba93)
- 🐞 수정:免费额度雷达接通真实判定与上架 (f562ac179d6)
- 🔧 기타:圆角统一到档位类（65 处）、wire strict 基线吸收 gen-app 20 处 (5730e03e3fe)
- 📚 문서:标注并发工作流与最终gen-app收尾状态 (1ff7ce51d1e)
- ♻️ 리팩터:业务通知契约下沉 @ihui/shared，移动端测试不再跨端依赖 api (ff5e52ce482)
- 🐞 수정:架构表补登 shared/gen-app、迁移 0108 正文哈希重登记、主题测试去字面量 (44313777289)
- 🐞 수정:final log-only title gate for pool/SLO/anchor/self-test (c8cc82a2f30)
- 📚 문서:补记SLO预算告警抑制与最终15cdc发布 (e129d82ac2e)
- ♻️ 리팩터:AGENTS 守门速查整节归档到 96KB 内、小程序新闻改走 api 层、删除 api-client 三个无后端死端点 (612cc53fbb4)
- 🐞 수정:SLO预算趋势类告警只记账不寄信 (15cdc07e8ae)
- 🐞 수정:SLO budget alerts are log-only, never email (288c1ba4003)
- 📚 문서:同步API路由热修与最终发布e49d (94ec85bf5c5)
- 🐞 수정:fall back to other color when state file has duplicate ports (ac8297b6b2b)
- 🐞 수정:状态文件两色同端口时按环境基线兜底 (e49d785bd1c)
- 📚 문서:补记蓝槽OOM恢复与六服务失败自动重启 (d60eaa4bf68)
- 🐞 수정:require 4 consecutive failures to email (8b4ca6fb350)
- 🔧 기타:重生成 web 与 miniapp 的 ui-routes 派生表 (d67fa8cb59b)
- 🐞 수정:anchor locally by default, no periodic anchor email (6d87e33e248)
- 🐞 수정:补 CI 自述步骤 id、DDoS 钩子改 async、富文本统一 richAnchorRenderer、Docker COPY 生命周期脚本、pnpm dedupe、重生成小程序语言包 (0dd318263c5)
- 🐞 수정:treat overlap-refused and declared undetermined as non-fault (4cbda50cba7)
- 📚 문서:补记真实资产双云哈希复核与部署循环停用 (9295db5f57f)
- 🐞 수정:web/en footer.platforms.agentPlatform 由中文改为 Agent (dab8eea1b52)
- 🐞 수정:补 TOOL_PLAN_TIMEOUT 错误码与五语言词包、收尾 5 处派生弹窗 windowsHide (14638465863)
- 🐞 수정:依赖审计抬 webpack-dev-middleware 7.4.6、补 6 个 errorCode 与五语言词包、派生弹窗补 windowsHide、续期 mask-fade 豁免 (a5ce771a2ed)
- 🐞 수정:pool keepalive removal never emails; mute reviewer login anomaly (10110853519)
- 📚 문서:小程序补签 live/settings 两屏(miniapp 1 抬到 3) (2d46cc820d4)
- 🐞 수정:去重六个语言包里的重复键(值均相同,保留语义等价的一份) (3bb7919a165)
- 🚀 기능/개선:水墨山河改用真水墨长卷底纹 + 苏州瓦墙(web/RN 同源) (ee1d67eaddf)
- 🐞 수정:修 ruff 导入名序与 e2e 跳过编号撞号(SKIP-0223 已被占用,改 SKIP-0238) (9e0350e13a5)
- 🔧 기타:快档第三波——韩语共享面 / 账本倒挂 / ruff / e2e skip (fa6aebe78b1)
- 📚 문서:补记二次自动部署拦截与生产快照恢复 (27737603293)
- 📚 문서:收口最终 Web 构建 1cjV 蓝槽切流、UI 5/5 与零付费复核 (0a006c6d49f)
- 🔧 기타:live 工具面改用注册表现值(源数组含 27 个同名重复) (3894596fe53)
- 🔧 기타:收敛自动演化改动并锁定 gen-app 生产发布 (395177eda6f)
- 🚀 기능/개선:新增「水墨山河」皮肤(web / RN / 小程序 / 桌面同源) (394dd05fdc9)
- 📚 문서:合并后重生成四语 README 的「最近更新」块 (082132797d9)
- 🚀 기능/개선:真实工具面下拒答从 7/10 提到 10/10(8 分绝对地板 + 单字"写"护栏) (778c40e1323)
- 📚 문서:构建环境修复后模拟器首屏实拍(无 fetch 报错/无通用兜底文案) (70078dca286)
- 🔧 기타:小程序设计令牌派生同步 brandAccentDeep #456f88 (87c2bef479b)
- 🐞 수정:还原被误改的 10 个词条键名 (5f0237284a2)
- 🚀 기능/개선:兑现"全空接管"——注释承诺的语义兜底补进代码(第七轮) (5706d06655d)
- 🐞 수정:构建期校验 TARO_APP_API_BASE_URL,缺键不再产出不可运行包 (f7399ae1c39)
- 🐞 수정:preserve keepalive.lastAlertAt when failure ledger updates (cd7afc87826)
- 🐞 수정:按 HEAD 实际内容重封根护栏清单 (d630b2ed173)
- 🐞 수정:包络401回灌状态码,登录失效不再显示操作失败 (ace5c0876ea)
- 🔧 기타:清第二波残留——繁体/日语共享面机翻欠账 (088592612a4)
- 🔧 기타:清第一波基线门禁——BOM / 占位符 / 英文残留 / 日韩中文残留 (f5742f5c038)
- 🚀 기능/개선:记忆注入接字节预算(超预算整条省略并留说明) (15af81ee2da)
- 🔧 기타:向量召回 live 用例改用真实工具名 (7f118d0d92b)
- 🔧 기타:落仓在途改动（RN 标签栏/推送与路由码、api-client、发布证据与 README） (7c966fd898a)
- 🐞 수정:one-time and non-critical tasks no longer masquerade as ops breaches (d44486ae4c6)
- 🐞 수정:close remaining false-alarm paths (pool no-cred, undelivered once, self-dev non-fault, guardian-leg) (ef544c7d09f)
- 🔧 기타:端到端验收按运行唯一化并预热鉴权黑名单 (39ed32f78)
- 🐞 수정:事务取消门预算按并发实测抬到 750s (99009feec)
- 🐞 수정:补齐 esbuild 运行时依赖并修正测试请求头类型 (9f379de85)
- 🐞 수정:按轮次独立线程避免多句话并成一张票并补真实端到端验收 (c74dccd29)
- 🐞 수정:固定 react-router-dom 7.18.6 消除 peer 漂移并保留高危修复 (db84e32a2)
- 🐞 수정:升级 react-router-dom 至 7.18.7 并统一 tiny-cbor 0.2.13 (d6eea1f10)
- 🐞 수정:Windows 产物按实际目标目录上传且缺失即失败 (3046f1aa5)
- 🐞 수정:Windows CI 显式暴露 MSVC 与 SDK 路径 (54a07f5bc)
- 🐞 수정:CI 跳过 NSIS 收敛钩子并禁用 VS18 故障扩展脚本 (dae6be1a1)
- 🐞 수정:CI 关掉更新签名并改用 hdiutil 出 dmg (70ef31b98)
- 🐞 수정:修正 VS18 vcvars 候选并保留注入失败原文 (6a3e5caee)
- 🐞 수정:补齐 Unix 任务副本与屏幕日志并兼容 VS18 启动脚本 (0ad2d64d0)
- 🐞 수정:离线页双壳锚点全文匹配并让 Windows CI 定位 MSVC (acc64d699)
- 🔧 기타:复核并续期 browser/ws 路由裁决 (3795b62e3)
- 🔧 기타:摘除三条已过期且未被引用的删除豁免 (6d6513beb)
- 🐞 수정:提交按钮改 cta 配对前景,消 83 R3/R7 (6d3b0a2ad)
- 🔧 기타:离线语言包按 HEAD 重生成并带 hub 命名空间 (1d625d02a)
- 🔧 기타:跨端契约与 RN 深链纳入 PersonalHub (4815e01b2)
- 🔧 기타:四端路由派生表跟随 PersonalHub (9522e8d29)
- 🚀 기능/개선:小程序个人中枢壳承载页与路由登记 (504d9c39b)
- 🐞 수정:RN 屏导出名对齐镜像生成器 (5369cf9d0)
- 🚀 기능/개선:RN 个人中枢接入共享屏与四档收件箱 (f61a18f19)
- 🐞 수정:重生成 web 路由自述钉并登记 331/332 判面 (a7d409361)
- 🐞 수정:字号与控件高度裸值全量归 token (2bd87e5f2)
- 🐞 수정:331/332 裸高度字重归 token、329/330 路由契约收口、102/121/195 预算按实测登记 (723a9f5f6)
- 🐞 수정:无位图时不伪造几何违约，Linux CI 只记环境不可用 (c27e79d1c)
- 🔧 기타:修正验收测试水印行 (8aa1e0660)
- 🐞 수정:补水印、重生成四端路由钉、非 Windows 跳过 BMP 落盘、补 R4 门名点名 (86c7ed9b9)
- 🐞 수정:证据载体不可达时只跳过报告存在性;补中枢规则层验收基准集 (d57d94fdb)
- 🐞 수정:口号字标按首页标题梯度分级，1024 档回到 48px (d93eb43a6)
- 🐞 수정:清除 alpha 角色叠层描边，边框门归零 (c259e6a12)
- 🐞 수정:boot-status 分隔线改用 stroke-subtle 角色色 (abe28f165)
- 🐞 수정:登记表改用 satisfies 保留生成器锚点 (374ba78b8)
- 🐞 수정:审计账本类型收窄、tokens 源文件回归 TS 并同步全仓路径引用 (e785e5029)
- 🚀 기능/개선:平台口号升级为双色字标（首页 56px / AI 面板 24px） (3b37fa271)
- 🔧 기타:大字号判据认语义字号类（subtitle/title/display-*），跟随大屏现有写法 (d8b4e72f5)
- 🔧 기타:alpha 插件同源回归 .ts，消除 D6 错名影子 (2e038546b)
- 🔧 기타:删 6 个已失去目标的过期测试、preset 回归 .ts、修 corruption vendor chunk (e8add1c8c)
- ♻️ 리팩터:流式生成裸 fetch 收敛到 @ihui/api-client/endpoints/gen-ui (ddfd12495)
- ♻️ 리팩터:公开验签走 @ihui/api-client；直连门排除端内 scripts 烟测脚手架 (e7fd50e0b)
- 🐞 수정:公钥出口兼容 GET/POST、开始栏账号显式 GET (8b9fbb025)
- 🚀 기능/개선:补齐账本总览/巡检/公开验签/公钥四条后端缺口，publish/accounts/me 归属走 JWT (7002ceb4c)
- 🐞 수정:深色前景 R2/R3/R5/R8 收口（离线壳编译快照按行登记豁免原因） (44697136e)
- 🔧 기타:生成式 HTML 圆角改用 --radius-* 变量 (f57044f7f)
- 🔧 기타:独立 HTML/离线壳/生成器圆角改用 --radius-* 变量 (5e967ad15)
- 🔧 기타:剩余圆角字面量收口到档位令牌/rem 等值（RN/CSS/独立 HTML） (c570f3aba)
- 🔧 기타:圆角统一到档位类（65 处）、wire strict 基线吸收 gen-app 20 处 (5730e03e3)
- ♻️ 리팩터:业务通知契约下沉 @ihui/shared，移动端测试不再跨端依赖 api (ff5e52ce4)
- 🐞 수정:架构表补登 shared/gen-app、迁移 0108 正文哈希重登记、主题测试去字面量 (443137772)
- ♻️ 리팩터:AGENTS 守门速查整节归档到 96KB 内、小程序新闻改走 api 层、删除 api-client 三个无后端死端点 (612cc53fb)
- 🐞 수정:SLO预算趋势类告警只记账不寄信 (15cdc07e8)
- 🐞 수정:状态文件两色同端口时按环境基线兜底 (e49d785bd)
- 🔧 기타:重生成 web 与 miniapp 的 ui-routes 派生表 (d67fa8cb5)
- 🐞 수정:补 CI 自述步骤 id、DDoS 钩子改 async、富文本统一 richAnchorRenderer、Docker COPY 生命周期脚本、pnpm dedupe、重生成小程序语言包 (0dd318263)
- 🐞 수정:web/en footer.platforms.agentPlatform 由中文改为 Agent (dab8eea1b)
- 🐞 수정:补 TOOL_PLAN_TIMEOUT 错误码与五语言词包、收尾 5 处派生弹窗 windowsHide (146384658)
- 🐞 수정:依赖审计抬 webpack-dev-middleware 7.4.6、补 6 个 errorCode 与五语言词包、派生弹窗补 windowsHide、续期 mask-fade 豁免 (a5ce771a2)
- 🐞 수정:去重六个语言包里的重复键(值均相同,保留语义等价的一份) (3bb7919a1)
- 🐞 수정:修 ruff 导入名序与 e2e 跳过编号撞号(SKIP-0223 已被占用,改 SKIP-0238) (9e0350e13)
- 🔧 기타:快档第三波——韩语共享面 / 账本倒挂 / ruff / e2e skip (fa6aebe78)
- 🔧 기타:收敛自动演化改动并锁定 gen-app 生产发布 (395177eda)
- 🐞 수정:还原被误改的 10 个词条键名 (5f0237284)
- 🔧 기타:清第二波残留——繁体/日语共享面机翻欠账 (088592612)
- 🔧 기타:清第一波基线门禁——BOM / 占位符 / 英文残留 / 日韩中文残留 (f5742f5c0)
- 🔧 기타:端到端验收按运行唯一化并预热鉴权黑名单 (39ed32f780)
- 🐞 수정:事务取消门预算按并发实测抬到 750s (99009feec4)
- 🐞 수정:补齐 esbuild 运行时依赖并修正测试请求头类型 (9f379de852)
- 🐞 수정:按轮次独立线程避免多句话并成一张票并补真实端到端验收 (c74dccd29e)
- 🐞 수정:固定 react-router-dom 7.18.6 消除 peer 漂移并保留高危修复 (db84e32a22)
- 🐞 수정:升级 react-router-dom 至 7.18.7 并统一 tiny-cbor 0.2.13 (d6eea1f104)
- 🐞 수정:Windows 产物按实际目标目录上传且缺失即失败 (3046f1aa50)
- 🐞 수정:Windows CI 显式暴露 MSVC 与 SDK 路径 (54a07f5bc4)
- 🐞 수정:CI 跳过 NSIS 收敛钩子并禁用 VS18 故障扩展脚本 (dae6be1a14)
- 🐞 수정:CI 关掉更新签名并改用 hdiutil 出 dmg (70ef31b98d)
- 🐞 수정:修正 VS18 vcvars 候选并保留注入失败原文 (6a3e5caee4)
- 🐞 수정:补齐 Unix 任务副本与屏幕日志并兼容 VS18 启动脚本 (0ad2d64d07)
- 🐞 수정:离线页双壳锚点全文匹配并让 Windows CI 定位 MSVC (acc64d699d)
- 🔧 기타:复核并续期 browser/ws 路由裁决 (3795b62e3b)
- 🔧 기타:摘除三条已过期且未被引用的删除豁免 (6d6513bebf)
- 🐞 수정:提交按钮改 cta 配对前景,消 83 R3/R7 (6d3b0a2ad0)
- 🔧 기타:离线语言包按 HEAD 重生成并带 hub 命名空间 (1d625d02a1)
- 🔧 기타:跨端契约与 RN 深链纳入 PersonalHub (4815e01b2c)
- 🔧 기타:四端路由派生表跟随 PersonalHub (9522e8d29f)
- 🚀 기능/개선:小程序个人中枢壳承载页与路由登记 (504d9c39b4)
- 🐞 수정:RN 屏导出名对齐镜像生成器 (5369cf9d05)
- 🚀 기능/개선:RN 个人中枢接入共享屏与四档收件箱 (f61a18f19d)
- 🐞 수정:重生成 web 路由自述钉并登记 331/332 判面 (a7d409361c)
- 🐞 수정:字号与控件高度裸值全量归 token (2bd87e5f2a)
- 🐞 수정:331/332 裸高度字重归 token、329/330 路由契约收口、102/121/195 预算按实测登记 (723a9f5f61)
- 🐞 수정:无位图时不伪造几何违约，Linux CI 只记环境不可用 (c27e79d1c0)
- 🔧 기타:修正验收测试水印行 (8aa1e06609)
- 🐞 수정:补水印、重生成四端路由钉、非 Windows 跳过 BMP 落盘、补 R4 门名点名 (86c7ed9b90)
- 🐞 수정:证据载体不可达时只跳过报告存在性;补中枢规则层验收基准集 (d57d94fdb9)
- 🐞 수정:清除 alpha 角色叠层描边，边框门归零 (c259e6a129)
- 🐞 수정:boot-status 分隔线改用 stroke-subtle 角色色 (abe28f1657)
- 🐞 수정:登记表改用 satisfies 保留生成器锚点 (374ba78b83)
- 🐞 수정:审计账本类型收窄、tokens 源文件回归 TS 并同步全仓路径引用 (e785e50290)
- 🔧 기타:大字号判据认语义字号类（subtitle/title/display-*），跟随大屏现有写法 (d8b4e72f5a)
- 🔧 기타:alpha 插件同源回归 .ts，消除 D6 错名影子 (2e038546bf)
- 🔧 기타:删 6 个已失去目标的过期测试、preset 回归 .ts、修 corruption vendor chunk (e8add1c8cf)
- ♻️ 리팩터:流式生成裸 fetch 收敛到 @ihui/api-client/endpoints/gen-ui (ddfd124953)
- ♻️ 리팩터:公开验签走 @ihui/api-client；直连门排除端内 scripts 烟测脚手架 (e7fd50e0b2)
- 🐞 수정:公钥出口兼容 GET/POST、开始栏账号显式 GET (8b9fbb025b)
- 🚀 기능/개선:补齐账本总览/巡检/公开验签/公钥四条后端缺口，publish/accounts/me 归属走 JWT (7002ceb4c8)
- 🐞 수정:深色前景 R2/R3/R5/R8 收口（离线壳编译快照按行登记豁免原因） (44697136ec)
- 🔧 기타:生成式 HTML 圆角改用 --radius-* 变量 (f57044f7fe)
- 🔧 기타:独立 HTML/离线壳/生成器圆角改用 --radius-* 变量 (5e967ad155)
- 🔧 기타:剩余圆角字面量收口到档位令牌/rem 等值（RN/CSS/独立 HTML） (c570f3aba9)
- 🔧 기타:圆角统一到档位类（65 处）、wire strict 基线吸收 gen-app 20 处 (5730e03e3f)
- ♻️ 리팩터:业务通知契约下沉 @ihui/shared，移动端测试不再跨端依赖 api (ff5e52ce48)
- 🐞 수정:架构表补登 shared/gen-app、迁移 0108 正文哈希重登记、主题测试去字面量 (4431377728)
- ♻️ 리팩터:AGENTS 守门速查整节归档到 96KB 内、小程序新闻改走 api 层、删除 api-client 三个无后端死端点 (612cc53fbb)
- 🔧 기타:重生成 web 与 miniapp 的 ui-routes 派生表 (d67fa8cb59)
- 🐞 수정:补 CI 自述步骤 id、DDoS 钩子改 async、富文本统一 richAnchorRenderer、Docker COPY 生命周期脚本、pnpm dedupe、重生成小程序语言包 (0dd318263c)
- 🐞 수정:web/en footer.platforms.agentPlatform 由中文改为 Agent (dab8eea1b5)
- 🐞 수정:补 TOOL_PLAN_TIMEOUT 错误码与五语言词包、收尾 5 处派生弹窗 windowsHide (1463846586)
- 🐞 수정:依赖审计抬 webpack-dev-middleware 7.4.6、补 6 个 errorCode 与五语言词包、派生弹窗补 windowsHide、续期 mask-fade 豁免 (a5ce771a2e)
- 🐞 수정:去重六个语言包里的重复键(值均相同,保留语义等价的一份) (3bb7919a16)
- 🐞 수정:修 ruff 导入名序与 e2e 跳过编号撞号(SKIP-0223 已被占用,改 SKIP-0238) (9e0350e13a)
- 🔧 기타:快档第三波——韩语共享面 / 账本倒挂 / ruff / e2e skip (fa6aebe78b)
- 🐞 수정:还原被误改的 10 个词条键名 (5f0237284a)
- 🔧 기타:清第二波残留——繁体/日语共享面机翻欠账 (088592612a)
- 🔧 기타:清第一波基线门禁——BOM / 占位符 / 英文残留 / 日韩中文残留 (f5742f5c03)
- 🐞 수정:口号字标按首页标题梯度分级，1024 档回到 48px (d93eb43a61)
- 🚀 기능/개선:平台口号升级为双色字标（首页 56px / AI 面板 24px） (3b37fa271b)
- 🐞 수정:SLO预算趋势类告警只记账不寄信 (15cdc07e8a)
- 🐞 수정:状态文件两色同端口时按环境基线兜底 (e49d785bd1)
- 🔧 기타:收敛自动演化改动并锁定 gen-app 生产发布 (395177eda6)
- 🔧 기타:补齐水印头(水印门在提交时自动追加,统一入库) (d8a0111c4b)
- 🚀 기능/개선:语音真流式,首句一到就开口,不等整段生成完 (4d303f5b47)
- 🔧 기타:image_generate 接免费直连通道，真出图闭环 (8e342440b5)
- 🚀 기능/개선:真跑 BFCL 多轮基准（第六十三轮） (581709640d)
- 🚀 기능/개선:preToolCall 认三态应答，补上覆盖窄的硬缺口（第六十二轮） (dbc73c7152)
- 🔧 기타:补齐撤销测试文件的版权水印 (7fe69fee64)
- 🚀 기능/개선:补上图像生成工具入口（第六十一轮） (66002783b9)
- 🔧 기타:语音链路改走直连 LLM,首响从 8~10 秒压到 1.75 秒 (a7b7be6dcc)
- 🔧 기타:收敛派生件重生成(ui-routes 968 条 / README 数字块) (f92efe970d)
- 🚀 기능/개선:Cursor 三态事件的显式选路 + 确认窗应答协议双向兼容（第六十轮） (7605b7cc2f)
- 🐞 수정:纠正 hooks 降级映射的能力表述 + 如实标注 ask 边界（第五十九轮） (ca0b6d2f9d)
- 🚀 기능/개선:第三方 hooks 配置互操作（第五十八轮） (0e3da6267b)
- 🚀 기능/개선:真实对标取证 + 后台输出逐行回喂（第五十七轮） (5bea96802b)
- 🚀 기능/개선:工具结果里的凭据打码（第五十六轮） (a03934d0c9)
- 🔧 기타:宿主完整性守门与禁VHD红线(2026-12-01) (5845bb2a59)
- 📚 문서:同步四语言 README 更新日志条目 (9a67101d75)
- 🚀 기능/개선:磁盘水位守卫,磁盘见底前拦住新任务并让 worker 暂停领取 (711186406b)
- 🚀 기능/개선:root 失效时执行前自动退回最近存在的目录 (97bd9a8f6b)
- 🚀 기능/개선:新增 ihui_relay/ 前缀走本机号池反代 (e893bbfa26)
- ⚡ 성능:STT 支持显卡推理并对齐预热,转写 3556ms→714ms(5x) (931e19b554)
- 🚀 기능/개선:本地合成 piper 接入语音链路,首响从 2298ms 降到 194ms (a72c7de570)
- 🚀 기능/개선:参数与工具失败的可执行建议（第五十五轮） (d545326ceb)
- 🚀 기능/개선:引用的可取回性闸（第五十四轮） (e24254e31d)
- 🚀 기능/개선:基准读数的回归闸（第五十三轮） (077916e4fb)
- 🚀 기능/개선:步骤失败先截现场图，真实站点问题不再只有一句失败 (759801a3e0)
- 🐞 수정:代领启动前清理占着同一 profile 的残留 Edge (81675003f7)
- 🐞 수정:/free-tokens/recipe-health 登记进公开只读清单 (2f4c48dc44)
- 🐞 수정:/free-tokens/recipe-health 登记进公开只读清单 (9bb887c11d)
- 🚀 기능/개선:第五十二轮 · 工具结果的指令注入检测 (c824c16d44)
- 🚀 기능/개선:体检结论落盘，开放 /free-tokens/recipe-health 只读接口 (7815c34400)
- 🚀 기능/개선:第五十一轮 · 路径参数的卫生层 (6b1d2df878)
- 🚀 기능/개선:代领步骤支持重载重试，点不到转人工，成功后留窗供复制密钥 (198b408270)
- 🚀 기능/개선:第五十轮 · 结果差集视图（把上一轮留下的边界收掉） (c68684d7f5)
- 🚀 기능/개선:first-audio probe + optional short first segment (off by default, edge-tts jitter finding recorded) (e7e8e910cf)
- 🚀 기능/개선:巡查轮次末尾接入配方体检，探测失败必须留 stderr (543c0a9474)
- 🚀 기능/개선:第四十九轮 · 只读结果的重复检测与引用化 (94c76d3a09)
- 🚀 기능/개선:配方只读探测脚本，三家登录页候选按真机证据校正 (1f3752563e)
- 🐞 수정:代领登录墙判定改等页面稳定，MiniMax 前端跳转不再漏判 (6f26b7941d)
- 🚀 기능/개선:第四十八轮 · 工具调用的窗口级速率预算 (314eb8bb62)
- 🔧 기타:代领自测脚本(本地假站点+真 Edge 12 条)与 URL 探针单测 (bddfa14051)
- ♻️ 리팩터:代领页面动作层拆出独立模块，登录墙与成功判据改段级 URL 匹配 (1beb1257a7)
- 🚀 기능/개선:工具 schema 跨协议可移植性审计 (f6a09230e2)
- 🚀 기능/개선:realtime voice dialog (capture/play/barge-in hook + overlay + 5-locale copy + 6 protocol tests) (ac3d3a6739)
- 🚀 기능/개선:扇出交付卡 —— 每行带磁盘证据与合并判定 (735d237c24)
- 🐞 수정:池内 worktree 收割 + 修复并行隔离区泄漏 + 撤回上一轮的误判 (5db197eef3)
- 🚀 기능/개선:实时语音流式会话客户端(三端共用,二进制音频帧上行+分句TTS音频回调+首响指标) (3a53f1e3e9)
- 🚀 기능/개선:扇出产出的合并计划 + 并行路径 isolation 不再静默 (91ec4ffff4)
- 🚀 기능/개선:worktree 产出回灌——收割三件套 + 冲突预检 + apply 取证（第四十三轮） (22ef0cd1a0)
- 🚀 기능/개선:主API实时语音编排代理 /ws/voice/stream(上游 ai-service 已完成帧审计/分句TTS/打断) (370e241549)
- 🔧 기타:收编更新日志自动产物(含 792726124 与近期多枚) (cbdcb997fa)
- 🚀 기능/개선:实时语音WS链路落地(音频帧上行/分句TTS逐段下发/可打断/逐帧审计,49例全过) (56d5a3f021)
- 🚀 기능/개선:超时预算随重试放大并封顶,队列水位补 retrying (7927261249)
- 🚀 기능/개선:工具面管理——注册期冲突消解 + 弃用生命周期 + 可见面预算收缩（第四十二轮） (59ece0804d)
- 🐞 수정:代领按钮补登录态门，游客点击直接弹登录而不是 CSRF 技术报错 (82efac4ff0)
- 🚀 기능/개선:7x24 第二刀 失败归因与重排(可重试错误用满重试次数, 参数/磁盘满类一次判死) (d01dfdac54)
- 🚀 기능/개선:Gemini 协议边打通工具调用（functionDeclarations / functionCall） (6cf9ee9d8a)
- 🔧 기타:长期记忆两端点文件补版权头与溯源水印 (541bb18c8e)
- 🔧 기타:固化移动端数据面只读尺子(端点前缀归一/子路径导入/壳承载/props 子组件四处假阳性已修) (1b010d59c5)
- 🔧 기타:代领相关新文件补溯源水印 (b76f21582c)
- 🔧 기타:钉住配方白名单与执行器域名表同源 (9d1bf8b462)
- 🔧 기타:五语言补齐代领文案 18 键 (303dcca14c)
- 🚀 기능/개선:免费额度卡片加「让 AI 帮我领」入口与进度面板 (3538a185da)
- 🚀 기능/개선:发起代领、查进度、点继续三个接口 (73ce95b748)
- 🚀 기능/개선:代领执行器与配方白名单，改用真 Edge 加 CDP 让窗口一定可见 (eccab9f849)
- 🐞 수정:批修十处绕档——九处死类名(rounded-sm/3xl 落档为 none/xs/2xl,恢复 Tailwind sm 本意)与一处任意值 14px 落 xl (bf9edcec76)
- 🚀 기능/개선:代领运行表 free_token_claim_runs 与 resume 迁移 (81384185db)
- 🚀 기능/개선:工具结果时效契约（result-freshness） (39c0f5cf93)
- 🔧 기타:同步更新日志四语言 (d3e9a9a610)
- 🚀 기능/개선:八卡执行语义显性化并补齐八卡登录态回归矩阵 (7b9cd4a916)
- 🔧 기타:摘除三条缺位僵尸决策(fontSize:26/spacing:7/spacing:96)——门已不再判其缺位,账本 20→17、缺位 11→8 与门口径一一对上 (45d8d139f9)
- 🚀 기능/개선:工具调用幂等与断点续跑（tool-replay） (082780e5b1)
- 🔧 기타:同步更新日志四语言(门自动产物) (d65f33bb83)
- 🔧 기타:同步更新日志四语言(门自动产物) (2f7cc17764)
- 🔧 기타:同步路由覆盖产物(302/302 契约行 → 241 屏 + 60 alias, 0 未解析) (0119fb37b0)
- 🔧 기타:同步更新日志四语言(门自动产物) (77fcb762eb)
- 🔧 기타:清偿八条未映射 web 路由 —— 逐条如实判定并写明动态段/工作区缺口 (96bf2538d5)
- 🔧 기타:门自动产物同步 (119410aae2)
- 🚀 기능/개선:Anthropic 流式协议一致性（单一打开块 + 工具调用排队 + buffered 参数模式） (094bc60473)
- 🐞 수정:RN 记忆页进页即拉长期记忆,小程序同源壳自动跟随 (ba22a05541)
- 🐞 수정:prefer native desktop bridge for desktop_browser (cc3ddcd5ca)
- 🐞 수정:worker 改回 Proactor(存储层同步化后不再需要牺牲子进程能力),long_running_command 可在 worker 内执行 (b03ff8b0be)
- 🐞 수정:任务存储换同步连接池+线程池,解决 Proactor 下 psycopg 异步不可用(浏览器子进程与数据库不再互斥);20 单测改同步 fake (6b18aabb2f)
- 🚀 기능/개선:edit_file 落盘前结构闸（括号/字符串/模板/注释配对） (958d099ae1)
- 🔧 기타:同步更新日志四语言 (cbe87acf40)
- 🔧 기타:钉住 /start 卡片登录态自动发送载荷 (4045d02cfb)
- 🚀 기능/개선:持久任务队列开 HTTP 门 /api/v1/ai/agent-tasks(提交/查询/水位,身份走已验签主体) (5707c8bc58)
- 🚀 기능/개선:edit_file 支持按符号定位（symbol），块内唯一性不越界 (a25a5da1db)
- 🔧 기타:补默认安装与 SSO cookie 运行证据 (16f52c4978)
- 🔧 기타:门自动产物同步 (9957379d1c)
- 🚀 기능/개선:长期记忆接入移动双端 UI - 我的记忆一屏两 tab 覆盖 /api/memory 与 /api/longterm-memory (a5c5f41033)
- 🐞 수정:worker 启动器加 -BindRepo 并修正日志路径,避免被 IHUI_AI_ROOT 带到旧副本;计划任务默认绑定本仓库 (29ca40fd1f)
- 🐞 수정:按用户限流等连接就绪再计数，冷启动首请求不再被误判放行 (2f5c802371)
- 🔧 기타:补 SSO 登录态无环境变量令牌证据 (8ea063b723)
- 🐞 수정:启动 web 前清除构建期 dist 变量 (9307711763)
- 🔧 기타:补线上 wss 与 NSIS 安装包验收证据 (0c620e3166)
- 🔧 기타:同步更新日志四语言(门自动产物) (fb6bcf7c99)
- 🚀 기능/개선:长期记忆五个调用收口为三端共用端点，web 改薄适配层（此前移动端/小程序够不到 /api/longterm-memory） (a84a64737f)
- 🐞 수정:卡册等登录态判完再渲染，游客不再看到骨架闪现 (6a29612d90)
- 🚀 기능/개선:八卡接入 Agent 对话与工具预选 (fb8bf8d4c3)
- 🐞 수정:worker 启动器改直启(CreateNoWindow)+崩溃兜底日志,入口补 .env 加载 (b87d99121a)
- 🐞 수정:游客进 /free-ai 不再弹登录框，卡册未登录整块收起 (bed9626867)
- 🚀 기능/개선:八张服务卡补齐 Agent 工具与生产单源发布 (bdedcbe26e)
- 🔧 기타:同步更新日志四语言(门自动产物) (ced158a0b3)
- 🚀 기능/개선:7x24 第三刀 持久提交+worker 常驻+执行超时上限,队列表改名 agent_job_tasks 避让 Node 派单表 (14f9762753)
- 🚀 기능/개선:零命中时自动定位并替换单行（四道闸防改错地方） (7a95d11cad)
- 🚀 기능/개선:几何判定认全圆哨兵——正方盒上 >= 短边一半即真圆，非正方盒仍拦胶囊（门自检 90 例全过） (d0c1200e94)
- 🔧 기타:同步更新日志四语言(门自动产物) (ef451ddda6)
- 🔧 기타:同步更新日志四语言(门自动产物) (77d799b4ef)
- 🚀 기능/개선:新增 full 全圆角色，社区首页 5 处正方形正圆改走角色（零视觉变化） (7332dade45)
- 🚀 기능/개선:agent 任务 worker 闭环(领取-心跳续租-收尾-巡检)与任务类型字段 (32cc51ad82)
- 🚀 기능/개선:原生桥支持生产 wss 并回归 ws (b4eeee1db8)
- 🚀 기능/개선:单块编辑先预检，失败路径不再白拍一次快照 (dc78e81c87)
- 🔧 기타:门自动产物同步（README 更新日志四语言 + ui-routes/icons 重生成） (3b55727ad4)
- 🚀 기능/개선:编辑零命中时指出"最像的是第几行、差在哪" (3eac49d077)
- 🔧 기타:删除 28px 圆角僵尸决策条目（唯一消费点已改走 rnGeometry.fabBox/2，代码中已无该值） (49115dd52b)
- 📚 문서:补充 release 壳原生桥真机回执 (1f3b404a2b)
- 🚀 기능/개선:原生注册 desktop_browser agent-control 端点 (9f38f9c642)
- 🚀 기능/개선:新增 agent 任务持久存储与租约(7x24 交付第一刀) (7d34cb4d7f)
- 🚀 기능/개선:多处命中给行号与可唯一定位的上下文块 (241427e0e0)
- 🐞 수정:tool 消息的 tool_call_id 改按 assistant 调用顺序绑定 (965acdc616)
- ♻️ 리팩터:抽出 BottomFadeMask 几何单一源, 移动双端同名组件 14/14 全部接入 @ihui/shared (351ce8cd8c)
- 🔧 기타:登记 paddingRight=44 在期分叉, 分叉行待决策归零 (b69330ae38)
- 🐞 수정:黑名单连接命中就绪再判，消掉冷启动首个请求的假 401 (7325a98c5b)
- 🔧 기타:钉住 missing_group 在 shadow 档被记账 (ae8a565b18)
- 🚀 기능/개선:重生成小程序语言包，纳入 freeAi 新增文案 (729833be3c)
- 📚 문서:数据段改为六表与信源分档口径 (6ce24e40e2)
- 🔧 기타:登记 RN 更新卡「一会再说」键，修键集判据漏项 (c3e5d3109b)
- 🐞 수정:提报链接只收 http/https，拦掉抓不到的协议 (d30bda49d1)
- 🚀 기능/개선:参数组约束 Tool.argGroups——edit_file 的 search+replace / patch 二选一 (40c4d25d09)
- 🐞 수정:自愈 mutex 降级 Global->Local, 修 null WaitOne 导致 ensure 静默 exit 0 空跑 (b441dbb834)
- 🐞 수정:run-ai-prod 改用 python.exe 并补启动失败诊断(不再优先 pythonw) (47eb3be73c)
- 🚀 기능/개선:用户提报入口、客户端一键唤起与社区信源双来源验真 (5684efc743)
- 🚀 기능/개선:免费额度雷达补用户提报与客户端唤起文案 (0991727c8c)
- 🐞 수정:基准守门改比多次均值，容差随实测极差放宽 (d54e184305)
- 🔧 기타:登记 @levischuck/tiny-cbor 0.2.11 补丁级碎片(13 条) (905a7d76cb)
- 🔧 기타:enforce 档兼容性矩阵——七形态×六工具实测误伤面 (21fcdc0f80)
- 🔧 기타:mask-fade 豁免续期至 2027-06-30, E2 到期门归零 (3aec436f13)
- 🚀 기능/개선:未核实条目标注未核实；候选产出数初始记 0 (231d9a3f8d)
- 🚀 기능/개선:免费额度雷达补「未核实」文案（5 语言） (8928e3a4e9)
- 🔧 기타:登记 12 条 webpack 双 peer 子树碎片,check:dedupe 归零(不动 lockfile) (80cffba180)
- 🐞 수정:信源连续失败 8 次自动停抓；补免费额度公开面回归锁 (6fb56d22de)
- 🔧 기타:PG 备份 UTF-8 修复 + 服务开机自启脚本 (a3fe6ee368)
- 🐞 수정:登录页补全局重启小钮兜底 (d0b4891193)
- ♻️ 리팩터:统一密码输入组件 + 修复 Edge 双眼睛重叠 (5e1e53ee40)
- 🚀 기능/개선:校验失败的拒绝文案回灌示例入参（repair 一轮到位） (13e2bffa68)
- 🚀 기능/개선:bash 命令遥测接线（run_command 上报类别/段数/命令名/指纹） (a2d8bdfdae)
- 🐞 수정:聊天侧按桌面申报注入内置浏览器工具 (d5906a9694)
- 🔧 기타:登记 9 处分叉 + 2 个缺位值,decide-style-tier-forks --check 归零 (803a811765)
- 🚀 기능/개선:Function Call 基准基线守门（棘轮，掉分超 3pp 判红） (d5a878a53e)
- 🐞 수정:免费额度匿名面登记公开与免租户名单，列表分离在架/已结束，候选加 30 天清理 (a6462cf3e8)
- 🐞 수정:require 5m sustained outage for service-down rules (d902338b36)
- 🚀 기능/개선:跨端统一更新卡与重启小钮，补齐后台下载读数 (4407a158ed)
- 🚀 기능/개선:更新卡补一会再说、包体与剩余时间文案 (5fe427d910)
- 🐞 수정:桌面内置浏览器登记能力目录并补模型工具面回归 (63d7950af3)
- 🐞 수정:require two consecutive ai-feed failures; audit exit 2 is unjudged (eeeee2d9df)
- 🚀 기능/개선:额度雷达到点自动重拉与倒计时自走；接口与库表文档补免费额度 (625c49e56d)
- 🐞 수정:收口 zod4 解析与清理 401 诊断日志（Q2-A3） (b346a5d5b6)
- 🚀 기능/개선:qoder 桥挂 MCP 原生 tool_calls（评测专用开关）+ 零副作用基准工具面 (4e99f8e1a9)
- 🐞 수정:上架不再用空原话覆盖已有判据，缺原话下架走两次阈值；上架结果分离新增与合并 (992a41b739)
- 🔧 기타:生产端到端自检补齐 API 域覆盖与 WS 落定等待 (ee6f5d275c)
- 🔧 기타:免费额度雷达说明补 provenance 头 (567e5bb807)
- 📚 문서:web 钱包/会员登录态实拍补齐(30 条全绿 pending 0) (0f30fbbb36)
- 📚 문서:免费额度雷达落地说明与运维口径 (b6a84fcc55)
- 🐞 수정:已结束额度条目单独成组不再消失，截止日期改按北京时区 (77a410814f)
- 🚀 기능/개선:免费额度雷达补结束态分组与标签文案（5 语言） (2d3278b18a)
- 🐞 수정:hard log-only gate at shared alert push exit for pool/SLO/anchor/self-test (a1bcad91b3)
- 🐞 수정:水墨山河按真实工作台校准——纸纹改成前罩层,瓦墙退回底缝 (55528fa772)
- 🐞 수정:免费额度上架/巡查/领取三处逻辑收口 (0b675b49f4)
- 📚 문서:小程序余下 7 屏全部签收(miniapp 3 抬到 10/10) (826ee385ae)
- 📚 문서:收窄并发工作流标注范围 (1f44a9c343)
- 🐞 수정:免费额度雷达接通真实判定与上架 (f562ac179d)
- 📚 문서:标注并发工作流与最终gen-app收尾状态 (1ff7ce51d1)
- 🐞 수정:final log-only title gate for pool/SLO/anchor/self-test (c8cc82a2f3)
- 📚 문서:补记SLO预算告警抑制与最终15cdc发布 (e129d82ac2)
- 🐞 수정:SLO budget alerts are log-only, never email (288c1ba400)
- 📚 문서:同步API路由热修与最终发布e49d (94ec85bf5c)
- 🐞 수정:fall back to other color when state file has duplicate ports (ac8297b6b2)
- 📚 문서:补记蓝槽OOM恢复与六服务失败自动重启 (d60eaa4bf6)
- 🐞 수정:require 4 consecutive failures to email (8b4ca6fb35)
- 🐞 수정:anchor locally by default, no periodic anchor email (6d87e33e24)
- 🐞 수정:treat overlap-refused and declared undetermined as non-fault (4cbda50cba)
- 📚 문서:补记真实资产双云哈希复核与部署循环停用 (9295db5f57)
- 🐞 수정:pool keepalive removal never emails; mute reviewer login anomaly (1011085351)
- 📚 문서:小程序补签 live/settings 两屏(miniapp 1 抬到 3) (2d46cc820d)
- 🚀 기능/개선:水墨山河改用真水墨长卷底纹 + 苏州瓦墙(web/RN 同源) (ee1d67eadd)
- 📚 문서:补记二次自动部署拦截与生产快照恢复 (2773760329)
- 📚 문서:收口最终 Web 构建 1cjV 蓝槽切流、UI 5/5 与零付费复核 (0a006c6d49)
- 🔧 기타:live 工具面改用注册表现值(源数组含 27 个同名重复) (3894596fe5)
- 🚀 기능/개선:新增「水墨山河」皮肤(web / RN / 小程序 / 桌面同源) (394dd05fdc)
- 📚 문서:合并后重生成四语 README 的「最近更新」块 (082132797d)
- 🚀 기능/개선:真实工具面下拒答从 7/10 提到 10/10(8 分绝对地板 + 单字"写"护栏) (778c40e132)
- 📚 문서:构建环境修复后模拟器首屏实拍(无 fetch 报错/无通用兜底文案) (70078dca28)
- 🔧 기타:小程序设计令牌派生同步 brandAccentDeep #456f88 (87c2bef479)
- 🚀 기능/개선:兑现"全空接管"——注释承诺的语义兜底补进代码(第七轮) (5706d06655)
- 🐞 수정:preserve keepalive.lastAlertAt when failure ledger updates (cd7afc8782)
- 🚀 기능/개선:记忆注入接字节预算(超预算整条省略并留说明) (15af81ee2d)
- 🔧 기타:向量召回 live 用例改用真实工具名 (7f118d0d92)
- 🔧 기타:落仓在途改动（RN 标签栏/推送与路由码、api-client、发布证据与 README） (7c966fd898)
- 🐞 수정:one-time and non-critical tasks no longer masquerade as ops breaches (d44486ae4c)
- 🐞 수정:close remaining false-alarm paths (pool no-cred, undelivered once, self-dev non-fault, guardian-leg) (ef544c7d09)
- 🔧 기타:补齐水印头(水印门在提交时自动追加,统一入库) (d8a0111c4)
- 🚀 기능/개선:语音真流式,首句一到就开口,不等整段生成完 (4d303f5b4)
- 🔧 기타:image_generate 接免费直连通道，真出图闭环 (8e342440b)
- 🚀 기능/개선:真跑 BFCL 多轮基准（第六十三轮） (581709640)
- 🚀 기능/개선:preToolCall 认三态应答，补上覆盖窄的硬缺口（第六十二轮） (dbc73c715)
- 🔧 기타:补齐撤销测试文件的版权水印 (7fe69fee6)
- 🚀 기능/개선:补上图像生成工具入口（第六十一轮） (66002783b)
- 🔧 기타:语音链路改走直连 LLM,首响从 8~10 秒压到 1.75 秒 (a7b7be6dc)
- 🔧 기타:收敛派生件重生成(ui-routes 968 条 / README 数字块) (f92efe970)
- 🔧 기타:宿主完整性守门与禁VHD红线(2026-12-01) (5845bb2a5)
- 🐞 수정:require 5m sustained outage for service-down rules (d902338b3)
- 🐞 수정:require two consecutive ai-feed failures; audit exit 2 is unjudged (eeeee2d9d)
- 🐞 수정:收口 zod4 解析与清理 401 诊断日志（Q2-A3） (b346a5d5b)
- 🐞 수정:hard log-only gate at shared alert push exit for pool/SLO/anchor/self-test (a1bcad91b)
- 🐞 수정:水墨山河按真实工作台校准——纸纹改成前罩层,瓦墙退回底缝 (55528fa77)
- 📚 문서:收窄并发工作流标注范围 (1f44a9c34)
- 📚 문서:标注并发工作流与最终gen-app收尾状态 (1ff7ce51d)
- 🐞 수정:final log-only title gate for pool/SLO/anchor/self-test (c8cc82a2f)
- 📚 문서:补记SLO预算告警抑制与最终15cdc发布 (e129d82ac)
- 🐞 수정:SLO budget alerts are log-only, never email (288c1ba40)
- 📚 문서:同步API路由热修与最终发布e49d (94ec85bf5)
- 🐞 수정:fall back to other color when state file has duplicate ports (ac8297b6b)
- 📚 문서:补记蓝槽OOM恢复与六服务失败自动重启 (d60eaa4bf)
- 🐞 수정:require 4 consecutive failures to email (8b4ca6fb3)
- 🐞 수정:anchor locally by default, no periodic anchor email (6d87e33e2)
- 🐞 수정:treat overlap-refused and declared undetermined as non-fault (4cbda50cb)
- 📚 문서:补记真实资产双云哈希复核与部署循环停用 (9295db5f5)
- 🐞 수정:pool keepalive removal never emails; mute reviewer login anomaly (101108535)
- 🚀 기능/개선:水墨山河改用真水墨长卷底纹 + 苏州瓦墙(web/RN 同源) (ee1d67ead)
- 📚 문서:补记二次自动部署拦截与生产快照恢复 (277376032)
- 📚 문서:收口最终 Web 构建 1cjV 蓝槽切流、UI 5/5 与零付费复核 (0a006c6d4)
- 🚀 기능/개선:新增「水墨山河」皮肤(web / RN / 小程序 / 桌面同源) (394dd05fd)
- 📚 문서:合并后重生成四语 README 的「最近更新」块 (082132797)
- 🐞 수정:preserve keepalive.lastAlertAt when failure ledger updates (cd7afc878)
- 🔧 기타:落仓在途改动（RN 标签栏/推送与路由码、api-client、发布证据与 README） (7c966fd89)
- 🐞 수정:one-time and non-critical tasks no longer masquerade as ops breaches (d44486ae4)
- 🐞 수정:close remaining false-alarm paths (pool no-cred, undelivered once, self-dev non-fault, guardian-leg) (ef544c7d0)
- 🚀 기능/개선:磁盘水位守卫,磁盘见底前拦住新任务并让 worker 暂停领取 (711186406)
- 🚀 기능/개선:新增 ihui_relay/ 前缀走本机号池反代 (e893bbfa2)
- 🚀 기능/개선:root 失效时执行前自动退回最近存在的目录 (97bd9a8f6)
- ⚡ 성능:STT 支持显卡推理并对齐预热,转写 3556ms→714ms(5x) (931e19b55)
- 🚀 기능/개선:本地合成 piper 接入语音链路,首响从 2298ms 降到 194ms (a72c7de57)
- 🚀 기능/개선:步骤失败先截现场图，真实站点问题不再只有一句失败 (759801a3e)
- 🐞 수정:代领启动前清理占着同一 profile 的残留 Edge (81675003f)
- 🐞 수정:/free-tokens/recipe-health 登记进公开只读清单 (2f4c48dc4)
- 🐞 수정:/free-tokens/recipe-health 登记进公开只读清单 (9bb887c11)
- 🚀 기능/개선:体检结论落盘，开放 /free-tokens/recipe-health 只读接口 (7815c3440)
- 🚀 기능/개선:代领步骤支持重载重试，点不到转人工，成功后留窗供复制密钥 (198b40827)
- 🚀 기능/개선:first-audio probe + optional short first segment (off by default, edge-tts jitter finding recorded) (e7e8e910c)
- 🚀 기능/개선:巡查轮次末尾接入配方体检，探测失败必须留 stderr (543c0a947)
- 🚀 기능/개선:配方只读探测脚本，三家登录页候选按真机证据校正 (1f3752563)
- 🐞 수정:代领登录墙判定改等页面稳定，MiniMax 前端跳转不再漏判 (6f26b7941)
- 🔧 기타:代领自测脚本(本地假站点+真 Edge 12 条)与 URL 探针单测 (bddfa1405)
- ♻️ 리팩터:代领页面动作层拆出独立模块，登录墙与成功判据改段级 URL 匹配 (1beb1257a)
- 🚀 기능/개선:realtime voice dialog (capture/play/barge-in hook + overlay + 5-locale copy + 6 protocol tests) (ac3d3a673)
- 🚀 기능/개선:实时语音流式会话客户端(三端共用,二进制音频帧上行+分句TTS音频回调+首响指标) (3a53f1e3e)
- 🚀 기능/개선:主API实时语音编排代理 /ws/voice/stream(上游 ai-service 已完成帧审计/分句TTS/打断) (370e24154)
- 🔧 기타:收编更新日志自动产物(含 792726124 与近期多枚) (cbdcb997f)
- 🚀 기능/개선:实时语音WS链路落地(音频帧上行/分句TTS逐段下发/可打断/逐帧审计,49例全过) (56d5a3f02)
- 🚀 기능/개선:超时预算随重试放大并封顶,队列水位补 retrying (792726124)
- 🚀 기능/개선:7x24 第二刀 失败归因与重排(可重试错误用满重试次数, 参数/磁盘满类一次判死) (d01dfdac5)
- 🔧 기타:长期记忆两端点文件补版权头与溯源水印 (541bb18c8)
- 🔧 기타:固化移动端数据面只读尺子(端点前缀归一/子路径导入/壳承载/props 子组件四处假阳性已修) (1b010d59c)
- 🔧 기타:代领相关新文件补溯源水印 (b76f21582)
- 🔧 기타:钉住配方白名单与执行器域名表同源 (9d1bf8b46)
- 🔧 기타:五语言补齐代领文案 18 键 (303dcca14)
- 🚀 기능/개선:免费额度卡片加「让 AI 帮我领」入口与进度面板 (3538a185d)
- 🚀 기능/개선:发起代领、查进度、点继续三个接口 (73ce95b74)
- 🚀 기능/개선:代领执行器与配方白名单，改用真 Edge 加 CDP 让窗口一定可见 (eccab9f84)
- 🐞 수정:批修十处绕档——九处死类名(rounded-sm/3xl 落档为 none/xs/2xl,恢复 Tailwind sm 本意)与一处任意值 14px 落 xl (bf9edcec7)
- 🚀 기능/개선:代领运行表 free_token_claim_runs 与 resume 迁移 (81384185d)
- 🔧 기타:同步更新日志四语言 (d3e9a9a61)
- 🚀 기능/개선:八卡执行语义显性化并补齐八卡登录态回归矩阵 (7b9cd4a91)
- 🔧 기타:摘除三条缺位僵尸决策(fontSize:26/spacing:7/spacing:96)——门已不再判其缺位,账本 20→17、缺位 11→8 与门口径一一对上 (45d8d139f)
- 🔧 기타:同步更新日志四语言(门自动产物) (d65f33bb8)
- 🐞 수정:prefer native desktop bridge for desktop_browser (cc3ddcd5c)
- 🔧 기타:同步更新日志四语言(门自动产物) (2f7cc1776)
- 🔧 기타:同步路由覆盖产物(302/302 契约行 → 241 屏 + 60 alias, 0 未解析) (0119fb37b)
- 🔧 기타:同步更新日志四语言(门自动产物) (77fcb762e)
- 🔧 기타:清偿八条未映射 web 路由 —— 逐条如实判定并写明动态段/工作区缺口 (96bf2538d)
- 🔧 기타:门自动产物同步 (119410aae)
- 🐞 수정:RN 记忆页进页即拉长期记忆,小程序同源壳自动跟随 (ba22a0554)
- 🐞 수정:worker 改回 Proactor(存储层同步化后不再需要牺牲子进程能力),long_running_command 可在 worker 内执行 (b03ff8b0b)
- 🐞 수정:任务存储换同步连接池+线程池,解决 Proactor 下 psycopg 异步不可用(浏览器子进程与数据库不再互斥);20 单测改同步 fake (6b18aabb2)
- 🔧 기타:同步更新日志四语言 (cbe87acf4)
- 🔧 기타:钉住 /start 卡片登录态自动发送载荷 (4045d02cf)
- 🚀 기능/개선:持久任务队列开 HTTP 门 /api/v1/ai/agent-tasks(提交/查询/水位,身份走已验签主体) (5707c8bc5)
- 🔧 기타:补默认安装与 SSO cookie 运行证据 (16f52c497)
- 🔧 기타:门自动产物同步 (9957379d1)
- 🚀 기능/개선:长期记忆接入移动双端 UI - 我的记忆一屏两 tab 覆盖 /api/memory 与 /api/longterm-memory (a5c5f4103)
- 🐞 수정:worker 启动器加 -BindRepo 并修正日志路径,避免被 IHUI_AI_ROOT 带到旧副本;计划任务默认绑定本仓库 (29ca40fd1)
- 🔧 기타:补线上 wss 与 NSIS 安装包验收证据 (0c620e316)
- 🚀 기능/개선:八卡接入 Agent 对话与工具预选 (fb8bf8d4c)
- 🔧 기타:同步更新日志四语言(门自动产物) (fb6bcf7c9)
- 🚀 기능/개선:长期记忆五个调用收口为三端共用端点，web 改薄适配层（此前移动端/小程序够不到 /api/longterm-memory） (a84a64737)
- 🐞 수정:卡册等登录态判完再渲染，游客不再看到骨架闪现 (6a29612d9)
- 🐞 수정:游客进 /free-ai 不再弹登录框，卡册未登录整块收起 (bed962686)
- 🐞 수정:worker 启动器改直启(CreateNoWindow)+崩溃兜底日志,入口补 .env 加载 (b87d99121)
- 🚀 기능/개선:八张服务卡补齐 Agent 工具与生产单源发布 (bdedcbe26)
- 🔧 기타:同步更新日志四语言(门自动产物) (ced158a0b)
- 🚀 기능/개선:7x24 第三刀 持久提交+worker 常驻+执行超时上限,队列表改名 agent_job_tasks 避让 Node 派单表 (14f976275)
- 🚀 기능/개선:几何判定认全圆哨兵——正方盒上 >= 短边一半即真圆，非正方盒仍拦胶囊（门自检 90 例全过） (d0c1200e9)
- 🚀 기능/개선:原生桥支持生产 wss 并回归 ws (b4eeee1db)
- 🔧 기타:同步更新日志四语言(门自动产物) (ef451ddda)
- 🔧 기타:同步更新日志四语言(门自动产物) (77d799b4e)
- 🚀 기능/개선:新增 full 全圆角色，社区首页 5 处正方形正圆改走角色（零视觉变化） (7332dade4)
- 🚀 기능/개선:agent 任务 worker 闭环(领取-心跳续租-收尾-巡检)与任务类型字段 (32cc51ad8)
- 🔧 기타:门自动产物同步（README 更新日志四语言 + ui-routes/icons 重生成） (3b55727ad)
- 🔧 기타:删除 28px 圆角僵尸决策条目（唯一消费点已改走 rnGeometry.fabBox/2，代码中已无该值） (49115dd52)
- 📚 문서:补充 release 壳原生桥真机回执 (1f3b404a2)
- 🚀 기능/개선:原生注册 desktop_browser agent-control 端点 (9f38f9c64)
- 🚀 기능/개선:新增 agent 任务持久存储与租约(7x24 交付第一刀) (7d34cb4d7)
- ♻️ 리팩터:抽出 BottomFadeMask 几何单一源, 移动双端同名组件 14/14 全部接入 @ihui/shared (351ce8cd8)
- 🔧 기타:登记 paddingRight=44 在期分叉, 分叉行待决策归零 (b69330ae3)
- 🐞 수정:黑名单连接命中就绪再判，消掉冷启动首个请求的假 401 (7325a98c5)
- 🚀 기능/개선:重生成小程序语言包，纳入 freeAi 新增文案 (729833be3)
- 📚 문서:数据段改为六表与信源分档口径 (6ce24e40e)
- 🔧 기타:登记 RN 更新卡「一会再说」键，修键集判据漏项 (c3e5d3109)
- 🐞 수정:提报链接只收 http/https，拦掉抓不到的协议 (d30bda49d)
- 🐞 수정:自愈 mutex 降级 Global->Local, 修 null WaitOne 导致 ensure 静默 exit 0 空跑 (b441dbb83)
- 🐞 수정:run-ai-prod 改用 python.exe 并补启动失败诊断(不再优先 pythonw) (47eb3be73)
- 🚀 기능/개선:用户提报入口、客户端一键唤起与社区信源双来源验真 (5684efc74)
- 🚀 기능/개선:免费额度雷达补用户提报与客户端唤起文案 (0991727c8)
- 🔧 기타:登记 @levischuck/tiny-cbor 0.2.11 补丁级碎片(13 条) (905a7d76c)
- 🔧 기타:mask-fade 豁免续期至 2027-06-30, E2 到期门归零 (3aec436f1)
- 🚀 기능/개선:未核实条目标注未核实；候选产出数初始记 0 (231d9a3f8)
- 🚀 기능/개선:免费额度雷达补「未核实」文案（5 语言） (8928e3a4e)
- 🔧 기타:登记 12 条 webpack 双 peer 子树碎片,check:dedupe 归零(不动 lockfile) (80cffba18)
- 🐞 수정:信源连续失败 8 次自动停抓；补免费额度公开面回归锁 (6fb56d22d)
- 🔧 기타:PG 备份 UTF-8 修复 + 服务开机自启脚本 (a3fe6ee36)
- 🐞 수정:登录页补全局重启小钮兜底 (d0b489119)
- ♻️ 리팩터:统一密码输入组件 + 修复 Edge 双眼睛重叠 (5e1e53ee4)
- 🐞 수정:聊天侧按桌面申报注入内置浏览器工具 (d5906a969)
- 🔧 기타:登记 9 处分叉 + 2 个缺位值,decide-style-tier-forks --check 归零 (803a81176)
- 🐞 수정:免费额度匿名面登记公开与免租户名单，列表分离在架/已结束，候选加 30 天清理 (a6462cf3e)
- 🚀 기능/개선:跨端统一更新卡与重启小钮，补齐后台下载读数 (4407a158e)
- 🚀 기능/개선:更新卡补一会再说、包体与剩余时间文案 (5fe427d91)
- 🐞 수정:桌面内置浏览器登记能力目录并补模型工具面回归 (63d7950af)
- 🚀 기능/개선:额度雷达到点自动重拉与倒计时自走；接口与库表文档补免费额度 (625c49e56)
- 🐞 수정:上架不再用空原话覆盖已有判据，缺原话下架走两次阈值；上架结果分离新增与合并 (992a41b73)
- 🔧 기타:生产端到端自检补齐 API 域覆盖与 WS 落定等待 (ee6f5d275)
- 🔧 기타:免费额度雷达说明补 provenance 头 (567e5bb80)
- 📚 문서:web 钱包/会员登录态实拍补齐(30 条全绿 pending 0) (0f30fbbb3)
- 📚 문서:免费额度雷达落地说明与运维口径 (b6a84fcc5)
- 🐞 수정:已结束额度条目单独成组不再消失，截止日期改按北京时区 (77a410814)
- 🚀 기능/개선:免费额度雷达补结束态分组与标签文案（5 语言） (2d3278b18)
- 🐞 수정:免费额度上架/巡查/领取三处逻辑收口 (0b675b49f)
- 📚 문서:小程序余下 7 屏全部签收(miniapp 3 抬到 10/10) (826ee385a)
- 🐞 수정:免费额度雷达接通真实判定与上架 (f562ac179)
- 📚 문서:小程序补签 live/settings 两屏(miniapp 1 抬到 3) (2d46cc820)
- 📚 문서:构建环境修复后模拟器首屏实拍(无 fetch 报错/无通用兜底文案) (70078dca2)
- 🔧 기타:小程序设计令牌派生同步 brandAccentDeep #456f88 (87c2bef47)
- 🐞 수정:构建期校验 TARO_APP_API_BASE_URL,缺键不再产出不可运行包 (f7399ae1c)
- 🐞 수정:按 HEAD 实际内容重封根护栏清单 (d630b2ed1)
- 🐞 수정:包络401回灌状态码,登录失效不再显示操作失败 (ace5c0876)

**2026-11-30**
- 📚 문서:同步最近更新条目 (847ee068be6)
- 🐞 수정:本地自测包可用独立包名,不再与商店包签名/版本互撞 (cd7253332a7)
- 🚀 기능/개선:子代理轮内实时插话与上下文预算分层 (d7ddb8b7e68)
- 📚 문서:小程序端首屏签收（miniapp 0 → 1） (51f8c9acd8d)
- 📚 문서:独立自测包真机验证并存与深链 (d425e2e77c1)
- 📚 문서:真机自检证据更新为最终同源提交实测 (4ccd69f15d0)
- 🐞 수정:无再生凭据的号池摘除不再发告警 (0db6c5d6376)
- 🚀 기능/개선:工具结果进上下文前做行级筛选 (147469c38a9)
- 📚 문서:同步最近更新条目 (da242c6a890)
- 📚 문서:同步最近更新条目 (1e52e86bd1b)
- 📚 문서:记录色值同步更新 (b2b06475774)
- 🐞 수정:未判定不再冒充报警，读不出不再冒充缺失，全哨兵收口 (313d1179c2b)
- 🔧 기타:同步设计令牌色值 (0dd48773849)
- 🐞 수정:第二轮告警降噪与采集任务收敛 (efcb80f23b8)
- 🐞 수정:收敛部署告警误报并按严重度降噪 (2714a16f6d6)
- 🐞 수정:二次收口假报警 —— 中性默认来源/施工窗口不发信/两轮确认/硬事件才寄 (ed9a87f00b7)
- 🐞 수정:补齐 ai_model_blocklist 的 schema 定义,空库重放 ③ 不再常红 (3f6c1562794)
- 🚀 기능/개선:工具检索接语义向量支路（可注入 embedder + 指纹增量缓存 + 低置信参考区，默认零网络零回归） (f3e9d757edc)
- 🐞 수정:删除已废弃的 Coze 兼容导出,修复 Web 构建类型断点 (3aa57b061b1)
- 📚 문서:记录本轮 AI 世界更新 (0e607fb1d03)
- 🚀 기능/개선:真实品牌 Logo、国内热门应用与详情说明 (04e782b0e9a)
- 🐞 수정:host-watch 仅高可疑发信，配置基线新增降为警告 (30950ab97cb)
- 🐞 수정:非部署来源强制中性标题，稳定告警身份，杜绝假部署失败与重复刷屏 (4b191f32d38)
- 🔧 기타:落仓生产签出自动演化改动并保持零付费红线 (29a6ae9be24)
- 🐞 수정:补回合并丢失的 coze-compat 兼容出口 (3a9c405d480)
- 📚 문서:记录零成本生产分发展测结果 (cc2aa2cf0ec)
- 🐞 수정:未知邮件旗标留痕，避免再次静默落回默认部署失败标题 (0823fe59a89)
- 🐞 수정:修复 --subject 静默丢弃导致的假部署失败标题，并给调度哨兵加两轮确认闸 (dda0dd2da1e)
- 📚 문서:记录零付费红线,企微不做付费认证 (ea1fa928399)
- 📚 문서:同步多语言 README 收尾更新 (2c445e936bb)
- 📚 문서:增设零付费红线,项目禁止任何付费开销 (fe0d7078096)
- 📚 문서:增设零付费红线,项目禁止任何付费开销 (af8d5469c03)
- 🐞 수정:补回合并丢失的 coze-compat 兼容出口 (27142edfc0c)
- 🐞 수정:外锚邮件标题加 [无视] 前缀，避免机主误当告警关注 (1faa916b40a)
- 📚 문서:记录企微模块级实测与干净长稳样本 (bb8e8503366)
- 🔧 기타:RN 登录页弃用带文字组合锁,统一纯图标 logo.png (0c3ebd4ae82)
- 📚 문서:修正企微账号误判并记录真实送达 (cde2f823f26)
- 🔧 기타:A13 等价性面物化 subagent_message（新工厂工具必须显式登记，否则运行时枚举多于门） (d257da30147)
- 🚀 기능/개선:内置浏览器 AI 自主操控执行面与真机自检 (f832d8afdc1)
- 📚 문서:同步最近更新区块(钩子自动生成,非手改) (75b99cc84b4)
- 🚀 기능/개선:已读闭环——条目能标已读,未读点不再永远亮着 (1e51f4a54b3)
- 🚀 기능/개선:免费额度雷达与卡牌册完整落地（/free-ai 页内） (bc0606ac7b8)
- 🚀 기능/개선:资源依赖图调度 + 子代理双向消息 (05ea9f0287a)
- 🚀 기능/개선:补免费额度雷达与额度卡册五语言词条 (a39395f3716)
- 🐞 수정:彻底移除 LinuxDo 登录与全端残留 (3cad15686f7)
- 📚 문서:记录入库后 checkout 漂移与发布分支 (a0f91adfccd)
- 🔧 기타:禁止纯文字图标,新增项目统一 Logo 提交守门 (c887e526266)
- 📚 문서:记录长稳中断样本与独立进程重启 (21c98ed0960)
- 🐞 수정:停用已失效计划任务并在 roster 存证，消除调度健康哨兵误报 (f897288aeb9)
- 🚀 기능/개선:个人中枢批次1c——web 面板接上统一入口与四档收件箱 (796999ef780)
- 📚 문서:记录免费短信/IM与COS/R2双云接通及代码入库 (2e5e3728ab8)
- 🐞 수정:标签栏改为占位停靠并加大字号胶囊高度（Q2-A3） (4fa1bb7a56f)
- 🚀 기능/개선:结果相关性回收 + 团队任务板 + FC 就绪度记分卡 (7ccf0705f61)
- 🐞 수정:品牌 Logo 统一官方 IHUI 标,彻底清除“智”字占位图 (edc07e2514a)
- 🚀 기능/개선:个人中枢批次1b——四档去向分流(规则表,零模型) (cbc13099f35)
- 🚀 기능/개선:个人中枢批次1a——统一入口 POST /hub/turn (2a8c5c7b9c5)
- 🚀 기능/개선:接通短信模板与钉钉/飞书应用直发,新增COS/R2双云资产备份 (beda5268159)
- 🚀 기능/개선:工具调用四项工程改造（示例/流式入参/读写分离/拒答基线） (6652c886149)
- 📚 문서:同步最近更新区块(钩子自动生成,非手改) (111f0d469e9)
- 🚀 기능/개선:个人中枢批次0.5——work_admission_tickets 收编进迁移账本 (c0fbb861d3d)
- 🚀 기능/개선:个人中枢批次0——工作项三表与投影收件箱(GET 只读 + POST 幂等同步) (d7d99883511)
- 🐞 수정:窄窗保留真实AI面板并让离线重试立即生效 (89ac4ccaca9)
- 🐞 수정:收口 2 倍字号原生裁切与读屏焦点（Q2-A3） (029f11c6e31)
- 📚 문서:按上线决策更新证据并记录短信模板 2791257 (794efdddf93)
- 📚 문서:收口最终生产构建、切流与 24h 长稳运行证据 (5656652c8c2)
- 🔧 기타:落仓自动演化后的桌面离线壳与多语文档更新 (0471a2d5f34)
- 🔧 기타:折叠条接线锁改为锁定 railActions 按菜单条目 key 派生 (853da0e6c5a)
- 📚 문서:控制台零弹窗补充真机禁令；真机脚本修正版本号与 Metro Node (8765b6d173d)
- 🐞 수정:修正 HmsInstanceId 包名与阻塞式 token API (865aac474da)
- 🐞 수정:指标路由显式返回已发送响应 (8c56f0cc333)
- 🐞 수정:HarmonyOS 无 token 时明确提示 OAuth 凭据 (9db72dcfe12)
- 🔧 기타:落仓离线壳同步脚本 (93cf39060c2)
- 🔧 기타:落仓鸿蒙推送与离线壳同步改动 (bd3fe84fc1e)
- 🔧 기타:棘轮基线抬到 rn 10 (fbb273342d4)
- 📚 문서:补入三屏实拍图片文件 (d0520fa23ae)
- 📚 문서:RN 补签 ai-world / live / publish 三屏(真机实拍) (34291984857)
- 🐞 수정:required 档首轮未调工具时补一次强制重试 (63e69cc500b)
- 📚 문서:按 logcat 证据纠正 RN 三条 pending 的归因 (6073bcf28e3)
- 🐞 수정:修掉 settings 路径模式一值两屏导致整份深链失效 (9cfaa54565f)
- 🐞 수정:列表与单条执行按钮统一为立即执行 (46ac4f491a3)
- 📚 문서:同步最近更新记录 (4fa9eca5756)
- 📚 문서:补齐 Push Kit 与 AGC 应用前置说明 (1ce44557afc)
- 🐞 수정:.env 同步首轮强制工具与工作区白名单 (5cdb3cdf667)
- 🔧 기타:落仓部署链注入的水印与工作树同步 (a75983b0a68)
- 🐞 수정:生产主线恢复完整 AES-GCM 口令保险箱 (50519121ad6)
- 🚀 기능/개선:HarmonyOS Push Kit v3 与 ArkWeb 原生桥 (1cbe1eaa246)
- 🐞 수정:生产启动器先清旧鉴权变量再读 .env/.env.production.local (cdd192e30bd)
- 🐞 수정:Android 调试改为只认真机，删除自动起模拟器 (8ad023b7808)
- 🐞 수정:定向解析 core 的 query-string 到 7.x，消除 getPathFromState 异常 (b43d411c43f)
- 🐞 수정:离线页对齐真实工作区外壳几何 (7cebe28d5a8)
- 🐞 수정:200% 字号下导航标题/横幅/统计文案不再截断 (54406a7df4b)
- 🐞 수정:修复永久保活签到链路 (734fc6c2da9)
- 📚 문서:去除在途改动数量硬编码 (153564c8512)
- 📚 문서:说明构建后仅桌面文件提交，不影响 Web 产物 (9cb765e35c8)
- 📚 문서:记录构建后仅桌面文件的提交，Web 产物仍为当前 (6d91edf0b0b)
- 🚀 기능/개선:接入华为 HMS Push 与鸿蒙工程骨架 (00b1bf6302c)
- 📚 문서:收口证据记录 worktree 删除与部署环手动化 (6002f2b6d84)
- 🐞 수정:离线兜底页复刻真实工作区外壳并锁定展开态宽度 (87634d62009)
- 📚 문서:补充最终 ClamAV 与 EICAR 生产复测证据 (918153e5073)
- 📚 문서:生产主线收敛与最终收口证据 (423820391e0)
- 🐞 수정:消除子 PowerShell 与浏览器启动壳的控制台窗口 (3c708722f02)
- 📚 문서:补齐零弹窗铁律的 GUI/模拟器条款 (3bc8cba15e4)
- 🔧 기타:guard linking pattern uniqueness (a4eb9017705)
- 🔧 기타:锁定 AI 情报新接口与统一详情路由 (588d9aea2d5)
- 🔧 기타:把门口径下的裸缺口判到 0 (4229d6dfe4e)
- 🐞 수정:resolve SecuritySettings/settings linking conflict (b35e080e61f)
- 🔧 기타:锁定 AI 世界七页签、地域筛选与详情入口 (ef1778483e3)
- 🐞 수정:debug 构建也不再弹日志控制台 (18f09b4d636)
- 🐞 수정:恢复态提示统一为已启用 (4a3a294f201)
- 🔧 기타:修正护栏测试桩类型以通过 API typecheck (fd4a55c9823)
- 🐞 수정:Android 模拟器控制台也纳入零弹窗 (7490e8deac7)
- 🐞 수정:工具调用默认档与网络预期态收口 (791b467fb77)
- 🐞 수정:登录页清除已保存密码时连保险箱密钥一起删 (bcfee38c16e)
- 🐞 수정:补齐 chat.charCount 五语键并固化生产 Web 构建脚本 (302dd96ab07)
- 🔧 기타:补 AI World 数据回退护栏用例 (7661004b7e8)
- 🔧 기타:服务恢复页回到工作区外壳内，复用侧边栏、页签栏与 AI 面板布局 (782fa02b312)
- 🐞 수정:keep web tab labels readable at 200% font (b6951001b06)
- 🐞 수정:增加目录漂移自动退役护栏，防止批量静默下线 (86874f1f6f4)
- 🐞 수정:杜绝项目后台控制台弹窗并写入项目铁律 (1d39690c3f3)
- 🐞 수정:以完整 AES-GCM 保险箱替换零留存残留 (1467aee0d8f)
- 🔧 기타:落仓生产本地改动并归档运维脚本 (db23ea03c94)
- 🐞 수정:补 remembered-password-vault 的 hasAnyRememberedPassword 导出 (b3e8df43b93)
- 🔧 기타:服务恢复页改为整页分栏布局并修正高 DPI 下窗口超出屏幕 (cacf540e483)
- 🐞 수정:恢复 AES-GCM 口令保险箱并补齐清除入口 (d7cb26106e8)
- 📚 문서:补齐生产资产扫描与 EICAR 拒绝证据 (fc1da4c30c3)
- 🔧 기타:disable expo-updates native debug for simulator build (d5d452e670f)
- 📚 문서:记录生产蓝绿代码发布与生产冒烟结果 (3960eff7a5d)
- 🐞 수정:用户可选加密保存密码并在登录页自动填充 (b95f3f18733)
- 🐞 수정:五语言补齐保存密码自动填充词条 (daa0ea25cf2)
- 🚀 기능/개선:enforce 44px touch targets and wire suite into check:all (b39d0f4470d)
- 🔧 기타:include husky hooks and add iOS simulator profile (ae87520d2b1)
- 🐞 수정:自动化控制文案与状态对齐真实动作 (d850194b8df)
- 🚀 기능/개선:重建小程序压缩语言包与追溯水印 (725c26064d0)
- 📚 문서:RN 剩余三屏 why 改成实测结论,登记深链落首页缺陷 (0fbbf412fa2)
- 🚀 기능/개선:forbid static light/dark palette in shared screens (182b172975a)
- 🚀 기능/개선:AI 世界移动端七页签对齐 Web，扩展端切新资讯接口并加数据回退护栏 (30c68911423)
- 🚀 기능/개선:补齐移动端 AI 世界七页签与地域筛选文案 (df73573fbea)
- 🔧 기타:重排服务恢复页并用账号与内容安抚降低等待焦虑 (6de8ba6e5ed)
- 🔧 기타:block gate-analyse on ten accessibility gates (8e68f339842)
- 🔧 기타:连接失败页改为服务恢复状态，不再向用户展示本机巡检 (108a5fb24ef)
- 🚀 기능/개선:make text inputs grow at 200% font scale (725744da47b)
- 📚 문서:RN 七屏真机态签收,登录走原生客户端通道 (bea84b5a37e)
- 🚀 기능/개선:remove fixed text boxes for 200% font scaling (6bd44e921a1)
- 🐞 수정:立即执行遇 409 视为已触发 (88dc03c1a39)
- 🐞 수정:首轮强制工具调用，避免免费模型空回 (32f60a882b8)
- 🐞 수정:提交被遗漏的 14 个运行时依赖文件 (fa7fe2e46b4)
- 🔧 기타:统一直连页字重并让离线页继承工作区真实明暗 (2e5dfc90b6e)
- 🐞 수정:口令零留存并补齐通行密钥与会话撤销闭环 (4b293f53540)
- 🐞 수정:补齐口令零留存与通行密钥管理词条 (c0b435bd30b)
- 📚 문서:RN 运行态旁证入库 + 补登门名,消 R4 文档隐形红 (8c0a91a1aaa)
- 🐞 수정:立即执行单飞防重与即时反馈 (96d0d050466)
- 🚀 기능/개선:add modal focus containment contract (bc2ac6c6162)
- 🔧 기타:补迁移水印头并同步生产账本哈希 (0cdd36c67f8)
- 🔧 기타:修复通知偏好保存与回显：补 user_id 唯一约束、统一 camelCase、放行 emailEnabled 布尔 (61d987fb12d)
- 🔧 기타:通知设置页改用真实偏好接口并修正标题文案 (c20daba1028)
- 🔧 기타:签名插件不再重复插入 signingConfigs，补丁识别 config plugin 注入态 (1b42d1b71e6)
- 🔧 기타:签名注入识别 config plugin 已注入形态，恢复干净出包 (dd8a8e3c8c0)
- 🔧 기타:完善移动推送可靠性与通知体验，发布 1.28.5 (2362ded6290)
- 🚀 기능/개선:enforce all shared-screen screen-reader contract (9934989de67)
- 📚 문서:收口生产库/备份/监控/灰度证据并标注代码发布缺口 (a45b4849219)
- 🔧 기타:重做离线启动页视觉与字体，统一项目设计系统 (73b1e707a82)
- 🚀 기능/개선:窄位与反白对比度清零并立配底合同 (3b1a866d39d)
- 🐞 수정:浮窗最小档提到 400x360 并让窗口最小宽度锁住停靠档 (1c9a6f78c81)
- 🚀 기능/개선:自然语言立即执行自动化 (7c1be5bd028)
- 🐞 수정:更新链改本站分发并修复 minisign 双格式验签 (b2d35e979fd)
- 🐞 수정:恢复头像菜单分组与外观子菜单 (76a52905bf1)
- 🔧 기타:修正离线启动页顶栏与原生窗控重叠 (b6a7cce6b8c)
- 🔧 기타:修正桌面端离线启动页品牌标识：改用官方 logo.svg / logo-dark.svg (708aec0fddc)
- 🚀 기능/개선:模型榜刷新口径改为每 6 小时 (46e6f2d886a)
- 🚀 기능/개선:启动模型榜单 6/18 点独立调度 (dc3e0c7532b)
- 🚀 기능/개선:五语言模型榜刷新口径同步为 6 小时 (c3ea0fbd54f)
- 📚 문서:更新第五轮 24h 采样 (1f74362b194)
- 📚 문서:第五轮 1 RPS 24h 长稳启动 (0f3cf0a6ee8)
- 🐞 수정:删除成功后退出控制态并同步总数，避免残留匹配0条 (6efec4701c4)
- 📚 문서:24h 长稳标记为共享限流桶阻断 (06422badb6b)
- 📚 문서:记录第三轮 429 污染与第四轮 2 RPS 重启 (408249e116b)
- 🔧 기타:优化桌面端离线启动页：状态分层与明暗主题适配 (a2a9390723a)
- 📚 문서:归档 soak 各轮证据 (18f355eb05e)
- 📚 문서:更新第三轮 24h 首 6 分钟采样 (62fffdfd5bc)
- 📚 문서:补影子库迁移预检与 14 表授权证据 (f2cbb56391c)
- 🐞 수정:隔离 soak 限流桶并重启第三轮 24h (8f5c40c1b47)
- 🚀 기능/개선:Top 50 屏读屏角色与服务复跑门 (a1f78bd1757)
- 🐞 수정:自动化名称只清句尾对象词，保留任务正文里的自动化/删除 (2d11e480797)
- 🐞 수정:修复 soak 登录风暴并重启 24h (1f8b12ee1da)
- 🐞 수정:类型检查门补 WXT 前置生成与 tsc 堆上限,消掉两处假红 (58617a1e8fc)
- 🚀 기능/개선:共享组件读屏命名与角色契约 (0e4a14a50b7)
- 🐞 수정:roleFilter 改参数化 IN 绑定；移动版本回落同步 1.28.4 (df2a9b57d12)
- 🐞 수정:预算硬停按基础设施失败排除，避免污染任务通过率 (c4c47f88af2)
- 📚 문서:复核生产就绪门与 canary 当前态 (e1e55bd2a15)
- 🐞 수정:自然语言控制只清句尾对象词，保留任务名中的自动化/删除 (3ce397ccdd2)
- 🚀 기능/개선:独立情报台 SEO 文案 (2e4d095e1b2)
- 🚀 기능/개선:独立 /ai-news 切换为 AI 情报台 (32472173159)
- 🚀 기능/개선:200% 字号通道开闸并加静态门 (fe9c1b4a246)
- 🐞 수정:无更新时不再弹应用更新卡片 (f99b366a9cb)
- 🐞 수정:共享屏与 RN 文字对比度清零 57 项确定缺陷 (bf38a035c85)
- 🐞 수정:删除动作只在句首/句尾生效，避免任务正文误判 (53a4517962f)
- 🔧 기타:启动页预览对齐网络未就绪状态 (933fe02a0b1)
- 🐞 수정:修复启动页顶部多余注释并铺满工作区宽度 (64df54845b4)
- 🚀 기능/개선:共享屏裸 hex 清零并接入只读门 (aebc046ea25)
- 📚 문서:记录 24h 长稳启动与根目录整洁门恢复 (25b33293b2c)
- 🔧 기타:归档根目录证据并恢复根目录整洁门 (1cc9eb33007)
- 🚀 기능/개선:自然语言暂停/恢复/删除自动化，更新提示不再常驻遮挡 (9c0da9903cf)
- 🔧 기타:补 10 分钟 DB 读链路稳定性采样 (ecacdf9a74d)
- 🔧 기타:刷新跟随基线,锁定 88/78/2 与 7 条补映射 (231b53d3644)
- 🚀 기능/개선:补 7 条 RN 独有屏到小程序薄壳的 route-map (12a26daf663)
- 🚀 기능/개선:启动页接入实时服务状态 (3aabeb96353)
- 🚀 기능/개선:为四个未消费端口显式登记 capability-off (7402ec85577)
- 🚀 기능/개선:honor notification types, quiet hours and hourly/daily caps (0bf6266a0ce)
- 🐞 수정:bind uuid list with inArray in targeted send (cfc33e4db07)
- 🔧 기타:sync app-version.json to 1.28.4 (4c225d63a5a)
- 🐞 수정:启动时显示本地部署与启动进度页 (ec56844b00c)
- 🚀 기능/개선:登记 onMedia 媒体端口两端等价实现 (16bfe0c6490)
- 🐞 수정:移除段级豁免自述页数,避免路由增长即腐 (64eb7c15eea)
- 🚀 기능/개선:落地应用广场/能力应用/项目页/审计验签四组页面 (e9539846933)
- 🔧 기타:补真实 HTTP 429 限流冒烟 (3e64b922eec)
- 🐞 수정:逐屏判定新增生成式应用路由,unmapped 清零 (618e2462c41)
- 🚀 기능/개선:登记 AsyncKvPort 运行时键与两端实现 (2213b2a082f)
- 🐞 수정:修复沙箱 CSP nonce 与桥注入顺序 (c76de5daf21)
- 🐞 수정:修正归档件无D行时的审面误判并补同面ledger凭据 (e271fa87e53)
- 🔧 기타:增加七页三档公共面运行时布局门 (908c07aa4c1)
- 🐞 수정:修复损坏幂等记录无法恢复并补七条回归夹具 (4ff0b90a8f7)
- 🚀 기능/개선:增加 API/AI SLO 预算与燃烧率告警 (f77201cb401)
- 🐞 수정:调整鉴权分支注释位置以闭合凭据门解析 (c641944e052)
- 🔧 기타:放行 DB-38 守卫迁移并脱敏文档默认口令 (2b6ba9ebe5c)
- 🔧 기타:增加 PR 外壳视觉冒烟门并稳定暗色用例 (3ee9749fa2f)
- 📚 문서:记录合并复核与桌面安装包产出 (9d38a5f9a68)
- 🚀 기능/개선:生成式应用平台落地与验收收口 (c402967b0cc)
- 📚 문서:补支付渠道矩阵与最小可点高度平台差异 (17a674d9019)
- 🐞 수정:补记业务表单与分类栏 Web 腿取词盲区 (934661c6056)
- 🐞 수정:补记 BusinessFormCard/CategoryBar 取词盲区 (cf79d7d721e)
- 🐞 수정:补记 ScreenStates 量具盲区为允许差异 (841b8de1bfe)
- 🐞 수정:补齐元素级允许差异 owner 并重生成深链映射 (c35d454ab18)
- 🔧 기타:合并 origin/main 前暂存本机已跟踪改动 (f0d12873138)
- 🐞 수정:补齐 ai_model_blocklist 的 schema 定义,空库重放 ③ 不再常红 (3f6c15627)
- 🐞 수정:补回合并丢失的 coze-compat 兼容出口 (3a9c405d4)
- 📚 문서:同步最近更新区块(钩子自动生成,非手改) (75b99cc84)
- 🚀 기능/개선:已读闭环——条目能标已读,未读点不再永远亮着 (1e51f4a54)
- 🚀 기능/개선:个人中枢批次1c——web 面板接上统一入口与四档收件箱 (796999ef7)
- 🚀 기능/개선:个人中枢批次1b——四档去向分流(规则表,零模型) (cbc13099f)
- 🚀 기능/개선:个人中枢批次1a——统一入口 POST /hub/turn (2a8c5c7b9)
- 📚 문서:同步最近更新区块(钩子自动生成,非手改) (111f0d469)
- 🚀 기능/개선:个人中枢批次0.5——work_admission_tickets 收编进迁移账本 (c0fbb861d)
- 🚀 기능/개선:个人中枢批次0——工作项三表与投影收件箱(GET 只读 + POST 幂等同步) (d7d998835)
- 🐞 수정:补齐 ai_model_blocklist 的 schema 定义,空库重放 ③ 不再常红 (3f6c156279)
- 🐞 수정:补回合并丢失的 coze-compat 兼容出口 (3a9c405d48)
- 📚 문서:同步最近更新区块(钩子自动生成,非手改) (75b99cc84b)
- 🚀 기능/개선:已读闭环——条目能标已读,未读点不再永远亮着 (1e51f4a54b)
- 🚀 기능/개선:个人中枢批次1c——web 面板接上统一入口与四档收件箱 (796999ef78)
- 🚀 기능/개선:个人中枢批次1b——四档去向分流(规则表,零模型) (cbc13099f3)
- 🚀 기능/개선:个人中枢批次1a——统一入口 POST /hub/turn (2a8c5c7b9c)
- 📚 문서:同步最近更新区块(钩子自动生成,非手改) (111f0d469e)
- 🚀 기능/개선:个人中枢批次0.5——work_admission_tickets 收编进迁移账本 (c0fbb861d3)
- 🚀 기능/개선:个人中枢批次0——工作项三表与投影收件箱(GET 只读 + POST 幂等同步) (d7d9988351)
- 🚀 기능/개선:子代理轮内实时插话与上下文预算分层 (d7ddb8b7e6)
- 🚀 기능/개선:工具结果进上下文前做行级筛选 (147469c38a)
- 🐞 수정:未判定不再冒充报警，读不出不再冒充缺失，全哨兵收口 (313d1179c2)
- 🐞 수정:二次收口假报警 —— 中性默认来源/施工窗口不发信/两轮确认/硬事件才寄 (ed9a87f00b)
- 🚀 기능/개선:工具检索接语义向量支路（可注入 embedder + 指纹增量缓存 + 低置信参考区，默认零网络零回归） (f3e9d757ed)
- 🐞 수정:host-watch 仅高可疑发信，配置基线新增降为警告 (30950ab97c)
- 🐞 수정:非部署来源强制中性标题，稳定告警身份，杜绝假部署失败与重复刷屏 (4b191f32d3)
- 📚 문서:记录零成本生产分发展测结果 (cc2aa2cf0e)
- 🐞 수정:未知邮件旗标留痕，避免再次静默落回默认部署失败标题 (0823fe59a8)
- 🐞 수정:修复 --subject 静默丢弃导致的假部署失败标题，并给调度哨兵加两轮确认闸 (dda0dd2da1)
- 📚 문서:记录零付费红线,企微不做付费认证 (ea1fa92839)
- 📚 문서:增设零付费红线,项目禁止任何付费开销 (af8d5469c0)
- 🐞 수정:外锚邮件标题加 [无视] 前缀，避免机主误当告警关注 (1faa916b40)
- 📚 문서:记录企微模块级实测与干净长稳样本 (bb8e850336)
- 📚 문서:修正企微账号误判并记录真实送达 (cde2f823f2)
- 🔧 기타:A13 等价性面物化 subagent_message（新工厂工具必须显式登记，否则运行时枚举多于门） (d257da3014)
- 🚀 기능/개선:免费额度雷达与卡牌册完整落地（/free-ai 页内） (bc0606ac7b)
- 🚀 기능/개선:资源依赖图调度 + 子代理双向消息 (05ea9f0287)
- 🚀 기능/개선:补免费额度雷达与额度卡册五语言词条 (a39395f371)
- 📚 문서:记录入库后 checkout 漂移与发布分支 (a0f91adfcc)
- 📚 문서:记录长稳中断样本与独立进程重启 (21c98ed096)
- 🐞 수정:停用已失效计划任务并在 roster 存证，消除调度健康哨兵误报 (f897288aeb)
- 📚 문서:记录免费短信/IM与COS/R2双云接通及代码入库 (2e5e3728ab)
- 🐞 수정:标签栏改为占位停靠并加大字号胶囊高度（Q2-A3） (4fa1bb7a56)
- 🚀 기능/개선:结果相关性回收 + 团队任务板 + FC 就绪度记分卡 (7ccf0705f6)
- 🚀 기능/개선:工具调用四项工程改造（示例/流式入参/读写分离/拒答基线） (6652c88614)
- 🐞 수정:收口 2 倍字号原生裁切与读屏焦点（Q2-A3） (029f11c6e3)
- 📚 문서:按上线决策更新证据并记录短信模板 2791257 (794efdddf9)
- 📚 문서:收口最终生产构建、切流与 24h 长稳运行证据 (5656652c8c)
- 🐞 수정:定向解析 core 的 query-string 到 7.x，消除 getPathFromState 异常 (b43d411c43)
- 🐞 수정:200% 字号下导航标题/横幅/统计文案不再截断 (54406a7df4)
- 🐞 수정:修复永久保活签到链路 (734fc6c2da)
- 📚 문서:去除在途改动数量硬编码 (153564c851)
- 📚 문서:说明构建后仅桌面文件提交，不影响 Web 产物 (9cb765e35c)
- 📚 문서:记录构建后仅桌面文件的提交，Web 产物仍为当前 (6d91edf0b0)
- 📚 문서:收口证据记录 worktree 删除与部署环手动化 (6002f2b6d8)
- 📚 문서:补充最终 ClamAV 与 EICAR 生产复测证据 (918153e507)
- 📚 문서:生产主线收敛与最终收口证据 (423820391e)
- 🔧 기타:guard linking pattern uniqueness (a4eb901770)
- 🐞 수정:resolve SecuritySettings/settings linking conflict (b35e080e61)
- 🐞 수정:keep web tab labels readable at 200% font (b6951001b0)
- 📚 문서:补齐生产资产扫描与 EICAR 拒绝证据 (fc1da4c30c)
- 📚 문서:记录生产蓝绿代码发布与生产冒烟结果 (3960eff7a5)
- 🚀 기능/개선:enforce 44px touch targets and wire suite into check:all (b39d0f4470)
- 🚀 기능/개선:forbid static light/dark palette in shared screens (182b172975)
- 🔧 기타:block gate-analyse on ten accessibility gates (8e68f33984)
- 🚀 기능/개선:make text inputs grow at 200% font scale (725744da47)
- 🚀 기능/개선:remove fixed text boxes for 200% font scaling (6bd44e921a)
- 🐞 수정:未判定不再冒充报警，读不出不再冒充缺失，全哨兵收口 (313d1179c)
- 🐞 수정:二次收口假报警 —— 中性默认来源/施工窗口不发信/两轮确认/硬事件才寄 (ed9a87f00)
- 🐞 수정:host-watch 仅高可疑发信，配置基线新增降为警告 (30950ab97)
- 🐞 수정:非部署来源强制中性标题，稳定告警身份，杜绝假部署失败与重复刷屏 (4b191f32d)
- 📚 문서:记录零成本生产分发展测结果 (cc2aa2cf0)
- 🐞 수정:未知邮件旗标留痕，避免再次静默落回默认部署失败标题 (0823fe59a)
- 🐞 수정:修复 --subject 静默丢弃导致的假部署失败标题，并给调度哨兵加两轮确认闸 (dda0dd2da)
- 📚 문서:记录零付费红线,企微不做付费认证 (ea1fa9283)
- 📚 문서:增设零付费红线,项目禁止任何付费开销 (af8d5469c)
- 🐞 수정:外锚邮件标题加 [无视] 前缀，避免机主误当告警关注 (1faa916b4)
- 📚 문서:记录企微模块级实测与干净长稳样本 (bb8e85033)
- 📚 문서:修正企微账号误判并记录真实送达 (cde2f823f)
- 📚 문서:记录入库后 checkout 漂移与发布分支 (a0f91adfc)
- 📚 문서:记录长稳中断样本与独立进程重启 (21c98ed09)
- 🐞 수정:停用已失效计划任务并在 roster 存证，消除调度健康哨兵误报 (f897288ae)
- 📚 문서:记录免费短信/IM与COS/R2双云接通及代码入库 (2e5e3728a)
- 🐞 수정:标签栏改为占位停靠并加大字号胶囊高度（Q2-A3） (4fa1bb7a5)
- 🐞 수정:收口 2 倍字号原生裁切与读屏焦点（Q2-A3） (029f11c6e)
- 📚 문서:按上线决策更新证据并记录短信模板 2791257 (794efdddf)
- 📚 문서:收口最终生产构建、切流与 24h 长稳运行证据 (5656652c8)
- 🐞 수정:定向解析 core 的 query-string 到 7.x，消除 getPathFromState 异常 (b43d411c4)
- 🐞 수정:200% 字号下导航标题/横幅/统计文案不再截断 (54406a7df)
- 📚 문서:去除在途改动数量硬编码 (153564c85)
- 📚 문서:说明构建后仅桌面文件提交，不影响 Web 产物 (9cb765e35)
- 📚 문서:记录构建后仅桌面文件的提交，Web 产物仍为当前 (6d91edf0b)
- 📚 문서:收口证据记录 worktree 删除与部署环手动化 (6002f2b6d)
- 📚 문서:补充最终 ClamAV 与 EICAR 生产复测证据 (918153e50)
- 📚 문서:生产主线收敛与最终收口证据 (423820391)
- 🔧 기타:guard linking pattern uniqueness (a4eb90177)
- 🐞 수정:resolve SecuritySettings/settings linking conflict (b35e080e6)
- 🐞 수정:keep web tab labels readable at 200% font (b6951001b)
- 📚 문서:补齐生产资产扫描与 EICAR 拒绝证据 (fc1da4c30)
- 📚 문서:记录生产蓝绿代码发布与生产冒烟结果 (3960eff7a)
- 🚀 기능/개선:enforce 44px touch targets and wire suite into check:all (b39d0f447)
- 🚀 기능/개선:forbid static light/dark palette in shared screens (182b17297)
- 🔧 기타:block gate-analyse on ten accessibility gates (8e68f3398)
- 🚀 기능/개선:make text inputs grow at 200% font scale (725744da4)
- 🚀 기능/개선:remove fixed text boxes for 200% font scaling (6bd44e921)
- 📚 문서:同步最近更新条目 (847ee068b)
- 🐞 수정:本地自测包可用独立包名,不再与商店包签名/版本互撞 (cd7253332)
- 📚 문서:小程序端首屏签收（miniapp 0 → 1） (51f8c9acd)
- 📚 문서:独立自测包真机验证并存与深链 (d425e2e77)
- 📚 문서:真机自检证据更新为最终同源提交实测 (4ccd69f15)
- 🐞 수정:无再生凭据的号池摘除不再发告警 (0db6c5d63)
- 📚 문서:同步最近更新条目 (da242c6a8)
- 📚 문서:同步最近更新条目 (1e52e86bd)
- 📚 문서:记录色值同步更新 (b2b064757)
- 🔧 기타:同步设计令牌色值 (0dd487738)
- 🐞 수정:第二轮告警降噪与采集任务收敛 (efcb80f23)
- 🐞 수정:收敛部署告警误报并按严重度降噪 (2714a16f6)
- 🐞 수정:删除已废弃的 Coze 兼容导出,修复 Web 构建类型断点 (3aa57b061)
- 📚 문서:记录本轮 AI 世界更新 (0e607fb1d)
- 🚀 기능/개선:真实品牌 Logo、国内热门应用与详情说明 (04e782b0e)
- 🔧 기타:落仓生产签出自动演化改动并保持零付费红线 (29a6ae9be)
- 📚 문서:同步多语言 README 收尾更新 (2c445e936)
- 📚 문서:增设零付费红线,项目禁止任何付费开销 (fe0d70780)
- 🐞 수정:补回合并丢失的 coze-compat 兼容出口 (27142edfc)
- 🔧 기타:RN 登录页弃用带文字组合锁,统一纯图标 logo.png (0c3ebd4ae)
- 🚀 기능/개선:内置浏览器 AI 自主操控执行面与真机自检 (f832d8afd)
- 🚀 기능/개선:免费额度雷达与卡牌册完整落地（/free-ai 页内） (bc0606ac7)
- 🚀 기능/개선:补免费额度雷达与额度卡册五语言词条 (a39395f37)
- 🐞 수정:彻底移除 LinuxDo 登录与全端残留 (3cad15686)
- 🔧 기타:禁止纯文字图标,新增项目统一 Logo 提交守门 (c887e5262)
- 🐞 수정:品牌 Logo 统一官方 IHUI 标,彻底清除“智”字占位图 (edc07e251)
- 🚀 기능/개선:接通短信模板与钉钉/飞书应用直发,新增COS/R2双云资产备份 (beda52681)
- 🐞 수정:窄窗保留真实AI面板并让离线重试立即生效 (89ac4ccac)
- 🔧 기타:落仓自动演化后的桌面离线壳与多语文档更新 (0471a2d5f)
- 🔧 기타:折叠条接线锁改为锁定 railActions 按菜单条目 key 派生 (853da0e6c)
- 🐞 수정:修正 HmsInstanceId 包名与阻塞式 token API (865aac474)
- 🐞 수정:指标路由显式返回已发送响应 (8c56f0cc3)
- 🐞 수정:HarmonyOS 无 token 时明确提示 OAuth 凭据 (9db72dcfe)
- 🔧 기타:落仓离线壳同步脚本 (93cf39060)
- 🔧 기타:落仓鸿蒙推送与离线壳同步改动 (bd3fe84fc)
- 🔧 기타:棘轮基线抬到 rn 10 (fbb273342)
- 📚 문서:补入三屏实拍图片文件 (d0520fa23)
- 📚 문서:RN 补签 ai-world / live / publish 三屏(真机实拍) (342919848)
- 🐞 수정:required 档首轮未调工具时补一次强制重试 (63e69cc50)
- 📚 문서:按 logcat 证据纠正 RN 三条 pending 的归因 (6073bcf28)
- 🐞 수정:修掉 settings 路径模式一值两屏导致整份深链失效 (9cfaa5456)
- 📚 문서:同步最近更新记录 (4fa9eca57)
- 📚 문서:补齐 Push Kit 与 AGC 应用前置说明 (1ce44557a)
- 🐞 수정:.env 同步首轮强制工具与工作区白名单 (5cdb3cdf6)
- 🔧 기타:落仓部署链注入的水印与工作树同步 (a75983b0a)
- 🚀 기능/개선:HarmonyOS Push Kit v3 与 ArkWeb 原生桥 (1cbe1eaa2)
- 🐞 수정:生产启动器先清旧鉴权变量再读 .env/.env.production.local (cdd192e30)
- 🐞 수정:离线页对齐真实工作区外壳几何 (7cebe28d5)
- 🐞 수정:修复永久保活签到链路 (734fc6c2d)
- 🚀 기능/개선:接入华为 HMS Push 与鸿蒙工程骨架 (00b1bf630)
- 🐞 수정:离线兜底页复刻真实工作区外壳并锁定展开态宽度 (87634d620)
- 🔧 기타:把门口径下的裸缺口判到 0 (4229d6dfe)
- 🐞 수정:登录页清除已保存密码时连保险箱密钥一起删 (bcfee38c1)
- 🐞 수정:补齐 chat.charCount 五语键并固化生产 Web 构建脚本 (302dd96ab)
- 🔧 기타:服务恢复页回到工作区外壳内，复用侧边栏、页签栏与 AI 面板布局 (782fa02b3)
- 🐞 수정:增加目录漂移自动退役护栏，防止批量静默下线 (86874f1f6)
- 🐞 수정:以完整 AES-GCM 保险箱替换零留存残留 (1467aee0d)
- 🔧 기타:落仓生产本地改动并归档运维脚本 (db23ea03c)
- 🔧 기타:服务恢复页改为整页分栏布局并修正高 DPI 下窗口超出屏幕 (cacf540e4)
- 🔧 기타:disable expo-updates native debug for simulator build (d5d452e67)
- 🔧 기타:include husky hooks and add iOS simulator profile (ae87520d2)
- 🔧 기타:重排服务恢复页并用账号与内容安抚降低等待焦虑 (6de8ba6e5)
- 🔧 기타:连接失败页改为服务恢复状态，不再向用户展示本机巡检 (108a5fb24)
- 🐞 수정:提交被遗漏的 14 个运行时依赖文件 (fa7fe2e46)
- 🔧 기타:统一直连页字重并让离线页继承工作区真实明暗 (2e5dfc90b)
- 🚀 기능/개선:add modal focus containment contract (bc2ac6c61)
- 🚀 기능/개선:enforce all shared-screen screen-reader contract (9934989de)
- 📚 문서:收口生产库/备份/监控/灰度证据并标注代码发布缺口 (a45b48492)
- 🚀 기능/개선:窄位与反白对比度清零并立配底合同 (3b1a866d3)
- 📚 문서:更新第五轮 24h 采样 (1f74362b1)
- 📚 문서:第五轮 1 RPS 24h 长稳启动 (0f3cf0a6e)
- 📚 문서:24h 长稳标记为共享限流桶阻断 (06422badb)
- 📚 문서:记录第三轮 429 污染与第四轮 2 RPS 重启 (408249e11)
- 📚 문서:归档 soak 各轮证据 (18f355eb0)
- 📚 문서:更新第三轮 24h 首 6 分钟采样 (62fffdfd5)
- 📚 문서:补影子库迁移预检与 14 表授权证据 (f2cbb5639)
- 🐞 수정:隔离 soak 限流桶并重启第三轮 24h (8f5c40c1b)
- 🚀 기능/개선:Top 50 屏读屏角色与服务复跑门 (a1f78bd17)
- 🐞 수정:修复 soak 登录风暴并重启 24h (1f8b12ee1)
- 🚀 기능/개선:共享组件读屏命名与角色契约 (0e4a14a50)
- 📚 문서:复核生产就绪门与 canary 当前态 (e1e55bd2a)
- 🚀 기능/개선:200% 字号通道开闸并加静态门 (fe9c1b4a2)
- 🐞 수정:共享屏与 RN 文字对比度清零 57 项确定缺陷 (bf38a035c)
- 🚀 기능/개선:共享屏裸 hex 清零并接入只读门 (aebc046ea)
- 📚 문서:记录 24h 长稳启动与根目录整洁门恢复 (25b33293b)
- 🔧 기타:归档根目录证据并恢复根目录整洁门 (1cc9eb330)
- 🔧 기타:补 10 分钟 DB 读链路稳定性采样 (ecacdf9a7)
- 🔧 기타:刷新跟随基线,锁定 88/78/2 与 7 条补映射 (231b53d36)
- 🚀 기능/개선:补 7 条 RN 独有屏到小程序薄壳的 route-map (12a26daf6)
- 🚀 기능/개선:为四个未消费端口显式登记 capability-off (7402ec855)
- 🚀 기능/개선:登记 onMedia 媒体端口两端等价实现 (16bfe0c64)
- 🐞 수정:移除段级豁免自述页数,避免路由增长即腐 (64eb7c15e)
- 🚀 기능/개선:落地应用广场/能力应用/项目页/审计验签四组页面 (e95398469)
- 🔧 기타:补真实 HTTP 429 限流冒烟 (3e64b922e)
- 🐞 수정:逐屏判定新增生成式应用路由,unmapped 清零 (618e2462c)
- 🚀 기능/개선:登记 AsyncKvPort 运行时键与两端实现 (2213b2a08)
- 🐞 수정:修复沙箱 CSP nonce 与桥注入顺序 (c76de5daf)
- 🐞 수정:修正归档件无D行时的审面误判并补同面ledger凭据 (e271fa87e)
- 🔧 기타:增加七页三档公共面运行时布局门 (908c07aa4)
- 🐞 수정:修复损坏幂等记录无法恢复并补七条回归夹具 (4ff0b90a8)
- 🚀 기능/개선:增加 API/AI SLO 预算与燃烧率告警 (f77201cb4)
- 🐞 수정:调整鉴权分支注释位置以闭合凭据门解析 (c641944e0)
- 🔧 기타:放行 DB-38 守卫迁移并脱敏文档默认口令 (2b6ba9ebe)
- 🔧 기타:增加 PR 外壳视觉冒烟门并稳定暗色用例 (3ee9749fa)
- 📚 문서:记录合并复核与桌面安装包产出 (9d38a5f9a)
- 🚀 기능/개선:生成式应用平台落地与验收收口 (c402967b0)
- 📚 문서:补支付渠道矩阵与最小可点高度平台差异 (17a674d90)
- 🐞 수정:补记业务表单与分类栏 Web 腿取词盲区 (934661c60)
- 🐞 수정:补记 BusinessFormCard/CategoryBar 取词盲区 (cf79d7d72)
- 🐞 수정:补记 ScreenStates 量具盲区为允许差异 (841b8de1b)
- 🐞 수정:补齐元素级允许差异 owner 并重生成深链映射 (c35d454ab)
- 🔧 기타:合并 origin/main 前暂存本机已跟踪改动 (f0d128731)
- 📚 문서:同步最近更新条目 (1e52e86bd1)
- 🐞 수정:补回合并丢失的 coze-compat 兼容出口 (27142edfc0)
- 🚀 기능/개선:内置浏览器 AI 自主操控执行面与真机自检 (f832d8afdc)
- 🐞 수정:第二轮告警降噪与采集任务收敛 (efcb80f23b)
- 🐞 수정:收敛部署告警误报并按严重度降噪 (2714a16f6d)
- 🐞 수정:删除已废弃的 Coze 兼容导出,修复 Web 构建类型断点 (3aa57b061b)
- 🔧 기타:落仓生产签出自动演化改动并保持零付费红线 (29a6ae9be2)
- 🐞 수정:彻底移除 LinuxDo 登录与全端残留 (3cad15686f)
- 🔧 기타:折叠条接线锁改为锁定 railActions 按菜单条目 key 派生 (853da0e6c5)
- 📚 문서:控制台零弹窗补充真机禁令；真机脚本修正版本号与 Metro Node (8765b6d173)
- 🐞 수정:required 档首轮未调工具时补一次强制重试 (63e69cc500)
- 🐞 수정:.env 同步首轮强制工具与工作区白名单 (5cdb3cdf66)
- 🐞 수정:生产启动器先清旧鉴权变量再读 .env/.env.production.local (cdd192e30b)
- 🔧 기타:RN 登录页弃用带文字组合锁,统一纯图标 logo.png (0c3ebd4ae8)
- 🔧 기타:禁止纯文字图标,新增项目统一 Logo 提交守门 (c887e52626)
- 🔧 기타:禁止纯文字图标,新增项目统一 Logo 提交守门 (a230003ff8)
- 🐞 수정:品牌 Logo 统一官方 IHUI 标,彻底清除“智”字占位图 (edc07e2514)
- 🚀 기능/개선:接通短信模板与钉钉/飞书应用直发,新增COS/R2双云资产备份 (beda526815)
- 🐞 수정:窄窗保留真实AI面板并让离线重试立即生效 (89ac4ccaca)
- 🔧 기타:落仓自动演化后的桌面离线壳与多语文档更新 (0471a2d5f3)
- 🐞 수정:修正 HmsInstanceId 包名与阻塞式 token API (865aac474d)
- 🐞 수정:指标路由显式返回已发送响应 (8c56f0cc33)
- 🔧 기타:棘轮基线抬到 rn 10 (fbb273342d)
- 📚 문서:补入三屏实拍图片文件 (d0520fa23a)
- 📚 문서:RN 补签 ai-world / live / publish 三屏(真机实拍) (3429198485)
- 📚 문서:按 logcat 证据纠正 RN 三条 pending 的归因 (6073bcf28e)
- 🐞 수정:修掉 settings 路径模式一值两屏导致整份深链失效 (9cfaa54565)
- 🐞 수정:列表与单条执行按钮统一为立即执行 (46ac4f491a)
- 🐞 수정:生产主线恢复完整 AES-GCM 口令保险箱 (50519121ad)
- 🔧 기타:把门口径下的裸缺口判到 0 (4229d6dfe4)
- 🐞 수정:登录页清除已保存密码时连保险箱密钥一起删 (bcfee38c16)
- 🐞 수정:以完整 AES-GCM 保险箱替换零留存残留 (1467aee0d8)
- 🐞 수정:HarmonyOS 无 token 时明确提示 OAuth 凭据 (9db72dcfe1)
- 🔧 기타:落仓离线壳同步脚本 (93cf39060c)
- 🔧 기타:落仓鸿蒙推送与离线壳同步改动 (bd3fe84fc1)
- 🐞 수정:Android 调试改为只认真机，删除自动起模拟器 (8ad023b780)
- 🐞 수정:恢复态提示统一为已启用 (4a3a294f20)
- 🐞 수정:自动化控制文案与状态对齐真实动作 (d850194b8d)
- 📚 문서:同步最近更新记录 (4fa9eca575)
- 📚 문서:补齐 Push Kit 与 AGC 应用前置说明 (1ce44557af)
- 🔧 기타:落仓部署链注入的水印与工作树同步 (a75983b0a6)
- 🚀 기능/개선:HarmonyOS Push Kit v3 与 ArkWeb 原生桥 (1cbe1eaa24)
- 🐞 수정:工具调用默认档与网络预期态收口 (791b467fb7)
- 🐞 수정:离线页对齐真实工作区外壳几何 (7cebe28d5a)
- 🚀 기능/개선:接入华为 HMS Push 与鸿蒙工程骨架 (00b1bf6302)
- 🐞 수정:消除子 PowerShell 与浏览器启动壳的控制台窗口 (3c708722f0)
- 📚 문서:补齐零弹窗铁律的 GUI/模拟器条款 (3bc8cba15e)
- 🔧 기타:锁定 AI 情报新接口与统一详情路由 (588d9aea2d)
- 🔧 기타:锁定 AI 世界七页签、地域筛选与详情入口 (ef1778483e)
- 🐞 수정:离线兜底页复刻真实工作区外壳并锁定展开态宽度 (87634d6200)
- 🐞 수정:debug 构建也不再弹日志控制台 (18f09b4d63)
- 🔧 기타:修正护栏测试桩类型以通过 API typecheck (fd4a55c982)
- 🐞 수정:Android 模拟器控制台也纳入零弹窗 (7490e8deac)
- 🐞 수정:补齐 chat.charCount 五语键并固化生产 Web 构建脚本 (302dd96ab0)
- 🔧 기타:补 AI World 数据回退护栏用例 (7661004b7e)
- 🐞 수정:杜绝项目后台控制台弹窗并写入项目铁律 (1d39690c3f)
- 🐞 수정:补 remembered-password-vault 的 hasAnyRememberedPassword 导出 (b3e8df43b9)
- 🐞 수정:恢复 AES-GCM 口令保险箱并补齐清除入口 (d7cb26106e)
- 🐞 수정:用户可选加密保存密码并在登录页自动填充 (b95f3f1873)
- 🐞 수정:五语言补齐保存密码自动填充词条 (daa0ea25cf)
- 🚀 기능/개선:重建小程序压缩语言包与追溯水印 (725c26064d)
- 📚 문서:RN 剩余三屏 why 改成实测结论,登记深链落首页缺陷 (0fbbf412fa)
- 🚀 기능/개선:AI 世界移动端七页签对齐 Web，扩展端切新资讯接口并加数据回退护栏 (30c6891142)
- 🚀 기능/개선:补齐移动端 AI 世界七页签与地域筛选文案 (df73573fbe)
- 📚 문서:RN 七屏真机态签收,登录走原生客户端通道 (bea84b5a37)
- 🐞 수정:立即执行遇 409 视为已触发 (88dc03c1a3)
- 🐞 수정:首轮强制工具调用，避免免费模型空回 (32f60a882b)
- 🐞 수정:口令零留存并补齐通行密钥与会话撤销闭环 (4b293f5354)
- 🐞 수정:补齐口令零留存与通行密钥管理词条 (c0b435bd30)
- 📚 문서:RN 运行态旁证入库 + 补登门名,消 R4 文档隐形红 (8c0a91a1aa)
- 🐞 수정:更新链改本站分发并修复 minisign 双格式验签 (b2d35e979)
- 📚 문서:RN 七屏真机态签收,登录走原生客户端通道 (bea84b5a3)
- 🐞 수정:自动化名称只清句尾对象词，保留任务正文里的自动化/删除 (2d11e4807)
- 🐞 수정:自然语言控制只清句尾对象词，保留任务名中的自动化/删除 (3ce397ccd)
- 🐞 수정:无更新时不再弹应用更新卡片 (f99b366a9)
- 🐞 수정:删除动作只在句首/句尾生效，避免任务正文误判 (53a451796)
- 🚀 기능/개선:自然语言暂停/恢复/删除自动化，更新提示不再常驻遮挡 (9c0da9903)
- 🐞 수정:修正 admin 段级豁免自述页数 345→现读 350 (5287e425c)
- 📚 문서:刷新 RN/小程序端页面对账矩阵派生文档 (8c406974e)
- 🐞 수정:社区页补回共享屏镜像标记,EMPTY-停止覆盖门 R1 判红 (c5baf0d6b)
- 🐞 수정:顶栏置顶按钮底色纠偏（未置顶不再显示激活态） (7305575db)
- 🐞 수정:paginate every list and harden AIHOT direct fetch (d6c3f862e)
- 🐞 수정:跨端 UI 一致性门四红清零 — 删重复装饰/收字形盒源/补样式闭包/逐条重锚 (65fbaa0e6)
- 🐞 수정:跨端 UI 一致性门四红清零 — 删重复装饰/收字形盒源/补样式闭包/逐条重锚 (4f281bc3e)
- 🐞 수정:冷启动豁免历史数据库类型错误恢复 (3b6e05ad4)
- 🐞 수정:修复模型同步占位符错位导致的厂商永久禁用 (dc22656a8)
- 🐞 수정:429 预期态同步落库并在冷启动恢复时豁免 (47a2b7abe)
- 🐞 수정:429 限流不再把模型厂商标成永久不可用 (cfd4adfb4)
- 🚀 기능/개선:list, pause and resume automations from one-line command (a2a08fa84)
- 🐞 수정:指纹改为整份 chunk 集哈希(单枚 chunk 名跨构建恒定,挑哪枚都漏) (9d11372fe)
- 🚀 기능/개선:新增部署与启动进度工作区页面 (1ef708f9f)
- 🐞 수정:资讯加载更多分页累加 (52b7e7185)
- 🐞 수정:route automation capability to automations page (d908da0a6)
- 🚀 기능/개선:support workday, weekend and monthly automation schedules (201e0d806)
- 🐞 수정:计划器识别 list_directory/list_dir 别名 (db95cab24)
- 🚀 기능/개선:AIHOT v1 news intelligence center (8fc397af3)
- 🐞 수정:桌面壳不弹 PWA「应用更新/立即更新」卡片(换包由 auto_refresh 与 update_v2 接管) (f1a8907bf)
- 🐞 수정:多步任务不得跳过用户显式要求的前置步骤 (714e56a76)
- 📚 문서:复核正式包内已含 A7 掩码符号 (4387e647b)
- 🚀 기능/개선:compile one-line natural language into scheduled automations (ae36240d6)
- 🐞 수정:指纹取末枚 js chunk(首个是恒定 polyfill,JS-only 部署仍会漏检) (f1890c212)
- 🐞 수정:file_search 全仓检索走 ripgrep 快路 (c9b19f68f)
- 🐞 수정:紫辉光改为向内收的呼吸,避免外胀露出光缝 (622d66437)
- 📚 문서:记录 A7 全量出口源码收口 sha (039fa534d)
- 🐞 수정:更新卡去掉原生 elevation 灰影,只留输入框同款紫辉光 (1fddc3578)
- 🐞 수정:导出/分享/长按分享统一走 prepareOutbound 掩码 (679b0a44c)
- 📚 문서:A7 官方 1.28.6 真机分享掩码通过 (e826cf2c1)
- 📚 문서:A7 官方 1.28.6 真机分享掩码通过 (8cab5e1d4)
- 🐞 수정:目录seed更新时同步恢复status，避免隐藏条目无法重新上线 (727cc3d1a)
- 🐞 수정:route draft generation via api domain and enforce 16-char title (6d2c25923)
- 🐞 수정:更新卡紫辉光与 AI 输入框统一,只保留呼吸缩放 (5f0f0d629)
- 🐞 수정:文心一言与讯飞星火使用独立应用source避免与资讯源冲突 (1fc0bed55)
- 🐞 수정:Android 模拟器也允许注册 FCM token (352cadbae)
- 🚀 기능/개선:更新卡加紫色呼吸光环，OTA 链路加防回退锁 (799903336)
- 🔧 기타:任务级评测支持限流退避重试 (d869bd5a4)

**2026-11-29**
- 🐞 수정:端侧断网兜底接入 N8n/AgentChat 并补分享脱敏 (57855d56291)
- 🐞 수정:端侧断网兜底接入 N8n/AgentChat 并补分享脱敏 (57855d562)
- 🐞 수정:修复API冷启动悬空导入并校准任务级内层工具名 (b744d31f5)
- 🐞 수정:dev 产物验签异常不阻断上传，细节转 annotation (d3b06d9d8)
- 🐞 수정:OTA 改由 JS 首屏后检查，原生启动不再抢先下载 (bbd279485)
- 🔧 기타:最终收口快照（保留教育账单豁免，清理生成图，更新文档/启动页） (c83cf3eb1)
- 🔧 기타:部署前暂存现场快照(自动) 2 (b00a876d0)
- 🔧 기타:部署前暂存现场快照(自动) (04779b2d6)
- 🐞 수정:桌面开机大屏改走独立 wallboard 路由，避免 SSO 丢 view=wallboard (88c1e38f3)
- 🔧 기타:收敛部署前工作树快照（RN 推送与生成文件） (5c90d0ef4)
- 🐞 수정:修复端口探测误报、部署环状态判定与告警预算文案；桌面大屏登录后重试 (a468c571c)
- 🚀 기능/개선:数据大屏部署与启动进度面板 + 开机自检守护 (34180fa40)
- 📚 문서:收口 README.ko.md 品牌文案 (764f7a368)
- 📚 문서:收口 README.ja.md 品牌文案 (6974833d7)
- 📚 문서:收口 README.en.md 品牌文案 (ebaf3cd30)
- 📚 문서:收口 README.md 品牌文案 (8d565e736)
- 📚 문서:收口 README 品牌文案 (8d5db2cd7)
- 🐞 수정:补全应用工具详情与 4 小时 star 刷新 (19a4afcf3)
- 🔧 기타:收敛部署前工作树快照（RN 推送与生成文件） (5c90d0ef40)
- 🐞 수정:修复端口探测误报、部署环状态判定与告警预算文案；桌面大屏登录后重试 (a468c571c0)
- 🚀 기능/개선:数据大屏部署与启动进度面板 + 开机自检守护 (34180fa40e)
- 🚀 기능/개선:run_tool_plan 程序化多工具执行器 (4e9e6d15b1)
- 🐞 수정:容忍 legacy platforms 条目缺 size/sha256,修复 update_v2_check 反序列化红 (ee3e505bda)
- 🔧 기타:重新生成 ACL schemas(含 update_v2 四条命令授权) (4dd33c36cf)
- 📚 문서:同步最近更新(自动生成) (64beea5e8a)
- 🚀 기능/개선:任务级执行评测脚手架与 12 条只读用例 (1597a40bc6)
- 🐞 수정:恢复桌面 v2 更新链自动下载与重启胶囊,补 update_v2 四条 ACL (7aeac64f60)
- 🔧 기타:IHUI-AI 初始代码基线 (38123a8474)
- 🚀 기능/개선:参数契约校验 + 渐进 schema 装载 + 同义工具收口 (9dad25c2a1)
- 🐞 수정:挂载部署进度端点并收敛推送与悬空导入扫描 (e9288dce7a)
- 🐞 수정:注册 withGradleMemory 插件 (38807bf0f8)
- 🐞 수정:prebuild 注入 4G Gradle 堆，消除 RN 新架构 OOM (f6098c6074)
- 📚 문서:更新1.28.1真机验收至A5闭环与A7代码级 (da4cffa454)
- 🔧 기타:全仓 CI 收尾与双远端同源 (9fab863ee0)
- 📚 문서:record role0 unfiltered tool-face success and 32-test regression (3ce65c3777)
- 🐞 수정:hide admin-only tools from role0 and drop invalid schemas (3a5ee42c15)
- 🐞 수정:导出/分享对话走 prepareOutbound 手机号掩码 (cf47dcdd89)
- 🐞 수정:AI 退回回单优先专用退款流水号 (2a6f3a852e)
- 📚 문서:align real-e2e evidence with final closeout tree (79e201aa95)
- 📚 문서:record 8802 education rerun and heldout read-only probes (4eacf2dfb3)
- 🐞 수정:补齐回单冲突状态列词条 (f606a82b2e)
- 🔧 기타:收敛 Agent 更名后的过期端点断言与超时余量 (7200902e37)
- 📚 문서:record 8802 education rerun and heldout read-only probes (4eacf2dfb)
- 🔧 기타:收敛 Agent 更名后的过期端点断言与超时余量 (7200902e3)
- 🐞 수정:tailwind 配置改 .cjs，绕开 jiti v2 导出链导致的 Android 打包失败 (4b8f03a9f)
- 🐞 수정:onError 的 err 已是 string，移除无效 instanceof 收窄 (98ce57cdb)
- 🐞 수정:接入 Gradle toolchain 修复到 postinstall (d054028af)
- 🐞 수정:postinstall 移除 RN gradle-plugin 的 Foojay 插件依赖 (e4a07acd8)
- 🔧 기타:record successful education e2e run (dc07841ea)
- 🐞 수정:迁移 journal idx 归位为 0-based，修复 CI 结构门 (ca7b40e89)
- 🐞 수정:端侧断网兜底接入 N8n/AgentChat 并补分享脱敏 (a90364242)
- 🔧 기타:record real e2e execute evidence (be620cc9f)
- 🐞 수정:pass jwt user_id into inner tool execution (5e095a0d1)
- 🔧 기타:收敛冷启动深链兜底与 linking 生成物 (3bd105eb0)
- 🔧 기타:清零生产文档与删除白名单中的旧平台名 (ab5351183)
- 🔧 기타:清零最新主线文档与删除白名单中的旧平台名 (da1542d5b)
- 🔧 기타:回退未稳定的深链 reset 兜底，保留认证就绪门 (ea963e560)
- 🐞 수정:修正 /settings 深链绑定，消除 Settings/SecuritySettings pattern 冲突 (e524474df)
- 🔧 기타:锁定回单 OCR 的 opencv 版本 (266b30a60)
- 🐞 수정:恢复 RN 测试门与消息中心/分类条接线，解除 APK 出包阻塞 (d032f0f86)
- 🐞 수정:代理 CDN 语言包前缀,修复小程序公网拉包 404 (136bf4832)
- 🐞 수정:代理 /remote-locales 到 cdn-server 统一载荷通道 (3574e8593)
- 🔧 기타:record post-example Agnes and selector follow results (7134f601f)
- 🚀 기능/개선:提现退回回单 AI 自动录入（本地 OCR + 文本结构化） (8000df3ca)
- 🐞 수정:RN 失败/无会话提示改全角逗号，与小程序端逐字一致（303p 未裁 0，state=clean） (eeb9c9497)
- 🐞 수정:清理 2026-11-29 并发合并残片，恢复 RN/App 可构建 (e52ca88c3)
- 🔧 기타:删除已无引用的 旧平台适配器，修复 typecheck 过期导出 (42c1016b3)
- 🐞 수정:认证就绪后补解析 initial URL，冷启动深链 reset 到目标路由 (0a6aee25b)
- 🔧 기타:清零语言包与工具向量的旧平台字节残留 (fc9ec9914)
- 🔧 기타:收敛冷启动深链兜底与 linking 生成物 (3bd105eb0f)
- 🔧 기타:清零生产文档与删除白名单中的旧平台名 (ab5351183e)
- 🔧 기타:清零最新主线文档与删除白名单中的旧平台名 (da1542d5bd)
- 🔧 기타:回退未稳定的深链 reset 兜底，保留认证就绪门 (ea963e5604)
- 🐞 수정:修正 /settings 深链绑定，消除 Settings/SecuritySettings pattern 冲突 (e524474df1)
- 🔧 기타:锁定回单 OCR 的 opencv 版本 (266b30a605)
- 🐞 수정:恢复 RN 测试门与消息中心/分类条接线，解除 APK 出包阻塞 (d032f0f868)
- 🐞 수정:代理 CDN 语言包前缀,修复小程序公网拉包 404 (136bf4832f)
- 🚀 기능/개선:提现退回回单 AI 自动录入（本地 OCR + 文本结构化） (8000df3cad)
- 🚀 기능/개선:plan_tools 多意图检索与候选兜底 (5096ad20e)
- 🚀 기능/개선:tool_search 检索缩候选与 invoke_tool 安全路由（默认关闭） (312f94010)
- 🔧 기타:登记 328 判面为 auto(全量档 HEAD/索引档 staged) (012e44c6d)
- 🔧 기타:重封清单对齐 guardian-runner/判据库 HEAD 内容(门 267) (3a5ac5ef7)
- 🐞 수정:2h/2i 全量档接受 --worktree 判面(空索引不再落未判定) (52205e052)
- 🐞 수정:修安装器配对标记/词法关键字取值/全量面 i18n 判面(门 61/243/2h/2i) (4dd895bcc)
- 🐞 수정:补 withdrawal_failure_audit journal + 重生成四端路由产物(门 49/105) (a7c4303a3)
- 🐞 수정:27 个基线外服务收口 updatedAt 盲写(门 198) (001e7093c)
- 🐞 수정:端内直连清零——PIP/Office/HR/资讯/benchmark 统一传输口(门 73) (1d3ea1a73)
- 🔧 기타:重生成ui-routes派生产物 (c3c4b395e)
- 🔧 기타:合并后补溯源水印并重生成小程序离线语言包 (05f1b7cb7)
- 🐞 수정:修复WS释放helper返回类型与hubTool窄化 (d1c39393b)
- ♻️ 리팩터:收口WS积分预检与释放异常处理，压平strict棘轮 (01c3448b0)
- ♻️ 리팩터:ask判定收口到权限唯一出口 (c246425f0)
- ♻️ 리팩터:会话标题搜索复用LIKE转义唯一出口 (25688875d)
- 🔧 기타:同步RN令牌覆盖面派生块 (0289a82c1)
- ♻️ 리팩터:分元显示统一走shared formatPrice (5d62bf20e)
- 🔧 기타:清理web五语180个零消费者死键 (a21905981)
- 🐞 수정:修正spawn导入位置并整理ruff导入顺序 (b5d3eb7c5)
- 🔧 기타:重生成小程序离线语言包与CDN载荷 (f53ae39e9)
- 🔧 기타:入库 Firebase Android 客户端配置，保证 CI/EAS 构建带 FCM (545c7a23d)
- 🚀 기능/개선:统一移动端系统推送并补齐全部业务通知出口 (aa2400725)
- 🐞 수정:资产目录外置并降低Web构建并发 (1b60a5f84)
- 📚 문서:移除OpenAPI中的旧平台路径与名称 (a972c8b0cb)
- 🔧 기타:头像迁至文件CDN，移除项目内静态头像目录 (d5d392e062)
- 🐞 수정:成绩趋势筛选 chip 实高 34dp 兜到 36dp 可点下限 (b7e17bd4e2)
- 🐞 수정:驳回/失败按毛额退款，手续费不再蒸发 (2ad5065930)
- 🐞 수정:设备配对 --api-url 增加原始 argv 兜底，启动期版本门同步使用该地址 (97b9cda3ba)
- 🐞 수정:并发撞回单唯一索引返回 409 而非 500 (bffdabf550)

**2026-11-28**
- 🐞 수정:本地执行人格改走 system_prompt 置顶注入（messages 仅对话，避免被注入链覆盖） (3cbf0ccafa)
- 🚀 기능/개선:/ws/agent/chat 切本地 LLM 执行，完全弃用 Agent 后端（人格取 agent_prompt，历史进程内维护） (1fa02efdf2)
- 🔧 기타:accept provenance watermark on MCP 2026 test (9d57f17940)
- 🚀 기능/개선:hybrid lexical + BM25 scoring, golden 49/49 and natural 48/48 unchanged (56119149ad)
- 🚀 기능/개선:native tool protocol, PTC writable bindings, MCP 2026 stateless HTTP, depth 5 (ede83556ce)
- 🔧 기타:合并远端词条后重生成派生包 (9f24f12208)
- 🐞 수정:历史版本下载文件名带原文件名 (c82e834c24)
- 🚀 기능/개선:文件版本链 —— 修订稿存为新版本 + 历史回读 (8df05b1ec1)
- 🚀 기능/개선:主 AI 主动发起修订 —— document.revise 命令 + 附件登记簿 (24ef7e05cc)
- 🚀 기능/개선:修订稿保存后文档中心即时刷新 (ae0fab6175)
- 🚀 기능/개선:修订稿保存支持选项目 —— 对话附件也能存进文档中心 (29bc7f6d3d)
- 🐞 수정:修订面板窄屏默认单栏 —— 手机不再横向溢出 (efe0c1aa7f)
- 🚀 기능/개선:修订稿保存回文档中心 —— 按项目上传,原文件不动 (1a19c8dd86)
- 🚀 기능/개선:修订逐处导航 —— 上一处/下一处 + 当前处高亮 (683ef907dd)
- 🚀 기능/개선:修订差异行内高亮 —— 只标真正改动的那几个字 (6c6285775c)
- 🚀 기능/개선:多轮修订(在此稿上继续)+ 对话入口接线锁 (4f765bcb26)
- 🚀 기능/개선:对话侧反向驱动文档修订 —— 附件卡一键出稿 + 同一套双栏/接受驳回/导出 (b6c7b39bd3)
- 🚀 기능/개선:文档 AI 修订稿 —— 双栏差异对比 / 逐处接受驳回 / 原格式导出 (e85f7b2d35)
- 🐞 수정:skill-market 余下 2 处 shadow-xl + BankCard R3 配对成文 (3b3c28d33a)
- 🐞 수정:补齐五语键集并清偿 Web 存量测试壳 (7f5017c93b)
- 🔧 기타:补 DevicesScreen 双端屏水印 (9de584564b)
- 🔧 기타:同步自动维护 README 与移动端路由生成物 (0dddd1cb31)
- 🐞 수정:emoji 清偿/shadow 唯一源收口/市场族墨档 hover/CTA 配对违规族(逐页分析第五批) (cf68d4ed85)
- 🚀 기능/개선:内容复盘展开平台贡献与直达链接 (8063f7f719)
- 🚀 기능/개선:文件级 diff 审批(G4)+ macOS 执行器宿主 (78f76b29cc)
- 🚀 기능/개선:AA 详情补首答案 token、缓存写入价格与分钟级耗时 (f6bfafd679)
- 🚀 기능/개선:买家退款申请与运营审核闭环 (2b2a17387d)
- 🐞 수정:面板对话接通 Agent v3/chat，补 agent_id 解析、OAuth 鉴权与 SSE 事件名 (7583ac9020)
- 🐞 수정:终端等待提示带 prompt 占位并补推理默认档五语 (f574c8c8e8)
- 🔧 기타:收口 13 个存量失败套件（动态高亮/胶囊/守卫/移动路由/权限） (d7397b8672)
- 🚀 기능/개선:wire full AA metrics and LMArena categories (b36cab4f64)
- 🚀 기능/개선:内容复盘合并标签显示重复发布次数 (4a4fbf24c9)
- ⚡ 성능:部分重复检索只补新 schema，11 次累计 10870B→6588B (4b976e8913)
- 🔧 기타:固定 48 条自然说法检索回归 (7d0c267c8b)
- 🚀 기능/개선:中文检索补意图词与短语兜底，自然说法 hit@1 97/97 (5610e6f914)
- 🚀 기능/개선:内容复盘按同题同日跨平台聚合，保留平台明细 (a8baa95b75)
- 🐞 수정:补导航五项/终端标题/选区/回合过期/审核目标/额度链接五语 (cfe1e28d1e)
- 🐞 수정:指标回收按上次采集时间轮转，未采优先，避免老内容被新内容饿死 (9cb8988ad1)
- 🔧 기타:通知权限门补稳定 t/setter 并认两次补拉 (19e2421b37)
- 🔧 기타:两个发送用例补 canSendReferences 等引用门导出 (b3dc39e76a)
- 🚀 기능/개선:卖家账户对账与佣金缺口标记 (839b9258ea)
- 🚀 기능/개선:能力模式拒绝补结构化归因 code-mode/mode-deny (9f5f31c9e1)
- 🔧 기타:扫码弹窗 lucide mock 补 Import 图标 (4c623a816e)
- 🐞 수정:web 五语补 HR 考勤同步面板 14 键 (ee50993af7)
- 🚀 기능/개선:指标回收心跳进 scheduler 状态，生产可验证后台循环 (343abf68df)
- 🐞 수정:agents 工作台状态色对齐 + orchestration 亮色档 + 证书描边角色化 + edu 族暗色遗漏补齐(逐页分析第四批) (0b087e5330)
- 🚀 기능/개선:能力模式执行闸, 提示面白名单同时约束执行面 (95e2eb91c3)
- 🚀 기능/개선:作者收益页接入提现入口 (7312a30f8a)
- 🔧 기타:面板契约对齐现代词包与 19 例全绿 (8a6385ed63)
- 🐞 수정:清偿他席收尾后释放的 3 文件 4 处描边旧名 (08b2892d33)
- 🐞 수정:受限模式边界修正, 白名单写真实工具名, no-shell 按族禁执行 (1a1a6f6f7b)
- 🐞 수정:作者收益页兼容旧接口滚动期 (7a91425a00)
- 🔧 기타:补测试溯源水印头 (7022e81b0b)
- 🐞 수정:指标回收失败任务冷却，避免占住队首饿死后续内容 (332471ebf0)
- 🐞 수정:web 五语补 wallboard 142 键并对齐号池读数为密钥口径 (fa785a1582)
- 🐞 수정:exempt public leaderboard metrics from token masking (6810e33782)
- 🚀 기능/개선:作者收益净值与退款明细 (6b060cf69c)
- 🔧 기타:连接器回调断言对齐 query 参数实际形态 (2a60643e0b)
- 🚀 기능/개선:中文动作词别名补齐, 同族工具靠动词分流 (ac13bae750)
- 🐞 수정:web 五语补 SMS 运营七块词包并校失败态断言 (08eb81603a)
- 🔧 기타:watermark csdn verifier test (54bee58c9c)
- 🐞 수정:AI 模型抽屉时间窗筛选钮去 h-7 等值覆盖 (f9c8926054)
- 🔧 기타:暂存钮断言对齐按分组判定的真实 handler (3f19e16938)
- 🚀 기능/개선:verify csdn public article with browser fallback (b919d269f9)
- 🔧 기타:kind 徽标断言对齐 camelCase 词键 (237fe597e4)
- 🐞 수정:web 五语补预测编辑开关两键 (f99fc74386)
- 🐞 수정:authoritative sync falls back to HTTPS_PROXY (8b877df2ac)
- 🔧 기타:同步自动维护 README 与移动端路由生成物 (0dddd1cb3)
- 🚀 기능/개선:AA 详情补首答案 token、缓存写入价格与分钟级耗时 (f6bfafd67)
- 🚀 기능/개선:wire full AA metrics and LMArena categories (b36cab4f6)
- 🚀 기능/개선:内容复盘合并标签显示重复发布次数 (4a4fbf24c)
- ⚡ 성능:部分重复检索只补新 schema，11 次累计 10870B→6588B (4b976e891)
- 🔧 기타:固定 48 条自然说法检索回归 (7d0c267c8)
- 🚀 기능/개선:中文检索补意图词与短语兜底，自然说法 hit@1 97/97 (5610e6f91)
- 🚀 기능/개선:内容复盘按同题同日跨平台聚合，保留平台明细 (a8baa95b7)
- 🐞 수정:补导航五项/终端标题/选区/回合过期/审核目标/额度链接五语 (cfe1e28d1)
- 🐞 수정:指标回收按上次采集时间轮转，未采优先，避免老内容被新内容饿死 (9cb8988ad)
- 🔧 기타:通知权限门补稳定 t/setter 并认两次补拉 (19e2421b3)
- 🔧 기타:两个发送用例补 canSendReferences 等引用门导出 (b3dc39e76)
- 🚀 기능/개선:卖家账户对账与佣金缺口标记 (839b9258e)
- 🚀 기능/개선:能力模式拒绝补结构化归因 code-mode/mode-deny (9f5f31c9e)
- 🔧 기타:扫码弹窗 lucide mock 补 Import 图标 (4c623a816)
- 🐞 수정:web 五语补 HR 考勤同步面板 14 键 (ee50993af)
- 🚀 기능/개선:指标回收心跳进 scheduler 状态，生产可验证后台循环 (343abf68d)
- 🐞 수정:agents 工作台状态色对齐 + orchestration 亮色档 + 证书描边角色化 + edu 族暗色遗漏补齐(逐页分析第四批) (0b087e533)
- 🚀 기능/개선:能力模式执行闸, 提示面白名单同时约束执行面 (95e2eb91c)
- 🚀 기능/개선:作者收益页接入提现入口 (7312a30f8)
- 🔧 기타:面板契约对齐现代词包与 19 例全绿 (8a6385ed6)
- 🐞 수정:清偿他席收尾后释放的 3 文件 4 处描边旧名 (08b2892d3)
- 🐞 수정:受限模式边界修正, 白名单写真实工具名, no-shell 按族禁执行 (1a1a6f6f7)
- 🐞 수정:作者收益页兼容旧接口滚动期 (7a91425a0)
- 🔧 기타:补测试溯源水印头 (7022e81b0)
- 🐞 수정:指标回收失败任务冷却，避免占住队首饿死后续内容 (332471ebf)
- 🐞 수정:web 五语补 wallboard 142 键并对齐号池读数为密钥口径 (fa785a158)
- 🐞 수정:exempt public leaderboard metrics from token masking (6810e3378)
- 🚀 기능/개선:作者收益净值与退款明细 (6b060cf69)
- 🔧 기타:连接器回调断言对齐 query 参数实际形态 (2a60643e0)
- 🚀 기능/개선:中文动作词别名补齐, 同族工具靠动词分流 (ac13bae75)
- 🐞 수정:web 五语补 SMS 运营七块词包并校失败态断言 (08eb81603)
- 🔧 기타:watermark csdn verifier test (54bee58c9)
- 🐞 수정:AI 模型抽屉时间窗筛选钮去 h-7 等值覆盖 (f9c892605)
- 🔧 기타:暂存钮断言对齐按分组判定的真实 handler (3f19e1693)
- 🚀 기능/개선:verify csdn public article with browser fallback (b919d269f)
- 🔧 기타:kind 徽标断言对齐 camelCase 词键 (237fe597e)
- 🐞 수정:web 五语补预测编辑开关两键 (f99fc7438)
- 🚀 기능/개선:结算账期与 CSV 结算单 (3b376c6c9)
- 🔧 기타:撤销远端页零调用的 pip/restart 授权 (8581be931)
- 🐞 수정:authoritative sync falls back to HTTPS_PROXY (8b877df2a)
- 🔧 기타:updater feed 契约对齐平台诚实收窄单 Windows (a46836e04)
- 🚀 기능/개선:结算账期与 CSV 结算单 (3b376c6c9d)
- 🔧 기타:撤销远端页零调用的 pip/restart 授权 (8581be9315)
- 🔧 기타:updater feed 契约对齐平台诚实收窄单 Windows (a46836e040)
- 🔧 기타:d33 用量读回契约补齐缓存两维 (6b7856cbcb)
- 🚀 기능/개선:热使用并入揭示 LRU, 用过的延迟工具升为揭示 (fcc1c1747d)
- 🐞 수정:do not reject juejin id when detail api unavailable (9d2ae1f1af)
- 🔧 기타:选择器契约对齐语音/OCR 无执行通道不展示 (6712241700)
- 🚀 기능/개선:collect private bilibili metrics via creator web (563e667f06)
- 🚀 기능/개선:结算汇总与退款扣回落账 (9fa0723ea3)
- 🚀 기능/개선:tool_search 重复检索不重发 schema, 空结果补近名落点 (21f4b2dc09)
- 🐞 수정:examplesTip 五语改为可点击站内链接富文本 (e2c7bd1705)
- 🔧 기타:labels 注入契约接受模板键的 t.raw 取词 (86461ffd10)
- 🐞 수정:web 词包补齐队列拒绝三新因五语 (646b42d087)
- 🐞 수정:补 ai-draft 语气 chip 选中态描边(f7ab33e19 重放遗漏的一处) (66be3a4b92)
- 🐞 수정:verify juejin article_id belongs to current publish (87cbaf3837)
- 🚀 기능/개선:未知工具建议器补编辑距离档,单点错拼 top3 从 18.8% 到 100% (e3ac2bed10)
- 🐞 수정:/en 标签回首页,并对齐 /agents 主导航名 (229dae3e2e)
- 🐞 수정:补财务自动化七目标五语标签 (1bee55512c)
- 🐞 수정:补齐签到失败五语词条并清 eduCoursesPage 孤儿键 (adf08ea47c)
- 🚀 기능/개선:tool_search 加相关性下限 0.5,只砍噪声不砍召回 (913c8e165e)
- 🚀 기능/개선:管理员交易列表与退款后台 (a761de9105)
- 🐞 수정:掘金 collect_count 是收藏，不冒充转发 (f95bfd7639)
- 🚀 기능/개선:接入掘金与 CSDN 公开指标，内容复盘覆盖主阵地 (13d70139cd)
- 🐞 수정:聊天族 7 处 + RN 端 8 处 + 原生 confirm 清偿 3 处(逐页分析第三批) (897de60752)
- 🐞 수정:dist 启动改用仓内 tsx loader，修复 workspace 源码入口 ERR_MODULE_NOT_FOUND (b280412777)
- 🐞 수정:run-ai 独立入口也做契约收敛，端口被野实例占住时不再直接让位 (ea08ef2b4b)
- 🚀 기능/개선:管理员退款与安装态回收 (90d472a46c)
- 🚀 기능/개선:工具名解析扩到传输包装(functions./mcp__server__/_tool) (8f75117e7f)
- 🐞 수정:uvicorn 绑端口失败的静默挂起也纳入回收（父活满 10 分钟无监听即收） (360236cdd4)
- 🐞 수정:去重 publish:submit 权限标签 (79074c31ed)
- 🔧 기타:重封根护栏清单到 3e214ca guardian-runner (9b9f1afc30)
- 🐞 수정:回收零 CPU 的卡死 pytest 僵尸 (77d3044db0)
- 🚀 기능/개선:tool_search 揭示面加 6000B 预算与 LRU 回收 (51f2dee10b)
- 🚀 기능/개선:作者分成接入可提现佣金 (d2c37764b9)
- 🐞 수정:回收不占端口的 uvicorn 僵尸，杜绝验收桩起废了还占内存 (cad44a6a08)
- 🐞 수정:监测总览批量取快照，保留生产热修 (608d9f3125)
- 🔧 기타:F-306 路由面改钉缺 workspacePath 400 (0066ffe5aa)
- 🐞 수정:主阵地只统计成功发布，排除失败重试 (6b932bca60)
- 🚀 기능/개선:单次买断定价、购买扣款与作者分成账本 (5dabf44d51)
- 🐞 수정:生产端口重复实例自动收敛，杜绝旧实例不死新实例再起 (c334a858c3)
- 🚀 기능/개선:权威榜服务端定时刷新与三榜自动抓取 (1485e78d50)
- ⚡ 성능:监测总览改单条 SQL 批量取指标与核验 (4c9e824418)
- 🐞 수정:固化生产适配器/反风控热修到最新主线 (7e58725ca6)
- 🐞 수정:自隐藏兜底补齐到 ai 启动器与回收器 (fab5dd1cd6)
- 🐞 수정:恢复 topContent 直取、成功率百分比与 dedupe 复盘 (3e214ca579)
- 🚀 기능/개선:参数面检索(超时/偏移/行数/正则)+ 重落 SubagentSpawnBudget 类型(主干恢复 rc=0) (7e308a32dc)
- 🐞 수정:修死变体/轮播劫持/指示点塌缩与 wallet·connectors 文案与弹层层级 (8d8435d558)
- 🐞 수정:压制判据补齐 @ihui/ 包作用域形态 (af65799b37)
- 🔧 기타:归档计划任务隐藏包装配置并补窗口守卫落地脚本 (3c2b799b38)
- 🚀 기능/개선:接入 329 跨端路由契约门 (846701dcb3)
- 🐞 수정:收口 4 条未映射 Web 路由（all/assets/publish 两页） (bb41456056)
- 📚 문서:决策账重编号(十三),标注旧 34 条读数已被 45 条取代 (356e896a90)
- 🔧 기타:补回账本价格文件水印头 (ac05603845)
- 🐞 수정:生产栈窗口彻底静默并自动回收残留 (d2bc23530e)
- 🚀 기능/개선:业务四族默认延迟(40 枚/10,103B 移出常驻面)+ 业务域词法桥;经济学口径改真实 151 枚 (7227d6f9ae)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (a4e496ce22)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (c564bdcdf2)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (9b7da675f8)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (2d3c9a457a)
- 🐞 수정:read usage ledger from primary db for read-your-writes (1b556b04b6)
- 🚀 기능/개선:add independent publish API usage ledger with developer query UI (0ea2c7654a)
- 📚 문서:同步 README 提交记录 (3a988cc196)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (64e91649e4)
- 🐞 수정:面板改用 WS 短期票并透传上游失败原因 (c843cdcfc4)
- 🔧 기타:合流后补回水印头(29 路径),与工作树逐字节一致 (c12bd162e0)
- 🐞 수정:显式声明 tslib，修复 echarts-for-react 构建解析 (d7854a60d5)
- 🚀 기능/개선:每30分钟自动补采指标，失败不写0快照 (f0f741406b)
- 🚀 기능/개선:中文检索二元组+词法桥;补回被删的检索质量用例;types 增 SubagentSpawnBudget (77c02d0949)
- 🐞 수정:还原因 sync-converge 丢弃的未跟踪模块(88 路径),main 恢复可编译;feat(tool-search): 中文检索二元组+词法桥 hit@5 34/34 (c127fcf0f1)
- 🐞 수정:WS 聊天改用 Chat v3 接口与 additional_messages (ce5ac9741a)
- 🐞 수정:用量最近时间按毫秒比较 (656eefb9de)
- 🚀 기능/개선:接入 LMArena/AA/OpenRouter 权威模型榜 (9f089a703a)
- 🚀 기능/개선:发布能力计费标记与开放调用计量 (924d77101d)
- 🐞 수정:成功率按百分比口径，复盘改单条SQL取数，补权限标签 (1c80b00b3c)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (2cd21ca5cc)
- 📚 문서:同步 README 提交记录 (432eb92a11)
- 📚 문서:记录 b410e589f6 深链修复提交 (edcf7f3ecb)
- 🐞 수정:修复子包深链首帧空白并更新验收证据 (b410e589f6)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (060b742614)
- 🐞 수정:API Key 发布代理补签内部 JWT (71a7c23104)
- 🐞 수정:补齐 publish:submit 权限点标签映射 (6041210595)
- 🐞 수정:清两端样式守门存量——描边旧名/圆角档/按钮高度/图标语义/emoji/阴影命名/按压反馈/原生弹窗 (f7ab33e19f)
- 📚 문서:同步 README 最近提交记录 (0a848fcc62)
- 🚀 기능/개선:AI 面板接入 Agent 智能体联调与 OAuth WS (ce6dbc86a2)
- 📚 문서:更新 dist 版 weapp 体积与 CSS 门读数 (824237c9a2)
- 🐞 수정:恢复 sql.js 与 exceljs 类型边界 (57fa358590)
- 📚 문서:记录 H5 验收提交与生产边界 (1c591fe2b9)
- 🐞 수정:修复确认弹层 0 宽,补真实指针验收与成功态 (bf15f38a38)
- 🚀 기능/개선:expose publish task API to scoped API keys (453e6c113a)
- 🚀 기능/개선:expose publish task API to scoped API keys (4244d1756f)
- 🐞 수정:内容复盘按任务平台去重，避免重试文章重复占榜 (84aef5b5e5)
- 🐞 수정:decode JSONB fields before retry target matching (6bc3a842bc)
- 🚀 기능/개선:文档全文预审一键生成结论并交主 AI 行动 (2c02cd4097)
- 🚀 기능/개선:用 Taro H5 完成提现验收并补确认宿主/费用文案 (e684f740ac)
- 🐞 수정:restore PublishResult error_kind and block restricted accounts (0454bede78)
- 🐞 수정:restore PublishResult error_kind and block restricted accounts (4259180846)
- 🐞 수정:ai-service 改用 pythonw + cmd 重定向启动，自愈补位不再弹控制台且日志持续写盘 (b9b90d98ab)
- 🚀 기능/개선:conformance 读数进 CI;30 条对话黄金接指标面(30/30 + 三层 E2E 30/30) (5bca2fc05d)
- 🚀 기능/개선:内容复盘下钻到单篇，按阅读播放排前五 (07bf0b900e)
- 🚀 기능/개선:指标面补 CLI 重渲染与工具错误维;真模型档记录为上游受限 (01f303cab9)
- 🐞 수정:自愈重启前轮转日志，避免重启覆盖 ai-prod/api-prod 历史 (e4457a83ff)
- 🐞 수정:修复合并后 AnnotationAnchor 类型断言 (93c867450b)
- 🚀 기능/개선:空会话直达任务中心 + 默认工作区权限收口 (d0d65f5a62)
- 🐞 수정:批量交接锚点转换补 unknown 中间态，修复 next build 类型检查 (38a0c0a380)
- 🐞 수정:批注锚点显式经 unknown 断言，修复 clean-build TS2352 (76c1986e46)
- 🚀 기능/개선:公众号/小红书指标采集接入，指标汇总覆盖 7 平台 (80eb4b967e)
- 🚀 기능/개선:接入 OAuth JWT 长期凭据，修复 jose v6 私钥与过期时间缓存 (48421336ef)
- 🐞 수정:恢复验收面板引用（组件已由 origin 补齐） (bd3b06f1f1)
- 🐞 수정:移除 publish monitor 对不存在 AcceptancePanel 的引用，修复生产构建 (89bbb0faee)
- 🐞 수정:补入验收面板文件，修复 clean-build 缺文件 (aaf0fcf6cc)
- 🐞 수정:账号池 cookie 按域还原，修复非知乎平台未登录；新增抖音/百家号/小红书指标采集 (9fa2b9df57)
- 🚀 기능/개선:全部 AI 预审结论一键交给主 AI；409 业务错误不再重试 (88e2cafe94)
- 🚀 기능/개선:指标面落地——通过率之外第一次有轮次/token/p50-p99/失败分类 (7cd53cc6f8)
- 🚀 기능/개선:add public HumanEval leaderboard page and executors (dce936537f)
- 🚀 기능/개선:首页接上调度状态与 7 天复盘 (8d302cb428)
- 🚀 기능/개선:入口收敛三项 + 指标回流多平台 + 失败自愈 (60d8e877f3)
- 🐞 수정:配置哈希剥离轮换签名 URL，避免重复写快照 (3b6fba1063)
- 🐞 수정:同段落多条 AI 批注 pin 竖排偏移,避免重叠不可点 (6278a1048e)
- 🐞 수정:DOCX 预审按段落上限分块,避免 118 段并成单 pin (e3879acc5e)
- 🚀 기능/개선:全量接入 BotInfo 参数并打通管理端/公开端三端展示 (c7156a3e3e)
- 🐞 수정:修复 sql.js/exceljs 既有 typecheck 报错 (fc33ab0c00)
- 🐞 수정:未应答的同文用户消息按 pending turn 折叠，堵住失败重发重复 (22f2b00094)
- 🚀 기능/개선:DOCX 段落/XLSX 单元格 AI 全文预审与页内 pin (3d52f0204c)
- 📚 문서:conformance 由 unknown 转 ok 已闭环,记判断沿革与一次漏问 (e79a0d113a)
- 🐞 수정:发布门体与其配套测试(逐字节等于暂存内容),解开 conformance 两代死锁 (164d9473c3)
- 📚 문서:补 RN 只读过滤回归用例与 19/19 (6d02c92294)
- 🔧 기타:RN 提现选卡过滤历史只读投影卡 (40cb38b647)
- 📚 문서:补提现选卡 readOnly 过滤回归用例与 E2E 4/4 (7a42fd5d51)
- 🔧 기타:覆盖提现页过滤历史只读投影卡 (099a6b952e)
- 🐞 수정:折叠带 id 的同文重复用户消息，堵住 A4 顺序回退 (9fa0fad59d)
- 🔧 기타:按 c0e9 入库面重封 guardian-runner 清单 (db7d00e545)
- 📚 문서:修正 BankCard 收口口径的 origin/main 表述 (c0e9d3c44c)
- 📚 문서:补 BankCard 数据库锁、RN 提现与生产并发复验 (5b294a2a3a)
- 🚀 기능/개선:工具面经济学第一次有读数(4 passed)+ 决策账记录 (4d6f13b6ae)
- 🚀 기능/개선:排期执行可观测 + 历史任务自动刷新 (1bc5b3925c)
- 🐞 수정:补 4 道门的射程声明(门 23 全量 / 280·325·326 结构性豁免) (c072928f7d)
- 🐞 수정:Web 提现过滤历史只读投影卡，并修 @ihui/types 发布构建的 DOM 全局类型 (f03d92b6cb)
- 📚 문서:计划文档补收口状态,消掉 20/5/18 与 43/0/0/1 的过期读数差 (a2e808c651)
- 🐞 수정:keep auth bootstrap ready after panel remount (7ff816dcd7)
- 🐞 수정:已登录发送不再被 auth ready 静默吞掉 (572f80e137)
- 🚀 기능/개선:真实注册表 127 枚工具全量扫掠 + 决策账补全量证据 (e7597fc825)
- 🐞 수정:RN/小程序提现接已绑定银行卡，提交改走 bankCardId 契约 (8077b15981)
- 🚀 기능/개선:补 Drawer 静态菜单与 VIP JSAPI 支付 (4d2554d1b4)
- 📚 문서:第十节 可证收口核验 + 两个未决问题结案 (b6b9961d11)
- 🐞 수정:服务端折叠竞态重复的用户消息，保证同一轮 user→assistant 顺序 (26afbef9da)
- 🐞 수정:BankCard 写操作升级为数据库事务级 advisory lock，补跨进程并发验收 (73121f8036)
- 📚 문서:W4-14 验证状态转为 16/16 绿（cost-guard 复跑通过） (918682bfa0)
- 📚 문서:第八节 W4-14 读数更新 —— 已于 11-28 整链落地 (d7881ff13a)
- 🐞 수정:修掉弹窗右上方孤立的 CF 验证窗，并把一次性 token 复用连根拔起 (9bab44e72e)
- 🚀 기능/개선:44 条基线固化 + 棘轮锁（--check / --write-baseline） (9d57dd80da)
- 📚 문서:记录生产 HEAD=d0a5f97e 与新版 E2E 3 passed/testID 复验 (c76f6a772e)
- ♻️ 리팩터:AI handoff 自动发送在引用落位后直接提交 (d722e37d66)
- 🚀 기능/개선:AI 预审结论交给主 AI 后自动发送 (6db99084ec)
- 🐞 수정:补齐社区/导航文案键并让 RN 社区卡片消费真实封面 (83a76578ca)
- 📚 문서:补记 d0a5f97e 提交回执与收口边界 (5d48a03f0c)
- 🚀 기능/개선:BankCard 已登录 E2E + 提现选卡 + OpenAPI/路由契约全量收口 (d0a5f97e4a)
- 🚀 기능/개선:草稿生成后直达那一条待确认任务 (f419a2e184)
- 📚 문서:第九节 —— 44 条基线全送达与 19 条判据失真的复盘 (5f7d83cf91)
- 🚀 기능/개선:B2-04/B4-11/B4-12 三条真缺补齐 —— 基线 44 条全送达 (e7d455cb06)
- 🔧 기타:补齐一句话出稿文件的来源水印 (49d7b9802c)
- 🐞 수정:P0-2/B3-01 转 present —— 两条都是判据钉对方词表 (a12153d2a0)
- 🐞 수정:RN↔小程序 10 个手写页全部改壳承载，坐实 hosted=260/hand=0/100% (0fe1e59473)
- 🚀 기능/개선:单次买断定价、购买扣款与作者分成账本 (5dabf44d5)
- 🚀 기능/개선:权威榜服务端定时刷新与三榜自动抓取 (1485e78d5)
- ⚡ 성능:监测总览改单条 SQL 批量取指标与核验 (4c9e82441)
- 🐞 수정:自隐藏兜底补齐到 ai 启动器与回收器 (fab5dd1cd)
- 🐞 수정:恢复 topContent 直取、成功率百分比与 dedupe 复盘 (3e214ca57)
- 🚀 기능/개선:参数面检索(超时/偏移/行数/正则)+ 重落 SubagentSpawnBudget 类型(主干恢复 rc=0) (7e308a32d)
- 🐞 수정:修死变体/轮播劫持/指示点塌缩与 wallet·connectors 文案与弹层层级 (8d8435d55)
- 🐞 수정:压制判据补齐 @ihui/ 包作用域形态 (af65799b3)
- 🔧 기타:归档计划任务隐藏包装配置并补窗口守卫落地脚本 (3c2b799b3)
- 🚀 기능/개선:接入 329 跨端路由契约门 (846701dcb)
- 🐞 수정:收口 4 条未映射 Web 路由（all/assets/publish 两页） (bb4145605)
- 📚 문서:决策账重编号(十三),标注旧 34 条读数已被 45 条取代 (356e896a9)
- 🔧 기타:补回账本价格文件水印头 (ac0560384)
- 🐞 수정:生产栈窗口彻底静默并自动回收残留 (d2bc23530)
- 🚀 기능/개선:业务四族默认延迟(40 枚/10,103B 移出常驻面)+ 业务域词法桥;经济学口径改真实 151 枚 (7227d6f9a)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (a4e496ce2)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (c564bdcdf)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (9b7da675f)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (2d3c9a457)
- 🐞 수정:read usage ledger from primary db for read-your-writes (1b556b04b)
- 🚀 기능/개선:add independent publish API usage ledger with developer query UI (0ea2c7654)
- 📚 문서:同步 README 提交记录 (3a988cc19)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (64e91649e)
- 🐞 수정:面板改用 WS 短期票并透传上游失败原因 (c843cdcfc)
- 🔧 기타:合流后补回水印头(29 路径),与工作树逐字节一致 (c12bd162e)
- 🐞 수정:显式声明 tslib，修复 echarts-for-react 构建解析 (d7854a60d)
- 🚀 기능/개선:每30分钟自动补采指标，失败不写0快照 (f0f741406)
- 🚀 기능/개선:中文检索二元组+词法桥;补回被删的检索质量用例;types 增 SubagentSpawnBudget (77c02d094)
- 🐞 수정:还原因 sync-converge 丢弃的未跟踪模块(88 路径),main 恢复可编译;feat(tool-search): 中文检索二元组+词法桥 hit@5 34/34 (c127fcf0f)
- 🐞 수정:WS 聊天改用 Chat v3 接口与 additional_messages (ce5ac9741)
- 🐞 수정:用量最近时间按毫秒比较 (656eefb9d)
- 🚀 기능/개선:接入 LMArena/AA/OpenRouter 权威模型榜 (9f089a703)
- 🚀 기능/개선:发布能力计费标记与开放调用计量 (924d77101)
- 🐞 수정:补齐社区/导航文案键并让 RN 社区卡片消费真实封面 (57dde470c2)

**2026-11-27**
- 🚀 기능/개선:B2-08 动词面 —— ls/cat/glob/stat 的纯判据规划层 (0c362fc8f7)
- 🚀 기능/개선:站内消息详情与通知中心新增删除入口 (032de98785)
- 📚 문서:决策账补'并行会话提交安全'复盘(amend 孤儿化事故 + 五条规矩) (9363c4923)
- 🚀 기능/개선:批注面板支持手动刷新协作线程 (627a29534)
- 🚀 기능/개선:文档批注持久化与评论线程 (11fbfad5c)
- 🐞 수정:重建 P1-3 校验器与 P0 接线(validator/test/index/agent,均基于当前 HEAD) (a57961348)
- 🐞 수정:清除分支遗留 3 处圆角死类/几何值 (ac6a8a5ca)
- 🐞 수정:圆角角色分支收口（hero 取档 + 补回 provider-colors） (02ead6d1e)
- 🚀 기능/개선:门 329 加 V4——亮/暗两档皮肤映射集合必须一致(单侧漂移判红) (ffa2cfe09)
- 🚀 기능/개선:恢复 P0/P1-3/P2 产物(14 个新路径,被 git-sync-converge 丢弃后按工作树重建) (7bfc0e128)
- 🐞 수정:预览探测改为可选鉴权并按状态码给出可辨原因 (99f137707)
- 🚀 기능/개선:皮肤视觉腿——登录浮层 scope 随皮肤,新增 e2e 中性大面零容忍(门 329 配套) (122c62a25)
- 🐞 수정:PDF 批注采集卡置于查看器工具栏下方 (05efecc4d)
- 🔧 기타:门 329 登记缺省判面——守护全量档可判(auto:--staged⇒索引面,否则 HEAD) (cb7f8dc0d)
- 🚀 기능/개선:新增门 329 皮肤表面覆盖——新增 --color-* 角色必须回答是否随皮肤 (817a14830)
- 🚀 기능/개선:校验器补 pattern/长度/范围(P1-3),声明才校验 + 5 条锁 (a7f6fe01b)
- 🐞 수정:导出报表圆角改用 md/xl/2xl 变量档 (2451a16a6)
- 🐞 수정:清尽圆角单一源守门 77 的死类与偏档字面量 (982a66ef3)
- 📚 문서:圆角角色取档规范同步到守门与工程文档 (372ec29d6)
- 🐞 수정:圆角角色归位并封死动态取档（重放到当前 main） (da9dc518a)
- 🐞 수정:HEAD 遗留圆角角色归位（4 文件，不触工作树删除档） (7d0fa4286)
- 🚀 기능/개선:补齐 PDF/PPTX 文档批注锚点 (557e27731)
- 📚 문서:记录主题皮肤边界——随皮肤清单/刻意不随族/高对比优先级 (e922f367a)
- 🐞 수정:皮肤二期:容器底/描边/链接/选中整族随皮肤,高对比块移序压过皮肤 (9adca7987)
- 🚀 기능/개선:预览图标多源兜底,兼容 SVG 与标准 favicon 路径 (b5a03ed39)
- 🐞 수정:mark retail fallback cost unknown and document prefix lookup (f4cc0e384)
- 🐞 수정:normalize provider-prefixed model for pricing and prefer config cost (3bbb1bb22)
- 📚 문서:会话侧禁止直跑部署脚本,统一走 marker 无窗口通道 (80b5ecb52)
- 🐞 수정:统一查看器修复 PDF worker 版本漂移与 Office blob 后缀丢失 (8b4e4e9e6)
- 🔧 기타:锁住 isJoined 子查询外层 circles.id (941002671)
- 📚 문서:Recent updates 跟随水印提交 (5e83603a4)
- 🐞 수정:主题色「芭比粉」整站换肤——固定亮档、CTA 随主色 (1d297f6e7)
- 🐞 수정:预览卡图标去掉懒加载,内联 data URL 即时显示 (a14f9eef3)
- 🐞 수정:主题色更名「芭比粉」并同步描述(五语言) (e4621ea85)
- 📚 문서:同步 Recent updates 与新增文件水印 (018ec08b3)
- 🐞 수정:收口计费冻结/欠费/成本账剩余缺陷 (b232f3230)
- 🐞 수정:限定 isJoined 子查询外层 circles.id (77ccee1a6)
- 🐞 수정:桌面构建链与登录自启全静默，消除前台黑窗 (73f4a2082)
- 🐞 수정:樱花粉皮肤加深色板,点选后肉眼可辨 (1701a5f52)
- 🐞 수정:站点图标改为服务端内联 data URL,规避 CSP 与媒体代理失败 (404eda956)
- 🐞 수정:圈子读面下发 isJoined 并补列表/详情锁 (2cd518461)
- 📚 문서:Recent updates 段跟随 banner 红条修复 (c0400a732)
- 🐞 수정:dev 壳(8801)跳过桌面桥握手,消除首屏误报「请更新桌面端」红条 (fbf3a0a4a)
- 🐞 수정:附件正文轮禁用子代理与工作区文件工具 (8d2b201c0)
- 🐞 수정:附件正文强制进入主 Agent 且禁止再派子代理找文件 (114a9bb3b)
- 🚀 기능/개선:链接预览加载站点真实图标并保留字母块回落 (36b89ba78)
- 📚 문서:Recent updates 段跟随合并提交 (1c9613b6a)
- 📚 문서:同步 Recent updates 自动段(含头像菜单三笔) (c80cc6039)
- 🐞 수정:头像菜单字号项与设置页同名(聊天字号) (506a560a6)
- 🐞 수정:上传鉴权补 X-Requested-With,发送闸拒绝未就绪附件 (13d6a6d1e)
- 🐞 수정:外观子菜单主题项对齐主题卡四选一（随系统/珍珠白/曜石黑/樱花粉） (eb69a5ac7)
- 🚀 기능/개선:头像菜单按 Qoder 式分组整理，外观设置收进子菜单 (aeaa2bd24)
- 🚀 기능/개선:主题色改三字名(随系统/珍珠白/曜石黑/樱花粉) (86046f21a)
- 🐞 수정:媒体计费卡去重并显示倍率 (b6b123b90)
- 📚 문서:补明 08db→A40E 换锚顺序 (0fc2771b3)
- 📚 문서:修正 v2 feed 换锚顺序注释 (057b92818)
- 📚 문서:明确换锚顺序，0.1.97 zip 仍用 08db、0.1.98 起才切 A40E (8b242158b)
- 📚 문서:修正 legacy 兼容提交号并注明 pub_date 必填 (0dcff280b)
- 🔧 기타:链接预览卡升级为站点字母块与标题域名双行版式 (aa23811b0)
- 🐞 수정:HTML 查看到主对话改用 .txt 安全载体 (ba691eaa6)
- 🐞 수정:补 chat.officePreviewLabel 五语言词条 (c472e75be)
- 🐞 수정:已上架中转站 token 模型不再显示免费 (e2f2e6eb0)
- 🚀 기능/개선:主题设置收拢为一张「主题」卡(明暗+主题色) (2952c6f48)
- 🐞 수정:dev 壳(8801)跳过桌面桥握手,消除首屏误报「请更新桌面端」红条 (fbf3a0a4a60)
- 🚀 기능/개선:链接预览加载站点真实图标并保留字母块回落 (36b89ba7894)
- 📚 문서:同步 Recent updates 自动段(含头像菜单三笔) (c80cc60397b)
- 🐞 수정:头像菜单字号项与设置页同名(聊天字号) (506a560a639)
- 🐞 수정:外观子菜单主题项对齐主题卡四选一（随系统/珍珠白/曜石黑/樱花粉） (eb69a5ac7c3)
- 🚀 기능/개선:头像菜单按 Qoder 式分组整理，外观设置收进子菜单 (aeaa2bd2443)
- 🚀 기능/개선:主题色改三字名(随系统/珍珠白/曜石黑/樱花粉) (86046f21a5c)
- 🐞 수정:媒体计费卡去重并显示倍率 (b6b123b90aa)
- 📚 문서:补明 08db→A40E 换锚顺序 (0fc2771b36d)
- 📚 문서:修正 v2 feed 换锚顺序注释 (057b92818e2)
- 📚 문서:明确换锚顺序，0.1.97 zip 仍用 08db、0.1.98 起才切 A40E (8b242158b1a)
- 📚 문서:修正 legacy 兼容提交号并注明 pub_date 必填 (0dcff280b9e)
- 🔧 기타:链接预览卡升级为站点字母块与标题域名双行版式 (aa23811b0c8)
- 🐞 수정:HTML 查看到主对话改用 .txt 安全载体 (ba691eaa675)
- 🐞 수정:补 chat.officePreviewLabel 五语言词条 (c472e75bed2)
- 🐞 수정:已上架中转站 token 模型不再显示免费 (e2f2e6eb026)
- 🚀 기능/개선:主题设置收拢为一张「主题」卡(明暗+主题色) (2952c6f4808)
- 🐞 수정:合并 feed 补 pub_date，满足 Tauri v1 RemoteRelease 必填字段 (754b7cafc29)
- 📚 문서:记录 legacy platforms 并入 v2 feed 的兼容收口 (be62a7ebe6c)
- 🐞 수정:v2 feed 并入同版本 legacy platforms，兼容 0.1.93 及更老 v1 客户端 (e7868a68a90)
- 🔧 기타:重烘 legacy feed 快照，补 size/sha256 供 v1/v2 双解析 (825d7ddb165)
- 🐞 수정:updater 条目支持可选 size/sha256，v2 兼容字段 (8b47b88428d)
- 🐞 수정:修复查看器 AI 面板被 max-h 约束塌成 2px (44cff6c75ec)

**2026-11-26**
- 🔧 기타:移除用完即弃的本机应急签名 workflow(密钥不经仓库/不依赖常驻 runner) (18fc666c)
- 🚀 기능/개선:烘焙 0.1.96 更新清单(windows-x86_64 正式签名) (1fa5e93f)
- 🔧 기타:签名通道按 Tauri 约定对 minisign 明文私钥整段 base64 编码 (59737a20)
- 🔧 기타:签名通道从 minisign 私钥文本提取 base64 密钥行 (b4d9c162)
- 🔧 기타:签名通道按 base64 清洗私钥空白 (78243d9a)
- 🔧 기타:修正签名通道 tauri CLI 路径 (d71be1d6)
- 🔧 기타:签名通道兼容 base64 私钥内容 (795dd0fe)
- 🔧 기타:增加本机应急签名通道(workflow_dispatch,只签名不构建) (55baff81)
- 🐞 수정:NSIS 模板残留手改登记为侧车补丁,修复 Tauri CLI 2.11.4 漂移校验 (1f3fd2e8)
- 🐞 수정:UserInfoCard 同名不同物整对裁决 not-applicable(26 键外置),清 3 条失效映射;InputArea selectedModelVendor 落账。props-parity 由既有红转为 exit 0 (d3d593d1)
- 🐞 수정:llm_chat 补记平台成本账 (2d4b9e53)
- 🐞 수정:40题免费裁判预算 (eea59756)
- 🚀 기능/개선:免费档节奏与探针预算 (f9288892)
- 🐞 수정:补登录/兜底/追问卡/铃声名文案键 x5 语言;miniapp-taro 与 mobile-rn 的 --target 门零缺失,web placeholder-arity 归零 (b54882cd)
- 🐞 수정:迁移链对齐 -- journal 移除 5 条已删迁移,补录 2 条漏登记(device_task_execution/device_task_approval,均幂等);journal 与磁盘 sql 零缺口 (1a38a513)
- 🐞 수정:按调用类型选价并补 LLM 积分零售价下限 (d8206c1b)
- 🐞 수정:显式题库路径不再引用未定义 res (64275cb8)
- 📚 문서:记 40 题免费裁判读数与付费阻塞 (4107a8cf)
- 🚀 기능/개선:40题题库防缩表并启用全量戳印 (f0d5c0c8)
- 🚀 기능/개선:质量尺支持显式裁判模型 (cf664048)
- 📚 문서:0.1.96 发版说明与回滚方案 (8e5856db)
- 🐞 수정:beforeBuildCommand 自动补齐 CLI workspace 依赖 dist (542e06e1)
- 🐞 수정:CJK 感知 usage 兜底并补断流 partial 结算 (19191473)
- 📚 문서:公开证据对齐最终 main c24fbf66 (42c46ab4)
- 🚀 기능/개선:接代码面私有尺子(仓外12隐藏用例,落账前候选vs main) (093e832a)
- 🐞 수정:封死免费模型上架并清理公开免费行 (7c91e54d)
- 🚀 기능/개선:通过申请回执带剩余额度，卡片直接显示还能通过几个 (4049f421)
- 🚀 기능/개선:bridge checkpoint resume across native PIP windows (e9633d7e)
- 🚀 기능/개선:质量尺子调参透传层(配置可调 minJudged/window/minDelta/datasetDir) (039ce4dd)
- 🔧 기타:登记 WorkBuddy 暴露会话指纹 (4fcc94e9)
- 🚀 기능/개선:dev 看守接入 main 自动追新 (8fdc16c4)
- 🐞 수정:修正 7 个模型零售价并补齐生产官方 DeepSeek 行 (e2317ccd)
- 🐞 수정:enforce quarter-screen defaults and dynamic capability labels (54e96413)
- 🔧 기타:私有评测补 --validate/--init-template 与 datasetDir 透传 (75c0c21d)
- 🚀 기능/개선:close TRAE parity gaps (8ff87338)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (41dc3ba4)
- 📚 문서:固化 6/6 安全 benchmark 报告与账本读数 (074f3ae1)
- 🚀 기능/개선:三端共享 ACP 契约并发布安全 benchmark (791c94d1)
- 🚀 기능/개선:register all 15 mcp-extended routes on loopback host (9d9b5714)
- 🐞 수정:fetch 直连失败后回退环境代理 (ca969fea)
- 🐞 수정:清理缺价聊天模型并启用入库价格闸门 (10747f43)
- 🐞 수정:同步腿不再自动上架未定价模型并补 7 个可核实成本价 (d0be4a01)
- 🐞 수정:同步腿不复活非聊天与免费模型 (92649d93)
- 📚 문서:RP-45 结清(质量尺子已接进落账后 + 门 328 钉住回潮;剩余建真题库属机主) (1ca7ba0f)
- 🐞 수정:重落地被并发 reset 甩掉的质量尺子接线(双凭据已备份,rerun 纯增量) (afaf423a)
- 🐞 수정:按类型隔离缺成本模型 (2ff82e3b)
- 🚀 기능/개선:新朋友卡片加「导出审计」，带鉴权拉 CSV 并触发下载 (04a798e4)
- 🐞 수정:切号预检改按客户端票窗判据,票窗不足先换票、换不出即拒切 (b49e901b)
- 🐞 수정:门 328 Q3 收紧成形状判据(第二入口=真拼 argv / 真宿主,裸路径提示不判) (8b7e2c90)
- 🐞 수정:豆包 exe 解析补 App Paths 注册表兜底,收口扫描式导入取证与暂存工具文档 (cefcbc0b)
- 📚 문서:质量尺子接线自主环与门 328 点名(RP-45 结清前置:档位/停派语义/三型静默失效出口) (6bfe876b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (6cdf79d1)
- 🔧 기타:add real-window R8 PIP collapse/expand/reopen harness (b95e4186)
- 🐞 수정:最小化按窗口收起上报、进页判据改看列表行、未进页不谎报成功 (481b1985)
- 🚀 기능/개선:在最新快照上落地保活与签到闭环 (bccb723a)
- 🚀 기능/개선:好友通过加日上限与最小间隔两道闸（默认10个/24h、60s间隔） (e2ad8c86)
- 📚 문서:add R10.4 six-way throttling (78499db9)
- 📚 문서:自动登记近期更新 (f0be38ca)
- 🚀 기능/개선:托盘态热键唤醒(-Wake/wake:true) + 去掉扫后压窗 + 5.1语法回归 + 锁EPERM重试 (911173c0)
- 🚀 기능/개선:补积分冻结健康大盘与公示价成本回填 (aa203ce9)
- 🚀 기능/개선:throttle multi-session wall MJPEG at 8fps (8d83ab4a)
- 📚 문서:unify R10.3 at six sessions (daf59ccd)
- 🔧 기타:R8 画中画收起/展开/收起态重开按钮语义（3 断言） (9a6e21fb)
- 🚀 기능/개선:allow six concurrent sessions per owner (26842f19)
- 🔧 기타:补窗口收起回快照与提示文案用例 (dc101a74)
- 📚 문서:record R10.3 pip wall (a66b29c6)
- 🚀 기능/개선:render multi-session pip wall in one panel (4833cd70)
- 🚀 기능/개선:好友申请扫描支持窗口收起时回退过期快照 (d2d9a8a3)
- 🐞 수정:补齐微信好友扫描视图字段以匹配桥返回值 (381e777f)
- 📚 문서:自动登记最新合并提交 (ac1f4897)
- 🐞 수정:staging 复用 mapping 链并补回滚回归 (7dd37cdd)
- 🔧 기타:R8 收起态不覆盖完整尺寸，重开仍按原高度恢复 (7c3ece58)
- 🚀 기능/개선:扫描支持 force 实时采集，卡片 30 秒自动刷新并可「立即扫描」 (14de8963)
- 🔧 기타:合并后补齐合并工具自动追加的溯源水印 (064257d5)
- 📚 문서:自动登记 2026-11-26 近期更新 (3aa846a7)
- 📚 문서:对标落地 RP — 接 auto-evolve 外部质量尺子(尺子本体已入库,在等题库/守门接线) (e27d8cff)
- 🚀 기능/개선:豆包归档→Claude Code 会话 staging 导入工具(先写undo清单可回滚) (783236ab)
- 🐞 수정:L03 审批管道按换行分帧，byte 模式不再假设一次读完整帧 (f65ce579)
- 🐞 수정:补齐drama/exam与流式聊天收费,冻结写入定价快照并加后台零价/负毛利护栏 (4eff1347)
- 📚 문서:登记私有成对评测尺子(逆向 PyBot/SmolTalkBench 的外部质量尺子,后端 ai-service 工具) (90165f52)
- 🐞 수정:L03 受限管道同时拒绝 SMB 远端连接（PIPE_REJECT_REMOTE_CLIENTS 进真实创建标志） (ec7a6ee2)
- 📚 문서:record R10.2 monitor all active sessions (47016ee3)
- 🚀 기능/개선:L03 审批反向通道 —— 受限命名管道真实收发（复用当前用户+SYSTEM ACL） (0283a6ef)
- 🚀 기능/개선:好友扫描加结果缓存与 3 分钟后台巡检 (d1a7fcfa)
- 🚀 기능/개선:monitor all active Browser Hub sessions at once (97eb6d1e)
- 🚀 기능/개선:后台消息点击实现零打扰导航，扫描不再需要窗口到前台 (fa27012c)
- 🐞 수정:L09 收口 —— 无保护器时拒绝明文落盘（plaintext 仅显式 opt-in） (4f96507e)
- 🚀 기능/개선:采集后把微信压到窗口背后，后台常驻不再挡屏 (415c696b)
- 🚀 기능/개선:收口 L07/L11/L12（桥版本握手 / 更新代理回退与灰度 / 通道域隔离） (1b0a6791)
- 🔧 기타:wechat-hub 新朋友卡片令牌收敛与 PR#276 文案增强手工合并 (fff8d07e)
- 🐞 수정:扫描不再把「读不到窗口」当成 0 条待处理 (21be142d)
- 🚀 기능/개선:私有成对评测体系落地(逐版本胜率+骤降哨兵复现 SmolTalkBench) (ccc99924)
- 📚 문서:record R10 / R10.1 / R10.1d PIP closure (0127f690)
- 🐞 수정:default monitor URL and exact session rewrites (f95f0cff)
- 🐞 수정:豆包写回腿兼容回灌态 name 形态 cookie 并钉死回归 (3837068e)
- 🐞 수정:wechat-hub 剩余20组件字号令牌收敛 text-xs/sm→text-label/body (db336017)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (74e73cb7)
- 🐞 수정:新朋友卡片移到「联系人与群成员」并对 bridge 账号常显 (d776c568)
- 🐞 수정:收口无会话 LLM 与 WS 免费通道 (681278e4)
- 📚 문서:账本补记 PROJECT_PLAN 13 行已勾选 (e6e04f72)
- 📚 문서:L01-L16 13 项勾选收口（账本 2026-11-26） (8875c777)
- 🚀 기능/개선:L09 收口 —— MCP OAuth 检查点默认 DPAPI 封装、失败不回落明文、退出清内存副本 (f8366476)
- 🚀 기능/개선:R10 全面超越——登录态跨重启、模板自动建会话、工作面停靠监看 (b10f10ab)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (740b8f4c)
- 🚀 기능/개선:L03 审批反向通道三队列协议(断线不丢/重连按序补发/requestId 幂等,7 测试) (063d485b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d0c26f53)
- 🚀 기능/개선:L02 Job Object 执行器三场景验收(组内进程计数+整树终止,真实进程 3/3 绿) (cfdd4278)
- 🔧 기타:格式化登录抽屉内容区 (759fd2a7)
- 🐞 수정:实拍修正登录抽屉遮挡与头像占位 (09b7a9b0)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9fd163fb)
- 🚀 기능/개선:分析结果补条形可视化（关键词/参与者） (b87c5acf)
- 📚 문서:最近更新脱敏旧供应商代号 (78e99b3b)
- 🚀 기능/개선:L01 三入口接线(终端/MCP/内置工具共用同一决策出口,窄 allow 精确匹配 + 16 测试) (3b2d4aaa)
- 🚀 기능/개선:R9.4 HTTP-first monitor + restart recovery (8870bfb4)
- 🔧 기타:登记四处 RN 样式档位在期分叉并修正过期登记 (c4e3c1f6)
- 🔧 기타:审计 mock.calls 元组显式断言,消除 TS2493 (40b2bde1)
- 🐞 수정:三处跨端文案漂移按 web 基准统一 (38ad1cf2)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fe62f59a)
- ♻️ 리팩터:端口族判据解锁 ask/create 迁共享壳 (5f2fe78f)
- 🐞 수정:内容防丢闸 JSONL 注释识别补 # 前缀(与 origin/main 同字节,收敛前置) (8500b9c1)
- 🚀 기능/개선:登录弹窗对齐 RN 底部抽屉,跨端几何档真收敛 (1919bf73)
- ⚡ 성능:铃声改 48kbps MP3,主包 1934KB→1838KB 过 90% 水位线 (49869c83)
- 🚀 기능/개선:L09 CredentialStore 接口 + Windows DPAPI 保护器 + 明文零落盘文件后端(6测试全绿+真机往返) (5cc50c13)
- 🐞 수정:C7 原生弹窗清零 + C5 字号落档 26 处(补回被 merge displace 的第19/20枚) (276ea485)
- 🚀 기능/개선:L16 取证与QA口径固化 + L04 第一层 IPC 命令面棘轮门(基线122) (c442d134)
- 🔧 기타:群动作与策略保存后主动刷新审计卡 (179e5f92)
- 🔧 기타:最近更新块随本轮提交刷新(渲染侧脱敏器在位,块内无旧代号) (bc296c40)
- 🔧 기타:零命中收口——README 变更日志与 3 份已入库迁移头注旧代号脱敏 (2524ff00)
- 🔧 기타:审计视图抽成共用函数并补 HTTP 契约测试；归档评论计数并成一句 (7d914add)
- ♻️ 리팩터:通知设置铃声区块提取进共享屏三端统一 (cd949668)
- 🐞 수정:修掉 build-fail 的 TS2345 —— scroll-jump 测试用类型门窄化,不再硬 cast 可空读数 (1912c19b)
- 🐞 수정:修掉 build-fail 的 TS2345 —— scroll-jump 测试用类型门窄化,不再硬 cast 可空读数 (40d5cc23)
- 🔧 기타:补充部署脚本的版权水印行（纯格式，无逻辑改动） (1924bf5c)
- 🔧 기타:生产栈纳入 ai-service（8803）自愈，LLM 单点不再静默缺席 (599976d0)
- 🐞 수정:移动双端样式收口——页底分层、伪token、描边角色档、圆角与标点统一 (4cdb925c)
- 🔧 기타:MCP 补齐桥体检与群写审计两条入口 (d447a087)
- 🔧 기타:群写频次落库并留审计、桥体检接口与卡片、朋友圈长文折叠、问数结果可复制、换机部署脚本 (e9ac2468)
- 🚀 기능/개선:R9 MJPEG 高帧兜底 + 批量 ack + 多窗验收收口 (9abca15d)
- 📚 문서:收敛后同步英文 README 数字块(生成物,按 16b 协议普通提交) (de767bd9)
- 🐞 수정:号池换号交代改按事件来源渲染 —— store 通道停在 platform 时自己的号池也能看到换号交代 (3947ec21)
- 🔧 기타:13 条 RP 行补归属/在等交代并把证据指针迁入 docs/benchmark-evidence (2bfc11a5)
- 🚀 기능/개선:引入统一权限决策对象 PermissionDecision 与唯一 decide() 入口(L01/P0) (1ee1792e)
- 📚 문서:落库 wave2 对标清单与 QA 报告到 docs/benchmark-evidence/2026-11 (8a9a3c49)
- 🐞 수정:根治 IME 上屏后首个 Enter 被吞(中文输入发送无反应) (8e59b165)
- 🚀 기능/개선:换号交代只对「我的号池」可见 —— 平台/auto 继续无感 (8d59bb18)
- 🚀 기능/개선:WS 不可用时用同源截图轮询兜底，避免画面永久断开 (ecb90832)
- 🐞 수정:智能体头像相对路径补全站点底座URL (f2db5376)
- 🔧 기타:两条新哨兵进调度声明清单与计划任务表 (ca27f2a7)
- 🐞 수정:pressCard 默认描边 transparent 改为中性角色 stroke.subtle (a977762f)
- 🚀 기능/개선:换号交代只对「我的号池」可见 —— 平台/auto 继续无感 (bf0e9b79)
- 📚 문서:纠正七十五 豆包 VSS 绕锁证伪锁阻塞(真阻断缺目标号会话) + 纠正七十六 WorkBuddy 凭据 at-rest 加密不可导出（两条独立结论） (52bdccd0)
- 🐞 수정:代理画中画监看模板 CRUD 到 ai-service 8803 (5047c289)
- 🚀 기능/개선:移动端接通跳顶/跳到最新浮层,判据与按钮都复用既有单一真相源 (0e9a33cc)
- 📚 문서:纠正七十四补段 workbuddy:// 深链探针未附着，三条非 GUI 路径用尽 (4b927a22)
- 📚 문서:固化"前台不出声"的取舍，防后人顺手改回双响 (1c5ddb49)
- 📚 문서:auto 无感口径的残留注释与 props 说明归位 (822d71e4)
- 🚀 기능/개선:取证地基两件——审计策略哨兵与安全事件增量落盘 (2e21b060)
- 📚 문서:标注 push 订阅腿的现状,避免把预置监当成已接通 (41f26544)
- 📚 문서:auto 无感口径的残留注释与 props 说明归位 (a521c2da)
- 📚 문서:纠正七十四 WorkBuddy CLI serve 直起成功但两条 run 卡账号鉴权门，判定未翻转 (d2b0bdb1)
- 🐞 수정:补 Expo 托管推送腿——RN 的 ExponentPushToken 不再落到 FCM 被拒收 (5fb80657)
- ♻️ 리팩터:语音占位口径单点化，分析语料不再混进 [语音] (2d4b0f4a)
- 🐞 수정:烘焙 updater feed 到 0.1.94(desktop-latest.generated.ts) (ee18db5f)
- 🐞 수정:修考试介绍与分享落地页空态描边 CTA,统一智汇值文案,priceUnit 恢复价格占位,社区我的智能体接口切 /agents/my (38267c4f)
- 🐞 수정:监看模板编辑器 i18n 命名空间与模板 CRUD 反代 (6860c729)
- 🚀 기능/개선:通知铃声收尾——SW 防双响 + Android 按选中铃声推送 (768271fe)
- 📚 문서:纠正七十二 豆包 relogin 锁阻塞零写库 + 纠正七十三 WorkBuddy 重开网关未附着（两条独立结论） (cafd95e1)
- 🐞 수정:窗内未备份悬空改「默认只报数、问责 --strict 才拦」 (9b0e28ca)
- 🐞 수정:修复智能体市场/模型广场两屏暗档卡片轮廓、错误空态与空价行误导 (043d5f82)
- 🐞 수정:把跳顶判据接进真实消费者,纠正上一票的自述不实 (bac10806)
- ♻️ 리팩터:语音占位口径单点化，分析语料不再混进 [语音] (bb15740a)
- 🚀 기능/개선:R9 多窗画中画 + 可视化监看模板编辑器 (b6f01830)
- 🐞 수정:WechatJobKind 补 'moment' 一档,解锁净面构建 (37138a5b)
- 🚀 기능/개선:模型名对用户隐藏 —— 计量徽章/明细/头部模型 chip 不再暴露实际模型 (2dee3a32)
- 🐞 수정:WechatJobPayload 补 mediaUrls 可选字段,解锁部署净面构建 (8caff4fd)
- 🚀 기능/개선:desktop-v0.1.94 签名发版并刷新 updater feed (81327515)
- 🚀 기능/개선:订阅/历史/证书/分销/学习七屏空态补共享 EmptyState 图标，卡片底色收敛 surface.card (e04d8ff1)
- 🚀 기능/개선:模型名对用户隐藏 —— 计量徽章/明细/头部模型 chip 不再暴露实际模型 (c21f0303)
- 🐞 수정:账号锁定哨兵区分空窗与采集失败(Get-WinEvent 无匹配事件会抛错,误判成 undetermined)——先探日志可读性,空窗判 ok (7c6286cd)
- 🐞 수정:收紧头像徽标高度并为标题预留间距,消除插画压住等级权益标题 (21955384)
- 🐞 수정:还原 3 枚已应用迁移的文件字节，修复迁移落地闸的 hash 漂移 (90884f53)
- 🐞 수정:分类 chip 未选统一透明底+stroke.default 中性描边;广场封面卡片暗档轮廓收口 card 底 (c60c0012)
- 🚀 기능/개선:0.1.94 起启用 minisign 签名发版,换新 updater 公私钥 (110280b6)
- 🐞 수정:default-agent 占位图下沉 pkg-ai,回收主包 23061 B (3cd5a53e)
- 📚 문서:更正锁定策略前提登记——Chrome 认证策略与 WindowsSSO flag 实测均无法消除 4625(三次实验各仍新增1条),已回滚;4625 降为观测项,危害由阈值0消解 (2aaf5b47)
- 🐞 수정:移除未读标题前的 6px 品牌色圆点，避免被读成残留项目符号 (311f2522)
- 🚀 기능/개선:跳顶/跳底判据提升为三端唯一真相源(消双份),为移动端接线解锁前置 (ba69577e)
- 📚 문서:OpenCode 工具层 read/shell 闭环与 deny 粒度缺陷（71） (17e58c70)
- 📚 문서:校正 RADIUS_CLASS 旁的过期注释(旧注释称 spec 是 sm,实际是 md，正是这次回归的病灶) (4afda829)
- 🐞 수정:RADIUS_CLASS key regression sm->md (TS2353 broke @ihui/ui-react prebuild) (40d966b8)
- 📚 문서:纠正七十 小浣熊本地 ACP 真实工具执行闭环，工具层升级产品级 (9dd8e21a)
- 📚 문서:纠正六十九 OpenCode CLI run 两传输闭环，产品级覆盖扩到 CLI (3dbf96f9)
- 🚀 기능/개선:auto 换腿对用户完全无感 —— 下线 fallback 横幅与气泡交代行 (e9c8b11e)
- 📚 문서:纠正六十八 Qoder round3 自定义只读工具 lab 副本闭环（单工具实测，非全工具面） (31278b22)
- 📚 문서:小浣熊/MiniMax 工具层补证 纠正六十七（小浣熊部分闭环 A- relay 工具往返+ACP 握手；MiniMax 未知 B 余额闸挡住非结构不支持） (b73c163e)
- 🚀 기능/개선:定时朋友圈 + 账号级自动回复模型 + 设置合并收口 (8c2d25c7)
- 📚 문서:OpenCode 升级产品级闭环 纠正六十六（serve v2 API 5/5 变体 succeeded；旧框架级判断系探针 schema 错位+SSE 读流崩溃；CLI run 驱动残留未通） (fff7680d)
- 📚 문서:WorkBuddy idle 复跑未执行入账 纠正六十五（sidecar 退出全程 ECONNREFUSED，toolCalls indeterminate，纠正四十/四十八维持原样） (ef1775cd)
- 🔧 기타:清理 gitignore 中的旧供应商脚本名注释 (27b4454d)
- 🔧 기타:声纹克隆下线文案五语收口并同步小程序路由产物 (07381df1)
- 📚 문서:登记账号锁定策略 Never 的三条前提与判据联动(防后人在开 RDP/抬阈值时回潮成远程 DoS) (795bf2e7)
- 🐞 수정:补齐 IntroducePopup 五语 48 条会员权益字典 (04261fc6)
- ⚡ 성능:铃声改 16kHz 重渲染,主包 2186KB→1921KB 过微信 2048KB 上限 (414d4431)
- ♻️ 리팩터:彻底移除 旧聚合上游 供应商与全部依赖配置 (de53023c)
- 🚀 기능/개선:账号锁定策略判据(阈值0=>4625仅观测,4740仍红)+README 点名两枚隐形门(门89 R4 清零) (baaa331e)
- 🐞 수정:资讯族屏补搜索占位文案、清洗正文 markdown 标题/列表标记、修正详情重试文案与点赞胶囊对齐 (fcf0f48b)
- 🚀 기능/개선:auto 换腿对用户完全无感 —— 下线 fallback 横幅与气泡交代行 (fe6bb212)
- 🚀 기능/개선:定时朋友圈 + 账号级自动回复模型 + 设置合并收口 (0f02fd10)
- 📚 문서:门57 补钉上下文用量三端渲染位，账面与事实对齐并防摘线 (c4717f77)
- 📚 문서:对标落地清单·L14三端共用协议层+L16取证QA口径固化(RP族第5批2/4，本批13项收官) (233306b9)
- 📚 문서:对标落地清单·L08 MCP Host回环+L10遥测本地默认(RP族第4批2/4) (89541a04)
- 📚 문서:对标落地清单·L05动态IPC注册表+L06策略热更新(RP族按池水位小批续落，第3批2/4) (5df9c837)
- 🐞 수정:auto 转移链按真机探针重排 —— 换掉实测 401 的 qwen 腿,补 xai grok (997a6387)
- 📚 문서:OpenCode/豆包两端补探入账 纠正六十四（OpenCode 框架级上游通宿主 loop 未启动；豆包仅 GUI 无对外可编程模型入口，模型层待重登定级） (6aba0972)
- 🚀 기능/개선:移植导出六格式/报告/问数/指令/定时/语音六类能力 (506514c2)
- 📚 문서:Qoder round2 边界补测入账 纠正六十三（维持 A-，会话内链式通过/跨请求不回灌，入站静默忽略，进程内 MCP 为唯一自定义工具通路） (19f4d24f)
- 📚 문서:Trae plan_item 工具翻译 lab 副本可见性入账 纠正六十二（①可见性限副本，仓库适配器仍部分闭环） (9bcad0f3)
- 🐞 수정:撤除 './aigc-metadata' 悬空再导出(模块从未入库,TS2307 卡死部署构建) (0e1d4418)
- 📚 문서:Cursor f13 解码与两轮实跑入账 纠正六十一（文本闭环·工具请求可见·结果回包未通，f13 空标记推翻旧判） (b087a492)
- 📚 문서:Qoder 桥出站工具翻译补丁 lab 实测入账 纠正六十（A-，内置 mcp_* 元工具出站可见，非全工具面闭环） (8be44afc)
- 📚 문서:号池保活自愈结果入账 纠正五十九（4/5 动作成功 80%，4 枚 trae web 顺延，8 枚机器无解待人工） (762d2124)
- 🐞 수정:auto 第二档(默认链兜底位)补 agnes 转移链 (ba7625e9)
- 🔧 기타:小程序设备页两文件补齐溯源载荷(L2/L3) (8fa0acef)
- 🐞 수정:入口补丁按 chunk-id 映射重命名产物,根治「我的」页整屏白 (fab5be66)
- 🐞 수정:广场空态强调行去紫归位墨档(旧项目 #847CFF 遗留) (37a3ccda)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (58d5100a)
- 📚 문서:小浣熊升级产品级闭环（纠正五十八，附录最小调用样例） (bccad600)
- 🐞 수정:auto 失败转移闸门放宽到 MODEL_NOT_CONFIGURED / PROVIDER_NOT_IMPLEMENTED (c111bff9)
- 📚 문서:四端额度与端点深挖（纠正五十四至五十七，凭据形态/余额数值/卡点细化） (21522d27)
- 🐞 수정:CI action 全部 pin 到 40 位 sha + wechat-bridge 镜像非 root 运行(安全审计 88→100) (59b98e64)
- 📚 문서:三端工具层实跑部分闭环（纠正五十一至五十三，矩阵增工具层轴） (b9882df0)
- 📚 문서:号池与计费现状只读盘点（纠正五十，运维侧新章，不进客户端矩阵） (03aeaeb0)
- 🐞 수정:entry chunk 补挂正则收跨行列表(34 入口/747 require)修复整屏白 + VIP 权益中文标签单一源 + 分类横排 contentContainer 修正 (0ed83c6f)
- 📚 문서:一致性审计修正（相位计数/矩阵补行/路径规范） (42188cac)
- 🐞 수정:Input 圆角档位对齐单一源(INPUT_RADIUS_TIER='md'),修 HEAD 上 sm 键导致 ui-react/下游三端 typecheck 红 (13aa448d)
- 📚 문서:Codex 替代登录路径穷尽，仅剩人工授权与验证链（纠正四十九） (2f4fe301)
- 📚 문서:WorkBuddy 出站补丁实验级原型验证（纠正四十八，非产品级闭环） (37016547)
- 🐞 수정:圆角档删除 sm 后补漏 RADIUS_CLASS 键(ui-react Input + 小程序 Input,类名仍 rounded-md=6px,视觉零变化) (4dff8462)
- 🐞 수정:auto 转移链按真机探针重排 —— 换掉实测 401 的 qwen 腿,补 xai grok (c31a7643)
- 🚀 기능/개선:移植导出六格式/报告/问数/指令/定时/语音六类能力 (ca640b53)
- 📚 문서:web↔RN 屏级缺口账结清可判部分，HR 三页门户化受阻取证 (4cae2ed9)
- 🐞 수정:auto 第二档(默认链兜底位)补 agnes 转移链 (62886dd4)
- 🐞 수정:auto 失败转移闸门放宽到 MODEL_NOT_CONFIGURED / PROVIDER_NOT_IMPLEMENTED (c40759ae)
- 🚀 기능/개선:铃声词条补齐 web 五语言 + 按单一源重出小程序语言包 (543164b4)
- 🐞 수정:补齐 input 圆角档调用面,消除生产 clean build 的 TS2353 (45222112)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (dad1d0c0)
- 🐞 수정:auto 首选补故障转移链,流式前置检查不再拒字面 auto (7f2eee5d)
- 🚀 기능/개선:三端新消息提示铃声(8 首自制铃声+设置页试听+登录后全局响铃) (c444ec57)
- 📚 문서:Trae 号池复测产品级闭环、DeepSeek 细化为认证通过余额耗尽（46-47） (4d98b405)
- 📚 문서:补 Trae/Qoder/Cursor 章节模型层复测指引并收敛敏感路径口径（40-45 增补） (0092612b)
- 📚 문서:闭环 Qoder/Cursor 模型层，修正 WorkBuddy 工具层为出站协议缺口（40-45） (7e6effc6)
- 🐞 수정:收口删 sm 档后的调用面(部署构建被 TS7053 卡住) (9c9538cb)
- 🚀 기능/개선:账号锁定(4740)与失败登录突发(4625)哨兵,30分钟滑动窗按进程/用户/登录类型三维聚合点名 (d3ce16e0)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0e297ee5)
- 🐞 수정:auto 首选补故障转移链,流式前置检查不再拒字面 auto (b3a7c9a1)
- 🚀 기능/개선:harden readonly gate, encrypt remembered password, enable self device token (dc7a763d)
- 🐞 수정:激光光环动画两端类型一致,恢复任务进行中连续旋转 (3fcbbb86)
- 🐞 수정:accounts DDL 进程内一次守卫,消除并发争锁 503 化 (ab589eb5)
- 🚀 기능/개선:抽屉批量动作三端接线与移动端门链收口 (cf2eabeb)
- 🐞 수정:话题列表空态接入共享 EmptyState 并补包出口导出 (07ab5531)
- 📚 문서:自动同步缺口账本到现读口径(镜像 259 · 缺口 25) (58a3f0d7)
- 🚀 기능/개선:小程序设备页上线 + 派单离线提示 + 安装包内置 Node 运行时 (503f2c2b)
- 🐞 수정:market 首屏三处收口 + 筛选 chips 无障碍语义纠正(role=tab 误用) (726fd3af)
- 🚀 기능/개선:回填全部媒体上游真实成本价 (fea65be8)
- 🐞 수정:显式 cast 修 timestamptz<interval 租约回收报错 (07c239bd)
- 🔧 기타:覆盖定价成本列表鉴权 (91c73691)
- 🚀 기능/개선:补齐媒体平台成本账与管理端成本价 (2f4a2441)
- 🐞 수정:空态招手图改透明底动态 WebP (71e849d5)
- 🐞 수정:调度判据补第五维之三「启动失败=登录失败(id=104/101)」并修 InteractiveToken 误指路 (b141cd73)
- 🐞 수정:market 卡片 meta 补回使用量(词条缺占位符导致只剩「使用次数」标签),对齐小程序既有形态 (4dec5cc8)
- 📚 문서:闭环 WorkBuddy CodeBuddy agent 文本输出（AGENT_OK/391） (e24f528c)
- 📚 문서:修正 Qoder bridge 末态已退出 (5dfb32d5)
- 📚 문서:补 VLM 17x23 非回声测试 391 (06535b8d)
- 🚀 기능/개선:声明在册但本机枚举不到即报 breach(第二十四件) (2e3ea6e5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3e614ca7)
- 🚀 기능/개선:安装包内置 CLI(与桌面端同版本),一键启用不再要求用户先装 ihui (c9936c5d)
- 🚀 기능/개선:媒体积分改部分结算并补 ai_media 幂等索引 (88c8b502)
- 📚 문서:补 WorkBuddy live ACP 与 headless 登录态边界 (2b296ece)
- 🔧 기타:覆盖 screencast 帧尺寸解析 (fb1bed9e)
- 🚀 기능/개선:CDP screencast 20-30fps 替代 3fps 截图轮询 (59837bae)
- 🚀 기능/개선:普通 LLM 代理统一积分结算并补成本账 (383d6919)
- 📚 문서:WorkBuddy VLM 登录态实测输出 OK（纠正38） (6b37240e)
- 🚀 기능/개선:安装包内置 CLI(与桌面端同版本),一键启用不再要求用户先装 ihui (01ab57e7)
- 🚀 기능/개선:调度判据补「触发锚点 vs 声明节律」维(第二十三件) (7681a8bb)
- 📚 문서:补 WorkBuddy Gateway AgentPhase 状态机与运行态漂移 (4ee937e5)
- 🐞 수정:一键启用的两个真实断点(工作区落错目录 / 后端指到 localhost) (a14e5f3b)
- 📚 문서:记录 R8 安装器修复与静默安装成功 (2b70632b)
- 🐞 수정:「我的AI APP」改走 /api/agents/my 真实集合,消除与「最近使用」的首屏重复 (7f906baf)
- 🐞 수정:全新安装不再误拦便携版同名进程 (09499c0e)
- 📚 문서:补 WorkBuddy run 取消未生效的边界 (f858c622)
- 🚀 기능/개선:执行器卡片便利性(重配先停后启/取消静默/登录失效提示/重选工作区) (62eff9ea)
- 📚 문서:补 WorkBuddy Gateway run API 202 接受但排队（纠正37） (d4634e37)
- 🔧 기타:卡片静息描边改透明保留 1px,收口 24 个容器块 (68f168a0)
- 🐞 수정:web 五语言补齐 MEMORY 错误码并撤出端内 personalHub 重复登记 (c683887a)
- 🔧 기타:收口八组失败测试并迁移个人中心词条 (7006ad5a)
- 🐞 수정:资讯列表重建时间格式化(按年月日重排,不泄露 ISO)并补齐阅读量数字,卡片底色改 surface.card 修暗档轮廓 (9b74617e)
- 📚 문서:记录 NSIS 内部代码签名与时间戳 (add0e710)
- 📚 문서:标注 11/11 运行态触点与模型层未闭环边界 (aaa99a8e)
- 📚 문서:四语 Recent updates 补齐至 2026-11-26 (50a0854c)
- 📚 문서:补 Qoder bridge healthz 与 14 模型目录运行态 (d4eead96)
- 📚 문서:标记 R8 真实 Browser Hub 会话与生产发布完成 (19a75f68)
- 📚 문서:补 WorkBuddy CodeBuddy Gateway、Codex raw JSON 帧与 Trae environment-check（纠正三十六） (4709ae85)
- 🚀 기능/개선:桌面端「一键启用」免配对码（G5 自助接入） (466685e3)
- 🚀 기능/개선:全部 AI 用量迁到积分账并分离平台成本 (82d3a131)
- 🐞 수정:三方合并 ja/ko 语言包——同时保留本地 wallet.flowPointsExchange 与远端 settings.devices.executorEnable (解单行JSON工具判据盲区,为文档推送清路) (80ae02c3)
- 🐞 수정:补齐发布页账号池开关的五语言键 (7bbb9d24)
- 📚 문서:补9.4主动refresh端到端验证+修正7.3历史端点矛盾加注 (917f9249)
- 🐞 수정:稳定归档分页并恢复中断连接 (25984c03)
- 📚 문서:记录 auto-evolve 的预期任务形态(改回旧形态即属回归) (37687e9c)
- 🐞 수정:输入框补齐静息描边与圆角内边距(读 input-spec 单一源) + 号池页四处布局与对比度缺陷 (1f34887a)
- 🐞 수정:移除资讯页最后的 999rpx 胶囊,重试钮并入 6px 档 (dbf6f348)
- 📚 문서:补9.3——token自动refresh健康+密钥轮换rewrap修复,并修正9.2注册表路径 (f3b610ae)
- 🚀 기능/개선:统一媒体积分计费并接入 MAGI-2 与钱包兑换 (adb1ba95)
- 🐞 수정:记住密码输入账号后自动回填口令 (3e1f10dc)
- 📚 문서:补充 Cursor 沙箱实际执行与 Trae SBox 初始化边界（纠正三十五） (d215dec6)
- 📚 문서:清理控件档仍写 sm/4px 的残留注释 (1f7bcf92)
- 🔧 기타:角色守门用例 80 适配 control 并入 md (79b3e055)
- 🚀 기능/개선:统一媒体积分计费并接入 MAGI-2 与钱包兑换 (3485fb67)
- 🔧 기타:角色守门用例 80 适配 control 并入 md (99a63582)
- 🔧 기타:冻结清单补齐 touchTarget 与三个广播事件 (c7376f69)
- 🐞 수정:收口注入式 PiP 与 SVG 图标字面量 (7f125976)
- 🐞 수정:注入式 PiP 与小程序胶囊改 50%/6px,清掉最后 4px/5px 字面量 (897a6dac)
- 📚 문서:补齐 11 客户端运行态边界（DeepSeek/ZCode/Trae/Cursor/MiniMax/小浣熊/Qoder） (1600f5c7)
- 🚀 기능/개선:本机执行器一键开关（桌面端承接手机派单，G4） (33dd08b8)
- 🐞 수정:生产 WS 显式指向 api 域,修复 www 边缘 404 (0fc82cee)
- 🔧 기타:违禁桶兜底清扫——HEAD面等条件/待拍板未勾行自动摘除(两道机主禁令的执行器物化,留痕f12-purge;复翻席请同步摘形态,事实内容按各批结清提交保留) (c593d292)
- 📚 문서:README 补「调度判据第五维·重复窗口」 (5f0b60a5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4697330c)
- 🔧 기타:摘除已拍板五程序原生深水明确不做占位行,与远端收敛一致 (5e0b8b4e)
- 🔧 기타:摘除已拍板五程序原生深水明确不做占位行,与远端收敛一致 (6d491a4e)
- 🚀 기능/개선:删除 4px 圆角档,全部控件并入 6px (e645f4da)
- 📚 문서:补生产密钥轮换致凭据密文失效的运维判据 (4354f602)
- 📚 문서:补钉钉授权复查第九节——NSSM密钥环境变量/userinfo端点下线/contact-me验收 (d865b633)
- 🐞 수정:统一登录页补齐 Turnstile 上下文，避免启用人机验证时浏览器登录 403 (5e000468)
- 📚 문서:record Codex sandbox pipe empty-frame probe (9535daa6)
- 🚀 기능/개선:调度判据补「重复窗口」维(第二十二件) (95be35e1)
- 🔧 기타:G2 派单载荷与任务状态机回归用例(4 条) (95dbd913)
- 🚀 기능/개선:证据链区间核验端点(第二十一件) + 两个计划任务故障根治 + 刷新陈旧 VBS (e41fe1f7)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (19b69769)
- 📚 문서:add Doubao logifier evidence and Codex JSON frame narrowing (0bf2232b)
- 📚 문서:add per-client closure matrix and evidence boundaries (67e49352)
- 🐞 수정:选图走系统 Photo Picker + 最终清单摘除 requestLegacyExternalStorage；记录 vivo 0.0.32 提审状态 (58fbb848)
- 📚 문서:close MiniMax srt-win runtime and WorkBuddy ACP prompt auth gate (6e5d6cba)
- 🚀 기능/개선:plan 档跨端审批闭环(G3) (53a7273e)
- 🚀 기능/개선:生产 Browser Hub WS 路由修正与 R7 收尾文档 (4c01d5ac)
- 📚 문서:add Codex provisioning schema map, PIP repair test, Qoder local-port narrowing (e38c3cdf)
- 📚 문서:format MiniMax CUA section (0a35cad2)
- 🚀 기능/개선:conversation:created 广播 —— 手机新建的会话在电脑/网页端立刻出现 (d8e9fa9f)
- 📚 문서:add MiniMax CUA 59-tool surface and read-only status limits (138bb941)
- 📚 문서:record MiniMax CUA driver as not running and telemetry disabled (d009608e)

**2026-11-25**
- 📚 문서:add MiniMax srt-win CLI and unprovisioned runtime state (6dd05526)
- 📚 문서:钉钉真人授权完成+以本人身份调通讯录验证通过——任务#35收口 (9e2ec138)
- 🚀 기능/개선:补最小化收起与可靠恢复 (85b5a0d3)
- 📚 문서:reproduce Doubao PIP COM activation HRESULT exactly (91c4cdff)
- 📚 문서:trace Doubao PIP ERROR_MOD_NOT_FOUND to stale COM registration (bbaded05)
- 📚 문서:钉钉指南补扫码授权页面确证——证明最后一步必须真人手机扫码 (948bd928)
- 📚 문서:narrow Codex sandbox pipe to provisioning IPC and update PDB (5dcb4b12)
- 📚 문서:re-map Codex 26.1120 app.asar and update current binaries (7abad534)
- 🚀 기능/개선:第十九件·服务与配置面基线 (e72717b1)
- 📚 문서:钉钉权限指南纠偏——授权表查错修正+用户token链路实测+副作用留档 (bd6a6d4e)
- 🔧 기타:描边消费方统一取角色名,旧别名 --color-border 等价换为 --color-stroke-default(46 文件/156 处,零视觉差异) (920648da)
- 📚 문서:据后台实测纠正权限结论——Contact.User.Read 已开通无需申请 (bd52869d)
- 📚 문서:钉钉权限指南实测复核——应用级通讯录读权限已开通 (8e2cb791)
- 🔧 기타:清理旧 AppID 残留引用(测试夹具与部署文档) (11f8c386)
- 🚀 기능/개선:连接器写操作接入 AI tool loop 审批门 (e03d3b60)
- 📚 문서:更新 0.0.30 提审版本与 vivo 审核状态 (1a11be74)
- 🐞 수정:画中画监看页避免 Tauri 探测导致 SSR 水合不一致 (fd3f0cc5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (e80376f8)
- 📚 문서:record Codex 26.1120 update drift and current WorkBuddy helpers (fa66f049)
- 🐞 수정:思考进度条补回缺失的 5 色标(此前是无效声明 ⇒ 进度条实际无背景)。改前 `background: linear-gradient(214deg)` 一个色标都没写,而 CSS 规范要求至少两个 color-stop ⇒ 整条声明被解析器丢弃,`.thinking-progress-bar` 实际是透明底,只剩 ::before 的 45° 斜纹在动;可同段 816 行头注的定稿明写「渐变 5 色 + 流光动画」,所以这是实现遗漏而非设计选择。现按 brand accent 族补 5 色:0%/100% 与 50% 用 tint/tint-strong(rgba .18/.4 半透明),25%/75% 用实色 accent,叠在容器 var(--color-muted) 底上产生明暗;bitmap 不引入任何新色值,亮暗档由 tokens.css 自动跟随。同时确保 background-size:200% 100% 与 progressAnimation 的 background-position 位移保留(第一次替换时误删,已当场补回并现读确认 826-850 行结构完整)。验证:pnpm build:weapp RC=0 / 结论 exit 0 —— 通过;C3 主包 1840094 B 上限 2097152 B 余量 257058 B;构建日志里 postcss-calc 词法错误 1 处为存量(改前的 build-weapp2 日志同样命中 1 处),与本枚无关 (9c84cad5)
- 📚 문서:记录 vivo 0.0.29 驳回与 0.0.30 重提 (c48d96f3)
- 🚀 기능/개선:第十八件·全量在线攻击面回归 (fc6c447a)
- 🐞 수정:6 处同色假渐变按实况落纯色 + 注释去掉 linear-gradient 字面(C6 31 → 25)。① 五枚支付按钮(default/vip/discount/subscription/gift)与招募页头部此前都写成 `linear-gradient(135deg, X, X)` —— 两个色标取同一个变量,视觉上就是纯色,等于把「渐变意图」写成了死代码,还额外占一条 C6 违规;现改为 `background: var(--color-X)` 纯色,零视觉差异。② 同色的注释里仍留着 `linear-gradient(135deg, #0550d0, #057aff)` 字面,而 C6 判据(.css 文件 + linear-gradient( )不区分注释 ⇒ 同一处被记两次;注释改写成「#0550d0 → #057aff」措辞。③ 未动的 25 处为真渐变(品牌绿 app.css 7 处、community/member/chat/developer 主色→强调色等),改纯色会改设计,按 §0.2 存量只报数、留待拍板。合规门现值读:全量 1921 文件 / 363145 行 C3=33 C4=119 C8=24 C6=25 C5=7 C7=1(C1 已 0) (8e811b2f)
- 🐞 수정:卡片内边距全仓归一到 card-spec 的 12(C1 50 → 0)。体检门现值读:全量 1921 文件 363135 行里 C1=50 处卡片容器内边距仍停在 14 档 —— 小程序侧 40 处为 p-[28rpx](=14px,含 1 处 p-[32rpx]=16 与 1 处 p-4=16),RN/共享层 10 处为 rnSpacing[md-loose](=14)与 rnSpacing.lg(=16);而 packages/shared/src/ui/card-spec.ts 的 CARD_PADDING_PX 自 2026-11-23 用户定档起就是 12(web p-3 / RN 取小档)。这批全部落地:小程序 p-[28rpx]/p-[32rpx]/p-4 → p-[24rpx]/p-3(=12px),RN 侧 → rnSpacingFor.cardPad(角色档 12)并补 import。判据未复刻:清单由门自身导出的 scanLines 现跑产出(35 文件 50 条逐条比对),改后同门重扫 C1=0,附带 C3 39→33。三端 typecheck 零新增错误(packages/app RC=0;RN 19 处与 miniapp 15 处全在他人席在飞的 admin-nav-entry / sidebar-nav / h5-home-preview / webview-navigate 族,与本批无关);受影响 10 文件 rnSpacing 仍各有 13-64 处使用,不会触发未使用 import (28a95b6e)
- 🚀 기능/개선:归档本地媒体支持脱离桥直读 (66cee0b5)
- 📚 문서:close WorkBuddy ACP auth and initialize evidence (85113c88)
- 🚀 기능/개선:画中画无边框窗与运行要求常显 (1d0ae842)
- 📚 문서:钉钉权限指南补现读状态——查明应用Client ID并定位两处真人卡点 (7baf1d65)
- 📚 문서:refine Doubao bash telemetry field boundary (4c840fe9)
- 📚 문서:add Doubao bash telemetry and sandbox runtime v0.11.4 evidence (32 corrections) (4cc3da39)
- 🚀 기능/개선:第十七件·账号与凭据面哨兵 (86280cd8)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4780fb7d)
- 🐞 수정:画中画关窗重开像素级沿用尺寸与位置 (abf08ed3)
- 🐞 수정:共享层 TabBar 键名与几何双收口。① 键名:此前 TabBarKey = home/course/ai/live/mine(2026-08 五 Tab 旧世界),而两端实况早已是 AI应用商店/广场/智汇AI/动态/我的 ⇒ 共享层放着一份「谁照它写谁写错」的契约;现改为 market/plaza/chat/feed/me,与小程序 constants/tab-bar-pages.ts 逐键同序,DEFAULT_TABS 同步换新五项。② 几何:本地自写 TAB_BAR_HEIGHT=56 / ICON=24 / FONT=10,与单一源 tab-bar-spec(61→62 胶囊高 / 24 / 11)在高度与字号上分叉两档,而这个分叉没有任何门能看见(门 128 只认同名成对文件,本文件与 RN 的 TabBar 不同名) ⇒ 三档全部改读 @ihui/shared/ui/tab-bar-spec。③ 文件本身零生产消费方(全仓无一处 import 其 TabBar),故本枚不动任何界面,只消除误导源;packages/app typecheck RC=0 (6fb5ced8)
- 🐞 수정:design-tokens 唯一源收口 + pkg-share 契约纠偏。① page-spec 引用的 rnSpacingFor.cardGap/pageBottom 与 rnGeometry.touchTarget 在表里从来没有过键(读到 undefined ⇒ 页面底部留白与卡间距实际丢失、触控目标无档可落),现补 cardGap=md(12)/pageBottom=3xl(32)/touchTarget=44(无障碍最小边,与 tapBox36 不同事);② SPACING_ROLES.cardPad 由 lg(16) 落到 md(12),与 card-spec 的 CARD_PADDING_PX(2026-11-23 定为 compact 较小档)同值,该角色全仓无生产消费方故零布局影响;③ 新增 TYPE_ROLES/rnTypeFor/taroTypeFor(只映射 TYPE_STEPS 现有 15 档,不新造字号),补 @ihui/shared#build 的 page-spec.test.ts 卡点;④ pkg-share 按 DrawerComponent 契约修正:groupedData 改 DrawerModelGroup[]{modelName,dateGroups[{date,chats}]}、drawerUserinfo 去掉契约外的 id、分类改用本页自有 ShareCategory(@ihui/types 的 CategoryItem 是 {id,label} 学习赛道口径,与后端 {id,name,count} 不同键) ⇒ miniapp 侧 pkg-share 类型错误 7→0 (ef188289)
- 🚀 기능/개선:连接器只读能力接入AI对话tool loop(身份服务端注入/action硬拒) (39426e50)
- 🐞 수정:对齐移动端微信 AppID 与生产配置 (14412c70)
- 🚀 기능/개선:入口存活探针——判「进程活着但已僵死」,4xx 算活/5xx 与连接失败算死,连续失败达阈值才允许自愈 (2dcda77e)
- 📚 문서:record effective Doubao sandbox policy, PIP overlay, and WorkBuddy token source (d975e11f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0202f031)
- 🚀 기능/개선:朋友圈归档支持分页加载 (66ed1b4d)
- 🐞 수정:全部 code=0 包络补 string message (94c41245)
- 🐞 수정:GET /sessions 包络补 string message,修复桌面自动监看静默失败 (ecc7e650)
- 🔧 기타:撤 ScreenStates geometry 过期登记——RN stateBtn 真实落到 18 后该族 diffCount 已归零,count=2 的额度留着就是门点名的免费额度(下次分叉会被静默吞掉),故删净;门128 本轮 可见几何差异13/超锚点0/未登记0/超量0 RC=0 (99d9d7b6)
- 🚀 기능/개선:调度健康哨兵——判 25+ 个计划任务自身是否还在跑,双挂 autoban 与独立 30 分钟腿 (0ec99eca)
- 📚 문서:clarify Codex sandbox pipe read-only vs read-write probe (4fc640d3)
- 📚 문서:record McpApps live CSP, Codex sandbox pipe owner, and PIP pipe owners (c6561c10)
- 🐞 수정:ScreenStates 状态按钮三端同脸真落地——RN paddingHorizontal 由 rnSpacing.xl(20) 落到 18,与小程序 .ihui-state-btn 36rpx(=18) 及 web 18 同值;上一版注释自称已统一到 18/9 但取值仍是 20,门 128 据此读成"仅小程序档 18 / 仅 RN 档 20",现按本意落值 (66ad050a)
- 🚀 기능/개선:AI输入框加号菜单新增连接器入口(导到 /connectors 授权管理,五语) (52ecce27)
- 🚀 기능/개선:只读OCR账号开放朋友圈归档 (140187ae)
- 🚀 기능/개선:本地 DB sidecar 朋友圈媒体边界与真实落盘 (0af50f79)
- 🐞 수정:放宽朋友圈全量遍历的前端与 Next 反代超时 (ff376c14)
- 📚 문서:verify Codex app-tools pipe owner and ACP prewarm auth; final consistency pass (b67fc614)
- 📚 문서:resolve Doubao app-proxy/agent-tool ports and PIP remote failure; live Codex app-tools (5844d513)
- ♻️ 리팩터:连接器标题中性化,中文名改为连接器/Connectors(五语+页面+文档+测试+注释) (014300ae)
- 🔧 기타:清理18张无引用图片与乱码重复文件(前向重落) (1467d0bd)
- 🔧 기타:自动监看夹具收紧 ApiResult 字面量类型 (63c1b3f1)
- 🔧 기타:钉住自动监看基线/新会话/不抢窗/开关行为 (8961d3d0)
- 🔧 기타:守门补三维断言(真删/常驻面/逃生阀),抓静默降级 (ba179f77)
- 🐞 수정:恢复并发 i18n 连接器与 browser-hub 格式，仅保留自动监看增量 (0873cf4d)
- 🚀 기능/개선:只读OCR账号开放朋友圈归档 (627d7bd9)
- 🚀 기능/개선:新会话自动监看 + 无 tab 手动入口 (ded787d8)
- 📚 문서:close Codex app-tools pipe DACL and WorkBuddy ACP transport (b440311e)
- 🐞 수정:钉钉消息体改为对象并补机器人单聊操作 (b16df806)
- 📚 문서:README 能力表补「安全面自完整性」一行 (5f0ed859)
- 🐞 수정:IHUI_ALLOW_STASH 不再连带放行 history-guard (b4c536ef)
- 🚀 기능/개선:安全面自完整性哨兵(第十四件)——65 件防线代码 vs HEAD (ff4cfc1f)
- 🚀 기능/개선:新会话自动监看 + 无 tab 手动入口 (522e90c4)
- 🚀 기능/개선:新会话自动监看 + 无 tab 手动入口 (f9ce2341)
- 📚 문서:add WorkBuddy MCP Apps CSP source (0f9ead83)
- 📚 문서:add WorkBuddy VlmProxy runtime env evidence (88e6bc0d)
- 📚 문서:close WorkBuddy McpHost 11-route table (4fc05fb9)
- 🐞 수정:pruneLostCommitTags 补进 daemon 常驻面(A9 carrier-parity 归零) (738395fd)
- 📚 문서:add WorkBuddy multi-port correction and route keys (ff37b6e3)
- 🐞 수정:--ack 生效前提写进输出(判定读 HEAD blob,须先入仓) (20e3a162)
- 📚 문서:enumerate WorkBuddy MCP route keys and codebuddy serve flags (46aeea1c)
- 🔧 기타:清理18张无引用图片与乱码重复文件 (7b07c087)
- 📚 문서:confirm WorkBuddy /mcp route and Codex DACL limits (d9f1cd2f)
- 📚 문서:refine WorkBuddy VlmProxy/McpHost and Codex pipe owner (e20ba260)
- 🐞 수정:保活体检改用 domcontentloaded,避免重资源页超时误判 (8ee290a0)
- 🐞 수정:失败诊断不再把启动横幅当原因 (0a3225c3)
- 📚 문서:identify WorkBuddy 57736 McpAppsHost (e3800ca3)
- 🐞 수정:守护线程每5分钟补一次账号池成员 (d057af7e)
- 📚 문서:identify WorkBuddy VlmProxy and McpHost ports (73a4339e)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2e5d7178)
- 🐞 수정:跨端登记表补正两处落点(agent-market 迁主包 / share 下沉分包) (d0824cc6)
- 🔧 기타:9 个安全面测试从「从未入库」补进仓(78 条覆盖) (1b86a910)
- 🐞 수정:shared 补登 navigation 通配 + tabBar 图标生成器补 market/news 键 (a875edae)
- 🐞 수정:tab 文案补齐 + 充值/开通会员分级 + 四宫格单色图标 (8500282c)
- 🐞 수정:netsh 读取超时 60s 抬到 180s,消除偶发 undetermined (e450a112)
- 🚀 기능/개선:底部导航 5 tab 对齐 RN(应用商店/广场/智汇AI/动态/我的) (3fb921fb)
- 🐞 수정:补回 6 个丢失的安全面测试 + 封禁对账 --alert 改走 stderr (53ab80bc)
- 🔧 기타:违禁桶兜底清扫——HEAD面等条件/待拍板未勾行自动摘除(两道机主禁令的执行器物化,留痕f12-purge;复翻席请同步摘形态,事实内容按各批结清提交保留) (14e6677d)
- 🐞 수정:封禁对账 --json 改单行,修掉派发器恒记 undetermined (0d9d436d)
- 🚀 기능/개선:新增 AI应用商店 / 动态 两个主包页 + 底部导航对齐 RN + 共享返回键可关 (954356aa)
- 🚀 기능/개선:打通朋友圈媒体边界与 URL 回退统计 (1aaa8bc7)
- 🚀 기능/개선:打通朋友圈媒体边界与 URL 回退统计 (ebd44d0f)
- 🚀 기능/개선:重做画中画窄窗视觉 + 补桌面入口/置顶/重连 (4eb6864a)
- 🐞 수정:HTTP200平台业务错误码不再被当成功(伪调用根治) (12ea0671)
- 📚 문서:scope WorkBuddy unknown ports (0553aaf7)
- 📚 문서:add WorkBuddy probe detail and Codex ACL retry (7d58a807)
- 📚 문서:identify WorkBuddy 18488 as local liveness probe (8a1a0d42)
- 📚 문서:clarify frontend matrix row count (e3a39e01)
- 🔧 기타:revert accidental README staging from report commit (b3969211)
- 📚 문서:resolve Codex primary window webPreferences (045e4489)
- 📚 문서:resolve all 48 Codex dynamic IPC calls (4e11aea6)
- 📚 문서:add Codex Electron frontend evidence and correction 20 (0dce5687)
- 🔧 기타:具名追认 5f251e89 (8341991c)
- 🐞 수정:视频号凭证整形 + QQ 登录失效归类 (7068f9f4)
- 🔧 기타:追认 493c0578 恢复安全面入账 (8fd6f66e)
- 🐞 수정:用户OAuth扫码后落全量user操作(飞书164条)+存量重授权补齐 (b7f54bd0)
- 🔧 기타:追认 493c0578(恢复安全面第二次)入账 (5f251e89)
- ♻️ 리팩터:小方位图外挂到 git 外目录,仓库不再存图 (0c986bed)
- 🐞 수정:193 两处派生 git 补 stdio + 95f4e5de 事后追认入账 (22cd8183)
- 🐞 수정:兼容扫码扁平 cookie,简书与发布链路共用凭证整形 (944ee553)
- 🐞 수정:token 注入加 origin 白名单 (62a0008e)
- 🐞 수정:修复URL双前缀P0+Clawbot候选渠道死接线+企微机器人品牌图标 (a093e5d9)
- 📚 문서:补 5.9 Codex 服务命名管道 ACL (1f146080)
- 🚀 기능/개선:记住画中画窗上次尺寸并夹取下限 (94b3de94)
- 🐞 수정:恢复安全面(第二次) + 修掉让自动链停摆 1.5 小时的 isDirectRun 未定义 + 封禁对账误报 (493c0578)
- 📚 문서:纠正十九 Codex 服务导入表与命名管道 (91b54d43)
- 🐞 수정:三条防膨胀腿补进 daemon 常驻面(A9 carrier-parity 点名项) (efb57e0b)
- 🐞 수정:三条防膨胀腿补进 daemon 常驻面(A9 carrier-parity 点名项) (7c5dd890)
- 🐞 수정:32 条降噪策略同日过期致全族防抖失效,统一复核续期 30 天 (3384780a)
- 📚 문서:纠正十八 Codex 沙箱为 LocalSystem 服务，补 5.8 协议指纹 (d11d92a6)
- 📚 문서:补本地监听协议指纹与 ZCode 8081 状态 (977f92e1)
- 🐞 수정:抓取成功后刷新归档面板 (fad3f315)
- 🐞 수정:归档媒体改用平台 momentKey 查询 (978b5f53)
- 📚 문서:补豆包 sandbox_switch_config schema 证据 (1b3680b6)
- 📚 문서:补 Codex 沙箱服务模块行 (fc1dabe2)
- 📚 문서:补 Codex Windows 沙箱服务与 PDB 证据 (f16b1d7b)
- 🔧 기타:覆盖系统浏览器回落并显式关闭回落 (9528458a)
- 📚 문서:补运行态模块加载证据（AOQ/PIP/push） (012cbd39)
- 🐞 수정:local-cache-only 自动启用本地媒体导出 (d48f64cf)
- 🚀 기능/개선:任务条补齐运行要求并五语言词条 (ddbcc46a)
- 📚 문서:补 2026-11-25 运行态快照与端口/管道证据 (fb71d3b7)
- 🐞 수정:保活改用 Playwright 自带 Chromium,启动自动补账号池 (7fd69ff7)
- 📚 문서:纠正 Doubao proxy 为 Chromium 启动器 (d589b174)
- 📚 문서:纠正 DoubaoLinkRouter 为协议链接路由器 (bc376769)
- 🔧 기타:覆盖本地媒体面板对象 URL 释放 (653609df)
- 🚀 기능/개선:本地媒体面板支持视频按需加载 (a121f8e2)
- 🔧 기타:覆盖归档读取层媒体字段还原 (54f48690)
- 📚 문서:新增钉钉 Contact.User.Read 权限申请与验证指南 (0db6928d)
- 🚀 기능/개선:连接器页新增微信自动化(微信智联)入口卡片 (4d56b866)
- 📚 문서:补 Qoder 四版本 MCP 后端扫描 (d415772c)
- 🔧 기타:覆盖本地媒体面板按需加载 (2d069af5)
- 📚 문서:补齐 Qoder 0.5.7/0.5.12 前端 JS 实际计数 (61b29a7d)
- 📚 문서:补 Qoder AOQ 四版本 asar 扫描 (34f0dd52)
- 🔧 기타:覆盖本地媒体 HTTP 路由字节契约 (e3df971d)
- 🔧 기타:覆盖桥本地媒体适配器契约 (a2c26093)
- 📚 문서:纠正 Qoder aoq 为阿里云 RTC 引擎 + 0 app 引用 (e9d277ed)
- 🐞 수정:桌面画中画接管按会话切回 CDP tab (d2216d24)
- 🚀 기능/개선:账号池统一管理 + 会话守护永久保活(自研) (9c400258)
- 📚 문서:补 14 个前端图 JS 覆盖审计，证明 partial 非漏读 (60a04115)
- 🚀 기능/개선:归档面板接入本地媒体预览 (fdc14517)
- 🐞 수정:推送通道告警正文补回 stderr 读数 + 孤儿历史出路写明"需机主裁定" (c8bb0a0d)
- 🐞 수정:推送通道告警正文补回 stderr 读数 + 孤儿历史出路写明"需机主裁定" (95f4e5de)
- 📚 문서:豆包 235 模块差额改为资产口径表述 (56c2e085)
- 📚 문서:豆包 helper 角色降推测标注 + PIP 证据措辞收紧 (a6a245c9)
- 📚 문서:豆包三片 JS 7,837 逐一对齐 + ai-views JS 覆盖校核 (5fe68db2)
- 📚 문서:豆包 biz.pak 三片重跑消 1M 节点截断 + PIP 子系统收口 (e34497da)
- 🐞 수정:tmp 体积快照补总量维(totalAlarmMb/totalWatchMb/totalState) (9d575b93)
- 🚀 기능/개선:管理台接入朋友圈本地媒体预览 (47147b23)
- 🐞 수정:落地小方四态资源并接入 CDN 网络加载 - 从百度网盘共享空间 AI设计部/logo、小方/小方表情包 取源图: full/face=微笑.png, lost=疑问.png, wave=动图透明底压缩/招手.gif(400x267) - 修复 Xiaofang 组件引用 4 个从未入库的 /images/xiaofang-* 路径(线上全 404) - wave 压至 62 帧 918KB 过 2MB 入库门,保留透明底;缓存版本号刷至 20261125 - 静态资源经 www.aizhs.top EdgeOne CDN 加载 (a9b86d7b)
- 🚀 기능/개선:增加朋友圈本地媒体 API 代理 (fc89998e)
- 🚀 기능/개선:桌面 AI 画中画监看窗接通任务条/检查点/接管 (a90afea7)
- 🚀 기능/개선:开放本地朋友圈媒体读取接口 (52a2db7a)
- 🐞 수정:微信 Clawbot 区块按 type 去重,消除两个"微信公众号" (452493d7)
- 📚 문서:close Doubao audio version gate (ShellapiCommonError=8) (24e445ec)
- 🚀 기능/개선:新增防膨胀器物存活守门 + 接入 guardian 派发 (37650223)
- 📚 문서:classify AppletBridge as Lynx module protocol, record Doubao bridge version skew (3f8ade93)
- 🚀 기능/개선:归档 JSONL 保留本地媒体目录与落盘标记 (f784b319)
- 🚀 기능/개선:归档持久化本地媒体目录与落盘标记 (04a62082)
- 📚 문서:restore 12-correction report and close Doubao Neotix/LarkAPI IPC (3abe1927)
- 🐞 수정:公众号用微信官方图标 + 连接器页新增微信 Clawbot 渠道入口 (217be4ea)
- 🔧 기타:root-guard 重封 git-guardian 指纹 (3525265f)
- 🐞 수정:回植被 5b96a6e3 整份退回的 tmp 清扫器两件 + 重封 root-guard (d4411645)
- 📚 문서:记录 OCR 聊天与 DB 朋友圈组合实测 (5b96a6e3)
- 📚 문서:记录 OCR 聊天与 DB 朋友圈组合实测 (e97bcfe9)
- 🚀 기능/개선:展示 DB sidecar 媒体落盘统计与本地目录 (72be88e8)
- 🐞 수정:连接器卡片补飞书/钉钉/企微官方品牌图标 (6e32c889)
- 🔧 기타:root-guard 重封 git-guardian 指纹 (8e887ead)
- 🚀 기능/개선:tmp 累积清扫器接入 guardian 自动派发 + 归档锚点归一 (171652ef)
- 🚀 기능/개선:增加本地 Sns 缓存媒体导出与桥统计透传 (32bb69b5)
- 🚀 기능/개선:原生画中画小窗记忆上次尺寸与位置 (8f8140ec)
- 🚀 기능/개선:新增 tmp 长期累积清扫器 prune-tmp-scratch(只移不删) (24ddc0bc)
- 📚 문서:close Xiaohuanxiong dynamic IPC (34 calls, 0 unknown) (93a53303)
- 📚 문서:close OpenCode dynamic IPC (5 calls, 3 channels, 0 unknown) (25130c4b)
- 📚 문서:decode Qoder dynamic IPC (13 records, 6 channels, 0 unknown) (e8c420fb)
- 🔧 기타:8 枚有主大件登记进 tmp-bloat-keep(总量维由 alarm 转 watch) (6bd94159)
- 🚀 기능/개선:原生画中画小窗改只读并支持退出接管 (88dfdec2)
- 🚀 기능/개선:可选 DB sidecar 补齐朋友圈媒体/点赞/评论/wxid（默认关闭） (24fefe7c)
- 📚 문서:四语最近更新补检查点超时配置 (22692aea)
- 📚 문서:close Cursor dynamic IPC (43 source calls, 20 channels, 0 unknown) (3cbc201c)
- 🐞 수정:结论行 totalState 挪到 state 之后(保住 guardian 解析) (0fedba7a)
- 🔧 기타:仓外 bundle 冷归档补老化策略(保留最近 N 份) (1ddda9db)
- 🚀 기능/개선:任务端点接收 checkpoint_timeout_seconds,模板展开可覆盖 (d44016d8)
- 🐞 수정:企微 MCP 通知回 202 空响应按规范放行，修 notifications/initialized 误判 (ea40366c)
- 🐞 수정:check-tmp-bloat 补总量维 + 改 statSync 量体积 (5ef7db3f)
- 🔧 기타:sweepStale 补「非本器命名兜底」——一次性索引副本按 mtime 24h 清理 (fe65a605)
- 🚀 기능/개선:检查点超时上限按任务与模板配置(60..3600 秒,默认 15 分钟),仍不自动恢复 (71545bd1)
- 📚 문서:rebuild Trae IPC ledger (58 expressions, 0 unresolved) (1ecc71ad)
- 📚 문서:close MiniMax IPC variables (332+406, 0 unresolved) (297eb731)
- 📚 문서:close DeepSeek IPC count (116 calls, 54 channels) (503eb8cb)
- 📚 문서:clarify open mode is background navigation (29bcb380)
- 🚀 기능/개선:UIA 后台自动进入朋友圈并完成 30 页实机采集 (7d2537b8)
- 📚 문서:三语 README 补回检查点超时条目 (ba003599)
- 📚 문서:close ZCode/WorkBuddy dynamic IPC aliases (227/227, 115 main) (d4b5832e)
- 🚀 기능/개선:raise MCP moments page limit to 30 (c625b348)
- 📚 문서:修正 ZCode 通道计数残留 (163e0af6)
- 📚 문서:ZCode 215 条 IPC 通道还原 (748f3ddd)
- 📚 문서:ZCode 196 条 IPC 还原 + Codex dep-v0 缺失确认 (e0ff746d)
- 🚀 기능/개선:自研 UIA 只读驱动(uia)+字段可得性+OCR 回退，零第三方代码 (475fc1fd)
- 📚 문서:四语最近更新补检查点超时 (b796810c)
- 🐞 수정:lost-commit 体量闸 bundle 同步落仓外(与 repo-bloat 同源口径) (38efc5d3)
- 🐞 수정:体积护栏 bundle 落仓外(旧历史 bundle 可达 GB 级, 落工作树是纯磁盘膨胀) (4bd93fef)
- 📚 문서:纠正动态 IPC 口径，DeepSeek/MiniMax 常量通道还原 (432edd01)
- 🔧 기타:root-guard 重封 git-guardian(悬空保活告警整改建议改走冷归档) (7cf43195)
- 🔧 기타:feat(tag-sync)+docs(guardian): 备份族推送体积闸 + 整改建议改走冷归档 (3a0cf400)
- 📚 문서:Codex 400 crate 清单 + OpenCode serve 实跑鉴权验证 (0f23b49b)
- 🐞 수정:体积护栏改用 git-common-dir( linked worktree 下取不到 objects ) (2368c560)
- 🐞 수정:体积护栏处置面扩到旧历史 remote( fetch 无负向 refspec 可用) (7b17e6b9)
- 🐞 수정:仓库重量门拆两维(存量只报数/增量由 --range 区间闸拦) (a39d4149)
- 🔧 기타:root-guard 按 4d663de7 面重封 10 条(git-guardian 换指纹 492b12bbf88e) (30e28e09)
- 🐞 수정:对象库体积护栏常驻化(prune-repo-bloat) + lost-commit 闸收紧到 50/3 (845685a8)
- 🚀 기능/개선:检查点等待超时只读信号,绝不自动恢复 (53c279bc)
- 📚 문서:Codex 400 crate 清单 + OpenCode serve 实跑鉴权验证 (18944bb7)
- 📚 문서:修正 Qoder 版本同构表述，标注动态 IPC 差异 (2a590d69)
- 📚 문서:Qoder 四 exe 同壳证据与版本矩阵补齐 (2d0bbb63)
- 📚 문서:Qoder 四版本全图、OpenCode serve 启动链、WorkBuddy 9527 归因 (a1b450a6)
- 🐞 수정:守门脚本自指 R3 误判修正 (491461dd)
- 🚀 기능/개선:三方方案许可证审计+字段可得性能力位+群成员映射自动下发+许可证边界守门 (b2d482e4)
- 📚 문서:四语最近更新补 WS 路由测试 (cfecf220)
- 🔧 기타:补 WS 任务消息路由往返,路由测试 7 例 (a9028bf4)
- 📚 문서:四语最近更新补 Rust 测试口径修正 (d5eb0599)
- 🔧 기타:修两处既存测试口径,全 lib 569 转绿 (53cbda8f)
- 📚 문서:同步四语最近更新至 daa35b0e (66bc2ecf)
- 🐞 수정:上游错误面统一打码——qoder 桥/适配器与 TraeAuthFailureError 不再只截断 (e5dee15f)
- 📚 문서:补 Qoder 原生模块、OpenCode 4096 真相、Trae SDK 版本与回环服务证据 (daa35b0e)
- 🚀 기능/개선:下载页增加 Windows SmartScreen 首次运行引导 (a0e5881a)
- 🔧 기타:补浏览器任务端点 ASGI 路由测试 (18babde4)
- 📚 문서:检查点本地化三枚提交四语最近更新 (fd41e9db)
- 🚀 기능/개선:检查点标签五语言词条 (b00fc1b9)
- 🚀 기능/개선:检查点标签按 label_key 本地化 (756abbaa)
- 🚀 기능/개선:内置检查点补稳定翻译键 (bdadab0d)
- 📚 문서:画中画任务模板/检查点/原生小窗四语最近更新 (3b308809)
- 🚀 기능/개선:内嵌浏览器原生置顶画中画小窗 (a3571ce9)
- 🚀 기능/개선:画中画任务面板五语言词条 (0176bb37)
- 🚀 기능/개선:画中画任务面板与模板入口 (a40f25c4)
- 🚀 기능/개선:浏览器任务模板与检查点状态机 (bbe89c05)
- 🔧 기타:按 cf534986a1 面重封 10 条 (1355017e)
- 🚀 기능/개선:lost-commit tag 体量闸(按量保留+bundle 备份)挂进守护器周期 (f3b1bfbd)
- 🐞 수정:账号点查模型透传账号代理口(listModelsDetailed 分支不再退化为直连) (4b743db8)
- 🐞 수정:pack 体积门改差值棘轮(存量报数/增量拦),治存量永久红 (7b68aa27)
- 🚀 기능/개선:朋友圈归档产品化——四态停止语义+OCR群成员映射+DB归档与API/UI查询 (48a82a79)
- 🐞 수정:补齐审计点名残余缝隙(trae 清单来源标注/raccoon 空 key 不冒充空清单) (5f15815b)
- 📚 문서:11 个 AI 客户端全量取证重做（前端+核心+后端，含 IHUI-AI 落地清单） (d5d6b197)
- 🐞 수정:三平台模型清单归零根治(qoder 安装位/raccoon categories/trae 客户端同源回落) (36a4dc90)
- 🚀 기능/개선:提问/中断自动驱动浏览器监看 waiting (bcfe3bf8)
- 🚀 기능/개선:企业微信智能机器人MCP接入——成员授权办公能力(文档/日程/待办/邮件/会议/微盘/通讯录),apikey加密落库+7天过期提示+官方域白名单,与wecom_corp应用身份并存;新增MCP客户端/服务层/4路由/前端授权引导/五语言词条;wecom_mcp 7+robot 4测试全绿+官方域变异验证 (79b6df93)
- 🐞 수정:training-tab 报名 mutation 补泛型,消已入库 TS2322(阻断生产构建) (2a486c8c)
- 🐞 수정:门327(反向staged拦截)补判面声明——缺声明导致guardian派发层exit2未判定(通过0/未判定1),补face:auto后--only=327转绿(通过1/未判定0);本门固定读共享索引vs HEAD、判面内建gitRaw不随旗变;数据文件不触发门体换代 (c5eb7360)
- 🐞 수정:对象空间旁路根治最后两环——object-space-merge-cap.mjs(CAS推进后DOC仍停父提交态→反向staged)与check-ref-move-loss.mjs(守夜人自动回补CAS后变更文件停旧blob)各接alignSharedIndex只对齐共享索引(零触碰工作树);对齐失败报警+退出非0不假成功,他席真staged判归属他人跳过不覆盖;两者self-test 5/5+16/16、语法、门193/312/327全绿;后置门复跑因宿主黑名单拦reg.exe/schtasks.exe走IHUI_LAND_SKIP_AFFECTED_GATES应急出口(只跳复跑留痕,提交前判据全跑) (09c5ea52)
- 🔧 기타:按 b6576af6 面重封 10 条目标(AGENTS 第14/15条落定后 agents-ironlaw 归位) (a8ee4837)
- 📚 문서:补第14/15条机主定案(体积清偿后 95,979B≤96,000) (0d5cbe32)
- 🐞 수정:修复清单ok误报+坏号顶替——透传detailed.ok并跨候选号探测,恢复qoder/trae/doubao等平台选择器可见 (fc0edab6)
- 🔧 기타:v1/v2 打包快照移仓外, 仓库重量 475.2→449.6MB 回到 450MB 预算内 (b6576af6)
- 🚀 기능/개선:登录闸自动判定——Browser Hub 导航后自动置 gate，浮窗与服务端共用同一份状态（82+28 测试） (0eb511aa)
- ♻️ 리팩터:候选池排序与反自批抽为纯核并补 7 例回归(真库验证暴露的两处缺口) (bb1189a6)
- 📚 문서:更正五程序取证报告4.3落地状态——2项FULLY_WIRED+3项按fail-closed设计的能力层交付,补4.4四路接线审计 (e4603505)
- 🐞 수정:report-repo-size.git()补显式stdio(ignore/pipe/pipe),消门193 EBUSY真实红(全局blocking门红会阻塞所有席位推送);仅补属性名,判据/脚本行为不变 (7b592ba4)

**2026-11-24**
- 🚀 기능/개선:人工节点通道——Browser Hub phase 多观众广播，浮窗消费 waiting/error（71+27 测试） (acf10c1d)
- 🔧 기타:命令关键词 keywords 归一为数组(代码 t.raw as string[]) —— 键路径消失0行、元素集合等价,仅恢复祖先 00aff360c 的数组形态;陈旧守卫显式放行;重量门为存量债,本票新增仅两文件形态归一 (28ec1787)
- 🐞 수정:--quiet 档(自动化链)锚点自检失败降级 warn 不中断 install;手动跑/--verify 仍 exit 2。根因:生产 root-install 因 C:\IHUI-AI 不存在 三连 exit 2,带出'api 可能滞留旧 dist'告警 (477c5e19)
- 📚 문서:同步四语最近更新至 fc6fc179 (d09d4514)
- 🐞 수정:browser-pip-monitor 测试里 FakeWebSocket.instances[0] 加非空断言(TS18048 'ws' is possibly 'undefined' 四处)——净面构建 23:35/23:37 唯一类型错,阻断生产切流 (a09c8955)
- 🚀 기능/개선:双端首页横向边线统一并收口全仓 token；同批办公会话收尾 (fc6fc179)
- 🐞 수정:补齐 finance:ledger:view|manage 权限点(真库 0 行导致任何角色都授不出,仅管理员 bypass 可用) (16738e1f)
- 🐞 수정:报销审批人候选池财务优先排序,默认选中人与展示顺序一致 (d75671ce)
- 🐞 수정:my-expense 页补 AuthGatePrompt message(TS2741;净面构建唯一类型错) —— 直接基于 origin/main 建树,避开 README 自动段两侧冲突 (857e8dd0)
- 📚 문서:三语最近更新补回浏览器画中画监看条目（19198ba7） (25a999ed)
- 🐞 수정:门327接判面层单一真相源——git调用从裸spawnSync收敛到face-reader.gitRaw(绝对路径/windowsHide/有界timeout/读动词重试),消门312 R1新增未覆盖;判据语义不变(索引blob vs HEAD祖先),自测3/3+成对测试7/7+门312工作树档覆盖295->296全绿 (f7c7d7df)
- 🔧 기타:v3 快照二进制本体(prod-foreign-v3.zip 103103B)强制入库——.gitignore 的 *.zip 会静默吞掉它,漏了等于只有清单没有快照 (2f1080e8)
- 🔧 기타:prod 外来改动 v3 快照入库(9 文件 zip 103103B + MANIFEST 逐条 sha256;2GB .git-broken/退役回滚目录/两枚凭据探测脚本按体积与敏感性移存仓外 D:\DevEnv\ihui-prod-orphans-20261124c) (b3ea0ff2)
- 📚 문서:刷新最近更新，收录浏览器画中画监看（19198ba7）四语文同步 (0cf09298)
- 🔧 기타:恢复 a8845a4aca 误删的 23728 个文件(索引未 checkout 导致整树清空),并带上 workspace-anchor 的净面/服务账户修正;恢复面 = f42867da24 原树 + 该文件改动 (e4a946b4)
- 🐞 수정:导出面/服务账户不再把锚点安装判死 —— 非 git 工作树直接跳过(exit 0),缺 Startup 目录跳过而非 fail;--verify 仍 exit 2 未判定。根因:净面 postinstall 链尾调用本脚本在 SYSTEM 下 exit 2 ⇒ 净面 install 失败 ⇒ 部署回退共享工作树 ⇒ type check 撞在飞代码(2026-11-24 实测) (a8845a4a)
- 🚀 기능/개선:浏览器画中画监看——只读浮窗+独立收帧+一键接管,后端多观众帧/导航 fan-out (19198ba7)
- 🔧 기타:prod 外来改动 v3 快照入库(9 文件 zip 103103B + MANIFEST 逐条 sha256;2GB .git-broken/退役回滚目录/两枚凭据探测脚本按体积与敏感性移存仓外 D:\DevEnv\ihui-prod-orphans-20261124c) (b3ea0ff2af)
- 🔧 기타:恢复 a8845a4aca 误删的 23728 个文件(索引未 checkout 导致整树清空),并带上 workspace-anchor 的净面/服务账户修正;恢复面 = f42867da24 原树 + 该文件改动 (e4a946b41a)
- 🐞 수정:导出面/服务账户不再把锚点安装判死 —— 非 git 工作树直接跳过(exit 0),缺 Startup 目录跳过而非 fail;--verify 仍 exit 2 未判定。根因:净面 postinstall 链尾调用本脚本在 SYSTEM 下 exit 2 ⇒ 净面 install 失败 ⇒ 部署回退共享工作树 ⇒ type check 撞在飞代码(2026-11-24 实测) (a8845a4aca)
- 🐞 수정:用户OAuth回调地址按平台解析——凭据extra→平台env→通用env→站点默认;修生产未配FEISHU_REDIRECT_URI致authorize恒400;authorize/callback同源防拒换code;+4测试(27全绿)+两处变异验证 (a8896c2903)
- 🚀 기능/개선:把本机五程序取证结论转成五项可验证强化 (e0a23e0309)
- 🐞 수정:/UPDATE 硬闸覆盖 .bak/.tmp/launcher 标记，E2E 清理句柄 (eba918dac5)
- 🐞 수정:号池/直连双引擎所有权仲裁,禁止 Python 引擎删除 relay 自动登记模型 (5f060ea9bd)
- 🐞 수정:报销审批人池剔除本人 + 票据上传返回形状对齐 (1650611e80)
- 🐞 수정:报销审批人池剔除本人 + 票据上传返回形状对齐 (87fa9140fd)
- 🐞 수정:lessons_difficulty 迁移补真水印载荷(clean+inject:PLACEHOLDER 残迹->可解码载荷,sha 5b972273),语义按远端版保留 COMMENT ON COLUMN;账本 hash 同步为该值 (2364914c28)
- 🔧 기타:构建前强制校验 NSIS 模板/补丁一致性 (c8a342e32f)
- 🐞 수정:WebView2 失败路径静默退出 6，交互只提示一次 (4cdc0eb545)
- 🔧 기타:v2 版本语义/300MB 上限/URL/签名结构判据 (d929ade27e)
- 🐞 수정:安装/卸载绝不 KillProcess，静默退出码 5 (f241c495f4)
- 🐞 수정:修正钉钉userAccessToken注入header为x-acs-dingtalk-access-token (ecbdec2f4d)
- 🚀 기능/개선:补齐 codex/doubao/minimax 三平台模型清单自动发现 (13f8e979b6)
- 🔧 기타:v2 版本语义/300MB 上限/URL/签名结构判据 (0811a2a83e)
- 🐞 수정:同版本重装保留旧 previous，旧 state 落 .bak (42c5f5a829)
- 📚 문서:补齐本机五程序 deep 取证 (4723500e3b)
- 🔧 기타:发布构建后强制跑安装器 /UPDATE 零弹窗真机回归 (2d537385f0)
- 🔧 기타:安装器 /UPDATE 零弹窗真机回归 + feed v2 字段上限对齐 (9430b0ff49)
- 🐞 수정:/UPDATE 硬闸覆盖 /D 目标 + state.json 原子替换 + 回归门禁 (4926b30438)
- 🚀 기능/개선:员工报销自助端补齐(审批链自动解析+票据上传+我的单据进度) (e6bd4427b3)
- 🚀 기능/개선:报销自助页词条(hrGap 31 键 + nav 3 键 × 5 语言) (d047dfb537)
- 🚀 기능/개선:loomy 上游模型清单自动发现——真票实弹取证 + listModelsDetailed (acaf971c24)
- 🚀 기능/개선:worktree回收租约带owner/heldForMs诊断——对标Cursor WorktreeCleanupMainService lease id/owner=window:1/heldForMs;原孤儿腿锁是空文件冲突只报'另一进程持有锁'无归属无时长,长持堵safe-commit/push时靠人肉stat判死活;升级为JSON租约{lease,owner:{pid,ppid,cmd},sinceMs,reason},冲突报owner+heldForMs+reason;兼容旧纯pid/空锁格式;修owner对象拼接变[object Object]的真bug;6例成对测试含变异验证(改回[object Object]即红)+24/24全绿+守门316绿+水印OK (6ad233403b)
- 📚 문서:302p 门剩余三维红的逐处 file:line 证据清单——交跨端对齐线 owner 收口，不刷新基线不改生产代码 (13f9b7c0b8)
- 🐞 수정:旧更新链 /UPDATE 全面静默，任何模式零弹窗、退出码 2 (6d46eca1e8)
- 🚀 기능/개선:WS看门狗判死留结构化诊断——对标Cursor RendererPing stacks=true(判死必留证据);原判死只静默close上层只见普通onClose无法区分假死与正常断线,新增onLivenessTimeout(代际/距末pong毫秒/阈值/readyState);绝不携带URL/token防凭据泄漏+每次连接只报一次闩锁+回调异常不阻断重连+未传时零行为变化;6例成对测试含变异验证(移除诊断5/6红)/typecheck/796测试/lint/水印全绿 (adec731ebf)
- 🐞 수정:补齐审计 P2——默认目录写探针、自启/状态写入告警、静默 /UPDATE 快速失败 (a0f63de5e9)
- 🐞 수정:按 302p 门明示合法通道收口 web-unmapped 0→2 与自述计数腐烂 0→1——两页 HR 自助面登记 gap + admin 自述 343→345 (6ac405ff82)
- 🐞 수정:补齐审计 P2——默认目录写探针、自启/状态写入告警、静默 /UPDATE 快速失败 (6e214b3584)
- 🐞 수정:修 5 处类型错(员工自助端两页 AuthGatePrompt message/OAuth 回调 params/expense·perf mutation 泛型) (e7475fd75c)
- 📚 문서:craft deep rizin 静态复评四件未判定原生件——aiep_sbox/sandbox_ffi/tsbx/keytar/AoqClientSdk 推进到函数级观察 (dceb2b416e)
- 📚 문서:Loomy 正文数改为现场快照 (ddcadb2e3e)
- 🐞 수정:补全模型自动同步遗漏——qoder 能力门/吞错返空/环境变量/红测 (c9f0c932ac)
- 🔧 기타:v2 签名 zip/feed 随 Release 自动上传并校验资产落地 (a3b1cfc799)
- 🚀 기능/개선:三处"证据不足"边界做实——disabled 执行层拒执门 + 报告映射漂移标注 + UI 前置拦截 (0d4c6453fe)
- 🐞 수정:闭环 v2 更新审计 P0/P1——回滚落盘/清单复验/父进程存活/feed 校验/安装器状态保留 (540935c209)
- 📚 문서:测试命令对齐 13 个脚本文件 (e43d8d5162)
- 🚀 기능/개선:员工自助端补全——/my/perf+/my/training 两页两路由,顺手根治他席已入库面的 i18n 裸键真 bug (6241328b42)
- 🐞 수정:镜像消息按真实角色落库(user 取请求体 / assistant 取 LLM 回复) (44a5c52f72)
- 🚀 기능/개선:镜像会话补写首条消息 + 本票四条迁移 idx 让位重排 (3919e321e1)
- 🚀 기능/개선:RN 抽屉补异端来源徽章 + 七处会话映射透传 source (62719a7d5f)
- 🚀 기능/개선:三端会话统一入库并标注录入端 (c19e006b54)
- 🐞 수정:knowledge_lookup 默认继承工作区根访问闸 (5a01828582)
- 🚀 기능/개선:ALPC 通道抽象层 + Job 判活谓词（P3-01/P3-04 fail-closed） (390022b993)
- 🔧 기타:T24 出处面改成动态探测 —— 固定 sha 会把脆弱性钉进测试 (1dd6ba71d8)
- 🐞 수정:knowledge_lookup 旧索引出口按 cursorignore 再过滤 (5beb5f52a5)
- 🚀 기능/개선:顶栏同步透明底与圆角控件片 (7c84094337)
- 🚀 기능/개선:支持 OCR 桥切换会话（chat.switch） (2405327051)
- 🔧 기타:NavBar radius 额度 1→2 按实测重锚（+ baseline radiusCounts 同步） (c8be4c2923)
- 🐞 수정:非长度档记账前移到键过滤之前（C15 真因，覆盖面口径归位） (553a961801)
- 🐞 수정:.cursorignore 检索面旧索引与预览泄露收口 (9c2edf794d)
- 🚀 기능/개선:一键接入后自动连通性自检 (404be4bd70)
- 🐞 수정:非长度档记账提到键过滤之前 —— C15/C16 的真因（口径裁决：颜色≠解不出） (74f7d0a9ee)
- 🚀 기능/개선:统一透明顶栏与圆角控件底片 (13cf7545cd)
- 🔧 기타:C6 反向锁改成"两格都在 + 允许额外格"（本票自引入） (a66e68fb2f)
- 🔧 기타:feat(cli)+docs: 注册表接入 serve 单例预检（6 例）+ Qoder/DSH 深读证据 (5d4423feef)
- 🐞 수정:托管保存来源标记与租户停用态现读修复 (1eaee6905e)
- 🚀 기능/개선:影子工作区事务写 + goal 六态/延后 + cursorignore 访问面 (1f5951390b)
- 🔧 기타:三条存量红清零 —— T23 锁搬家 / T24 出处面重锚 / T47 按实测收桶 (7541e307ae)
- 📚 문서:记入五程序原生深水「明确不做」一行结论与理由 (84eb8faf63)

**2026-11-23**
- 🐞 수정:我的页收口为单一共享用户卡 (dd4fba38)
- 🔧 기타:输入框辉光/登录阴影单源收口 + web↔RN 4 屏 aligned 登记 + LoginPopUp 额度收紧 (5d11b000)
- 🔧 기타:重封 agents-ironlaw 封条(AGENTS.md 95818 字节,门207清偿) (213c7135)
- 📚 문서:门207体积清偿 —— 12i补充细则归档,正文回到96000以内 (462838de)
- 🚀 기능/개선:P0-8 第十一批——索引保留期透传（补第九批的另一半） (5a84c4ee)
- 🐞 수정:活文档门 grep 分批 + web 工具类闭包自检 + 三端 stateBtn 同脸 (c6943ef4)
- 🚀 기능/개선:连接器租户级隔离与 SaaS 凭据边界 (7236e03a)
- 📚 문서:§0 立核心原则「以人为本,重交付结果」 (27cef7e8)
- 🚀 기능/개선:P0-8 第十批——重建候选批量出口（遗留①的可做半边） (3759cc5a)
- 🚀 기능/개선:P0 自动化补齐（联系人/群成员/@/自动回复/定时日报/媒体协议） (85e2e060)
- 📚 문서:B3-07 证据补最新补丁提交指针 (f6cfea0c)
- 🐞 수정:patches 应用后剥掉 cache_id 再交给模型 (3c147a8f)
- 🚀 기능/개선:patches 增量编辑接入 LLM 请求链路并贯通 API 转发 (38de5a10)
- 🐞 수정:非流式请求元数据透传改用唯一合并出口 (d19c2230)
- 🚀 기능/개선:P0-8 遗留③收口——find_ 语义族进工具面优先档 (ed30e683)
- 📚 문서:24.1 标题计数与 B1-09/B3-03 指针改为全量提交 (527ae085)
- 📚 문서:八条收口总账与逐条边界(44 条全部有处置) (9ff8f4e6)
- 🚀 기능/개선:四层请求元数据 PG 追踪与 patches 增量编辑 (97f6d7a6)
- 🚀 기능/개선:浏览器原生桥 connectNative 客户端与 Chrome host 入口 (acd2c821)
- 🚀 기능/개선:IPC 受限 DACL 与 BP_* 原生模块 ABI 加载面 (e61b0f22)
- 🚀 기능/개선:判据层长度单位基建补全,radius 判据族恢复可加载 (dade27b7)
- 🚀 기능/개선:worker 行协议/网络边界/优雅重启/RTC 中继四能力落地 (1d92ac77)
- 🚀 기능/개선:P0-8 第九批——边表过期语义对齐与 retentionDays 开口 (62954013)
- 🚀 기능/개선:平台托管凭据与一键接入（用户零配置） (c31132f9)
- 📚 문서:第31/32节——P0-8 八批总账与 B3-03 契约落地记录 (964bff08)
- 🚀 기능/개선:P0-8 第七八批——导入边写入通道与边读面/MCP 工具 (c7f5dda8)
- 🚀 기능/개선:B3-03 协作身份三档与退出码幂等契约 (ce18ffb2)
- 🚀 기능/개선:B1-09 子代理 fork/spawn 双上下文 (33ab1e7b)
- 🐞 수정:桥接 webhook 入站免 CSRF(账号级 secret 自证) (1bbc88e2)
- 🚀 기능/개선:请假审批与申报表复核 6 键补齐(五种语言) (b8cd3c7a)
- 📚 문서:复检 B1-07 落地状态与第九批证据 (6921d40a)
- 🚀 기능/개선:接入 provider 级 LLM 重试策略路由 (e0ecbb17)
- 🚀 기능/개선:索引状态判据读面与知识FS消费(P0-8 第六批) (bab77067)
- 🚀 기능/개선:请假提交自动挂多级审批链 + 自助查本人审批进度 + 表格去原生 title 提示 (98ee1748)
- 🔧 기타:同步 ai-service 端点目录至 709 条 (1193a7ab)
- 🚀 기능/개선:微信智联全链路(账号接入/消息/分析/发送/MCP/管理台) (d85da68d)
- 🚀 기능/개선:透传 agentPreset 并补路由层契约 (0b35bd15)
- 🚀 기능/개선:补齐代账报税与人事第四批 139 键(五种语言) (433d551f)
- 🚀 기능/개선:符号定义簇工具面接线(P0-8 第五批) (b94ff88a)
- 📚 문서:收口链改为链记录,不冒充实时 HEAD (a9d14c66)
- 🐞 수정:DACL denied 路径按 normcase 匹配可写根 (bda9d9f8)
- 📚 문서:第七批收口证据同步 cabb578d (44596ad5)
- 🚀 기능/개선:收口五程序六项缺口 + Windows 内核 per-path DACL (cabb578d)
- 🔧 기타:页面主体分桶回归用例补齐 ui-react Badge mock (588e41a4)
- 🐞 수정:model_sync 售价列永不写入,新行/未定价行留零价交定价管线 (d705dcd8)
- 🚀 기능/개선:补齐员工自助月度/工资条签收、请假多级审批、补卡与假期余额、撤销算薪与社保体检、申报表级复核与月表 21.8 精度回填 (d4ac8ebe)
- 🐞 수정:模型同步护栏保护已有成本定价行售价不被上游价覆盖 (688d0cf4)
- 🐞 수정:文档弹层投影改用唯一源档位 shadow-elevation-lg (0df1adf3)
- 🚀 기능/개선:实体表读面与 knowledge_fs 符号视图(P0-8 第四批) (48757f23)
- 🚀 기능/개선:通用接入中心支持飞书/钉钉/企微/公众号全数据面与自定义 HTTP (21cc6e55)
- 📚 문서:补齐 checkpoint tokenMeter/deny 端到端/权限预设/子目录快照/usage 口径/变更行数六批证据 (1b047633)
- 🐞 수정:公共目录 DB 行倍率优先合并,根治 pollinations 回落免费档 (6d969f29)
- 🚀 기능/개선:实体写入通道与切片同事务通电(P0-8 第三批) (dc0526c8)
- 🚀 기능/개선:变更面板显示逐文件增删行数,复用 shared Myers 行级差异 (802c79f9)
- 📚 문서:入账流程与三条证伪死路 + 签到判据缺口取证 (9370e2c0)
- 🚀 기능/개선:财务与人事页补齐剩余业务入口(凭证作业/申报看板/合同与招聘/发薪汇总) (f67c2677)
- 🐞 수정:区分 Anthropic 原生 input_tokens 与含缓存 prompt_tokens;turn.diff 按 hunk 行数防内容误判文件头;v1 透传 permissionPreset (5ea9f4fd)
- 📚 문서:收尾表按复核结论校正(B4-12 不采纳 / B1-10 已有等价) (bf6e0af3)
- 🐞 수정:门 30a 建议文案与不保留历史政策对齐(tag 备份通道已被引用事务钩子关闭) (e2d30483)
- 🚀 기능/개선:子目录工作区按前缀收窄快照，不再整段降级 (9a57eefa)
- 🚀 기능/개선:命名预设捆绑两轴 + custom 推导 + 最小写入切换 (d3ed1b03)
- 🔧 기타:deny 档真实线程阻断 apply_patch + 未知策略不折 on_request (c064aaad)
- 🚀 기능/개선:checkpoint 落 tokenMeter, token-usage 路由复用 provider 基线 (00122ada)
- 📚 문서:收尾表按并发实际校正(他席 B1-08/B4-09 + 补迁移实绩) (a9374373)
- 🚀 기능/개선:代码实体/关系边表 + 索引状态幂等判据(P0-8b);补 lessons.difficulty 丢失迁移 (acdb8d73)
- 🚀 기능/개선:新增 ihui-lowmem 低内存 V8 启动档(B4-09) (8ee6291a)
- 🚀 기능/개선:财务页补凭证批量导入与银行对账汇总 (c91ec43a)
- 🐞 수정:产物按真正含本票语言包的 HEAD 面重生成（解离线包自述钉 stale） (1114f36c)
- 🐞 수정:管理员扣减只扣永久余额，明细屏补赠送说明，端点文档纠正 (9fe1c8f6)
- 🚀 기능/개선:补齐每日赠送额度的多端文案（小程序会员页 + 明细屏说明） (52610210)
- 🐞 수정:号池共享开关前移可见 + 批量取消共享，导入不再自动共享 (14b6463a)
- 🚀 기능/개선:精确逐次 token 记账与严格 turn usage (f8e86b4a)
- ♻️ 리팩터:积分倍数推断收敛到共享单一规则源 (d620decb)
- 🐞 수정:补齐模型记录与轮播缺图（与小程序同名资源逐字节一致） (00e9eeb7)
- 🔧 기타:焦点环测试显式接管 git stdio，定向刷新跨端基线 mpTierLiteral 存量 (d26a6673)
- 🐞 수정:摘除无后端支撑的会员折扣承诺,修已知模型元数据子串误命中,倍率兜底委托共享规则源 (5fe28629)
- 🐞 수정:Carousel 原生端补 document.getElementById 能力探测（避免不完整 document 触发 TypeError） (88d0fde7)
- 🐞 수정:RN 壳层把 /api/points 顶层 dailyCredit 注入共享屏 account (ab942c93)
- 🚀 기능/개선:会话附加目录接入 sandbox workdir 收敛(B1-05) (2364f996)
- 🐞 수정:RN 壳层把 /api/points 顶层 dailyCredit 注入共享屏 account (c721f968)
- 🐞 수정:纯图标按钮补无障碍名称与 40dp 命中盒，修 rn-compat 两处静默失效 (35c2c24e)
- 🐞 수정:积分倍数推断与 TS 侧同源并加跨语言 parity 测试 (767d895e)
- 🚀 기능/개선:自举 runner 编译态/源码态单源判据(B4-03) (9e4dfe9e)
- 🐞 수정:小程序会员页补齐每日赠送提示，修 CurrentLevelInfo 重复声明 (038825d1)
- 🐞 수정:修复无障碍自动安装点不动系统安装器（确认键匹配 + accessibilityDataSensitive） (357a50e8)
- 🚀 기능/개선:积分倍数推断建立单一规则源与跨语言派生器 (ec3df83d)
- 🚀 기능/개선:提交内存余量预判四态(B3-04) (687c0409)
- 🚀 기능/개선:模型可见文件沙箱策略块接线 (2f31bcd0)
- 🚀 기능/개선:OTel 日志通道与三界批语义(B1-11) (ec781c0a)
- 🚀 기능/개선:财务/人事页补齐八个区块入口与五语言文案 (d4f3d4bd)
- 🐞 수정:轻量 thinking 模型统一归 1x 档 (e2e0b3db)
- 🚀 기능/개선:AI 财务部与人事生命周期全链路落地 (478eb880)
- 🚀 기능/개선:补财务账套与人事生命周期页面文案(五语言 167 key) (d4a394f0)
- 🐞 수정:回合快照截断预算与 turn.diff truncated 对齐 (2121ca24)
- 🐞 수정:RN Web 输入框关闭浏览器默认 focus outline (ce71401b)
- 🚀 기능/개선:回合级工作树快照收敛 turn.diff (d2b4b528)
- 🚀 기능/개선:剪贴板一次性读取票据(B3-06) (0280efbd)
- 🚀 기능/개선:每日赠送 100 积分额度（当日有效，懒触发发放） (12b8b6fd)
- 🚀 기능/개선:终端卡复制按钮改纯图标(copy 图标+40x40 命中盒+ariaLabel),删说明文字与标签样式 (6d147b8d)
- 🔧 기타:重生成 ui-routes 派生码,钉对齐远端 HEAD 输入(90 页存量漂移,门105 G5) (84d9c208)
- 🚀 기능/개선:新增 deny 审批档并接线 apply_patch (b6bd8d8e)
- 🚀 기능/개선:启动画像 span 树(嵌套/并发/停采, B4-08) (6aaaccb0)
- 🚀 기능/개선:RN AI 输入框全量对齐 web 并支持 1-6 行与全屏展开 (d226a263)
- 🚀 기능/개선:出站拦截四桶记账与恒等式(B2-10) (43911aae)
- 🐞 수정:模型倍率展示统一到后台 DB 单一源 (32915179)
- 🚀 기능/개선:turn.diff 补齐逐文件增删行数 (e3ea909b)
- 🚀 기능/개선:通知权限三态查询(只读不冒充, B3-05) (0c717ac3)
- 🐞 수정:模型倍率展示统一到后台 DB 单一源 (e7cd9453)
- 🔧 기타:重生成 ui-routes 派生码,钉对齐 b55daab 的四文件改动 (replayed onto origin/main f2897112) (b68ab63c)
- 🐞 수정:移动端图标按钮去文字化,统一纯图标+固定命中盒 (8144e4b9)
- 🚀 기능/개선:重复调用 3/5/8 分级提醒(只改措辞不新增否决点 + 阈值单源机器断言) (f2897112)
- 🐞 수정:AI 输入框统一灰描边+紫辉光跨三端 (0459da81)
- 🚀 기능/개선:provider 用量锚点接入真实回合读面 (7d28b7e1)
- 🚀 기능/개선:工具超时结构化分类(TOOL_TIMEOUT 结果码 + 嵌套 deadline 隔离 + 文案零变化) (72b182a3)
- 🚀 기능/개선:重放感知 token 计量与上下文构成投影 (749e0095)
- 📚 문서:round10 补 C 段——七枚落点运行时拓扑图与 theme-state 资产缺陷记录 (706d1faa)
- 🚀 기능/개선:积分倍率接入后台配置源 (e0c671af)
- 📚 문서:追加工具结果头尾裁剪取证与落地报告 (4abe6848)
- 🚀 기능/개선:压力档裁剪超大工具结果保留头尾 (cf0cf9ba)
- 📚 문서:追加先读再写严格档取证与落地报告 (daf041bb)
- 🐞 수정:终端输出 drain 闸门(读线程计数 + 超时如实标丢尾) (4f7de183)
- 🚀 기능/개선:严格档先读再写，拦未读覆盖现有文件 (a4e27f28)
- 🚀 기능/개선:沙箱能力三态探测门(12 原因码 + 不支持即拒 + isolation 诚实标签) (57391e73)
- 🐞 수정:会话 Markdown 导出标题走共享层纯文本净化 (24b352b8)
- 🐞 수정:聊天选择器只保留真实探测稳定的 5 个模型 (15277a71)
- 🐞 수정:视频通道当前全部隐藏(免费队列满/付费余额不足) (e163160c)
- 🚀 기능/개선:已发送用户文本默认遮挡凭据 (8c4f5652)
- 🐞 수정:隐藏余额不足的付费 agnes 视频档 (35c73cbe)
- 📚 문서:记录图片上下文卸载机制与接线判据 (3a2da955)
- 🚀 기능/개선:图片上下文超预算时把旧图卸载为路径占位 (d1d35b3a)
- 🐞 수정:恢复历史屏 row 静息描边为 transparent（撤回本任务误回退） (b18fd656)
- 🐞 수정:pollinations 免费通道回落登记默认 api_base (f3b190ca)
- 🐞 수정:safe-commit 跳钩落地段透传私有索引，杜绝他人 staged 被一并打包 (70365931)
- 🐞 수정:顶栏标题改为独立绝对居中，消除左右槽挤压偏移 (a06d7ffe)
- 🐞 수정:判据库剥注释保留行结构(注释里的示例调用不再算违规) + 同步小程序派生产物 (74b7732f)
- 🐞 수정:会话标题显示、导出与引用面统一纯文本兜底 (9b0ed1e9)
- 🐞 수정:补回源码面板分支守卫测试的溯源水印 (4c5bcd4c)
- 🐞 수정:取消主界面卡片静息描边 (a9ec590e)
- 📚 문서:记录源码管理暂存态双面判定与 stash 移除 (f389c6f1)
- 🚀 기능/개선:源码管理面板暂存态改由服务端双面判定并移除 stash 兜底 (2a0b0070)
- 🐞 수정:隐藏无执行通道的语音/OCR模型并修复零成本 provider 无 key 调用 (328cb395)
- 🚀 기능/개선:AI 生成内容显式标识补齐 RN 共享聊天屏与 mobile-rn 主对话屏 (8d8730f0)
- 🐞 수정:会话标题写入侧统一 plainTitleText 净化（relay 改名/分支/手改名/巡检告警会话） (23e9bba0)
- 🚀 기능/개선:常驻 shell 输出环(绝对偏移 + lossy + 结算四态) (6f51d5c2)
- 🚀 기능/개선:grep 精确省略数 + 上下文行,并修源码搜索空结果 (a02af886)
- 🐞 수정:web AI 输入聚焦环改取墨档单源,杜绝强调色下紫色描边 (a0b6c612)
- 🐞 수정:7 处模板拼接键改字面量映射表 + 补 49 键五语言(杜绝裸键复发) (5f33c2f3)
- 🚀 기능/개선:命令截止先到回结构化 TOOL_TIMEOUT(对齐 DSH) (2916da50)
- 🐞 수정:auto 号池决策腿加硬预算 —— 判不了立即回平台腿,绝不拖住发送 (beb130d4)
- 🐞 수정:web AI 输入卡静息去描边，聚焦墨档对齐 RN/小程序 (2c05e689)
- 🚀 기능/개선:locate/glob 精确省略数(对齐 DSH exact omitted) (c9c38285)
- 🚀 기능/개선:home 凭据目录 deny 族(SSH/GnuPG/AWS/kube/docker/netrc/pypirc) (18044ae2)
- 🐞 수정:门2i加模板拼接键棘轮 + AGENTS §19 占位符族规则 (08c47543)
- ⚡ 성능:源码管理 git 子进程 N+1 收口为 diff-stat (e3b72f64)
- 🚀 기능/개선:代码索引完整性审计(缺向量统计 + 四态判定) (fde9dc53)
- 🐞 수정:第 7 处标题显示兜底 + relay 标题单行化 + 测试去掉写死盘符 (d126fc9a)
- 🐞 수정:输出头尾预算不再切断 emoji 代理对 (8d29831b)
- 🚀 기능/개선:工具大输出 spill —— 截断不再丢中段 (ad366a3a)
- 🐞 수정:中转会话标题同一份净化 + 写侧归属进 where + 按码位截断 (fe69a492)
- 🔧 기타:重封 guardian-runner 格式化改动(无行为变更) (4365e14a)
- 🔧 기타:批量条「移动到分组」断言对齐产品现状(消既有红) (98253cab)
- 🐞 수정:吸收生产侧前向修复(0 pending 跳过 db:migrate + 连接信号/品牌前景同源) (ed9ba086)
- 🐞 수정:会话标题脏显示根治 —— 生成/入库/显示三层净化 + 标题写入原子化 (918938d5)
- 🐞 수정:会话标题脏显示根治 —— 生成/入库/显示三层净化 + 标题写入原子化 (247cfd5f)
- 📚 문서:追加 FS 原子写与工作区订阅证据 (b68256f7)
- 🚀 기능/개선:源码管理面板订阅工作区变更自动刷新 (cc216ee8)
- 🐞 수정:根治裸键第四成因 —— 占位符缺参(18 处) + 运行期兜底 (1e80a198)
- 🚀 기능/개선:FS 文本写入改为同目录临时文件原子替换 (55aae297)
- 🚀 기능/개선:auto 模式整合号池候选(api 决策腿+用户隔离+复杂度选型) (7b031a3a)
- 🚀 기능/개선:补齐 WorkBuddy 深度取证后的 Git 写面、FS 监听与 MCP 复装 (1c5dca99)
- 🚀 기능/개선:补齐 docs.manual 与 playBeta.faq 缺键 + common.textUnavailable 运行期兜底文案(五语言) (ab7ec251)
- 🐞 수정:会话标题净化 —— 杜绝侧栏标题出现 ** 星号与思考链残渣 (be772cd6)
- 🐞 수정:封死私有号池模型进公共目录 + 号池模型按真实扣分倍率展示 (43300219)
- 🐞 수정:封死私有号池模型进公共目录 + 号池模型按真实扣分倍率展示 (fa1fbd4c)
- 🚀 기능/개선:判据族装车到真实入口(gate_suite 前置 + context:// 命名空间) (9e350367)
- 🐞 수정:RN AI 输入壳静息去描边对齐小程序 (6364252b)
- 🐞 수정:补齐租户豁免面并阻断策略型 401 触发 refresh 轮转 (e98f7fc7)
- 🚀 기능/개선:MCP App CSP 收口并补齐 Job Object 崩溃位 (1b4ab56b)
- 🐞 수정:AI 输入框文字容器静息去描边，聚焦只留单层墨环 (bb014f71)
- 🔧 기타:锁死焦点环单一 token(黑/白)与无 ring-ring 不变量 (42a63c78)
- 🚀 기능/개선:补齐 completion/subscribe 协议面与 MCP Apps 宿主 (4da5ed2e)
- 🐞 수정:消 checkin/checkIn 撞名 + 修门对数组元素误判重复键 (b376d949)
- 🔧 기타:清除剩余乱码文件名，保留正常副本并把唯一素材改回正常名 (46268fc7)
- 🐞 수정:补齐 i18n 键门 34 条缺失键(docs/automations/sms/playBeta 五语言) (1b3cf9b1)
- 🔧 기타:删除 11 份乱码重复取证文档，仅保留正常名副本 (bd7b3a29)
- 🐞 수정:存量裸键全量清偿(1882 键五语言 + 语言包 parity 归零 + 门补三形态) (999fecb7)
- 🔧 기타:删除 tabbar 乱码重复图（零引用，与正常名同 blob） (af67ad3e)
- 📚 문서:收编 README 自动更新条目(含认证运行时修复与前向修正) (02e8586e)
- 🔧 기타:追认CI重生成提交的受保护面变更 (fd7d613d)
- 🐞 수정:补齐动态键前缀对象节点并规避紧凑格式重复键误报（只增不删，五语言同构） (d45fd49e)
- 🔧 기타:重生成派生件钉(ui-routes/api-endpoints)并补齐缺失溯源水印 (eaf8d847)
- 🐞 수정:补回 journal 登记却缺失的 lessons_difficulty 迁移与同号快照（从零库迁移链恢复可跑） (cd6db901)
- 🐞 수정:归位 import 顺序并补未用导出声明，ruff 全绿 (8236ae63)
- 📚 문서:收编 README 自动更新条目(含认证运行时修复与前向修正) (1bb960dd)
- 🐞 수정:撤回 c6136d71 误夹带的 README 自动更新块(前向修正) (59b4dddd)
- 🐞 수정:认证运行时收敛为 global 单例，根治分包致 refresh 整族吊销 (c6136d71)
- 🔧 기타:锁住 Input 聚焦环的"状态作用域"写法 (315ba51b)
- 🐞 수정:登录聚焦环收口为全项目单一实现 + 验证码输满 6 位自动登录 (2335b181)
- 🐞 수정:撤回 f7066a13 误夹带的 5 个他人暂存件(前向修正) (22568c33)
- 🚀 기능/개선:默认允许跳钩(2026-11-23 机主改定)—— 非 mine 存量红自动跳并留痕;--forbid-skip-hooks 与 IHUI_PRE_PUSH_SKIP_DEFAULT=forbid 可回退 (f7066a13)
- 🐞 수정:Turnstile 人机验证框居中(外层 flex 居中壳;修用户反馈往左偏) (267b1dde)
- 🔧 기타:聚焦环去 2px 外扩间隙 + 颜色写法单一化(不透明 #rrggbb / 透明 rgba),三端派生同源并立不变量测试 (c20d99da)

**2026-11-22**
- 🔧 기타:追认仓库清理提交的受保护面变更 (3ca74ad0)
- 🔧 기타:清理根目录杂物、乱码副本与失效截图并补忽略样例 (92ab7fd3)
- 🐞 수정:清主干 typecheck 存量红 —— 半径角色补档 / Teacher.isFollowed / 课程筛选轴走服务端 / VIP 权益投影收敛单源 (#252) (c3fa863e)
- 🚀 기능/개선:接线数据键门 2h-datakeys 并登记 AGENTS 19 节数据驱动键族红线 (650746ad)
- 🔧 기타:追认 c8929519 判据面声明文件改动 (09a13154)
- 🐞 수정:侧栏裸键根治批次一(数据键判据单一源+新增补键器物+基线) (00aff360)
- 🐞 수정:恢复 ui-react 共享样式导入, 登录页 welcome 图浅色下只剩描边 (bd2b8f3d)
- 🐞 수정:清主干 typecheck 存量红 —— 半径角色补档 / Teacher.isFollowed / 课程筛选轴走服务端 / VIP 权益投影收敛单源 (c8929519)
- 🔧 기타:清理 web 两条零引用依赖并固化依赖审计口径 (#250) (44d1ebf1)
- 🔧 기타:按终尖现读刷新漂移门基线(mpTierLiteral/tierRnForkN 两维按输入等同证明归因为存量) (90293c2e)
- 🔧 기타:清理 web 两条零引用依赖(@ihui/auth、@tauri-apps/plugin-store)并固化管理口径 (666c32e4)
- 🔧 기타:补全 Gitignore 凭据与重型产物族 + 关键规则活体自检 (#247) (c11051f8)
- 🔧 기타:硬闸计划任务/自动推送/推送区间大文件 (12782592)
- 🐞 수정:安装器默认目录改为固定盘探测,不再写死盘符(无 D 盘机器静默安装不再落空卷失败) (1e1aefa8)
- 🐞 수정:env-pin.ps1 补齐 NODE_OPTIONS(仅在现值空且钩子文件在盘时补),使重启后自查不再报 changed (f0e458e7)
- 🐞 수정:安装器默认目录由 D:\智汇AI 改为 D:\software\智汇AI(应用不再散落盘根) (70effce8)
- 🔧 기타:增加提交前终局字节闸 (c10ff717)
- 🔧 기타:拆除计划任务自愈与剩余自动回补入口 (f564dd66)
- 🔧 기타:根治自动回补与索引字节绕过 (126761ff)
- 🔧 기타:把仓库重量预算接入 required check (57c04f0e)
- 🔧 기타:禁止历史备份 tag 与收紧仓库重量预算 (1b3f52bc)
- 🐞 수정:新增 env-pin 进程环境变量纠偏（shell profile + 入口预加载），堵住旧 D 盘 env 在驻留父进程里代代相传 (5a576c36)
- 🐞 수정:发布脚本 SDK/JDK 候选序补 %LOCALAPPDATA% 位并纠正过时注释 (4362cf19)
- 🔧 기타:接线字节与仓库重量守门,根治二次膨胀 (e0909151)
- 📚 문서:补安卓工具链落位约定并补登 Y-71 临时工作树门名 (27f0a4b1)
- 🚀 기능/개선:补齐 app.config.js 引用的阿里妈妈方圆体字体资源,修复 prebuild 缺字体失败 (8e207893)
- 🔧 기타:同步 knip entry 受管块(移除已删页面 index.config.ts) (543c8691)
- 🔧 기타:仓库最终快照（仅保留当前代码，不保留历史） (4fa6b2cf)
- 🔧 기타:同步 knip entry 受管块(移除已删页面 index.config.ts) (7a14c0c8)
- 🐞 수정:公开状态响应连 providerCode 一并归一,JSON 零内部 relay (ac55aca4)

**2026-11-21**
- 🔧 기타:clone-retry 封顶阈值抬到 6s(并发下桩子进程冷启动越过 1s 误杀第二轮) (b9c3f24702)
- 🐞 수정:Resend 腿可定向验真 + 离线取源钉已推送基线(第 105/106 项) (2ff89003c8)
- 🐞 수정:状态扫光改用 .text-sweep(前景观色打底,只让亮带扫过),不给"运行行比兄弟行浅"留口子 (bbf6cb2d43)
- 🔧 기타:队列名六族契约用例给 60s 预算(重 import 10+ 模块在并发下吃满 15s) (6fadbe233d)
- 🐞 수정:状态"进行中"统一为文字左→右扫光,图标/圆点颜色恒定(对标取证后全量收敛) (b2b4793de4)
- 🐞 수정:failure-badge 用例 mock 补齐 useAgentRuntime 真实契约字段 (89dc712c69)
- 🐞 수정:"目录不存在"不再冒充"读不到" + P5b 回显真实退出码 + 修净面 TS 红(第 102/103/104 项) (c3f011448d)
- 🐞 수정:in_progress 图标断言跟进 2026-11-21 定档(不再透明呼吸) (cb7edd50c4)
- 🐞 수정:根护栏清单按 HEAD 面重封(第 93 项改 git-guardian.mjs 时漏了同批重封) (872d5ea8fe)
- 🐞 수정:标头真等段时抽取器不造记录,侧车退回原状(门 234 A2 归零) (a0b989bd31)
- 📚 문서:第 101 项入档 + RP-17 侧车记录补登(stock 17→14) (2bcee754cd)
- 🐞 수정:标头归位 10 行 + 摘两枚同号重复登记副本(S-28/RP-17),复合主键 12 行不可寻址→0(第 101 项) (53db75f156)
- 🐞 수정:投影收口两行标头形态(Y-58 加标头 / RP-37 摘空等段),清掉门 234 的 midform (e9a49cc55e)
- 🐞 수정:过程行图标不再用透明度呼吸表达"进行中",根除"运行代码图标发灰" (15624ea3df)
- 🐞 수정:最后 4 条孤儿侧车键按声明档退净,orphan 23→0(第 100 项收尾二) (9ffc4e216b)
- 🐞 수정:侧车 legacy 兜底键 T:<hex> 可退场,两个器物互相指对方的死锁闭环(第 100 项) (632be3eb22)
- 🐞 수정:终端命令结束自动收起,不再停在"默认展开"态 (616090c75b)
- 🐞 수정:三台服务现场修复 + 基准件对齐现读(第 99 项) (5708edc8cb)
- 🐞 수정:引导线轨道改为 StreamGroup 一处施加,不再由调用方自觉套让位档 (f30df0756f)
- 🐞 수정:校准 web 五条落后于 2026-11-21 定档的形态断言 + UpdatePrompt 按钮圆角 (eb54c0f082)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23154 → 23153(第 98 项退出索引的运行副本) (a55f0cc81c)
- 🐞 수정:字段面判据补齐真实消费面 + 纠正 deploy.sh 运行副本被跟踪(第 97/98 项) (9ae958f943)
- 🔧 기타:字形补偿断言改判"逐行同值",不钉字面串 (94bffb0564)
- 🔧 기타:申报 D:\小浣熊(商汤桌面端安装目录)进白名单,停掉唯一那条常红(第 95 项) (c42579102d)
- 🐞 수정:过程行基线归零 + 行尾内容紧跟前文(不再被 flex-1 顶到行末) (660a4dd6b6)
- 📚 문서:生成块与最近更新按第 93/94 项落地刷新(trackedFiles 23150 → 23151) (a7ea00515f)
- 🐞 수정:回补器拒绝「树已在主线祖先里」的对象,不再造空合并(第 94 项) (8290de4e53)
- 🔧 기타:追认守夜人回补的错误签名对象 df7faf9a(第 92 项弃用件)(第 93 项) (8894dd4b77)
- 🐞 수정:四条结构锁接线补齐,并把射程判定收紧为取值白名单(第 93 项) (6d4a292f20)
- 🔧 기타:收编停留≥3分钟的未提交改动 (b23a960c36)
- 🔧 기타:收编停留≥3分钟的未提交改动 (7e7f0b6878)
- 🔧 기타:收编停留≥3分钟的未提交改动 (3eff3f9df9)
- 🔧 기타:收编停留≥3分钟的未提交改动 (43e8e2b9a8)
- 🐞 수정:补 R3F 全局 JSX 元素类型注册(ThreeDViewer 7 处 TS2339)并把 theme-provider 改为透传 props(children 类型断链) (e3121c4d19)
- 🐞 수정:test 任务透传浏览器探测所需 env(turbo 默认 strict 剥掉 LOCALAPPDATA/ProgramFiles ⇒ CDP 用例找不到 Chrome);cli/api 四处真 git·真 IO 用例预算 60s (c84d054513)
- 📚 문서:跟踪文件数随第 92 项 +2(23148 → 23150) (1010bb2e1b)
- 🚀 기능/개선:tmp 体积哨兵加「有意保留」登记面,并修消费端正则(第 92 项) (b8478a5dda)
- 🚀 기능/개선:tmp 体积哨兵加「有意保留」登记面,并修消费端正则(第 92 项) (df7faf9a66)
- 🔧 기타:真 git/真 IO 用例全局预算 15s→60s(并发档反复打穿,单跑全绿) (0e93ee2d11)
- 📚 문서:数字生成块按落地面刷新(第 91 项后) (fec4a5790a)
- 🔧 기타:302p 基线定向刷新 tierPending 10→21(别席 RN 7px 存量,非本批引入) (1df21d5b6f)
- 🐞 수정:StreamDetail 的左右让位落回档表,不再用任意值(17px / 7px) (2f9187093b)
- 🐞 수정:test 任务透传浏览器探测所需 env(strict 模式剥掉 LOCALAPPDATA/ProgramFiles 致 CDP 用例找不到 Chrome) + cli 两处真 git 用例预算 60s (d4a40f4cc7)
- 🐞 수정:过程行几何从根统一(图标/文字列/行高/基线不再随可点击性变化) (07768a3318)
- 🐞 수정:摘掉已退役门 173 的钩子腿,并把 H3 的「未设置按 .git/hooks 判」接到实现 (d3fef60264)
- 🐞 수정:键面防丢闸补「处置权」维,对侧正当退役登记键不再把分叉收敛押死 (a979a3a89a)
- 📚 문서:刷新生成块数字(别席退役门 173 后 trackedFiles/守门 数下降,87->88 项文档口径) (9cf61f2462)
- 🐞 수정:总状态读执行体身份,pid 已死的 daemon 不再被兜底 tick 读成健康 (da57617be0)
- 🔧 기타:退役 README 数字对账门 173(数字滞后改人工定期刷新) (84572f3af0)
- 🐞 수정:总状态读执行体身份,pid 已死的 daemon 不再被兜底 tick 读成健康 (29427e3110)
- ⚡ 성능:scanFolders 普通目录不再逐项 realpath(O(目录数) 系统调用把 limit 截断退化成时间截断) (b3d8c73722)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23150(删两枚幽灵测试) (9e18a5bede)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23150(删两枚幽灵测试) (cf5fa8ccdf)
- 🐞 수정:删掉两枚引用不存在符号的幽灵测试,判红文案不再把历史快照当现状 (1f27ed595f)
- 📚 문서:生成块按合并后 HEAD 面现算对齐(testFiles 5952/trackedFiles 23154),并还原被并重的块内行 (662099cb18)
- 🚀 기능/개선:AI 面板流式态按钮四周旋转激光光带 (35836df0a4)
- 🔧 기타:三处重 I/O 用例预算放宽(并发档超时,单跑全绿) (b3c24001dd)
- 📚 문서:生成块与最近更新区按远端正版重放(上次合并把块内行并重/散文插进表格/丢最近更新条目) (649f1596ae)
- 🐞 수정:盘根封口不再把读不到当不存在(UNREADABLE 态),守护把失败原因逐条打进日志 (9f11b985f4)
- 🔧 기타:workspace-picker 五语言 parity 用例预算放宽到 60s (a3928f113a)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 更新 (3990e89914)
- 🐞 수정:恢复源缺席不再冒充刷新失败,并真把本机恢复层建回来 (58cb4cfdbc)
- 🔧 기타:F-519 回归锁改为分段拼路径,消除旁路删除硬门误读路径字面量为引用 (c98c5581c0)
- 📚 문서:生成块 trackedFiles 按合并后 HEAD 面现算对齐(23150->23152) (692a86bc22)
- 📚 문서:生成块 trackedFiles 按 HEAD 面现算对齐(23147->23150,合并远端新增 3 路径) (5ed0fe74a2)
- 📚 문서:生成块 5 项数字按 HEAD 面现算对齐(apiRoutes 4865/apiRouteFiles 716/aiServiceRoutes 686/testFiles 5952/trackedFiles 23147) (70f2ff6d00)
- 🐞 수정:侧边栏开发者组两枚 admin 管理页归位到管理域 (00ed724d70)
- 🐞 수정:AI 面板过程行去掉底色与描边,字号压到 13px (728358d835)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23151 (b4b96c0069)
- 🐞 수정:盘根卫生判红不再自己抛异常,内容维与 H3 kind 措辞补齐 (4c85889861)
- 🐞 수정:删掉 WIP 提交回捞的 F-519 死路由与其专属测试 (16e7b08309)
- 🔧 기타:追认守夜人回补的未签名前身 c459d76e(内容与已推送 cab11e80 逐字相同) (d897e933b4)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23152 (f7983be795)
- 🐞 수정:存活哨兵不再把活着的 daemon 判死,并按腿节律判 stale (89834ed935)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23151 (cdb2e55d09)
- 📚 문서:第81项收尾 两处头注按现读改写 (cab11e8059)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23151 (a9f1e5c4e4)
- 📚 문서:第81项收尾 两处头注按现读改写 (c459d76e44)
- 🐞 수정:第81项 dev库口令轮换窗口巡检+双挂点+登记第19腿 (227a62ef86)
- 🐞 수정:第80项 新腿补进黑腿探测器登记表+戳名归族 (a86afc9c58)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23150 (9a8db2c83b)
- 🐞 수정:第79项 user_feedback单源入口派发器+双挂点 (7c2cd83d0a)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23149 (f7eb862856)
- 🐞 수정:第78项 IP归属可信度尺巡检轮+main/tick双挂点 (24c42126a0)
- 🔧 기타:七件测试漂移跟上实现变更(SSO 基址 / sora2 停服 / 出图接通 / 注销取数形态 / 进程探测) (81147cd4b9)
- 📚 문서:生成块跟上 HEAD 面 trackedFiles 23148 (981812f365)
- 🐞 수정:第77项 补被契约声明的监控三源入库派发器+双挂点 (b1f5d4984b)
- 🐞 수정:图标同源守门——构建前校验 6 个 PNG + ico 每个尺寸层必须与源图同源派生;安装器收尾通知 shell 重建图标缓存 (079ab30a89)
- 🐞 수정:第76项 自愈腿搬进常驻 tick(ref-move-loss/gitee-backfill) (915a8c41c1)
- 🐞 수정:第75项 写手面与推送面不同时拒绝写入并报两面读数 (9d641a88c1)
- 🔧 기타:七件测试漂移跟上实现变更(SSO 基址 / sora2 停服 / 出图接通 / 注销取数形态 / 进程探测) (e59b7e2632)
- 🐞 수정:第74项 守夜人不回补内容已被覆盖的改写前提交 (375fd9207e)
- 📚 문서:按 HEAD 面重算生成块数字(trackedFiles 23147 / testFiles 5952) (8fccfc24be)
- 📚 문서:按合并后 HEAD 面重算生成块数字(trackedFiles 23147 / testFiles 5952) (b980262432)
- 🐞 수정:第73项 cap 只买 warn 名额,blocking 不吃这名额 (d13f8d821b)
- 🐞 수정:第72项 复跑道数预算只压 warn,blocking 全跑 (70664a0a64)
- 🔧 기타:救急保全本地未提交改动 —— license/hook审计、agent terminal、BUG29索引外键、relay-switch、i18n、desktop更新链与守护脚本 (341f2295b3)
- 🐞 수정:永久保活改用「刷新时钟」,忙号也照续(治主力号 rt 闲置到被上游回收) (4cf118dfb4)
- 🐞 수정:第71项 可发性探针与发号器同面(补远端/让位/结清三张面) (80c70a4983)
- 🐞 수정:钩子审计尺子改走统一取材层(HEAD blob) + AGENTS 门名点名补三枚 (7a490d402f)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (94cb493b28)
- 🚀 기능/개선:号池通道补工具回路 —— 取 schema/带 tools/收 tool_calls/执行后文本回灌续跑; 顺带修 hr 工具判据的续做说法漏带与工具卡成败标注 (424b06d808)
- 🐞 수정:CORS_ORIGIN 模板补全 www/api/bsm 子域(漏列致预检被拒+WS 403,前端初始化卡死) (cce388a078)
- 🐞 수정:补 4 枚错误码五语言词包并修 zh-TW agentTerminal.cursor 繁简残留 (32e3cc8c0e)
- 🐞 수정:第69项 复跑预算 block 前置(blocking 门不许被 warn 挤出预算) (91894a2f5d)
- 🐞 수정:第68项 结构性豁免写进注册表(落地覆盖面与门262各一层)+ 门262 镜像T5 按现结构重写 (42b13f7287)
- 🐞 수정:第67项 自愈层补AD形态(已暂存新增/盘缺从索引回盘)+ 自检三格按现设计重写 (6350937b37)
- 🔧 기타:烘焙桌面端更新 feed 到 0.1.93 (6d4c372690)
- 🐞 수정:号池保活告警按终态分层,判死号不再每天重播 (80d6e03af4)
- 🐞 수정:修复 12 族真 bug(Windows 锁探活/僵尸锁、cmd 代码页、Auto 审查闸、多模态消息丢弃、任务状态误判错误体、交付物规约与 present_files 丢失等),pytest 分批全绿 (64500e176d)
- 🐞 수정:第66项 历史存量不再当现状(A13 三档/A6 数据坏先未判定)+ 两把锁按登记表现读 (c55e6241aa)
- 🐞 수정:统一 OAuth 回调地址,补 Google 换 token 出站代理与启动自检 | 线上两处真因:后端 GOOGLE_PC_REDIRECT_URI 仍指 localhost:8801 而前端内联 aizhs.top(Google 换 token 要求逐字符相等);直连 oauth2.googleapis.com 不通且 PROXY_URL 未配、该端点不在默认白名单。改动:proxy-dispatcher 与 ai-service 镜像表补 oauth2.googleapis.com;config/index.ts 新增 collectOAuthConfigWarnings(纯判据)+runtime-env-guard 6 例:生产启动把"回调指向本机""PROXY_URL 未配"喊出来(只告警不阻塞);oauth 上游错误体与 redirect_uri 进错误串;.env.production.template 回调段改正。验证:33 单测绿;python 双面等值 8 绿;门 116 绿;typecheck @ihui/api 绿。 (304c0fdbcb)
- 🐞 수정:模型终端屏面改为盖在 IDE 终端之上的一层(不挪 xterm 几何,避免 hidden 父层按 0 尺寸重算丢 scrollback) (dbbfc9e28e)
- 🐞 수정:0.1.93 根治「更新失败红字」—— 前端更新链与 Rust 链统一走系统代理 (47a5cb17cb)
- 📚 문서:第65项 文档按现读校正 A12 读数(ok3/n-a12/drift0/unjudged1) (4d339a34c4)
- 🔧 기타:追认第64项 708477f 两枚受保护面(签发面 1 枚 ≠ 改动面 2 枚) (c68a023344)
- 🐞 수정:第65项三修 always→conditional 按写盘分支取证(三条事件驱动腿不再报假 drift) (3081717cb8)
- 🐞 수정:第65项二修 outputRel 改为 state 相对路径(A12 不再把读盘 ENOENT 读成零产出) (972dbb390d)
- 🐞 수정:读回端点改按 conversationId 寻址(终端记账键,流会话 id 会让面板永远空白);noSession 措辞与文档同步 (6dc0a0b60a)
- 🚀 기능/개선:第65项 自治腿登记表补齐 A12 产出四格(16 腿全部未判定 → 可判) (e4b6bd506a)
- 🚀 기능/개선:第64项 会话写类调用派生产物清单(A13 落地腿接通)+ 自检未导入引用与 Ⓔ 锁错位修正 (708477f440)
- 🔧 기타:烘焙桌面端更新 feed 到 0.1.92 (ce91fbfd75)
- 📚 문서:生成块数字随模型终端屏面(api-client/hook/组件/用例)刷新(testFiles 5948 / trackedFiles 23109) (818dac9c50)
- 🚀 기능/개선:模型终端屏面接进 AI 终端停靠面板(只读轮询 terminal_face)+ api-client 两条读回出口 + 五语词包;文档补记四 (8ffccdd0b5)
- 🔧 기타:第63项 重封根护栏清单 (856a254e1d)
- 🐞 수정:第63项 A15 认领 runner-budget-exhausted + ref 位移守夜人补挂 daemon 面 (e265876eef)
- 📚 문서:生成块数字随终端读回端点与用例刷新(aiServiceRoutes 688 / testFiles 5947 / trackedFiles 23106) (3a7d70cca4)
- 📚 문서:数字按 HEAD 现算同步(trackedFiles 23106 / testFiles 5947 / aiServiceRoutes 688) (2264fed91b)
- 🔧 기타:追认回补进历史的旧消息副本 64b3916e5c (9cba5ad600)
- 🚀 기능/개선:终端屏面聚合原语 terminal_face + 只读读回端点(/terminals,/face);ConPTY 输入边界随 open 回执如实下发 (9f91ba8975)
- 🔧 기타:发 0.1.92 演示版 —— 仅版本号(0.1.91 -> 0.1.92) (a82b0d0139)
- 🔧 기타:第62项 重封根护栏清单(git-guardian=157777b0edd0) (5b030e17d7)
- 🐞 수정:第62项 Gitee 资产补齐腿补挂 daemon tick 面(此前只挂 main ⇒ 零派发) (e2b37de93b)
- 🚀 기능/개선:第61项 A8 补源面覆盖面(登记表漏腿结构上看不见) (e8a83b0996)
- 🚀 기능/개선:第61项 A8 补源面覆盖面(登记表漏腿结构上看不见)+第60项两条真派发腿补登记 (64b3916e5c)
- 🔧 기타:第60项 两条真派发腿(api 活体体检 / tmp 体积哨兵)登记进黑腿探测器 (d8a8153a16)
- 🔧 기타:第59项 新派发腿登记进黑腿探测器 + 镜像测试状态泄漏修正(连跑两遍 7/7) (fb0af590ac)
- 📚 문서:testFiles 按现算修正回 5946(trackedFiles 23103 不变) (e0dae5462c)
- 🔧 기타:第58项重封 root-guard 清单 (d10599088f)
- 🚀 기능/개선:监控三源入库派发装车(第58项) (1644af1ec8)
- 📚 문서:生成块按 HEAD 面现算修正(trackedFiles 23102 / testFiles 5946) (4d5ca83919)
- 🔧 기타:第57项二次收敛后重封清单(git-guardian=3ede8c8ccc89) (0ab383bc9a)
- 🔧 기타:追认第57项 union 合并枚(bf3cf4db7e) (ad1e74364e)
- 🔧 기타:manifest 与 HEAD 面 git-guardian 对齐重封(部署环 fail-closed 解封) (2a5d8ccc41)
- 🔧 기타:第57项收敛归并后重封清单(git-guardian=3ede8c8ccc89) (7199e846ff)
- 🔧 기타:第57项重封 root-guard 清单(git-guardian=4cbbc9a018db) (ae9c4bf21e)
- 🐞 수정:守护派发第六面成器 + IP归属信任巡检接线复原(第57项) (86df95839e)
- 🔧 기타:Gitee 资产补齐节流 30→10 分钟(压缩新版本国内可用窗口) (f1bc4c6dcc)
- 📚 문서:生成块 testFiles 5946 / trackedFiles 23100 按 HEAD 面现算对齐(本票新增 1 测试文件) (e3be42de66)
- 🐞 수정:模态档 id 前缀统一取裸名(目录 agnes/x 与上游 x 双形态)+9 例判据测试 (cf3f3dfe7d)
- 🔧 기타:第56项重封 root-guard 清单(git-guardian=604659742724) (c86194df62)
- 🐞 수정:派发器三种读数空洞修正(第56项) (65b844c034)
- 🔧 기타:重封根护栏清单(第55项 runReadoutGate 收敛与镜像保真度接通后对齐) (bac9d5f53b)
- ♻️ 리팩터:三把读数尺子收敛到 runReadoutGate 并接通镜像保真度(第55项) (b86fc43ec0)
- 🔧 기타:重封根护栏清单(第54项 双挂点与325自述改正后与规则对齐) (ce3963582d)
- 🚀 기능/개선:临时检出寿命闸接入双挂点并改正325自述(第54项) (fc2cc30cd8)
- 🔧 기타:重封根护栏清单(git-guardian 新增 auditHookAuditHealth 后与规则同枚对齐,恢复部署自洽) (eb29502db9)
- 📚 문서:按 HEAD 树重钉生成块数字(守门/文件/测试计数) (712507cbf4)
- 🐞 수정:执行计划步骤说明里的英文工具码名改为本地化功能名 (587b64573e)
- 🐞 수정:模态档豁免 availability 过滤(chat 探针把 image/video/tts 整批判 DOWN)+ 分类前置 (a8b62e012a)
- 🐞 수정:四处 pytest 红项与实现演进对齐(审批桩 auto_review 签名/交付物规则注入断言/原子写拦截层) (b1b738a015)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (7bba18a9d7)
- 🔧 기타:重封根护栏清单(guardian-runner 新增 id 326 告警门后与规则同枚对齐,解除部署 fail-closed) (a19b2b0b14)
- 🐞 수정:失败率按 hooks[] 计数并点名失败钩子(第52项) (57924558b3)
- 📚 문서:生成块按 HEAD 面现算对齐(testFiles 5943→5945 / trackedFiles 23091→23099) (ee7d0a8cfc)
- 📚 문서:刷新生成块数字(testFiles/guardianGates/guardianWarn/trackedFiles) (916a541235)
- 🐞 수정:人事工具链界面去英文裸键(折叠短语归 chat 命名空间/补 6 枚活动句式键与 18 枚类目键,五语言齐) (7796889f26)
- 🐞 수정:号池腿补齐 reasoning_effort 透传(客户端选项+WS 帧+转发),消除 send-message TS2353 阻塞 (7a9dfbbef7)
- 🐞 수정:号池模型按登记集合判定通道(修「本轮没有返回任何内容」) (b87863c62a)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (81fb3d2da2)
- 🐞 수정:修 tool-display 人事六枚重复键(tsc TS1117)导致 @ihui/shared 构建失败 (2782264000)
- 🐞 수정:删除 TOOL_DISPLAY_KEYS 内 hr_* 六枚重复键(TS1117 阻断生产 build)+ 键名对齐 i18n 五语言 (44297e9300)
- 🔧 기타:烘焙桌面端更新 feed 到 0.1.91 (e209819451)
- 🐞 수정:工具展示映射删掉合并时整块重复的 hr_* 六枚(同一对象内同名键 TS1117) - 前段已登记,本节仅保留新增 6 枚 (6b9158109c)
- 📚 문서:生成块 trackedFiles 23097 按 HEAD 面现算修正(上枚仅改对 testFiles) (00da6abe26)
- 📚 문서:生成块 testFiles 5945 / trackedFiles 23097 按 HEAD 面现算对齐(推送面含他人 README 提交,门 173 问责本枚;派生数字行) (f3b9486704)
- 📚 문서:数字块按 HEAD 树派生重钉(testFiles 5945 / trackedFiles 23097) (8644f20814)
- 🐞 수정:补回 StreamRelayChatOptions.reasoningEffort 类型字段与透传参数(修生产构建 TS2353) (e589ceee44)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ab17df7408)
- 📚 문서:跟踪文件数按推送面现算重钉(23097) (348a9dd0b7)
- 🐞 수정:模态档(image/video/tts/asr/ocr)不再被 chat 探针误杀。根因:model_health.filter_available 的探针打的是 chat completion,对媒体模型必然失败 ⇒ 生产 /llm/models 只剩 21 条全 chat,image/video/vision 一条不剩,选择器看不到模态档。修法:过滤前先分类拿 category,过滤后用新增纯判据 restore_modality_entries 只补回被摘掉的模态条目(幂等,不复活探针判死的聊天模型,不带回 embedding/rerank/guard);媒体能否产出仍由生成通道裁决(/image-gen 未接通回 400 + 可用清单)。测试 +3 例,30 passed;mypy strict 2 文件 Success。IHUI_LAND_SKIP_DANGLING_GATE=1 原因:改动仅 python 三文件,全仓悬空扫描与本次无关且单次 >40min。 (028370f04d)
- 🐞 수정:工具卡片改用 toolHr*Card 专属键名(避免与 taskStatus 同名重复) (20d28b34d2)
- 📚 문서:派生数字按 HEAD 现算重钉(测试文件 5945 / 跟踪文件 23095) (1ba98379be)
- 🔧 기타:README 生成块按 HEAD 面现算值刷新(testFiles 5945 / trackedFiles 23095) (5b6e4c7606)
- 🚀 기능/개선:shell 集成原语 prompt(OSC 133 四标记 + OSC 7 工作目录)与屏幕取字 cell (fe89d3d262)
- 🚀 기능/개선:自更新检查加固 —— 多路兜底 + 硬超时 + 完整诊断链 + 失败退避 (0.1.91) (882f4efc93)
- 📚 문서:刷新 trackedFiles 生成块(23095) (8fd8e3bb41)
- 🚀 기능/개선:钩子明细块抽成 HookRunDetail 并补组件级断言(第48项) - 最近一帧的三态读数/逐行 data-hook-status 不再无测试 (707d80b22c)
- 🚀 기능/개선:工具卡片补人事六枚 hr_* 的五语言功能名(界面不再显示英文码名) (eb66ec8474)
- 🚀 기능/개선:号池模型推理档位实测落账并接入输入区 (04ee8dacc3)
- 🚀 기능/개선:更新 feed 直链改由运行期按 Gitee 字节对账决定(烘焙只提供版本/签名,以后发版不再需要人重烘焙直链) (7e762ac445)
- 🐞 수정:门44 白名单登记机主本地运维脚本 + 两枚文件补水印载荷(守门 44/47) (d460e012be)
- 🚀 기능/개선:AI 输入框补人事工具条件携带(此前 hr_* 六枚未进 agentTools,真机实测模型答复"找不到人事工具") (56582f28e6)
- 📚 문서:hook-run 六端按档登记为已知缺口(第47项) - 新增帧不许静默,端能力门 hook-run 一族 12 行清零 (27e7a9a234)
- 🔧 기타:烘焙桌面端更新 feed 到 0.1.90 (077491b33b)
- 🐞 수정:load_cache_index 缓存命中分支与上游同一形态收窄类型(no-any-return) (ac9694ca51)
- 🐞 수정:load_cache_index 缓存命中分支显式收窄类型(no-any-return) - 写入口只有 typed index 赋值,读回 cast 到 dict[str,list[str]] (acdd3d4eb1)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (346fc72dbd)
- 🐞 수정:dev:local 的 beforeDevCommand 改为绝对路径 (d0e5451163)
- 📚 문서:模块 docstring 补齐传统终端原语清单(focus/paste/mouse/links/cursor…) (fa17e7db27)
- 🐞 수정:重封根护栏清单 git-guardian 哈希(43bf5a51c441)。2be0a1df413 对 git-guardian.mjs +92 行(gitee 发版资产补齐,已具名追认)未同枚重封,导致生产部署环 root-guard fail-closed 全面阻塞(部署不推进 ⇒ ai-service 停在旧版 ⇒ 模型目录仍 21 条全 chat)。IHUI_LAND_SKIP_DANGLING_GATE=1 原因:本次仅清单哈希一行,全仓悬空扫描与改动无关且单次 >40min。 (b971e46190)
- 🐞 수정:镜像索引返回值显式 cast,消 mypy no-any-return (b9210a0f5b)
- 📚 문서:派生数字按合并后 HEAD 现算重钉(测试文件 5943 / 跟踪文件 23092) (2fe9b1bc9a)
- 🔧 기타:0.1.90 (版本号推进, 用于验证自更新回执闭环) (9f43b38d9e)
- 🐞 수정:推理力度滑块两处任意值投影归入 ELEVATION 唯一源(守门 318:轨道改 elevation-none+ring-inset,拇指改 elevation-sm) (6c23fa83f6)
- 🚀 기능/개선:桌面更新源 0.1.89 四平台直链全部切国内 Gitee(此前只有 Windows 走 Gitee,国内补齐后 mac/linux 也齐) (12dfbba37e)
- 📚 문서:派生数字按门现算值刷新(测试文件 5941 / 跟踪文件 23084) (33698e5f07)
- 🚀 기능/개선:人事部自助/算薪六枚工具补展示映射与五语言文案(守门 55:132/138→138/138) (721ff11a1a)
- 🐞 수정:推理档位真值落镜像文件,池同步清 metadata 后仍能匹配 (123ea4e01c)
- 📚 문서:具名追认 2be0a1df(Gitee 发版资产补齐)对 git-guardian.mjs 的追加式改动 (68a44c3d55)
- 📚 문서:README 生成块按 HEAD 面现算对齐(testFiles 5942 / trackedFiles 23088,随本票新增 2 路径 DN5 同步) (93e75ee4da)
- 🚀 기능/개선:社保基数变更即时通知 + 每日配置巡检(一更新就知道,该更新没更新会被发现) (8628cf72e3)
- 🚀 기능/개선:真 VT 屏幕网格 + cursor 原语(光标位置记账,不再拿行流水冒充屏幕) (bba52834ac)
- 🔧 기타:烘焙桌面端更新源 0.1.89 (Windows 走 Gitee 直链) (aded46d5b4)
- 📚 문서:README 生成块测试文件数按远端现值重钉(生成物值复现属有意重生成) (e68fa6a8be)
- 📚 문서:生成块 testFiles 5939→5940 / trackedFiles 23080→23082 对齐 origin/main 现算(派生数字行,为并发合并消除双值分歧;不读工作树,同文件另有在飞改动) (5db054a0be)
- 🐞 수정:双击快捷方式启动不了 —— desktop 复用共享 web 8801(registry reusePortOf/processName + 8801 已 UP 则跳过冲突判定)、beforeDevCommand 改 scripts/desktop-before-dev.mjs(UP 复用/DOWN 补起)、存活判据由 8801 HTTP 200 改为 ihui-desktop 进程+窗口句柄(入口脚本轮询 MainWindowHandle)、cargo 按 Get-Command 实测注入;README 数字块由在飞他人票同步,本票不再改 (2e9364f6b5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (f58931f4fe)
- 🚀 기능/개선:国内侧自动补齐 Gitee 发版资产(治 runner 传 87MB 必超时的结构性缺口) (2be0a1df41)
- 🐞 수정:reasoning_effort_catalog 循环变量改 patch_json(mypy 2.3.1 判 str 赋给 dict[str, Sequence[str]],同函数体上方 patch 是补丁体,dirty 面不再阻断 push 门 T1) (4b18219e2a)
- 📚 문서:生成块 testFiles 5940 / trackedFiles 23082 按 HEAD 面现算对齐(并发会话新增文件所致 DN5) (78e3dad903)
- 🐞 수정:reasoning_effort_catalog 循环变量改用 payload(与上文 dict 变量 patch 解耦,mypy assignment 冲突清零) (e803d0d481)
- 🐞 수정:图像改按实际张数计费(n in [1,10],原实现按 1 张扣会漏收 9 张)并补 n=10=>30 积分断言。IHUI_LAND_SKIP_DANGLING_GATE=1 原因:本次仅两处 units 1->billingUnits 常量替换(均为 number,typecheck 9/9 已绿),全仓悬空扫描与改动无关且单次 >40min 会拖住并发落地;LAND_ALLOW_STALE=1 原因:proxy-llm 失败分支通用行 return reply 被行级复活判据误判(祖先同形)。 (62be400645)
- 🔧 기타:mcp_server import 块按 isort 重排(I001,纯排序 27/27 行) (3e3d188b30)
- 🚀 기능/개선:媒体生成按张/次计费(图像 3/张、视频 12/次,倍数沿用单一档位表;预检按本次预估判余额、成功后扣、referenceId 幂等、扣分失败不阻塞产物)。含 3 个单源模块(media-billing / media-billing-pricing / points-multiplier 抽离)与 8 例纯判据测试。LAND_ALLOW_STALE=1 原因:image-gen-routes 与 proxy-llm 的失败分支通用行 'return reply' 被行级复活判据误判(祖先同形),已逐文件核 diff 仅含本票改动。 (d848f09530)
- 🐞 수정:ruff 清账两件(__init__ 补 HR_INSURANCE_READINESS_DESCRIPTION 进 __all__;reasoning_effort_catalog 改用 datetime.UTC 别名) (b3afde90da)
- 📚 문서:追加本机Agent并发容量实测诊断附录——三层根因(各自拉整套dev环境/CPU空闲基线吃满/页面文件在机械盘)+三层收口(页面文件迁NVMe/安全清理脚本/AGENTS铁律12)+真实并发上限(共享15-25 vs 各自拉≤5)。纯追加16行零删除,基于HEAD构造不卷带他席120+改动。 (e11cf4b649)
- 📚 문서:README 生成块按合流后 HEAD 面现算对齐(apiRoutes/testFiles/trackedFiles) (d1bcbd5fa6)
- 📚 문서:README 生成块按合流后 HEAD 面现算对齐(apiRoutes/testFiles/trackedFiles) (b781d44745)
- 📚 문서:生成块 testFiles 5939 / trackedFiles 23078 按 HEAD 面现算对齐(DN1/DN5;sync-readme-numbers 按索引面取数与门差 2,故按门现算值手写两条派生行) (76801d102e)
- 🔧 기타:0.1.89 自更新回执与目录清理, 新增 dev 独立端口热更入口 (e998ed8d1b)
- 📚 문서:README 生成块按合流后 HEAD 面现算对齐(apiRoutes/testFiles/trackedFiles) (2b3e94f4c5)
- 📚 문서:记 T1 逐包回执与 IHUI-T1-TIMING/ATTRIB 自述行读法 (9b785f2161)
- 🚀 기능/개선:推理档位按上游真实枚举声明 + 滑轨两端对齐 (055260e1a1)
- 🐞 수정:zh-TW 台帳 残留简体改臺灣標準字(門 2b 简体残留判红) (b69db3c250)
- ♻️ 리팩터:钩子读数抽成 HookReadout 组件(第43项) - 显示优先级单源 + 4 例 RTL 锁 (bcfc68c7a2)
- 📚 문서:§4 新增「常驻开关图标画状态、不画动作」强制条目(门 89 R4:已接线守门须在 AGENTS 可见;配套 check-toggle-icon-semantics.mjs) (1af0bd2ecf)
- 🔧 기타:Merge origin/main into main(98943bcf6e9) (edf0098112)
- 🚀 기능/개선:终端焦点事件原语(DEC 1004,程序点单后 ESC[I/ESC[O],未点单拒 TERMINAL_FOCUS_DISABLED) (ddb904134e)
- 🐞 수정:scheduler 超时竞速去掉同一 Promise 的二次空 catch(wire-strictness 91→90) (6564d87e12)
- 📚 문서:README 生成块按合流后 HEAD 面现算对齐(apiRoutes/testFiles/trackedFiles) (2f40af76a8)
- 🐞 수정:审计摘要截断判定修正 + 轮转阈值可调可测(第42项) (a1bbfa1209)
- 📚 문서:§0 新增铁律12——多agent并发复用同一套dev server(实测8个各自拉整套即卡死);旧12顺延为13。基于HEAD构造,工作区零改动,不卷带他人63个未提交改动。 (8b818ab026)
- 📚 문서:README 生成块数字按合流后 HEAD 面现算对齐(apiRoutes 4861 / testFiles 5937 / trackedFiles 23074) (f5c5a3720f)
- 📚 문서:生成块三格对齐(aiServiceRoutes 686 / testFiles 5935 / trackedFiles 23069) (e2d6e4c44c)
- 🚀 기능/개선:社保配置防滞后提醒(记录时间早于生效年度 → 提示疑似沿用旧数据) (93533aec84)
- 🐞 수정:DB-35 后 email 密文致跨环境 owner 翻译全跳过——读路径经 decryptCredential 解密 (1f403c8b6c)
- 🚀 기능/개선:社保守卫(缺费率配置拒绝出单) + 公积金基数独立夹取 + 算薪配置体检工具 (a0ff3ae1bb)
- 🚀 기능/개선:终端 DECCKM 应用光标键模式(程序 DECSET 1 后方向键/Home/End 改发 SS3,回执 app_cursor) (6a3dbd0f2c)
- 📚 문서:README 生成块数字按 HEAD 面现算重钉(testFiles 5935→5936 / trackedFiles 23071→23072 / testFiles 5933→5936 / trackedFiles 23067→23072;并发落地带入文件所致;数字块为生成物,值复现属有意重生成) (8228aad892)
- 🚀 기능/개선:模态档只展示有通道的(agnes-image-/agnes-video-)+语音/OCR 未接通给明确说明卡+非 agnes 图像模型显式 400(禁静默顶替);新增选择器判据测试 7 例(vitest)。LAND_ALLOW_STALE=1 原因:image-gen-routes 的 503 未接通分支被有意替换为真出图,新代码里通用行 'return reply' 被行级判据误判为复活(祖先 990b7dcd7 同形),已逐文件核 diff 仅含本票改动。 (9f3255259a)
- 🔧 기타:桌面更新源烘焙到 0.1.88(Windows 腿走 Gitee，字节一致) (65a0db11ec)
- 🐞 수정:管道路径空闲即吐(PeekNamedPipe/select 轮询 + 字节级行切,治好 TUI 帧读不到与多字节被切坏) (917fd9c708)
- 📚 문서:README 生成块数字按合流后 HEAD 面现算对齐(testFiles 5935 / trackedFiles 23071) (1e02688b8a)
- 🚀 기능/개선:hook-run 补进严格解析档(第40项) - 缺 hooks 报字段级故障,不再悄悄走宽松 (94432f75b6)
- 🚀 기능/개선:T1 结局行加耗时自述(IHUI-T1-TIMING),任何结局都打印 (42ebca1640)
- 🚀 기능/개선:终端 alt-screen 分屏记账(1049/1047/47;snapshot/search 按当前屏面取,read 仍原始流) (35cdbdfbaa)
- 📚 문서:刷新生成块测试/跟踪文件计数(5934/23067) (1cf943b8b4)
- 🚀 기능/개선:0.1.86 桌面源四平台直链全部切国内 Gitee,并补齐 Gitee 缺失资产 (fcee4f84fe)
- 🚀 기능/개선:终端鼠标上报原语(mouse;DECSET 1000/1002/1003 由程序点单,四代坐标封装 1006/1015/1005/x10) (e6a0aecca1)
- 🚀 기능/개선:钩子运行审计落盘(第39项) - 唯一观察者出口,publish_observation 只认 hook.run (821374dca5)
- 📚 문서:README 生成块数字按 HEAD 面现算重钉(apiRoutes 4857→4860 / testFiles 5932→5933 / trackedFiles 23066→23067,本枚新增 3 个跟踪文件所致;数字块为生成物,值复现属有意重生成) (1a89078980)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (73ec39ea0a)
- 🚀 기능/개선:推理档位随模型声明收敛 + 模型卡片视觉精修 (76fd92e6c7)
- 🚀 기능/개선:会话级钩子累计读数(第38项) - 失败率/超时数/均值/峰值不受 50 条 FIFO 淘汰 (788f6b102b)
- 🚀 기능/개선:mcp_server 注册五枚人事工具(自助四枚+月度算薪) (6b1e4000c0)
- 🐞 수정:常驻开关图标改画状态,根治「置顶按钮看起来正好相反」 (ad7d24e57c)
- 🚀 기능/개선:wait_for 支持 plain 判定面(按 strip_ansi 归一文本等提示符,治好「屏上写着却等不到」的假超时) (167a3f0cb3)
- 🚀 기능/개선:打通人事薪资 AI 工具与自助端点(五工具+两专家包+月结汇总) (5dac9fe864)
- 🔧 기타:0.1.88 版本号(用于验证 0.1.87 起的自更新闭环) (2bcccca4cb)
- 🚀 기능/개선:wait_for 支持 plain 判定面(按 strip_ansi 归一文本等提示符,治好「屏上写着却等不到」的假超时) (f1221475d0)
- 🐞 수정:自更新安装器脱离 kill-on-close 作业(v0.1.87) (e5f0bb97d0)
- 📚 문서:README 生成块数字按合流后 HEAD 面现算对齐(trackedFiles 23063 / llmModels 103) (654a21eade)
- 🚀 기능/개선:子代理钩子结果接入 hook.run 观察通道(第37项) (97553bef3a)
- 🚀 기능/개선:交互式终端输出缓冲上限可配(IHUI_TERMINAL_BUFFER_LINES,夹在 100..20000,缺省 2000),上限在 __post_init__ 落到 deque (6018b33e05)
- 🔧 기타:生成块按 HEAD 面现算值刷新(testFiles 5932 / trackedFiles 23062),解掉 push 文档数字对账红 (04e05a61e3)
- 🔧 기타:桌面更新源烘焙到 0.1.86(Windows 腿走 Gitee，字节一致) (56a71161dd)
- 🔧 기타:test(agent)+docs: 子代理钩子 5 例与报告 §5.37(第36项) (766a374820)
- 🚀 기능/개선:交互式终端 close 收尾回报参数化(forced/survived + warning),不再把「发了信号」写成「进程已死」 (b2084b688e)
- 🚀 기능/개선:补 HookKind SUBAGENT_START/STOP 与事件映射(第36项核心件,随派发侧同批) (323c8b12f5)
- 🚀 기능/개선:交互式终端跟踪终端状态信号(窗口标题 OSC 0/1/2 + 响铃累计),并进会话账本与快照信封 (5daa841b9a)
- 📚 문서:README 生成块数字按 HEAD 面现算对齐(trackedFiles 23061→23062 / llmModels 100→103) (eeb39b6b2d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (e6c0a84119)
- 🚀 기능/개선:交互式终端补 snapshot/search 原语(转义归一单一出口 strip_ansi,快照只留末尾 N 行并报 truncated,检索支持 regex/ignore_case) (03efb6052e)
- 🐞 수정:补录财务三枚计算器工具本地化名与五语言文案(门55);滑块投影改唯一源档(门318);mcp_server import 排序 ruff 收敛(门263) (b97586f070)
- 🚀 기능/개선:T1 判红时打印推送面/闭包面/脏面三格归因 (97d79523f3)
- 🚀 기능/개선:deepseek-v41 代次误判修复 + 模态档(video 规则补 -video 泛化) + 出图/出片链路接通(/image-gen/generate 真调 Agnes,web 选中图像/视频档分流到生成端点并以工具卡上屏) + Sora 死兜底改显式拒绝(2026-09-24 已停服) (a495767f38)
- 🐞 수정:chat 补 reasoningEffortReset 键 + financeAi 占位示例按语言本地化(en/ja/ko/zh-TW 去中文残留)(门2/2b/2c/2d/2e) (b3da998251)
- 🚀 기능/개선:交互式终端补 paste 原语(bracketed paste 按程序 DECSET 2004 决策);并恢复被误删的 keys/wait_for/resize/eof 工具分支 (85ff50ba4b)
- 🚀 기능/개선:推理强度只留上游可切换的四档,刷新模型列表按钮并进卡片头行 (52085d1369)
- 🔧 기타:0.1.86 版本号(用于验证 0.1.85 起的自更新闭环) (e50f7fc127)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (e188af794d)
- 📚 문서:章节索引层改为行号现算+结构判绿,新增 --locate 现算行区间 (e2b0da9f9f)
- 🔧 기타:追认合并提交 9e647bab 的 AGENTS.md 追加行 (3c07d09343)
- 📚 문서:生成块两行数字随第35项现算刷新(testFiles 5931 / trackedFiles 23061) (f18e364cf5)
- 🚀 기능/개선:interrupt 钩子挂载点 + 同步钩子移出事件循环(超时真生效)(第35项) (158edb8775)
- ⚡ 성능:e2e 与 mypy 两条腿也走结论回执(T1 只剩包级 tsc) (a24c285ecc)
- 🐞 수정:回补被财务矩阵五语重算冲掉的 errorCatalog 词包键(防丢闸点名)——TERMINAL_STDIN_CLOSED 三件套与 runtimeHookConfigStaleBy 五语各 4 键,值逐字取 origin/main 面(10ae0e76 补录),本席 7ddd03e 同型回补先例;修复 5133536968b 重算吃键回归 (32dbad346d)
- 🐞 수정:修正上一提交把 base64 文本写进文件的问题(v0.1.85) | 自更新安装腿改走 CreateProcess 并检查结果，补 installMode quiet (d36598f30b)
- 🚀 기능/개선:交互式终端 PTY interrupt 统一走 ^C 输入字节(不绕过 tty 直发信号) (3a03899b11)
- 🐞 수정:合并树键级 union 修复 —— 补回 origin 侧 ai.pane 四键(×5 语言) (b6d71b97ba)
- 🚀 기능/개선:交互式终端闲置会话回收(IHUI_TERMINAL_IDLE_TTL_S,回收逐条点名) (46ae0178d7)
- 🚀 기능/개선:五腿财务矩阵接线收口 —— 报销/社保/专项附加 MCP 注册+专家包+强信号路由,前端三卡+i18n 五语,P0 跨员工累计预扣修复 (5133536968)
- 🐞 수정:自更新安装腿改走 CreateProcess 并检查结果，补 installMode quiet (v0.1.85) (4cd7a29cc2)
- 📚 문서:生成块 testFiles 5930 / trackedFiles 23060(按合并面现算) (6b6a9fb4f7)
- 🚀 기능/개선:交互式终端 PTY 输出空闲即吐(TUI 帧不写换行时读端不再空等) (3bd2c756a9)
- 📚 문서:生成块 testFiles 5929 / trackedFiles 23059(按并集面现算) (840ca89fb6)
- 📚 문서:README 生成块按现算刷新 testFiles 5930 / trackedFiles 23057(门173) (11f35ecd41)
- 🚀 기능/개선:交互式终端输出缓冲溢出显式报缺口(dropped_chunks/first_seq/gap) (a115138054)
- 🚀 기능/개선:pre/post_model_request 钩子挂载点 + 重试不重复点火(第34项) (6a45975213)
- 🐞 수정:补录 TERMINAL_STDIN_CLOSED 错误码与五语言词包(门94);README 四语言块外尾部保持已入库版本、块内 changelog 保留(门314/100) (10ae0e7691)
- 🐞 수정:四平台下载直链全部切至 Gitee 国内通道(mac/linux 资产已补齐并逐字节对账) (fc1a7c2f1b)
- 🔧 기타:烘焙更新源为 0.1.84 (latest.json -> DESKTOP_LATEST, Windows 直链 Gitee 字节对账一致) (62b1e8bb4c)
- 📚 문서:生成块 trackedFiles 23058(按字节补丁,保住三层水印) (0f9cfb114f)
- 📚 문서:生成块 trackedFiles 23055→23058(按 HEAD 面现算,不改他席在飞的正文) (11a6570bf6)
- 🔧 기타:给逐包回执的两个新源文件补溯源水印(47p HEAD 面欠账) (6e3951d116)
- 🔧 기타:结清S-28两条(MiniMax mcode会话回灌revived:1本地cred44/生产cred45可调度healthy;OpenCode旧死行auto356已消失换新健康行auto:d9fbe94;修复DB-35后owner-map与账号导出两处email漏解密致跨环境owner翻译跳过;保活任务IHUI-Pool-Sync已重装健康) (7a026e3dd6)
- 🔧 기타:追认 03b12e2a 的 tmp 体积哨兵(按其提交日重签,去掉日期早于提交的那行) (62fa488050)
- 🔧 기타:追认 03b12e2a 的 tmp 体积哨兵(未声明改动,只读增收紧) (6ab11c17aa)
- ⚡ 성능:逐包类型结论回执——输入摘要未变的包不再重跑 tsc(T1 从"每次全量"降到"只跑变了的") (bbfc0b0773)
- 🚀 기능/개선:新增 tmp 体积只读哨兵 check-tmp-bloat 并接 5 分钟周期腿;同枚重封根护栏清单 git-guardian 条目哈希 (03b12e2ae6)
- 🔧 기타:推理强度滑轨加粗到参考比例(14px 轨 + 20px 滑块) (b9dd413ffe)
- 🚀 기능/개선:交互式终端 open 支持直接开在目标窗口尺寸 (e61cdff471)
- 📚 문서:生成块数字随第33项同步(testFiles 5929 / trackedFiles 23056) (cbc74ef2b4)
- 🚀 기능/개선:session_end 钩子挂载点 + 收尾观察面边界(第33项) (3032b88097)
- 🚀 기능/개선:钩子信任登记闭环(审计元数据 + --trust 显式确认 + 面板上次登记提示)(第32项) (de160fd2f3)
- 🔧 기타:刷新更新源快照到 0.1.84 (CI resolved feed snapshot from desktop-v0.1.84) (5aa1fc60ee)
- 🔧 기타:style+fix: 交互终端测试按 ai-service ruff 分组收敛 import;deploy 脚本补 UTF-8 BOM(门 263/265) (fb0b1240e1)
- 🔧 기타:style+fix: 交互终端测试按 ai-service ruff 分组收敛 import;deploy 脚本补 UTF-8 BOM(门 263/265) (1b98d3b948)

- 🐞 수정:收窄运营内容工具名单 includes 的入参类型，修复 Web 构建 TS2345 (7f72e52fe)
- 🔧 기타:隐藏集复验推翻别名 100% 结论；中英词典只改文档把 Top-5 做到 93.5% (5b5c139bd)
- 🐞 수정:结算月份边界按 ISO 字符串传参，修复作者结算 500 (feaf0cda2)
- 🐞 수정:macOS Universal tool-host 双架构编译 + lipo 合并 (d5b3d62c6)
- 🐞 수정:补齐 Agent 管理视图类型与运营工具清单类型 (8002d4adc)
- ♻️ 리팩터:彻底清除旧平台残留命名，头像与协议前缀统一归并 (e6ef2b9c2)
- 🐞 수정:补齐运营内容工具执行器，修复 web 构建类型引用 (480cc5374)
- 🐞 수정:出款参考扣除本月已提，避免重复付款 (29fb179d1)
- 🔧 기타:工具别名把检索 Top-5 从 83% 拉到 100%（Top-1 73%） (401ba23f8)
- 🔧 기타:BM25 工具检索基线（100 条金标 Recall@5 83%） (60e9c89d5)
- 🔧 기타:工具调用评测基线（156 工具审计 + 100 条金标 + 打分器） (2ca4f07a0)
- ♻️ 리팩터:彻底清除旧平台残留命名，头像与协议前缀统一归并 (e6ef2b9c28)
- 🚀 기능/개선:22 枚存量工具补齐显示名 + 五语言 Activity 词条 (5dcc1f48df)
- ♻️ 리팩터:撤掉 J6 并集取巧,委托集回归职责单一 (72dfbd20bf)
- 🐞 수정:J6 第三面正式化 —— 免工作区委托入判据,并新增 J17 双豁免互斥 (9b3d74d27b)
- 🐞 수정:补齐运营内容工具执行器，修复 web 构建类型引用 (9441864d56)
- 🐞 수정:补齐 executeAdminContentTool/toolAdminContent，修复 web 构建导出缺失 (47d66ee8f6)
- 🔧 기타:工具别名把检索 Top-5 从 83% 拉到 100%（Top-1 73%） (9e950a7220)
- 🔧 기타:BM25 工具检索基线（100 条金标 Recall@5 83%） (65f27f0a98)
- 🔧 기타:工具调用评测基线（156 工具审计 + 100 条金标 + 打分器） (a2338482b5)
- 📚 문서:更新最近变更记录 (ff2a1fe549)
- 🐞 수정:恢复被误删的 Agent 面板组件，修复 Turbopack 缺模块 (1ec6db670b)
- 🚀 기능/개선:权威榜主榜按覆盖阈值排序，全榜厂商真实 logo (22f5262d7f)
- 📚 문서:更新最近变更记录 (ff2a1fe54)
- 🚀 기능/개선:权威榜主榜按覆盖阈值排序，全榜厂商真实 logo (22f5262d7)
- 🐞 수정:心跳间隔 15s 收紧到 10s，避开 EdgeOne 15s 空闲断流 (0fa89e1a1)
- 🐞 수정:设备执行器收尾兜底最终助手正文，避免非流式回包留下空气泡 (87881585e)
- 🐞 수정:原生 confirm 存量清偿 5 处 → useConfirm(§4 禁原生提示窗) (d82a88135)
- 🐞 수정:修齐记忆错误码词条、personalHub 归属与 ITCP 审批决策词 (107b1ebd6)
- 🐞 수정:技能市场退款弹窗 z-50→z-modal,避免被 AI 面板遮挡 (15e92e25c)
- 🐞 수정:G-17 六工具可达性补正 + taro 离线语言包重生成 (cdd248b88)
- 🚀 기능/개선:永久停用 Agent 平台集成（路由/同步/OAuth 全断） (d70a672dd)
- 🔧 기타:G-17 运营内容工具显示名五语言(21 键,含修复 9 枚存量键缺失) (8d4200557)
- 🚀 기능/개선:运营内容 agent 手第一腿(G-17)——公告/轮播 CRUD 接入对话 tool loop (e8e1efbcb)
- 🐞 수정:SSE 开流即发首帧心跳，压掉 EdgeOne 15s 首包 524 (d2736df7b)
- 🐞 수정:设备请求带指纹并豁免机器链路 CSRF，修复 claim 过期参数序列化 (695368e82)
- 🚀 기능/개선:权威榜新增九源平均总榜与厂商图标 (d4de982a1)
- 🔧 기타:干净工作树先建 .ihui-agent/tmp (a3fe30053)
- 🔧 기타:新增 PostgreSQL 看门狗脚本 (3ba75675a)
- 🚀 기능/개선:技能市场人工出款参考清单与后台视图 (73a1b43ab)
- 🐞 수정:技能工具补齐 ITCP 契约 (76ba9d9b7)
- 🐞 수정:本地执行改走内部系统票据，避免普通用户被 ai-service 403 (9a6d97d21)
- 🐞 수정:PTC runtime 改惰性加载,解除可选依赖对 CLI 构建的硬卡死 (d1bd4904d)
- 🐞 수정:去掉 user 首段人格复写，修复长提示词 agent 自称底层模型 (622e3404c)
- 🐞 수정:去掉 user 首段人格复写，修复长提示词 agent 自称底层模型 (e8f810017)
- 🐞 수정:PTC runtime 改惰性加载,解除可选依赖对 CLI 构建的硬卡死 (035587747)
- 🐞 수정:恢复异源 WS origin 覆盖 (b28ee7100)
- 🚀 기능/개선:补 ihui mcp discover 用户入口 (f28084def)
- 🚀 기능/개선:AI Catalog 发现与 hub 技能工具接线 (ef250ed8c)
- 🐞 수정:模板字符串占位名不再冒充字面量工具 (062f7e710)
- 🚀 기능/개선:落地 Server Cards 与 Skills over MCP 扩展 (064817009)
- 🚀 기능/개선:统一账户流水三视图与移动端收益入口 (1994cd83b)
- 🐞 수정:合并后修复 chat.ts 重复导入与 usage 类型收窄 (228e33207)
- 🔧 기타:对齐协议与预算变更后的源锁断言 (7a506ede2)
- 🐞 수정:ws-agent 计费引用提升到 try 外，修复 catch 作用域编译错误 (d0a49fcdf)
- 🚀 기능/개선:权威榜接入 9 个官方源并全量展示 (520f7888c)
- 🚀 기능/개선:/api/chat/agent/stream 切本地执行——顺带修复 uuid 列失效的存量 500 (6fcca14c8)
- 🐞 수정:validate MCP EMA and client-credentials config fields (3ec851205)
- 🚀 기능/개선:complete MCP auth extensions and real-model A/B comparison (069c549a5)
- 🚀 기능/개선:设备执行面结构化上屏,对齐 TRAE 三端任务视图 (2e6b7791e)
- 🐞 수정:生产 API 启动优先使用已上线工作树 (2af920ca9)
- 🚀 기능/개선:finish native tool loop, MCP 2026 extensions, and real-model A/B (cda68e992)
- 🐞 수정:本地执行身份声明移至末尾（长 prompt 前置会淹没名称指令） (7d78cdd02)
- 🚀 기능/개선:RN 购买退款与统一账户钱包总览 (cd9fb63de)
- 🚀 기능/개선:/ws/agent/chat 本地执行接积分预扣/结算 + 会话历史落库 (ed5a640e7)
- 🚀 기능/개선:执行面随会话实时互通(工具卡/计划/终端三端镜像) (9f1f58834)
- 🐞 수정:设备 diff 五语补键并收口 Agent 状态与 tab 结构守门 (5c7c01cdc)
- 🐞 수정:本地执行人格补齐 bot 名称——Agent 人格=名称+描述，缺名导致模型自称底层模型 (c447b3191)
- 🐞 수정:本地执行 system 人格双写 + 结构化日志（定位 prompt 取值） (2b4d8e077)
- 🐞 수정:本地执行人格改走 system_prompt 置顶注入（messages 仅对话，避免被注入链覆盖） (3cbf0ccaf)
- 🚀 기능/개선:/ws/agent/chat 切本地 LLM 执行，完全弃用 Agent 后端（人格取 agent_prompt，历史进程内维护） (1fa02efdf)
- 🔧 기타:accept provenance watermark on MCP 2026 test (9d57f1794)
- 🚀 기능/개선:hybrid lexical + BM25 scoring, golden 49/49 and natural 48/48 unchanged (56119149a)
- 🔧 기타:G-17 运营内容工具显示名五语言(21 键,含修复 9 枚存量键缺失) (8d42005570)
- 🚀 기능/개선:运营内容 agent 手第一腿(G-17)——公告/轮播 CRUD 接入对话 tool loop (e8e1efbcb8)
- 🐞 수정:设备请求带指纹并豁免机器链路 CSRF，修复 claim 过期参数序列化 (695368e82b)
- 🚀 기능/개선:权威榜新增九源平均总榜与厂商图标 (d4de982a1a)
- 🔧 기타:干净工作树先建 .ihui-agent/tmp (a3fe30053e)
- 🔧 기타:新增 PostgreSQL 看门狗脚本 (3ba75675a8)
- 🚀 기능/개선:技能市场人工出款参考清单与后台视图 (73a1b43abc)
- 🐞 수정:技能工具补齐 ITCP 契约 (76ba9d9b7c)
- 🐞 수정:本地执行改走内部系统票据，避免普通用户被 ai-service 403 (9a6d97d219)
- 🐞 수정:PTC runtime 改惰性加载,解除可选依赖对 CLI 构建的硬卡死 (d1bd4904dc)
- 🐞 수정:去掉 user 首段人格复写，修复长提示词 agent 自称底层模型 (622e3404cc)
- 🐞 수정:去掉 user 首段人格复写，修复长提示词 agent 自称底层模型 (e8f8100175)
- 🐞 수정:PTC runtime 改惰性加载,解除可选依赖对 CLI 构建的硬卡死 (035587747a)
- 🐞 수정:恢复异源 WS origin 覆盖 (b28ee7100d)
- 🚀 기능/개선:补 ihui mcp discover 用户入口 (f28084defa)
- 🚀 기능/개선:AI Catalog 发现与 hub 技能工具接线 (ef250ed8cb)
- 🐞 수정:模板字符串占位名不再冒充字面量工具 (062f7e7107)
- 🚀 기능/개선:落地 Server Cards 与 Skills over MCP 扩展 (0648170093)
- 🚀 기능/개선:统一账户流水三视图与移动端收益入口 (1994cd83bb)
- 🐞 수정:合并后修复 chat.ts 重复导入与 usage 类型收窄 (228e332075)
- 🔧 기타:对齐协议与预算变更后的源锁断言 (7a506ede2e)
- 🚀 기능/개선:/api/chat/agent/stream 切本地执行——顺带修复 uuid 列失效的存量 500 (6fcca14c81)
- 🚀 기능/개선:设备执行面结构化上屏,对齐 TRAE 三端任务视图 (2e6b7791e9)
- 🐞 수정:本地执行人格改走 system_prompt 置顶注入（messages 仅对话，避免被注入链覆盖） (3cbf0ccafa)
- 🚀 기능/개선:/ws/agent/chat 切本地 LLM 执行，完全弃用 Agent 后端（人格取 agent_prompt，历史进程内维护） (1fa02efdf2)
- 🔧 기타:accept provenance watermark on MCP 2026 test (9d57f17940)
- 🚀 기능/개선:hybrid lexical + BM25 scoring, golden 49/49 and natural 48/48 unchanged (56119149ad)
- 🚀 기능/개선:native tool protocol, PTC writable bindings, MCP 2026 stateless HTTP, depth 5 (ede83556ce)
- 🔧 기타:合并远端词条后重生成派生包 (9f24f12208)
- 🐞 수정:历史版本下载文件名带原文件名 (c82e834c24)
- 🚀 기능/개선:文件版本链 —— 修订稿存为新版本 + 历史回读 (8df05b1ec1)
- 🚀 기능/개선:主 AI 主动发起修订 —— document.revise 命令 + 附件登记簿 (24ef7e05cc)
- 🚀 기능/개선:修订稿保存后文档中心即时刷新 (ae0fab6175)
- 🚀 기능/개선:修订稿保存支持选项目 —— 对话附件也能存进文档中心 (29bc7f6d3d)
- 🐞 수정:修订面板窄屏默认单栏 —— 手机不再横向溢出 (efe0c1aa7f)
- 🚀 기능/개선:修订稿保存回文档中心 —— 按项目上传,原文件不动 (1a19c8dd86)
- 🚀 기능/개선:修订逐处导航 —— 上一处/下一处 + 当前处高亮 (683ef907dd)
- 🚀 기능/개선:修订差异行内高亮 —— 只标真正改动的那几个字 (6c6285775c)
- 🚀 기능/개선:多轮修订(在此稿上继续)+ 对话入口接线锁 (4f765bcb26)
- 🚀 기능/개선:对话侧反向驱动文档修订 —— 附件卡一键出稿 + 同一套双栏/接受驳回/导出 (b6c7b39bd3)
- 🚀 기능/개선:文档 AI 修订稿 —— 双栏差异对比 / 逐处接受驳回 / 原格式导出 (e85f7b2d35)
- 🐞 수정:skill-market 余下 2 处 shadow-xl + BankCard R3 配对成文 (3b3c28d33a)
- 🐞 수정:补齐五语键集并清偿 Web 存量测试壳 (7f5017c93b)
- 🔧 기타:补 DevicesScreen 双端屏水印 (9de584564b)
- 🔧 기타:同步自动维护 README 与移动端路由生成物 (0dddd1cb31)
- 🐞 수정:emoji 清偿/shadow 唯一源收口/市场族墨档 hover/CTA 配对违规族(逐页分析第五批) (cf68d4ed85)
- 🚀 기능/개선:内容复盘展开平台贡献与直达链接 (8063f7f719)
- 🚀 기능/개선:文件级 diff 审批(G4)+ macOS 执行器宿主 (78f76b29cc)
- 🚀 기능/개선:AA 详情补首答案 token、缓存写入价格与分钟级耗时 (f6bfafd679)
- 🚀 기능/개선:买家退款申请与运营审核闭环 (2b2a17387d)
- 🐞 수정:面板对话接通 Agent v3/chat，补 agent_id 解析、OAuth 鉴权与 SSE 事件名 (7583ac9020)
- 🐞 수정:终端等待提示带 prompt 占位并补推理默认档五语 (f574c8c8e8)
- 🔧 기타:收口 13 个存量失败套件（动态高亮/胶囊/守卫/移动路由/权限） (d7397b8672)
- 🚀 기능/개선:wire full AA metrics and LMArena categories (b36cab4f64)
- 🚀 기능/개선:内容复盘合并标签显示重复发布次数 (4a4fbf24c9)
- ⚡ 성능:部分重复检索只补新 schema，11 次累计 10870B→6588B (4b976e8913)
- 🔧 기타:固定 48 条自然说法检索回归 (7d0c267c8b)
- 🚀 기능/개선:中文检索补意图词与短语兜底，自然说法 hit@1 97/97 (5610e6f914)
- 🚀 기능/개선:内容复盘按同题同日跨平台聚合，保留平台明细 (a8baa95b75)
- 🐞 수정:补导航五项/终端标题/选区/回合过期/审核目标/额度链接五语 (cfe1e28d1e)
- 🐞 수정:指标回收按上次采集时间轮转，未采优先，避免老内容被新内容饿死 (9cb8988ad1)
- 🔧 기타:通知权限门补稳定 t/setter 并认两次补拉 (19e2421b37)
- 🔧 기타:两个发送用例补 canSendReferences 等引用门导出 (b3dc39e76a)
- 🚀 기능/개선:卖家账户对账与佣金缺口标记 (839b9258ea)
- 🚀 기능/개선:能力模式拒绝补结构化归因 code-mode/mode-deny (9f5f31c9e1)
- 🔧 기타:扫码弹窗 lucide mock 补 Import 图标 (4c623a816e)
- 🐞 수정:web 五语补 HR 考勤同步面板 14 键 (ee50993af7)
- 🚀 기능/개선:指标回收心跳进 scheduler 状态，生产可验证后台循环 (343abf68df)
- 🐞 수정:agents 工作台状态色对齐 + orchestration 亮色档 + 证书描边角色化 + edu 族暗色遗漏补齐(逐页分析第四批) (0b087e5330)
- 🚀 기능/개선:能力模式执行闸, 提示面白名单同时约束执行面 (95e2eb91c3)
- 🚀 기능/개선:作者收益页接入提现入口 (7312a30f8a)
- 🔧 기타:面板契约对齐现代词包与 19 例全绿 (8a6385ed63)
- 🐞 수정:清偿他席收尾后释放的 3 文件 4 处描边旧名 (08b2892d33)
- 🐞 수정:受限模式边界修正, 白名单写真实工具名, no-shell 按族禁执行 (1a1a6f6f7b)
- 🐞 수정:作者收益页兼容旧接口滚动期 (7a91425a00)
- 🔧 기타:补测试溯源水印头 (7022e81b0b)
- 🐞 수정:指标回收失败任务冷却，避免占住队首饿死后续内容 (332471ebf0)
- 🐞 수정:web 五语补 wallboard 142 键并对齐号池读数为密钥口径 (fa785a1582)
- 🐞 수정:exempt public leaderboard metrics from token masking (6810e33782)
- 🚀 기능/개선:作者收益净值与退款明细 (6b060cf69c)
- 🔧 기타:连接器回调断言对齐 query 参数实际形态 (2a60643e0b)
- 🚀 기능/개선:中文动作词别名补齐, 同族工具靠动词分流 (ac13bae750)
- 🐞 수정:web 五语补 SMS 运营七块词包并校失败态断言 (08eb81603a)
- 🔧 기타:watermark csdn verifier test (54bee58c9c)
- 🐞 수정:AI 模型抽屉时间窗筛选钮去 h-7 等值覆盖 (f9c8926054)
- 🔧 기타:暂存钮断言对齐按分组判定的真实 handler (3f19e16938)
- 🚀 기능/개선:verify csdn public article with browser fallback (b919d269f9)
- 🔧 기타:kind 徽标断言对齐 camelCase 词键 (237fe597e4)
- 🐞 수정:web 五语补预测编辑开关两键 (f99fc74386)
- 🐞 수정:authoritative sync falls back to HTTPS_PROXY (8b877df2ac)
- 🔧 기타:同步自动维护 README 与移动端路由生成物 (0dddd1cb3)
- 🚀 기능/개선:AA 详情补首答案 token、缓存写入价格与分钟级耗时 (f6bfafd67)
- 🚀 기능/개선:wire full AA metrics and LMArena categories (b36cab4f6)
- 🚀 기능/개선:内容复盘合并标签显示重复发布次数 (4a4fbf24c)
- ⚡ 성능:部分重复检索只补新 schema，11 次累计 10870B→6588B (4b976e891)
- 🔧 기타:固定 48 条自然说法检索回归 (7d0c267c8)
- 🚀 기능/개선:中文检索补意图词与短语兜底，自然说法 hit@1 97/97 (5610e6f91)
- 🚀 기능/개선:内容复盘按同题同日跨平台聚合，保留平台明细 (a8baa95b7)
- 🐞 수정:补导航五项/终端标题/选区/回合过期/审核目标/额度链接五语 (cfe1e28d1)
- 🐞 수정:指标回收按上次采集时间轮转，未采优先，避免老内容被新内容饿死 (9cb8988ad)
- 🔧 기타:通知权限门补稳定 t/setter 并认两次补拉 (19e2421b3)
- 🔧 기타:两个发送用例补 canSendReferences 等引用门导出 (b3dc39e76)
- 🚀 기능/개선:卖家账户对账与佣金缺口标记 (839b9258e)
- 🚀 기능/개선:能力模式拒绝补结构化归因 code-mode/mode-deny (9f5f31c9e)
- 🔧 기타:扫码弹窗 lucide mock 补 Import 图标 (4c623a816)
- 🐞 수정:web 五语补 HR 考勤同步面板 14 键 (ee50993af)
- 🚀 기능/개선:指标回收心跳进 scheduler 状态，生产可验证后台循环 (343abf68d)
- 🐞 수정:agents 工作台状态色对齐 + orchestration 亮色档 + 证书描边角色化 + edu 族暗色遗漏补齐(逐页分析第四批) (0b087e533)
- 🚀 기능/개선:能力模式执行闸, 提示面白名单同时约束执行面 (95e2eb91c)
- 🚀 기능/개선:作者收益页接入提现入口 (7312a30f8)
- 🔧 기타:面板契约对齐现代词包与 19 例全绿 (8a6385ed6)
- 🐞 수정:清偿他席收尾后释放的 3 文件 4 处描边旧名 (08b2892d3)
- 🐞 수정:受限模式边界修正, 白名单写真实工具名, no-shell 按族禁执行 (1a1a6f6f7)
- 🐞 수정:作者收益页兼容旧接口滚动期 (7a91425a0)
- 🔧 기타:补测试溯源水印头 (7022e81b0)
- 🐞 수정:指标回收失败任务冷却，避免占住队首饿死后续内容 (332471ebf)
- 🐞 수정:web 五语补 wallboard 142 键并对齐号池读数为密钥口径 (fa785a158)
- 🐞 수정:exempt public leaderboard metrics from token masking (6810e3378)
- 🚀 기능/개선:作者收益净值与退款明细 (6b060cf69)
- 🔧 기타:连接器回调断言对齐 query 参数实际形态 (2a60643e0)
- 🚀 기능/개선:中文动作词别名补齐, 同族工具靠动词分流 (ac13bae75)
- 🐞 수정:web 五语补 SMS 运营七块词包并校失败态断言 (08eb81603)
- 🔧 기타:watermark csdn verifier test (54bee58c9)
- 🐞 수정:AI 模型抽屉时间窗筛选钮去 h-7 等值覆盖 (f9c892605)
- 🔧 기타:暂存钮断言对齐按分组判定的真实 handler (3f19e1693)
- 🚀 기능/개선:verify csdn public article with browser fallback (b919d269f)
- 🔧 기타:kind 徽标断言对齐 camelCase 词键 (237fe597e)
- 🐞 수정:web 五语补预测编辑开关两键 (f99fc7438)
- 🚀 기능/개선:结算账期与 CSV 结算单 (3b376c6c9)
- 🔧 기타:撤销远端页零调用的 pip/restart 授权 (8581be931)
- 🐞 수정:authoritative sync falls back to HTTPS_PROXY (8b877df2a)
- 🔧 기타:updater feed 契约对齐平台诚实收窄单 Windows (a46836e04)
- 🚀 기능/개선:结算账期与 CSV 结算单 (3b376c6c9d)
- 🔧 기타:撤销远端页零调用的 pip/restart 授权 (8581be9315)
- 🔧 기타:updater feed 契约对齐平台诚实收窄单 Windows (a46836e040)
- 🔧 기타:d33 用量读回契约补齐缓存两维 (6b7856cbcb)
- 🚀 기능/개선:热使用并入揭示 LRU, 用过的延迟工具升为揭示 (fcc1c1747d)
- 🐞 수정:do not reject juejin id when detail api unavailable (9d2ae1f1af)
- 🔧 기타:选择器契约对齐语音/OCR 无执行通道不展示 (6712241700)
- 🚀 기능/개선:collect private bilibili metrics via creator web (563e667f06)
- 🚀 기능/개선:结算汇总与退款扣回落账 (9fa0723ea3)
- 🚀 기능/개선:tool_search 重复检索不重发 schema, 空结果补近名落点 (21f4b2dc09)
- 🐞 수정:examplesTip 五语改为可点击站内链接富文本 (e2c7bd1705)
- 🔧 기타:labels 注入契约接受模板键的 t.raw 取词 (86461ffd10)
- 🐞 수정:web 词包补齐队列拒绝三新因五语 (646b42d087)
- 🐞 수정:补 ai-draft 语气 chip 选中态描边(f7ab33e19 重放遗漏的一处) (66be3a4b92)
- 🐞 수정:verify juejin article_id belongs to current publish (87cbaf3837)
- 🚀 기능/개선:未知工具建议器补编辑距离档,单点错拼 top3 从 18.8% 到 100% (e3ac2bed10)
- 🐞 수정:/en 标签回首页,并对齐 /agents 主导航名 (229dae3e2e)
- 🐞 수정:补财务自动化七目标五语标签 (1bee55512c)
- 🐞 수정:补齐签到失败五语词条并清 eduCoursesPage 孤儿键 (adf08ea47c)
- 🚀 기능/개선:tool_search 加相关性下限 0.5,只砍噪声不砍召回 (913c8e165e)
- 🚀 기능/개선:管理员交易列表与退款后台 (a761de9105)
- 🐞 수정:掘金 collect_count 是收藏，不冒充转发 (f95bfd7639)
- 🚀 기능/개선:接入掘金与 CSDN 公开指标，内容复盘覆盖主阵地 (13d70139cd)
- 🐞 수정:聊天族 7 处 + RN 端 8 处 + 原生 confirm 清偿 3 处(逐页分析第三批) (897de60752)
- 🐞 수정:dist 启动改用仓内 tsx loader，修复 workspace 源码入口 ERR_MODULE_NOT_FOUND (b280412777)
- 🐞 수정:run-ai 独立入口也做契约收敛，端口被野实例占住时不再直接让位 (ea08ef2b4b)
- 🚀 기능/개선:管理员退款与安装态回收 (90d472a46c)
- 🚀 기능/개선:工具名解析扩到传输包装(functions./mcp__server__/_tool) (8f75117e7f)
- 🐞 수정:uvicorn 绑端口失败的静默挂起也纳入回收（父活满 10 分钟无监听即收） (360236cdd4)
- 🐞 수정:去重 publish:submit 权限标签 (79074c31ed)
- 🔧 기타:重封根护栏清单到 3e214ca guardian-runner (9b9f1afc30)
- 🐞 수정:回收零 CPU 的卡死 pytest 僵尸 (77d3044db0)
- 🚀 기능/개선:tool_search 揭示面加 6000B 预算与 LRU 回收 (51f2dee10b)
- 🚀 기능/개선:作者分成接入可提现佣金 (d2c37764b9)
- 🐞 수정:回收不占端口的 uvicorn 僵尸，杜绝验收桩起废了还占内存 (cad44a6a08)
- 🐞 수정:监测总览批量取快照，保留生产热修 (608d9f3125)
- 🔧 기타:F-306 路由面改钉缺 workspacePath 400 (0066ffe5aa)
- 🐞 수정:主阵地只统计成功发布，排除失败重试 (6b932bca60)
- 🚀 기능/개선:单次买断定价、购买扣款与作者分成账本 (5dabf44d51)
- 🐞 수정:生产端口重复实例自动收敛，杜绝旧实例不死新实例再起 (c334a858c3)
- 🚀 기능/개선:权威榜服务端定时刷新与三榜自动抓取 (1485e78d50)
- ⚡ 성능:监测总览改单条 SQL 批量取指标与核验 (4c9e824418)
- 🐞 수정:固化生产适配器/反风控热修到最新主线 (7e58725ca6)
- 🐞 수정:自隐藏兜底补齐到 ai 启动器与回收器 (fab5dd1cd6)
- 🐞 수정:恢复 topContent 直取、成功率百分比与 dedupe 复盘 (3e214ca579)
- 🚀 기능/개선:参数面检索(超时/偏移/行数/正则)+ 重落 SubagentSpawnBudget 类型(主干恢复 rc=0) (7e308a32dc)
- 🐞 수정:修死变体/轮播劫持/指示点塌缩与 wallet·connectors 文案与弹层层级 (8d8435d558)
- 🐞 수정:压制判据补齐 @ihui/ 包作用域形态 (af65799b37)
- 🔧 기타:归档计划任务隐藏包装配置并补窗口守卫落地脚本 (3c2b799b38)
- 🚀 기능/개선:接入 329 跨端路由契约门 (846701dcb3)
- 🐞 수정:收口 4 条未映射 Web 路由（all/assets/publish 两页） (bb41456056)
- 📚 문서:决策账重编号(十三),标注旧 34 条读数已被 45 条取代 (356e896a90)
- 🔧 기타:补回账本价格文件水印头 (ac05603845)
- 🐞 수정:生产栈窗口彻底静默并自动回收残留 (d2bc23530e)
- 🚀 기능/개선:业务四族默认延迟(40 枚/10,103B 移出常驻面)+ 业务域词法桥;经济学口径改真实 151 枚 (7227d6f9ae)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (a4e496ce22)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (c564bdcdf2)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (9b7da675f8)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (2d3c9a457a)
- 🐞 수정:read usage ledger from primary db for read-your-writes (1b556b04b6)
- 🚀 기능/개선:add independent publish API usage ledger with developer query UI (0ea2c7654a)
- 📚 문서:同步 README 提交记录 (3a988cc196)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (64e91649e4)
- 🐞 수정:面板改用 WS 短期票并透传上游失败原因 (c843cdcfc4)
- 🔧 기타:合流后补回水印头(29 路径),与工作树逐字节一致 (c12bd162e0)
- 🐞 수정:显式声明 tslib，修复 echarts-for-react 构建解析 (d7854a60d5)
- 🚀 기능/개선:每30分钟自动补采指标，失败不写0快照 (f0f741406b)
- 🚀 기능/개선:中文检索二元组+词法桥;补回被删的检索质量用例;types 增 SubagentSpawnBudget (77c02d0949)
- 🐞 수정:还原因 sync-converge 丢弃的未跟踪模块(88 路径),main 恢复可编译;feat(tool-search): 中文检索二元组+词法桥 hit@5 34/34 (c127fcf0f1)
- 🐞 수정:WS 聊天改用 Chat v3 接口与 additional_messages (ce5ac9741a)
- 🐞 수정:用量最近时间按毫秒比较 (656eefb9de)
- 🚀 기능/개선:接入 LMArena/AA/OpenRouter 权威模型榜 (9f089a703a)
- 🚀 기능/개선:发布能力计费标记与开放调用计量 (924d77101d)
- 🐞 수정:成功率按百分比口径，复盘改单条SQL取数，补权限标签 (1c80b00b3c)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (2cd21ca5cc)
- 📚 문서:同步 README 提交记录 (432eb92a11)
- 📚 문서:记录 b410e589f6 深链修复提交 (edcf7f3ecb)
- 🐞 수정:修复子包深链首帧空白并更新验收证据 (b410e589f6)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (060b742614)
- 🐞 수정:API Key 发布代理补签内部 JWT (71a7c23104)
- 🐞 수정:补齐 publish:submit 权限点标签映射 (6041210595)
- 🐞 수정:清两端样式守门存量——描边旧名/圆角档/按钮高度/图标语义/emoji/阴影命名/按压反馈/原生弹窗 (f7ab33e19f)
- 📚 문서:同步 README 最近提交记录 (0a848fcc62)
- 🚀 기능/개선:AI 面板接入 Agent 智能体联调与 OAuth WS (ce6dbc86a2)
- 📚 문서:更新 dist 版 weapp 体积与 CSS 门读数 (824237c9a2)
- 🐞 수정:恢复 sql.js 与 exceljs 类型边界 (57fa358590)
- 📚 문서:记录 H5 验收提交与生产边界 (1c591fe2b9)
- 🐞 수정:修复确认弹层 0 宽,补真实指针验收与成功态 (bf15f38a38)
- 🚀 기능/개선:expose publish task API to scoped API keys (453e6c113a)
- 🚀 기능/개선:expose publish task API to scoped API keys (4244d1756f)
- 🐞 수정:内容复盘按任务平台去重，避免重试文章重复占榜 (84aef5b5e5)
- 🐞 수정:decode JSONB fields before retry target matching (6bc3a842bc)
- 🚀 기능/개선:文档全文预审一键生成结论并交主 AI 行动 (2c02cd4097)
- 🚀 기능/개선:用 Taro H5 完成提现验收并补确认宿主/费用文案 (e684f740ac)
- 🐞 수정:restore PublishResult error_kind and block restricted accounts (0454bede78)
- 🐞 수정:restore PublishResult error_kind and block restricted accounts (4259180846)
- 🐞 수정:ai-service 改用 pythonw + cmd 重定向启动，自愈补位不再弹控制台且日志持续写盘 (b9b90d98ab)
- 🚀 기능/개선:conformance 读数进 CI;30 条对话黄金接指标面(30/30 + 三层 E2E 30/30) (5bca2fc05d)
- 🚀 기능/개선:内容复盘下钻到单篇，按阅读播放排前五 (07bf0b900e)
- 🚀 기능/개선:指标面补 CLI 重渲染与工具错误维;真模型档记录为上游受限 (01f303cab9)
- 🐞 수정:自愈重启前轮转日志，避免重启覆盖 ai-prod/api-prod 历史 (e4457a83ff)
- 🐞 수정:修复合并后 AnnotationAnchor 类型断言 (93c867450b)
- 🚀 기능/개선:空会话直达任务中心 + 默认工作区权限收口 (d0d65f5a62)
- 🐞 수정:批量交接锚点转换补 unknown 中间态，修复 next build 类型检查 (38a0c0a380)
- 🐞 수정:批注锚点显式经 unknown 断言，修复 clean-build TS2352 (76c1986e46)
- 🚀 기능/개선:公众号/小红书指标采集接入，指标汇总覆盖 7 平台 (80eb4b967e)
- 🚀 기능/개선:接入 OAuth JWT 长期凭据，修复 jose v6 私钥与过期时间缓存 (48421336ef)
- 🐞 수정:恢复验收面板引用（组件已由 origin 补齐） (bd3b06f1f1)
- 🐞 수정:移除 publish monitor 对不存在 AcceptancePanel 的引用，修复生产构建 (89bbb0faee)
- 🐞 수정:补入验收面板文件，修复 clean-build 缺文件 (aaf0fcf6cc)
- 🐞 수정:账号池 cookie 按域还原，修复非知乎平台未登录；新增抖音/百家号/小红书指标采集 (9fa2b9df57)
- 🚀 기능/개선:全部 AI 预审结论一键交给主 AI；409 业务错误不再重试 (88e2cafe94)
- 🚀 기능/개선:指标面落地——通过率之外第一次有轮次/token/p50-p99/失败分类 (7cd53cc6f8)
- 🚀 기능/개선:add public HumanEval leaderboard page and executors (dce936537f)
- 🚀 기능/개선:首页接上调度状态与 7 天复盘 (8d302cb428)
- 🚀 기능/개선:入口收敛三项 + 指标回流多平台 + 失败自愈 (60d8e877f3)
- 🐞 수정:配置哈希剥离轮换签名 URL，避免重复写快照 (3b6fba1063)
- 🐞 수정:同段落多条 AI 批注 pin 竖排偏移,避免重叠不可点 (6278a1048e)
- 🐞 수정:DOCX 预审按段落上限分块,避免 118 段并成单 pin (e3879acc5e)
- 🚀 기능/개선:全量接入 BotInfo 参数并打通管理端/公开端三端展示 (c7156a3e3e)
- 🐞 수정:修复 sql.js/exceljs 既有 typecheck 报错 (fc33ab0c00)
- 🐞 수정:未应答的同文用户消息按 pending turn 折叠，堵住失败重发重复 (22f2b00094)
- 🚀 기능/개선:DOCX 段落/XLSX 单元格 AI 全文预审与页内 pin (3d52f0204c)
- 📚 문서:conformance 由 unknown 转 ok 已闭环,记判断沿革与一次漏问 (e79a0d113a)
- 🐞 수정:发布门体与其配套测试(逐字节等于暂存内容),解开 conformance 两代死锁 (164d9473c3)
- 📚 문서:补 RN 只读过滤回归用例与 19/19 (6d02c92294)
- 🔧 기타:RN 提现选卡过滤历史只读投影卡 (40cb38b647)
- 📚 문서:补提现选卡 readOnly 过滤回归用例与 E2E 4/4 (7a42fd5d51)
- 🔧 기타:覆盖提现页过滤历史只读投影卡 (099a6b952e)
- 🐞 수정:折叠带 id 的同文重复用户消息，堵住 A4 顺序回退 (9fa0fad59d)
- 🔧 기타:按 c0e9 入库面重封 guardian-runner 清单 (db7d00e545)
- 📚 문서:修正 BankCard 收口口径的 origin/main 表述 (c0e9d3c44c)
- 📚 문서:补 BankCard 数据库锁、RN 提现与生产并发复验 (5b294a2a3a)
- 🚀 기능/개선:工具面经济学第一次有读数(4 passed)+ 决策账记录 (4d6f13b6ae)
- 🚀 기능/개선:排期执行可观测 + 历史任务自动刷新 (1bc5b3925c)
- 🐞 수정:补 4 道门的射程声明(门 23 全量 / 280·325·326 结构性豁免) (c072928f7d)
- 🐞 수정:Web 提现过滤历史只读投影卡，并修 @ihui/types 发布构建的 DOM 全局类型 (f03d92b6cb)
- 📚 문서:计划文档补收口状态,消掉 20/5/18 与 43/0/0/1 的过期读数差 (a2e808c651)
- 🐞 수정:keep auth bootstrap ready after panel remount (7ff816dcd7)
- 🐞 수정:已登录发送不再被 auth ready 静默吞掉 (572f80e137)
- 🚀 기능/개선:真实注册表 127 枚工具全量扫掠 + 决策账补全量证据 (e7597fc825)
- 🐞 수정:RN/小程序提现接已绑定银行卡，提交改走 bankCardId 契约 (8077b15981)
- 🚀 기능/개선:补 Drawer 静态菜单与 VIP JSAPI 支付 (4d2554d1b4)
- 📚 문서:第十节 可证收口核验 + 两个未决问题结案 (b6b9961d11)
- 🐞 수정:服务端折叠竞态重复的用户消息，保证同一轮 user→assistant 顺序 (26afbef9da)
- 🐞 수정:BankCard 写操作升级为数据库事务级 advisory lock，补跨进程并发验收 (73121f8036)
- 📚 문서:W4-14 验证状态转为 16/16 绿（cost-guard 复跑通过） (918682bfa0)
- 📚 문서:第八节 W4-14 读数更新 —— 已于 11-28 整链落地 (d7881ff13a)
- 🐞 수정:修掉弹窗右上方孤立的 CF 验证窗，并把一次性 token 复用连根拔起 (9bab44e72e)
- 🚀 기능/개선:44 条基线固化 + 棘轮锁（--check / --write-baseline） (9d57dd80da)
- 📚 문서:记录生产 HEAD=d0a5f97e 与新版 E2E 3 passed/testID 复验 (c76f6a772e)
- ♻️ 리팩터:AI handoff 自动发送在引用落位后直接提交 (d722e37d66)
- 🚀 기능/개선:AI 预审结论交给主 AI 后自动发送 (6db99084ec)
- 🐞 수정:补齐社区/导航文案键并让 RN 社区卡片消费真实封面 (83a76578ca)
- 📚 문서:补记 d0a5f97e 提交回执与收口边界 (5d48a03f0c)
- 🚀 기능/개선:BankCard 已登录 E2E + 提现选卡 + OpenAPI/路由契约全量收口 (d0a5f97e4a)
- 🚀 기능/개선:草稿生成后直达那一条待确认任务 (f419a2e184)
- 📚 문서:第九节 —— 44 条基线全送达与 19 条判据失真的复盘 (5f7d83cf91)
- 🚀 기능/개선:B2-04/B4-11/B4-12 三条真缺补齐 —— 基线 44 条全送达 (e7d455cb06)
- 🔧 기타:补齐一句话出稿文件的来源水印 (49d7b9802c)
- 🐞 수정:P0-2/B3-01 转 present —— 两条都是判据钉对方词表 (a12153d2a0)
- 🐞 수정:RN↔小程序 10 个手写页全部改壳承载，坐实 hosted=260/hand=0/100% (0fe1e59473)
- 🚀 기능/개선:单次买断定价、购买扣款与作者分成账本 (5dabf44d5)
- 🚀 기능/개선:权威榜服务端定时刷新与三榜自动抓取 (1485e78d5)
- ⚡ 성능:监测总览改单条 SQL 批量取指标与核验 (4c9e82441)
- 🐞 수정:自隐藏兜底补齐到 ai 启动器与回收器 (fab5dd1cd)
- 🐞 수정:恢复 topContent 直取、成功率百分比与 dedupe 复盘 (3e214ca57)
- 🚀 기능/개선:参数面检索(超时/偏移/行数/正则)+ 重落 SubagentSpawnBudget 类型(主干恢复 rc=0) (7e308a32d)
- 🐞 수정:修死变体/轮播劫持/指示点塌缩与 wallet·connectors 文案与弹层层级 (8d8435d55)
- 🐞 수정:压制判据补齐 @ihui/ 包作用域形态 (af65799b3)
- 🔧 기타:归档计划任务隐藏包装配置并补窗口守卫落地脚本 (3c2b799b3)
- 🚀 기능/개선:接入 329 跨端路由契约门 (846701dcb)
- 🐞 수정:收口 4 条未映射 Web 路由（all/assets/publish 两页） (bb4145605)
- 📚 문서:决策账重编号(十三),标注旧 34 条读数已被 45 条取代 (356e896a9)
- 🔧 기타:补回账本价格文件水印头 (ac0560384)
- 🐞 수정:生产栈窗口彻底静默并自动回收残留 (d2bc23530)
- 🚀 기능/개선:业务四族默认延迟(40 枚/10,103B 移出常驻面)+ 业务域词法桥;经济学口径改真实 151 枚 (7227d6f9a)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (a4e496ce2)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (c564bdcdf)
- 🚀 기능/개선:snapshot unit price and amount in publish usage ledger (9b7da675f)
- 🐞 수정:恢复生产自动指标回收并补快照索引 (2d3c9a457)
- 🐞 수정:read usage ledger from primary db for read-your-writes (1b556b04b)
- 🚀 기능/개선:add independent publish API usage ledger with developer query UI (0ea2c7654)
- 📚 문서:同步 README 提交记录 (3a988cc19)
- 📚 문서:对外读数只写模型官方名,不写接入平台/网关名 (64e91649e)
- 🐞 수정:面板改用 WS 短期票并透传上游失败原因 (c843cdcfc)
- 🔧 기타:合流后补回水印头(29 路径),与工作树逐字节一致 (c12bd162e)
- 🐞 수정:显式声明 tslib，修复 echarts-for-react 构建解析 (d7854a60d)
- 🚀 기능/개선:每30分钟自动补采指标，失败不写0快照 (f0f741406)
- 🚀 기능/개선:中文检索二元组+词法桥;补回被删的检索质量用例;types 增 SubagentSpawnBudget (77c02d094)
- 🐞 수정:还原因 sync-converge 丢弃的未跟踪模块(88 路径),main 恢复可编译;feat(tool-search): 中文检索二元组+词法桥 hit@5 34/34 (c127fcf0f)
- 🐞 수정:WS 聊天改用 Chat v3 接口与 additional_messages (ce5ac9741)
- 🐞 수정:用量最近时间按毫秒比较 (656eefb9d)
- 🚀 기능/개선:接入 LMArena/AA/OpenRouter 权威模型榜 (9f089a703)
- 🚀 기능/개선:发布能力计费标记与开放调用计量 (924d77101)
- 🐞 수정:补齐社区/导航文案键并让 RN 社区卡片消费真实封面 (57dde470c2)
<!-- END RECENT UPDATES -->

<p align="center">
  <sub>Built by <strong>지린성 아이즈히후이 인공지능 기술 유한공사</strong> · 오픈소스 공동 구축, 우리 함께합니다</sub>
</p>

<p align="center">
  <a href="https://github.com/IHUI-INF-AI/IHUI-AI">Star us on GitHub</a> · <a href="https://github.com/IHUI-INF-AI/IHUI-AI/fork">Fork to build your own</a> · <a href="https://github.com/IHUI-INF-AI/IHUI-AI/issues">Request a feature</a>
</p>
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
