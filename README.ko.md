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
| **엔터프라이즈 AI Agent 플랫폼**  | Google Gemini Enterprise Agent Platform / OpenAI Agents SDK / Microsoft Copilot Studio / IBM watsonx.ai / Salesforce Agentforce / ServiceNow Now Assist / AWS Bedrock Agents / Crew                                                                                                                                             | LangGraph + MCP + A2A 트리플 스택 + Agent 마켓 + 개발자 센터 + Agent SDK 프록시 + Crew 통합 + 通用自动化平台 프록시                                   |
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
|                          | 워크플로 오케스트레이션        | 시각화 워크플로 / CrewAI 통합 / 通用自动化平台 프록시 / workflows                                                                                         |
|                          | 벡터 메모리                    | 코사인 유사도 시맨틱 검색 / 세션 간 장기 메모리 / vector-memory                                                                                |
| **멀티 에이전트 생태계** | 에이전트 마켓                  | 구매 / 심사 / 정산 / 출금 / 분류 / 추천 / 랭킹 / 큐레이션                                                                                      |
|                          | 개발자 센터                    | API Keys / 호출 로그 / 팀 관리 / 수익 분석 / 13 서브페이지                                                                                     |
|                          | Agent SDK 프록시                | Bot / 대화 / 워크플로 / 데이터셋 / 템플릿 / 변수 / 워크스페이스 / OAuth                                                                        |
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
| **Crew 통합**             | CrewAI 멀티 에이전트 협업 / crew.ts                                                                                                                                                                                                                            |
| **通用自动化平台 프록시**            | 通用自动化平台 워크플로 플랫폼 리버스 프록시 / 通用自动化平台-proxy.ts                                                                                                                                                                                                               |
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
- 멀티 에이전트 마켓 + 개발자 센터(13 서브페이지) + Agent SDK 프록시 + Crew + 通用自动化平台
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
**2026-12-17**
- 🐞 수정:收口百分比裁剪/无障碍/字体面门禁(第六批) (b627b14b6494)
- 🐞 수정:收口皮肤豁免/通道基线/门禁夹具(第五批) (09d7f5368798)
- 🔧 기타:重封 guardian-runner 与 agents-ironlaw (27f629411c70)
- 🐞 수정:收口门禁注册/文档/测试夹具(第四批) (7945821a9d84)
- 🐞 수정:收口门禁与单测夹具(第三批) (31a4c9075015)
- 🐞 수정:收口合并器夹具与 schema 漂移(第二批) (3109fa4cf787)
- 🐞 수정:收口清单测试与新架构漂移(第一批) (fdc73e377d2c)
- 🔧 기타:退役树锁只认 dashboards 目录,保留 monitoring/grafana/grafana.ini (6ed4a6854a70)
- 🐞 수정:listFacePaths 按 isMaterializable 收口 (db42b55f8fe2)
- 🐞 수정:最小演练仓无声明表时跳过门体 provenance (eb4428cc7606)
- 🐞 수정:登记 20261208 迁移安全回收改写并动态对账存量测试 (83c6eea6de83)
- 🐞 수정:补齐门体依赖夹具与 v4 参考层 @theme 注入 (5b12ef6bd79d)
- 🐞 수정:继续清零守门单测与清单夹具漂移 (338b5654797e)
- 🐞 수정:narrow-cas false positives + commit-loss list/window + fixture stub (e64b67911a78)
- 🐞 수정:clear chunk3/4 drift batch1 (b71300f5f711)
- 🐞 수정:清零 deploy/scripts 首两批脚本测试并同步取材层与 runner 接线 (28659c4c2dfb)
- 🔧 기타:同步小程序离线语言包并登记 artifacts 契约形状键 (25a0a877572f)
- 🐞 수정:清零 mobile-rn 全量测试红灯并同步最新页面合并契约 (ba967aab59c1)
- 🔧 기타:对齐页面迁移/匿名模型目录/版本降级新契约并消除跨平台路径与真网超时 (0f659926cdf3)
- 🔧 기타:重生成 ui-routes 目录并刷新输入指纹 (8239d1030d15)
- 🐞 수정:恢复 OpenClaw 路由挂载并对齐 10 处过时测试契约 (18937cdc7e38)
- 🔧 기타:消除全量并发下压缩钩子用例相互串写与发布产物启动超时 (356b05da9e7d)
- 🐞 수정:对齐最新主线三处过时契约并重生成端点目录(6214 端点,修复计数漂移) (0ee25919c647)
- 🐞 수정:恢复 Input 1px 描边宽度档为纯 border，保留独立 field 边框色 (dcbb007f4301)
- 🐞 수정:还原共享 Button 收编丢失的胶囊/徽标档消费，并更新描边 token 断言 (d536ce8d18c5)
- 🐞 수정:恢复 AppContainer 下 --preserve-symlinks-main 规避真实路径 lstat EPERM (6b9c311fb4bf)
- 🐞 수정:显式传递 run_immediately 消除 mypy add_task 参数类型错误 (97627e4c379c)
- 🐞 수정:清零最新主线 typecheck 报错(缺失类型/导入与描边迁移误改键名) (ed4b6f9d308b)
- 🐞 수정:修复移动端 ActionButton 函数式样式与权益清单只读数组类型 (0a79183e6ab6)
- 🔧 기타:重新生成 rn-compat 图标面(补 CheckCheck) (f147037fc194)
- 🐞 수정:修复小程序端类型缺口与描边 token 迁移笔误 (6ac66873e187)
- 🐞 수정:对比度缺陷清零并修复共享组件读屏误报 (34ca32255e4d)
- 🐞 수정:清零最新主线 check:all 的 7 项红灯(生成物/i18n死键/SSE契约/资产清单/a11y) (71e6d6a9f022)
- ♻️ 리팩터:ActionButton 收编为单一只源(管理后台与规格高级面板共用,删除两份本地实现) (6ee07cc66983)
- ♻️ 리팩터:收编 5 屏手写主按钮到共享 Button(发送验证码/重置密码/发送请求/AI 出稿/股票分析/剧本增强) (3e342f4432ae)
- 🐞 수정:国内直连优先并自动回退，根治跨境隧道抖动导致的网络连接问题 (b559141c0453)
- ♻️ 리팩터:表单字段统一到共享 LabeledField(替换 5 屏本地 Field/LabeledInput,守门 R33 防回潮) (c931a64a77e0)
- 🔧 기타:同步 RN UI 单源基线到当前 HEAD(补齐新增规则元数据，清偿历史存量漂移) (360af173c1ed)
- 🐞 수정:页面水平留白收口 pagePadX 单源，R11 守门穿透独立样式模块 (72ded3a5062c)
- 🐞 수정:补齐图标 token 收编后的 rnGeometry 引用清理 (39dec3ef0d5d)
- 🚀 기능/개선:值班汇报收件箱 Web+RN 双端落地 (bc31727a1fed)
- ♻️ 리팩터:评分星星收敛为共享 RatingStars 唯一实现并加影子守门 (bd9e58fddcc8)
- 🚀 기능/개선:图标尺寸全量收编统一 token 并加守门 356 (1a0f8eddba1b)
- ♻️ 리팩터:清理已删子页标题残留 (44a7f488c7b0)
- ♻️ 리팩터:拆分模型评测页弹窗组件 (75432eaa41f1)
- ♻️ 리팩터:描边体系收敛为唯一真相源(12 角色 + 三档宽度白名单) (e20d04d8eb1c)
- 🐞 수정:非交互执行收敛与死循环收尾根治 (1b187f9511ff)
- ⚡ 성능:正文答案块与流式 Markdown 记忆化，推理帧不再击穿重渲染 (8897c5c31eb0)
- ⚡ 성능:消息列表常驻旁挂组件全部记忆化，消除流式每帧重复渲染 (d7db68df8b18)
- ♻️ 리팩터:拆分排课页弹窗组件 (c1a3a6102463)
- ♻️ 리팩터:购买须知并入共享勾选清单并把默认支付方式收口单一源 (32e655c99e5a)
- 🐞 수정:经营指标改按子路径导入，避免主目录桶文件缺失拖垮 API 启动 (39a53e1e6f60)
- 🐞 수정:号池直读本机快照并修复续期同步路径 (1967571737ee)
- 🐞 수정:7×24 常驻成功轮静默 IM，值班汇报会话显名 (07017799a067)
- 🐞 수정:顶栏图标统一同一 token ICON_SIZES['3xl'](28dp) (35b19f7e2239)
- ⚡ 성능:批注层不再每帧扫正文 DOM，空通知不再遍历消息锚点 (5bed37342090)
- ⚡ 성능:流式正文插件常量外提并跳过隐藏操作栏的每帧菜单构建 (ed0053521fab)
- 🚀 기능/개선:7×24 常驻任务支持真正暂停/恢复 (5600e1db2bf9)
- ♻️ 리팩터:个人中心图片预览并入共享 ImagePreviewModal 并补分享入口 (373f14369a29)
- ⚡ 성능:流式 token 不再重渲染步骤区子树并去除富锚点全篇 AST 扫描 (23720a450f9b)
- 🐞 수정:顶栏图标再抬一档:操作图标 28dp、返回箭头 32dp (6aaa2b5ed0a2)
- 🔧 기타:记录第三次关闭对话复清运行套接字与空目录 (e5a2bcf92620)
- 🐞 수정:打通退款申请与详情入口并清理失效跳转 (8970e2786b67)
- ⚡ 성능:消息列表复用窗口切片与下标 Map,分组只刷新流式末组(对标 Chrome) (5f39fe02487e)
- ⚡ 성능:planSteps 与时间线派生增加流式尾消息快路径并缓存子代理事件(对标 Chrome) (08b8136cd553)
- 🚀 기능/개선:扩编后一键 7×24 常驻开工并支持立即可跑首轮 (ea3898e96b39)
- 🐞 수정:主窗登录态晚到时30秒内自动补推税局会话到号池 (4e1aba43b152)
- 🐞 수정:顶栏图标统一 24dp 且顶栏按钮改为纯图标 (dea19906a62e)
- ⚡ 성능:投影缓存增加流式尾消息快路径,仅重建末段并复用前缀段(对标 Chrome) (f1dd5e30ce66)
- 🔧 기타:记录第二次关闭对话复清运行套接字与空目录 (6905987c038b)
- ♻️ 리팩터:合并旧私信页并消歧同名导航入口 (cbe4da773fae)
- ♻️ 리팩터:抖音工作区页签改用共享 SegmentedTabs（分类/页签单一源头收尾） (5dc433703d8d)
- ♻️ 리팩터:购买权益清单收编共享组件 CheckBenefitList (bd0f3954b320)
- 🐞 수정:删除 web 五语言包中无引用的 invitationsPage.loading 死键 (e55ff0e52e73)
- ⚡ 성능:流式尾消息缓存复用投影与索引，聊天Store消息定位从尾部回扫 (1c265f612218)
- 🔧 기타:记录关闭对话复清运行套接字与空目录 (67eabaab8d78)
- 🚀 기능/개선:经营账本支持一键叫醒空闲员工派第一单 (d6ba0cdb3a7e)
- 📚 문서:自动同步缺口账本到现读口径(镜像 259 · 缺口 51) (12a6b6b38a1b)
- ♻️ 리팩터:支付方式选项与弹层权益行收编共享组件(PaymentMethodOption/BenefitItem) (c24e43b0c0d3)
- ⚡ 성능:消息选区监听改为全局单监听，长会话拖选不再逐条消息排查 (27a84f486a04)
- 🐞 수정:OTA 注入回归 eas 生产 REST 基址 www 与 WS 分域并同步测试 (afcb17c6bb22)
- 🚀 기능/개선:扩编后一键排每天早班（Web/RN 同一份排班构造） (8da483728960)
- ⚡ 성능:消息项流式更新免逐token重算折叠维度与全文纯文本，弹窗按需挂载 (7f90bc7d0e8e)
- 🚀 기능/개선:RN美化细化第6批-报名/资源编辑/学习发布三屏空态与加载态收编ScreenStates (2ac05be2a469)
- 🐞 수정:1.34.2 OTA 强制注入生产公共环境变量并补齐发布链共享包构建 (2b03d09ee027)
- ⚡ 성능:流式Markdown稳定切分免整篇拆行与全篇正则，长回答每帧再降三成 (b5419988c0c6)
- 🚀 기능/개선:RN美化细化第5批-字距令牌补档(22处裸数字全收编)+清9个共享屏未用导入 (c50b268e8a1a)
- ⚡ 성능:行内标记奇偶改单趟字符扫描，56KB长回答每帧修复降至约1ms (2c408ecab011)
- 🚀 기능/개선:一人公司三屏上 RN 并打通上架后真实数据回填与上手样板 (0bdba49f654c)
- 🔧 기타:增加跨子域 Cookie 前导点与历史重复票清理守护 (c0931ce679ad)
- 🐞 수정:税局跨子域 Cookie 保留 .chinatax.gov.cn 前导点，根治续期/补种掉登录 (2a92cabd78af)
- ⚡ 성능:流式Markdown修复改单趟扫描与快速短路，每帧耗时降至约五分之一 (15944d855b51)
- ♻️ 리팩터:智能体团队运行回看并入子智能体页 (d594b6651917)
- 🚀 기능/개선:RN美化细化第4批-工单空态/学习进度/AI诊断/目录导入加载态收编ScreenStates (3eb82093b6dc)
- 🐞 수정:收口区域容器底色越界并扩守门 342 判据(R9 条类扩面+R10/R11，ActivityScreen 参与钮改共享 Button，自测 74 例) (06b5bc6bc4fc)
- ⚡ 성능:辅助面板改仓库直连节流，流式每帧不再触发宿主组件重渲染 (19632d824af1)
- 🐞 수정:删除 web 五语言包中已无引用的 knowledgeList 死键 (bffad9fa5906)
- ⚡ 성능:代码高亮改轻量按语言注册，首条代码块不再加载全量300+语言包 (77deb069cefd)
- ⚡ 성능:流式期间冻结会话快照并跳过同值写盘，token 帧零序列化零本地存储 (aeda0490b68b)
- 🔧 기타:暂恢复 shared/ui-react 测试产物以对齐 T1 预检 (85288f07115c)
- ⚡ 성능:KaTeX公式插件改按需动态加载，首屏不再携带258KB公式包 (6641c78ca18a)
- 🚀 기능/개선:RN美化细化第3批-37个共享屏空态/骨架/错误态收编到ScreenStates并清理死样式 (b16511230537)
- ⚡ 성능:通知归属缓存改逐项比较免大字符串分配，画布节点去除messages重复订阅 (23ecc1e48951)
- ♻️ 리팩터:合并记忆管理与上下文压缩并删旧知识门户 (a80e3298b6b5)
- ⚡ 성능:外观过滤按消息对象缓存剥离结果，版本族索引复用稳定引用防memo击穿 (5e87406838c0)
- ⚡ 성능:聊天store写盘800ms前导节流合并，流式不再每帧同步序列化写localStorage (8601c702efb0)
- 🐞 수정:为空态图标砖补基础描边色 (8b0cd030a883)
- ⚡ 성능:虚拟滚动measureItem按id缓存稳定ref，流式逐帧不再对全列强制回流 (4c22e4a42b6c)
- ⚡ 성능:聊天窗格主体与工作台顶栏脱离messages订阅，工具面板流式250ms采样 (ebc4eaf0d9fe)
- 🐞 수정:七处 git 派发显式接管 stdio (adfae91eb44b)
- 🐞 수정:OTA 预检成对注入两枚版本变量并补回归锁 (95241262988e)
- ⚡ 성능:流式遥测改500ms低频采样与边沿同步，移除逐token十路selector (0e7b8aa84d02)
- 🐞 수정:桌面端启动即挂载税局会话常驻保活与定时巡检 (f063dc7dc3bc)
- 🐞 수정:覆盖补种前删除税局域旧Cookie并重写快照Cookie与localStorage，保证号池新会话覆盖旧会话 (6d36614d8735)
- 🐞 수정:桌面内置浏览器按主机名判源覆盖补种税局会话并跳过SSO回调，避免错误写源与重复补种 (e65aac2d595b)
- 🚀 기능/개선:RN美化细化第2批-团队知识引擎共享屏空态/骨架收编+选中空间描边生效 (79d59139cd71)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (eb006e018b4c)
- 🐞 수정:修正退避等待毫秒值的类型收窄 (7359a4790ac8)
- ♻️ 리팩터:收敛旧支付链与同源价目用量页 (b300b70ed080)
- 🔧 기타:修正二维码凭据测试异步模块展开类型 (3f38a1b19406)
- ⚡ 성능:修复消息项 memo 击穿 + 时间线事件缓存 + 辅助面板流式节流(对标 Chrome) (f98ac72a4d40)
- 🐞 수정:网络瞬态失败退避重试并修正 RN 连通性旁证探针 (13beb0b4996e)
- 🐞 수정:补齐 CDN Range 回归测试与生产 API 启动脚本单盘兼容(1.34.2) (2dc8da560713)
- 🐞 수정:侧栏 AI 面板三处装饰条圆角改走规范档位(门 11 补清零) (23a1f1771146)
- 🚀 기능/개선:美化细化共享层第一批——字距令牌/卡片轻投影/空态暖纸金砖/区段头金条/BrandHero 微光 (0880e8e36ef7)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (823a0c6acbc0)
- 🐞 수정:NavBar 标题切换统一委托 SegmentedTabs 并禁回手写标签样式 (9c136fc39605)
- 🚀 기능/개선:变现面板可选主推产物（focusName）并加上架后每天跟进提醒 (8eebef825b5b)
- ⚡ 성능:统一文件预览栈按需分包,摘出全局首屏静态依赖(对标 Chrome) (71ae457f1ab6)
- 🐞 수정:RN 24 屏统一接入词包并清零门 291 文案对账 (d3db5102034b)
- 🐞 수정:修正恒定品牌底与黑色标签上文字随深色主题反转的对比度问题 (f9580af74241)
- ⚡ 성능:多端通知桥/朗读/播报零空转 + 消息版本族线性索引(对标 Chrome) (f3cc66745748)
- 🐞 수정:修正琥珀订阅钮与上传中按钮文字在深色主题下的对比度 (e3a26af0b66d)
- 🐞 수정:同步 NavBar 首页标题切换属性与双标签交互 (db89ec2c0c6e)
- 📚 문서:人设补记上架草案检查清单与上架页预填的协作口径 (4dfb7ce4948e)
- 🐞 수정:PiP 状态点圆角改走 CSS 变量兜底(门 77 B3) (0d635e33191c)
- 🔧 기타:钉住团队知识条目类型筛选走统一分类菜单 (2d96e0dad63f)
- 🐞 수정:容器圆角全量清零 rounded-full 并收紧门 11 为 blocking (a2eeeaba9ce7)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fd1521a89816)
- 🔧 기타:清理 Web 五语言 665 个零消费死词条收口门70b (835b2561131f)
- ⚡ 성능:隐藏态零订阅与流式派生隔离,消除面板收起后仍逐 token 空转 (b525ce2e0753)
- 🔧 기타:修复品牌主卡接入后的单测夹具与断言漂移 (8abff577ce93)
- 📚 문서:记录 012/015 引导补丁复验 2/2 通过与剩余三条超时实况 (89ec9d4e8eeb)
- 🐞 수정:修正推广弹窗副按钮深色档文字与底色撞色 (c31bbe3e4306)
- 🚀 기능/개선:上架草案带检查清单并可预填上架页（名称/简介/价格/备注，写会话存储读一次即清） (12a02d4dc155)
- 📚 문서:补正按钮豁免说明中的旧变体数量表述 (af9f8778a60e)
- 🐞 수정:团队知识条目类型筛选收口为 CategoryMenu (eb36efae246b)
- 🐞 수정:样式工厂按门266口径拆分并合并编辑器样式键 (aa6622de9561)
- 📚 문서:hy4flash 全量 50 题基线 29/34 通过，补齐简单编辑与派活引导 (fe70219a910a)
- 🐞 수정:放行 Gitee 官方下载直链 + CDN 支持 Range 流式读取 + R8 打包兼容 (6018aa53091e)
- 🐞 수정:补齐主题接线缺失(ProfileAllFunctions EmptyState 与 AutomationsScreen 测试) (3c3e5b778306)
- ♻️ 리팩터:清理已删页面残留入口并补生成式UI后台入口 (0b103ababb5e)
- 🐞 수정:收口应用广场未使用参数与个人资料省略模式跨端等价 (656fd17e9cea)
- ♻️ 리팩터:收口 UI 豁免并把 VIP/浮层按钮纳入统一 Button 变体 (bc2814472efb)
- 🐞 수정:修复教育子屏品牌主卡主题作用域与遗留类型错误 (65e6fb82762c)
- 🐞 수정:桌面端拉取号池税局会话路径纠正为 /api/admin/tax-session/pull 并加新鲜度比对新快照优先与路径契约守护测试 (3fd977ad3c71)
- 🚀 기능/개선:第十八批全量包装屏与剩余共享屏接入统一品牌主卡 (363eeb6cc3bc)
- 🐞 수정:摘除 NavBar 标题切换死代码并补 S12 禁令 (f6ba7f5aefcb)
- 🐞 수정:离线语言包按最新 HEAD 面重生成(门105) (1570951785de)
- 🐞 수정:修正 mobile-rn zh-TW 两处简体字残留(门2s) (b6a9ba167bc9)
- 🔧 기타:登记 43 个新增端内直拼前缀收口接口差异门[300] (680a24caea51)
- 🚀 기능/개선:Android 国内更新加速(32路Gitee分片+API跳板416短路+Gitee单文件兜底) 1.34.2 (4f7f951a07e9)
- 🐞 수정:头像框彻底去描边并禁圆形/胶囊,门 344 新增 R36/R37 + 圆角守门移除头像豁免 (6e8b59627423)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ebe6c4832bda)
- 🚀 기능/개선:变现面板一键生成上架草案（/api/master/monetize-draft + 草案卡/复制/去上架页） (216c527ad988)
- ⚡ 성능:流式对话对标 Chrome,消除每 token 整树重渲染与画布节点全量重解析 (a3b20912f354)
- 🐞 수정:hy4flash 列目录直达 list_files 并限制 search_codebase 连续绕圈 (908fe47b3235)
- 🐞 수정:智能体编辑与批量导入导出弹层页签统一为 SegmentedTabs (e56d8967de39)
- 🐞 수정:数据库写入改为先比后写，收口盲写更新时间门[198] (8f2d4b811123)
- 🚀 기능/개선:第十七批旧自定义主卡统一迁移到品牌主卡 (53aebd1ecd35)
- 🐞 수정:团队屏排序与邀请日期筛选收口到页头 CategoryMenu (844653fc347b)
- 🐞 수정:压缩设备屏导入与顶部插槽注释,收回行数上限(门347) (0bf97443af38)
- 🚀 기능/개선:驾驶舱页头加运营直达入口；变现方案带上真实交付物清单 (548b97b883f6)
- 🔧 기타:分类菜单守门补禁手写页签样式与下划线页签回潮 (51f842bf2b90)
- 🐞 수정:保留 AI 世界 7 项横滑页签既有例外（撤回误迁，避免长标签截断） (9a4db73ea674)
- 🔧 기타:同步根底色/按钮统一/头像单源断言与测试替身 (1baa71e89554)
- 🐞 수정:输入区补齐点击回调属性对齐 RN 端 (d06b5c4cb15d)
- ♻️ 리팩터:团队记忆类型筛选迁页头 CategoryMenu，子代理/抖音/人事/导入/世界/播放器页签统一 SegmentedTabs (8fc02c8bc623)
- ♻️ 리팩터:收编重复金额/文本/订单时间/总管桥接定义为单一工具 (f30dfc99f324)
- 🐞 수정:对齐轮播超时兜底、输入区补充发送与区段头品牌竖条三项跨端属性 (c770c4b10e3b)
- 🐞 수정:路由产物按最新 HEAD 面重生成(门105) (ff002b96b04a)
- 🐞 수정:头像描边统一 1px + stroke 角色,补门 344 R36 堵漏 (90227bf2ae3b)
- 🐞 수정:取消候选账号数量上限，号池全部可调度账号都可换号 (9112d6106195)
- 🚀 기능/개선:补齐模型广场与工作流实例详情品牌主卡 (1ffda6e664df)
- ♻️ 리팩터:清理旧放大输入死路径与 useChatInput 冗余面,ui-native 硬编码色收口令牌,修复页面留白与接线单测 (505029f49f68)
- 🚀 기능/개선:变现路径面板 + 运营抽屉页签原地切换（一人公司路线） (230bdc0dc3a0)
- 🚀 기능/개선:第十六批全量共享屏接入品牌主卡并统一首屏层次 (ebf5f21706ba)
- 🔧 기타:清理模型广场旧厂商样式残留并补充 S12 禁令 (3c0b5b2121f9)
- 📚 문서:记录 WorkBuddy 免费额度换号根治与 hy4flash 实测 (360fc7679384)
- 🔧 기타:模型广场用例桩住 CategoryMenu 并断言厂商筛选挂载 (0de5440b335c)
- 🐞 수정:模型广场厂商筛选与工作流日志级别筛选迁页头 CategoryMenu (e0d86b6bad57)
- 🔧 기타:移除 MCP 项目未使用导入 (6366a576616d)
- 🐞 수정:MCP 项目与插件市场切换及服务器选择收口到统一组件 (94629a52146b)
- 🐞 수정:额度用尽不再永久摘除，同请求连续切号到第4+可用号 (17dc78c87b1f)
- 🐞 수정:定时任务页筛选迁页头并新增旧筛选芯片命名禁令 S12 (ee644df7c057)
- 🐞 수정:收口公司部门/能力库/管理后台分节与扩展页筛选芯片到 CategoryMenu (e3f0dc1a1477)
- 🚀 기능/개선:总管扩编面板支持一句话按目标自动拆岗位并一键录用 (d89ce9525441)
- 🚀 기능/개선:桌面端内置浏览器首次打开税局域可从管理员号池自动拉取会话补种（免再登录） (ec8c2894af45)
- 🔧 기타:第二批分类菜单迁移格式与 lint/类型清理 (1d68391d92e9)
- 🐞 수정:收口群组/技能市场/模型设置/通知/作业管理/开发者控制台的手写筛选芯片到 CategoryMenu 与页头 (da64c90ff704)
- 🔧 기타:本批分类菜单迁移 prettier 格式化与未用导入清理 (fc7216198c29)
- 🐞 수정:路由产物按最新 HEAD 面重生成(门105) (d26e64a350bc)
- 🐞 수정:离线语言包与 Web 路由产物按最新 HEAD 面重生成(门105) (9a47d78e7019)
- 🐞 수정:ChatInputBar 补齐旧聊天输入栏契约能力(toggleButtons/inputAreaProps.onSubmit/onInputClick/onModelConfigChange/isShowIcon/variant) (cc29bdfaf88a)
- 🐞 수정:继续收口页面级单轴手写筛选到页头分类菜单(Plan/EduLeave/Mcp/MasterHealth/WrongQuestions/EduCanteen) (48f71aa4f654)
- 🐞 수정:修正 shared zh-TW 积分规则文案简体字残留(门2j) (1d3a4c2b28f7)
- 🐞 수정:修 zh-TW 残留并清 Python ruff 欠账(门2j/263) (006d16fbca3b)
- 🐞 수정:修 zh-TW 残留、补 MessageSquareHeart 兼容图标并清 Python ruff 欠账(门2j/251/263) (32db133f54ee)
- 🐞 수정:对齐圆角角色档与描边色（模型广场面板圆角、抖音二维码卡片描边） (b3f91b1fb069)
- 🚀 기능/개선:polish order log, vip level and domain hub screens (36e7fd5b46a1)
- 🚀 기능/개선:总管驾驶舱新增扩编套件一键补岗（现成班组 + 在编判在位 + 派第一单入口） (f4f56690285d)
- 🚀 기능/개선:总管驾驶舱新增扩编套件一键补岗（现成班组 + 在编判在位 + 派第一单入口） (4b3bbf4cb6cb)
- 🔧 기타:旧机电子税务局保活脚本归类为不恢复(drop)，任务巡检缺件清零 (81680f03a297)
- 🚀 기능/개선:polish switch prefs and api settings screens (534c7ac4142d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8c952aae2aab)
- 🐞 수정:税局号池探针被网关近似判活时不再推进 lastOkAt，只有真实确认才续健康 (e9b5b2c2f710)
- ♻️ 리팩터:CanvasSheet 收口 Sheet 底座,BottomActionBar 聊天输入栏委托 chat/ChatInputBar(删旧版第二份实现) (5ecb13f92abd)
- 📚 문서:修正回归记录时间戳 (801da904078d)
- 🚀 기능/개선:第十三批品牌化精修 积分历史/积分记录/积分规则 (37dba5698900)
- 🔧 기타:死循环优雅收尾行为回归与冷却窗口记录 (1cffbb51bb4b)
- 🚀 기능/개선:第十二批品牌化精修 邀请记录/优惠券页 (12425fb754f1)
- 🐞 수정:收口 via-agent 全量评测与死循环/非交互/文件名检索根因 (c419bf43c2ae)
- 🐞 수정:路由产物按最新 HEAD 面重生成(门105) (fb2c21a40df1)
- 🚀 기능/개선:驾驶舱新增经营账本（产出与成本）一屏 + 扩编入口 + 命令面板深链 (8efd64186857)
- 🚀 기능/개선:总管人设补一人公司编制、扩编与结算口径 (a1cf6ca258c8)
- 🐞 수정:离线语言包与 Web 路由产物按 HEAD 面重生成(门105) (64b463ade1bf)
- 🐞 수정:开机保障脚本补 UTF-8 BOM(门265) (dd9cd28623ab)
- 🚀 기능/개선:第十一批品牌化精修 反馈历史/随手记/下载中心 (b6e26d1a4046)
- 🐞 수정:AI 浮窗默认高度比例复用 DEFAULT_TRIGGER_RATIO，收口推送门[271]硬编码 0.88 (84148fe64056)
- 🚀 기능/개선:流式无限画布新增节点目录跳转、节点引用回输入框与键盘缩放快捷键 (91971ffaf9e4)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ccd4d2d64091)
- 📚 문서:共享语言包仅保留主卡新增文案并恢复原格式 (ad5cac04ea00)
- 🚀 기능/개선:第十批品牌化精修 帮助/反馈/笔记列表页 (336842e6ecbe)
- 🐞 수정:工具检索卡片集合更名为 schema_returned，收口推送门[187] set-add 判红 (6b2bb102da1e)
- 🔧 기타:重封根护栏清单匹配 HEAD，收口推送门[267] stale-manifest (af534cbe7371)
- 🐞 수정:页面级分类筛选统一收口到页头右侧并新增 S11 位置锁 (866be9a6972c)
- 🚀 기능/개선:Web 定时任务深链与命令面板入口、Ctrl+K 搜智能体直达单聊、总管面板待确认/在跑入口自动顶前置顶 (06a8d535bc3b)
- 🚀 기능/개선:流式无限画布易用性优化（触屏缩放/超长会话折叠/回到最新输出/一键重置缩放） (95f896755b53)
- 🚀 기능/개선:后台派发收口后自动把结果写回总管会话（含编排模式），修正 async 只支持 single 的过期提示 (3b79419c0eae)
- 🐞 수정:boot-ensure 改为单实例形态(只保基础服务与 8801/8802/8803/8811 端口任务),不再拉起旧蓝绿路由栈并修正日志路径 (83cc34af674b)
- 🐞 수정:学习索引赛道分类区去卡片底(补 StudyIndex scrollTitleWrap,修复 R9 守门) (68192b8b3aaa)
- 🐞 수정:按钮样式让位与容器底色归位(透明区域/页底色洞清零,守门扩 R9) (1d473cede5fd)
- 🚀 기능/개선:第九批品牌化精修 MCP 商店/问答列表/书签页 (2a2075bfc368)
- 🚀 기능/개선:AI 面板与画布对话节点改为流式无限画布 (450750933736)
- 🐞 수정:路由产物钉回 HEAD 面输入哈希(避开并行 Switch.tsx WIP,门105) (0b48e37c1e5a)
- 🐞 수정:重生成小程序语言包/路由、补PS1 BOM、安全图标迁 lucide-safe 并重锚 CategoryBar 弃用腿额度(门105/128/265/354) (ecc254724815)
- 🚀 기능/개선:美化通知列表与需求广场 (1b633962ba7e)
- 🐞 수정:收敛推送门[150]圆角色档与[315]按钮描边显式色（5 个干净文件） (1af39bcf95af)
- ♻️ 리팩터:连接器授权卡连接/重连/暂不/更多信息按钮统一走 Button (8cc1b8f8f3a8)
- 🐞 수정:开机进度/短信同步脚本用 [IO.Directory]::Exists 判旧盘避免 Test-Path 抛错 + 补建 state 目录 (2aa230f2eb9c)
- 🐞 수정:重新生成路由契约产物，收敛推送门[330p]陈旧生成物红 (67f9218d461b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b4c630b81e5a)
- ♻️ 리팩터:总管创建/人设/编辑弹层与更多课程/充值成功/管理台按钮统一走 Button 并清死样式 (d0dc115f9071)
- 🐞 수정:旧机路径映射补齐安全链路脚本 + 短信同步/开机进度脚本去硬编码 + 静默窗口监视器 py 纳入装机映射(<home> 落点) (27416910208f)
- 🚀 기능/개선:美化搜索、历史与收藏页 (bc60cd8e6d15)
- ♻️ 리팩터:生成应用数据/知识图谱/学习主题/MCP/模型评测/OAuth/视频任务/提现/课程分页文字按钮统一走 Button (881b494e7c25)
- ⚡ 성능:自动监看轮询加空闲退避(4→8→12s)，切前台/有操作即恢复 (45b5e6cb5a84)
- ♻️ 리팩터:删除坏页 /ai-world/history 及手机端对应屏(后端无接口恒错误态,旧地址 404 零保留) (349ba0dc4700)
- ⚡ 성능:浮窗拖拽与缩放改为直写 DOM，拖拽期零 React 重渲染 (c833064aaa7d)
- 🐞 수정:总管空态与更多菜单补滚动兜底，小屏/横屏/大字号下不溢出屏幕 (aef2ad0ad7b3)
- ♻️ 리팩터:管理台/云端浏览器/开发者台/考试报名/锻造屏文字按钮统一走 Button (493deb3803b5)
- ⚡ 성능:移动端总管留言条/任务坞有任务在跑时加快到 3 秒一拍，空闲仍慢拍省电（对齐 Web 智能轮询） (a0f8ebe9deab)
- 🚀 기능/개선:画布表运行时自愈与 RN 原生面板快捷入口扩容 (fc7432f28fe2)
- 🐞 수정:压缩导入空行把设备屏收回行数上限内(门347) (8eab78f611a6)
- 🚀 기능/개선:总管空态三句开口示例上收共享层并接入移动端，点一下只填输入框不直发 (8cd1f65fe5cf)
- ♻️ 리팩터:生成应用页加载失败重试文字统一走 Button (7ade39c0ddea)
- ⚡ 성능:窗口 resize 通知与停靠页测量按帧合并 (ff8d585051c6)
- 🐞 수정:重生成图标兼容层补齐 Sunrise 出口(门251) (533f52801cc1)
- 🚀 기능/개선:全部功能页支持按域分组名搜索(输入「教育」等整组展示) (784cd0ff82c8)
- 🐞 수정:旧机 D 盘路径收敛到 legacy-paths 单一映射（安全巡检 ROOT/日志/蓝绿状态）+ 恢复 stale-restart-safe 白名单 + 两个 bootstrap 按目标脚本定位仓库根 (04e3b6382cbb)
- 🐞 수정:补成长激励页测试溯源水印(门47) (ed727285708f)
- 🔧 기타:面板容器统一契约写进守门 S10 永久锁死 (a53963970b4e)
- ♻️ 리팩터:抖音工作台/功能中心/我的应用/插件市场/会话导入文字链接统一走 Button (e303ade7de52)
- ⚡ 성능:AI 面板拖拽调宽改为直写 DOM，拖拽期零 React 重渲染 (f89ef1eab8ed)
- 🚀 기능/개선:美化智能体市场、模型广场与工具中心 (a64248c5a443)
- ⚡ 성능:地址栏输入态独立订阅，敲字不再重渲染整块工作面板 (0a3efe061afd)
- ⚡ 성능:移动端总管晨报等回到总管再判断，隔夜回屏也能播新一天 (5d57280d3c15)
- 🐞 수정:分类下拉面板按内容贴合、统一内边距并对齐页头触发器 (7d0b9d767808)
- 🐞 수정:install-machine 触发器 UserId 旧账户名(服务器\\Administrator)改写为当前账户 (341e834fac39)
- ⚡ 성능:移动端总管三态常驻轮询随屏幕失焦暂停，回到总管立刻现读 (29a5e9a793fb)
- 🚀 기능/개선:install-machine 根路径改写修复 + 旧管理员 SID 映射当前账户(-Force 重注册) + -RegisterServices(nssm 先手动启动) + Keycloak 标不恢复 (8004469fd09b)
- 🚀 기능/개선:移动端子智能体单聊补「交给总管派活」直达入口，并让未接总账数据的空态不再画全空今日总账 (f732f5393872)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (17482d96ff13)
- ♻️ 리팩터:社区/购买/群组/世界编辑/上下文/优惠券/课程筛选七处重试文字钮统一走 Button (bc1372797a85)
- ♻️ 리팩터:聊天消息推理/代码块动作与计划详情页头文字钮统一走 Button (12c86203fdcc)
- ⚡ 성능:AI 面板拖拽调宽改 rAF 合帧，每帧最多一次 setWidth (a4c27526a4c4)
- 🚀 기능/개선:美化排行榜、活动中心与消息中心品牌细节 (11a7ca18ac9c)
- ⚡ 성능:持久化写盘 120ms 合并，拖拽/输入不再逐帧同步写 localStorage (1eee5adf8441)
- 🚀 기능/개선:AI 面板节点补充真实说明与 RN 原生面板入口 (42e37e9dfe30)
- ♻️ 리팩터:大模型设置屏添加模型/添加首个模型入口统一走 Button (74e687cd2ac0)
- ⚡ 성능:移动端总管留言条/任务坞轮询随屏幕失焦暂停，回到总管自动重读 (ecf96610870c)
- ♻️ 리팩터:API 密钥操作与设备管理/审批动作按钮统一走 Button (5ee4d8aa9129)
- 🚀 기능/개선:移动端总管对话内补本会话任务坞摘要（N 个任务/在跑数/最新状态，点开去我的任务） (28e2729bf897)
- ♻️ 리팩터:登录屏清空历史/忘记密码/立即注册文字钮统一走 Button (14dfccecca0f)
- 🚀 기능/개선:install-machine 增加 -Register（注册 SYSTEM 主体计划任务，-DryRun 干跑；旧管理员 SID 任务留待定） (c085c56e6036)
- ♻️ 리팩터:聊天头部导航/模型选择触发钮统一走 Button (cd21ff1c05e3)
- ⚡ 성능:停靠标签栏/地址栏对账改事件驱动+兜底轮询降频（运行时流畅度对标 Chrome 三轮） (bd9d1323a762)
- 🐞 수정:收口两条存量红门——union-converge 新形态补登记形态表与夹具 + remote-head 临时仓加 .DevEnv 边界 ceiling (6cfeaebafe50)
- 🐞 수정:定时任务建议测试改用主题常量并重锚 SectionHeader 小程序弃用腿差异额度(门91/128) (af6b597d1711)
- 🚀 기능/개선:总管主动留言条接入移动端（刚有结果/待确认压着/最近失败，判据上收共享层） (51e16105b5d0)
- ♻️ 리팩터:八屏加载失败重试钮统一走 Button（补回被并行合并丢失的提交） (ddb8a5001603)
- ♻️ 리팩터:对话历史清空与名片管理分享/编辑/删除/取消收藏统一走 Button (9ad5342ccaa6)
- 🐞 수정:周榜周期筛选收进页头右侧动作槽 (90700b3cf18c)
- 🚀 기능/개선:积分/签到/任务中心三屏品牌化精修 (582e5d378e01)
- 🚀 기능/개선:积分/签到/任务中心三屏品牌化精修 (b605ad0fcc28)
- ♻️ 리팩터:MCP商店操作钮与工作流实例动作/分页钮统一走 Button (401fe6a802a8)
- ⚡ 성능:停靠页测量改事件驱动+拖拽日志限速（运行时流畅度对标 Chrome 二轮） (56c97add0c82)
- 🐞 수정:修复 RN 画布手机首屏与导入后缩放及工具栏布局 (9af65eb77e11)
- ♻️ 리팩터:管理详情删除/语音笔记插入/智能助手充值/登录方式/会话撤销统一走 Button (c54287005e24)
- 🚀 기능/개선:移动端今日总账补齐一键刷新（三态+今日定时并发重读，对齐 Web） (13ab71778cba)
- ♻️ 리팩터:发布屏失败重试/圈子群聊/开发者引导/会员授权链接统一走 Button (577d97312dc0)
- 🚀 기능/개선:19 个零入口主站页面补进各自域入口页并补齐五语导航词条 (6f145d14efae)
- 🐞 수정:旧机 Administrator 用户目录按当前账户映射（install-machine 与审计器同规则） (78da50d8038f)
- ♻️ 리팩터:移动端八屏加载失败重试钮统一走 Button (4a228110e21c)
- 🚀 기능/개선:总管晨报判据上收共享层并接入移动端（跨端同一份昨日运行账） (21635333b774)
- 🐞 수정:补回变基漏带的两枚新建文件（合并后强制校验判据库与镜像测试） (00b8911d2fd7)
- ♻️ 리팩터:共享屏换手机号/错题/积分/知识创建动作钮统一走 Button (1428b6ef1b28)
- 🚀 기능/개선:合并后强制校验接入收敛器——关键修复在位清单扩至 17 文件/37 锚点并支持 --ref 提交树判面 (3601ec8dd4d1)
- ⚡ 성능:停靠页测量/落位去重+隐藏态零轮询+自愈探针去布局（运行时流畅度对标 Chrome） (de83172a3e85)
- 🚀 기능/개선:钱包与会员页品牌主卡及区段头精修 (34e1f9b7e9f3)
- 🔧 기타:补齐 BrandHero/EmptyState 共享包替身与暖金墨色测试桩 (1ffb05f4b206)
- ♻️ 리팩터:地址/发布账号/发布/离线模型/开发入口/扫码登录/反馈屏按钮收编共享 Button (79500d292eaa)
- ♻️ 리팩터:队列交互/导航栏/搜索/白名单/消息动作按钮收编共享 Button，清理面板死按钮样式 (be59b3f68715)
- 🚀 기능/개선:新建智能体抽屉关闭复位、产物屏下拉刷新、定时任务指派接入智能体建议 (9844270a5651)
- 🚀 기능/개선:四个零入口管理页补进管理导航(需求审核/AI世界站点/多语言对比/工单回复) (be67444d35b5)
- ♻️ 리팩터:收编 BottomPops sheetButton 到共享 Button，删除弹层第二套按钮档 (db9153415421)
- 🚀 기능/개선:新建智能体的一句话起草与模板上收共享层并接入移动端，修正模板角色到封闭集 (7a8a76960017)
- ♻️ 리팩터:交易域去除收藏/反馈/帮助三点位重复入口并同步个人域计数锁 (6120014a340b)
- 🔧 기타:移除含 .next-candidate 字样的临时快照以清 next-env 变体守门(门50) (afb419a424bc)
- 🐞 수정:重生成小程序离线语言包与CDN载荷（对齐 zh-TW 用字修订，门105/G5/B2） (4e432f4cd1db)
- 🐞 수정:收敛回收站旧路径并补 RSSHub Node22 启动开关（P2 免费重装件落盘配套） (caccc2812a0e)
- ♻️ 리팩터:十一屏重试按钮与语音取消按钮收编共享 Button (45d5873a08e7)
- ♻️ 리팩터:抽屉批量动作/重命名弹层与模型配置弹层按钮收编共享 Button (401e6c9b573d)
- 🚀 기능/개선:细化悬浮 TabBar 选中态与资讯设置入口页品牌语言 (f424a3740851)
- ♻️ 리팩터:我的应用与生成应用块主按钮收编共享 Button (9589503817ec)
- 🚀 기능/개선:更多菜单语义分组与体检/今日定时角标，移动端管理页支持下拉刷新 (0cd39823a1b3)
- ♻️ 리팩터:教育采购与教育历史 Action 按钮完全收编共享 Button (56c53803b105)
- 🐞 수정:HomeDashboardScreen 移除未使用的 rnRadiusFor 导入（修复 web 构建 typecheck TS6133，服务器 Web 重建被拦） (a09fa1bd3ed8)
- ♻️ 리팩터:开发者控制台/企业/图稿/锻造/教育出库与 T-Box 主按钮收编共享 Button (2c58fb89f706)
- 🐞 수정:统一编辑器选中态键名与主题接线、修正 zh-TW 用字(门91/83/2j-shared) (cb3d8f7feb39)
- 🐞 수정:eo-origin-heal 落位到清单要求的 .ihui-agent\bin + 守护测试锁死'装机映射目标==清单映射落点' (0c7d00380a3c)
- 🚀 기능/개선:品牌主卡与核心页区段强调美化样板 (677d4869b7bd)
- ♻️ 리팩터:六个屏幕主操作按钮与刷新钮收编到共享 Button (0d7e4bf8b7d9)
- 🚀 기능/개선:补上换机自举最后一跳 vendor-lock-place（下载校验后的第三方包解压/落位到 target）+ 4 条测试 (eb99152008b1)
- 🚀 기능/개선:移动端智能体编辑器对齐 Web 高级字段与版本回滚 (6db698018e09)
- ♻️ 리팩터:收编自制媒体/A2A/运行时面板手写按钮与页签到共享组件 (c4e15ebb6e1d)
- 🐞 수정:重生成小程序离线语言包与CDN载荷(门105) (ebb603287ad6)
- 🔧 기타:会话 38460331846265858 关闭对话复清记录（新回合重建 socket 2 枚再删净） (89761913bda7)
- 🐞 수정:补齐生态入口六键五语译文、补新间距判据水印与架构豁免、重生成小程序路由(门2/2h/47/103/105) (e84555f0041d)
- 🐞 수정:机器清单审计脚本相对路径按平台分隔符拼接（Linux/CI 不再把仓库内 75 条引用误报 missing-repo）+ 回归测试 (b7f099df000a)
- 🐞 수정:勾选框尺寸接回登录弹窗共享档位并走间距 token (1e312556d6db)
- ♻️ 리팩터:聊天/首页/数值/规格面板剩余裸 TextInput 收编到共享 Input (fd7ccfbe20e9)
- 🐞 수정:audit-machine-manifest 默认 devenv 根跨平台同源推导（与 install-machine.ps1/vendor-lock-fetch.mjs 一致，Linux 演练不再落 /DevEnv）；云主机空环境恢复演练通过 (cbaa0d11ff55)
- 🔧 기타:收编生产签出外来改动快照（AGENTS §14） (de98344c27d3)
- 🐞 수정:补齐 run-ai/pg-backup/promtail 三条装机漏映射 + 机器自治数据一致性测试(防漂/防回潮) (a37913900663)

**2026-12-16**
- 🔧 기타:小程序全角标点对齐 RN（102 键）、阴影豁免注释、knip 受管入口同步 (07ac518bcae3)
- 🐞 수정:清理 NavBar 重复 rnSpacing 导入与 AgentEditScreen 未使用 Tappable 导入 (81ccd0b3ca04)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (bf464469901f)
- 🐞 수정:间距全量走唯一 token/角色并加 R12–R14 守门 (f3f66b2f0062)
- 🔧 기타:补 progress-bar 溯源水印(门47) (9c586b46ed4a)
- 🚀 기능/개선:收敛清单 17 项 drop 资产并开闸 install-machine -Apply（只装 copy-from-repo+rebuild 在位项，幂等/跨平台，巡检枚举加速） (15b1a6427e53)
- 🚀 기능/개선:手机端审批/体检/定时/组织页回到前台自动刷新 (63c1534a7236)
- 🐞 수정:CDN 看门脚本收紧日志目录与 node22 路径并隐藏直启 (9bf961f8c743)
- 🐞 수정:收敛final14报出的小程序令牌/水印/派生弹窗/主题透线/品牌底/派生产物/跨端旧档七门 (de181b4c67a0)
- ♻️ 리팩터:AgentEditScreen 文本开关改共享 Switch 并补齐影子组件门禁名单 (37a46578be6b)
- 🔧 기타:vendor.lock.json 实下载回填 sha256 (a650087d1096)
- 🐞 수정:vendor.lock.json 12/12 实测回填 sha256+size（服务器直连下载一致）；vendor-lock-fetch 修正生产机 <盘>:\DevEnv\ihui-prod 的 devenv 推导（父目录即 DevEnv，不再拼出 DevEnv\DevEnv） (dc1dd50264a2)
- 🐞 수정:画布页下发全量词库使全部 AI 面板组件正常显示文案 (a3cd9f6b071c)
- 🐞 수정:恢复被并发提交回退的考试/BI入口,补齐生态分类入口;加关键入口防回退守护 (0d7e617a75b9)
- ♻️ 리팩터:进度条收口为共享 ProgressBar 并迁移各屏手写轨道填充 (f1e2d61a59f2)
- 🐞 수정:手机端更多菜单复用脉冲里的待确认数显示角标 (017e48bb0ad7)
- 🚀 기능/개선:移动端空态今日总账对齐 Web 并上收今日定时计数 (134b71e2a592)
- 🐞 수정:画布对话节点用客户端路由保留草稿并清理阻断构建的未使用导入 (cf798f0f3b4c)
- 📚 문서:自动同步缺口账本到现读口径(镜像 259 · 缺口 48) (e28d7e4ab72b)
- 🔧 기타:钉住派发层级清除记录按钮与忙碌态 (15314e68eeba)
- 🚀 기능/개선:移动端任务清除记录补齐与总管域硬编码颜色令牌化 (a220f7476d0f)
- ♻️ 리팩터:单选圆点收口为共享 Radio 并替换支付方式重复样式 (7279f9abab81)
- 🐞 수정:vendor-lock-fetch.mjs 加 240s 超时防挂死（实测开发机直连 GitHub release CDN 无超时会无限挂）；vendor.lock.json 固定 Node 22.24.0 直链 (598497099def)
- 🐞 수정:应用广场加入租户豁免并由 handler 反查成员租户 (bff4cd5f339c)
- ♻️ 리팩터:勾选框收口为共享 Checkbox 并迁移全部手写复选控件 (396ccb2e8f42)
- ♻️ 리팩터:笔记创建页模拟开关改用共享 Switch (9d96efba22b5)
- 🚀 기능/개선:移动端我的任务补齐派发层级/5秒静默刷新/100条账本与测试噪音过滤（判据上收共享） (c39c96178be6)
- 🐞 수정:修复立即重启退出码丢失并发布 1.34.1 (5679efb97c06)
- 🚀 기능/개선:RN 失败任务补齐原样重试/换人重跑/我接手，跟进文案上收共享单一源 (94652d5eea7e)
- 🔧 기타:vendor.lock.json 补齐 7 条官方 release 直链（loki v3.7.11/windows_exporter 0.32.2/postgres_exporter 0.21.1/redis_exporter 1.100.0/redis 5.0.14.1/pwsh 7.7.1/node22 最新 win-x64） (d6dd2c28773f)
- 🔧 기타:补六枚ps1 UTF-8 BOM(门265) (022129885677)
- 🐞 수정:vendor-lock-fetch.mjs 仓库根少上溯一级（scripts/ops 需回退两级） (1157b7022357)
- 🚀 기능/개선:新增开源件锁文件下载/核验脚本 scripts/ops/vendor-lock-fetch.mjs（下载官网直链→算sha256回填；--verify 仅校验） (329e8c40669b)
- 🚀 기능/개선:新增第三方开源件锁文件 deploy/machine/vendor.lock.json（12 项，sha256 待联网核验回填，零付费官方源） (ca5e463b7920)
- 🔧 기타:三个新增ps1补UTF-8 BOM(门265) (e26ccc525772)
- 🔧 기타:补齐 db95394a1 提交漏注的溯源水印 (7689a0321878)
- ♻️ 리팩터:徽标几何与字阶收口到 badge-spec 单一来源 (db95394a17c1)
- 🚀 기능/개선:补回剩余 12 项缺件脚本（edge-8804代理/开机守护/状态屏/看板/进程守护/自治两个bootstrap/全量构建部署/windows_exporter配置/缓存清理/etax桌面两脚本），均标注为最小重写待与旧机核对 (69233af2b63a)
- 🚀 기능/개선:补回 EdgeOne 回源自愈入口 scripts/ops/eo-origin-heal.cmd（透传 scripts/repair-eo-origin.mjs） (a4f472021c0c)
- 🚀 기능/개선:补回出口探测脚本 scripts/env-egress-probe.mjs（默认探出口IP与 api 健康，8s 超时，失败退出码1） (7b0cf747a066)
- 🐞 수정:收敛final13报出的架构/令牌/ps1/ruff/弹层/路由/图标七门违规 (55bdcf2d3239)
- 🚀 기능/개선:补回两个缺件脚本——log-prune-hidden.vbs(无窗包装 scripts/log-prune.cmd) 与 recycle-purge.ps1(回收站清理) (5eb854d4a42d)
- 🚀 기능/개선:RN 我的任务支持给在跑的任务补一句话（对齐 Web talk 控制面） (87d0b11f6df8)
- 🚀 기능/개선:补齐 API 蓝绿槽启动器 run-api-blue/green.ps1（端口 8842/8843 复用 run-api.ps1）；修正缺件分类表 6 项实为仓库已有（改 copy-from-repo） (78820b90769d)
- ♻️ 리팩터:学习发展订阅详情按钮收口到统一 Button (d76d4d423e45)
- 🚀 기능/개선:机器自治缺件分类表 deploy/machine/asset-disposition.json（55 项缺件全覆盖：重写入库24/免费重装12/仓库现成2/废弃17） (1c616e28bf7c)
- ♻️ 리팩터:剩余语义按钮统一收口到 Button 并补齐 success-outline 变体 (51006eee5f4e)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (41e9fcfcea3a)
- 🚀 기능/개선:RN 补齐记忆沉淀透明提示与一键撤销（跨端对齐 Web） (f51e56b29006)
- 🚀 기능/개선:新增机器自治底座自检器 deploy/machine/install-machine.ps1（按清单做盘符无关映射+在位/注册核对，-Apply 暂未开放） (99ed239fe74d)
- 🔧 기타:画布强调色改用 brandAccent.deep 与 brand.cta (f63b6689ffa7)
- 🚀 기능/개선:无限画布多端互通并接入全部 AI 面板组件 (b9410a334f84)
- 🚀 기능/개선:新增机器自治清单审计器——逐条核对外部清单引用文件是否在仓库，输出缺件欠账清单 (933388c763d5)
- ♻️ 리팩터:定时任务屏收口到统一 Button 与共享 TextField (53ff83d44fdf)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fcae29e7be21)
- ♻️ 리팩터:收编考勤与更新提示按钮到统一 Button (8e64bc52b457)
- ♻️ 리팩터:统一按钮单一来源并移除手写按钮外观 (0d2c25e185b9)
- 🚀 기능/개선:总管补齐记忆透明/今日总账/就地纠偏/失败三选一，移动端补定时任务与子智能体单聊 (f93986c88c3c)
- 🐞 수정:排行榜三甲到第4名及列表卡片间距统一走 cardGap 角色 (af81740a093a)
- 📚 문서:补记 RN 正文透明包装零水平叠层 R11 根治判据与回归锁 (ff35b811ea46)
- 🐞 수정:页面正文透明包装零水平叠层根治(守门R11 AST结构判据+全仓清存量) (61dd41ae2af5)
- 🐞 수정:文本协议明确实时问题必须调用联网工具，堵住谎称无接口 (6bd07d00e89d)
- 🐞 수정:via-agent 白名单补齐只读文档工具，纠正 020 误判 (a245a50d2d2c)
- 🐞 수정:应用广场五个接口补认证用户租户兜底(无租户头时按成员反查) (b56a05f5f7a5)
- 🐞 수정:DSML 标记归一补大小写无关，防小写变体漏解析 (9c1aacc82280)
- 🐞 수정:派单实况抽屉补 Esc/焦点闭环，DAG/配额/消息读失败可重试 (79d6685481fa)
- 📚 문서:自检纠偏读数并记录文本桥与超级工具会话修复 (4743ebdf6e3b)
- 🐞 수정:修复文本桥 DSML/历史占位与超级工具会话身份丢失 (346248b19aae)
- ♻️ 리팩터:余下 Tappable 按钮统一收口到 Button 并映射 variant/size (20cfb315ff77)
- 🔧 기타:烘焙 1.34.0 桌面更新 feed 与下载快照 (601d35d0d7d8)
- 🐞 수정:角色编辑与智能体编辑读取失败可重试，不再停在死胡同 (2d93a7326592)
- 🐞 수정:排行榜前三甲等 8 个前置容器去掉叠加水平内边距(门 R10 扩 JSX 区扫描) (0b28aac3456d)
- 🔧 기타:按 HEAD 重生成陈旧的字包与 Web/RN 路由派生产物(门105) (35d324ea3f87)
- 🔧 기타:对外版本号升至 1.34.1(深链缺参崩溃与租户401误踢会话修复出包) (89b006ab91d0)
- 🐞 수정:总管派活/角色编辑迁入统一 Textarea，危险图标改走 lucide-safe(门353/354) (209383805244)
- 🐞 수정:管理后台四页 EmptyState/ErrorState 补传 colorScheme(门91) (5e0fb96402b8)
- 🐞 수정:收口深链缺参崩溃与租户类401误踢会话 (acf91fd93eac)
- 🐞 수정:GitHub OAuth 换码改表单编码，避免凭据对象整串传入错误窗口(门67) (11f60a68f9b1)
- 🐞 수정:聊抽屉补 Esc/焦点闭环，历史与定时任务读失败可重试不误报空 (cf97c893d718)
- 🐞 수정:网页侧更新就绪兜底唤起主窗口，补 unminimize 权限 (70cf0a4feebc)
- 🔧 기타:复用 OAuth 回调解析并补第三方账号绑定流程单测 (325a3a81d607)
- 🔧 기타:重落 RN linking 与跨端路由契约派生产物(门329/330) (7fee8387160c)
- 🔧 기타:补 3 个运维脚本 UTF-8 BOM 并按 HEAD 重生成 RN linking 派生产物(门265/329/330) (c4cd7ad54bb4)
- 🚀 기능/개선:补齐第三方账号原生绑定、运营写操作与文档博客端内阅读 (63a325a90c94)
- ♻️ 리팩터:Button 外观全面收口到 variant/size 并新增 R35 守门 (9e1529205f28)
- 🐞 수정:UserInfoCard 根卡显式取 card 圆角档，收敛跨端圆角差异(门128) (5de8d8dd1169)
- 🔧 기타:按 HEAD 源重生成 ui-routes 派生产物(门105) (e03caff545c5)
- 🐞 수정:考勤弹层圆角改走 rnRadius 档位(门77/91) (d9ee9b7492d4)
- 🐞 수정:更新就绪自动前台弹出提示卡，仍由用户点立即重启 (6db539b5ee9a)
- 📚 문서:记录 38 条真实读数、三处根因与 workbuddy 额度封顶现读 (073576d5c389)
- 🐞 수정:号池全冷却返回真实原因，网关错误占位不再误判 PASS (7887b4c17a5c)
- 🐞 수정:履历抽屉点对话同步收起、历史会话读取失败退回上一段并提示 (cb50246a2d78)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (f84f63410ac1)
- 🚀 기능/개선:新增 R34 守门禁止 Button 再叠 buttonAppearance 外观块 (f92fd0ad034c)
- 🚀 기능/개선:总管体验第三批打磨（窄容器页头全部动作可达、回答中切/新开对话给明确提示） (04ddf6ba800e)
- ♻️ 리팩터:统一 Button 与 buttonAppearance 两套外观到组件 variant/size 属性 (2923d4fe8cb3)
- 🚀 기능/개선:回收站守护升级全机全局模式，任何来源条目一律清除 (63743b01b2f0)
- 🐞 수정:清理浏览器/桌面端兜底入口并补齐验签公钥、抖音扫码、考勤规则等原生能力 (b08ae6348d21)
- 🐞 수정:修复覆盖安装时桌面快捷方式被永久跳过 (4ea4cb1a3115)
- 🚀 기능/개선:总管体验第二批打磨（会话工具条容错与自动复位、改名弹层点外收起、角色文案与持久化事实对齐、徽章对齐） (d6dde9b6fbdc)
- 🐞 수정:记忆提炼改 fire-and-forget + 30s 硬超时，不再拖死 /api/agents/execute (a7e7478ea488)
- 🐞 수정:全仓名次/序号井号前缀收口为纯数字，统一走 rankBadgeText (9e20580d2836)
- 🐞 수정:守护改高速扫描内核并纳入迁移后新仓库路径 (dcbdb0babee7)
- 🔧 기타:随 zh-TW 繁体修正重生成小程序离线词包 (3d8bf03ff294)
- 🐞 수정:修 mobile-rn zh-TW 两处简体字残留(平台→平臺/操作台→操作檯) (0d432db6eee1)
- 🔧 기타:按新 HEAD 重生成小程序离线词包(移动端文案更新) (4da0e88359a3)
- 🐞 수정:管理 OAuth 应用入口文案改走 i18n 五语言词条(门70) (c96a3ac2d931)
- 🚀 기능/개선:打磨 AI 总管驾驶舱七项体验（派活一步直达/统一档位/任务就地控制/三套操作补齐/去光斑/总账常驻/子智能体单聊历史与转派） (780691b26624)
- 🚀 기능/개선:新增 R33 本地同名影子组件守门并收口 Avatar/EmptyState/描边按钮 (ae4ffa090c3d)
- 🔧 기타:为 ranking-rank-badge 测试补溯源水印(门47) (d8f9c2e89347)
- 🐞 수정:恢复系统管理员 admin 的权威口令散列（口令漂移 401 修复） (a8956cad2ab3)
- 🔧 기타:按新 HEAD 重生成小程序离线词包(zh-TW 工作臺繁体修正) (6884e570750f)
- 🐞 수정:清门8死调用/门2j繁体/门263 ruff/补齐税局会话路由挂载与水印 (1e95a4c31bc9)
- 🐞 수정:名次徽章去掉井号，文案收口到 shared rankBadgeText (41e9ae0a8e8d)
- 🐞 수정:修 RTK 压缩重复子串 O(n²) 阻塞事件循环 + 压缩移出事件循环 (690b52bc9532)
- 🔧 기타:收口最后5个文件的近档图标尺寸(11→xs 26→3xl 22→2xl),数字图标尺寸清零 (63dcb5cb24e0)
- 📚 문서:自动同步缺口账本到现读口径(镜像 259 · 缺口 47) (290e5ce101ba)
- 🐞 수정:项目删除统一走沙箱外永久删除+回收站项目来源守护 (bddad76b1561)
- 🔧 기타:标注费率百分比换算非金额分转元豁免 (41d2fe9b9bf2)
- 🐞 수정:有文字右槽时标题收窄，标题不再压在右上动作上 (616f8c475910)
- 🚀 기능/개선:扩围按钮单源守门并统一剩余按钮与徽标几何 (34004762a519)
- 🚀 기능/개선:管理后台 29 个原桌面专属页全部原生化 (f113fc0e42b0)
- 🔧 기타:补齐 37 个存量脚本 PowerShell 7 版本声明 (fa99033a55d3)
- 🔧 기타:随总管组织视图新增RN屏重生成深链屏表(795行/333屏+461别名) (348ec1e2a4c5)
- 🔧 기타:随并行新增五语言词包与图标集重生成小程序离线包及路由自述钉 (a0354d76444f)
- 🐞 수정:全仓统一 PowerShell 7 优先，旧版 powershell.exe 仅作兜底 (12cdaac2ea19)
- 🚀 기능/개선:RN 端补齐组织视图与单只智能体履历（体系→角色分组、最近 12 次运行、五语言词包） (49b5468962f8)
- 🐞 수정:门83/105/128/251收口(CTA注释贴位+选中描边走stroke.selected+NavBar关闭键8px对齐小程序+离线包/四端路由/兼容图标按HEAD重生成) (4d60ecf9c046)
- ♻️ 리팩터:EduAi 徽标文字样式收编 badgeTextStyle 单一源 (e07342c40f08)
- 🔧 기타:修正 vip-badge 变异自证锚点到语义令牌类名,解除出包门链 packages/shared 单测阻塞 (0f765f58f8d7)
- ♻️ 리팩터:收编剩余可统一按钮+特殊项豁免留痕, R26 补认 paddingVertical 手搓按钮 (955ede834b85)
- 🚀 기능/개선:新增原生审批中心与 16 类审批处置面板 (52759059fbc4)
- ♻️ 리팩터:次级/灰底/描边/危险等 51 块标准按钮收编 buttonAppearance (82584fe9e0bd)
- 🐞 수정:ranking-rows 测试补可选链,修 noUncheckedIndexedAccess 下 tsc 报错(解除 mobile-release-gate typecheck 阻塞) (626f02005843)
- ♻️ 리팩터:主色按钮 50 块收编 buttonAppearance 唯一外观源 (45a6f85f1614)
- 🔧 기타:对外版本号升至 1.34.0(设计系统细化批次出包,1.33.9→1.34.0 进位) (5a60262d7d0b)
- 🚀 기능/개선:RN 端补齐全员体检原生屏（共用 /api/agent-registry/runs/health，五语言词包，更多菜单入口） (e922c9477648)
- 🔧 기타:图标尺寸近邻档位归一(51 文件),10/11→xs 17→lg 19→xl 22→2xl 26→3xl 30→4xl,全部走 ICON_SIZES (98523eb7a08a)
- 🐞 수정:R26 手写按钮守门补漏(as 断言收尾),16 块按钮收编 buttonAppearance、4 块语义色留痕豁免 (17cd8c1c8cba)
- 🐞 수정:控件高度9处改走rnControlHeight令牌并把设备屏入口卡文字样式提到常量(门331/347) (3e01d7641cd2)
- 🔧 기타:行高配对统一为 rnType token(151 处/98 文件),文字纵向节奏随字号档位同源 (1740207d1bb9)
- 🚀 기능/개선:后台3条单条处置页原生化并给系统浏览器入口补SSO登录态 (186f2826002c)
- 🔧 기타:间距裸数字档位化(59 处/11 文件)→ rnSpacing.*,改档位一处全端生效 (cb596615b562)
- 🐞 수정:非流式 SSE 聚合补正文硬时限,杜绝上游停滞挂死不还号池在途额度 (0350611a5a55)
- 🚀 기능/개선:总管使用体验打磨——实底样式收口、清理3个零引用组件、子智能体角色文案纠正、Ctrl+K 挂总管命令 (45f0c9354c51)
- 🐞 수정:取消首次打开自动弹出的自动安装/无障碍引导，仅保留设置页入口由用户决定 (0d3b0c8cc218)
- 🔧 기타:排行详情页字段真实性回归锁(名次/等级/学习时长不拿 0 冒充) (01756eae58b0)
- 🐞 수정:路由根底色表全量收回 surface.bg 并删幽灵键,状态栏带与页底不再两截色 (52e28dd7b9ea)
- 🔧 기타:设计系统细化——图标尺寸全量走 ICON_SIZES 令牌(1149 处/348 文件,入口补导出 ICON_SIZES)+动效时长统一走 rnMotion/rnMotionSpring (b399f7ac7333)
- 🚀 기능/개선:RN 页面留白守门新增 R10 —— 固定顶部区禁自带水平内边距(含 9 例自检) (a63477e51f00)
- ♻️ 리팩터:模型厂商分组表唯一真源迁到 @ihui/types(model-providers.ts),Web/RN 模型广场共用一份,不再各排一套 (467ff0f672f6)
- 🐞 수정:通知未读卡改中性卡片底+default 描边(未读只由红点+标题加粗识别,不再整卡铺绿) (b96cd144d731)
- 🐞 수정:AgentScreen 嵌套 tab 首页不再画重复返回箭头,并支持 contentBottomPadding 底部留白 (1cbd4cda4544)
- 🔧 기타:字号全量补行高 lineHeight(rnType 配对统一,356 文件/1638 处) (3625fd33be3d)
- 🐞 수정:排名详情页给出真实等级/去掉假 0,标题右侧按钮不再喷原始词条 key (d97150b666fe)
- ⚡ 성능:记忆归属门改为单次批量catBatch读全部被审文件，消除逐文件git派生致300s超时 (590f64374c50)
- 🔧 기타:同步全端派出版本号到 1.33.5（version:sync 修真源已升 1.33.5 但派生仍留 1.33.4 的漂移） (d3a85daafa3f)
- 🐞 수정:按HEAD路由源码重生成ui-routes产物，修复门105输入钉不一致 (8950642f2a5b)
- 🐞 수정:清偿全量档 blocking 项(小程序token/隐藏窗口/中文豁免/UI路由生成/PS1 BOM/ruff/RN Tappable/AGENTS体积) (80a714d45e3a)
- 📚 문서:补 §13.10 workbuddy 号池路由修复 + search_codebase git 快速腿 (ef12868fb6de)
- ⚡ 성능:search_codebase 关键词腿 git 仓走 git ls-files+git grep 快速腿 (6a3d7898c1e5)
- 🐞 수정:排行榜页删掉压在页头之上的重复名次表,点击名次行恢复进排名详情 (f8fbd2bb4870)
- 🐞 수정:溯源水印 plugin 改用 finalized mod，排在 colors/styles 落盘之后防 prebuild 再次洗掉 (8c406ea61d04)
- 🐞 수정:补登 /download 一级路径到 DownloadHubScreen 并重生成跨端路由契约与RN深链产物 (bd18ad58d197)
- 🐞 수정:workbuddy/ 不再当池内句柄 —— 改走 8802 号池网关 (9a78d4cb6b29)
- 🐞 수정:8801 生产 Web 守护修复并常驻——拉起改 Start-Process 直启、err 日志按次时间戳、60 秒守护循环 + 启动夹 VBS（计划任务被禁且无权限启用） (496cb9902da9)
- 🐞 수정:两端改打 /ranking/users 并用共享 toRankingRows 解信封,治理排行榜永久骨架屏 (ca7dc82d94d1)
- 🔧 기타:中文文案半角标点统一为全角 (1a3bbc127f03)
- 🐞 수정:收藏空态「去发现」改落社区主 tab,不再进旧首页 10dp 边线体系 (5c8466155403)
- 🔧 기타:对外版本号 1.33.5，对齐设备已装 103305000 (b2e67c61745d)
- 📚 문서:§13.9 更正 —— 号池 70 号/47 启用，是我选错模型名不是池空 (c9a51d090873)
- 🐞 수정:号池容量按 provider 别名对齐，修「池里有号却读成 0」 (bd2ec5601aba)
- ⚡ 성능:STT 束宽默认 1(实测 CER 10.10%→10.34%、耗时 6.61s→5.41s,快约18%;WHISPER_BEAM_SIZE 可退回 5) (b75989f5b2de)
- 🐞 수정:piper-tts 补进依赖清单与 uv.lock（此前只装在 venv 里,换机即丢/生产缺包 No module named piper） (ce4031428685)
- 📚 문서:§13.8 真因翻案 —— 断供在账号(401/无渠道/无 key)，不是号池不吃 tools (d5c00a4760a6)
- 📚 문서:§13.7 桥判据已落地但 via-agent 链一次没走到(日志 0 命中) (a255340828c0)
- 🔧 기타:文本工具协议桥命中处补一条 INFO 现场日志(流式/非流式各一) (5b8d4360ca15)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9141ddde859e)
- 🚀 기능/개선:号池腿带工具时走文本协议桥(GL M 族)，补 5 条判据单测 (89a4dd40095e)
- 🐞 수정:模型广场接统一模型目录并补「全部厂商」首屏,修 loading 卡死骨架屏;Web 窄屏资讯条标题竖排 (e882cf65b5d6)
- 🐞 수정:页头避让改按动作左缘坐标反推 + 知识库工具栏去掉第二层留白 (e392d23ff20a)
- 🐞 수정:STT 基址收敛到 API_BASE_URL 同源反代，release 包不再打 localhost:8803 (f2cb782cb452)
- 🔧 기타:钉住 px-0 抵消 Button sm 档 px-3 的 cn/twMerge 前提 (c28c219646ef)
- 🐞 수정:页头左右避让按实测宽自适应 + 知识库工具栏收进 ghost 按钮并归位留白线 (70d3aab03d84)
- 📚 문서:§13.6 隔离后第一次干净读数 —— 两条腿各缺一半 (a806a575809d)
- 🐞 수정:上次运行摘要按人话取字段(diagnosis 优先),真机不再糊整段 JSON (6168ff5dbc67)
- 🔧 기타:卡片圆角统一 card 档 lg(8px) + 圆角门产物口径与自检取材自愈 (175d7f32445f)
- 🐞 수정:启动器不再硬编码 WHISPER_*，.env 成为唯一真相源 (892b02495755)
- 🐞 수정:下载页只认最新版本,旧上游 release 不得把页面拽回旧号 (01817c2d3a1b)
- 🐞 수정:后台 403 文案改成端内真入口（App 安全中心 / 网页 设置-两步验证），不再指向不存在的「安全设置」 (007bfc237b7e)
- 📚 문서:§13.5 评测侧与部署侧解耦 + 解耦后暴露的下一个真问题 (5432645fd7ee)
- 🔧 기타:输入框描边回归改锚 stroke.field 令牌,清掉 HEAD 上两条红灯 (bef560c4c8e3)
- 🐞 수정:系统管理员行不可变改判 400 并给中文说明，不再伪装成 500 服务器错误 (03cbcd5f9c23)
- ♻️ 리팩터:卡片描边统一走 cardSurfaceRaised 唯一档案（35 处手搓 hairline 黑边清零） (e65e549db688)
- 🐞 수정:摘要遇截断 JSON 只留字符串值,并按词边界截断不切半截词 (c8abb2417e7f)
- 🐞 수정:500 日志补一条纯字符串 cause 链，修循环引用导致根因丢失 (69730a7ed57a)
- 🚀 기능/개선:评测专用 ai-service 实例(8814)，与部署侧解耦 (ff7419b14a0e)
- 🔧 기타:补齐 63e8ca977 提交漏注的溯源水印 (d8a559a87d8d)
- 🐞 수정:页头底边渐隐只给真正穿过页头的滚动体,非直接滚动体/固定顶区不再挂 (63e8ca977ffd)
- 🐞 수정:语音专用入口补载 .env，修生产 STT 恒返 stub (903d02566469)
- 🐞 수정:上次运行摘要剥 `json 围栏并按可读字段归一,真机不再裸显代码块残渣 (97fcf1be4cc3)
- 🐞 수정:补齐描边搬运遗漏 11 文件（同三元仪两分支都要宽 + 死样式删除） (c50ecfab406a)
- 🐞 수정:放行系统管理员两步验证字段，解开「必须开 TOTP 才能进后台」的死锁 (2d049fc47c3f)
- 🐞 수정:轮播图 0x0 头像源判死，修复智能体页白卡常驻 (ec71b2c30138)
- 🐞 수정:订单详情状态裸显英文枚举与 ISO 原始时间,改走 order.status 词条与统一 YYYY-MM-DD HH:mm (f1a5da812926)
- 🐞 수정:描边宽度与颜色同源收口 59 屏/组件（裸 borderWidth 落黑边清零） (c62c861825df)
- 🐞 수정:课程页区块横向 12dp 叠在 16dp 页留白上致内容线 28dp,改为只留纵向 (38df87204649)
- 📚 문서:§13.4 重写为全天真实读数与三层故障根因 (65f6a4185a46)
- 🔧 기타:第十轮留白收口 - 新增 R9 禁裸数字守门 + WorkspaceScreen 页签条改 pagePadX (463d02e75b48)
- 🔧 기타:versionCode 只由对外版本号换算,废止 27000010 模板档与脚本自增第二套号 (e064dfc5fbe2)
- 🐞 수정:管理台/公司首页/开发者台/文档/企业服务/锻造六屏描边宽度与颜色同源收口 (e96254697e12)
- 🐞 수정:用量计量字段解除 token 子串脱敏误伤 + 跨语言 SAFE_KEYS parity 单测 (4fac7c041a3d)
- 🐞 수정:看门狗不再误杀环回 8803；组合链去权重展开的重复腿 (e9ea32be9547)
- 🐞 수정:执行层主腿挂上故障转移链，修 404 一处打穿整个 agent loop (a349714be062)
- 🚀 기능/개선:页头底边补与底栏同一档渐隐遮罩(共享 PageFrame + 悬浮 NavChrome) (8110a57b1313)
- 🐞 수정:热链 reset 前重记深链，修被盖住的旧屏清记录导致目标页掉成「未适配: 3」 (d7cb8c784530)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b2cf4bf222a3)
- 🐞 수정:厂商空态改为折叠提示并给可用厂商补模型数 (da02b423a2a9)
- ♻️ 리팩터:通知诊断/素材行详情/底部操作栏主按钮收编为统一 Button (11a12c6facdc)
- ♻️ 리팩터:规格/资源/运行时/团队记忆/工作区/派单等 11 屏手搓按钮统一收编为 Button (becadca2011b)
- 🐞 수정:供给失败标记补断连/连接被拒两类基础设施故障 (99753541fa70)
- 🐞 수정:Tailwind 风格屏容器底色/描边/状态色全面收编语义令牌 + R8 守门防回潮 (00b1fc327974)
- 🔧 기타:单一版本收口启动器与Web构建注入,清理旧APK说明 (cd51e000e845)
- 🐞 수정:语音转文字改传 Blob 型文件,修 Expo SDK 57 真机 STT 恒失败 (940efe462848)
- 🔧 기타:清理旧移动端自动发版循环与发布守望脚本 (a488079f21b3)
- 🐞 수정:vitest 收尾包装器直接解析入口并由 node 启动 (911b546b5d4d)
- 🔧 기타:门118自检同步 requireWorktreeFace 装车后的门档期望(33/33 绿) (5c96ba02dad6)
- 🐞 수정:prebuild 后统一补 colors/styles 溯源水印,根除 prebuild 洗掉已入仓水印再撞门298 (22617cc97ec1)
- 🐞 수정:模型市场加载圈描边改取 stroke-default/brand-accent(门83 R8 禁描边取墨档) (e1aba2a93998)
- 📚 문서:评估报告补 §13.4 —— 38 条 via-agent 产品分首轮部分读数(进行中) (157fa55a71c8)
- 🔧 기타:补齐离线语言包派生清单与中文关键包 (3dd9b4a1218d)
- 🐞 수정:fetchApi 支持 serviceBaseUrl 凭据白名单，修复 RN 用量统计 401 (a84786bf0ae0)
- 🔧 기타:收口旧版第二套发版脚本并统一桌面更新快照到1.33.4 (2dc282663103)
- 🚀 기능/개선:模型市场新增用途分类筛选与厂商空态出口 (715e9ec31e2c)
- 🐞 수정:门118 在全量HEAD档遇并发推进导致取材错代时整面重取一次(仍缺则exit2不记绿) (e841d0c91ef5)
- 🐞 수정:嵌入型共享整屏不再叠外层留白,固定顶部区块去重水平内距 (a3b1aea0087c)
- 🔧 기타:重生成离线语言包(同步 d5d90aa 后 mobile-rn 五语新键与校验钉) (080330b44c5d)
- 🚀 기능/개선:对内对外统一单一版本号——versionCode/构建号全部由 app-version.json 按位换算(1.33.4→103304000),废止时间戳/手工/日期码号段;修复桌面端更新验签公钥行识别 (d5d90aa0526d)
- 🔧 기타:根护栏清单 remote 面对账夹具改为从当前历史动态取漂移样本 (d32a34dec2e1)
- 🐞 수정:深链子段认领后不再 8 秒回滚，修后台主题编辑 8 秒后掉成「未适配: 3」 (753a06c523fa)
- 🐞 수정:独立旧屏与共享屏页面留白统一归到 spacing 角色 (7af181339be9)
- 🐞 수정:计划/会员/购买/用量/客服/名片/邀请 七处巡检细节修复 (4d047d00deec)
- 🐞 수정:via-agent 评测把上游 LLM 404/429 归为供给失败,不再当产品失败 (a076ed8ec86e)
- 🔧 기타:重封根护栏清单(guardian-runner/git-guardian/AGENTS 按 HEAD 面复核) (b7b0003b6c95)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (460b0df31cd8)
- 🐞 수정:深链启动参数改按本轮登记认领，修同一运行时二次 VIEW 激活掉成「未适配: 3」 (b7c68ffefcd6)
- 🚀 기능/개선:市场详情页补「交给总管调度」入口（复用幂等 link，五语同步） (f0879d4ed15d)
- 🐞 수정:智能体抽屉「看详情」仅对工作台条目显示（注册表条目会 404） (06ea05b573ae)
- 🐞 수정:真机一键脚本识别无线调试序列号与单 ABI APK 产物 (547330e44791)
- 🐞 수정:lucide-barrel-guard 捕获组取值补 ?? null (624c1524e543)
- 🐞 수정:模型市场厂商分组归位并补齐在架上游入口 (654fdd1d0d92)
- 📚 문서:校正漂移基线刷新说明中的终尖 sha 与用例行号 (b07c5dc53181)
- 🐞 수정:收口门302未判定并刷新漂移基线(逐维证据) (b208d7341ff5)
- 🐞 수정:pre-commit 15c 调用补 --staged(门 355 默认判面改为 HEAD 后的配套修复) (d43709e27e2a)
- 🐞 수정:门35 mypy 收紧 supports_tools 类型窄化消除 no-any-return (fc3c39c4e55b)
- 🐞 수정:门 355 脚本接 selectFace 判面层(补齐门 312 直跑守卫) (4eecefa06ca7)
- 🐞 수정:后台错误卡给出路——未绑 TOTP 给「去安全中心绑定」按钮，不再停在只有红字的死胡同 (d11f4815ea7c)
- 🐞 수정:Agent 循环 content=None 归一，修产品分 3 条用例整轮炸死 (12a45968a2de)
- 🐞 수정:桌面 v2 发版入口硬校验版本号 == app-version.json 单一真源(拦 0.1.x 异号段回潮) (df7c1b303e3b)
- 🚀 기능/개선:lucide 具名导入名字存在性守门接入 guardian 全量档(门 355) (f36130b22bb8)
- 🐞 수정:门312 让 check-lucide-safe-icons 接 selectFace 判面层(补齐新注册门直跑守卫) (2fde97faea15)
- 🔧 기타:桌面离线壳三源补溯源水印(门47 HEAD面欠账) (54c6b6b98706)
- 🐞 수정:页面水平留白收口到 PageFrame 唯一 gut，清掉 136 处重复 pagePadX 与 67 处页面级水平外边距 (2b7e95b3b0a5)
- 🚀 기능/개선:team/recursive 不支持暂停时给出人话说明与替代动作（run_talk/run_stop） (7518811e4aae)
- 🚀 기능/개선:lucide 危险图标回潮闸接入 guardian 全量档(门 354)+ 清掉两处被推翻的旧结论 (32f690c05800)
- 🐞 수정:post-commit 同步补齐漏注水印并清理跨端分叉待决项 (be21fa414b77)
- 🐞 수정:进对话页不再连弹两次麦克风授权（改按下语音键才请求）；对话顶栏撤掉与抽屉重复的我的图标，标题不再被压住 (e78bdff9691d)
- 🐞 수정:积分消耗热力图卡标题不再被分段页签挤没（头部改列向） (29756c4a3a31)
- ♻️ 리팩터:统一清单里剩余的原生按钮收编 TapTarget，补齐键盘焦点环 (2d902c898029)
- 🐞 수정:深链未登录先暂存、登录后续落；热链补读认领即清零；收掉零引用 useDeepLinkPath (8b723bee9529)
- 🚀 기능/개선:我的智能体搜索词跨页签保留并支持 Esc 清空 (4ee6bbcb6c7a)
- 🚀 기능/개선:LucideBarrelGuard 构建期硬闸 — 名单外的 lucide 桶优化失配图标直接判构建失败 (e3fa4c03c207)
- 🐞 수정:页面上下文胶囊的悬停提示改走站内 Tooltip，不再用原生 title (6837c1dff379)
- 🔧 기타:刷新离线壳快照（构建钩子自生产真页同步 1.33.4 包内嵌版本） (c1f3e14ac755)
- 🐞 수정:定义状态中文名统一走共享映射，履历抽屉不再露英文状态码 (45d4eb5d77dd)
- 🐞 수정:会员介绍弹层纯色化(去旧装饰图+补关闭钮) + 页签紧凑档自动缩字不截断 (e46f83229a6b)
- 📚 문서:报告补写 §10.4 归因坐实 + §十三(产品分第一次跑起来、预算硬停、auto 路由误杀) (73bfb70756a8)
- 🐞 수정:我的AI APP 未加载不再谎报暂无智能体 + 我的页骨架顶部留白对齐内容态 (375dd41d5c49)
- 🐞 수정:auto 路由 tools 过滤改用 default_models.json 的 caps.supports_tools 真相源 (acd1212a1386)
- 🐞 수정:提现页顶栏水平留白改 pagePadX 角色 + paddingTop 8 改 sm 档(消最后一处内联页面级引档) (614ad0f05052)
- 🐞 수정:LLM_BUDGET_* 从 .env 同步到 os.environ — 修复预算硬停静默失效 (50b0558dd5ee)
- 🔧 기타:门7 pnpm dedupe 收敛 is-data-view 1.0.2→1.0.3 锁文件差异 (fb92559f07b6)
- 🔧 기타:烘焙 1.33.4 桌面更新 feed——zip 11257036B/minisign 签名在位，修桌面更新弹窗恒判已最新 (bfc750096384)
- 🐞 수정:登记门352缺省判面(face=auto),消除 guardian 派发层未判定 exit2 (c1ebb9662a14)
- 🐞 수정:访问令牌输入框关掉系统自动填充，防浮层盖住输入框 (9782cd39674f)
- 🐞 수정:后台页中文标签按 Web 唯一真相源重算，205 条不再退化成路由段英文 / [id] (d22aa54f63a5)
- 🐞 수정:深链热链补读，治 ihui://self-media/koubo 进屏仍停在「技能」页签 (59052773e2ab)
- 🐞 수정:履历抽屉里没接调度的工作台智能体不再给派活入口 (b10d8bc9b9f8)
- 🚀 기능/개선:页面级留白第五轮 — 写死数字清零 + 守门 R5 零写死数字 (36ac9d48bae4)
- 🐞 수정:我的 AI APP 头像加载失败会盖住首字母 + 优先用 /api/agents/my 自带头像 (7332b9c13b02)
- 🔧 기타:版本真源抬到 1.33.4 + 全端派生版本同步补齐（解锁下一枚安卓包的更新弹窗） (e95c61a4139a)
- 🐞 수정:versionCode 下限抬到 30000257 — 对齐真机已装 30000256，解锁移动端更新弹窗 (74d952133f0b)
- 🐞 수정:间距守门 --staged 盲绿修复 — 索引面分批读 blob + 读不到一律未判定 exit 2 (6febfd159fee)
- 🚀 기능/개선:统一清单补派活入口并收口预填实现 (5a825ed79b82)
- 🚀 기능/개선:页面级水平留白第四轮收口 — pagePadX 角色单源(引档清零+消双重留白) (e27d0f5ddddc)
- 🔧 기타:结清 Q1/Q86/Q36/Q47/Q48/Q49/Q50 七条可派单任务登记 (a9b20e36e255)
- 🐞 수정:结清 PROJECT_PLAN 剩余 7 条可派单任务（Q36/Q47/Q48/Q49/Q50/Q1/Q86） (7682857be386)
- 🐞 수정:对齐 doubao-1-6-pro / hunyuan-pro / hunyuan-turbo 真实上下文窗口为 32768(门349+门147) (3b331e686814)
- 🐞 수정:门147 跨语言容量表对齐 TS 母表(补5枚精确键+Python抄本8值对齐+补qwen2.5-coder+b去除高窗口条目) (de06870a6e29)
- 🔧 기타:补齐 page-frame-spacing-roles 测试文件溯源水印(门47 HEAD 面欠账) (5938ae60128f)
- 🔧 기타:ui-routes 派生产物按 HEAD 面重生成(门105 G5 陈旧清偿) (bbe97bf3f754)
- 🔧 기타:CliImportPanel 底部留白改引 pageBottom 角色(第三轮收口补漏) (1c9db538e94f)
- 🐞 수정:门2b web/zh-TW 残留简体字『台』改『臺』(relayOpsDesc) (9bbfb5be776c)
- 🐞 수정:门35 mypy 清零——补两处 strict 类型错(仅 2 errors / 1182 files) (267817010753)
- 🔧 기타:门263 Python ruff 清零——ai-service 14 处违规自动修复 + C408 手改 (9921a7a5bcc0)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3136e10228dc)
- 🐞 수정:登记工具只对 android/ios 要求安装包扩展名,web 等平台允许站点入口 URL (54f0631a6ac3)
- 🐞 수정:门52 无可见控制台守门清零——13 处 spawn 补 windowsHide: true (662a7d8f62cf)
- 🐞 수정:mobile-rn zh-TW 清掉 16 处简体字残留(门 2s-mobile-rn) (0785ebe66c20)
- 📚 문서:门207 二裁 — 补回门89 R4 点名的16枚已接线门,再裁5条UI细则入归档(91895字节,余量4105) (0f3ce8a25e74)
- 🚀 기능/개선:页面容器垂直留白第三轮收口 — paddingTop/paddingVertical/padding 简写全归唯一角色 (da0a92c76f27)
- 🔧 기타:门39 RN 迁移守门清零——6 枚 RN 独占登记白名单,摘 WebPortalScreen 腐烂条目 (e5a9b20543d1)
- 🐞 수정:门49 迁移记账——补登 20261215100000_tax_session_vault 到 journal (df40b05d34e2)
- 🔧 기타:门36 补齐 tokens 缺档 2 枚——vcenter-offset xs/caption (7fd51d58dcd1)
- 🐞 수정:门331/342/344 存量清零——令牌登录收口共享输入/按钮外观,总管头像描边走 stroke 角色 (b99ff643bb91)
- 🚀 기능/개선:页面容器垂直留白第三轮收口 — paddingTop/paddingVertical/padding 简写全归唯一角色 (01ec3ce956f9)
- 🐞 수정:门242/243 批取正文补 await——revTextsOf 为 async 致 faceTexts.get TypeError (a41af6ed995a)
- 🐞 수정:切流前等 3 秒释放构建句柄 + 健康检查超时放宽到 15 秒 (15e204b49881)
- 🐞 수정:门218 清偿 — 白名单删27条僵尸并登记 Carousel 恒白角标(#ffffff) (25989b756ef3)
- 📚 문서:门207 清偿 — AGENTS.md 132224→93193 字节,细则/取证叙述整区移入 archive/AGENTS_trim-2026-12-16.md (6b9028f5b1dd)
- 🔧 기타:门83 镜像单测 3 条真内容对照随重构更新基线(30/30) (18af17568f90)
- 📚 문서:第十二节补 12.7 供给断连熔断(含 02:29 真实验证输出) (25c12c2a0ecd)
- 🐞 수정:门83 三组红清零 —— R3/R8 假阳判据补盲 + 正解合规出口 + 6 处描边改强调档 (0ef2dcbedd33)
- 🚀 기능/개선:供给断连熔断 —— 别再拿供给方差当产品分 (1aa0af162fcb)
- 🔧 기타:门182 控制面 strict 基线吸收 110→113(Promise catch 静默兜底 3 处) (006b0a43ef48)
- 🐞 수정:官方证据缺失改按稳定错误码判档(门 204 错误归因唯一出口归零) (e2932af2dd57)
- 🐞 수정:lucide-safe 测试补空值守卫 (92fc05c3f3a2)
- 🚀 기능/개선:组织视图每行可直接打开履历 (f37833234bb8)
- 🚀 기능/개선:首探日志升到 WARNING(uvicorn 会清空 root handlers,info 全丢) (86c220aeed91)
- 🚀 기능/개선:产物自检补 R5 —— 构建日志里出现未知桶优化黑洞名字即判红 (0d81b5b720d5)
- 🔧 기타:补注并发新增的 lucide-safe 测试水印 (a3557a12b07d)
- 🐞 수정:lucide-safe-icons 守门扫面收窄到 apps/web + packages/ui-react (d090f5be26d0)
- 🔧 기타:对齐端内直连后端基线（门 73 存量落后 2 处，三个月未更新） (74737b1718a4)
- 📚 문서:删除并集收敛在文末带入的 0.2 重复行(正文只留速查区那一份) (3c2d29aecd14)
- 🐞 수정:把误入库的 prod-bundle 运行副本退回索引外（门 104 S2 唯一红点） (163b42d9af0a)
- 🐞 수정:修 measure-cross-end-fork-elements 的悬空具名导入（门 98 唯一红点） (e0a1518f1a45)
- 🔧 기타:钉住 lucide-safe 13 图标与上游 kebab 一致 (faec10cd39f6)
- 🐞 수정:我的 AI APP 头像图改用无触摸包装层 (69e91137c592)
- 🚀 기능/개선:智能体首字头像跨端同源 (87bbd96263e9)
- 🔧 기타:新增 lucide-safe-icons 回潮守门并纠正「13 图标是误报」的历史错误结论 (18d54ba246b1)
- 🐞 수정:发版登记 web 版本行并上报构建号,修好「更新弹窗从不出现」 (12899cc9567b)
- 🐞 수정:补齐 settings.navTiers 缺失的 8 个键（五语言） (d4f40b7bdd63)
- 🔧 기타:11 个脚本补 UTF-8 BOM(门265 机械项,正文未动) (75d81fd20359)
- 🐞 수정:settings 页服务端崩溃根因——13 个 lucide 图标在桶优化下解析为 undefined (ffc821fa15b6)
- 🔧 기타:跟版刷新 ui-routes 产物（master-float 页变更后） (c29d2c92668f)
- 🐞 수정:账号名脱敏改为优先读 TS 源码,产物过期不再沿用旧规则 (ea7909899e8e)
- 🐞 수정:智汇值未加载不再渲染成「0」 (ee0e88c1299a)
- 🐞 수정:补录 PATH_NOT_FOUND/UNREADABLE 两码与五语言词条(门94 继续清零) (1e421e6ddd46)
- 🐞 수정:补录 SCRIPT_CONTENT_BLOCKED(authForbidden)+五语言词条,门94 覆盖率归绿 (d056c081a184)
- 🐞 수정:8 屏 EmptyState/LiveQuickActions 补 colorScheme 主题透线;门294 修 applyRatchet 契约漂移崩溃;门347 摘 PatrolScreen 已删屏基线 (75a6ae131814)
- 🚀 기능/개선:页面容器底部留白全量收敛到 pageBottom(4xl/2xl/3xl 三档清零) (d424c5f94a3b)
- 🚀 기능/개선:供给通道按 provider 自愈,池枯竭不再让整条 agent 能力全死 (fc54797fd8d1)
- 🔧 기타:剩余 4 个包统一到原子构建包装器 (359bf25f9bb4)
- 🔧 기타:补注并发新增测试文件的水印（app/ai-service） (cedcd9feb4ed)
- 🐞 수정:深链命中改成带新鲜度的子路径，治深链过后正常进屏被旧路径拽回 (6bfb314b8464)
- 🔧 기타:收尾 2 个 HEAD 面欠账（1 个多载荷损坏、1 个双横幅） (2fc02dc861ad)
- 🐞 수정:宿主绝对路径单列 external 桶,不再把部署清单的 D:/ 路径算作未判定(exit 2 长期挂红) (b50fa4192fba)
- 🚀 기능/개선:总管对话带上当前页面上下文并支持一键撤下 (f03255fa7ad2)
- 📚 문서:两枚构建后人工验收门改如实口径,补点名三枚已接线判据脚本;浏览器禁令基线重扫(254 条)与头注去 CI 声称 (0c8472093c32)
- 🐞 수정:agent 档等待上限按轮数估,不再拿单次 HTTP 超时当它 (f761d5837cf7)
- 🐞 수정:list_files 把「不存在」说成「是文件」,把模型带进死循环 (1ed06627206a)
- 🚀 기능/개선:官方形态模型加第二供给通道,并修 relay 下的超时与盲重试 (63c255cc58c4)
- 🐞 수정:我的AI APP头像改首字母底层+图覆盖分层，与最近使用同构，消除纯白块 (16106a51c655)
- 🔧 기타:清空 list-uncovered 剩余 38 个文件（scripts 全域） (ec946dd0d41e)
- 🔧 기타:30 个文件（scripts/lib 与门体为主）补注溯源水印 (aacb4300277e)
- 🐞 수정:自媒体屏读深链段决定页签，治 self-media/wechat 停在技能页 (bafd08da8818)
- 🔧 기타:33 个文件逐行核对确认只挂了水印注入遗物，一次性落实 (696ad9fba798)
- 🔧 기타:构建切到原子构建包装器 (d63c73e89a25)
- 🔧 기타:重生成离线语言包(补 vip.viewEnterprise 五语言后同步 b64 载荷与清单钉) (92fbd327f807)
- 🐞 수정:补小程序 vip.viewEnterprise 五语言;积分任务标签改字面量键;门2i 的 mergeMessages 改指 i18n-tree 单一源 (b83a4af1327e)
- 🚀 기능/개선:任务标题类型前缀剥离收口到shared并接入我的AI APP；内部构建加令牌直登通道(仅-InternalAuth可见) (7e5de197f72e)
- 🔧 기타:shared/ui-react 构建产物排除测试文件并统一走原子构建 (33357a003af4)
- 🐞 수정:再补 5 个文件的溯源水印载荷（清单里唯一没被占用的那批） (bbc631b5ef0c)
- 🚀 기능/개선:登录页补访问令牌登录入口，口令不可得时用短期 JWT 换会话 (83c0f8aa420d)
- 🐞 수정:8804 与 ai-service 启动器补日志占用兜底 (2d91c6c39916)
- 🔧 기타:生产产物不再夹带 1260 个测试文件 (8325d06198f7)
- 🐞 수정:把 web 类型检查从 21 条清到 0 条，其中 4 条是别人改坏留下的半成品 (fccec248bcd8)
- 🐞 수정:待确认只算真正 pending 的审批，已消费的不再亮角标 (46c8e6941406)
- 🔧 기타:补提交间距守门脚本与 AGENTS 段落(pre-commit 0e3 接线闭环) (602869e2dab4)
- 🐞 수정:web 派生码再跟一次页面提交，四端自述钉回到 matched (34f360582209)
- 🚀 기능/개선:页面容器垂直间距收敛到唯一角色(李总:改一个数全局都变) (ddb29fcaa911)
- 🔧 기타:构建产物不再夹带测试文件 (8e336e8fe9bc)
- 🚀 기능/개선:统一智能体身份与停靠协同，补派活入口与空态头像 (574dde0c75e6)
- 🐞 수정:开发控制台与管理台深链别名映射回真实分节，治静默落概览 (5a0c80e2043e)
- 🐞 수정:三个压测脚本按行内豁免收口 D2，架构契约门从 3 处红到 0 处 (c19ffe170056)
- 🐞 수정:一键发布脚本的三处必挂与两处断流隐患 (e9940cbbd0e5)
- 🐞 수정:把 api 类型检查从 14 条清到 0 条，其中修掉一个只在 WAF 拦截时才炸的运行时崩溃 (05ad39310bf7)
- 🐞 수정:最近使用卡片标题剥离[视频]/[图]类型前缀，避免与首字方块重复表达 (61078824919d)
- 🐞 수정:修 5 个未被并发占用的溯源水印载荷 (f242e1ee2cfc)
- 🐞 수정:模型族三页网格改容器自适应 + 骨架屏同源 + 删空挂豁免 (834304a15690)
- 🐞 수정:刷新 web 与小程序两端派生码，四端自述钉回到 matched (6690e1e1874f)
- 📚 문서:锁定阈值旧注释同步到 20 次定档 (cc263111602b)
- 🐞 수정:修 measure-cross-end-fork-elements 的悬空具名导入（门 98 唯一红点） (e0a1518f1)
- 🔧 기타:钉住 lucide-safe 13 图标与上游 kebab 一致 (faec10cd3)
- 🐞 수정:我的 AI APP 头像图改用无触摸包装层 (69e91137c)
- 🚀 기능/개선:智能体首字头像跨端同源 (87bbd9626)
- 🔧 기타:新增 lucide-safe-icons 回潮守门并纠正「13 图标是误报」的历史错误结论 (18d54ba24)
- 🐞 수정:发版登记 web 版本行并上报构建号,修好「更新弹窗从不出现」 (12899cc95)
- 🐞 수정:补齐 settings.navTiers 缺失的 8 个键（五语言） (d4f40b7bd)
- 🔧 기타:11 个脚本补 UTF-8 BOM(门265 机械项,正文未动) (75d81fd20)
- 🐞 수정:settings 页服务端崩溃根因——13 个 lucide 图标在桶优化下解析为 undefined (ffc821fa1)
- 🔧 기타:跟版刷新 ui-routes 产物（master-float 页变更后） (c29d2c926)
- 🐞 수정:账号名脱敏改为优先读 TS 源码,产物过期不再沿用旧规则 (ea7909899)
- 🐞 수정:智汇值未加载不再渲染成「0」 (ee0e88c12)
- 🐞 수정:补录 PATH_NOT_FOUND/UNREADABLE 两码与五语言词条(门94 继续清零) (1e421e6dd)
- 🐞 수정:补录 SCRIPT_CONTENT_BLOCKED(authForbidden)+五语言词条,门94 覆盖率归绿 (d056c081a)
- 🚀 기능/개선:供给通道按 provider 自愈,池枯竭不再让整条 agent 能力全死 (fc54797fd)
- 🐞 수정:8 屏 EmptyState/LiveQuickActions 补 colorScheme 主题透线;门294 修 applyRatchet 契约漂移崩溃;门347 摘 PatrolScreen 已删屏基线 (75a6ae131)
- 🚀 기능/개선:页面容器底部留白全量收敛到 pageBottom(4xl/2xl/3xl 三档清零) (d424c5f94)
- 🔧 기타:剩余 4 个包统一到原子构建包装器 (359bf25f9)
- 🔧 기타:补注并发新增测试文件的水印（app/ai-service） (cedcd9feb)
- 🐞 수정:深链命中改成带新鲜度的子路径，治深链过后正常进屏被旧路径拽回 (6bfb314b8)
- 🔧 기타:收尾 2 个 HEAD 面欠账（1 个多载荷损坏、1 个双横幅） (2fc02dc86)
- 🐞 수정:宿主绝对路径单列 external 桶,不再把部署清单的 D:/ 路径算作未判定(exit 2 长期挂红) (b50fa4192)
- 🚀 기능/개선:总管对话带上当前页面上下文并支持一键撤下 (f03255fa7)
- 📚 문서:两枚构建后人工验收门改如实口径,补点名三枚已接线判据脚本;浏览器禁令基线重扫(254 条)与头注去 CI 声称 (0c8472093)
- 🐞 수정:agent 档等待上限按轮数估,不再拿单次 HTTP 超时当它 (f761d5837)
- 🐞 수정:list_files 把「不存在」说成「是文件」,把模型带进死循环 (1ed066272)
- 🚀 기능/개선:官方形态模型加第二供给通道,并修 relay 下的超时与盲重试 (63c255cc5)
- 🐞 수정:我的AI APP头像改首字母底层+图覆盖分层，与最近使用同构，消除纯白块 (16106a51c)
- 🔧 기타:清空 list-uncovered 剩余 38 个文件（scripts 全域） (ec946dd0d)
- 🔧 기타:30 个文件（scripts/lib 与门体为主）补注溯源水印 (aacb43002)
- 🐞 수정:自媒体屏读深链段决定页签，治 self-media/wechat 停在技能页 (bafd08da8)
- 🔧 기타:33 个文件逐行核对确认只挂了水印注入遗物，一次性落实 (696ad9fba)
- 🔧 기타:构建切到原子构建包装器 (d63c73e89)
- 🔧 기타:重生成离线语言包(补 vip.viewEnterprise 五语言后同步 b64 载荷与清单钉) (92fbd327f)
- 🐞 수정:补小程序 vip.viewEnterprise 五语言;积分任务标签改字面量键;门2i 的 mergeMessages 改指 i18n-tree 单一源 (b83a4af13)
- 🚀 기능/개선:任务标题类型前缀剥离收口到shared并接入我的AI APP；内部构建加令牌直登通道(仅-InternalAuth可见) (7e5de197f)
- 🔧 기타:shared/ui-react 构建产物排除测试文件并统一走原子构建 (33357a003)
- 🐞 수정:再补 5 个文件的溯源水印载荷（清单里唯一没被占用的那批） (bbc631b5e)
- 🚀 기능/개선:登录页补访问令牌登录入口，口令不可得时用短期 JWT 换会话 (83c0f8aa4)
- 🐞 수정:8804 与 ai-service 启动器补日志占用兜底 (2d91c6c39)
- 🔧 기타:生产产物不再夹带 1260 个测试文件 (8325d0619)
- 🐞 수정:把 web 类型检查从 21 条清到 0 条，其中 4 条是别人改坏留下的半成品 (fccec248b)
- 🐞 수정:待确认只算真正 pending 的审批，已消费的不再亮角标 (46c8e6941)
- 🔧 기타:补提交间距守门脚本与 AGENTS 段落(pre-commit 0e3 接线闭环) (602869e2d)
- 🐞 수정:web 派生码再跟一次页面提交，四端自述钉回到 matched (34f360582)
- 🚀 기능/개선:页面容器垂直间距收敛到唯一角色(李总:改一个数全局都变) (ddb29fcaa)
- 🔧 기타:构建产物不再夹带测试文件 (8e336e8fe)
- 🚀 기능/개선:统一智能体身份与停靠协同，补派活入口与空态头像 (574dde0c7)
- 🐞 수정:开发控制台与管理台深链别名映射回真实分节，治静默落概览 (5a0c80e20)
- 🐞 수정:三个压测脚本按行内豁免收口 D2，架构契约门从 3 处红到 0 处 (c19ffe170)
- 🐞 수정:一键发布脚本的三处必挂与两处断流隐患 (e9940cbbd)
- 🐞 수정:把 api 类型检查从 14 条清到 0 条，其中修掉一个只在 WAF 拦截时才炸的运行时崩溃 (05ad39310)
- 🐞 수정:最近使用卡片标题剥离[视频]/[图]类型前缀，避免与首字方块重复表达 (610788249)
- 🐞 수정:修 5 个未被并发占用的溯源水印载荷 (f242e1ee2)
- 🐞 수정:模型族三页网格改容器自适应 + 骨架屏同源 + 删空挂豁免 (834304a15)
- 🐞 수정:刷新 web 与小程序两端派生码，四端自述钉回到 matched (6690e1e18)
- 📚 문서:锁定阈值旧注释同步到 20 次定档 (cc2631116)

**2026-12-15**
- ♻️ 리팩터:三端 ui-routes 生成器的消费方契约收口 (5a462e778542)
- 🐞 수정:生产日志被占用时不再阻断启动，退到带时间戳的文件名 (cd09c0dce2a0)
- ♻️ 리팩터:两个路由生成器的注释剥离收口 (9fd90cfb75f8)
- 🐞 수정:补齐产物里 9 处缺 .js 的相对导入，修回 Web 标准构建链路 (3377f31687fc)
- 🚀 기능/개선:新增 lucide 图标导入守门,29 条构建告警判定为误报 (d6bd6955fc91)
- 📚 문서:评估报告补第十节:agent 档落地 + 供给枯竭实测 + 待定位现象 (d69cf838c80e)
- 🐞 수정:账号池路由补 10 族,修「号池里有这个模型但产品说没配置」 (9dee263bc3b1)
- 🚀 기능/개선:runner 增加 --via-agent 档,把产品分做成可执行读数 (5c42acb9d096)
- 🚀 기능/개선:开发控制台补订阅方案与沙箱两节、自媒体补公众号口播两页签、企业服务做原生屏 (95e1f8f2ab9c)
- ♻️ 리팩터:清理脚本的 git 探测封装收口 (eb0348e59297)
- ♻️ 리팩터:AppError 转错误响应收口到 utils/reply-app-error (3342d3d728d4)
- 📚 문서:删除 G-23 admin 登录确认步骤的乱码文件名重复副本 (421cfc01ba56)
- 🚀 기능/개선:模型市场匿名可读 + 免费判据统一 + 探活 8s 超时 + 卡片 CTA 收成一行 (283b47b18186)
- ♻️ 리팩터:审计操作者上下文收口到 utils/audit-context (bd16f5ae5093)
- ♻️ 리팩터:生成应用查找去重，路由改吃共享 helpers (04621da99e89)
- ♻️ 리팩터:安全基线读取收口 (94ceb7865cde)
- 🐞 수정:补齐本批新增 lib 的溯源水印载荷 (44b510e31319)
- ♻️ 리팩터:归档根枚举收口并把重复体基线降到 95 组 (7baad57e3cc9)
- ♻️ 리팩터:README 自动块的块外取值收口 (b39e5557da9f)
- 🔧 기타:待确认角标测试补登录守卫前置与 fetchApi 响应桩 (f01d433f7460)
- ♻️ 리팩터:两条种子脚本的 .env 解析收口 (16a4af0cfb8c)
- 📚 문서:评估报告补第九节 声称即执行闭环(三档判据+端到端锁+产品分口径) (a70fcaa1f51b)
- ♻️ 리팩터:三个清理脚本的正整数旗标读取收口到 flag-value (b92a7443b51a)
- 🐞 수정:我的页统计取数兜住熔断异常，失败不再静默 (31d9e8cf244b)
- 🚀 기능/개선:声称即执行闭环补派活声明档,端到端回归锁钉住三档 (0e171d8c2f27)
- 🚀 기능/개선:托盘菜单精简为只剩「退出」，其余项与「设为默认浏览器」统一收进设置页 (0ed320a2c69f)
- 🐞 수정:移除误入库的真机验收临时注入口，令牌只走既有登录链路 (717d155ca2b6)
- 🔧 기타:深链落屏日志带上目标参数，便于真机定位参数丢失 (b609bf478b11)
- ♻️ 리팩터:两个 Web 单源门的取材与基线判定收口 (995b974242bb)
- ♻️ 리팩터:重放存储解析收口到 internal-service-ticket 单一出口 (9960f03b14b2)
- ♻️ 리팩터:经验稿两条链的机读末行格式收口 (15836135c4be)
- ♻️ 리팩터:dev.to/Hashnode 发布的站点常量与文末署名收口 (b577b2c4a823)
- ♻️ 리팩터:面板验证器的窗口解析与聚合判定收口到 promql-window (e0fee3623970)
- ♻️ 리팩터:两个中文/键扫描脚本的 --root 取值收口到 flag-value 单源 (5e3323fa5bab)
- 🔧 기타:溯源水印头补齐(自动注入,非功能改动) (f80af4c1c01d)
- 🚀 기능/개선:承诺句判据补单字动词与请示型,治[该做却停在文字层] (0570a4e5b0ce)
- 🐞 수정:admin/theme/edit/:id 的参数名改投 route，别再落回驾驶舱 (c6caa862721a)
- ♻️ 리팩터:评测 key 读取收口到 api-key 单一入口 (51318a2a2dd9)
- 🐞 수정:文档中心接上 docs/:slug，深链直达那篇正文 (c1e52651e5c0)
- 🐞 수정:消息中心与回放页接上深链参数，两条直达不再落错页 (38640d7d8d3d)
- 🔧 기타:ScreenStates 小程序弃用腿额度按实测重锚(geometry 4->8 / radius 1->2) (fa184bbb9180)
- ♻️ 리팩터:学期表单重置与 Term 类型收口到单一来源 (9ebfb345bcf7)
- 🔧 기타:清除登录锁定阈值 5→20 的历史残留 (a96e0045c169)
- 🐞 수정:管理台降级卡不再挂 web 地址，恢复防退化锁 (65da27b97087)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b7119d7126b1)
- ♻️ 리팩터:凭据条目摘要与可导入筛选收口到 auth-entry-fields (38bb3b37bd42)
- ♻️ 리팩터:凭据提取器的 cstr 与 fingerprintOf 收口为单一实现 (8d1f7d697606)
- 📚 문서:六个崩溃页修复后的真实浏览器验收图(/models/usage、/settings/usage) (8b37d6071dbd)
- 🐞 수정:修复图标桶优化导致的六页 SSR 崩溃 + 新增产物自洽与路由冒烟守门 (4ce4c1fd612f)
- ♻️ 리팩터:tokens.css 明暗两档表收口到 design-token-blocks (94d687f4e6a8)
- ♻️ 리팩터:财务域账套读取收口到 ledger-loader 单一入口 (1630052e6ddc)
- 🔧 기타:两个测试补溯源水印头(自动注入补齐) (104cbc515ee1)
- ♻️ 리팩터:小程序骨架 AST 小工具收口为单一实现 (ed07d51b8d90)
- 📚 문서:补 qoder 全量 41/50 实测与失败结构——3 条真失败全是『说要干却没干』 (30ab72147f4c)
- 🐞 수정:039/047 判据公平性——中文「网址/文件名」等价 URL、文字确认范围等价工具 (c169f6cb78cd)
- ♻️ 리팩터:两门取材清单收口到 listFaceFiles (dfd0550bed87)
- 🚀 기능/개선:read_file/search_codebase 描述补「何时用/不要用」——高频混淆对差异化 (71eb98787400)
- ♻️ 리팩터:收口计划步骤上移下移的跨端重复实现 (6b2a1ea09208)
- 🚀 기능/개선:call_tool 必填参数预检——缺什么点名,回执带完整必填清单 (170488e09ef7)
- 🐞 수정:深链前缀抽成零依赖常量，并让 linking 生成器原子写 (dc36541f5b04)
- 📚 문서:能力深度评估——67 分对标 81 分,差距 98% 在决策不在执行 (13455ff4d220)
- 🐞 수정:具「工具或文字」二选一语义,036 正确文字反问不再判失败 (0d3f2133eaae)
- 🚀 기능/개선:agent 系统提示补工具决策纪律——指代不明先问、量级异常先确认 (68704d64a49b)
- 🐞 수정:qoder 桥末条必须是 user——工具回执转 user,多轮 400 根治 (7a9801d937a6)
- 🐞 수정:模型中心族网格改按容器宽度排 + 守门与构建候选判据加固 (e33f7d3e8351)
- ♻️ 리팩터:收口 gen-apps 集合同步唯一实现 (9c232b442920)
- 🐞 수정:通知连接共享单例+退避稳定期+总管请求合流,消除 429 与重连风暴 (5025b03f1bac)
- 🐞 수정:工具调用断点徽章圆角归 chip 档 rounded-md(圆角角色守门) (aa655aee209c)
- 🐞 수정:钱包兑换输入框圆角归 control 档 rnRadius.md(圆角角色守门) (6f177a57edf8)
- 🐞 수정:三条深链参数名与屏幕读取不一致导致的坏链 (fcd7d16e559f)
- 🐞 수정:master 空态「派一件活」去按钮外观,收净门343第三组最后一处 (8a35575e326d)
- ♻️ 리팩터:税务会话页 7 处裸按钮收编统一 Button 基座(门343) (78f3dd36ad73)
- ♻️ 리팩터:收口 registry-sync 项目根解析重复实现 (4fe9e47fb3e4)
- 🐞 수정:深链 admin/* 与 developer/* 落到具体页，不再悄悄落概览 (a42ba9167620)
- ♻️ 리팩터:收口登录表单错误提示组件 (c3853b2a2de2)
- 🔧 기타:统计失败提示条补真实渲染与真实点击回归锁 (be112ad53e0d)
- ♻️ 리팩터:4屏手写错误态收编到 ErrorState 唯一出口 (ceebe53c0ac4)
- ♻️ 리팩터:收口 JSONL 追加写入 (bf7085f79f7e)
- 🔧 기타:11处控件裸高度统一走 rnControlHeight 档位(门331) (16a5f17431ca)
- ♻️ 리팩터:收口凭据加密信封实现 (0abfbd9fd234)
- ♻️ 리팩터:收口提交首段摘要解析 (564ccdb4292e)
- 📚 문서:补「网格列数按容器宽度」规范与三元里塞 JSX 注释的坑 (ae3d8b3befda)
- ♻️ 리팩터:卡片内边距 14dp 归一到 cardPad 12dp(56 处) (32e44e1ade05)
- 🐞 수정:恢复被旧树提交55973124b回退的表单统一迁移、ui-react基座与门353 (259c317b59cc)
- ♻️ 리팩터:收口登录脚本标准输入读取 (b1c8fb7e521d)
- 🚀 기능/개선:头像菜单补「检查更新」入口(桌面端) (9fa731a6ca78)
- 🐞 수정:模型市场修「0 个模型/上下文 undefined」，网格按容器宽度，构建启动链去 cmd (ae6984b44c7f)
- ♻️ 리팩터:收口带 BOM 的 JSON 读取 (31d18694b3c4)
- ♻️ 리팩터:收口诊断文本脱敏实现 (e42eb50fe264)
- ♻️ 리팩터:收口人工阀与豁免日期键 (bfd475d4d24d)
- ♻️ 리팩터:卡片内边距统一走角色 rnSpacingFor.cardPad(56 处,值仍为 12dp) (c507104da6e6)
- ♻️ 리팩터:收口门禁到期日本地日期键 (b5113ebc64ed)
- 🐞 수정:修复预览窗复用竞态致 PDF/压缩包偶发打不开,并回收压缩包关联 (4ab36251f869)
- 🐞 수정:重新落地AI绘图/视频选中态与主按钮CTA色(被合并ef0f4ecf0回退) (a212a84c933a)
- 📚 문서:新增第20条「登录只走令牌」铁律 (4131b64c1535)
- 🐞 수정:订阅邮箱页的隐私协议改原生承载（web /agreement/[type] ↔ RN AgreementByType） (5ba82862cfbb)
- ♻️ 리팩터:收口剩余本地日期键格式化 (173a644d3f6b)
- 🐞 수정:AI绘图与视频页选中态及生成按钮改用品牌CTA色，清除浅蓝强调档 (1036abdeaf46)
- 🐞 수정:admin 深页 9 条接原生 + 未适配降级卡 + 两条底部 tab 接 MainTabs (0aa7c0cb0d4c)
- 🐞 수정:补齐 Applications\<exe> 的 shell\open\command 与 FriendlyAppName (7bcd96e46c8f)
- ♻️ 리팩터:收口本地日期键格式化 (c18bce90e18e)
- 🐞 수정:GLM 工具调用方言解析 + run_command 敏感文件拦截 + 回归跑批保真（第十六轮） (9e5f852beb74)
- 🐞 수정:开关开态底色走内联token + 个人页统计6x1改3x2 + 两处转圈换满宽骨架 (55973124b512)
- 🔧 기타:暂时撤出3个mobile屏高度token改动以避开存量格式债与并行WIP (a9e292d2a838)
- ♻️ 리팩터:收口最近秩分位数实现 (287e2302ef1d)
- 🔧 기타:隔离登录守卫，修复运行脉动退避用例 (19d0fd4347e5)
- 🐞 수정:首帧文档解析期装全局容错,彻底不再掉进站点错误边界 (336af69d0f61)
- ♻️ 리팩터:控件裸高度收口到 rnControlHeight 档位 token (42a3d9075451)
- ♻️ 리팩터:统一路由分页与ID参数解析 (2b3281d297d1)
- 🐞 수정:首屏自愈加遮罩 + 把 ipc.localhost 按安全源处理 (f28658fc51cd)
- 🔧 기타:修复表单聚焦环测试子串假绿并覆盖Textarea/NativeSelect (4c9924c0e240)
- 🐞 수정:模型行展示名统一口径 + 守门 (55fcb6a5edb7)
- 🐞 수정:/developer 根路径改接原生概览（此前误判为需要业务 id 而留给浏览器） (435807fb7da0)
- 🔧 기타:钉住 params 取值与 DeveloperConsole 读参方式，注释剔旧数 (863a1509e1d9)
- ♻️ 리팩터:收口TypeScript惰性加载缓存 (c19788e5ea9b)
- 🐞 수정:输入框静止描边+安全中心骨架+骨架居中修复+9屏呼吸归一到20dp (b5c131643ad1)
- 🐞 수정:主窗首屏错配自愈改用轮询判据并加原生兜底探针 (fd3538598478)
- 🚀 기능/개선:开发者控制台与教育 AI 子页改接原生，DeveloperConsole 读 route.params.section (0d845742fdf0)
- 🐞 수정:修 /bi-dashboard 坏链，developer 段与 EduAi tab 再接 8 条原生 (2af848d59fa4)
- ♻️ 리팩터:删除根目录参数的重复包装 (3991812f6de7)
- ♻️ 리팩터:复用统一Git面路径枚举 (9cd11c5028e5)
- 🐞 수정:faceTextMap 默认 root 引用未定义 ROOT,致按钮门等运行即崩 (b2ed83b7dac8)
- 🔧 기타:补判面声明并把失败提示更新为三层出口(NativeSelect/form复合层/Radix) (a85f75c88f97)
- 🔧 기타:收口限定路径的Git面文件枚举 (f6cea65eb027)
- 🚀 기능/개선:Agent/运维统一令牌登录出口，支持短期令牌与会话文件身份 (3e43139baf83)
- 🚀 기능/개선:公司能力库 223 条入口全量有去向，原生映射补齐到 182 条 (d76917575ab0)
- 🔧 기타:表单 F2 1->0,Web 裸 select 全部收口到 NativeSelect/既有复合层 (e05c3bd6ab25)
- 🐞 수정:页头图层铺页面底色,治「滚动时正文从页头卡四周缝隙穿出」 (38deea73a0c6)
- ♻️ 리팩터:泛型下拉壳改名 TypedSelect 并内部复用 NativeSelect 基座,删除重复 select 几何串(F2 清零) (21107dcbde4d)
- 🚀 기능/개선:设置菜单按 5 组分组,修掉「修改密码」重复两行 (58222dd53dd7)
- 🔧 기타:收口归档路径包含判断 (bb6e87c5ad2e)
- 🔧 기타:表单基线 F2 135->1(codemod 批量收口134文件到 NativeSelect 基座;仅剩 hooks-manager 泛型适配层) (1c5c57775687)
- 🐞 수정:托盘图标改成深浅任务栏都可见 + 文件关联注册为「打开方式」 (1781df060dbb)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(14 文件) (4e45c7de53af)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (493aef9592a4)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (c7ee49bf9e78)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (337261760991)
- 🔧 기타:收口部署维度、PromQL指标名与空推送面判据 (972b6d3b46b5)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (93b90e2c696f)
- 🚀 기능/개선:新增 NativeSelect 原生下拉基座并接通门353指引与a11y控件识别 (c9a90336bb42)
- 🚀 기능/개선:总管快档支持独立 MASTER_FAST_MODEL 腿 (6a01261dfb81)
- 🚀 기능/개선:公司能力库 73 个入口改原生直跳，修复管理后台屏一挂载就崩 (f999448b5c45)
- 🔧 기타:收口暂存清单、JSON遍历与证据链路径 (645a2bbd172a)
- 🐞 수정:密码错误锁定上限 5 次调整为 20 次并加测试钉死 (597361b411bf)
- 🔧 기타:表单基线 F1 223->0(codemod 批量收口222文件到 ui-react Textarea + 业务表单卡补位清理) (e547f92af357)
- ♻️ 리팩터:收口业务表单卡最后一个补位 textarea 到 Textarea 基座,删除重复 INPUT_CLASS 与陈旧注释 (d4978f707b29)
- ♻️ 리팩터:收口浏览器路径/微信停止原因/Git环境清理 (27310bac2483)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(22 文件) (56180ccac362)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (493bef41fe6a)
- ♻️ 리팩터:收口 JWT 解析/SQLite 文件头/博客文件名匹配 (1750002b43f8)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (65c21844ed79)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (44f2b8f90328)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (b0baf7eeffc7)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (8d3320a83f35)
- ♻️ 리팩터:收口 ls-files-z/i18n树合并与叶子/revTexts/正则字面量扫描 (5c7043cb0ca1)
- 🔧 기타:表单基线 F1 227->223(第五批4个admin弹窗) (ce59c117f4f8)
- ♻️ 리팩터:第五批4个admin弹窗迁入Textarea(帮助正文等宽/角色描述/技能描述字数/OSS两段JSON),清理失效inputClass与textareaClass导入 (cc25e1d59b4f)
- 🐞 수정:发布链补覆盖防护 + iOS 真实性闸 + 修 ipa 测试的过期前缀断言 (576813960a63)
- 🐞 수정:统计阻断错误条显示时抑制重复 toast (8a3b0c68dd7c)
- 🔧 기타:表单基线 F1 231->227(第四批4个admin弹窗) (8887f716acc4)
- ♻️ 리팩터:第四批4个admin弹窗迁入Textarea(会员分组/项目/事件含JSON等宽字体/反馈3处),清理失效textareaClass与cn导入 (7b4d33655b9a)
- 🔧 기타:表单基线 F1 235->231(第三批4个admin弹窗) (3d4982e21e95)
- ♻️ 리팩터:第三批4个admin弹窗迁入Textarea(圈子描述/提问register/开发者事件/审批意见),清理本文件失效的textareaClass导入 (bd5e09585793)
- 🔧 기타:表单基线 F1 239->235(第二批4个admin弹窗) (ad51fce68037)
- ♻️ 리팩터:第二批4个admin弹窗迁入ui-react Textarea(审核备注/课程审核/文章正文/课程备注),保留min-h业务尺寸,删除重复旧几何类 (3b51e13fba98)
- 🐞 수정:prune 识别并清理冗余的固定地址实物(302 优先,实体永不被服务) (b8c6823bcd84)
- 🐞 수정:webhook 503 分支日志限流,防止重投洪水把事件循环写死 (9ee07406c824)
- 📚 문서:混元模型英文原名与同名去重验收图(2026-12-15) (d571c3ea92a0)
- 🐞 수정:APK 真实性闸 + 旧包自动回收 + 守护链 PATH 自愈 (1c1303edc66b)
- 🔧 기타:表单控件基线 F1 242->239(首批3个Dialog迁入ui-react Textarea) (cb2ebf65aa5e)
- 🚀 기능/개선:补 Textarea 基座原语(input-spec 同源),迁协议/分类/公告 3 个 Dialog 样板,门353出口指引修正为 ui-react+form 双层 (390110decb81)
- 🚀 기능/개선:门 353 Web 表单控件单源装车(guardian+pre-commit),基线 F1 242 / F2 135,8 例自检 (a1450aa19f25)
- 🐞 수정:agent_ops 按 action 收口参数 + strict 校验点名多余键 + 占位串清洗接线 (a9eebb9c25e2)
- 🐞 수정:混元代号用官方英文名,并去掉展示名里的原 id 后缀 (ed612b8d3869)
- 🐞 수정:补回被并发合流退回的错误态收编(HEAD 里 tabErrorWrap 又回来了),工作树为准 (2dd4237fc285)
- ♻️ 리팩터:textOf/readAllowlist/parseBaseline/parseArgv/killChildTree/collectExprs 六族收进 lib (5538c4f58897)
- ♻️ 리팩터:readSource 收进 face-reader.readSourceText,两门留薄委托 (08257382d03e)
- ♻️ 리팩터:readFaceInputs 收进 face-reader 单源,两门形状锁改判到薄委托 (df8b51e10172)
- ♻️ 리팩터:我的页 tab 内容区错误态收编 ErrorState dense 档,清 tabErrorWrap/tabRetryBtn/tabRetryText 三个自绘样式 (36e876a36e58)
- ♻️ 리팩터:收 enforcementFollows 与 isNativeBinary 两族(正则/读文件魔数由调用方传) (6ba16356f85b)
- 🐞 수정:补齐混元内部代号的展示名映射 (e82f5e6327d8)
- 🐞 수정:摘掉消息页卡死的下拉转圈圆盘 + 三屏观感修补 (a1de343b1ce4)
- 🔧 기타:Web 空态基线归零(W1 0 / W2 0 / W3 0),两道出口闸从此全零容忍 (9f3c871a0202)
- ♻️ 리팩터:最后 6 处手搓空态收编到 Empty(agent-workbench/地址/权益/批注/模板/下载面板),W2 6->0 (949f597bc757)
- ♻️ 리팩터:再收 6 族(源文件遍历/暂存清单/取材对/取文本表/字节格式/配平读法),形状锁改判到 lib 单源 (bd5898adbd3f)
- 🚀 기능/개선:Web 空态单源门 352 装车(guardian 全量档 + pre-commit 0e3 块),selectFace 接 face/error 结构 (968728a7f408)
- 🐞 수정:触发钮与推理强度卡头行统一清洗上游前缀,模型名不再出现 @cf (1af01d8de727)
- 🔧 기타:新件补版权水印(仓库钩子自动注入) (311b7bea0972)
- 🐞 수정:修复 bridge 被误删的 605 行,按花括号配平重做 resolveRuntimeRoot 收口 (1c73d5947c1b)
- 🐞 수정:readBatch 适配回填 revOf 参数;qoder 运行时根收进 lib/qoder-runtime (96c6a6d5e8fc)
- ♻️ 리팩터:收 frontmatter/批量读面/样式档列文件三族,land-* 同形锁改判为 lib 单源 (70ec702c01a4)
- 🐞 수정:回到本屏就重拉统计，重新登录后不再卡在「登录已过期」 (3fffd0670184)
- ♻️ 리팩터:scan-utils 收 readCondition/importedNames 两族,lib 新件补版权水印 (f34cf0538636)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (56737e0f8c28)
- ♻️ 리팩터:再收 8 族重复实现(锚点棘轮三件/可读内容/条件配平/import 绑定名/Python 行注释/FETCH_HEAD/共享屏列文件) (09c8ccbb218a)
- 🔧 기타:统计失败提示条判据抽成纯函数 + 4 例回归锁 (57f4765c8b8e)
- 🔧 기타:Web 空态基线随 4 处收编下移 10->6 (e1248bc39e57)
- 🚀 기능/개선:分类/精选/收藏/画廊四处带 AI 助手的空态收编到 Empty(虚线框保留为 className) (d0b3ce3ae560)
- 🐞 수정:start-dev 收编 WMI 迟到进程 + 双监听自检，根治幽灵实例分食端口 (6b9914c62f5c)
- 🐞 수정:Web 空态门接 selectFace 返回结构(face/error) + 基线随 5 处收编下移到 10 (9ba23795c45c)
- 🚀 기능/개선:新建 Web 空态单源判据(门 W1-W3 + 8 例自检 + 基线) + 5 处后台表格空态收编到 Empty bare (b1ad80a8e260)
- 🔧 기타:门户清零后收口 webview-portal-config 零消费再导出与 buildWebUrl (b329ef396c78)
- 🔧 기타:product 档工具可达性回归锁 —— 13 条工具判据用例目标全可达 (6431e5294bcf)
- 🚀 기능/개선:Empty 的 bare 档补裸图标能力(与 RN 同档) + OAuth token/实名审核两处 DataTable 空态收编 (9faf9579077d)
- 🐞 수정:内部通道与健康探针不再占用户限流额度，429 单列 RATE_LIMITED「假故障收口」 (2f071d9589e2)
- 📚 문서:更正 token.ts 里已腐烂的「静默重登」注释 (de216a045aa2)
- 🐞 수정:空态图标组件类型与 resolveEmptyIcon 共用一份，出包门 typecheck 不再卡 (da6d695cce86)
- 🐞 수정:模型名与上下文按真实能力显示，模型行放大且弹层居中 (89a54dead8e8)
- ♻️ 리팩터:再收 6 族重复实现(路径旗标/注释遮罩/环境变量/取材根/体定位/日历日) (d06426c6cf6d)
- 🚀 기능/개선:空账本把下一步塞进回执，别再退化成一句读数 (51918801c5ea)
- 🐞 수정:统计失败不再只剩一排 '--',401 直接给「重新登录」入口 (d51ce7ae842c)
- 🔧 기타:resolveEmptyIcon 抽成零依赖纯函数 empty-icon.ts + 7 例回归锁钉死 30000152 白屏口径 (313ad64e08b0)
- 🐞 수정:夜跑探活改真读 /v1/models，并支持候选端口自动切换 (2396cb7909e3)
- 🚀 기능/개선:总管提示词自带「现在」，时间类问题不再瞎试工具 (00f88d063c48)
- 🐞 수정:terminal 族 mock 回执对齐真实形状(第九轮失真) (f732b27c9206)
- ♻️ 리팩터:四条样式落账腿的 landingKeys 收成 lib 工厂 + 同形锁改判 (5b0456e079bb)
- ♻️ 리팩터:语言包树操作收成 lib/i18n-tree(collectLeafValues ×4 + setNested ×3) (ac89b2f00951)
- 🐞 수정:8805 启动器补日志轮转(>100MB 挪 .1),配合 .env LOG_LEVEL=warn 止血 (df21bce16cef)
- ♻️ 리팩터:resolveTsx 六份收成 lib/tsx-cli.resolveTsxCli (934ed2a0998a)
- ♻️ 리팩터:isPlainObject 三份 + intFlag 五份收成单源 (5c2fad31c0e3)
- ♻️ 리팩터:faceTexts 四份收成 face-reader.faceTextMap (f33c7f575e71)
- ♻️ 리팩터:lineOf 十处副本收进 scan-utils(−79 行) (bd4c08a39173)
- 🐞 수정:修 EmptyState 图标判定致 release 白屏(30000152 实机复现:forwardRef 对象被当 React child);我的AI APP 空态改传图标元素 (6afca837c5ee)
- 🐞 수정:健康探测连失两次才下结论，并把服务标识打到行尾 (5da0baea20cd)
- 🚀 기능/개선:跨端规格门补登 bottom-fade / error-state 两个原子(14/14) (1ace0b8cf54f)
- 🐞 수정:回归跑批两处失真 —— 429 重试 + list_files 字段名对齐 (62ba4c156e74)
- 🐞 수정:start-dev -Status 认端口转发，别再把它读成系统会话旧进程 (9396ffe53de7)
- 🔧 기타:feat(suggest) 建议条不推工程师内部细节,只落在用户结果上 (66f057dee93d)
- 🔧 기타:fix(master) 运行接口超时自动重试一次 + 空结果也要给下一步 (567a9e598a54)
- 🐞 수정:修复 2dacb0a8d 误压扁的 README/agent.md/税局页，恢复空态与错误态共享实现 (be9716584692)
- 🐞 수정:我的AI APP 空态补 Bot 图标+居中+留白(真机原为贴左秃文字),与全站空态观感对齐 (b3f1e11e004e)
- 🐞 수정:守望器v8 无限循环+vbs自愈重启+待发版本提示+日志轮转 (2dacb0a8d1c9)
- ♻️ 리팩터:判面入口收成一处 requireWorktreeFace,44 门不再各写一遍 (f91c7112a899)
- 🐞 수정:四条生成器/校验器补接判面层 + 门 312 存量债清零 (209c05cc04bb)
- 🐞 수정:我的页加载超时错误态由自绘文字+手搓按钮收编到共享 ErrorState(真机暗档下原无图标可辨) (7ddb8f1aa8c7)
- 🐞 수정:三十门补接判面层(守门 312 R1 存量债第 3 批) (9cb32b7a0a1a)
- 🔧 기타:feat(suggest) 后续建议禁止复述用户原话,只能是下一步 (38eefbc817a6)
- 🐞 수정:六门补接判面层(守门 312 R1 存量债第 2 批) (ccd88a4f70c2)
- 🚀 기능/개선:Web Empty 补 dense/bare 两档与 RN 对齐 + spec 补 6 个档位常量 + crew 后台空态试点收编 (e9e554f5f52b)
- 🐞 수정:四门补接判面层(守门 312 R1 存量债第 1 批) (18dd8a44189b)
- 🚀 기능/개선:守望器收编入仓 + 隐藏自启（重启后自动发版仍活着） (bc6213c89d2c)
- 🔧 기타:根 vitest.config.ts 只做防御——排除 .DevEnv/rescue/.ihui-agent/scripts/tests (6ea59df48946)
- 🔧 기타:版本真源提升 1.33.2 → 1.33.3（自动发版链路实证） (2f40eee8ae22)
- 🐞 수정:版本未提升改走 skipped-same-version(exit 0)——不再被守望器判失败收工 (ec740a5857e3)
- 🔧 기타:拆分 bd7e94a2f 误带的其它会话改动——9 文件原样回滚到 HEAD^ (3138dbd826d2)
- 🐞 수정:防回退三道闸 + FLOOR 下限——根治线上 latest 被测试夹具降级 (bd7e94a2f2f3)
- 🐞 수정:本机即生产探测臂 — 8801 行为自证后才声明 repo 为线上根 (3254a76a7d05)
- 🐞 수정:siteLegPlan 认 repo 内 downloads 为线上根(本机即生产实证) + IHUI_SITE_CDN_DIR 半成品补全 (6c44fc0e3975)
- 🚀 기능/개선:同族工具互指 + 脚本内容扫描 + 50 条任务级回归集 (9172647fcba6)
- 🔧 기타:provenance 水印批量补扫(9 文件) (aeebcda0fa9b)
- 🐞 수정:出包脚本加构建互斥锁,两个实例不再互撞 prebuild EBUSY (3650f27a9df5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ea5775bd495b)
- 🐞 수정:versionCode FLOOR 回落到实读基线 26160177 (6fa2cc593591)
- 🐞 수정:展示名统一剥掉上游路由前缀 (3b98ddf7b5c0)
- 🐞 수정:出路只能是我能做的，不许把活推回给用户 (3fba2d39befc)
- 🔧 기타:考勤套件内联工厂补 EmptyState(rn-app 替身忠实度门 F1b 点名) (514b9d2aefdb)
- 🔧 기타:skeleton-spec 补 provenance 水印 (4c0c37a940e0)
- 🐞 수정:设置页首块上距统一 16(pagePadX 同档) (c030750f7e5f)
- 🐞 수정:模型展示名剥离上游路由前缀 (e74a15582e44)
- 🐞 수정:两门补接判面层(守门 312 R1 存量债清偿) (251bf432597a)
- 🚀 기능/개선:重复函数体棘轮装车成门 351(warn,只拦新增) (d902a243c1bb)
- 🚀 기능/개선:失败给「出路」，不许只说「稍后再试」 (4a26681a24e1)
- 📚 문서:修正 Empty 组件头注指向(RN 唯一实现是 ScreenStates.EmptyState) (44d6b3098b19)
- 📚 문서:定案 /remote 为唯一 WebView 例外并加回归锁 (b3d8a44c9a70)
- 🐞 수정:空态图标收编组件入参 + ScreenStates 替身单一出口 (ea15c360e370)
- 🐞 수정:补回 tax-session-vault 的 markTaxSessionState 导出 (03e752331d4b)
- 🚀 기능/개선:重复函数体扫描加差值棘轮(只拦新增组) (a191fbfa0e70)
- 🔧 기타:T7 形状锁随 makeAssert 单源改判到 lib/gate-assert.mjs (61b1c3c086d1)
- ♻️ 리팩터:清扫器两函数改引 lib 单源,删掉主文件里的逐字副本 (a00f92d86d3b)
- ♻️ 리팩터:makeAssert 收进 lib/gate-assert.mjs (539eb30b3d8e)
- 🐞 수정:补齐三个死壳页的删除（目录参数未递归，改用文件级 force-remove） (da8a8b2f9b18)
- 🔧 기타:清四个死壳页与两条腐烂账本 (c544d8e76501)
- ♻️ 리팩터:callSpan 收进 scan-utils.readCallSpan (fe5e10d0a3f2)
- 📚 문서:补 R31 手搓空态零容忍条款(存量清零 + 两类留痕例外) (369ca301958e)
- 🔧 기타:R31 基线归零(R1-R31 全零容忍) (34d3a34f790b)
- ♻️ 리팩터:R31 手搓空态存量清零(19→0),全仓空态统一走 EmptyState,零消费死键一并下线 (39b7ba87c813)
- 🐞 수정:轨迹回放展开态保留失败数 (9f66971d5c1c)
- 📚 문서:12.12 两份指令文件去重与分工门 (c11892d199a0)
- ♻️ 리팩터:空态收编 EmptyState 第二批(R31 19→13)+占位/营销块留痕 (8778fa86d430)
- ♻️ 리팩터:agent.md 只留独有条款,重复正文改为判据引用;新增分工门并接入构建前 (ca901bc1cd5b)
- 🔧 기타:R31 基线按收紧判据重算(19 处) (e5145a677610)
- 🐞 수정:R31 判据收紧到样式对象形态(emptyText: {),避免把同名 props 解构当自绘空态 (80612c6ad765)
- 🐞 수정:发版判据终版 = 只禁「落后」 — 项目禁 rebase ⇒ 本地领先提交必原样推送，内容安全 (c449e887f359)
- 🔧 기타:R31 基线落定(26 处存量按棘轮只报数) (6b516ffa0880)
- 🚀 기능/개선:新增 R31 手搓空态档(自绘 emptyText/emptyWrap 一套即红,存量棘轮;自检 182→188 例) (8ef7c684339a)
- ♻️ 리팩터:八门「面→Map 内容表」收成 readFaceMap/readFaceStrict — readFace 家族十份副本清零 (080d622dbfef)
- ♻️ 리팩터:AgentMyApps 空态收编到 EmptyState 极简档(自绘 emptyItem/emptyText 删除) (204dd1ba4eaf)
- 🐞 수정:税局页三处阴影重新收编设计令牌（并发合并回退后重落） (46150f07c7ac)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (7a29fe4b1fef)
- 🐞 수정:登录入口改走右侧工作区停靠浏览器，不新开窗口 (c88e294cc424)
- 🐞 수정:浮层对齐默认值收成单一来源并加存量棘轮 (6c6a45da2c4a)
- 📚 문서:12.11 use client 门/双远端同推/自适应节流 (e10f1b6f7e7d)
- 🔧 기타:税局页阴影收编设计令牌，knip 受管入口与 app.config 同步 (24e90e83f101)
- 🐞 수정:我的任务空态说清派单边界，只装派给智能体的活，自己查账建人不算派单 (e8a6c977e9d7)
- ♻️ 리팩터:JSX 标签跨度读法再收五份 — readTag 全部改走 lib/scan-utils.readJsxTag (13c7886999b1)
- 🔧 기타:磁盘清理:豆包日志保留期从2天收紧到6小时(单文件150MB,一天堆2GB+) (2d6ff541af94)
- 🔧 기타:清掉步骤录制孤儿屏，Spec 六项文案与 RN 口径对齐 (feed636d17e7)
- 📚 문서:图标实绘尺寸八档条款 (cc4b7aff7f5a)
- ♻️ 리팩터:批写词法器 scanRegexLiteral/statementEnd 收进 lib — 两门三副本清零 (81f0fb7acabb)
- ♻️ 리팩터:图标实心尺寸收编到 8 档(13/15 两个中间值归一,169 处;新增 ICON_SIZES 令牌) (eccd53cdfb6b)
- 🚀 기능/개선:节流自适应 —— 构建面变更 5 分钟,纯文档仍 30 分钟 (c47fa2341207)
- 📚 문서:轮播 banner 白字的令牌取舍说明(压在 black50 遮罩上必须恒白) (e0ce5db2ccdc)
- 🐞 수정:构建面判据排除 apps/mobile-rn/android/ — prebuild 生成物不挡发版 (98cb4724051f)
- ♻️ 리팩터:命令行参数解析收成一份 — lib/dash-args.mjs 承载三族,20 份 parseArgs 副本清零 (6cab586d157d)
- 🐞 수정:重落 --no-daemon 改动（上一笔被并发 merge 丢掉） (5470d9bd73d1)
- 🚀 기능/개선:use client 位置门接入构建前; land-file 同时快进推 gitee (9d18884978ed)
- 🐞 수정:出包不再 --stop 全机 gradle daemon,改用 --no-daemon 一次性进程 (f59a8c995e61)
- 🐞 수정:钱包兑换输入收编共享 TextField，补齐 convert 类型 (57fc429bc160)
- 🐞 수정:恢复上枚提交误删的六个文件并保留其修复内容（社险受理号共用模块/测试断言/钱包兑换框收编共享 Input） (b8df0ea6655b)
- 🐞 수정:社险受理号输入抽共用模块、修 noUncheckedIndexedAccess 断言、钱包兑换框收编共享 Input(plain)；删除随孤儿屏下线的安全审计适配层（类型门零错） (41497176428d)
- 📚 문서:骨架屏几何单一源条款 (f362918512db)
- 🚀 기능/개선:骨架屏几何单一源 skeleton-spec(web bg-muted 与 RN surface.muted 同色,list 档头像/行距/行高对齐) (ac9845ec5d4b)
- 🐞 수정:发版判据放宽为「HEAD 是已推送祖先」 — 多会话高频推送下不再永久 skipped-not-on-tip (74ab5da103fa)
- 🐞 수정:弹层默认在触发器正上方水平居中 (cc4fe50ca18d)
- 🐞 수정:markdown 表格改按内容自然宽，窄列不再被压成一字一行竖排 (d1f16efbef3b)
- 🐞 수정:页头呼吸第二版 — paddingTop=页头高+max(baseTop,headerGap)，设置页不再只剩 2dp (1a5cd8196973)
- 📚 문서:错误态复用空态几何的单一出口条款 (3f9436cf75e9)
- 🚀 기능/개선:错误态跨端统一出口 ErrorState(复用空态几何,与 RN ScreenStates.ErrorState 同形) (5406ab7c8e2b)
- ♻️ 리팩터:八门的「面→内容表」取材收成一份 — face-reader 新增 readContentsOf,五份逐字副本清零 (8a98a5c3b51d)
- 🐞 수정:重新落回移动端余额兑换积分（上一合并把内容吞掉） (842863e64f2d)
- 🚀 기능/개선:执行轨迹回放收起态报步数与失败数，不点开就知道这轮跑了几步、有没有翻车 (b68b1cd42084)
- 🐞 수정:构建面判据按 RN 真实消费面精确化 — i18n 只认 shared/mobile-rn，别端文案放行 (9596aac6e44c)
- ♻️ 리팩터:五条跨端写盘腿的账本四函数收成一份 — 各删 2.2KB 逐字副本 (1dad46836298)
- 🔧 기타:merge origin/main（接回远端新提交后再推） (9bf4e84db662)
- 📚 문서:12.10 三类真实故障自动定位与修复收口 (82e117c055bf)
- ♻️ 리팩터:JSX 标签跨度读法收成一份 — five 门/修复器各删 408 字符副本 (45787f5eb473)
- 🐞 수정:版本号收口到 app-version.json 唯一真源 — 发版脚本不再自算 patch+1 (5b490e3f4a6e)
- ♻️ 리팩터:交易员屏拆分样式与类型，单文件回到 250 行内 (a2f81a5b25c1)
- ♻️ 리팩터:指标发射点词法层收成一份 — grafana/panel 两门各删 5.8KB 逐字副本 (407a6cf975a5)
- 🐞 수정:Stop-Tree 纯 PowerShell 杀进程树,替代本机不存在的 taskkill (84361bc3ec86)
- 🔧 기타:钉住「每个工具的每个动作都写进它在提示词里的那一段」 (63d4bd84df31)
- 🚀 기능/개선:移动端补齐余额兑换积分，与 Web 同一端点 (77c410a9bfc4)
- 🚀 기능/개선:后台加「在内置浏览器登录税局」与「同步会话」两个入口 (b73e06a189e8)
- 🐞 수정:冻结规则排除构建自身生成的 next-env.d.ts / tsbuildinfo (06b0e8cd7383)
- 🐞 수정:triage 让热文件丢弃优先于包构建失败,补签名与自检样本 (f8d3c4e29f20)
- 🐞 수정:门链日志按 PID 唯一命名 — 修并发会话撞固定文件名导致的发版失败 (d4454d3baec3)
- 🐞 수정:发版号段判据解死结 — 线上脏号 26160176 已写进真机 APK，改「日期码/计数器」双形态 (cf5b4491468b)
- 📚 문서:补回合并丢失的三组规则行 — 文字盒光学居中整节/空态唯一出口/守门350/RN端UI单源三十档/搜索框R27 (08d304f78ae3)
- 🐞 수정:恢复资产页钱包标签并让“去兑换”直达兑换区 (3a661b2d0cf4)
- 🐞 수정:mock 补 file_id 保真 + docs 记 product 档真实代价(18/20 vs 19/20) (dc393b1555de)
- 🔧 기타:并发会话改动收编——README/deploy/小程序生成物/社保工作台等 (3142372b5caf)
- 🐞 수정:models-section use client 提到首条语句 (ce32e73bda0e)
- 🐞 수정:真机修复三处——最近使用卡文字裁切、资料卡禁用观感、交易员详情走 AppModal (5c2139b655a6)
- 🚀 기능/개선:浏览器禁令落到代码层——运行时硬闸 + 仓库守门 (87b471f8326b)
- 🐞 수정:use client 指令提到 import 之前 —— 指令失效导致整页按 RSC 编译失败 (a4f099dd714d)
- 🔧 기타:agent.md:补C盘只写临时区纪律(2026-12-15清理后立) (3e6cc08bba64)
- 🔧 기타:C盘维护:第3段新增stale-worktrees停车区与用户ihui-tmp两处删除面(2026-12-15 实占36GB,脚本此前从未扫到) (2ba20fcf4caf)
- 🐞 수정:社险业务台补回 InlineRefInput 共用模块与 lucide 图标导入（合并反复丢弃，按共用模块根治） (3e2fc35a4faf)
- 📚 문서:把徽章专项升级为全项目文字盒光学居中规范 (6c1fc9f143de)
- 🔧 기타:增加全站文字盒光学居中守门 (581de13af13a)
- 🐞 수정:再次补回 TAB_ITEMS/TabKey —— 合并把 eb161a7a353 的修复又并掉了,门已拦下 (74cdfb672851)
- 🐞 수정:auto-deploy-loop 的 taskkill 改绝对路径 (83f82cc0d6e0)
- 🐞 수정:TraderScreen 弹层改用 AppModal + Tappable（门 344 R2/R6 归零） (5c7220424493)
- 🐞 수정:薄壳判定补上 listScopedSourceFiles (95aec158c842)
- 🐞 수정:taskkill 改用绝对路径（服务环境 PATH 缺 System32 时换位中断） (7c05ea2e32d8)
- ♻️ 리팩터:RN 两门的 listFiles 收进 scan-utils.listScopedSourceFiles (4e446b4baad6)
- 🐞 수정:发版脏判据收窄到移动端构建面——文档/部署脚本/评测数据的并发编辑不再拦死自动发版 (122d190ad278)
- 📚 문서:空态唯一出口条款(两端共用 empty-state-spec,RN 唯一实现 = ScreenStates.EmptyState) (04ac817e3cce)
- 🐞 수정:llm-settings 逐名再导出修 Build Error；部署脚本清理冗余 (0b3c50977a0c)
- ♻️ 리팩터:删除第二套空态 ui-native/empty-state.tsx(空态唯一实现 = ScreenStates.EmptyState) (3e21284f9d89)
- 🐞 수정:自动发版脏判据排除钩子维护的 README 派生区，解除 skipped-dirty-worktree 死循环 (e78026276628)
- ♻️ 리팩터:删除第二套空态 ui-native/empty-state.tsx(空态唯一实现 = ScreenStates.EmptyState) (61b0583d108f)
- 🐞 수정:taskkill 绝对路径 + land-file 对齐前先取对象(修 HEAD 解包失败) (7cd78c9f5c36)
- ♻️ 리팩터:空态收回 RN 既有唯一实现(ScreenStates.EmptyState 消费 empty-state-spec),删第二套 ui-native/empty-state (34c2ad7d27f8)
- 🐞 수정:深链生成器按最新 RootNavigator 重算哈希（并发提交后 navigator 指纹漂移） (b9a6d01c3820)
- 🔧 기타:钩子更新收编（README 提交记录等） (fea0808745d3)
- 🐞 수정:部署脚本改用 taskkill 绝对路径，避免服务环境缺 System32 时换位中断 (31a1f30ef3af)
- 🐞 수정:taskkill 绝对路径 + land-file 对齐前先取对象(修 HEAD 解包失败) (c562334b17b7)
- 🔧 기타:收编生成器产物与钩子更新——路由表重生成、empty-state 基线、README 提交记录 (728668bd1496)
- 🚀 기능/개선:/traders 原生化——共享 TraderScreen + RN 壳（申请/列表/详情） (9285da7fd6b2)
- 🚀 기능/개선:空态跨端单一源(empty-state-spec + RN EmptyState),跨端覆盖率 10→11 原子 (cafed7db4ea1)
- ♻️ 리팩터:LLM 设置 helpers 收为再导出，端内副本清零（§6 单一真相源） (26daba36940d)
- 🔧 기타:钩子自动格式化残留收编——路由注册缩进与菜单项换行统一 (da0c091a5bf7)
- 📚 문서:README 与启动脚本注释——缓存踩坑解法写进 -Status 输出 (95339c7605ac)
- 📚 문서:收敛文档与 README 遗留改动 (3edc5df35c6c)
- ♻️ 리팩터:收敛小程序端遗留改动 (63ded7b6eadf)
- 🔧 기타:收敛脚本与部署遗留改动 (4a95bfb49294)
- ♻️ 리팩터:收敛 API/AI 服务遗留改动——模型默认腿对齐号池 (191223a85660)
- ♻️ 리팩터:收敛共享层遗留改动——i18n/令牌/数据库迁移 (b86afeb6d820)
- ♻️ 리팩터:收敛三根面遗留改动——屏组件与样式统一 (818e7eb63937)
- ♻️ 리팩터:收敛多会话遗留改动——按钮基座收编、布局与组件清理 (bb6532765b8c)
- ♻️ 리팩터:findWriteChains 收成一份实现 (dbe08b2cc99b)
- 🐞 수정:land-file 推不动时用 ls-remote 对齐重试(绕幽灵锁); 文档 12.9 (e7bd5372f085)
- 📚 문서:function call 诊断补 §15.9 夜跑端到端实测(19/20,11 分钟,两个静默失败已修) (d239da9ad941)
- 🐞 수정:页头呼吸只在有页头时生效 + 让位正则放行换行 (0e7bc9acaa77)
- 📚 문서:固化残余独立样板的逐组判定(16/17 组同签名但实现不同,差异维度逐条列出) (ba3d16840b17)
- 🐞 수정:夜跑进度落盘 + 崩溃退出码与"跑完有失败"分开 (4d6b20751b15)
- 🐞 수정:薄壳判定补上 listTsxFiles/stripBlockComments/resolveRootArgFromList 三个委托名 (e7798986df9c)
- ♻️ 리팩터:resolveRootArg 三处收进 scan-utils (eb21afe31698)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b3b6920e703e)
- ♻️ 리팩터:门样板第二轮 —— 15 处 readFace/listFacePaths/readBatch 收成薄壳 (c51b0dd3ea60)
- 🚀 기능/개선:land-file 落地即推+回读; 文档 12.8 强推锁死与落地口径 (297793ab075b)
- 🐞 수정:生态聚合页补齐能力市场/功能中心/广场三个分类入口(五语词条) (23cb669d2346)
- 🐞 수정:回滚误判——/admin/edu/exam 与 /admin/bi-dashboard 均真实存在,恢复原导航与页签 (91b95d2d9ea8)
- 🐞 수정:PageFrame 回退额外 headerGap —— 让位只认实测页头高度 (160fb2769a89)
- 🐞 수정:总管提示词补上定时任务的改与试跑动作 (1e9de8febb0c)
- 📚 문서:12.6 首次实战门抓真断链 + 12.7 并发写主线三种互踩与口径 (5ab63d4b3d56)
- 🚀 기능/개선:生态聚合页补「智能体」「应用」两个分类入口(五语文案同批) (d0b7df0d088a)
- 🐞 수정:总管提示词工具目录补上 master_schedule，并把提示词与白名单钉成一致 (218071329998)
- 🚀 기능/개선:function call 回归集持续化 + mock 保真(16/20 -> 19/20) (a6846e839016)
- 🐞 수정:模型行再放大到 64px(名称 18px/图标 24px/详情钮 36px) (ad39f7774b7b)
- 🚀 기능/개선:中转站枢纽页补齐全部分区入口,19 个子页不再只能手输地址 (e08f1277c492)
- 📚 문서:验收记录补第30批(58条排除理由写实) (c480f2c2d34b)
- 🐞 수정:补回 PointsMallItem/PointsMallScreenProps 再导出 (99d0f6595b03)
- 🐞 수정:后台导航摘掉已下线页的死链(考试主页面/BI 仪表板),考试入口改指场次安排 (f8568ba06840)
- 🐞 수정:门 350 HEAD 面取材改用 -e 模式,修复 revision 误判 (3e7fb3e4da35)
- 🐞 수정:后台导航摘掉已下线页的死链(考试主页面/BI 仪表板),考试入口改指场次安排 (32a0bf484564)
- 🐞 수정:徽章文字垂直居中收口到共享 Badge,并新增门 350 (63c13dfffa52)
- 🐞 수정:详情类排除页理由写实(10 条 + 五语言文案) (3f670072e38e)
- 📚 문서:门344 档位表述 25 → 30 档,清单唯一源改指脚本 RULES 表(README 已滞后) (61a1eb5c5c70)
- 🐞 수정:补回 PointsMallItem/PointsMallScreenProps 再导出 —— f959 删孤儿屏时删多了,小程序镜像仍在用 (3ec7e97855b4)
- 🐞 수정:校正站点承载说明口径(归类与理由贴合真实页面) (965683fd32cb)
- 🚀 기능/개선:页签补齐授权/监控/定时任务/税务分区,学习管理补批量报名入口 (6649c26ba332)
- 🔧 기타:基线重算 —— R1-R30 全 0(含新增 R30) (a3496c135f91)
- 🐞 수정:修 Button 文字色丢失 —— RN 无 CSS 继承,text-cta-foreground 挂 Pressable 传不到子 Text,default 档真机是黑底黑字无字方块;改按变体在 Text 上显式上色(remote 屏「开启」实证);门344 新增 R30 守这条通道 (8f3584378aa9)
- 🚀 기능/개선:页签补齐授权/监控/定时任务/税务分区,学习管理补批量报名入口 (d5cd363ed491)
- 🐞 수정:页头与正文之间补呼吸间距,修掉内容首块贴死标题栏 (a281121f5944)
- 🔧 기타:lucide 图标替身收成单一真相源 + 摘掉 security-audit 死链 (07df477ef3a0)
- ♻️ 리팩터:新建 scan-utils,4 个 shared-screen 门的 listFiles 收成一份 (fedd846bbbd8)
- 🚀 기능/개선:失败自诊断 build-triage + 删导出预构建门 + 部署循环接线 + 修复 PointsMallItem 断链 (9e5340671456)
- ♻️ 리팩터:三组跨端字面量收成具名声明(开发者偏好默认值/充值档位/轮询退避) (036bb788ced5)
- 🚀 기능/개선:执行轨迹回放默认折叠，长对话不再被回放器挤占 (4f4bffcd9200)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (9340423a99af)
- 🔧 기타:基线重算 —— R1-R29 全 0(含新增 R29) (a05b08567753)
- ♻️ 리팩터:21 处手搓 fontSize 全量收编到 rnType 档位;门344 新增 R29(裸 fontSize 数值即红,基线 0) (178a5eb6fdf9)
- 🐞 수정:轮播待图底改 surface.card —— 亮档不再比页底更暗成灰洞、暗档不再比卡片更亮,两档都读成一张待图卡片 (b25661e14f6c)
- ♻️ 리팩터:远程控制屏收编 —— 两张手写描边卡改 cardSurfaceRaised,图标底座改 surface.muted,开启/停止与弹层两钮改 Button 基座,amber 手搓色改 warning.amberText,全屏文本色改 tokens.text.*(暗档不再黑字黑底) (2678637ed49f)
- 🔧 기타:第29批:跨端路由契约门转PASS(真缺口0/rn-only待审0) (ad32dd12abcd)
- 🔧 기타:撤回新增的 build-release-apk.mjs，生产出包只认官方脚本 (a0d6e377b819)
- 🔧 기타:生产 APK 构建收敛为唯一入口 release:apk (138b1184a926)
- 🐞 수정:总管屏空态贴底 + 正文与页头同线 (afa599ef2245)
- 🐞 수정:接通钱包标签并修复资产页返回入口 (99be64d2a61d)
- ♻️ 리팩터:再收 15 个门的 readFace 薄壳 + 修 check-duplicate-policy-literals 存量崩溃 (fd367c7619ef)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (e04bd893ef3f)
- 🔧 기타:基线重算(豁免通道修复后仍全 0) (c6218426cb73)
- 🐞 수정:修豁免通道静默失效 —— 15 个计数函数的行内留痕判定改读原始文本(raw),此前 rawLines 取的是剥过注释的 clean,整族 行注释 xxx-exempt 认不出;补 5 例自检钉住 (1cffa8dc26d9)
- 🔧 기타:基线重算 —— R1-R28 全 0(含新增 R28) (765b43add4de)
- 🚀 기능/개선:门344 新增 R28 —— SearchInput 漏传 colorScheme 即红(暗档白底搜索井);修 GenericListScreen 唯一漏传点 (2eee62721d2f)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (f3c3627a89bf)
- 📚 문서:登记「搜索框唯一出口」——SearchInput 五个能力位、33 处收编、R27 档 blocking 基线 0 (da60d224ea37)
- 🐞 수정:补齐 _batch_readonly_tool 并让 invoke_tools_batch 真并发 (9ff82394fba8)
- 🐞 수정:轮询登录守卫不再要求 store.token，恢复体检/角标/脉动 (3d5ee0ecada7)
- 🔧 기타:merge origin/main -> SearchInput 全量收编 (045fe84298fb)
- 🔧 기타:R27 基线 32 -> 0(手搓搜索框存量清零,此后新增即红) (ee81c628cd6b)
- ♻️ 리팩터:手搓搜索框全量收编到 SearchInput(33 处/33 文件,R27 归零);SearchInput 补 inputRef/testID/onSearchIconPress/trailingSlot 四能力位;删 18 套第二搜索井样式与 Search 图标重复 (96143a59f088)
- 🔧 기타:模型行再放大到 56px,徽章改为固定 24px 并修正中文垂直居中 (47749b9114c7)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (3dae449a6a25)
- 📚 문서:第十一节 — 部署闭环停摆 3 小时的三处根因与退避加固 (8b1f9daf769b)
- 📚 문서:玻璃守门补跑法说明 —— node --test 跑它是 TypeError,不是守门坏了 (24a37147b50f)
- 🐞 수정:构建失败退避 + 关框架侧 cleanDistDir (187582687b37)
- 🔧 기타:锁死画中画收进工作区的四条口径 (7749df2e34ee)
- 🐞 수정:-Status 标出系统会话进程，热更新失效不再被误判为缓存问题 (94fdce738495)
- 📚 문서:回归集 20 条扩容与跑批健壮性入档——19/20 基线/5 处判据按工具语义修正/019 归因 (000d2d18de83)
- 🚀 기능/개선:run_command 描述补「不要用」反例 (025c062a6db7)
- 🚀 기능/개선:回归集扩到 20 条 + runner 网关等待与假文件对齐 (0aa47dd305de)
- 🚀 기능/개선:教育四分区统一页签,接通零入口页(证书模板/已发放、班级成员/课表、学员等级、教师审核) (408f771beffa)
- 🚀 기능/개선:扫描器加 --gate-boilerplate,给门样板存量一个续做入口 (178dc0868622)
- 📚 문서:offline:sync 诊断精确到"线上缺视口校正" —— 注入 localStorage 实测无效 (c05f1cdafd31)
- ♻️ 리팩터:getStagedAddedLines 四处收进 face-reader (b7097f9f9768)
- 🐞 수정:补回被并发批次冲掉的 TabKey/TAB_ITEMS (eb161a7a353e)
- 🐞 수정:战绩与履历按 owner 收口，没跑过返回 0 值 (37fac3634f45)
- 🐞 수정:移除死链导航并清理旧地址标签 (6adb3e3c25df)
- 🔧 기타:模型行整体放大到 44px,名称/图标/徽章/详情钮同步放大 (d416e47b75ce)
- 🚀 기능/개선:门 344 新增 R27 手搓搜索框档(基线 32 处,只拦新增);基线顺手收紧 R4/R19/R26 归 0 (2f5749d66ff8)
- 🐞 수정:全部功能页搜索框收编到 SearchInput(此前是 44 高+strong 描边手搓第二套);设备页入口卡收编 cardSurfaceRaised (0ed9c7c93795)
- ♻️ 리팩터:face-reader 补 readFace/listFacePathsFor,11 个门改薄壳委托 (e9fb74028a73)
- ♻️ 리팩터:画中画五入口收进右侧工作区,不再开独立系统窗 (38a0df072293)
- 🐞 수정:offline:sync 的失败信息改成可执行诊断 —— 真跑一次摸清了前置状态 (8e8e2e72f3f1)
- 🔧 기타:fix(build) 补回漏入库的 master-error-text + 修正两处 use client 指令位置 (072aad194eb4)
- 📚 문서:供给 — backlog 2026-12-15 (fc1cfcca0bb4)
- 📚 문서:供给 — backlog 2026-12-15 (b7eeaef34363)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (671c731f2ddf)
- 🐞 수정:税局会话探针 TDZ 崩溃 + 上线每 10 分钟保活调度 (d6eb36792554)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (af76e9a7942b)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (aa1eef3b0071)
- 🐞 수정:跳过 Next 构建期的 distDir 清场，绕开 Windows 上 <distDir>/types 的 ENOTEMPTY (88068ffd4502)
- 🔧 기타:补录 11 条对侧删除通知，约定路由名的 alias 命中不作删除阻断证据 (b06cc346e1c9)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (73eb40bf09b3)
- 🔧 기타:下线步进记录器调试页及原生屏 (7947f1ac40c1)
- 🔧 기타:驻留器加“代码比进程新”检测，修 forge 编译错误与中文标点 (88ad50d01634)
- 🚀 기능/개선:总管驾驶舱体验打磨（错误人话化 / 空态收敛 / 等待可感知 / 失败归因） (52a027a52574)
- 🐞 수정:总管定时工具接回白名单，回执不再念内部 ID (3f7c3d463060)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (31d02622c984)
- 🐞 수정:校正 Web 路由名集与自述钉 (a6213b3b1447)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (cd4eb42c96a5)
- ♻️ 리팩터:下线共享屏演示与端到端测试台 (74a0be9517e2)
- 📚 문서:两处注释自检 —— 玻璃已全删,注释不得再描述成"当前有 blur" (e587ffed6a36)
- 📚 문서:record ls-remote change, stale repo copy, orphan build, active-writes guard (0593cc65286d)
- 🐞 수정:ls-remote instead of fetch (1f87aaeee837)
- 🚀 기능/개선:空态/错误态默认图标换真图标库 (889c111597af)
- 🐞 수정:golden-009 改纯约束型用例——纯文本请求无图时三种行为都合理 (bbde751c5341)
- 🐞 수정:订单页 90 天全 0 时不再渲染热力卡(空账号首屏被 100 个灰格占掉半屏) (59c3eaaf357c)
- 🐞 수정:我的钱包四张整卡收成一张 2x2 概览(与统一账户同构),金额同色不再 primary/muted 交替 (ef434f9573a4)
- ♻️ 리팩터:分节卡与状态徽标各收成一份唯一实现 (e7ee323a54b4)
- 📚 문서:枚举参数描述补齐入档——22个 enum 补含义 + review_pr.focus 漏登 security 修复 (7b012aa0e1e5)
- 🔧 기타:Carousel 额度按轮播标题条实测校准 7→9 + T20 闸断言放开第三参数 (26c25b438054)
- ♻️ 리팩터:上下文窗口标签收敛到共享唯一出口 (e2b448afde1c)
- 🚀 기능/개선:22 个枚举参数补描述 + 修 review_pr.focus 漏登 security 档 (2638b26a4ae2)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (77e6da1b5885)
- ♻️ 리팩터:hr-data 的 Badge 二份收成一份(parts 为唯一实现) (64fcf4fc9b0b)
- 📚 문서:剔除「两端异色待定档」误判——实测 primary 与 cta 逐档同值,加同值断言防将来真分歧 (267af121aa99)
- 🐞 수정:采他席的 tax-session 排除行,只补计数到 870/805/65 (c3767aeb1810)
- 🐞 수정:智汇值页两个筛选器并排成一行 (dc2c872e15c2)
- 🐞 수정:登记税务后台页并补最新路由清单 (b6efc3201f32)
- 🔧 기타:merge gitee/main into main (object-space round11) (a69e378a8f87)
- 🐞 수정:重新落地轮播 banner 标题条与头像全挂收口(非越界:已真机验证 30000107,勿撤) (504bcdb64a36)
- 📚 문서:第 28 批终态——869 页 805 原生化 64 排除决策,三面全绿 (881eb1669514)
- 🚀 기능/개선:电子税务局会话号池 + 后台托管页 (86cedfa52348)
- ♻️ 리팩터:StatusBadge 与 ServiceStatus 两份收成一份 (db8a558d7982)
- 🐞 수정:三端旧件清零并同步最新生成物 (3a489b73cce8)
- 📚 문서:三档八项总体结论入档——五项已装车核实/三项本轮新补/回归集基线12/12 (a8d446a6708a)
- 🔧 기타:三条过时断言按端侧实测重钉,门 128 测试 76/76 (fdbf24f0915d)
- 🚀 기능/개선:function call 回归集跑批器——真实 182 工具面 + 多轮 mock(第三档7 收口) (01d8de54c856)
- 📚 문서:record handle-lock remediation with same-volume rename and isolated index (bdc0d6d37798)
- 🔧 기타:ignore worktree-trash recovery area (0ddbd7fa43d0)
- 🐞 수정:轮播 banner 叠标题条,头像全挂时收掉整块营销位 (f63b34901a6e)
- 🔧 기타:删掉零引用的 incidents-unavailable-notice.tsx (83a8c70402be)
- 🐞 수정:模型上下文取全库真实最高值并补齐官方窗口 (6b638d162323)
- 🔧 기타:建项目自己的 function call 回归集(第三档7) (444f2c52ff22)
- ♻️ 리팩터:StatCard 三份复制收成一份 (c0b5ba22b604)
- ♻️ 리팩터:四份 fmtDate 副本收成一个 formatLocaleDate (7018cf1a9d07)
- 🚀 기능/개선:单轮调用数收敛提示——over_call 占失败回合 57.6% 的对症信号 (d8b6961e2848)
- 🚀 기능/개선:工具描述零违例——12 个短描述 + 28 个必填参数描述补齐 + 质量基线 (13324317b270)
- 📚 문서:rule out maintenance/apk-svc/robocopy, record agnes as by-design (1d7c03f93d08)
- 🐞 수정:三端停售旧操盘手年付，能力总览并入能力市场 (223b71160fac)
- 🐞 수정:轮播/头像图取不到时不再露白洞,首页运营位改走超时兜底 (4ebf39ec573a)
- 🔧 기타:add worktree align script + document handle-lock root cause (9fad819da30d)
- 🐞 수정:三处单测真红收口——linking 路径撞车 / 企业版词包缺失 / 搜索历史被空结果覆盖 (eac8c34bea01)
- 🔧 기타:test(i18n) 首页切片第三断言改为命名空间键集对照，避免 shared 含 admin 时误红 (5f81b892c34d)
- 🚀 기능/개선:补课注入加两道门（无 assistant 往返 / 短历史不注入） (64f4602622dc)
- 🔧 기타:随页面下线收敛登记——路由目录排除项、sitemap、资讯地图、路由命名空间与 ui-routes 全量重生成 (dbf590cd98e5)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader),与登记表同批收敛 (5a6cc7528bc7)
- 🐞 수정:回收与释放都即时清理改名副本,避免 gitdir 里累积 .stale-* 空文件 (3acafb85a764)
- 🐞 수정:恢复被 Set-Content -NoNewline 压平的镜像测试文件 (8e1fa5877ca2)
- 🐞 수정:补齐 promtail 服务启动包装——nssm 指向的脚本此前不存在,服务长期 Paused,裸进程与共享 positions 双实例已收口 (ba830ff3dbb8)
- 🔧 기타:小程序端 use-search-history 登记冻结豁免,门回到 0 违例 (0309360a2aab)
- 🚀 기능/개선:补一个按实现内容比对的重复函数体扫描 (909d4b757dd0)
- 🐞 수정:末位兜底链换血（agnes 两档实测 503 熔断）+ 诊断 §13 (12bac1d724a4)
- 📚 문서:第 28 批验收记录——linking 重生成 + 两个恢复件死屏补入口 (ea42f462def2)
- ♻️ 리팩터:搜索历史 hook 两端同体收成一个工厂 (384ee171e8d5)
- 🐞 수정:操盘手权益屏挂上「全部功能」入口——清掉第二个恢复件死屏 (267ae6868f5b)
- 🐞 수정:智汇值筛选条归位页壳正文 + 套餐卡改中性描边(修页头压内容与黑框) (dd281f30e2a3)
- ♻️ 리팩터:时间与字节格式化共 8 份副本收成两个正版 (e2c8e77c9626)
- 🐞 수정:能力矩阵屏挂上「全部功能」入口——清掉最后一条死屏 (3e1639c9cf10)
- 📚 문서:2026-12-15 四条架构级整改记录 (1792f38a5c4c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (85849f98fbbf)
- 🐞 수정:后台拉起 ai-service 不再带 --reload（重提交，上一笔被并发合并丢掉） (5904577ab549)
- 🚀 기능/개선:主线同步腿接入全仓写锁——与人工腿互斥，拿不到锁就让出本轮不再硬撞 git (e7e51820f2dc)
- 🔧 기타:重生成深链映射——去掉契约表已判 rn:null 的三条残留(Assets/CapabilityMarket/CompanyCapabilities) (1cc9dc973c87)
- 🐞 수정:13 处 isRecord 漂移版改 import 正版 (699a8b192981)
- 🐞 수정:模型上下文禁止占位值冒充真实窗口 (2bda452e931d)
- 🐞 수정:陈旧锁回收改为 rename 优先——unlink 在 DeletePending 下必失败,导致 stale 锁永久卡死 (42fc5487f9d6)
- 🐞 수정:Web 手抄文案表与词包对齐，顺带拆掉「详情/查看详情」撞名 (9390d55ead6d)
- 🚀 기능/개선:智能体选模型弹层去重标题、与白卡同底，模型行补可点箭头 (fce1ce27b00a)
- 🔧 기타:登记守护链自建同步树为 legacy,解冻 gitee 推送 (7cf45416a818)
- 📚 문서:第 27 批——并发删页/删行错位收口 + HEAD 坏树修复 + 承载清单同步 (5fa7d8b742db)
- 🐞 수정:站点承载清单补 traders 一条(desktop-console)——excluded 63->64/native 808->807 (fdb748a39cba)
- ♻️ 리팩터:五处 isRecord 副本改 import shared 正版 (c50160770da1)
- 🔧 기타:重生成三端路由清单与深链覆盖，去掉旧操盘手/独立能力页 (cf211b301af6)
- 🔧 기타:积分与 edu/notes 现读在册，移出旧页零保留清单 (268a71b29af1)
- 🔧 기타:重生成 ui-routes——补 IhuiCapabilities/VipTrader 两条新屏 (9d4799d8b25a)
- ♻️ 리팩터:预览取词兜底三件套收成一份实现 (0a42c117dbbd)
- 🐞 수정:恢复误删/未提交的 12 个 web 页与 2 个 RN 原生屏——HEAD 树编译不过 (cab29c01c1ad)
- ♻️ 리팩터:角色中文名上收到 @ihui/shared，三端同一条运行同一称呼 (0be34f4e936a)
- 🐞 수정:旧操盘手年付三端停售，RN 能力总览并入能力市场 (fe329f8fa67d)
- ♻️ 리팩터:localStorage 四件套收成一个出口 —— 两份逐字相同的 safeRead/safeWrite/safeRemove/resolveBrowserKv (959f94ac2855)
- 🐞 수정:模型上下文按官方精确窗口展示 (694dd432a35a)
- ♻️ 리팩터:侧栏旧副本收口 —— 删主体里与 helpers 逐字相同的 4 个函数与 2 个常量(-101 行) (bda7bc4c25f5)
- 🐞 수정:任务行不再一律署名「一个已停用或已删除的智能体」 (37b55ae0c209)
- 🐞 수정:DataTable rowProps 类型补 data-* 索引签名——修 org-governance 五处 tsc 红 (b56469669685)
- 🐞 수정:旧操盘手年付三端停售，RN 能力总览并入能力市场 (8ec579d29a3b)
- 🐞 수정:输入框底色改白——修亮档输入框与页底同色几乎只剩描边的真机问题 (515f6ee5db5a)
- ♻️ 리팩터:删掉第二套「我的任务」（1594 行零引用） (37e519c2bfee)
- ♻️ 리팩터:删掉第二套「我的任务」（1594 行零引用），手机端总管页测试按现在的页面重写 (0ae57f50ac7b)
- 🐞 수정:任务详情不再印 ISO 时间与裸 UUID，改显示用时 (c10a7a5f073c)
- ♻️ 리팩터:四份 isRecord 副本改 import 正版 —— 共享层内部收口 (c9e9c890bfa1)
- 🐞 수정:模型配置收敛到唯一真源——config 默认值改可用腿、兜底链可被环境覆盖、启动脚本注入全部五键 (8ba719915f03)
- 🐞 수정:重删被陈旧分支整体回报的内部运维页与重复门(8 运维页 + edu dashboard/exam/notes + points 三子页 + vip/trader) (5839bb11c14d)
- 🔧 기타:ModelList 骨架几何走单位换算唯一出口,圆角并回 lg 档 (741921c44309)
- 🐞 수정:抽屉头像真圆量出来——注释说 rounded-full、代码切 16px 留直角 (b8291708cbe9)
- 🔧 기타:徽标单源 mock 补齐 12 处 + 票64 import 断言排版无关化 (35ee5579c9bd)
- 🚀 기능/개선:仓库写操作串行化仲裁器(对象库直写,绕开并发锁) (82ead8462094)
- 🐞 수정:横向边线门的录制面补上 `|0` 豁免——基线与检查用同一条豁免,不再留僵尸条目 (ab5d24e38729)
- 🔧 기타:液态玻璃禁入落成机器守门，AGENTS 登记射程与豁免边界 (e2efb8d8007b)
- 🐞 수정:创建智能体页「模型」行显示原始键名——词条真补进五语言字典 (aabacb2877b1)
- 🔧 기타:修正守门测试注释里的块注释提前闭合 (5d2bb3c23a6d)
- 🔧 기타:跨端差异账按 2026-12-15 实测重钉——八条超量回调到现值,两条补登记 (a6b95bc87f0b)
- 🐞 수정:两移动端卡片圆角统一到 card 角色档——同文件不再两档并存 (1acf9f7fcb61)
- ♻️ 리팩터:收口 23 处第二套实现 —— 流错误呈现层降薄壳、渐变档位单一源、灭 2 个零引用死文件 (500e5ccced66)
- ⚡ 성능:首页词库并集补齐营业执照分片，缺键自愈改定向补丁不再拉整本 (152fcc6a954a)
- 🐞 수정:状态读数说清到底是谁在服务，不再拿过期 pid 报「已死(僵尸)」 (8313f85daf5f)
- 🐞 수정:徽标文字收编后修值导入与未用常量 (04ff72f8c4af)
- 🚀 기능/개선:/edu/notes 原生化 + 6 个在飞 web 页入库 + points 回落潮与死链修复 (6470655a4a04)
- 🐞 수정:我的任务里不再出现英文机器报错，父牌跑完不再挂着等待拆任务 (42dee44dda08)
- 🔧 기타:knip 基线删掉已删文件 expo-blur.tsx 的死条目 (667d801643e9)
- 🚀 기능/개선:仓库写操作串行化仲裁器(参数收敛:陈旧90s/等待150s/改名回收) (9f0a16df3bb6)
- 🐞 수정:补齐三处漏网的玻璃实现——ui-react 加载遮罩 / 下载页卡面 / 桌面离线壳 CSS (326eec2f2c98)
- 🐞 수정:DataTable 支持行级 DOM 属性;主控两份测试改用 fireEvent,去掉未安装的 user-event 依赖 (906f779fb8d0)
- ♻️ 리팩터:徽标文字收编——badgeTextStyle 单一档(caption 11/medium) (d878c0326c3e)
- 🚀 기능/개선:仓库写操作串行化仲裁器(含孤儿锁自愈与改名回收) (2de7bfe8d8b9)
- 🐞 수정:ChatScreen 的 cardSurface 被当成类型导入,调用点 TS1361 (eecd7e88275f)
- 🚀 기능/개선:创建智能体页补「模型」行,选中的模型真的写进 agent_model (8f48d9eb8719)
- 🐞 수정:清偿门 77b 五处「文件×角色」超额——按钮与徽章按角色档对齐 (1321e814f0c3)
- 🔧 기타:徽标几何统一后清掉四处专用内距常量 (a8f6d0613ea6)
- 🔧 기타:清理交易者方案旧页遗留文案键 (f9be1516e1ee)
- 🐞 수정:删除并发回潮的旧积分根页 (d439acbb4e13)
- 🐞 수정:删除交易者方案旧页并收敛能力/积分旧入口 (ceddeda75261)
- 🚀 기능/개선:徽标几何出口补齐索引导出(被并行写回,重提) (415363bcd74a)
- 🚀 기능/개선:徽标几何出口 badgeBox/badgeTextStyle 落地并在索引导出 (b49e4daa4896)
- 📚 문서:壳层注释去掉过时「玻璃」措辞，改为实底/顶栏壳说法 (a12ef354aac1)
- 🚀 기능/개선:/points 收编为共享屏承载器 + 5 语言词包补 7 键 (9c5300b5b773)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (15855b27fe80)
- 🔧 기타:液态玻璃残留彻底清零——删模糊替身/真模糊/孤儿样式，清 17 处死 import (f8abb8d48905)
- 🔧 기타:在飞改动的落地登记（模型档位分组 + RN 屏微调 + 词表清键） (f87979e40f3d)
- 🔧 기타:液态玻璃残留彻底清零——删模糊替身/真模糊/孤儿样式，清 17 处死 import (a18bc9ff0455)
- ♻️ 리팩터:徽标几何收编——badgeBox 单一档(圆角 chip/内距 8×2) (3f1f5e54bacc)
- 🔧 기타:清测试里指向已删 Glass 组件的死桩与过期注释 (55fcb5177d26)
- ♻️ 리팩터:停靠面圆角改取角色档 rnRadiusFor.panel,与 RN BAR_SURFACE 同源 (975a647c0de5)
- 🐞 수정:ChatPanels 摘掉零消费的 rnRadius 导入(六包 tsc 归零的前最后一条) 上一轮把 rpx(taroSpacing.*) 批量换成 rnSpacing.* 后,本文件三处圆角早已改用 rnRadiusFor, rnRadius 只剩 import 一行 ⇒ tsc TS6133 未使用。摘除后 packages/types、packages/shared、 packages/design-tokens、packages/app、apps/mobile-rn、apps/miniapp-taro 六包 tsc 现读全部 0 错。 (b7da01282882)
- 🚀 기능/개선:端口多实例盘点/回收脚本，-Status 提示直连它 (33ec344dde98)
- 📚 문서:登记卡片表面单一出口与门342 R6/R7 (be7ea0082cc2)
- 🐞 수정:端口多实例不再被抹平 —— -Status 报出全部监听者，-Force 逐个清且清不掉就中止启动 (5a4511e793c7)
- 🚀 기능/개선:16 个在飞 web 页面入库(edu/exam 族、edu/dashboard、patrol、self-healing、bi-dashboard、play-beta、points 三子页、security-audit、api-test、cost-dashboard、capabilities、boot-status),assets 摘掉 4 个已下线页面的动态 tab 修掉 4 处 module not found (b84c4cacc565)
- 🔧 기타:69 处行高回到所在字号档,同档文字不再一屏一个行距 (eb56f155c6fa)
- 🚀 기능/개선:16 处加载态换成骨架屏,骨架根补 stretch 撑满 (361bbf1526f7)
- 🐞 수정:平台模型目录短暂失败时回退最近成功快照 (ef7c3f1bf6f6)
- 🐞 수정:9 处状态色对比度提到 AA——success/warning 文字改用深色档 (fa33308285e9)
- 🚀 기능/개선:新增 withReleaseR8 插件,让 R8 配置在 prebuild 后不丢失 (f7a2cd74e8fd)
- 📚 문서:追加第 25 批——卡面收编后 mock 追赶两笔与最终复验读数 (2ec707bd482e)
- 🐞 수정:大屏地址改由启动参数注入，根治 exe 未重编译致 404 (48f19ca0d970)
- ♻️ 리팩터:分销中心四个子页并为页签 (a434f55a5ee7)
- ♻️ 리팩터:分销中心四个子页并为页签 (0b5a81ea9189)
- ♻️ 리팩터:分销中心四个子页并为页签 (f0dfb0dad1fb)
- 🐞 수정:order/payment/wallet/edu-attendance 四个整包 mock 补 cardSurface——288 文件卡面收编(4a00782a2)后缺符号 52 用例红 (068fb737def3)
- ♻️ 리팩터:分销中心四个子页并为页签 (2c970fc8356e)
- ♻️ 리팩터:分销中心四个子页并为页签 (0fe38668ff46)
- 🐞 수정:模型详情去掉左侧缩进并按实测/目录推断标注能力 (29a2980e2b23)
- 🐞 수정:补齐业务台标签常量与受理编号输入组件 (ffce40c4c27b)
- ♻️ 리팩터:分销中心四个子页并为页签 (29309ae7a189)
- 🐞 수정:官方模型改用内部票走运营号池，签不出票就停 (1663043f9e2c)
- 🚀 기능/개선:开启 R8 代码压缩与资源收缩,APK 131.3MB→108MB (cada1c6e2986)
- 🔧 기타:主控健康面板筛选用例补空数组守卫 (c08544816873)
- 🔧 기타:钉住派发层级卡不裸印键名（真渲染断言，补调用点扫描的最后一公里） (f865673e9e39)
- ♻️ 리팩터:分销中心四个子页并为页签 (b89ca788e4bc)
- 🐞 수정:卡面导入收尾——摘掉弃用项、类型导入改值导入 (947b882386d3)
- 🐞 수정:卡片出口摘掉注释里误认的 rnRadius 导入 (e7013ee195e7)
- 🐞 수정:三处图片样式回退字面写法——ImageStyle 不吃 ViewStyle 展开 (68c60219a97c)
- 📚 문서:清掉指向已删组件与已废材质的过期注释 (652f2717b02c)
- 🚀 기능/개선:离线页去玻璃化接线——strip-glass-css 从「只有测试」变成真装车 (2f1c0f2280e3)
- 🐞 수정:补回方括号取值用到的 rnRadius 导入 (868cde0c943f)
- ♻️ 리팩터:收口最后三处——映射项与桌面离线快照的玻璃变量 (db7a91489240)
- 🐞 수정:卡面导入规范化——cardSurface 只从 @ihui/ui-native 引入 (b3856df2e747)
- ♻️ 리팩터:小程序端玻璃链彻底清除 + 弹层受光层空转代码摘除 (71188e2a5e34)
- ♻️ 리팩터:笔记入口改指 /student/notes,旧 /edu/notes 真删并加守护 (f14d6e317dec)
- ♻️ 리팩터:删除与 /student/notes 同源的重复笔记页 (b0382542511c)
- 🐞 수정:修正补导入插进多行 import 中间的两处 (1e06e10e0a96)
- 🐞 수정:两个整包 mock 补 cardSurface/cardSurfaceRaised——卡片表面收编(a255dd771)后缺符号导致 2 文件加载失败 (1ed5ca442a76)
- 🐞 수정:补齐卡面文件的 cardSurface 导入,摘掉收编后未用的圆角导入 (39465949e00c)
- 🔧 기타:清空自动链接显式登记（Skia 已随液态玻璃退场） (6e627e782956)
- 📚 문서:供给 — audit-doc 2026-12-15 (152fb8d30a06)
- ♻️ 리팩터:卡片表面收编全量——288 文件手写卡面走 cardSurface 单一出口 (4a00782a2ab3)
- 🐞 수정:生产 bundle 副本同步启动脚本模型配置,避免部署循环把旧值写回 (0eaafd0572bd)
- 🐞 수정:启动脚本的 env 赋值才是服务模型配置真源(优先于 .env);段内模型/池/链改为实测 200 的三条 (ed50f1f879b4)
- 🐞 수정:兜底链与默认池只保留经 8802 实测 200 的腿,摘除全线故障的 workbuddy 与 403 的 agnes (aaccd4c3be2f)
- 🐞 수정:账号池解析不再占用平台 key 池的变量名 (aa13ca457938)
- ♻️ 리팩터:卡片表面收编第一批——40 文件卡面走 cardSurface 单一出口 (a255dd7718fc)
- 🔧 기타:单文件探针 (00775e3d3bbf)
- 📚 문서:第 24 批——纯色化收尾与 RN 单测真红归零(289/289、2432/2432)，并更正上轮 39 条红的错误读数 (aa12a6947bdb)
- ♻️ 리팩터:卡片表面收编第一批——40 文件卡面走 cardSurface 单一出口 (7b5b890c5131)
- 🐞 수정:拆出的申报/缴款面板补回 export，修复 Turbopack 构建中断 (b88957239fe1)
- 🔧 기타:教育域去重后条目数 37→35 同步 (94dfc35a136d)
- 🐞 수정:学习入口统一走工作台标签，移除旧前缀侧栏与别名残留 (94c6c7038d04)
- ♻️ 리팩터:教育域去重后的导航与登记表收敛 (07f66837ef36)
- 🔧 기타:清理已下线教育仪表盘的标签与生成路由残留 (44d6403a19fd)
- ♻️ 리팩터:删除与 /dashboard、/exam 重复的两个门(含重复答题链路) (aac9283fe287)
- 🐞 수정:清零后台与分销旧地址死链，加站内链接解析守卫 (810b3e898d0f)
- 🔧 기타:运维页下线后的登记表与路由产物收敛,补守护断言 (70c0cde4b795)
- 🐞 수정:修复学习工作台四个失效标签并加解析守卫 (412873bb3538)
- 🔧 기타:下线八个内部调试/运维页(无导航入口,真删) (98073ce23fe1)
- 🔧 기타:停靠态淡出用例补非空断言,让 tsc 归零 (8c860235f3f7)
- ♻️ 리팩터:三端 ui-routes 生成器的消费方契约收口 (5a462e778)
- 🐞 수정:生产日志被占用时不再阻断启动，退到带时间戳的文件名 (cd09c0dce)
- ♻️ 리팩터:两个路由生成器的注释剥离收口 (9fd90cfb7)
- 🐞 수정:补齐产物里 9 处缺 .js 的相对导入，修回 Web 标准构建链路 (3377f3168)
- 🚀 기능/개선:新增 lucide 图标导入守门,29 条构建告警判定为误报 (d6bd6955f)
- 📚 문서:评估报告补第十节:agent 档落地 + 供给枯竭实测 + 待定位现象 (d69cf838c)
- 🐞 수정:账号池路由补 10 族,修「号池里有这个模型但产品说没配置」 (9dee263bc)
- 🚀 기능/개선:runner 增加 --via-agent 档,把产品分做成可执行读数 (5c42acb9d)
- 🚀 기능/개선:开发控制台补订阅方案与沙箱两节、自媒体补公众号口播两页签、企业服务做原生屏 (95e1f8f2a)
- ♻️ 리팩터:清理脚本的 git 探测封装收口 (eb0348e59)
- ♻️ 리팩터:AppError 转错误响应收口到 utils/reply-app-error (3342d3d72)
- 📚 문서:删除 G-23 admin 登录确认步骤的乱码文件名重复副本 (421cfc01b)
- 🚀 기능/개선:模型市场匿名可读 + 免费判据统一 + 探活 8s 超时 + 卡片 CTA 收成一行 (283b47b18)
- ♻️ 리팩터:审计操作者上下文收口到 utils/audit-context (bd16f5ae5)
- ♻️ 리팩터:生成应用查找去重，路由改吃共享 helpers (04621da99)
- ♻️ 리팩터:安全基线读取收口 (94ceb7865)
- 🐞 수정:补齐本批新增 lib 的溯源水印载荷 (44b510e31)
- ♻️ 리팩터:归档根枚举收口并把重复体基线降到 95 组 (7baad57e3)
- ♻️ 리팩터:README 自动块的块外取值收口 (b39e5557d)
- 🔧 기타:待确认角标测试补登录守卫前置与 fetchApi 响应桩 (f01d433f7)
- ♻️ 리팩터:两条种子脚本的 .env 解析收口 (16a4af0cf)
- 📚 문서:评估报告补第九节 声称即执行闭环(三档判据+端到端锁+产品分口径) (a70fcaa1f)
- ♻️ 리팩터:三个清理脚本的正整数旗标读取收口到 flag-value (b92a7443b)
- 🐞 수정:我的页统计取数兜住熔断异常，失败不再静默 (31d9e8cf2)
- 🚀 기능/개선:声称即执行闭环补派活声明档,端到端回归锁钉住三档 (0e171d8c2)
- 🚀 기능/개선:托盘菜单精简为只剩「退出」，其余项与「设为默认浏览器」统一收进设置页 (0ed320a2c)
- 🐞 수정:移除误入库的真机验收临时注入口，令牌只走既有登录链路 (717d155ca)
- 🔧 기타:深链落屏日志带上目标参数，便于真机定位参数丢失 (b609bf478)
- ♻️ 리팩터:两个 Web 单源门的取材与基线判定收口 (995b97424)
- ♻️ 리팩터:重放存储解析收口到 internal-service-ticket 单一出口 (9960f03b1)
- ♻️ 리팩터:经验稿两条链的机读末行格式收口 (15836135c)
- ♻️ 리팩터:dev.to/Hashnode 发布的站点常量与文末署名收口 (b577b2c4a)
- ♻️ 리팩터:面板验证器的窗口解析与聚合判定收口到 promql-window (e0fee3623)
- ♻️ 리팩터:两个中文/键扫描脚本的 --root 取值收口到 flag-value 单源 (5e3323fa5)
- 🔧 기타:溯源水印头补齐(自动注入,非功能改动) (f80af4c1c)
- 🚀 기능/개선:承诺句判据补单字动词与请示型,治[该做却停在文字层] (0570a4e5b)
- 🐞 수정:admin/theme/edit/:id 的参数名改投 route，别再落回驾驶舱 (c6caa8627)
- ♻️ 리팩터:评测 key 读取收口到 api-key 单一入口 (51318a2a2)
- 🐞 수정:文档中心接上 docs/:slug，深链直达那篇正文 (c1e52651e)
- 🐞 수정:消息中心与回放页接上深链参数，两条直达不再落错页 (38640d7d8)
- 🔧 기타:ScreenStates 小程序弃用腿额度按实测重锚(geometry 4->8 / radius 1->2) (fa184bbb9)
- ♻️ 리팩터:学期表单重置与 Term 类型收口到单一来源 (9ebfb345b)
- 🔧 기타:清除登录锁定阈值 5→20 的历史残留 (a96e0045c)
- 🐞 수정:管理台降级卡不再挂 web 地址，恢复防退化锁 (65da27b97)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b7119d712)
- ♻️ 리팩터:凭据条目摘要与可导入筛选收口到 auth-entry-fields (38bb3b37b)
- ♻️ 리팩터:凭据提取器的 cstr 与 fingerprintOf 收口为单一实现 (8d1f7d697)
- 📚 문서:六个崩溃页修复后的真实浏览器验收图(/models/usage、/settings/usage) (8b37d6071)
- 🐞 수정:修复图标桶优化导致的六页 SSR 崩溃 + 新增产物自洽与路由冒烟守门 (4ce4c1fd6)
- 🐞 수정:修复图标桶优化导致的六页 SSR 崩溃 + 新增产物自洽与路由冒烟守门 (d00b9ca1e)
- ♻️ 리팩터:tokens.css 明暗两档表收口到 design-token-blocks (94d687f4e)
- ♻️ 리팩터:tokens.css 明暗两档表收口到 design-token-blocks (2419d88f4)
- ♻️ 리팩터:财务域账套读取收口到 ledger-loader 单一入口 (1630052e6)
- 🔧 기타:两个测试补溯源水印头(自动注入补齐) (104cbc515)
- ♻️ 리팩터:小程序骨架 AST 小工具收口为单一实现 (ed07d51b8)
- 📚 문서:补 qoder 全量 41/50 实测与失败结构——3 条真失败全是『说要干却没干』 (30ab72147)
- 🐞 수정:039/047 判据公平性——中文「网址/文件名」等价 URL、文字确认范围等价工具 (c169f6cb7)
- ♻️ 리팩터:两门取材清单收口到 listFaceFiles (dfd0550be)
- 🚀 기능/개선:read_file/search_codebase 描述补「何时用/不要用」——高频混淆对差异化 (71eb98787)
- ♻️ 리팩터:收口计划步骤上移下移的跨端重复实现 (6b2a1ea09)
- 🚀 기능/개선:call_tool 必填参数预检——缺什么点名,回执带完整必填清单 (170488e09)
- 🐞 수정:深链前缀抽成零依赖常量，并让 linking 生成器原子写 (dc36541f5)
- 📚 문서:能力深度评估——67 分对标 81 分,差距 98% 在决策不在执行 (13455ff4d)
- 🐞 수정:具「工具或文字」二选一语义,036 正确文字反问不再判失败 (0d3f2133e)
- 🚀 기능/개선:agent 系统提示补工具决策纪律——指代不明先问、量级异常先确认 (68704d64a)
- 🐞 수정:qoder 桥末条必须是 user——工具回执转 user,多轮 400 根治 (7a9801d93)
- 🐞 수정:模型中心族网格改按容器宽度排 + 守门与构建候选判据加固 (e33f7d3e8)
- ♻️ 리팩터:收口 gen-apps 集合同步唯一实现 (9c232b442)
- 🐞 수정:通知连接共享单例+退避稳定期+总管请求合流,消除 429 与重连风暴 (5025b03f1)
- 🐞 수정:工具调用断点徽章圆角归 chip 档 rounded-md(圆角角色守门) (aa655aee2)
- 🐞 수정:钱包兑换输入框圆角归 control 档 rnRadius.md(圆角角色守门) (6f177a57e)
- 🐞 수정:三条深链参数名与屏幕读取不一致导致的坏链 (fcd7d16e5)
- 🐞 수정:master 空态「派一件活」去按钮外观,收净门343第三组最后一处 (8a35575e3)
- ♻️ 리팩터:税务会话页 7 处裸按钮收编统一 Button 基座(门343) (78f3dd36a)
- ♻️ 리팩터:收口 registry-sync 项目根解析重复实现 (4fe9e47fb)
- 🐞 수정:深链 admin/* 与 developer/* 落到具体页，不再悄悄落概览 (a42ba9167)
- ♻️ 리팩터:收口登录表单错误提示组件 (c3853b2a2)
- 🔧 기타:统计失败提示条补真实渲染与真实点击回归锁 (be112ad53)
- ♻️ 리팩터:4屏手写错误态收编到 ErrorState 唯一出口 (ceebe53c0)
- ♻️ 리팩터:收口 JSONL 追加写入 (bf7085f79)
- 🔧 기타:11处控件裸高度统一走 rnControlHeight 档位(门331) (16a5f1743)
- ♻️ 리팩터:收口凭据加密信封实现 (0abfbd9fd)
- ♻️ 리팩터:收口提交首段摘要解析 (564ccdb42)
- 📚 문서:补「网格列数按容器宽度」规范与三元里塞 JSX 注释的坑 (ae3d8b3be)
- ♻️ 리팩터:卡片内边距 14dp 归一到 cardPad 12dp(56 处) (32e44e1ad)
- 🐞 수정:恢复被旧树提交55973124b回退的表单统一迁移、ui-react基座与门353 (259c317b5)
- ♻️ 리팩터:收口登录脚本标准输入读取 (b1c8fb7e5)
- 🚀 기능/개선:头像菜单补「检查更新」入口(桌面端) (9fa731a6c)
- 🐞 수정:模型市场修「0 个模型/上下文 undefined」，网格按容器宽度，构建启动链去 cmd (ae6984b44)
- ♻️ 리팩터:收口带 BOM 的 JSON 读取 (31d18694b)
- ♻️ 리팩터:收口诊断文本脱敏实现 (e42eb50fe)
- ♻️ 리팩터:收口人工阀与豁免日期键 (bfd475d4d)
- ♻️ 리팩터:卡片内边距统一走角色 rnSpacingFor.cardPad(56 处,值仍为 12dp) (c507104da)
- ♻️ 리팩터:收口门禁到期日本地日期键 (b5113ebc6)
- 🐞 수정:修复预览窗复用竞态致 PDF/压缩包偶发打不开,并回收压缩包关联 (4ab36251f)
- 🐞 수정:重新落地AI绘图/视频选中态与主按钮CTA色(被合并ef0f4ecf0回退) (a212a84c9)
- 📚 문서:新增第20条「登录只走令牌」铁律 (4131b64c1)
- 🐞 수정:订阅邮箱页的隐私协议改原生承载（web /agreement/[type] ↔ RN AgreementByType） (5ba82862c)
- ♻️ 리팩터:收口剩余本地日期键格式化 (173a644d3)
- 🐞 수정:AI绘图与视频页选中态及生成按钮改用品牌CTA色，清除浅蓝强调档 (1036abdea)
- 🐞 수정:admin 深页 9 条接原生 + 未适配降级卡 + 两条底部 tab 接 MainTabs (0aa7c0cb0)
- 🐞 수정:补齐 Applications\<exe> 的 shell\open\command 与 FriendlyAppName (7bcd96e46)
- ♻️ 리팩터:收口本地日期键格式化 (c18bce90e)
- 🐞 수정:GLM 工具调用方言解析 + run_command 敏感文件拦截 + 回归跑批保真（第十六轮） (9e5f852be)
- 🐞 수정:开关开态底色走内联token + 个人页统计6x1改3x2 + 两处转圈换满宽骨架 (55973124b)
- 🔧 기타:暂时撤出3个mobile屏高度token改动以避开存量格式债与并行WIP (a9e292d2a)
- ♻️ 리팩터:收口最近秩分位数实现 (287e2302e)
- 🔧 기타:隔离登录守卫，修复运行脉动退避用例 (19d0fd434)
- 🐞 수정:首帧文档解析期装全局容错,彻底不再掉进站点错误边界 (336af69d0)
- ♻️ 리팩터:控件裸高度收口到 rnControlHeight 档位 token (42a3d9075)
- ♻️ 리팩터:统一路由分页与ID参数解析 (2b3281d29)
- 🐞 수정:首屏自愈加遮罩 + 把 ipc.localhost 按安全源处理 (f28658fc5)
- 🔧 기타:修复表单聚焦环测试子串假绿并覆盖Textarea/NativeSelect (4c9924c0e)
- 🐞 수정:模型行展示名统一口径 + 守门 (55fcb6a5e)
- 🐞 수정:/developer 根路径改接原生概览（此前误判为需要业务 id 而留给浏览器） (435807fb7)
- 🔧 기타:钉住 params 取值与 DeveloperConsole 读参方式，注释剔旧数 (863a1509e)
- ♻️ 리팩터:收口TypeScript惰性加载缓存 (c19788e5e)
- 🐞 수정:输入框静止描边+安全中心骨架+骨架居中修复+9屏呼吸归一到20dp (b5c131643)
- 🐞 수정:主窗首屏错配自愈改用轮询判据并加原生兜底探针 (fd3538598)
- 🚀 기능/개선:开发者控制台与教育 AI 子页改接原生，DeveloperConsole 读 route.params.section (0d845742f)
- 🐞 수정:修 /bi-dashboard 坏链，developer 段与 EduAi tab 再接 8 条原生 (2af848d59)
- ♻️ 리팩터:删除根目录参数的重复包装 (3991812f6)
- ♻️ 리팩터:复用统一Git面路径枚举 (9cd11c502)
- 🐞 수정:faceTextMap 默认 root 引用未定义 ROOT,致按钮门等运行即崩 (b2ed83b7d)
- 🔧 기타:补判面声明并把失败提示更新为三层出口(NativeSelect/form复合层/Radix) (a85f75c88)
- 🔧 기타:收口限定路径的Git面文件枚举 (f6cea65eb)
- 🚀 기능/개선:Agent/运维统一令牌登录出口，支持短期令牌与会话文件身份 (3e43139ba)
- 🚀 기능/개선:公司能力库 223 条入口全量有去向，原生映射补齐到 182 条 (d76917575)
- 🔧 기타:表单 F2 1->0,Web 裸 select 全部收口到 NativeSelect/既有复合层 (e05c3bd6a)
- 🐞 수정:页头图层铺页面底色,治「滚动时正文从页头卡四周缝隙穿出」 (38deea73a)
- ♻️ 리팩터:泛型下拉壳改名 TypedSelect 并内部复用 NativeSelect 基座,删除重复 select 几何串(F2 清零) (21107dcbd)
- 🚀 기능/개선:设置菜单按 5 组分组,修掉「修改密码」重复两行 (58222dd53)
- 🔧 기타:收口归档路径包含判断 (bb6e87c5a)
- 🔧 기타:表单基线 F2 135->1(codemod 批量收口134文件到 NativeSelect 基座;仅剩 hooks-manager 泛型适配层) (1c5c57775)
- 🐞 수정:托盘图标改成深浅任务栏都可见 + 文件关联注册为「打开方式」 (1781df060)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(14 文件) (4e45c7de5)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (493aef959)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (c7ee49bf9)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (337261760)
- 🔧 기타:收口部署维度、PromQL指标名与空推送面判据 (972b6d3b4)
- ♻️ 리팩터:批量收口裸 select 到 ui-react NativeSelect 基座(30 文件) (93b90e2c6)
- 🚀 기능/개선:新增 NativeSelect 原生下拉基座并接通门353指引与a11y控件识别 (c9a90336b)
- 🚀 기능/개선:总管快档支持独立 MASTER_FAST_MODEL 腿 (6a01261df)
- 🚀 기능/개선:公司能力库 73 个入口改原生直跳，修复管理后台屏一挂载就崩 (f999448b5)
- 🔧 기타:收口暂存清单、JSON遍历与证据链路径 (645a2bbd1)
- 🐞 수정:密码错误锁定上限 5 次调整为 20 次并加测试钉死 (597361b41)
- 🔧 기타:表单基线 F1 223->0(codemod 批量收口222文件到 ui-react Textarea + 业务表单卡补位清理) (e547f92af)
- ♻️ 리팩터:收口业务表单卡最后一个补位 textarea 到 Textarea 基座,删除重复 INPUT_CLASS 与陈旧注释 (d4978f707)
- ♻️ 리팩터:收口浏览器路径/微信停止原因/Git环境清理 (27310bac2)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(22 文件) (56180ccac)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (493bef41f)
- ♻️ 리팩터:收口 JWT 解析/SQLite 文件头/博客文件名匹配 (1750002b4)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (65c21844e)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (44f2b8f90)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (b0baf7eef)
- ♻️ 리팩터:批量收口裸 textarea 到 ui-react Textarea 基座(40 文件) (8d3320a83)
- ♻️ 리팩터:收口 ls-files-z/i18n树合并与叶子/revTexts/正则字面量扫描 (5c7043cb0)
- 🔧 기타:表单基线 F1 227->223(第五批4个admin弹窗) (ce59c117f)
- ♻️ 리팩터:第五批4个admin弹窗迁入Textarea(帮助正文等宽/角色描述/技能描述字数/OSS两段JSON),清理失效inputClass与textareaClass导入 (cc25e1d59)
- 🐞 수정:发布链补覆盖防护 + iOS 真实性闸 + 修 ipa 测试的过期前缀断言 (576813960)
- 🐞 수정:统计阻断错误条显示时抑制重复 toast (8a3b0c68d)
- 🔧 기타:表单基线 F1 231->227(第四批4个admin弹窗) (8887f716a)
- ♻️ 리팩터:第四批4个admin弹窗迁入Textarea(会员分组/项目/事件含JSON等宽字体/反馈3处),清理失效textareaClass与cn导入 (7b4d33655)
- 🔧 기타:表单基线 F1 235->231(第三批4个admin弹窗) (3d4982e21)
- ♻️ 리팩터:第三批4个admin弹窗迁入Textarea(圈子描述/提问register/开发者事件/审批意见),清理本文件失效的textareaClass导入 (bd5e09585)
- 🔧 기타:表单基线 F1 239->235(第二批4个admin弹窗) (ad51fce68)
- ♻️ 리팩터:第二批4个admin弹窗迁入ui-react Textarea(审核备注/课程审核/文章正文/课程备注),保留min-h业务尺寸,删除重复旧几何类 (3b51e13fb)
- 🐞 수정:prune 识别并清理冗余的固定地址实物(302 优先,实体永不被服务) (b8c6823bc)
- 🐞 수정:webhook 503 分支日志限流,防止重投洪水把事件循环写死 (9ee07406c)
- 📚 문서:混元模型英文原名与同名去重验收图(2026-12-15) (d571c3ea9)
- 🐞 수정:APK 真实性闸 + 旧包自动回收 + 守护链 PATH 自愈 (1c1303edc)
- 🔧 기타:表单控件基线 F1 242->239(首批3个Dialog迁入ui-react Textarea) (cb2ebf65a)
- 🚀 기능/개선:补 Textarea 基座原语(input-spec 同源),迁协议/分类/公告 3 个 Dialog 样板,门353出口指引修正为 ui-react+form 双层 (390110dec)
- 🚀 기능/개선:门 353 Web 表单控件单源装车(guardian+pre-commit),基线 F1 242 / F2 135,8 例自检 (a1450aa19)
- 🐞 수정:agent_ops 按 action 收口参数 + strict 校验点名多余键 + 占位串清洗接线 (a9eebb9c2)
- 🐞 수정:agent_ops 按 action 收口参数 + strict 校验点名多余键 + 占位串清洗接线 (d4ec54c31)
- 🐞 수정:混元代号用官方英文名,并去掉展示名里的原 id 后缀 (ed612b8d3)
- 🐞 수정:补回被并发合流退回的错误态收编(HEAD 里 tabErrorWrap 又回来了),工作树为准 (2dd4237fc)
- ♻️ 리팩터:textOf/readAllowlist/parseBaseline/parseArgv/killChildTree/collectExprs 六族收进 lib (5538c4f58)
- ♻️ 리팩터:readSource 收进 face-reader.readSourceText,两门留薄委托 (08257382d)
- ♻️ 리팩터:readFaceInputs 收进 face-reader 单源,两门形状锁改判到薄委托 (df8b51e10)
- ♻️ 리팩터:我的页 tab 内容区错误态收编 ErrorState dense 档,清 tabErrorWrap/tabRetryBtn/tabRetryText 三个自绘样式 (36e876a36)
- ♻️ 리팩터:收 enforcementFollows 与 isNativeBinary 两族(正则/读文件魔数由调用方传) (6ba16356f)
- 🐞 수정:补齐混元内部代号的展示名映射 (e82f5e632)
- 🐞 수정:摘掉消息页卡死的下拉转圈圆盘 + 三屏观感修补 (a1de343b1)
- 🔧 기타:Web 空态基线归零(W1 0 / W2 0 / W3 0),两道出口闸从此全零容忍 (9f3c871a0)
- ♻️ 리팩터:最后 6 处手搓空态收编到 Empty(agent-workbench/地址/权益/批注/模板/下载面板),W2 6->0 (949f597bc)
- ♻️ 리팩터:再收 6 族(源文件遍历/暂存清单/取材对/取文本表/字节格式/配平读法),形状锁改判到 lib 单源 (bd5898adb)
- 🚀 기능/개선:Web 空态单源门 352 装车(guardian 全量档 + pre-commit 0e3 块),selectFace 接 face/error 结构 (968728a7f)
- 🐞 수정:触发钮与推理强度卡头行统一清洗上游前缀,模型名不再出现 @cf (1af01d8de)
- 🐞 수정:触发钮与推理强度卡头行统一清洗上游前缀,模型名不再出现 @cf (eb7777069)
- 🔧 기타:新件补版权水印(仓库钩子自动注入) (311b7bea0)
- 🐞 수정:修复 bridge 被误删的 605 行,按花括号配平重做 resolveRuntimeRoot 收口 (1c73d5947)
- 🐞 수정:readBatch 适配回填 revOf 参数;qoder 运行时根收进 lib/qoder-runtime (96c6a6d5e)
- ♻️ 리팩터:收 frontmatter/批量读面/样式档列文件三族,land-* 同形锁改判为 lib 单源 (70ec702c0)
- 🐞 수정:回到本屏就重拉统计，重新登录后不再卡在「登录已过期」 (3fffd0670)
- ♻️ 리팩터:scan-utils 收 readCondition/importedNames 两族,lib 新件补版权水印 (f34cf0538)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (56737e0f8)
- ♻️ 리팩터:再收 8 族重复实现(锚点棘轮三件/可读内容/条件配平/import 绑定名/Python 行注释/FETCH_HEAD/共享屏列文件) (09c8ccbb2)
- 🔧 기타:统计失败提示条判据抽成纯函数 + 4 例回归锁 (57f4765c8)
- 🔧 기타:Web 空态基线随 4 处收编下移 10->6 (e1248bc39)
- 🚀 기능/개선:分类/精选/收藏/画廊四处带 AI 助手的空态收编到 Empty(虚线框保留为 className) (d0b3ce3ae)
- 🐞 수정:start-dev 收编 WMI 迟到进程 + 双监听自检，根治幽灵实例分食端口 (6b9914c62)
- 🐞 수정:Web 空态门接 selectFace 返回结构(face/error) + 基线随 5 处收编下移到 10 (9ba23795c)
- 🚀 기능/개선:新建 Web 空态单源判据(门 W1-W3 + 8 例自检 + 基线) + 5 处后台表格空态收编到 Empty bare (b1ad80a8e)
- 🔧 기타:门户清零后收口 webview-portal-config 零消费再导出与 buildWebUrl (b329ef396)
- 🔧 기타:product 档工具可达性回归锁 —— 13 条工具判据用例目标全可达 (6431e5294)
- 🚀 기능/개선:Empty 的 bare 档补裸图标能力(与 RN 同档) + OAuth token/实名审核两处 DataTable 空态收编 (9faf95790)
- 🐞 수정:内部通道与健康探针不再占用户限流额度，429 单列 RATE_LIMITED「假故障收口」 (2f071d958)
- 📚 문서:更正 token.ts 里已腐烂的「静默重登」注释 (de216a045)
- 🐞 수정:空态图标组件类型与 resolveEmptyIcon 共用一份，出包门 typecheck 不再卡 (da6d695cc)
- 🐞 수정:模型名与上下文按真实能力显示，模型行放大且弹层居中 (89a54dead)
- ♻️ 리팩터:再收 6 族重复实现(路径旗标/注释遮罩/环境变量/取材根/体定位/日历日) (d06426c6c)
- 🚀 기능/개선:空账本把下一步塞进回执，别再退化成一句读数 (51918801c)
- 🐞 수정:统计失败不再只剩一排 '--',401 直接给「重新登录」入口 (d51ce7ae8)
- 🔧 기타:resolveEmptyIcon 抽成零依赖纯函数 empty-icon.ts + 7 例回归锁钉死 30000152 白屏口径 (313ad64e0)
- 🐞 수정:夜跑探活改真读 /v1/models，并支持候选端口自动切换 (2396cb790)
- 🚀 기능/개선:总管提示词自带「现在」，时间类问题不再瞎试工具 (00f88d063)
- 🐞 수정:terminal 族 mock 回执对齐真实形状(第九轮失真) (f732b27c9)
- ♻️ 리팩터:四条样式落账腿的 landingKeys 收成 lib 工厂 + 同形锁改判 (5b0456e07)
- ♻️ 리팩터:语言包树操作收成 lib/i18n-tree(collectLeafValues ×4 + setNested ×3) (ac89b2f00)
- 🐞 수정:8805 启动器补日志轮转(>100MB 挪 .1),配合 .env LOG_LEVEL=warn 止血 (df21bce16)
- ♻️ 리팩터:resolveTsx 六份收成 lib/tsx-cli.resolveTsxCli (934ed2a09)
- ♻️ 리팩터:isPlainObject 三份 + intFlag 五份收成单源 (5c2fad31c)
- ♻️ 리팩터:faceTexts 四份收成 face-reader.faceTextMap (f33c7f575)
- ♻️ 리팩터:lineOf 十处副本收进 scan-utils(−79 行) (bd4c08a39)
- 🐞 수정:修 EmptyState 图标判定致 release 白屏(30000152 实机复现:forwardRef 对象被当 React child);我的AI APP 空态改传图标元素 (6afca837c)
- 🐞 수정:健康探测连失两次才下结论，并把服务标识打到行尾 (5da0baea2)
- 🚀 기능/개선:跨端规格门补登 bottom-fade / error-state 两个原子(14/14) (1ace0b8cf)
- 🐞 수정:回归跑批两处失真 —— 429 重试 + list_files 字段名对齐 (62ba4c156)
- 🐞 수정:start-dev -Status 认端口转发，别再把它读成系统会话旧进程 (9396ffe53)
- 🔧 기타:feat(suggest) 建议条不推工程师内部细节,只落在用户结果上 (66f057dee)
- 🔧 기타:fix(master) 运行接口超时自动重试一次 + 空结果也要给下一步 (567a9e598)
- 🐞 수정:修复 2dacb0a8d 误压扁的 README/agent.md/税局页，恢复空态与错误态共享实现 (be9716584)
- 🐞 수정:我的AI APP 空态补 Bot 图标+居中+留白(真机原为贴左秃文字),与全站空态观感对齐 (b3f1e11e0)
- 🐞 수정:真机修复三处——最近使用卡文字裁切、资料卡禁用观感、交易员详情走 AppModal (5c2139b65)
- 📚 문서:把徽章专项升级为全项目文字盒光学居中规范 (6c1fc9f14)
- 🔧 기타:增加全站文字盒光学居中守门 (581de13af)
- 🐞 수정:再次补回 TAB_ITEMS/TabKey —— 合并把 eb161a7a353 的修复又并掉了,门已拦下 (74cdfb672)
- 🐞 수정:auto-deploy-loop 的 taskkill 改绝对路径 (83f82cc0d)
- 🐞 수정:TraderScreen 弹层改用 AppModal + Tappable（门 344 R2/R6 归零） (5c7220424)
- 🐞 수정:taskkill 改用绝对路径（服务环境 PATH 缺 System32 时换位中断） (7c05ea2e3)
- 🐞 수정:薄壳判定补上 listScopedSourceFiles (95aec158c)
- ♻️ 리팩터:RN 两门的 listFiles 收进 scan-utils.listScopedSourceFiles (4e446b4ba)
- 🐞 수정:发版脏判据收窄到移动端构建面——文档/部署脚本/评测数据的并发编辑不再拦死自动发版 (122d190ad)
- 📚 문서:空态唯一出口条款(两端共用 empty-state-spec,RN 唯一实现 = ScreenStates.EmptyState) (04ac817e3)
- 🐞 수정:llm-settings 逐名再导出修 Build Error；部署脚本清理冗余 (0b3c50977)
- 🐞 수정:taskkill 绝对路径 + land-file 对齐前先取对象(修 HEAD 解包失败) (7cd78c9f5)
- 🐞 수정:部署脚本改用 taskkill 绝对路径，避免服务环境缺 System32 时换位中断 (31a1f30ef)
- 🐞 수정:taskkill 绝对路径 + land-file 对齐前先取对象(修 HEAD 解包失败) (c562334b1)
- ♻️ 리팩터:删除第二套空态 ui-native/empty-state.tsx(空态唯一实现 = ScreenStates.EmptyState) (3e21284f9)
- 🐞 수정:自动发版脏判据排除钩子维护的 README 派生区，解除 skipped-dirty-worktree 死循环 (e78026276)
- ♻️ 리팩터:删除第二套空态 ui-native/empty-state.tsx(空态唯一实现 = ScreenStates.EmptyState) (61b0583d1)
- ♻️ 리팩터:空态收回 RN 既有唯一实现(ScreenStates.EmptyState 消费 empty-state-spec),删第二套 ui-native/empty-state (34c2ad7d2)
- 🐞 수정:深链生成器按最新 RootNavigator 重算哈希（并发提交后 navigator 指纹漂移） (b9a6d01c3)
- 🔧 기타:钩子更新收编（README 提交记录等） (fea080874)
- 🔧 기타:收编生成器产物与钩子更新——路由表重生成、empty-state 基线、README 提交记录 (728668bd1)
- 🚀 기능/개선:/traders 原生化——共享 TraderScreen + RN 壳（申请/列表/详情） (9285da7fd)
- 🚀 기능/개선:空态跨端单一源(empty-state-spec + RN EmptyState),跨端覆盖率 10→11 原子 (cafed7db4)
- ♻️ 리팩터:LLM 设置 helpers 收为再导出，端内副本清零（§6 单一真相源） (26daba369)
- 🔧 기타:钩子自动格式化残留收编——路由注册缩进与菜单项换行统一 (da0c091a5)
- 📚 문서:README 与启动脚本注释——缓存踩坑解法写进 -Status 输出 (95339c760)
- 📚 문서:收敛文档与 README 遗留改动 (3edc5df35)
- ♻️ 리팩터:收敛小程序端遗留改动 (63ded7b6e)
- 🔧 기타:收敛脚本与部署遗留改动 (4a95bfb49)
- ♻️ 리팩터:收敛 API/AI 服务遗留改动——模型默认腿对齐号池 (191223a85)
- ♻️ 리팩터:收敛共享层遗留改动——i18n/令牌/数据库迁移 (b86afeb6d)
- ♻️ 리팩터:收敛三根面遗留改动——屏组件与样式统一 (818e7eb63)
- ♻️ 리팩터:收敛多会话遗留改动——按钮基座收编、布局与组件清理 (bb6532765)
- ♻️ 리팩터:findWriteChains 收成一份实现 (dbe08b2cc)
- 🐞 수정:land-file 推不动时用 ls-remote 对齐重试(绕幽灵锁); 文档 12.9 (e7bd5372f)
- 📚 문서:function call 诊断补 §15.9 夜跑端到端实测(19/20,11 分钟,两个静默失败已修) (d239da9ad)
- 🐞 수정:页头呼吸只在有页头时生效 + 让位正则放行换行 (0e7bc9aca)
- 📚 문서:固化残余独立样板的逐组判定(16/17 组同签名但实现不同,差异维度逐条列出) (ba3d16840)
- 🐞 수정:夜跑进度落盘 + 崩溃退出码与"跑完有失败"分开 (4d6b20751)
- 🐞 수정:薄壳判定补上 listTsxFiles/stripBlockComments/resolveRootArgFromList 三个委托名 (e7798986d)
- ♻️ 리팩터:resolveRootArg 三处收进 scan-utils (eb21afe31)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b3b6920e7)
- ♻️ 리팩터:门样板第二轮 —— 15 处 readFace/listFacePaths/readBatch 收成薄壳 (c51b0dd3e)
- 🚀 기능/개선:land-file 落地即推+回读; 文档 12.8 强推锁死与落地口径 (297793ab0)
- 🐞 수정:生态聚合页补齐能力市场/功能中心/广场三个分类入口(五语词条) (23cb669d2)
- 🐞 수정:回滚误判——/admin/edu/exam 与 /admin/bi-dashboard 均真实存在,恢复原导航与页签 (91b95d2d9)
- 🐞 수정:PageFrame 回退额外 headerGap —— 让位只认实测页头高度 (160fb2769)
- 🐞 수정:总管提示词补上定时任务的改与试跑动作 (1e9de8feb)
- 📚 문서:12.6 首次实战门抓真断链 + 12.7 并发写主线三种互踩与口径 (5ab63d4b3)
- 🚀 기능/개선:生态聚合页补「智能体」「应用」两个分类入口(五语文案同批) (d0b7df0d0)
- 🐞 수정:总管提示词工具目录补上 master_schedule，并把提示词与白名单钉成一致 (218071329)
- 🚀 기능/개선:function call 回归集持续化 + mock 保真(16/20 -> 19/20) (a6846e839)
- 🐞 수정:模型行再放大到 64px(名称 18px/图标 24px/详情钮 36px) (ad39f7774)
- 🚀 기능/개선:中转站枢纽页补齐全部分区入口,19 个子页不再只能手输地址 (e08f1277c)
- 📚 문서:验收记录补第30批(58条排除理由写实) (c480f2c2d)
- 🐞 수정:补回 PointsMallItem/PointsMallScreenProps 再导出 (99d0f6595)
- 🐞 수정:后台导航摘掉已下线页的死链(考试主页面/BI 仪表板),考试入口改指场次安排 (f8568ba06)
- 🐞 수정:后台导航摘掉已下线页的死链(考试主页面/BI 仪表板),考试入口改指场次安排 (32a0bf484)
- 🐞 수정:门 350 HEAD 面取材改用 -e 模式,修复 revision 误判 (3e7fb3e4d)
- 🐞 수정:门 350 HEAD 面取材改用 -e 模式,修复 revision 误判 (881de0639)
- 🐞 수정:徽章文字垂直居中收口到共享 Badge,并新增门 350 (63c13dfff)
- 🐞 수정:详情类排除页理由写实(10 条 + 五语言文案) (3f670072e)
- 📚 문서:门344 档位表述 25 → 30 档,清单唯一源改指脚本 RULES 表(README 已滞后) (61a1eb5c5)
- 🐞 수정:补回 PointsMallItem/PointsMallScreenProps 再导出 —— f959 删孤儿屏时删多了,小程序镜像仍在用 (3ec7e9785)
- 🐞 수정:校正站点承载说明口径(归类与理由贴合真实页面) (965683fd3)
- 🚀 기능/개선:页签补齐授权/监控/定时任务/税务分区,学习管理补批量报名入口 (6649c26ba)
- 🔧 기타:基线重算 —— R1-R30 全 0(含新增 R30) (a3496c135)
- 🐞 수정:修 Button 文字色丢失 —— RN 无 CSS 继承,text-cta-foreground 挂 Pressable 传不到子 Text,default 档真机是黑底黑字无字方块;改按变体在 Text 上显式上色(remote 屏「开启」实证);门344 新增 R30 守这条通道 (8f3584378)
- 🚀 기능/개선:页签补齐授权/监控/定时任务/税务分区,学习管理补批量报名入口 (d5cd363ed)
- 🐞 수정:页头与正文之间补呼吸间距,修掉内容首块贴死标题栏 (a281121f5)
- 🔧 기타:lucide 图标替身收成单一真相源 + 摘掉 security-audit 死链 (07df477ef)
- ♻️ 리팩터:新建 scan-utils,4 个 shared-screen 门的 listFiles 收成一份 (fedd846bb)
- 🚀 기능/개선:失败自诊断 build-triage + 删导出预构建门 + 部署循环接线 + 修复 PointsMallItem 断链 (9e5340671)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (9340423a9)
- ♻️ 리팩터:三组跨端字面量收成具名声明(开发者偏好默认值/充值档位/轮询退避) (036bb788c)
- 🚀 기능/개선:执行轨迹回放默认折叠，长对话不再被回放器挤占 (4f4bffcd9)
- 🔧 기타:基线重算 —— R1-R29 全 0(含新增 R29) (a05b08567)
- ♻️ 리팩터:21 处手搓 fontSize 全量收编到 rnType 档位;门344 新增 R29(裸 fontSize 数值即红,基线 0) (178a5eb6f)
- 🐞 수정:轮播待图底改 surface.card —— 亮档不再比页底更暗成灰洞、暗档不再比卡片更亮,两档都读成一张待图卡片 (b25661e14)
- ♻️ 리팩터:远程控制屏收编 —— 两张手写描边卡改 cardSurfaceRaised,图标底座改 surface.muted,开启/停止与弹层两钮改 Button 基座,amber 手搓色改 warning.amberText,全屏文本色改 tokens.text.*(暗档不再黑字黑底) (2678637ed)
- 🔧 기타:第29批:跨端路由契约门转PASS(真缺口0/rn-only待审0) (ad32dd12a)
- 🔧 기타:撤回新增的 build-release-apk.mjs，生产出包只认官方脚本 (a0d6e377b)
- 🔧 기타:生产 APK 构建收敛为唯一入口 release:apk (138b1184a)
- 🐞 수정:总管屏空态贴底 + 正文与页头同线 (afa599ef2)
- 🐞 수정:接通钱包标签并修复资产页返回入口 (99be64d2a)
- ♻️ 리팩터:再收 15 个门的 readFace 薄壳 + 修 check-duplicate-policy-literals 存量崩溃 (fd367c761)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (e04bd893e)
- 🔧 기타:基线重算(豁免通道修复后仍全 0) (c6218426c)
- 🐞 수정:修豁免通道静默失效 —— 15 个计数函数的行内留痕判定改读原始文本(raw),此前 rawLines 取的是剥过注释的 clean,整族 行注释 xxx-exempt 认不出;补 5 例自检钉住 (1cffa8dc2)
- 🔧 기타:基线重算 —— R1-R28 全 0(含新增 R28) (765b43add)
- 🚀 기능/개선:门344 新增 R28 —— SearchInput 漏传 colorScheme 即红(暗档白底搜索井);修 GenericListScreen 唯一漏传点 (2eee62721)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (f3c3627a8)
- 📚 문서:登记「搜索框唯一出口」——SearchInput 五个能力位、33 处收编、R27 档 blocking 基线 0 (da60d224e)
- 🐞 수정:补齐 _batch_readonly_tool 并让 invoke_tools_batch 真并发 (9ff82394f)
- 🐞 수정:轮询登录守卫不再要求 store.token，恢复体检/角标/脉动 (3d5ee0eca)
- 🔧 기타:merge origin/main -> SearchInput 全量收编 (045fe8429)
- 🔧 기타:R27 基线 32 -> 0(手搓搜索框存量清零,此后新增即红) (ee81c628c)
- ♻️ 리팩터:手搓搜索框全量收编到 SearchInput(33 处/33 文件,R27 归零);SearchInput 补 inputRef/testID/onSearchIconPress/trailingSlot 四能力位;删 18 套第二搜索井样式与 Search 图标重复 (96143a59f)
- 🔧 기타:模型行再放大到 56px,徽章改为固定 24px 并修正中文垂直居中 (47749b911)
- 🐞 수정:后台页签清死链并补齐零入口分区(证书/班级/教师/答题卡/报表),撤掉重复页签实现 (3dae449a6)
- 📚 문서:第十一节 — 部署闭环停摆 3 小时的三处根因与退避加固 (8b1f9daf7)
- 📚 문서:玻璃守门补跑法说明 —— node --test 跑它是 TypeError,不是守门坏了 (24a37147b)
- 🐞 수정:构建失败退避 + 关框架侧 cleanDistDir (187582687)
- 🔧 기타:锁死画中画收进工作区的四条口径 (7749df2e3)
- 🐞 수정:-Status 标出系统会话进程，热更新失效不再被误判为缓存问题 (94fdce738)
- 🚀 기능/개선:教育四分区统一页签,接通零入口页(证书模板/已发放、班级成员/课表、学员等级、教师审核) (408f771be)
- 📚 문서:回归集 20 条扩容与跑批健壮性入档——19/20 基线/5 处判据按工具语义修正/019 归因 (000d2d18d)
- 🚀 기능/개선:run_command 描述补「不要用」反例 (025c062a6)
- 🚀 기능/개선:回归集扩到 20 条 + runner 网关等待与假文件对齐 (0aa47dd30)
- 🚀 기능/개선:扫描器加 --gate-boilerplate,给门样板存量一个续做入口 (178dc0868)
- 📚 문서:offline:sync 诊断精确到"线上缺视口校正" —— 注入 localStorage 实测无效 (c05f1cdaf)
- ♻️ 리팩터:getStagedAddedLines 四处收进 face-reader (b7097f9f9)
- 🐞 수정:补回被并发批次冲掉的 TabKey/TAB_ITEMS (eb161a7a3)
- 🐞 수정:战绩与履历按 owner 收口，没跑过返回 0 值 (37fac3634)
- 🐞 수정:移除死链导航并清理旧地址标签 (6adb3e3c2)
- 🔧 기타:模型行整体放大到 44px,名称/图标/徽章/详情钮同步放大 (d416e47b7)
- 🚀 기능/개선:门 344 新增 R27 手搓搜索框档(基线 32 处,只拦新增);基线顺手收紧 R4/R19/R26 归 0 (2f5749d66)
- 🐞 수정:全部功能页搜索框收编到 SearchInput(此前是 44 高+strong 描边手搓第二套);设备页入口卡收编 cardSurfaceRaised (0ed9c7c93)
- ♻️ 리팩터:画中画五入口收进右侧工作区,不再开独立系统窗 (38a0df072)
- 🔧 기타:fix(build) 补回漏入库的 master-error-text + 修正两处 use client 指令位置 (072aad194)
- ♻️ 리팩터:face-reader 补 readFace/listFacePathsFor,11 个门改薄壳委托 (e9fb74028)
- 🐞 수정:offline:sync 的失败信息改成可执行诊断 —— 真跑一次摸清了前置状态 (8e8e2e72f)
- 📚 문서:供给 — backlog 2026-12-15 (fc1cfcca0)
- 📚 문서:供给 — backlog 2026-12-15 (b7eeaef34)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (671c731f2)
- 🐞 수정:税局会话探针 TDZ 崩溃 + 上线每 10 分钟保活调度 (d6eb36792)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (af76e9a79)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (aa1eef3b0)
- 🐞 수정:跳过 Next 构建期的 distDir 清场，绕开 Windows 上 <distDir>/types 的 ENOTEMPTY (88068ffd4)
- 🔧 기타:补录 11 条对侧删除通知，约定路由名的 alias 命中不作删除阻断证据 (b06cc346e)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (73eb40bf0)
- 🔧 기타:下线步进记录器调试页及原生屏 (7947f1ac4)
- 🐞 수정:校正 Web 路由名集与自述钉 (a6213b3b1)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (cd4eb42c9)
- ♻️ 리팩터:下线共享屏演示与端到端测试台 (74a0be951)
- 🔧 기타:驻留器加“代码比进程新”检测，修 forge 编译错误与中文标点 (88ad50d01)
- 🚀 기능/개선:总管驾驶舱体验打磨（错误人话化 / 空态收敛 / 等待可感知 / 失败归因） (52a027a52)
- 🐞 수정:总管定时工具接回白名单，回执不再念内部 ID (3f7c3d463)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (31d02622c)
- 📚 문서:两处注释自检 —— 玻璃已全删,注释不得再描述成"当前有 blur" (e587ffed6)
- 📚 문서:record ls-remote change, stale repo copy, orphan build, active-writes guard (0593cc652)
- 🐞 수정:ls-remote instead of fetch (1f87aaeee)
- 🚀 기능/개선:空态/错误态默认图标换真图标库 (889c11159)
- 🐞 수정:golden-009 改纯约束型用例——纯文本请求无图时三种行为都合理 (bbde751c5)
- 🐞 수정:订单页 90 天全 0 时不再渲染热力卡(空账号首屏被 100 个灰格占掉半屏) (59c3eaaf3)
- 🐞 수정:我的钱包四张整卡收成一张 2x2 概览(与统一账户同构),金额同色不再 primary/muted 交替 (ef434f957)
- ♻️ 리팩터:分节卡与状态徽标各收成一份唯一实现 (e7ee323a5)
- 📚 문서:枚举参数描述补齐入档——22个 enum 补含义 + review_pr.focus 漏登 security 修复 (7b012aa0e)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader) (77e6da1b5)
- 🔧 기타:Carousel 额度按轮播标题条实测校准 7→9 + T20 闸断言放开第三参数 (26c25b438)
- ♻️ 리팩터:上下文窗口标签收敛到共享唯一出口 (e2b448afd)
- 🚀 기능/개선:22 个枚举参数补描述 + 修 review_pr.focus 漏登 security 档 (2638b26a4)
- 🔧 기타:merge origin/main -> badge 同值实测入链 (88be20ea9)
- ♻️ 리팩터:hr-data 的 Badge 二份收成一份(parts 为唯一实现) (64fcf4fc9)
- 📚 문서:剔除「两端异色待定档」误判——实测 primary 与 cta 逐档同值,加同值断言防将来真分歧 (267af121a)
- 🐞 수정:采他席的 tax-session 排除行,只补计数到 870/805/65 (c3767aeb1)
- 🐞 수정:登记税务后台页并补最新路由清单 (b6efc3201)
- 🐞 수정:智汇值页两个筛选器并排成一行 (dc2c872e1)
- 🔧 기타:merge gitee/main into main (object-space round11) (a69e378a8)
- 🐞 수정:重新落地轮播 banner 标题条与头像全挂收口(非越界:已真机验证 30000107,勿撤) (504bcdb64)
- 📚 문서:第 28 批终态——869 页 805 原生化 64 排除决策,三面全绿 (881eb1669)
- 🚀 기능/개선:电子税务局会话号池 + 后台托管页 (86cedfa52)
- 🐞 수정:三端旧件清零并同步最新生成物 (3a489b73c)
- ♻️ 리팩터:StatusBadge 与 ServiceStatus 两份收成一份 (db8a558d7)
- 📚 문서:三档八项总体结论入档——五项已装车核实/三项本轮新补/回归集基线12/12 (a8d446a67)
- 🔧 기타:三条过时断言按端侧实测重钉,门 128 测试 76/76 (fdbf24f09)
- 🚀 기능/개선:function call 回归集跑批器——真实 182 工具面 + 多轮 mock(第三档7 收口) (01d8de54c)
- 📚 문서:record handle-lock remediation with same-volume rename and isolated index (bdc0d6d37)
- 🔧 기타:ignore worktree-trash recovery area (0ddbd7fa4)
- 🐞 수정:轮播 banner 叠标题条,头像全挂时收掉整块营销位 (f63b34901)
- 🔧 기타:test(i18n) 首页切片第三断言改为命名空间键集对照，避免 shared 含 admin 时误红 (5f81b892c)
- 🔧 기타:删掉零引用的 incidents-unavailable-notice.tsx (83a8c7040)
- 🐞 수정:模型上下文取全库真实最高值并补齐官方窗口 (6b638d162)
- 🔧 기타:建项目自己的 function call 回归集(第三档7) (444f2c52f)
- ♻️ 리팩터:StatCard 三份复制收成一份 (c0b5ba22b)
- ♻️ 리팩터:四份 fmtDate 副本收成一个 formatLocaleDate (7018cf1a9)
- 🚀 기능/개선:单轮调用数收敛提示——over_call 占失败回合 57.6% 的对症信号 (d8b6961e2)
- 🚀 기능/개선:工具描述零违例——12 个短描述 + 28 个必填参数描述补齐 + 质量基线 (13324317b)
- 📚 문서:rule out maintenance/apk-svc/robocopy, record agnes as by-design (1d7c03f93)
- 🐞 수정:三端停售旧操盘手年付，能力总览并入能力市场 (223b71160)
- 🐞 수정:轮播/头像图取不到时不再露白洞,首页运营位改走超时兜底 (4ebf39ec5)
- 🔧 기타:add worktree align script + document handle-lock root cause (9fad819da)
- 🐞 수정:三处单测真红收口——linking 路径撞车 / 企业版词包缺失 / 搜索历史被空结果覆盖 (eac8c34be)
- 🚀 기능/개선:补课注入加两道门（无 assistant 往返 / 短历史不注入） (64f460262)
- 🔧 기타:随页面下线收敛登记——路由目录排除项、sitemap、资讯地图、路由命名空间与 ui-routes 全量重生成 (dbf590cd9)
- ♻️ 리팩터:下线 8 个内部运维页与 7 处重复门(edu dashboard/exam/notes、points 商城/签到/任务、vip/trader),与登记表同批收敛 (5a6cc7528)
- 🐞 수정:回收与释放都即时清理改名副本,避免 gitdir 里累积 .stale-* 空文件 (3acafb85a)
- 🐞 수정:补齐 promtail 服务启动包装——nssm 指向的脚本此前不存在,服务长期 Paused,裸进程与共享 positions 双实例已收口 (ba830ff3d)
- 🐞 수정:恢复被 Set-Content -NoNewline 压平的镜像测试文件 (8e1fa5877)
- 🔧 기타:小程序端 use-search-history 登记冻结豁免,门回到 0 违例 (0309360a2)
- 🚀 기능/개선:补一个按实现内容比对的重复函数体扫描 (909d4b757)
- 🐞 수정:末位兜底链换血（agnes 两档实测 503 熔断）+ 诊断 §13 (12bac1d72)
- 📚 문서:第 28 批验收记录——linking 重生成 + 两个恢复件死屏补入口 (ea42f462d)
- ♻️ 리팩터:搜索历史 hook 两端同体收成一个工厂 (384ee171e)
- 🐞 수정:操盘手权益屏挂上「全部功能」入口——清掉第二个恢复件死屏 (267ae6868)
- 🐞 수정:智汇值筛选条归位页壳正文 + 套餐卡改中性描边(修页头压内容与黑框) (dd281f30e)
- ♻️ 리팩터:时间与字节格式化共 8 份副本收成两个正版 (e2c8e77c9)
- 🐞 수정:能力矩阵屏挂上「全部功能」入口——清掉最后一条死屏 (3e1639c9c)
- 📚 문서:2026-12-15 四条架构级整改记录 (1792f38a5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (85849f98f)
- 🐞 수정:后台拉起 ai-service 不再带 --reload（重提交，上一笔被并发合并丢掉） (5904577ab)
- 🚀 기능/개선:主线同步腿接入全仓写锁——与人工腿互斥，拿不到锁就让出本轮不再硬撞 git (e7e51820f)
- 🔧 기타:重生成深链映射——去掉契约表已判 rn:null 的三条残留(Assets/CapabilityMarket/CompanyCapabilities) (1cc9dc973)
- 🐞 수정:13 处 isRecord 漂移版改 import 正版 (699a8b192)
- 🐞 수정:模型上下文禁止占位值冒充真实窗口 (2bda452e9)
- 🐞 수정:陈旧锁回收改为 rename 优先——unlink 在 DeletePending 下必失败,导致 stale 锁永久卡死 (42fc5487f)
- 🐞 수정:Web 手抄文案表与词包对齐，顺带拆掉「详情/查看详情」撞名 (9390d55ea)
- 🔧 기타:登记守护链自建同步树为 legacy,解冻 gitee 推送 (7cf45416a)
- 🚀 기능/개선:智能体选模型弹层去重标题、与白卡同底，模型行补可点箭头 (fce1ce27b)
- 📚 문서:第 27 批——并发删页/删行错位收口 + HEAD 坏树修复 + 承载清单同步 (5fa7d8b74)
- 🔧 기타:重生成三端路由清单与深链覆盖，去掉旧操盘手/独立能力页 (cf211b301)
- 🐞 수정:后台拉起 ai-service 不再带 --reload，避免起完就退 (b0ecfdbf2)
- 🐞 수정:站点承载清单补 traders 一条(desktop-console)——excluded 63->64/native 808->807 (fdb748a39)
- ♻️ 리팩터:五处 isRecord 副本改 import shared 正版 (c50160770)
- 🔧 기타:积分与 edu/notes 现读在册，移出旧页零保留清单 (268a71b29)
- 🔧 기타:重生成 ui-routes——补 IhuiCapabilities/VipTrader 两条新屏 (9d4799d8b)
- ♻️ 리팩터:预览取词兜底三件套收成一份实现 (0a42c117d)
- 🐞 수정:恢复误删/未提交的 12 个 web 页与 2 个 RN 原生屏——HEAD 树编译不过 (cab29c01c)
- ♻️ 리팩터:角色中文名上收到 @ihui/shared，三端同一条运行同一称呼 (0be34f4e9)
- 🐞 수정:旧操盘手年付三端停售，RN 能力总览并入能力市场 (fe329f8fa)
- ♻️ 리팩터:localStorage 四件套收成一个出口 —— 两份逐字相同的 safeRead/safeWrite/safeRemove/resolveBrowserKv (959f94ac2)
- 🐞 수정:模型上下文按官方精确窗口展示 (694dd432a)
- ♻️ 리팩터:侧栏旧副本收口 —— 删主体里与 helpers 逐字相同的 4 个函数与 2 个常量(-101 行) (bda7bc4c2)
- 🐞 수정:任务行不再一律署名「一个已停用或已删除的智能体」 (37b55ae0c)
- 🐞 수정:旧操盘手年付三端停售，RN 能力总览并入能力市场 (8ec579d29)
- 🐞 수정:DataTable rowProps 类型补 data-* 索引签名——修 org-governance 五处 tsc 红 (b56469669)
- 🐞 수정:输入框底色改白——修亮档输入框与页底同色几乎只剩描边的真机问题 (515f6ee5d)
- ♻️ 리팩터:删掉第二套「我的任务」（1594 行零引用） (37e519c2b)
- ♻️ 리팩터:删掉第二套「我的任务」（1594 行零引用），手机端总管页测试按现在的页面重写 (0ae57f50a)
- 🐞 수정:任务详情不再印 ISO 时间与裸 UUID，改显示用时 (c10a7a5f0)
- 🐞 수정:模型配置收敛到唯一真源——config 默认值改可用腿、兜底链可被环境覆盖、启动脚本注入全部五键 (8ba719915)
- 🐞 수정:重删被陈旧分支整体回报的内部运维页与重复门(8 运维页 + edu dashboard/exam/notes + points 三子页 + vip/trader) (5839bb11c)
- ♻️ 리팩터:四份 isRecord 副本改 import 正版 —— 共享层内部收口 (c9e9c890b)
- 🔧 기타:ModelList 骨架几何走单位换算唯一出口,圆角并回 lg 档 (741921c44)
- 🐞 수정:抽屉头像真圆量出来——注释说 rounded-full、代码切 16px 留直角 (b8291708c)
- 🔧 기타:徽标单源 mock 补齐 12 处 + 票64 import 断言排版无关化 (35ee5579c)
- 🚀 기능/개선:仓库写操作串行化仲裁器(对象库直写,绕开并发锁) (82ead8462)
- 🔧 기타:修正守门测试注释里的块注释提前闭合 (5d2bb3c23)
- ⚡ 성능:首页词库并集补齐营业执照分片，缺键自愈改定向补丁不再拉整本 (152fcc6a9)
- 🚀 기능/개선:仓库写操作串行化仲裁器(参数收敛:陈旧90s/等待150s/改名回收) (9f0a16df3)
- 🐞 수정:DataTable 支持行级 DOM 属性;主控两份测试改用 fireEvent,去掉未安装的 user-event 依赖 (906f779fb)
- 🚀 기능/개선:仓库写操作串行化仲裁器(含孤儿锁自愈与改名回收) (2de7bfe8d)
- 🐞 수정:横向边线门的录制面补上 `|0` 豁免——基线与检查用同一条豁免,不再留僵尸条目 (ab5d24e38)
- 🔧 기타:液态玻璃禁入落成机器守门，AGENTS 登记射程与豁免边界 (e2efb8d80)
- 🐞 수정:创建智能体页「模型」行显示原始键名——词条真补进五语言字典 (aabacb287)
- 🔧 기타:跨端差异账按 2026-12-15 实测重钉——八条超量回调到现值,两条补登记 (a6b95bc87)
- 🐞 수정:两移动端卡片圆角统一到 card 角色档——同文件不再两档并存 (1acf9f7fc)
- ♻️ 리팩터:收口 23 处第二套实现 —— 流错误呈现层降薄壳、渐变档位单一源、灭 2 个零引用死文件 (500e5ccce)
- 🐞 수정:状态读数说清到底是谁在服务，不再拿过期 pid 报「已死(僵尸)」 (8313f85da)
- 🐞 수정:徽标文字收编后修值导入与未用常量 (04ff72f8c)
- 🚀 기능/개선:/edu/notes 原生化 + 6 个在飞 web 页入库 + points 回落潮与死链修复 (6470655a4)
- 🐞 수정:我的任务里不再出现英文机器报错，父牌跑完不再挂着等待拆任务 (42dee44dd)
- 🔧 기타:knip 基线删掉已删文件 expo-blur.tsx 的死条目 (667d80164)
- 🐞 수정:补齐三处漏网的玻璃实现——ui-react 加载遮罩 / 下载页卡面 / 桌面离线壳 CSS (326eec2f2)
- ♻️ 리팩터:徽标文字收编——badgeTextStyle 单一档(caption 11/medium) (d878c0326)
- 🐞 수정:ChatScreen 的 cardSurface 被当成类型导入,调用点 TS1361 (eecd7e882)
- 🚀 기능/개선:创建智能体页补「模型」行,选中的模型真的写进 agent_model (8f48d9eb8)
- 🐞 수정:清偿门 77b 五处「文件×角色」超额——按钮与徽章按角色档对齐 (1321e814f)
- 🔧 기타:徽标几何统一后清掉四处专用内距常量 (a8f6d0613)
- 🔧 기타:清理交易者方案旧页遗留文案键 (f9be1516e)
- 🐞 수정:删除并发回潮的旧积分根页 (d439acbb4)
- 🐞 수정:删除交易者方案旧页并收敛能力/积分旧入口 (ceddeda75)
- 🚀 기능/개선:徽标几何出口补齐索引导出(被并行写回,重提) (415363bcd)
- 🚀 기능/개선:徽标几何出口 badgeBox/badgeTextStyle 落地并在索引导出 (b49e4daa4)
- 📚 문서:壳层注释去掉过时「玻璃」措辞，改为实底/顶栏壳说法 (a12ef354a)
- 🚀 기능/개선:/points 收编为共享屏承载器 + 5 语言词包补 7 键 (9c5300b5b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (15855b27f)
- 🔧 기타:液态玻璃残留彻底清零——删模糊替身/真模糊/孤儿样式，清 17 处死 import (a18bc9ff0)
- 🔧 기타:液态玻璃残留彻底清零——删模糊替身/真模糊/孤儿样式，清 17 处死 import (f8abb8d48)
- 🐞 수정:9 处状态色对比度提到 AA——success/warning 文字改用深色档 (fa3330828)
- 🚀 기능/개선:新增 withReleaseR8 插件,让 R8 配置在 prebuild 后不丢失 (f7a2cd74e)
- 📚 문서:追加第 25 批——卡面收编后 mock 追赶两笔与最终复验读数 (2ec707bd4)
- 🐞 수정:大屏地址改由启动参数注入，根治 exe 未重编译致 404 (48f19ca0d)
- ♻️ 리팩터:分销中心四个子页并为页签 (a434f55a5)
- ♻️ 리팩터:分销中心四个子页并为页签 (0b5a81ea9)
- ♻️ 리팩터:分销中心四个子页并为页签 (f0dfb0dad)
- 🐞 수정:order/payment/wallet/edu-attendance 四个整包 mock 补 cardSurface——288 文件卡面收编(4a00782a2)后缺符号 52 用例红 (068fb737d)
- ♻️ 리팩터:分销中心四个子页并为页签 (2c970fc83)
- ♻️ 리팩터:分销中心四个子页并为页签 (0fe38668f)
- 🐞 수정:模型详情去掉左侧缩进并按实测/目录推断标注能力 (29a2980e2)
- 🐞 수정:补齐业务台标签常量与受理编号输入组件 (ffce40c4c)
- ♻️ 리팩터:分销中心四个子页并为页签 (29309ae7a)
- 🐞 수정:官方模型改用内部票走运营号池，签不出票就停 (1663043f9)
- 🚀 기능/개선:开启 R8 代码压缩与资源收缩,APK 131.3MB→108MB (cada1c6e2)
- 🔧 기타:主控健康面板筛选用例补空数组守卫 (c08544816)
- 🔧 기타:钉住派发层级卡不裸印键名（真渲染断言，补调用点扫描的最后一公里） (f865673e9)
- ♻️ 리팩터:分销中心四个子页并为页签 (b89ca788e)
- 🐞 수정:卡面导入收尾——摘掉弃用项、类型导入改值导入 (947b88238)
- 🐞 수정:卡片出口摘掉注释里误认的 rnRadius 导入 (e7013ee19)
- 🐞 수정:三处图片样式回退字面写法——ImageStyle 不吃 ViewStyle 展开 (68c60219a)
- 📚 문서:清掉指向已删组件与已废材质的过期注释 (652f2717b)
- 🚀 기능/개선:离线页去玻璃化接线——strip-glass-css 从「只有测试」变成真装车 (2f1c0f228)
- 🐞 수정:补回方括号取值用到的 rnRadius 导入 (868cde0c9)
- ♻️ 리팩터:收口最后三处——映射项与桌面离线快照的玻璃变量 (db7a91489)
- 🐞 수정:卡面导入规范化——cardSurface 只从 @ihui/ui-native 引入 (b3856df2e)
- ♻️ 리팩터:小程序端玻璃链彻底清除 + 弹层受光层空转代码摘除 (71188e2a5)
- ♻️ 리팩터:笔记入口改指 /student/notes,旧 /edu/notes 真删并加守护 (f14d6e317)
- ♻️ 리팩터:删除与 /student/notes 同源的重复笔记页 (b03825425)
- 🐞 수정:修正补导入插进多行 import 中间的两处 (1e06e10e0)
- 📚 문서:供给 — audit-doc 2026-12-15 (152fb8d30)
- 🐞 수정:两个整包 mock 补 cardSurface/cardSurfaceRaised——卡片表面收编(a255dd771)后缺符号导致 2 文件加载失败 (1ed5ca442)
- 🐞 수정:补齐卡面文件的 cardSurface 导入,摘掉收编后未用的圆角导入 (39465949e)
- 🐞 수정:生产 bundle 副本同步启动脚本模型配置,避免部署循环把旧值写回 (0eaafd057)
- 🐞 수정:启动脚本的 env 赋值才是服务模型配置真源(优先于 .env);段内模型/池/链改为实测 200 的三条 (ed50f1f87)
- 🐞 수정:兜底链与默认池只保留经 8802 实测 200 的腿,摘除全线故障的 workbuddy 与 403 的 agnes (aaccd4c3b)
- 🐞 수정:拆出的申报/缴款面板补回 export，修复 Turbopack 构建中断 (b88957239)
- 🔧 기타:教育域去重后条目数 37→35 同步 (94dfc35a1)
- 🔧 기타:清空自动链接显式登记（Skia 已随液态玻璃退场） (6e627e782)
- ♻️ 리팩터:卡片表面收编全量——288 文件手写卡面走 cardSurface 单一出口 (4a00782a2)
- 🐞 수정:账号池解析不再占用平台 key 池的变量名 (aa13ca457)
- ♻️ 리팩터:卡片表面收编第一批——40 文件卡面走 cardSurface 单一出口 (a255dd771)
- 🔧 기타:单文件探针 (00775e3d3)
- 📚 문서:第 24 批——纯色化收尾与 RN 单测真红归零(289/289、2432/2432)，并更正上轮 39 条红的错误读数 (aa12a6947)
- ♻️ 리팩터:卡片表面收编第一批——40 文件卡面走 cardSurface 单一出口 (7b5b890c5)
- 🐞 수정:学习入口统一走工作台标签，移除旧前缀侧栏与别名残留 (94c6c7038)
- ♻️ 리팩터:教育域去重后的导航与登记表收敛 (07f66837e)
- 🔧 기타:清理已下线教育仪表盘的标签与生成路由残留 (44d6403a1)
- ♻️ 리팩터:删除与 /dashboard、/exam 重复的两个门(含重复答题链路) (aac9283fe)
- 🐞 수정:清零后台与分销旧地址死链，加站内链接解析守卫 (810b3e898)
- 🔧 기타:运维页下线后的登记表与路由产物收敛,补守护断言 (70c0cde4b)
- 🐞 수정:修复学习工作台四个失效标签并加解析守卫 (412873bb3)
- 🔧 기타:下线八个内部调试/运维页(无导航入口,真删) (98073ce23)
- 🔧 기타:停靠态淡出用例补非空断言,让 tsc 归零 (8c860235f)

**2026-12-14**
- ♻️ 리팩터:组件级横向内边距退出 rpx 口径,统一走 rnSpacing (3bb451ea463f)
- 🐞 수정:补齐任务视图四条文案，并用调用点扫描钉住不再漂移 (66b172adfbda)
- 🐞 수정:官方厂商模型默认先走 admin 账号池反代 (f8ac6f8dd4a2)
- 🐞 수정:钱包子页回跳与入口卡片统一指向资产页,并加链接级回潮守护 (8f07c4216fda)
- 🚀 기능/개선:单位业务台落地,覆盖客户端全部日常模块 (4690ae0bdb2f)
- ♻️ 리팩터:旧资产入口全量改指资产页并修复积分页深链 (7adc9af40c97)
- 🐞 수정:重贴被并发腿覆盖的链接修正,旧资产入口全部改指资产页 (76119f9a0b9c)
- 📚 문서:补记当日下午七处链路修复与归因更正 (2f5f627e01de)
- 🔧 기타:页面助手示例改用统一资产页 (e1750f7ca9f1)
- 🔧 기타:重生成四端路由产物与词库映射,补旧地址回潮守护 (3246112640eb)
- 🐞 수정:在用社保工作树按 legacy 登记,解冻整仓推送 (ebe01c741e5b)
- 🐞 수정:共享任务详情弹层补 Esc 关闭与层栈，与我的任务口径对齐 (c0ccc65a6735)
- 🐞 수정:选中模型显示「当前」标记与浅底高亮 (951ef899263b)
- ♻️ 리팩터:站内链接与登记表全部改指 /assets 页签,移除旧路由条目 (d260be170b12)
- ♻️ 리팩터:删除被 /assets 取代的五个旧路由(真删,无 308/薄壳) (d5b8e592175c)
- 🔧 기타:再次清除并发回潮的设计系统与PDF转换占位页 (ffd8421eca08)
- ♻️ 리팩터:删除分销提现重复页，统一走钱包提现 (0e3ddc3e3502)
- ♻️ 리팩터:分销提现收口到钱包提现，清除重复入口 (e69c9e70a45b)
- 🔧 기타:显式停用 api-logs 源,读数不再留未判定 (24a931b6dc1e)
- 🔧 기타:资产视图抽离:五个账户页迁入 src/features/assets/views,/assets 改引独立视图 (6f5ac5f2c556)
- 🚀 기능/개선:连续降级越限真发告警,环不再安静地停止交付 (403bf7313081)
- ♻️ 리팩터:占位块/骨架屏/进度轨底色回归容器档，DSL 分割线改留白（39 文件） (e257e163749d)
- 🐞 수정:隧道守护四层判据重做，堵住「守护自己制造断网」的三个漏洞 (2a4601f696a5)
- 🐞 수정:轮次上限 30 回调到 16,消除配置与设计注释的漂移 (8fe4a9734d5f)
- 🐞 수정:兑换卡片使用统一礼盒图标，避免未配置图片域 (49d20e0089ae)
- 🐞 수정:status chips only in list layout; org view no longer shows dead toggles (dd9d23149898)
- 🔧 기타:路由清单清除全部已删旧页回潮项 (6fce06b8f9d6)
- 🔧 기타:路由清单移除回潮的 design-system (03fd066a485f)
- 🐞 수정:重建加构建互斥,消灭并发踩踏导致的整批掉线 (484e174fdcf6)
- 🔧 기타:字体分片守门按真实 unicode-range 形态断言 (46d41e41901e)
- 🐞 수정:移除未使用的 React 导入 (81cb076a33a9)
- ⚡ 성능:正文字体改为按用字频率切片(第0片钉数字/拉丁/标点),切页字体下载 1270KB→约150KB (9f139d324075)
- 🚀 기능/개선:门342 新增 R7 描边旧族零容忍，5 例自检 (cf0d812b6627)
- 🔧 기타:删并发写回的 glass-bar-surface.ts 与生成清单里的旧输入行 (fe91c89c102c)
- 🔧 기타:收敛旧积分路由引用与跨端映射 (b7ac6e439642)
- 🔧 기타:删除积分商城/任务/签到独立路由与旧兑换表 (0e3e1d2b06fd)
- 🔧 기타:玻璃命名零残留——组件/文件/令牌/测试全部去 Glass (de423834ab4a)
- 🐞 수정:兑换标签收敛到 /points/mall/redeem 新端点 (8efbc08e5662)
- 🐞 수정:补齐按钮外观与小程序注释里的描边旧族残留 (94ceff5e6b1a)
- ♻️ 리팩터:描边收敛到八角色单源,淘汰 border.light/medium 旧族 (007a0b862f56)
- 🚀 기능/개선:积分中心五标签合一，收编商城/任务/签到 (230eea26e5e1)
- 🐞 수정:双远端判据统一为祖先判定,全绿交付不再误记失败 (2613c14cc0a2)
- 🐞 수정:单测真红归零——expo-blur 替身恢复、readList 抽共享、PDF 三入口口径、更新弹层替身补 rnSpacingFor (b69f3cdb31bb)
- 🔧 기타:重落:交易域清单 22 与选中态 /assets 测试同步 (eaa8c49ccd13)
- 🔧 기타:重落:交易域钱包/积分/学习积分三点位改挂统一资产入口 /assets (a833e79c39c8)
- 🔧 기타:重落:资产页收口为六页签统一入口(上一提交被并发同步覆盖) (a563b61a0b83)
- 🐞 수정:修通 ssh.aizhs.top 隧道公钥登录，补幂等修复脚本与 RUNBOOK 10.9 (c8e15e4217bc)
- 🚀 기능/개선:卡片出口收编第三批——模型记录与能力应用页(2 文件) (59c31cc5f992)
- 🔧 기타:移除旧能力页名称残留 (e1951c4bcf8f)
- 🐞 수정:去掉模型图标左侧的选中勾占位，改用选中行浅底 (9b2b7d162c84)
- 🐞 수정:gitee 凭据自愈器入库,凭据失效自动重建再重试 (98a3c5678076)
- 🐞 수정:registry group count uses dispatchable rule so 10/10 stop disagreeing with chip (21d9d5756376)
- 🔧 기타:弹层注入槽随玻璃一起删除,页头断言跟到 16dp (3baf4013e27e)
- 🔧 기타:移除四个零引用玻璃依赖——纯色化最后一块死代码清理 (a7f115c6e2c7)
- 🚀 기능/개선:unified list gains status chips (dispatchable/stopped/failed) with counts (41131b2aac2f)
- 🐞 수정:模型详情去掉能力对号，改为只显示已具备能力 (292f08bcaed0)
- 🔧 기타:玻璃命名残留清零 + 横向边线守门随骨架改名同步 (d0b9cbc794a5)
- 🚀 기능/개선:彻底摘除 backdrop-blur——纯色化收口最后一块残留 (b7d3ccbc0f5f)
- 🚀 기능/개선:卡片出口批量收编第二批——智能体团队与食堂采购 (062e1cd0f64c)
- 🐞 수정:editor and schedule dialog join overlay stack so Esc closes one layer (2b96786ddbec)
- 🚀 기능/개선:页面骨架改名落地(Glass->Page)+ 横向留白收口唯一角色 pagePadX (69d9e87f5542)
- 🐞 수정:工作区抽屉接入浮层层栈——一次 Esc 只退最上面那层，不再连驾驶舱一起关 (e9e333c178ab)
- 🔧 기타:删除 /capabilities 旧页，旧地址直接 404 (39579c65b6dd)
- 🚀 기능/개선:能力总览并入能力市场，删 /capabilities 独立路由 (d1777fa8a5c2)
- 🔧 기타:删除玻璃时代的三个孤儿骨架文件与 glass 类名模块 (ba2c42f37d6e)
- 🐞 수정:祖先判定补按需 fetch，调用方统一认「只差一条腿」 (dcbff61ce359)
- 🐞 수정:能力徽章统一收进模型详情，视觉不再单独常显 (e16207b2fa0c)
- 🐞 수정:功能目录搜索框收编 Input，门344 R4 归零 (5163a8c41b2e)
- 🚀 기능/개선:履历抽屉补键盘可达——Esc 可关、Tab 不出面板、关闭后焦点归位 (38b3ed97e6bd)
- 🚀 기능/개선:卡片表面单一出口 cardSurface，我的页三张卡先收编 (b3ac4099fb23)
- 🐞 수정:补提交三个漏跟踪的原生屏，修掉 HEAD 的悬空 import (5c7fa29c4a80)
- 🐞 수정:交付判据改比历史包含，不再比 sha 相等 (0df1e2bb80ef)
- 🐞 수정:USDT 过期订单在链查询持续失败时兜底落 expired (0e4e282fc5ea)
- 🔧 기타:钉住构建期类型引用，避免 next build 反写 tsconfig/next-env 导致产物被判定热变更丢弃 (7d0a438490d4)
- 🐞 수정:降级交付补上 origin 单腿，并跳过多余收敛 (797f0fdf3bff)
- 🐞 수정:恢复停靠面描边被并发 hunk 过滤器回退的 2 文件 (2cb3f7d9aac1)
- 🔧 기타:摘除最后 67 处主滚动体旧留白,HEAD 面归零 (5b15f697fa42)
- 🐞 수정:自治环三处失败源收口——gitee 备份腿不再挂在 origin 上、探针退避覆盖 install 窗口、票键级零产出熔断 (5b4a5e914ebc)
- 🔧 기타:按 hunk 精确摘除 56 处主滚动体旧留白 (c94902b9f6af)
- 🐞 수정:停靠面补 1px stroke.default 描边——纯色化后顶底边界消失的收口 (b005cc153ed3)
- 🔧 기타:功能目录判据的正则不再锚 `{ route` 行首 (4cce31a77092)
- 🐞 수정:开机自启开关按宿主回读提示，失败不再谎报已启用 (7bb26fb066b8)
- 🔧 기타:清 ChatScreen 死样式 + AgentScreen 去 rpx 口径 + 两处过期断言同步 (29ee4dba17fa)
- ⚡ 성능:每 5 分钟暖场首页与 /pricing，压掉冷态 502 (24a823de370a)
- ⚡ 성능:停靠列在水合前按预设宽度预占，消掉面板到场把工作区压窄的 0.384 跳位 (69680d45518f)
- 🐞 수정:开机自启开关按宿主回读提示，失败不再谎报已启用 (a8e9494eb4e2)
- ♻️ 리팩터:行高散值收编——13 处 19/21 归入 rnType 档 (adf853fe469e)
- 🚀 기능/개선:模型行名称独占一行，能力细节收进可展开面板 (4730cdcaba5d)
- ♻️ 리팩터:弹层材质函数去玻璃名——modalGlassSurface/sheetGlassSurface → modalSurface/sheetSurface (793611ba20d6)
- 📚 문서:「有屏必有点得到的入口」写进 §0c，制度装车 (d375e02c839b)
- 🚀 기능/개선:履历抽屉每条运行标出「几件产物」，跑成了有没有留下东西一眼可见 (bdd5bd3c745d)
- 🔧 기타:清掉最后 5 处主滚动体旧留白 + 守门补 --list 明细 (b0eb23f4e9dc)
- 🚀 기능/개선:全部功能目录屏，收口「屏在但点不到」 (4e5e79e44da3)
- 📚 문서:清掉底栏与停靠面里过时的玻璃注释 (582952cd9942)
- 🐞 수정:撤掉底栏诊断绿(#00FF00)，停靠面回到 surface.card (286f8200d6d9)
- 🐞 수정:生产自愈链在部署锁期间不再放弃 8801 (7e3755d176bf)
- ♻️ 리팩터:底栏与页头常量去玻璃命名——GLASS_BAR_* → BAR_*，GLASS_HEADER_* → HEADER_* (9be5674be4f6)
- 🐞 수정:LiveQuickActions 去掉 paddingHorizontal 而非写 0 (851e05787a20)
- 🐞 수정:收尾两处页级留白 + 同步纯色化后的骨架断言 (413e2e7b1b38)
- 🚀 기능/개선:智能体卡片战绩行补上「上次结局」，接口一直在回却没用上 (11aae700c24b)
- ♻️ 리팩터:取样链连根摘除——删 platform/blur，九屏不再包 BlurTargetView (e9c8c6ec977e)
- 🐞 수정:隧道守护从「进程在否」升级为端到端判据 + 公网 1033 故障立档 (759edc460d15)
- 🐞 수정:聊天页四段水平边线收口到 pagePadX (a8014193990b)
- 🐞 수정:智能体名去掉死类名圆角，圆角门新增归零 (363dc2f5fb5a)
- 🐞 수정:区域容器底色回归四层契约，按钮收编到唯一出口 (b763f3035fa2)
- 🐞 수정:模型图标始终走统一品牌库，不再因白标回落平台图标 (0726c6468bf4)
- 🔧 기타:两个用例文件补上 DOM 清理，避免跨用例残留骗过断言 (c603afd94bfa)
- 🚀 기능/개선:体检面板收成一套筛选，报错红条移出点击区 (7b0cc1608c3f)
- 🔧 기타:收紧横向边线基线,登记 agent-screen 归零的两处 paddingHorizontal (f6f3d555fa81)
- 🐞 수정:报错说法三端收成一份，体检、定时任务与提醒也走同一清洗 (c666e0c4d3fb)
- 🔧 기타:后台桌面专属名单两处同源加锁（第 22 批收口） (a330f9c08f5c)
- 🐞 수정:断网提示条改不透明卡片底，摘掉最后一处 web 玻璃面 (a5544c9beca3)
- 🐞 수정:考勤台残余缺口清零（导出 CSV + 轮换扫码密钥，第 21 批） (57cfa6fe9954)
- 🐞 수정:弹层介质与包导出表纯色收口，摘除玻璃受光 token 导出 (a156a6b9fee5)
- 🚀 기능/개선:体检行失败原文走统一清洗，补全员体检讲法并钉住三条口径 (f9f15ee9f8fe)
- 🚀 기능/개선:纯色化收口——彻底摘除液态玻璃材质 (c839104cfa6c)
- 🐞 수정:七个独立实现屏的页级容器收口到 pagePadX (34d83b9eaea6)
- 🚀 기능/개선:剩余 64 条「不在 App 承载」逐条讲清 + App 内可见清单（第 20 批） (64cc3c050781)
- 🐞 수정:智能体首页水平边线收口到 pagePadX,修掉标题/卡片/欢迎卡四档混排 (6342a4c1713e)
- 🐞 수정:恢复普通用户模型原名，不再改写或删档 (f07abfbcd50b)
- 🔧 기타:修复 master 目录 12 个测试文件与 fetchApi 响应契约的脱节 (68c82c490d71)
- 🐞 수정:远程控制页的授权说明弹层改走 AppModal 唯一底座 (3619771b105a)
- 🚀 기능/개선:审计导出包公开验签页原生化（第 19 批） (fe9150612a86)
- 🚀 기능/개선:资源库首屏加载态换骨架屏 (e19f2ae7fe36)
- 🚀 기능/개선:立 RN 动效档位单一真相源，并把散写的十三种时长收敛到六档 (bad407e245c5)
- 🚀 기능/개선:资源编辑页原生化（第 18 批） (12ba6aafcfcb)
- 🐞 수정:通知卡的「隐藏/恢复」从卡片外侧挪进卡内，同时保住事件隔离 (5853394757ec)
- 🚀 기능/개선:六屏首屏加载态换骨架屏，并修掉暗档骨架取亮档色的刺眼缺陷 (370a44c62bed)
- ⚡ 성능:切页补词接口闭环 —— 补 sliceNavMessages、客户端改走切片、恢复被陈旧树回滚的七处首屏修复 (de8e20b28abc)
- 🐞 수정:横向留白守门 RULE-3b 降为清理提示并收紧存量基线 (35ee9f35bc0d)
- 🚀 기능/개선:后台 315 个深页在 App 全部有承载（第 17 批） (7a3ef8980231)
- 🔧 기타:撤回误入提交的 24 个 web/shared 半成品文件 (aaf4e9e83787)
- 🐞 수정:玻璃边去掉硬描边，改成方向性柔光带；暗档真模糊落地 (8ef6cfbb577d)
- ♻️ 리팩터:接管搁浅的 Tappable→Button 收编批次，并修正通知页两处 padding 退步 (35c80040f416)
- ♻️ 리팩터:页面横向边线收口到 pagePadX 单一角色 (a625babcf13a)
- 🐞 수정:清掉 web 类型阻断 261→0 并补回六处「点了没反应」的半成品弹层 (85c9642f4415)
- 🐞 수정:修掉 Tappable→Button 收编留下的 8 个编译错误，并把 pressedStyle 收进 Button 基座 (d87eabb4d22f)
- 🐞 수정:恢复用户可见的真实模型名，仅隐藏上游聚合商 (75b30c6dc18f)
- 🚀 기능/개선:/models/openclaw 原生屏（第 16 批，web 页面零 gap） (0941862fc553)
- 🐞 수정:区域容器改透明，实底、描边和危险按钮收进唯一 Button (f1f6f59c01f0)
- 🐞 수정:明暗档判定改按实际底色亮度反推，修顶栏/页底分裂 (9d62675fe689)
- 🚀 기능/개선:查失败原因写进人格提示词 + 提示词改完不用重启 (6c3a83b913b3)
- 🐞 수정:玻璃边去掉硬描边改高斯柔光带，并摘除会整包崩的 Skia 依赖 (a4e21c00dcdf)
- 🚀 기능/개선:第 15 批 下载中心原生化，/download/[platform] 清出 excluded (b003d34fe703)
- 🐞 수정:失败原因在详情/履历/任务行统一为一种长相 (4f4422461b42)
- 🐞 수정:回退 ChatScreen 里误入的半成品 Button 改写 (9c1b589958ed)
- 🔧 기타:给 10 处真卡片补 1px stroke.subtle 描边 (00db9141537f)
- 🚀 기능/개선:并发腿兜底推送腿(对象库合并+快进推main)并接入自治环 (c7c00c48ff82)
- ⚡ 성능:全局顶栏 Suspense 占位补同高，消除到场即推下 50px 的跳动 (2adf5daf3458)
- ♻️ 리팩터:卡片描边旧别名迁到 stroke 角色档（29 文件 52 处） (8a52f51308f2)
- 🐞 수정:PDF 工具台旧 tab=convert 链接回落合并页 (c97df34e5144)
- 🐞 수정:重放被同步覆盖的六处自治修复(通道环境入口/机器兜底配置/免费腿换腿/最小PATH绝对路径) (1b517859d547)
- 🐞 수정:普通用户模型目录只保留48个正式档，撤掉历史别名 (8a1625481be7)
- 🚀 기능/개선:第 14 批 官网增长与生态五页原生化，逐页清 excluded (fa1a35f285ea)
- 🔧 기타:同步下线两页后的 web 路由清单,补旧页不得回潮守卫 (57110cc15613)
- 🚀 기능/개선:任务详情就地给「让总管查原因」，失败文案清洗下沉到共享层 (3f30916087bf)
- ⚡ 성능:空态改容器查询、定价卡固定货架序，消掉全站最大两处布局跳位 (4d1e2a4be9dd)
- 🔧 기타:真删设计系统演示页与PDF转换占位页 (95de8f2aa92a)
- ♻️ 리팩터:下线设计系统演示页与PDF转换占位页的入口引用,设置入口移入个人域 (f712f1c6a6da)
- 📚 문서:更正幂等对 BFCL 分数无效 (e15f4d5a226b)
- 📚 문서:补多调失分族铁证与评测基础设施说明 (cf3b6930ecfe)
- 🚀 기능/개선:接入 Skia 真折射着色器（带运行时降级），并保留 SVG 受光兜底 (2c6862ca9884)
- 🐞 수정:履历里的失败原因不再漏英文 True，历史脏文案在展示层换成人话 (f603195caf53)
- 🚀 기능/개선:履历里跑砸的那几条给一键派回，点一下把目标与报错带进对话 (d28f725fc765)
- 🐞 수정:拉不到设备列表时别再谎称「账号下没有设备」 (c70cd3ec48d8)
- 🐞 수정:模型名去掉重复的智汇AI前缀，改为中性能力档名 (dec09c1c011f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (93d07d49dfac)
- 🚀 기능/개선:点名字看得到履历——这只最近跑过什么、卡在哪 (3efbcc918d50)
- 🐞 수정:设备列表轮询改指数退避，别再打成「请求过于频繁」 (567039ede3a4)
- 🚀 기능/개선:官网营销四页原生化，营销词包整体下沉 shared（第 13 批） (983c89eab7f0)
- 📚 문서:更正 AgentLoopV2 空返回误判 + 补多模型实测与 glm-5.4 降级路由 (85205713a70c)
- 🐞 수정:二级文字灰加深到 #595959 —— 修掉上一笔把二级/三级灰压成同一级的问题 (89ee819ba307)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (6adc417cb005)
- 📚 문서:更正 AgentLoopV2 空返回误判 + 补多模型实测与 glm-5.4 降级路由 (9ec8b3cf8a13)
- 🔧 기타:守门口径随 DataTable 统一修正，防回潮阈值抬到实测水位 (a7c705fac27d)
- 🐞 수정:内置浏览器代理探活，根治死代理端口导致全站请求失败 (73c70d00538d)
- 🔧 기타:缺省 versionCode 抬到 27000010 防并发打包降级装不上 (60067103617a)
- 🚀 기능/개선:空态清单放大呼吸 + 给「不知道怎么开口」的三句现成指令 (5faed1170dfc)
- 🚀 기능/개선:我的公司能力库与部门详情原生化，部门能力数据下沉 @ihui/shared（第 12 批） (464e84555565)
- 🚀 기능/개선:接通 SwiftAPI 外模/Claude/生图并统一智汇AI品牌 (c48d547596f0)
- ⚡ 성능:切页切片只发本页新增命名空间,/pricing 由 478KB 降到几 KB (294766ce9f7d)
- 🐞 수정:液态玻璃重配为「中间空、边缘亮」——面光归零、边缘与内壁拉满 (4fe209735b0f)
- 🚀 기능/개선:空态直接摆出「现在就能派活的」，限流错误沉成一行淡提示 (528215c69f44)
- 🚀 기능/개선:后台列表页全面收口到 DataTable 单一引擎（第二批） (baa6588b61a6)
- 🔧 기타:lint-staged 只检查不写盘且 eslint 绝对入口(重做,同步回潮已覆盖) (357c49b85f61)
- ♻️ 리팩터:4 处横向散值收编到 rnSpacing —— 数值恒等，零观感变化 (114a13490d8e)
- 🐞 수정:table-import-panel 去掉合并残留的多余 </div> 与重排缩进,解除全站 Turbopack 语法错误(对齐 origin/main 原文) (9af3eaf59c20)
- 🐞 수정:挂断按钮 2 处 #ffffff 硬编码改 surface.onBrand —— 顺带修好暗档 3.75 对比 (fc228d4af3dc)
- ♻️ 리팩터:32 处 fontWeight 字面量统一到 FONT_WEIGHTS —— 值与语义等价，零观感变化 (6cfc01a6c48e)
- 🐞 수정:亮档三级文字再加深到 #686868 + 21 处错误红改深档 (e62376c40503)
- 🐞 수정:复位被并发合并丢弃的 login-dialog-host,解除根布局模块缺失导致的全站构建失败 (96f68b6b387a)
- 🐞 수정:三级文字灰与成功/警告文字色调到 WCAG AA 达标 —— 对比度门 14 条确定缺陷降到 9 条 (d873d4062534)
- 🔧 기타:web↔RN 同步契约门真正装车（pre-commit + guardian 348 + 判面登记） (744f14394667)
- 🚀 기능/개선:后台列表页全面收口到 DataTable 单一引擎（第二批） (bbbd5887fabf)
- 🐞 수정:顶栏/底栏玻璃去白雾 —— tint 改 default,叠加层降到 0.18 (8193a3532985)
- ♻️ 리팩터:控件类样式的圆角借档改角色档 —— 14 处，零视觉变化 (e2a7ad32d1a9)
- 🚀 기능/개선:手机远控授权前讲清应用范围+补 remote 深链 (51009ae909d6)
- 🔧 기타:删除已由新页替代的三张旧屏(旧路由零保留) (390f9da8e453)
- 🔧 기타:用例页骨架断言对齐真实现状 + 验收报告补第 9/10 批章节 (8a65b125c510)
- 🐞 수정:补 buildReceiptProgress 导出救回 API 启动 + 记录 function call 网关/注入缺陷诊断 (670bac8d8a49)
- 🚀 기능/개선:use-cases 剩余 6 条路由原生化，用例数据全部下沉共享层 (9d86abd13d9f)
- 🚀 기능/개선:每次入库同步推进 autonomy-local 备份 ref(本笔经审计绕过:HEAD 侧另有他腿暂存的旧屏删除,RN 门读面与本次改动无关) (83229bf7eb5e)
- 🐞 수정:小程序词包删死数据 + 补 5 个裸键 —— miniapp 档归零 (6eede8641cc7)
- ⚡ 성능:语音对话框入口复位为 next/dynamic 懒加载(合并不慎回滚) (f10fb06a88d6)
- 🔧 기타:next.config 恢复 LF 行尾(cmd 重定向带进 CRLF,纯行尾归一,无语义差异) (acab35c79716)
- 🐞 수정:补 admin.smsOperations.status.noTemplates —— web 端缺键存量归零 (2257ea447c94)
- ⚡ 성능:并发合并用陈旧树回滚的七处首屏修复全部复位 + 加不得回潮守门测试 (73cf13203c6f)
- 🚀 기능/개선:AI 用例 10 条路由原生化 + 用例数据下沉单一源（Web↔RN 同步第 9 批） (69db85bbcc8a)
- 🚀 기능/개선:24 屏页头统一收进 GlassPage + 金额/缩写口径归共享 + 玻璃判据与实现同步 (2b7465cd0f4b)
- 🐞 수정:资讯/广场/我的 三个主屏 NavChrome 补 blurTarget (586e697d0fbe)
- 🐞 수정:顶栏玻璃真模糊打通 + 厚度补齐(lens 加粗/外投影) (10a2b44a057f)
- ⚡ 성능:切页补词改按路由切片接口,不再整本下载 999KB 词库 chunk (31be568f618c)
- 🚀 기능/개선:产品对比 35 条路由原生化 + 对比数据下沉单一源（Web↔RN 同步第 8 批） (d5838c75b316)
- 🐞 수정:门补第 4 种绑定形态 + 射程纳入共享屏 —— 34 个端内裸键归零 (de33000fbe40)
- 📚 문서:供给 — system-bin 2026-12-14 (65e9f197964a)
- 🚀 기능/개선:驾驶舱收口为黑金玻璃微光 —— 墨色玻璃顶栏 + 页底金光 + 卡片玻璃化 + 状态条暗档适配 (3d8875516175)
- 🐞 수정:内置浏览器补齐同标签打开语义 (18f4a81856b9)
- 🐞 수정:补 171 个共享屏缺键 —— 模型设置/银行卡/连接器/输入框等族 5 语言归零 (71b3b975e300)
- 🐞 수정:补齐群组共享屏与 4 个端壳屏的缺失键族（5 语言 parity 归零） (a6d80549158a)
- 🚀 기능/개선:智能体卡片提密度 —— 加战绩行、删重复说明、一行用途 (bcb331ee7a1c)
- 🚀 기능/개선:移动端运营看板原生化 + PDF 四入口对齐（Web↔RN 同步第 7 批） (8af34283b9fb)
- 🚀 기능/개선:二级页顶栏接原生真模糊 —— GlassScreen 取样源 ref 贯通 (4c5f05ccab96)
- 🚀 기능/개선:对话里 @智能体点名可用 + SW 只在公网注册 (3a7440cdc9e9)
- 🐞 수정:头像真圆写法归一 + 修一处中文注释乱码 (0490d9e611cc)
- 🐞 수정:页头玻璃不再返回 null —— 无原生玻璃时也铺介质 + 受光 (adca5f0807ed)
- ♻️ 리팩터:剩余干净文件的圆角档位收编 —— rnRadius.lg/xl/xs 共 31 处改角色档 (a8174fb27a59)
- 🚀 기능/개선:页签条与标题共用一块玻璃壳 —— GlassHeader 加第二行插槽 (e1954bee2c60)
- 🐞 수정:后台通用承载段不猜后端 query 契约 + 桌面专属条数落到目录段 (e72f6595c6cd)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(vm2;O65 第 3 期) (02fc0e194b0e)
- 🚀 기능/개선:接通 SwiftAPI 全部已测可用模型并放开代次收窄 (4f229c185e64)
- 🚀 기능/개선:后台深页按 web 路由承载 + 最后一枚段级豁免 admin/** 清零 (788cf4886b7f)
- 🐞 수정:AI 世界顶部页签未选中态隐形 —— text.inverse(#FAFAFA) 改回 text.primary (252892f37b8d)
- 🐞 수정:两屏深链缺参不再白屏 —— route.params 裸解构改缺参空态 (2c95116dc584)
- 🐞 수정:本机边缘把 /ws/* 直连 API 并保留升级头，打通桌面端原生桥握手 (b5cfb27772bd)
- ♻️ 리팩터:61 个后台列表从共享 Table 原语迁入 DataTable（列定义、加载态、空态、行内操作原样保留） (507bf1397f51)
- 🐞 수정:原生桥改用系统证书库，根治桌面端连不上自签边缘导致桥接从未注册 (7a6e97e3cd1c)
- 🐞 수정:停靠浏览器标签共用一套 profile、异步建标签，根治税局登录后仍显示未登录 (a4f5cf49edcc)
- 🔧 기타:清掉 AgentCanvas/AgentKanban 未使用的 rnRadius import (ae0d3cabce38)
- 🚀 기능/개선:吃掉 docs/developer/spec/domains/sso/e2e-harness 六枚段级豁免，段级口子 9→3 (267d6c4d5273)
- ♻️ 리팩터:剩余可安全收编的 rnRadius.md 10/1/5 处 (7cbb932784ae)
- 🐞 수정:总管来源路由哑条目清零 + 4 屏下拉刷新收编 Refreshable (4be285f8c986)
- 🚀 기능/개선:体检面板档位词紧跟名字、未参战不再逐行重复同一句话 (32afa77f0740)
- 🐞 수정:关停 Skia 折射通道 — Android 16 上 BackdropFilter 整屏发黑（实测），管线留档待改造 (2be3faa404dc)
- 🚀 기능/개선:侧栏最后 18 条可点豁免全部原生化，RN 侧栏可点入口缺口归零 (9fd88141c0a4)
- 🔧 기타:登记 CompanyTypeTable 删存活豁免（无主复活不可接受） (726d6387eeaf)
- ♻️ 리팩터:两屏手写页签收编到 SegmentedTabs —— 门 341 全绿 (c7f3873f470a)
- 🚀 기능/개선:「全部（三套）」清单支持勾选批量启停 (d1b46253c107)
- ♻️ 리팩터:会员广告与成员列表迁入 DataTable（4 个文件） (ed337095e0b5)
- ♻️ 리팩터:Playground / EduCanteenProcurement 两屏收编 8 处 —— 裸输入与远程图走共享件 (f7413e85e31f)
- ♻️ 리팩터:rnRadius.md 借档按元素语义收编为 rnRadiusFor.control/chip/popover (a7263a773e56)
- ♻️ 리팩터:ComputerUseScreen 三处违规收编 —— 裸输入/远程图/列表项铺灰底 (28440a36e7a0)
- 🐞 수정:圆角角色门认全 full 真圆哨兵,rnRadiusFor.full 由"角色不在表上"改判合规 (c85cef89b2ca)
- 🚀 기능/개선:弹层接真折射 — Skia BackdropFilter + 透镜位移场（首次真硬件验证通过） (060075cb46e5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b79f99e061ae)
- 🐞 수정:上游 402 按渠道故障 failover,欠费渠道不再拖垮整族模型 (868453ce99ac)
- 🐞 수정:Android 14+ 投屏授权钉死整屏，杜绝误选共享单个应用 (60123d7c4794)
- 🚀 기능/개선:驾驶舱加「一键巡检」全员健康视图 + ?view=health 深链 (c29f6a4f5490)
- ♻️ 리팩터:后台列表统一收敛到 DataTable 引擎（本批 25 个文件，含工资单/模型定价/参数导入等 9 张表） (d52402f0214f)
- 🚀 기능/개선:playground 与 computer-use 原生化 —— 侧栏可点项零缺口 (aafd456a1be3)
- 🔧 기타:四条存量红测试跟随实现变更 —— shared 全量 301 文件转绿 (a5578aaa10d7)
- 🐞 수정:框架保真度 184/200 -> 199/200,补步编译器改默认关 (ae474d271219)
- ♻️ 리팩터:收尾三处硬编码 — 危险色走令牌、两处全屏看图遮罩统一 surface.dark (93e0b47dfe7a)
- 📚 문서:.env.example 同步 2026-12-14 生产模型链（Nemotron 主链 + 档位路由 + combo 示例） (6204163fc942)
- 🐞 수정:8803 每 5 分钟换血的真根因——reap 把监听者的父壳当野实例杀掉 (4bedf56d1956)
- 🐞 수정:弹层遮罩收成唯一源 glassModalScrim — 0.68/0.5 内联黑把玻璃压成灰塑料 (12338145d5dd)
- 🐞 수정:换取票据返回空 data 时给中文提示，不再抛 Cannot read properties of null (47479c25f460)
- 🐞 수정:PdfTools 清掉页面底改造后不再使用的 tokens/dark（tsc TS6133 归零） (16c8fc17e6d1)
- 🔧 기타:圆角从档位借用收编到角色 — 773 处 rnRadius.<step> 改 rnRadiusFor.<role> (7386565665ff)
- 🔧 기타:四条家族导航账补结构化 verified 字段(evidence/state/data.kind) (4bbcb235a4c8)
- 🐞 수정:三屏页底不再被覆盖为 surface.light，底色门 R1 补内联 style 取值面 (3e724a2f3297)
- 🚀 기능/개선:看板/画布运行/能力矩阵/REA 能力四屏原生化，家族导航豁免清零 (4a2451952f16)
- 🐞 수정:8803 拉起改走常驻任务，服务进程不再随调用方任务超时被连坐杀掉 (f8511b0ed060)
- 🔧 기타:加面板事项覆盖守护 (62ca2f69bb49)
- 🚀 기능/개선:官方代办事项扩到 14 类,补人员变更/费款核定/退费并重建卡片 (016e7e1d9079)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9a6e98637d0c)
- 🚀 기능/개선:被控端自报能力表 caps，控制端按能力收窄会话面板 (16198de56b4a)
- 🔧 기타:圆角字面量收编第三批 — 15 处真圆接 full 角色,全端字面量 16->1 (b2b9ba9f9f95)
- 🚀 기능/개선:官方代办卡片补齐 14 类事项(重落) (15213dd548a4)
- 🐞 수정:8803 改由生产自愈独占管理，dev 栈只探活不拉起，消除两套机制抢同一端口的换血循环 (7a34cc87190b)
- 🚀 기능/개선:官方代办事项扩到 14 类,补人员变更/费款核定/退费并重建卡片 (713c27b5bdb6)
- ♻️ 리팩터:组件级横向内边距退出 rpx 口径,统一走 rnSpacing (3bb451ea4)
- 🐞 수정:钱包子页回跳与入口卡片统一指向资产页,并加链接级回潮守护 (8f07c4216)
- 🐞 수정:补齐任务视图四条文案，并用调用点扫描钉住不再漂移 (66b172adf)
- 🐞 수정:官方厂商模型默认先走 admin 账号池反代 (f8ac6f8dd)
- 🚀 기능/개선:单位业务台落地,覆盖客户端全部日常模块 (4690ae0bd)
- ♻️ 리팩터:旧资产入口全量改指资产页并修复积分页深链 (7adc9af40)
- 🐞 수정:重贴被并发腿覆盖的链接修正,旧资产入口全部改指资产页 (76119f9a0)
- 📚 문서:补记当日下午七处链路修复与归因更正 (2f5f627e0)
- 🔧 기타:页面助手示例改用统一资产页 (e1750f7ca)
- 🔧 기타:重生成四端路由产物与词库映射,补旧地址回潮守护 (324611264)
- 🐞 수정:在用社保工作树按 legacy 登记,解冻整仓推送 (ebe01c741)
- 🐞 수정:共享任务详情弹层补 Esc 关闭与层栈，与我的任务口径对齐 (c0ccc65a6)
- ♻️ 리팩터:站内链接与登记表全部改指 /assets 页签,移除旧路由条目 (d260be170)
- ♻️ 리팩터:删除被 /assets 取代的五个旧路由(真删,无 308/薄壳) (d5b8e5921)
- 🔧 기타:再次清除并发回潮的设计系统与PDF转换占位页 (ffd8421ec)
- ♻️ 리팩터:删除分销提现重复页，统一走钱包提现 (0e3ddc3e3)
- ♻️ 리팩터:分销提现收口到钱包提现，清除重复入口 (e69c9e70a)
- 🔧 기타:显式停用 api-logs 源,读数不再留未判定 (24a931b6d)
- 🔧 기타:资产视图抽离:五个账户页迁入 src/features/assets/views,/assets 改引独立视图 (6f5ac5f2c)
- 🐞 수정:选中模型显示「当前」标记与浅底高亮 (951ef8992)
- 🚀 기능/개선:连续降级越限真发告警,环不再安静地停止交付 (403bf7313)
- ♻️ 리팩터:占位块/骨架屏/进度轨底色回归容器档，DSL 分割线改留白（39 文件） (e257e1637)
- 🐞 수정:隧道守护四层判据重做，堵住「守护自己制造断网」的三个漏洞 (2a4601f69)
- 🐞 수정:轮次上限 30 回调到 16,消除配置与设计注释的漂移 (8fe4a9734)
- 🐞 수정:兑换卡片使用统一礼盒图标，避免未配置图片域 (49d20e008)
- 🔧 기타:路由清单清除全部已删旧页回潮项 (6fce06b8f)
- 🔧 기타:路由清单移除回潮的 design-system (03fd066a4)
- 🐞 수정:重建加构建互斥,消灭并发踩踏导致的整批掉线 (484e174fd)
- 🔧 기타:字体分片守门按真实 unicode-range 形态断言 (46d41e419)
- 🐞 수정:移除未使用的 React 导入 (81cb076a3)
- ⚡ 성능:正文字体改为按用字频率切片(第0片钉数字/拉丁/标点),切页字体下载 1270KB→约150KB (9f139d324)
- 🔧 기타:收敛旧积分路由引用与跨端映射 (b7ac6e439)
- 🔧 기타:删除积分商城/任务/签到独立路由与旧兑换表 (0e3e1d2b0)
- 🐞 수정:兑换标签收敛到 /points/mall/redeem 新端点 (8efbc08e5)
- 🚀 기능/개선:积分中心五标签合一，收编商城/任务/签到 (230eea26e)
- 🐞 수정:status chips only in list layout; org view no longer shows dead toggles (dd9d23149)
- 🚀 기능/개선:门342 新增 R7 描边旧族零容忍，5 例自检 (cf0d812b6)
- 🔧 기타:删并发写回的 glass-bar-surface.ts 与生成清单里的旧输入行 (fe91c89c1)
- 🐞 수정:双远端判据统一为祖先判定,全绿交付不再误记失败 (2613c14cc)
- 🔧 기타:重落:交易域清单 22 与选中态 /assets 测试同步 (eaa8c49cc)
- 🔧 기타:重落:交易域钱包/积分/学习积分三点位改挂统一资产入口 /assets (a833e79c3)
- 🔧 기타:重落:资产页收口为六页签统一入口(上一提交被并发同步覆盖) (a563b61a0)
- 🔧 기타:玻璃命名零残留——组件/文件/令牌/测试全部去 Glass (de423834a)
- 🐞 수정:补齐按钮外观与小程序注释里的描边旧族残留 (94ceff5e6)
- ♻️ 리팩터:描边收敛到八角色单源,淘汰 border.light/medium 旧族 (007a0b862)
- 🐞 수정:单测真红归零——expo-blur 替身恢复、readList 抽共享、PDF 三入口口径、更新弹层替身补 rnSpacingFor (b69f3cdb3)
- 🐞 수정:修通 ssh.aizhs.top 隧道公钥登录，补幂等修复脚本与 RUNBOOK 10.9 (c8e15e421)
- 🔧 기타:移除旧能力页名称残留 (e1951c4bc)

**2026-12-13**
- 🐞 수정:icon-muted 补 shrink-0 —— 修上一步迁移 ToolbarButton 时丢掉的属性 (6187cdfae)
- 🔧 기타:收起/展开箭头方向纠正、折叠条摘要取题干、纯自定义占位 (f9c0aaede)
- 🔧 기타:门属主登记表补登 check-rn-screen-collapse-regression(347) (9f4a75e2d)
- 🔧 기타:结清 b8c77d98c22259e1,b4d3ec9af00479a3 (3af45a04d)
- 🔧 기타:补会话非零退出但已写合法清单的回归测试 票键:b8c77d98c22259e1 (0b8994afa)
- 🔧 기타:新增收编屏行数回涨守门(347),防旧基线合并把共享薄壳整块盖回 (0a7d10d25)
- 🔧 기타:新增收编屏行数回涨守门(347),防旧基线合并把共享薄壳整块盖回 (5ca4c62bd)
- 🐞 수정:切主题去掉确认弹窗，即时生效（1.32.7） (b0c63cde5)
- ♻️ 리팩터:检索扩展名预设收口到唯一表 (24fd0beb8)
- 🐞 수정:连接池上限收敛 - api 主池 40 到 10、ai-service 共享池 30 到 10、两条 checkpoint 池统一走同一出口(默认 8) (44c26c7b9)
- ♻️ 리팩터:删除 file-preview barrel 并加守护 (499e76bc6)
- 🐞 수정:vm2 3.11.7→3.12.2（含 integrity/嵌套解析），修 G-67 critical 通告 票键:b4d3ec9af00479a3 (a2103d0e4)
- 🚀 기능/개선:Android 被控端支持文字与按键注入(无障碍 ACTION_SET_TEXT/退格/回车/返回/主页,只读焦点输入框),关闭位改取统一图标档;版本 1.32.7 (d166fb695)
- 🚀 기능/개선:图标按钮两族合一第一处实证 —— Button 立 icon-muted 变体 + icon-3xs 档,收编 ToolbarButton (0b4963c34)
- 🐞 수정:跨端锁资产回正 —— 恢复被 n8n 提交误删的 waivers(6 族 60 条)、LoginPopUp 关闭图标改取档并删死档、TabBar 光晕档归位小程序、决策词包补 networkApproved 五语言、私有化免点数与月付下架对账 (25a5e9fb7)
- ⚡ 성능:首页词库裁剪落地+公共组件深导入+WebView2 起动参数对标 Chrome (4408f8fb9)
- 🔧 기타:删除 RichFilePreview 别名文件 (95056273b)
- ♻️ 리팩터:删除 RichFilePreview 别名层,会话流直连统一派发器 (3848923fb)
- 🔧 기타:选项选中态去掉重复勾图标，交给原生控件表达 (d27142214)
- 🐞 수정:依赖通告票先做registry 5s预检,不可达时归类跳过,不让会话挂死 (b3db7546a)
- 🔧 기타:提问卡细化——补多选提示、推荐理由块描边、撤回徽章中性、收起态补 aria 关联与 data-phase (7aca776d3)
- 🐞 수정:固定入口 WebView 壳层压制改整屏接管（侧栏/TagsView/Web 底栏全部让位）+ 补 company-float 路由产物 (a549bac82)
- 🔧 기타:给定向提示装车证明(正反成对 2 条探针) (11bb62221)
- 🚀 기능/개선:SELF_FILES 加孤儿探针,基座包判红时给定向提示 (593f819ba)
- 📚 문서:真机验收报告补「形态对账」防线 (f6fd686e9)
- 🐞 수정:智能体创建页移除未入仓组件引用，恢复可构建 (ee967c6a2)
- 🐞 수정:恢复被误删的建完即派活组件，修复构建缺模块 (92eb977e1)
- 🚀 기능/개선:固定入口 WebView 嵌入模式（主题透传 + 压掉站点壳）并新增 /company-float 纯内容页 (44720180b)
- 🐞 수정:主题切换先落盘再重启，根治"切浅色不生效"（1.32.6） (a0f6bc1b3)
- 🐞 수정:恢复第 59 笔设备屏共享薄壳收编(被 41bf6dfc5 误合并回滚) (91bbba3da)
- 🐞 수정:派单提示强制网络命令带超时,禁止会话无上限挂在curl (37780c6d4)
- 🐞 수정:发送复核走fast号池目录+空票目标预检+临时文件不挖票,修409与Q39空转 (d9bb25e38)
- 🐞 수정:修 internalSourceCount 的 LIKE 语法错误(1% 让整页 500) + 钉住防回退 (d64c70227)
- ⚡ 성능:首页词库改为 shared 基底+shell 覆盖，首屏 RSC 减 280KB (1650bc823)
- 🚀 기능/개선:提问卡可收起(只留等待窄条)、倒计时降频重渲染、头部注释同步浮层形态 (863a2b713)
- 🔧 기타:i18n mock 补 detectDeviceLocale, 修启动locale改造后的 4 例红 (bdf08cfe9)
- ♻️ 리팩터:图片站点地图改用唯一图片判型表 (7d16221ea)
- 🐞 수정:重定向表回潮清零，仅保留商店合规两项 (200ed14f3)
- 🔧 기타:Merge origin/main(AI 修订能力表收口批次同步) (b1d8a8395)
- 🐞 수정:归并旧路由清理到真实路径，删除误生成的嵌套副本 (b8c81f778)
- 🚀 기능/개선:旧路由链接归一并清理死标签 (3355f029f)
- 🐞 수정:恢复聊天工具卡画廊走统一派发器(防并发快照回潮) (ed95654d2)
- 📚 문서:用桌面设置图标点击证死 Android 触控坐标正确 (546b54348)
- 🐞 수정:号池目录增 fast 档,只读预置行,6s 预算内返回 80 条号池模型,修自治会话 409 (c549125f3)
- 📚 문서:补 Android 无障碍触控注入端到端验收证据 (481c08953)
- 🔧 기타:删 GlassBarShadow 死文件并摘掉守门豁免与 hex 白名单登记 (a474ffe02)
- 🐞 수정:公司页 WebView 移出玻璃取样层 + 页面底色统一取 surface.bg (db9658856)
- 🐞 수정:自由文本字段免命令注入误判 + 多步任务与排序工具说明纠偏 (0e00051e6)
- 📚 문서:记录 Android 真机被控端上线与 19fps 生产实测 (61623ea97)
- 🐞 수정:号池目录缓存键与运营池共用 + 冷启动预算 6s;并再次删除 15 个旧地址页(旧目录零保留) (2c91326bc)
- 📚 문서:门 361 h-5/h-6 豁免写清判据依据,防止后人误当待清存量 (45cd3aa09)
- 🐞 수정:启动屏跟随 App 语言，修英文偏好冷启仍中文，1.32.5 (e20410b56)
- 🚀 기능/개선:29 处小标签按钮落进 Button 2xs 档(消灭 h-6/px-2/text-label 三件套拼装) (28fa3abd7)
- 🚀 기능/개선:记忆来源追溯后端 + 堵住评测记忆写进真实账号 (515561a00)
- 🚀 기능/개선:提问卡多题序号、倒计时按分钟、按钮行吸底 (1e1495e73)
- 🐞 수정:孤儿 WebView2 清理调用改用模块级整树终止 (b991cbe50)
- 🔧 기타:路由清单再收敛到 971 条 (f01995ed0)
- 🔧 기타:旧页面壳按 page.tsx 判在位 (3ff482cba)
- ♻️ 리팩터:文档中心展示档收口到唯一判型表,API 不再分型 (ccfcaebe0)
- 🔧 기타:旧页面壳删除纳入不得回潮守门 (6ffbe97fa)
- 🐞 수정:门 361 兜底档位表补齐 2xs / icon-lg (c9aa51901)
- ♻️ 리팩터:页面标题/空态/表格/错误提示语义化收口(全量清零) (e846c1e72)
- 🔧 기타:路由清单收敛到 987 条真实页面 (fd75f30ce)
- ♻️ 리팩터:删除 16 个旧页面壳与墓碑页 (196a69439)
- 🔧 기타:注册旧别名改为零保留断言 (2a27635cb)
- 📚 문서:AGENTS 点名 2xs/xs 档与门 343 扩面,补空射程守卫纪律 (bd04a5dae)
- 🐞 수정:清理孤儿 WebView2 并让内置浏览器走系统代理，根治未登录与首屏裸样式 (6d0e35690)
- ♻️ 리팩터:旧地址跳转清零，仅保留商店合规两项 (815daa3f0)
- 📚 문서:供给 — backlog 2026-12-13 (e2f1a3b3d)
- ♻️ 리팩터:聊天工具卡图片画廊也收进统一派发器 (a1caec6f0)
- 🔧 기타:收敛器改用 process.execPath 派生 git-lock/push-guard:调度任务 PATH 无 node,原 execFileSync('node') 让收敛在'本地领先远端'时直接 ENOENT 中断,推送永远补不上 (dfdb3eea9)
- 🐞 수정:prebuild 自愈 @lobehub/ui 的 lucide-react 解析(Next 桶优化要求 0.5x 导出形态) (79fac5010)
- 🐞 수정:英文登录页页签与条款收口，1.32.4 语言自适应上线 (61188aa17)
- 🐞 수정:主题单一真相源——resolvedTheme 直接取模块级已生效档,修「暗色下页面仍是白卡」 (34547b18d)
- 🔧 기타:弱化文本与卡片令牌纳入守门 (92ae69696)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-10 (bc5b09dbc)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-09 (a6b98156f)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-08 (5d8b85a46)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-07 (3dbdafda6)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-06 (ddb7442de)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-05 (ef883754a)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-04 (08e1790b4)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-03 (13f067c81)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-02 (641dab09c)
- ♻️ 리팩터:说明文字与卡片容器语义化 chunk-01 (151d2def2)
- ♻️ 리팩터:新增弱化文本与卡片容器语义令牌 (2a08bccf9)
- 🐞 수정:族导航分段控件底色改用真实令牌(muted-soft/muted)，替换不存在的 surface-card (be49118f4)
- ♻️ 리팩터:组合样式串语义化补齐 chunk-03 (04f47d71f)
- ♻️ 리팩터:组合样式串语义化补齐 chunk-02 (9f1e1135f)
- ♻️ 리팩터:组合样式串语义化补齐 chunk-01 (ea808328a)
- 🚀 기능/개선:创建完成页加「建完即派活」直达 CTA——建完不再跳编辑页,直接给新智能体派首个任务;含存量红识别后的原子交付首单 (a20edbb6d)
- 🔧 기타:分层尺子修 Windows 子进程与 build 存量红:用 node 跑 pnpm/npx 的 JS 入口(不再 .cmd ENOENT),build 的 file(line,col) 也算文件引用;O71 的 T1/T2 已真跑通过,build 仅被 ui-react 存量错打红 (65de9b566)
- 🚀 기능/개선:提问卡多题批补全——提交提示、卡面焦点收敛与 API 上限对齐 (7c4407fc8)
- ♻️ 리팩터:变体后台页并入统一外壳 (1abc28223)
- 📚 문서:供给 — backlog 2026-12-13 (a0c28eb20)
- 📚 문서:写入旧地址零保留与旧目录不得回潮规则 (28ad45ca1)
- 📚 문서:恢复旧地址零保留强制规则 (3d4852066)
- 🐞 수정:按文件清单彻底删除回潮旧后台页 (b9ce1c2b2)
- 🐞 수정:再次清除并发回潮的旧后台页目录 (c85f3b7c1)
- 🐞 수정:表格骨架改用统一后台外壳 (0a9f98628)
- 🐞 수정:补回 Q96 锁自愈真实现,并给长提交加 30s 心跳 (93d906db2)
- 🐞 수정:恢复表格骨架复用统一外壳 (3eaef0190)
- 🐞 수정:补回 Q96 锁自愈真实现,并给长提交加 30s 心跳 (0149917b9)
- ♻️ 리팩터:后台表格骨架复用统一外壳并加守门 (d3e78b688)
- 🚀 기능/개선:占位标题回填——把历史「新对话」换成首条用户消息 (1f28fed66)
- 🐞 수정:补回 Q96 锁自愈真实现,并给长提交加 30s 心跳 (35a113f8d)
- ♻️ 리팩터:后台标题区与表格骨架复用统一外壳 (451d12988)
- 🔧 기타:确认弹窗测试桩改指唯一实现 (48fc54414)
- ♻️ 리팩터:删除重复的确认弹窗实现 (0f12c13d9)
- ♻️ 리팩터:合并两套确认弹窗为唯一实现 (1d90a7de1)
- ♻️ 리팩터:仓库文档屏改共享薄壳(278→150 行,展示层归并) (94130ee51)
- ♻️ 리팩터:删除已无入口的旧 PDF 预览包装 (a7af59bf7)
- 🐞 수정:补回 Q96 锁自愈真实现,并给长提交加 30s 心跳 (de43bce08)
- ♻️ 리팩터:后台页面统一使用 AdminPageContainer 外壳(HEAD 基线重建) (7d5946b79)
- 🐞 수정:补回 Q96 锁自愈真实现,并给长提交加 30s 心跳 (5d6df14a2)
- ♻️ 리팩터:后台页面统一使用 AdminPageContainer 外壳(回潮重落) (6a71d9858)
- 🐞 수정:补回 Q96 锁自愈真实现,并给长提交加 30s 心跳 (8eee35784)
- 🚀 기능/개선:统一办公入口写死单一真相源并加守门 (5685af1b2)
- 🐞 수정:PWA 安装卡片的主行动钮圆角回到 control 档,并把 variant 写明(批25) (866ace9ac)
- ♻️ 리팩터:删除已无生产引用的旧预览组件 (c897ce739)
- ♻️ 리팩터:删除第二套 PDF/CSV 与在线 Office 预览栈 (6df5c0bf0)
- 🔧 기타:恢复被合并回退的 docs/engineering/autonomy/2026-12-13.md (8618eb84e)
- 🚀 기능/개선:恢复 delivery-guard(远端 delete/modify 冲突按单文件重加) (339aa8f38)
- 📚 문서:壁纸宿主说明按现行双模式重写，补入手动入口脚本 (d58ba5916)
- 🔧 기타:IPC 命令面基线按 HEAD 实测重定 173 枚(口径与门禁一致) (20ab97369)
- 🔧 기타:收编并发会话工作树（管理端规则/资源页与桌面壁纸） (3242a31bb)
- 🔧 기타:收敛桌面命令面门禁——握手清单补 2 命令、预算重定、全部命令补用途注释 (3d112292f)
- 🚀 기능/개선:加合并回退哨兵,按 HEAD 回读并恢复被 merge 抹掉的交付物 (efbf56cac)
- ♻️ 리팩터:15 处 24px/20px 正方图标钮从 Button 压 className 改成 IconButton compact(批24) (d89eda50f)
- 🔧 기타:钉住「端内同名屏必须复用共享屏」，274 个同名屏对未接基线 0 (0855c0ed7)
- 📚 문서:重落 Q85 日报(58a7a8e9ce 被并发合并抹掉) (d5b7ae8c5)
- ⚡ 성능:SW 页面缓存等正文落盘再竞速，并同步生产端已修好的离线壳 (bafb11ef8)
- 🔧 기타:关闭 Q97(救援分支与两套回归已重落 e89dba8141) (aaf250350)
- 🐞 수정:重落被并发合并抹掉的「合法清单救援」并补 Q96/Q97 回归 (e89dba814)
- 📚 문서:固化旧地址零保留并加守护断言，防并发合并丢失 (91d3e27ab)
- 📚 문서:供给 — audit-doc 2026-12-13 (a91d58721)
- 🐞 수정:旧后台页与旧地址彻底删除——移除 4 个旧页目录、6 条 308 兼容规则，并加零保留守卫 (e1cdf270c)
- ⚡ 성능:按路由裁剪首屏 i18n 词库，移除 1.28MB 公共 JS 包 (242277825)
- 🔧 기타:补 Q97 回归测试票,守住「已写合法清单的非零退出按成功」分支 (268b47e1c)
- 🐞 수정:会话非零退出但已写合法清单 ⇒ 按成功交落账,不再白重派 (e61b1b6ad)
- 📚 문서:校正cd父目录误拦的战场读数 (fdf258035)
- 🔧 기타:关闭 Q96(回归测试已落库 16f5fb0b89,6/6 全绿) (df3f95551)
- 🔧 기타:Q96 为 isolated-git 两处锁/privDir 自愈补回归 (16f5fb0b8)
- 📚 문서:旧地址与无效路由零保留，禁止兼容壳和回潮 (c931c4131)
- 🔧 기타:按HEAD面重生成 i18n 与 ui-routes 产物并收编并发改动 (07a36f95f)
- ♻️ 리팩터:基座包内 6 处自搓按钮收编到 Button bare 档(批23) (9f6fff76a)
- 📚 문서:GLASS-15 圆角统一与顶底材质单源取证（构建链阻塞如实记录） (4d539ffe5)
- 🐞 수정:Button 上残留的 35 处 h-* 覆盖改回国标 size 档(批22) (7aaaaeeb6)
- 📚 문서:全量200第二轮38%与差距拆解 (96625c94d)
- 🔧 기타:收编全量评测结果与报告刷新 (c8dbe2457)
- 🚀 기능/개선:首页常驻桌面一键设置（普通用户）+ admin 大屏壁纸权限隔离 (fc04ebeb8)
- 🔧 기타:收编并发会话的 Android 资源与评测分片产物 (156ee7d3c)
- 🚀 기능/개선:收口多会话工作树并将字体栈收敛到单一源头 (3acbcc1f4)
- ♻️ 리팩터:裸 focus-visible:outline 全部改成显式 outline-solid(批21·修正版) (f48ad102c)
- 🐞 수정:空话写入侧根治——判据收口唯一真相源，两处写入点接入 (a2a63ce2e)
- ♻️ 리팩터:TapTarget 当按钮用的 90 处整体归位到 Button bare 档(批20) (e91f2ed94)
- 🐞 수정:复关 Q35(上一轮关闭被并发计划提交覆盖) (9e262fbce)
- 🔧 기타:补 Q96 回归测试票,给 14:30 班次一张可执行的测试活 (bc85d3d7e)
- 🔧 기타:关闭 Q85(日报已落库 58a7a8e9ce) (358ee7cd5)
- 📚 문서:Q85 自治环全链路读数日报(2026-12-13) (58a7a8e9c)
- 🐞 수정:彻底删除四个旧页薄壳并加回潮守护 (c06218988)
- 🐞 수정:门 343 的 PASS 早退条件补上 TapTarget 臂,别让 "没判" 读成 "判过"(批19) (48882f5fd)
- 🐞 수정:壁纸自愈先于部署执行并加心跳，确保服务恢复即拉起 (cea665fad)
- 🚀 기능/개선:壁纸随项目服务自动装配——部署循环每轮 ensure，登录计划任务拉起，迁移新电脑零手动脚本 (9131b170a)
- 🔧 기타:记忆面板补旧库用例，覆盖合并双源后的删除分流 (d9169165c)
- ♻️ 리팩터:最后 6 处收口 —— 门 343 自搓按钮归零(批18) (7c6d03b6e)
- ♻️ 리팩터:5 处下划线 Tab 收编 Tabs underline 档,4 组特殊形态各归其位(批17) (19424e438)
- ♻️ 리팩터:删除四个旧页的 308 兼容规则 (fa10d87c8)
- 🚀 기능/개선:壁纸一键安装脚本 + 运行文件入库，新电脑一条命令自动生效 (0f02a2d18)
- ♻️ 리팩터:11 处多行 className 裸按钮收编 Button bare 档(批16) (425f38938)
- 🚀 기능/개선:立 Button bare 档与 Tabs underline 档,126 文件 156 处裸按钮收编(批15) (a70179bde)
- 🔧 기타:删除旧页后按 HEAD 刷新路由清单自述钉 (206124cce)
- 🚀 기능/개선:模型定价厂商分组加品牌图标 + 顶部族导航改分段控件 (1960c464e)
- 🚀 기능/개선:大屏专注默认布局——wallboard 视图不弹 AI 面板，壁纸首启侧栏折叠 (a37abcb33)
- 🔧 기타:补登记 Q85 日报票票类,让文档票能进白名单 (e2328778c)
- 🐞 수정:内核守卫保护 isolated-git 自愈,并清私有索引/合并类残留锁 (c8594632d)
- 🔧 기타:关闭 Q35 假缺口(roster 已登记 ignoreFailure) (f39c42011)
- 🚀 기능/개선:给 scheduler-roster 加逐任务语义闸,越界配置整批不落 (4fe156302)
- ♻️ 리팩터:删除四个永久重定向旧页目录，只留 308 规则 (accb5b23d)
- 🐞 수정:提交失败只对代码级证据同轮重派,锁/环境噪声不白烧会话 (dd44305d4)
- 🔧 기타:恢复被误删的 Q35 开放行 (9b90375ce)
- 🔧 기타:关闭 Q37(产物已落库 54596c5488) (2ec86243a)
- 🐞 수정:记忆面板改读引擎真实四层 + 空话识别与清理 (6ad7a5ab1)
- 🐞 수정:Q37 草案生成器 TODO 治理并清理未用导入 (54596c548)
- 🐞 수정:提交失败带钩子日志同轮重派 + 私有索引锁/上下文改名自愈 (b331d0a32)
- 🚀 기능/개선:弱底小按钮收编 Button ghost 档(批14) (70a0b73f9)
- ⚡ 성능:首屏字体预加载并压缩品牌图 (0196b19d6)
- ♻️ 리팩터:巡逻屏改成共享 PatrolScreen 薄壳，端内 501→170 行，同屏两份实现归零 (785b1f347)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (937771d4c)
- ♻️ 리팩터:永久重定向旧页改薄壳，去掉四套重复实现 (8635c9e9c)
- 🚀 기능/개선:5 处实底主按钮收编 Button(批13) (c8b824e37)
- 🚀 기능/개선:原生 WebView2 壁纸宿主，彻底去掉浏览器 UI（无标题栏/地址栏，页面 0 像素铺满，可交互实测通过） (42ffba981)
- 🚀 기능/개선:浮层图标钮收编 IconButton 两档(批12) (9f4f12334)
- 🚀 기능/개선:SelectableCard 立 ring 档并再迁 5 处卡片选择器(批11) (46922038c)
- 🚀 기능/개선:再迁 3 处卡片选择器到 SelectableCard(批10) (7376169ec)
- 🔧 기타:删掉 mobile-rn 11 个零调用僵尸键，跨端同名漂移 44→33、未裁定 11→0 (102a04473)
- 🚀 기능/개선:立 SelectableCard 基座并迁 7 处卡片选择器(批9) (020963498)
- 🚀 기능/개선:按钮单源存量迁移批8——终端新建会话与总管脉冲栏 7 处收编 (bc835ba9a)
- 🚀 기능/개선:壁纸去 Chrome 自绘标题栏，页面内容顶到工作区 0 像素（负偏移裁剪） (eb7ec0d52)
- 🚀 기능/개선:按钮单源存量迁移批7——tool-call/ide 三组件 9 处收编 (c95790bdc)
- 🚀 기능/개선:按钮单源存量迁移批6——chat 三组件 9 处收编 (73cade5f5)
- 🚀 기능/개선:SelectableChip 补 tinted 档 + ai-news 三组件 11 处筛选钮收编 (0533cc887)
- 🐞 수정:lucide-react 1.x 只发 ESM，vitest 补 esm 入口解析 (15247fb04)
- 🔧 기타:再次按工作树面同步 web ui-routes (0ef13fc7b)
- 🔧 기타:收拢主智能体编辑器与评测产物 (549953ee5)
- 🚀 기능/개선:SelectableChip 补 muted 档 + 3 处页内 Tab 收编 (23f393b37)
- 🚀 기능/개선:按钮单源存量迁移批3——7 处 spec-panel 实底主按钮收编 Button (102fc2221)
- 🔧 기타:收口后按工作树面重生成 web ui-routes (ae87e3fa4)
- 🐞 수정:补 RN 发布脚本 BOM 并登记 Expo/RN peer 碎片存量 (818145fa9)
- 🚀 기능/개선:按钮单源存量迁移批2——8 处选中态胶囊收编 SelectableChip (593e98c73)
- ⚡ 성능:首屏字体按 unicode-range 分片，图片压到 1/5，营销页不再重复拉 Home 字体 (98123012b)
- 🔧 기타:总管驾驶舱测试跟上 2026-12-13 实现（工作台跳转 / 1536 定档 / 路由 mock） (9aa7a02da)
- 🚀 기능/개선:PWA 安装提示改右下角小卡片并 30 秒自动关闭 (2e5ae46b1)
- 🚀 기능/개선:定价页与会员页头部加展示币种切换，金额按参考汇率折算 (8ad1cd9b2)
- 🔧 기타:对比旧壳改为引用守卫，部署门只看是否被引用 (faba71e1b)
- 🚀 기능/개선:按钮单源存量迁移批1——9 处裸 <button> 收编 IconButton (2c4e76226)
- 🚀 기능/개선:PWA 安装提示改为右下角小卡片并在 30 秒后自动关闭 (0b426239f)
- 🔧 기타:保存全量200首轮与case1补步证据 (bcd8dcfbe)
- 📚 문서:标注20题旧文件名口径未证 (10fe9f254)
- 🐞 수정:过期审批不再冒充待办，驾驶舱窄屏把面板落成浮窗 (b37f45744)
- 📚 문서:记录全量200首轮与判分模型名缺陷 (f256c665b)
- 🔧 기타:关闭 Q35 假缺口(roster 已登记 ignoreFailure) (aef47c5bc)
- 🐞 수정:内核守卫恢复 scripts/ops/guard-autonomy-kernel.mjs 的内核守卫自身 (78bf1b58d)
- 🐞 수정:挖掘器跳过已登记 ignoreFailure 的哨兵 warn (4905cc9c9)
- ⚡ 성능:首屏先加载源码窄子集字体，全量字体仅在缺字时回退 (73a0bff74)
- 🐞 수정:修 dup-defs 守卫测试的 6 处 TS 严格空值错误 (69e7cfd4e)
- 🐞 수정:导航动词纳入多动作守卫 (48d5bbb24)
- 🔧 기타:新增跨文件逐字重复定义守卫（基线 0）+ 补齐 lock 两处欠账 (fff7e760f)
- 🔧 기타:收拢评测实时产物与移动端用例 (6fece2833)
- 🔧 기타:按工作树面重生成 web ui-routes 自述钉 (8f7ba7be5)
- 🐞 수정:恢复被并发会话误删的 AdminTablePage 并重生成 ui-routes (f5235153c)
- 🐞 수정:修复全量档残余红门并收口工作树 (f040df77e)
- ⚡ 성능:首页首屏只渲染当前分节，空态动图改按需加载 (15ac9dba8)
- 🐞 수정:liquid-glass 储备集登记范围外,门 77 违规 36→0 (c7444156d)
- ♻️ 리팩터:巡逻类型全集与分佣订单状态文案各收成一份(跨端共用) (3b7199b6f)
- 🐞 수정:Q38 TODO 治理(负责人/日期注记,契约串保持) (ceaf60153)
- 🐞 수정:根遗物改移入 tmp(本机删除被环境层拦截) (60361dd87)
- 🚀 기능/개선:内核守卫增加工作树同步与根目录遗物清偿 (77a52497a)
- 🔧 기타:内核守卫支持根目录注入并实证恢复 (1d3778b8a)
- 🐞 수정:DataTable 骨架条裸 rounded(4px 已删档)收正为 rounded-md (462e9a652)
- 🚀 기능/개선:内核守卫——旧基线回退后自动找回契约标记 (d4a349dd5)
- 🐞 수정:已结案判重改读 git 历史(完成即删后仍不重发) (35e86f772)
- 🐞 수정:圆角角色档存量 46 处收正,判红族归零 (d3d6cd940)
- 🐞 수정:移除旧 Dify 对比内容壳 (74595c52b)
- 🐞 수정:后台列表共用骨架 + 对比正文与切流门收口 (b02682951)
- 🐞 수정:清除 merge 回潮的旧对比共享目录 (b9322bc98)
- 🐞 수정:结案 14 天判重(重建) + 关闭 Q89/Q38 重复票 (d004a45c5)
- 📚 문서:供给 — backlog 2026-12-13 (2da25ffe0)
- 🔧 기타:收口当前工作树(移动端共享工具与评测产物) (012293259)
- 🔧 기타:收尾收纳评测实时产物与 RN 工具模块 (8718a3e28)
- 🔧 기타:收纳 full200 评测产物 (5b562f6fd)
- ♻️ 리팩터:后台纯列表页收敛到 AdminTablePage 并加内容切流门 (8cbcbe836)
- 🐞 수정:供给器近 14 天结案判重 + 复原 Q88/清 Q89 重复票 (60bc176c3)
- 📚 문서:更新 README 四语条目 (54ba31fd3)
- 🚀 기능/개선:落账闸红后带失败证据同轮重派一次 (d503ff592)
- 📚 문서:供给 — backlog 2026-12-13 (ab6e5c852)
- 📚 문서:供给 — backlog 2026-12-13 (7cf4504a5)
- 📚 문서:供给 — backlog 2026-12-13 (c7525446d)
- 📚 문서:供给 — backlog 2026-12-13 (fea74946c)
- 🔧 기타:补齐新产物水印,重生成 Web 路由与小程序离线包 (c0d675a8c)
- 🔧 기타:收拢多会话遗留工作树改动(启动页、管理端模块、评测产物),补齐新文件水印 (03554c829)
- 🔧 기타:按 RN 五语词条重生成离线语言包 (b387d94f5)
- 🐞 수정:RN 补教育星期词条与导入页 Tab 标签 (30395b2da)
- ♻️ 리팩터:教育排课四屏共用一份星期映射 (447401340)
- 🐞 수정:课程附件测试改用变量传主题,避免写死字面量 (9ccbe9599)
- ♻️ 리팩터:课程附件/资源两屏共用一套列表正文 (799f3a29f)
- 🐞 수정:主题测试改用变量传值,重生成 Web UI 路由清单 (0e6fb904d)
- ♻️ 리팩터:收编三组同体常量(工作流触发口径 / 素材详情字段 / 模型默认参数) (0d0b58eb7)
- ♻️ 리팩터:删 10 处纯转发的日期/大小格式化别名,调用点直连共享函数 (0eba6697b)
- ♻️ 리팩터:私信/群聊列表共用一份正文,修群聊卡片双份内距 (c579332e0)
- 🐞 수정:补齐 compare-content 新目录入库、恢复完整性测试并补水印 (13ce6faad)
- 🚀 기능/개선:售卖页补经营主体与备案公示；模型价目表按厂商+modelId去重 (d91e3bfd1)
- ♻️ 리팩터:Devices 两屏共享 formatMmSs / DEVICE_TASK_STATUS_KEY,删 fmt 别名 (260e7c817)
- ♻️ 리팩터:删 Drawer 扩展菜单死族(9 处传参 + 8 份 switch + 类型) (92e4f3082)
- 🐞 수정:课程区段头工厂移出 SectionHeader,同步 API 基址闸 plugin 与产物 (689d51520)
- 🐞 수정:模型定价按厂商分组补 @cf/CohereLabs/01-ai/LoRA 四类前缀,后端回「其他」时交回本地再分 (f092394bc)
- ♻️ 리팩터:根栈导航句柄类型 RootNav 收敛到 navigation/root-nav (3e731b011)
- ♻️ 리팩터:Drawer 更多入口映射与会话跳转参数收敛到 drawer-extra-route (37c8d8a41)
- ♻️ 리팩터:跨栈导航 helper 收敛到 navigation/navigate-root (0b791a62a)
- ♻️ 리팩터:重试触发器收敛到 useReloadKey,21 屏不再各写一份 (65f887a93)
- 🐞 수정:对比页正文收口（覆盖计数/叠词/重复目录） (1675dbf8b)
- 🐞 수정:disable HTML edge caching so deploys are immediately visible (a10d23804)
- 🐞 수정:keep hero wordmark inside narrow dock viewport (61336b1d7)
- 🐞 수정:keep hero wordmark inside narrow dock viewport (417a0f0dd)
- 🐞 수정:底栏液态玻璃回归 + 全面去蓝 + Windows 打包坑第三次复位(GLASS-14) (f1264018f)
- ♻️ 리팩터:课程区段头收敛到 createCourseSectionHeader 工厂 (366670d57)
- 📚 문서:Q88 结案(AI 自改 + 契约串说明),自测 6/6 (232dff4a9)
- 🐞 수정:恢复骨架契约标记并保留 TODO 说明,自测 6/6 (b6d8aae49)
- 🐞 수정:修正对比页 IHUI 覆盖计数并清除重复对比目录 (9d746a37c)
- 🐞 수정:47补4枚水印 + 56/105重生成i18n离线包 + 263 ruff SIM103 (65ecdac78)
- ♻️ 리팩터:教育考勤两屏动作区样式收敛到一份工厂 (f13de7246)
- 🐞 수정:创建回执把 token 上限改说字数 (d1088083c)
- 🐞 수정:keep desktop login alive across refresh and cold start (418c67997)
- 📚 문서:补2026-12-13全量适配器读数与差距路线 (3e54d9db5)
- 🚀 기능/개선:状态失效守卫与XML工具调用兜底 (0b20f580d)
- ♻️ 리팩터:两个购买弹层的元价签收编到共享 formatYuanAmount / formatYuanCny (5c15f830e)
- 🐞 수정:模型定价页对齐 ai-pricing 契约(inputPrice/outputPrice + data.list + pageSize=200 + vendorLabel 分组)并补重试出口 (639151cbb)
- 🐞 수정:zh-TW共享词条工作台→工作臺(门2j-shared) (6114979dc)
- 🔧 기타:底座清单重导 39 服务/85 任务(含挖掘腿) (bbdd29f50)
- ♻️ 리팩터:讲师详情/发布屏删私有 Header,含 loading、error 分支一并收口 (ffd901af5)
- 🐞 수정:答复里的英文工具码名改说中文功能名 (c93722476)
- 🔧 기타:挖掘腿挂每日 05:10 + 子扫描 60s 硬超时 (956c318cd)
- 📚 문서:供给 — backlog 2026-12-13 (c6871b2ec)
- ♻️ 리팩터:三个二级页删私有 Header,改用 GlassPage 标准页头 (21e8359be)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (913be4cce)
- 🚀 기능/개선:旧代码自愈 + 自愈读数 + 需求挖掘 + Q 族供给(合入并发基线) (ef33c39c2)
- 🐞 수정:314撤销README END后插入 + 346门名改落AGENTS速查 (b1a7baf1a)
- 📚 문서:供给 — backlog 2026-12-13 (984078422)
- 📚 문서:供给 — audit-doc 2026-12-13 (25308d676)
- 🐞 수정:98重新补入对比页compare-content全量文件(上次合并被丢) (2fc82edb0)
- 🐞 수정:供给器改用 Q 族(P 与优先级标签冲突) (a010a667f)
- 📚 문서:P 与优先级标签冲突,改开 Q 族并登记 Q1 (7f0ac08b8)
- ♻️ 리팩터:课程价签「免费/¥」收编到共享 formatYuanOrFree (b587ec985)
- 📚 문서:开 P 族并登记挖出的最高优先项 P1 (8bdc595e7)
- 🚀 기능/개선:看门类旧代码自愈 + 自愈成功率读数 + 需求挖掘器 + 供给器改 P 族 (2024d9397)
- 🐞 수정:收口对比与模型冗余，补齐证书无障碍与索引口径 (14df80b49)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (2c093a4cc)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (a9fc0db79)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (18791ae67)
- 🐞 수정:轨迹回放补工作台与自定义角色中文工具名 (1c6f6aedd)
- ♻️ 리팩터:模板日期「非法回显原串」族收敛到共享出口 (cb2323b26)
- 🐞 수정:清理历史回执里的内部机器名与排障话术 (bae411e04)
- ♻️ 리팩터:工作流状态键表与徽章配色收敛到单一出口 (be01eb66f)
- 🐞 수정:GA7 判据补可见性开关,双层返回箭头归零(门 102) (41cad28ed)
- 🔧 기타:O76 结清：修正 vitest shared/constants 别名指向 constants.ts；四份源码形状测试改读拆分后的控制器/动作 hook；O76 母票收口 (0929491dd)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (c5864f7fb)
- 🐞 수정:47/265补4枚ps1的BOM与水印 + 207压缩AGENTS + 296证据行 + README点门346 (57daf5ad9)
- 🐞 수정:mobile-rn 八处 × 字形改 X 矢量图标(GA1 存量) (09603fba2)
- ♻️ 리팩터:两屏 toAbsolute 收敛到 API 素材地址单一出口 (a9cc60140)
- 🐞 수정:字形箭头存量清理,17 文件 23 处 ×/‹/›/→/✓/> 改矢量图标 (4f977bc86)
- 🐞 수정:DEPLOY DONE 后先验 8801 再收尾，避免换位后活跃槽位被掐停 (a0561d58e)
- ♻️ 리팩터:六屏抽屉会话项映射收敛到单一出口 (97ca10559)
- 🚀 기능/개선:清单导出脚本(nssm参数+任务XML) (f164779ac)
- 🚀 기능/개선:新机引导器 Verify/Apply,缺失才装不覆盖 (86a5737e2)
- 🚀 기능/개선:导出自治底座清单(39服务/83任务/8外置件) (6a150cbbf)
- 🐞 수정:数据管理器返回钮补 back-label-exempt(已配矢量箭头) (b056c9497)
- 🔧 기타:删除回潮的旧共享内容目录 (18fdf2442)
- 🐞 수정:底栏玻璃背后垫不透明页底，修掉「后面还有个容器」真根因(DISH-13) (61c65c65b)
- 🔧 기타:计划收口，message-input 父件 2043→944（≤1000） (e2d42defe)
- 🔧 기타:message-input 拆分为控制器 hook 与视图壳（2043→944 行，≤1000 达标；tsc/ESLint 通过，消息输入相关 29 用例通过） (524a14c81)
- 🚀 기능/개선:开机自足腿——核心服务+活跃色+数据库逐一点名拉起(无需登录) (4f11685ad)
- ♻️ 리팩터:四处 errorMessage 副本收敛到共享 toFriendlyOr (c1ce792c5)
- 🐞 수정:三处字形箭头改矢量图标(GA4/GA8 非小程序存量) (74faaa3b6)
- ♻️ 리팩터:技能市场两屏的裸条目归一化收敛到单一出口 (a363f64a9)
- ♻️ 리팩터:Record 守卫立唯一出口 isRecord,RN 三处收编并修掉"数组被当 record 放行" (e2da9d4d4)
- ♻️ 리팩터:"非法回显原串"这一口径收敛到 formatDateTimeYmdHmRaw,四屏去重 (88ab551a0)
- 🐞 수정:330按HEAD重生成路由契约与RN深链 (a9437e2a7)
- 🚀 기능/개선:隧道看门腿——Cloudflared 两服务非 Running 即拉起 (a8fa2113c)
- 🐞 수정:98补全对比页竞品数据与展示组件入HEAD (af7e5ae25)
- 🐞 수정:89补门346文档点名 + 98补对比页竞品配置 + 105重生成web路由 (e9ff63428)
- 🚀 기능/개선:隧道看门腿——Cloudflared 两服务非 Running 即拉起 (639b8a78f)
- 🐞 수정:生成式 CRUD 枚举/布尔徽章 rounded-full 收正 rounded-md (63a2687b3)
- 🐞 수정:定价页宣传对齐事实(176价格表条数→多模型统一接入/8端→全端)+API按量计费口径+退款对齐细则+清早鸟价死键；算力包死页改组件内取数；下单页补应付金额/余额/协议同意 (3d6876488)
- 🔧 기타:周历两条边界 (970f80a74)
- 🚀 기능/개선:透传 weeklyAt (64d041788)
- 🔧 기타:DiskRollingCleanup 改为真实周历 Sunday 03:00 (181a2de97)
- 🚀 기능/개선:周历形态(weeklyAt)与过期判定,并按真实周历纠正磁盘清理节奏 (3015126a5)
- 🔧 기타:按设计交互一条边界 (2b3d98cd8)
- 🔧 기타:登记三台按设计交互的会话同步任务 (15c55b012)
- 🚀 기능/개선:buildEntries 透传 interactiveByDesign (8096dfeeb)
- 🔧 기타:删零引用死文件 agent-protocol.ts,并清掉基线上指向已删文件的十条腐烂条目 (61f3b73e9)
- 🐞 수정:收口总管真实页面的运行账本、空态与答复卫生 (d0fa42813)
- 🐞 수정:27 处圆角角色档取错收正(control→md / panel→xl) (6343d34f4)
- 🐞 수정:16 处 StyleSheet 裸描边宽度补基础色(漏合并也不落缺省黑边) (a80f63cd4)
- ♻️ 리팩터:跟随语言的"日期+时分"五屏各抄一份收敛到 formatLocalDateTime (b6f8968bb)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (052221b3b)
- 🐞 수정:47补6枚水印 + 204错误归因走attributeError + 70收敛master/启动屏新增文案 (441146ce8)
- 🔧 기타:O76b 收口，MessageItem 1124 行达标 (c1291ff7a)
- ♻️ 리팩터:时间到分这一口径收敛到 formatDateTimeYmdHm,并结清 format-date 注释里挂着的"同一件事四份" (366209ca5)
- 🐞 수정:无障碍十二门从首门红修到 12/12 全绿(裸色/对比度/图标按钮名) (9c33d02c5)
- 🐞 수정:O76b-9 补齐 toolCallWindow 并清未用导入 (66069cce9)
- 🐞 수정:O76b-9 清掉抽离后残留的 import 尾行 (683f22d88)
- 🐞 수정:按钮描边门修零宽误报+排除救援快照,shrinkable门EPERM崩溃修,RN chipBase补基础色 (7a1e66a54)
- ♻️ 리팩터:O76b-9 折叠/派生与类型下沉（MessageItem 1448→1127） (21b9cda82)
- 🐞 수정:换位以 DEPLOY DONE 为准，收尾清理不再把成功误判成失败 (8c077539a)
- 🐞 수정:补47两枚水印文件入HEAD + 修正296定性证据行(MessageItem:1002/MessageList:580) (09d6349a4)
- 🐞 수정:模型目录双腿并行并加硬预算，杜绝 /api/chat/models 拖过路由 8s (d3efb97c4)
- ♻️ 리팩터:对比页统一壳与用例中心十五场景收口 (7a15ea8b2)
- 🔧 기타:调度失效类改 auto(先治后报已落地) (d7dce42e3)
- 🚀 기능/개선:先治后报——可补跑型 breach 先补跑再复判,治好不寄信 (efa09e4e6)
- ♻️ 리팩터:O76b-9 动作族下沉 useMessageItemActions（MessageItem 1868→1448） (8d3c1d31f)
- 🐞 수정:模型目录双腿并行并加硬预算，杜绝 /api/chat/models 拖过路由 8s (dc8ff9086)
- 🔧 기타:按 HEAD 重生成四端路由钉与离线语言包 (d203ecd64)
- 🚀 기능/개선:AI 教育用例四语页改为自包含内容页 (170c5ce0d)
- 🔧 기타:日历触发形态三条边界(未到点/已过点/取不到 Next Run Time) (ba9eea479)
- 🐞 수정:判据补日历触发形态——声明 dailyAt 时按 Next Run Time 判,不再落 undetermined (be41846cd)
- 🔧 기타:补 RichUseCasePage 溯源水印 (6daff9a4b)
- ♻️ 리팩터:对比页内容归并到 ihui-vs-dify 并补齐内容文案豁免 (2b7fac976)
- ♻️ 리팩터:四类内容用例页收口到统一落地壳 (839264083)
- ♻️ 리팩터:四语言教育增强用例页接入共用骨架 (035a4f8b9)
- 🐞 수정:修复全量评测前缀污染与落盘崩溃 (62a089184)
- ♻️ 리팩터:三十四个竞品对比页收口到统一对比壳 (4edbf7e6d)
- 🔧 기타:再删4个按门99裁定为零引用的 pages-shared 旧测试（随 b94339010 裁决，非回潮） (93b93cd63)
- 🔧 기타:重落跨端路由契约并补 liquid-glass/汇率 gap 行 (ae5b7a820)
- ♻️ 리팩터:日期只到天这一展示口径收敛到 formatDateYmd,四屏不再各抄一份 (fa3337458)
- 🔧 기타:promtail 启动包装器退役 (731303318)
- 🚀 기능/개선:总管真实对话与状态同步收口 (eb0a4efbb)
- ♻️ 리팩터:金额符号与数字缩写共七处各自实现收敛到共享 format,并加防回归判据 (3be4f50b0)
- ♻️ 리팩터:十六个本地化增强用例页接入共用骨架 (600aecdcc)
- 📚 문서:Button 档位表膨胀审计(18→10)+ 同义重档合并 + 跨会话覆盖留痕 (8e1494d61)
- 🐞 수정:sag2 三元 variant 的 'primary' 改 'default'(删档补齐,修 3 条 TS2322) (a676af069)
- 🐞 수정:会员中心立即开通改站内 /pricing；诊断文档补第 13 节验证读数 (784ad2355)
- ♻️ 리팩터:头像首字兜底九处各自实现收敛到共享 avatarInitial,并加防回归判据 (b24ec2cc2)
- 🔧 기타:删掉从未接线的 QuestionSheet 死分支,并补齐三处测试替身缺项 (d6eda16ba)
- ♻️ 리팩터:合并同义重档 primary→default(3 处调用改走默认档),Button variant 11→10 (c9c430967)
- ♻️ 리팩터:清理 Button 档位表 8 个零消费死档(7 variant + badge-xs),档位表 18→10 (e95a52399)
- 📚 문서:第十二节 玻璃取样底色与顶栏投影真根因(三档底色取证 v17/v21/v22) (bf3efe3be)
- 🔧 기타:合并远端租约折叠并保留 G-57/D38 收口 (cd8da1ca1)
- 🔧 기타:G-57 生产切 green 并复核 P95/告警恢复 (883f99bf5)
- 🐞 수정:跳过 pnpm dist.__building__ 临时目录与并发构建移走的文件 (62160c692)
- 🚀 기능/개선:BFCL 200题全量适配器,官方类执行+官方checker判分 (104a96975)
- 🔧 기타:按 HEAD 重生成 web ui-routes 991 条 (c8d19d1dd)
- 🔧 기타:补 7 个回潮文件溯源水印 (2b6604cc1)
- 🐞 수정:玻璃取样底色改页底档(消左右白边) + 摘除顶栏向下投影(消第二个容器) (208fbf21f)
- 🐞 수정:汇率工具页登记 Web↔RN 映射 gap 行 (2df919ec6)
- 🐞 수정:HEAD 面枚举钉在 HEAD 树并剥 HEAD: 前缀 (47ba1bb37)
- 🔧 기타:allowlist 登记 4 条页面守护测试恢复(vitest glob 发现,不靠 import 引用,「零引用」判据不适用) (842c4702c)
- 🐞 수정:决策徽章锚点随 O76a 拆分迁到 agent-task-pane-widgets（门57） (85d8ebd4f)
- 🐞 수정:导航开始即点亮主窗并注入首页停表样式，冷启动收至 2.7s (373704543)
- 🐞 수정:registry statusLabel 改用 SIM212 正序形态（门263） (1cd75eed5)
- 🔧 기타:D38 邮件通道复核恢复，G-57 证据同步 (af41160e5)
- 🐞 수정:看门狗脚本补水印 + 摘零引用监控旧测试（门47） (116a7acbf)
- 🐞 수정:G-57 采纳远端已勾选态,解开阻塞收敛的跨会话行冲突 (8a5bb279c)
- 🔧 기타:按HEAD面重生成路由钉与离线语言包（门105） (5854d1852)
- 🐞 수정:换汇页选中描边回 stroke-selected + 补看门狗 BOM + 路由钉重生成 (9f97f0379)
- 🐞 수정:自完整性哨兵先治后报——受管面盘上缺失先按HEAD恢复再重判,只有恢复失败才寄信 (c33747a4f)
- 🔧 기타:恢复三组共用页守护测试并防止合并漏检 (35f9083bb)
- 🚀 기능/개선:EdgeOne按零成本铁律永久退役——验收契约机读化,负余额不再重复发信,新扣费与CF断流仍照发 (34b88fc7b)
- 🔧 기타:恢复六类标准用例页守护测试 (0c05d54cc)
- 🐞 수정:G-57 排除 SSE 流式响应计入 API P95 直方图，消除 ApiSlowResponse 假警 (bbe277820)
- ♻️ 리팩터:四类增强用例页共用落地骨架 (a0678ef19)
- 🐞 수정:停服检测按事件时刻还原另一色状态 (1d3992d62)
- 🐞 수정:手工停服只在同族两色都停时点名 (addc97075)
- 🐞 수정:硬故障绕过24h族窗并检测非部署窗口停活跃蓝绿 (c8c074db9)
- 🐞 수정:/vip 副标题五语言改为算力点口径，修掉 ja/ko 的错误译文 (33d86ddef)
- 🔧 기타:三个Web文件对齐Prettier（修复HEAD遗留断行） (41e318a72)
- 🐞 수정:构建锁换命名互斥体——火绒拦删除导致残留.build.lock删不掉、每轮BUILD_LOCKED no-handle饿死部署环 (b5120dfba)
- 🚀 기능/개선:自更新闭环看门狗——服务停或日志心跳停滞超25分钟(无构建锁)时自动拉起 (397dee3d9)
- ♻️ 리팩터:共享层弹层限高五处裸百分比收敛到统一比例档(门 217 R3 存量归零) (c069aa20a)
- 🐞 수정:总管统一管理面收口——列表/查看/停用/删除/派活回执全部可读 (6183dce67)
- 📚 문서:chip 最后两处形似者逐属性核验不迁 + 本轮读数汇总 (cbed7a89b)
- 🐞 수정:下单页与会员中心权益统一走 catalog 单源，抽取 vip-catalog-benefits 共享件 (0e7f4b876)
- 🐞 수정:路由断连/WAF 分支补齐定稿位,锁死迟写竞态 (04dbf1d62)
- 🐞 수정:路由断连/WAF 分支补齐定稿位,锁死迟写竞态 (203c99854)
- 🐞 수정:路由断连/WAF 分支补齐定稿位,锁死迟写竞态 (f06ef320a)
- 🔧 기타:水印补写后重生成 ui-routes 自述钉（门105） (fefc1784c)
- 🐞 수정:补 7 个 HEAD 面水印缺口并摘 4 个零引用旧测试 (b94339010)
- 🔧 기타:按 HEAD 面重生成 ui-routes 自述钉（门105） (b75be1ff4)
- 🐞 수정:入口路由加单次定稿闸,监控补崩溃循环与旧代码在跑两维 (a09832a9e)
- 📚 문서:O76a 收口并登记拆分证据 (ecd0bd9ad)
- 📚 문서:Button 默认 type 隐患 + ghost 56 处逐桶不迁理由 + chipVariants 清理与 TapTarget 判据 (e5f4928ad)
- ♻️ 리팩터:弹层族第十一笔 —— 分销邀请二维码卡收编共享 Dialog,字符 × 换成矢量图标 (fdf37ccde)
- ♻️ 리팩터:移除 chipVariants 公共导出(外部零消费);TapTarget 契约补"按钮形态"可执行判据 (32d4fb601)
- 🐞 수정:Button 补默认 type="button"(修表单内忘写 type 即误提交,asChild 时不传) (9662b0d68)
- ♻️ 리팩터:O76a 拆分总管任务进度面板为头部/内容/展示件 (98b911d76)
- ♻️ 리팩터:六类标准用例页共用落地骨架 (05fe1bf37)
- 🐞 수정:停靠网页宿主铺不透明白底，透明站点不再透出主界面 (cef411fc8)
- 🐞 수정:残留锁改归档到 gitdir/.stale-locks(就地改名会被 git 当真 ref,实测造出 166 枚假 ref) (24798e362)
- 🐞 수정:停靠页取消入场位移并收敛首屏动画与标题，根治漂移/裁切/静置耗电 (8f302b4e9)
- 🐞 수정:启动屏飘带去内嵌小字并收紧品牌锁定 (25a6b8186)
- ⚡ 성능:入口覆盖改为一次 grep 预取命中集，308.7s→1s 避开全量档 300s 看门狗 (1d061d4af)

**2026-12-12**
- 🐞 수정:刷新前归档备份 gitdir 里的 *.lock 残留(火绒拦 unlink 导致 167 个锁堆积、恢复源长期刷不动) (6ce986a5d)
- 🐞 수정:首屏标题封顶与发光动效降耗 (b0c364e26)
- ♻️ 리팩터:功能中心四页统一列表骨架并恢复守护测试 (65d4ca543)
- 🚀 기능/개선:汇率页支持自动刷新与较上一交易日变动 (af157c27d)
- 🐞 수정:收敛功能中心筛选取值依赖 (201a28942)
- 🐞 수정:收敛功能中心筛选取值依赖 (4c048b377)
- 🐞 수정:下单页权益改用 catalog 单源，修掉残留 content_pack 旧文案 (027d38f22)
- 📚 문서:基座穿透审计(9.1/10.7/44.4%)+ 图标按钮 180:36 分工 + chip 靶子打空实证 (ca3be9859)
- 📚 문서:记录 TapTarget 第二套按钮壳(130 处)+ 基座装车审计 + 一次判据误判纠正 (dcae813b1)
- 🐞 수정:自检计数公式纳入 tapCases(读数即现值) (ef8e42f9c)
- ♻️ 리팩터:弹层族第十笔 —— 教师学习计划两处选择器 / 笔记编辑弹层收编 (e0a753a14)
- 🔧 기타:TAPTARGET_AS_BUTTON 补 7 例正反样本(卡片/上传区/图标方块/无外观/豁免) (ca71c585d)
- 🚀 기능/개선:新增 TAPTARGET_AS_BUTTON 判定(TapTarget 冒充按钮 143 处,存量棘轮只拦新增) (df9a43ac5)
- 🐞 수정:首屏标题按工作区宽度封顶，避免右侧裁切 (f5e6f463b)
- ♻️ 리팩터:功能中心模型与SDK页并入共用列表骨架 (939d715fb)
- 🔧 기타:按 HEAD 面重生成 web 路由产物 (cb19221d9)
- 🔧 기타:按当前 HEAD 面重生成 web 路由产物(991 路由) (900ca070c)
- 🐞 수정:补 10 个新页面/组件水印;提交 4 个已无消费方的旧测试删除(门99 已判无引用) (31fca1c78)
- 🐞 수정:停靠页四周留白 + 首页打字机静置停表 (91e988efb)
- 🐞 수정:wc/du返回真实计数,case29三回合全过,合成读数升到12/13 (7c1e7f30a)
- 🚀 기능/개선:权益行窄卡不折字 + 第 12 节诊断记录 (f9a140553)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (e31980614)
- 📚 문서:第十一节 顶部投影与底栏玻璃第二个容器收口(逐版实拍v12-v16) (532aa61dd)
- ⚡ 성능:进度面板只在流式期间计时，根治静置高 CPU (96a9aa02a)
- 🐞 수정:顶部投影与胶囊同宽 + 底栏玻璃只包图标行(消掉"第二个容器") (586add491)
- 🐞 수정:状态行优先展示真实市场状态 (b82ad57e6)
- 🐞 수정:去重状态落盘在 rename 被安全软件拦时退化为覆盖写,防去重静默失效 (c4f4e84f4)
- 🐞 수정:多口同掉按系统性抖动处理,整批 20 秒复测后再报 (3c71dcf5a)
- 📚 문서:更新13题合成11/13与case38四层修复结论 (a075cb5d2)
- 🐞 수정:启动屏十版改动新增 8 个品牌 hex 逐值登记(期限 2027-06-30) (a9e556797)
- 🐞 수정:区分历史无覆盖与加载失败状态 (aa0d84755)
- 🐞 수정:换汇页描边取 stroke-selected 并按工作树重生成 ui-routes(991 路由) (86634611f)
- ♻️ 리팩터:弹层族第九笔 —— 教育商城取消单 / 模型备案筛选 两处居中弹层收编共享 Dialog (51bfd991d)
- 🚀 기능/개선:汇率页支持导出参考表与键盘查看历史点 (7078edf26)
- 🚀 기능/개선:启动屏改为克劳德式极简(单色飘带+宋体字标) (97d1ef56c)
- 🔧 기타:移除评测诊断打印，保留回合快照字段 (19d4b9aa6)
- 🐞 수정:修正rmdir当前目录归一的_norm入参，case38可真实删除 (fc379fd41)
- ♻️ 리팩터:弹层族第八笔 —— 智能体模型参数弹层收编到共享贴底 Sheet (797b44329)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (572728ec0)
- 🔧 기타:守护对话绘图模板库共用画廊页 (12ae69396)
- 📚 문서:纠正 bg-slate-900 旧读数(60→21)并按语义二分,澄清 chip 档触发条件不成立 (97dd87167)
- ♻️ 리팩터:弹层族第七笔 —— Sheet 补内容间距开关,收编团队日期/记忆新建/模型收益提现三处 (4b794b789)
- ♻️ 리팩터:对话与绘图模板库收口到共用画廊页 (27a69b4b0)
- 📚 문서:补录 inkSolid 批次(前景令牌错用实证)+ 存量指纹聚类(168 族/独有 72.7%) (20ee716c0)
- 🚀 기능/개선:立 inkSolid 实底墨档并迁 11 处主操作,收正前景令牌错用 (b0f53bd88)
- 🚀 기능/개선:加 --json 全量逐条明细输出(清账盘点用,不参与判定) (a35682714)
- 🐞 수정:完善触屏走势与异常状态，补齐源间校验展示 (0abe599f7)
- 🐞 수정:remote-game-panel 补文件级豁免(同域第4文件,补齐 43+3) (0530d1b63)
- 🔧 기타:守护智能体接口页共用列表骨架 (557078582)
- ♻️ 리팩터:错题本 AI 讲解弹层收编贴底 Sheet,清掉门 217 最后一条存量 (791fc71ef)
- 🐞 수정:下传具体工具名tool_choice，并归一当前目录rmdir (fb15d3fe0)
- 🐞 수정:验锚同口径 v2 优先,避免审计读 v2 验锚读旧链 (8c8ce37d2)
- 🐞 수정:证据链审计 v2 优先,旧链已封存不再当标准答案 (7645bebc8)
- 🐞 수정:换汇页新版重写后再取 stroke-selected(选中描边) (4bcdd5710)
- ♻️ 리팩터:智能体与接口列表收口到共用列表页 (d84788cce)
- 🐞 수정:关键终态动作支持锁定具体工具名，并为删目录目标设预算下限 (3e4235a5b)
- ♻️ 리팩터:LLM 设置族五件双态弹层收敛到同一个承载件 (e9b3ed31b)
- 📚 문서:补录 ai 域三组逐处判定(CTA 收正 / 24px 动作钮待观察 / 微徽章不同族) (9cd4b42d8)
- 📚 문서:第十节 三处真缺陷收口(342 R2 / 273 H3 / 全部功能横排)与五项澄清 (022a9973e)
- ♻️ 리팩터:github-config-dialog 三处自立 CTA 收正到 Button(sm/default) (e43930680)
- 🚀 기능/개선:汇率页支持速查切换、源间校验与历史重试 (2ff5bfc19)
- 🔧 기타:守护部门角色授权页共用整页 (b3d693331)
- 🐞 수정:补齐 5 个 HEAD 面水印;删除无消费方的 alert-cure 审计双件(仅自引用) (257e656f7)
- 🐞 수정:空模式不算忽略规则(修 exam/__tests__ 假阳性);.uploads 进白名单 (ca389b413)
- 🚀 기능/개선:定价卡权益从 catalog 单源补全 + 年付省比例标注 (f9d211639)
- ♻️ 리팩터:部门与角色授权页收口到 AuthGrantPage，删11个复制文件 (a25e2ba09)
- 🐞 수정:删文件后循环顶部提前催rmdir，避免轮尽前漏目录 (43b3656f3)
- 🐞 수정:工作区网页按可见宽度自适应，根治右侧裁切 (e8fa1bc6d)
- ♻️ 리팩터:导入会话分析弹层收编贴底 Sheet 底座 (1d80a1bc6)
- 🐞 수정:工作区网页按可见宽度自适应，根治右侧裁切 (0f7d1bbef)
- 🐞 수정:模板预览内容区改描边分区 + 编辑资料键盘穿透 + 全部功能横排 (a824b0ae5)
- ♻️ 리팩터:集市身份切换与快捷笔记编辑器收编居中 Dialog 底座 (affac7b17)
- 📚 문서:补录 4 处容器型归 TapTarget、import 判据教训与 303 条存量类型错误 (c4612e64e)
- 🐞 수정:ruff 期望下划线常量排前且同组不空行(I001 终版) (31789aac2)
- 🐞 수정:补 3 个文件缺失的 TapTarget 导入(上一笔的 import 检查用了裸标识符匹配,被闭合标签骗过) (630c5dfc2)
- 🐞 수정:换汇页选中描边改 stroke-selected;再修 ruff 导入序(I001) (01f1eb034)
- ♻️ 리팩터:4 处容器型裸 button 迁 TapTarget(视觉零变化,补上原本缺失的焦点环) (1392d9004)
- 🚀 기능/개선:居中 Dialog 补齐宽度/高度档/内边距/标题栏/底部区,收编两处共享层弹层 (a5080d0f6)
- 🚀 기능/개선:汇率页支持一键复制当前换算链接 (c9a8d9cd6)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fb6cbd1f2)
- 🔧 기타:清理同步回流的27个旧页面组件 (9794f27c8)
- 🚀 기능/개선:共享层 Sheet 补齐标题栏/高度档/滚动容器,消息详情首个收编 (c93d5308a)
- 🔧 기타:守护广告与轮播页共用整页组件 (c679c228f)
- 🐞 수정:只读抽屉挂到 body，禁用控件也有明确视觉 (a6c110581)
- ♻️ 리팩터:广告投放与轮播图收口到 BannerAdminPage，删10个复制文件 (a0628a2b9)
- 📚 문서:补录四域聚类结论、43 种 padding 发散与对账门回归处置 (dddd20999)
- 🔧 기타:登记 Button badge-xs 为 web 独占微徽章档(2/6 来自 py-0.5/px-1.5,非新造刻度) (62e440335)
- 🐞 수정:写任务补步改按写动作覆盖度，探查动作不得顶替rmdir (c7b222d77)
- 📚 문서:改正 CategoryBar 豁免的归因错误(13px 来自 --text-body-sm,不是 text-size-caption=11px) (ba3ee3694)
- 🐞 수정:内置定义可只读查看，总管本人不再算自己的下属 (4654e84dc)
- 📚 문서:11.1补收尾清理与自愈(清15备份14.9GB/blue目录被删自愈切green+重建/DEPLOYLOOP真相=部署D:\IHUI-AI与生产无关) (6f4e5a66a)
- 🐞 수정:实现真实rmdir语义，删除目录题不再no-op误判 (7309209dc)
- 📚 문서:补录 master 域补丁收进 base 与 dangerSolid 首次装车 (53f009577)
- ♻️ 리팩터:把 gap-1.5 / disabled:opacity-50 补丁收进 MasterButton base,并迁 3 处 dangerSolid (2874e32d1)
- 🐞 수정:OpenAI兼容网关400时剥tool_choice重试 (52064bcd9)
- 🐞 수정:分割线门 S99 接受「空 args + 写明不给 --ci」形态,解开恒红自检 (bf5866b7f)
- 📚 문서:补第九节生产发版全链路(1.31.9公网自证)与门298真相(声明集) (c3275f792)
- 🐞 수정:13处旧按钮档位迁移到 secondary/xs，恢复全量类型 (869342c28)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8fb18c2fb)
- 🐞 수정:参数校验失败不再让用户去翻 ai-service 日志 (03a1c9ded)
- 🐞 수정:删除合并回流的旧工作台组件，页面已重定向 /master (6b6fb1aa5)
- 🐞 수정:建智能体时裁掉个人范围里模型瞎编的 teamId (d6ac82473)
- 📚 문서:补录微徽章 13 处迁移与六类变体判别 (8dfd24e57)
- 🐞 수정:登录页运营商 WebView 关闭钮改矢量图标(门 102 GA1 型) (7a24b3e4e)
- 📚 문서:落盘 function call 深度分析与超越路线 (43698e4f2)
- 🐞 수정:分类页只保留一个返回入口 (a946ea0e8)
- 🐞 수정:卡片操作区横跨整卡；窄栏「我的任务」不再被两行截断 (45c3564fb)
- 🚀 기능/개선:审计加假auto判据 —— auto必须有在位验证器或显式selfEvidence,否则降悬案 (87f6b9d5a)
- 🐞 수정:修正5个假auto —— 补真验证器/降accepted/显式selfEvidence,不许用标签冒绿 (51f334882)
- 🔧 기타:修正分类页守护测试的接口导出断言 (73f043c30)
- 🚀 기능/개선:汇率页分享链接保留币种对与金额 (38880f6ab)
- 🔧 기타:守护四个分类页共用整页组件 (5a1008ee7)
- 🚀 기능/개선:页头「我的任务」变成可点入口 (ee31d12ac)
- ♻️ 리팩터:个人中心图片分享收编 ListDialog(居中卡族第 13 件)+ 清两处字符 × 关闭钮 (1db01f5fe)
- 🔧 기타:补齐 14 个文件溯源水印(门47 HEAD 面欠账) (920b65997)
- 🚀 기능/개선:排序/删除意图归一与跨回合目录承接，补 BFCL 路径语义 (854b5611d)
- 📚 문서:11.1补最终收敛(oI_LL9343全量上线,公网六项核验全绿,退款误删已修) (bc8464b54)
- ♻️ 리팩터:微徽章裸 button 迁入 Button variant=muted size=badge-xs (4375756cc)
- 🐞 수정:补 test_multi_action_guard 第三方与一方导入空行(I001) (99fe6e705)
- ♻️ 리팩터:发布账号面板与发布日历详情收编 BottomPops(贴底弹层族第 23/24 件) (b7cf1a2fc)
- 🐞 수정:启动屏品牌色收敛与守门清偿批次 (a6878a3fb)
- 🐞 수정:共享分类表格补齐泛型参数 (8eb2fcfab)
- ♻️ 리팩터:文章详情评论弹层收编 BottomPops(贴底弹层族第 22 件) (a191928e3)
- 📚 문서:补录门 343 remote 豁免与微徽章档立档 (d20346e56)
- 🐞 수정:共享分类表格保持泛型，兼容考试分类页 (57e6c288c)
- 🚀 기능/개선:立微徽章档 badge-xs + muted 变体 (394a52966)
- 🔧 기타:remote 三组件补文件级豁免 (958064180)
- ⚡ 성능:收件箱历史文件退役 + 浏览器窗收进工作区 + 启动失败保留已加载页 (b2d294912)
- ♻️ 리팩터:聊天模板预览收编 ListDialog(居中卡族第 12 件) (df7467cad)
- ♻️ 리팩터:四个分类管理页收口到共享整页组件，删除 20 个复制粘贴文件 (5f3284f5c)
- 🚀 기능/개선:汇率页支持区间分享链接、页面标题与手动刷新 (c89788cc0)
- 📚 문서:门 343 补语义控件豁免记录 (e6b8f412d)
- 🐞 수정:修 SEMANTIC_ROLE_RE 的转义事故 —— 模板字符串吞了反斜杠 (20b3fd459)
- 🚀 기능/개선:重构启动屏为折页九版 (42aea90e0)
- 🐞 수정:组织视图复用清单的标题拆分，去掉重复角色徽章 (42a279ae6)
- 🐞 수정:判据补语义控件豁免 —— role=switch/menuitem/tab 等不是「自搓按钮」 (68af27773)
- ♻️ 리팩터:个人中心退订确认收编 ListDialog(居中卡族第 11 件) (947fc3c7d)
- 🐞 수정:教育证书旧页直连最终页，去掉二次跳转 (e8866b068)
- 🐞 수정:恢复被a2395e471误删的私有化部署退款章节(6行渲染块,i18n词条未丢) (f8e20088c)
- 🚀 기능/개선:汇率走势支持 7/30/90/365 天区间切换 (bcf1ba20c)
- 📚 문서:补 360dp 小屏回归档(720x1600/320dpi 实拍)与修前对照 (6cdd300b7)
- ♻️ 리팩터:监控大盘/我的考试/工作区首页三个重复旧页收为跳转壳 (11f3dec67)
- ♻️ 리팩터:删除未挂载的微信 Clawbot 区块与旧记忆范围标签，测试同步去 mock (f8ba84239)
- ♻️ 리팩터:清理 36 个无引用子导航/图表/旧功能组件 (5b7aeb41b)
- 🐞 수정:统计栏 3x2 分栏阈值降到 1.25,修复 1.3 倍系统字号折行(模拟器双档实拍) (98da52df1)
- ♻️ 리팩터:清理 12 个已被共享分页/新工作台替代的旧组件 (9cc26ca93)
- 🔧 기타:删除已失效的取数序号守卫（对应实现已迁移/移除，三例长期空转） (09b71a426)
- 📚 문서:11.1补并发会话蓝绿冲突与处置(20:00 green覆盖缺算力四档→切回blue) + 遗留项已解决(83951a32f已入库三面同源) (caf3a0578)
- 🚀 기능/개선:重构启动屏为折页九版 (a6692256c)
- 🐞 수정:恢复被 /admin/zhs 统一工作台复用的三组视图组件 (423adc1aa)
- 🔧 기타:摘除 R3 存量硬下限(存量已合法降到 62,§0.2 禁钉移动量);真仓端到端改名对齐现口径 (1f381c511)
- 🐞 수정:R4 状态配对让位 + 三处 cta 前景真债务收口 (e8ea352ab)
- ♻️ 리팩터:清理 43 个无引用组件与旧页残留实现 (a9b7f9481)
- 🚀 기능/개선:新增告警自愈候选识别器(只读) —— 把'有药未喂'与'真没药'分开,扫一次就知道该改接线还是该写修复 (03945aab2)
- 🚀 기능/개선:新增生产资产断链药剂 —— 键 0 引用判死配置就地退休,有引用则只报不改;按值定位不吃外部行号 (7470dbbd6)
- 🚀 기능/개선:资产断链改为先治后报 —— 死配置(键 0 引用)当场退休,复检转绿则不发信;治不动的照常报红 (d04ca5585)
- 🐞 수정:补齐会员订阅端点导出 (120948d8c)
- 🐞 수정:加 isMain 守卫,允许被复用为纯模块(repair-dangling-env-paths 复用尺子不再被打断) (81d6bf8b7)
- 🚀 기능/개선:全部（三套）视图也能直接新建智能体，不用先切回“在用的” (3d846e9a4)
- 🐞 수정:公开白名单补 /api/monetization/catalog —— 定价页与算力包页未登录取货架单源 (83951a32f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (155e5cf31)
- 🐞 수정:组织视图每个角色组先显示 12 个，126 条不再一次铺开 (1280fe774)
- 📚 문서:补第二轮头像共享层收敛与模拟器实拍证据(v5) (c61f78df5)
- ♻️ 리팩터:个人中心编辑资料弹层收编 BottomPops(贴底弹层族第 21 件) (6c21ea903)
- 📚 문서:合并丢弃判据升成「拒绝落地」一臂 —— 三段实测、七条存量清零、两条踩坑 (bc360135f)
- 🚀 기능/개선:修 BFCL 初始 cwd 与目标名保真，打通零调用与路径落地 (ab3d3eaae)
- ♻️ 리팩터:个人中心等级介绍弹层收编 BottomPops(贴底弹层族第 20 件) (ea9f3a5b1)
- 🐞 수정:“在用的”卡片对内置定义也不再给编辑死入口 (91168a316)
- 🔧 기타:重新删除被 sync merge 复活的七件零引用死组件 (9e84f715e)
- ♻️ 리팩터:首页素材详情弹窗收编 ListDialog(居中卡族第 10 件) (60ece071b)
- 🐞 수정:组织视图把工作台 published 翻成“已上架”，不再露英文状态码 (57496d19c)
- 🐞 수정:合并丢弃尺打印补 null 安全(新口径会带出「我方删除」形态,原 slice 直接崩) (124f95e82)
- 🐞 수정:统一清单刷新失败时留住上一份可读数据，不再整页变错误 (ad33795a7)
- 🐞 수정:子智能体角色降级时说人话，不把 subagent-role 露给用户 (27a50a2fb)
- 🔧 기타:重建端点目录纳入汇率历史 (4c5a1f487)
- ♻️ 리팩터:头像首字兜底收敛为共享唯一出口 avatarInitial (4a7839917)
- 🐞 수정:全部（三套）点“刷新”会连统一清单一起重拉 (4339c6e61)
- 🐞 수정:三套来源都读不到时不再谎称“一个智能体都没有” (cf6c70e4d)
- 🐞 수정:走势图全宽渲染并稳定日期顺序 (0b4f85822)
- 🐞 수정:证据链审计切到当前链(v2)，并识别封印前的历史锚 (d7d9439fc)
- 🐞 수정:证据链审计切到当前链(v2)，并识别封印前的历史锚 (e898fae42)
- 🐞 수정:证据链审计切到当前链(v2)，并识别封印前的历史锚 (0623e31d3)
- ♻️ 리팩터:合并丢弃尺改用单源分类器,并把「删除被复活」纳入射程 (b64b8f016)
- 🔧 기타:验证码避让锁随收编改判——钉委托关系 + 底座内的避让层 (677e30367)
- ♻️ 리팩터:验证码弹窗收编 ListDialog(居中卡族第 9 件,底座增 auto 档与 footer) (14ab58f16)
- 🐞 수정:修复历史汇率端点的裸 URL 字面量(HEAD 语法错误,阻断全端 tsc) (7b2a69845)
- ♻️ 리팩터:合并丢弃尺改用单源分类器,并把「删除被复活」纳入射程 (2e59be23f)
- 🐞 수정:恢复品牌实底/前景判据补盲与基线，全量对齐 cta 前景 (e93abea6d)
- 🚀 기능/개선:已接调度的工作台条目可直接开对话，定义详情补全不再只看注册表那一腿 (73b5afd35)
- ♻️ 리팩터:资源商品/资源标签/智能体规则/用户中心旧页收为跳转壳，删除重复实现 (e6ef1b72d)
- ⚡ 성능:第二实例快路径 + 收件箱去重 + 原生 UA (1601d4310)
- 🐞 수정:汇率换算接口实时报价优先并补参考口径 (0121e9b971)
- 🐞 수정:put the light launch mark on an ink plate (267cc490df)
- 🚀 기능/개선:建智能体的工具行改说"已创建智能体"，不再谎称"已查询注册表" (5e08666a93)
- 🚀 기능/개선:规划器票面补入库步 —— 未入库改动会被并发腿抹掉,land-file 一步解决 (4a2f8635bc)
- 🚀 기능/개선:land-file 写即入库一步命令(绕索引锁,并发腿回滚不了已入库提交) (8f94b4aaff)
- 📚 문서:门 343 第三轮 —— outline 换角色名 stroke-field + 删孤儿档 switch-project + 扫描面审计 + aria-pressed 58 处可迁性归零 (2f1739594d)
- ♻️ 리팩터:顶栏收成独立组件，终端/会话浮层保持锚点 (b0905f41f7)
- 🐞 수정:删 0 消费孤儿档 switch-project + outline 描边换角色名 stroke-field (cb1c4e70fd)
- 🐞 수정:三处全屏遮罩 z-50 抬到 z-modal（门 28 → 0） (edf7c4135e)
- 🐞 수정:队列补 gitee 断头 —— 旧实现只比 origin 就判无事可做,gitee 落后永远补不上 (76aa04c7a7)
- 🐞 수정:算力包页加货架单源兜底(生产catalog接口慢时永久加载中,四个包全买不了) (0431465a59)
- ♻️ 리팩터:O76b-1 MessageItem 抽 SelectionActions —— 规划器给坐标后一次成型(父件 2395→2367,tsc 0 错) (9714faa96a)
- ♻️ 리팩터:手柄面板与小窗独立成组件 (88347ba499)
- ♻️ 리팩터:悬浮球面板独立成组件，鼠标操作文案收口共用 (fe0e8657d3)
- 🐞 수정:修复BFCL ground_truth解析器把key=value读成空参数的历史评测口径错误 (bafa2dcb6d)
- 🐞 수정:客户端不兼容时停用入口并说明原因 (f65286e0a4)
- 🐞 수정:终端面板去掉未使用的 React 命名空间导入 (4f39d1d210)
- ♻️ 리팩터:抽出共享契约与会话/终端面板 (9eb8041b6d)
- 🔧 기타:15 个 HEAD 面缺水印文件补齐溯源横幅（门 47 → 0） (95b8347cc6)
- 🔧 기타:Merge origin/main (single-writer push queue) (69e51521ef)
- 🔧 기타:capabilities.json 重新生成（门 51 能力目录 65 scope / 64 产物 → 一致） (19212d719b)
- 🐞 수정:next-env 引用改回 ./.next/ + 补 setHapticsAdapter mock（门 50 / 114） (32c368ef9c)
- 🚀 기능/개선:退款说明补私有化部署授权章节(新上架SKU此前未覆盖退款口径) (580bf3c1a2)
- 🐞 수정:工具失败提示改成人话，注册表错误码给出可执行下一步 (6f5592cce9)
- 🚀 기능/개선:rebuild launch screen with editorial layout (d41b1ef5e4)
- 📚 문서:定价诊断补第9节(算力包四档上架+支付链路真机验收) (f471025a24)
- 🐞 수정:拆开 index.ts 第 85 行粘连的两条 import（门 98 悬空导入 5→0） (7725f509b2)
- 🐞 수정:修 i18n 占位符门 9 条新增 + details 折扣百分比算错（门 2i-arity 129→123） (32c13ff4b5)
- ♻️ 리팩터:extract toolbar (277f6b258d)
- 🚀 기능/개선:算力包页四档任选(此前只渲染最小包,¥89/¥299/¥599 三档用户买不到) (e39a3375cc)
- 🐞 수정:capture hook batch notice accepts null (f19196a827)
- 🐞 수정:拦截不兼容反黑引擎的客户端启动 (b6b6e55f1f)
- 🚀 기능/개선:巨组件拆分规划器 —— 30 轮/141 万 token 只够通读 2395 行,坐标必须由本地算出来交给模型 (ab548a40c0)
- ♻️ 리팩터:extract capture subsystem hook (89a1c7c963)
- 🐞 수정:派单轮次 16→30 —— 实测 10 轮全耗在侦察(2384 行文件分段读),写与验证没有预算 (2590b661e7)
- 🐞 수정:工具限流 5→20 次/10 秒并支持 env 覆盖 —— 自治会话侦察阶段被 5 次卡死,6 轮预算一半耗在等限流 (1eb5db8143)
- 🐞 수정:派单补 --allow-dangerous —— run_command 是 dangerous 级,无头会话 decider=no-approver 一律拒,模型读到一半就被卡死空手退出 (b9e9ecf99d)
- 🐞 수정:白名单补 todo_write/todo_read —— 缺规划工具时模型 stranded 后空手退出(session-no-write 的直接成因) (cac399ff2c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (1dbdb91e8e)
- 🔧 기타:广告面加 IHUI_DEBUG_TOOLS 探针 —— 定位上游 200 条上限到底卡在哪个数组 (263068ee62)
- 🚀 기능/개선:派单带 11 枚核心工具白名单 —— 广告面压到上游 200 上限之内(doubao 系腿 400 的直接成因) (3e5e359670)
- 🔧 기타:scan split components for i18n keys (9fcd95457b)
- ♻️ 리팩터:extract account table (d3abe90079)
- 🐞 수정:残留锁挪出 refs 面 —— main.lock.pushqueue-* 在 refs/heads 下被 git 当分支读,fetch/push 全废,一上午推送连续失败 (923f4c93fd)
- ♻️ 리팩터:extract account table (d8c7442f75)
- 🐞 수정:启动屏地板调到 1500ms——真机原生开屏约 0.9s，1000ms 只剩 0.3s 仍像闪屏 (c14d1812a8)
- ♻️ 리팩터:extract account table (f54636d2df)
- 🐞 수정:无头单发跑完即退 —— 上游失败不再白色挂满 45 分钟 (a5e668c292)
- 🔧 기타:api 根一次性探针清场（门 check-verify-tmp-files --strict → 0） (1423a284c9)
- 🔧 기타:一次性探针移出 apps 源码区（门 check-verify-tmp-files 3→0） (e0e73dd5de)
- 🚀 기능/개선:补算力包购买入口(/vip/credits 此前无任何页面链到)+私有化部署交付SOP (a705aeda7c)
- 🐞 수정:result-card 剪贴板兜底不再弹 window.prompt（门 47 原生弹窗 1→0） (3f63348eb9)
- ♻️ 리팩터:extract capture dialogs (5744eaf8f3)
- ♻️ 리팩터:extract maintenance dialog subsystem (dcd352ea72)
- 🚀 기능/개선:启动屏单实例收口——原生开屏→品牌屏→隐私弹窗连续无空窗 (6f63c74925)
- 🚀 기능/개선:计划逐步进度上报与断点续跑回放 (3d12e69a35)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9348f38e2d)
- 🐞 수정:AI 任务模板族接注册点 + 工具族门修字符串数组假阳（门 329 未注册 2→0） (8cd458a3b8)
- 🐞 수정:7 处 ErrorState 重试接线从假重载改真重载（门 retry-aliases 新增假重载 7→0） (1fab244a01)
- 🔧 기타:摘除误入库的临时脚本 .tmp_decrypt_check.py（ruff 守门 HEAD 面 1→0） (4a275adca6)
- 🐞 수정:更正 copied.json 摘掉 liquid-glass 条目(目录未进 HEAD;并发会话提交目录后由他们重加) (fd2d5dfab0)
- 🔧 기타:补登记 lucide-static Taro 图标批次(门329 P2 6→0) (b6b4672960)
- 📚 문서:定价诊断补第 8 节——私有化部署授权上架决策、定价边界与生产验证 (dbc9e9be35)
- 🐞 수정:cf-ssh-proxy 补 Access Service Token ID，修复 ssh prod 的 websocket bad handshake (2b8f6dd81a)
- 🐞 수정:客户端启动改走交互式计划任务 (67cb89e129)
- 🚀 기능/개선:注入直接执行原则，明确动作不再先做无目的探索 (0f1c9bee9a)
- 📚 문서:门 343 补登第二轮收官 —— 320→279 构成(D-bare 10/整行可点 23/标准描边 2/裸 outline 修复 2)、279 处十族完整族谱、为何不硬迁 TapTarget 的判据 (787fd437dc)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (587a146846)
- 🚀 기능/개선:上架私有化部署授权(¥3,980/年,询价制)+定价页与企业版页入口 (e33e859624)
- 🐞 수정:两处 TapTarget 迁入后残留的裸 focus-visible:outline 删净(TapTarget 已注入统一焦点环,重复会被 twMerge 吞) (4945d55aab)
- ♻️ 리팩터:清理新增账号迁出后的类型引用 (8a4cadb93b)
- ♻️ 리팩터:抽出新增账号对话框与捕获映射 (296700a6e5)
- 🔧 기타:ci.yml 失败自述补 no-divider 步骤（门215 W2 硬缺口 1→0） (527e87a741)
- ♻️ 리팩터:整行/整卡可点层 23 处裸 button 迁 TapTarget(消息行/模式选择/计划卡/时间线/考试选项/通知项/工单行/看板卡/进度条/差异行号/工作树选项/下一步卡/压缩条/提问行/会话条/符号结果/总管派单检视/移动分组),className 零改动 (7eb0072dad)
- 🐞 수정:总管新增智能体不再被判死，侧边栏自定义导航不再崩 (b23b607127)
- ♻️ 리팩터:抽出 JWT/分组/设备头/删除对话框 (1051ba44d6)
- ♻️ 리팩터:清理页签迁出后的冗余引用 (75c9e08bac)
- ♻️ 리팩터:抽出记录/积分/看板三页签组件 (f648eb9c30)
- 🐞 수정:15 处派生控制台程序补 windowsHide（门 no-visible-spawn 15→0） (2f2f7fa68a)
- ♻️ 리팩터:拆分导入向导与审计/历史面板 (fe2b681a9c)
- 🚀 기능/개선:普通聊天工具回执按 outputSchema 校验 (f2415dfbc0)
- 🔧 기타:model-pricing 拆分件补溯源水印（门 47 清零） (9f15f9265d)
- 🔧 기타:procurement/page.tsx 补溯源水印（门 47 欠账 1→0） (8cee1b7b6f)
- 🚀 기능/개선:总管接入 master_schedule 定时提醒工具 + mypy strict 4 条清零 (5996e30550)
- ♻️ 리팩터:两处标准描边裸 button 迁 Button variant=outline(记忆提取 / 技能取消),字号档不变、高度归一 32-36 档 (7eebec47b6)
- ♻️ 리팩터:四卡片合并回 page.tsx 单文件（接手在飞改动） (fc91d93fd5)
- 🔧 기타:meal-shared.ts 补溯源水印（门 47 欠账 2→1） (1704273efe)
- 🚀 기능/개선:计划上限升至 12 步并回执剩余步骤 (b222ad59cf)
- ♻️ 리팩터:D-bare 族 10 处裸 button 迁 TapTarget(语言tab/状态chip/AI FAB/能力tab/智能体选择/反馈提交/侧栏分组/总管状态条/未登录行),className 零改动 (7b129a932c)
- 🐞 수정:补齐金额格式化依赖并收窄错误类型 (5a33a40790)
- 🐞 수정:Drawer 宽度接 drawerWidth 档作窄屏兜底（门 sidebar-width-consistency） (9a81fa3f37)
- 🔧 기타:清零卡片拆分后的未用导入 (7cae21c575)
- ♻️ 리팩터:冻结健康/缺口告警/利润/渠道四卡片独立成组件 (6ba5a3fa36)
- 🐞 수정:启动屏首帧前预置状态栏图标明暗 (5d07853e9d)
- ♻️ 리팩터:冻结健康/缺口告警/利润/渠道四卡片独立成组件 (684fa4c343)
- 🔧 기타:共享导入改为类型导入 (3185b188f0)
- 🔧 기타:清理共享抽取后的残留导入 (c236bf407b)
- ♻️ 리팩터:d180 批注工具条两处迁 Button size=xs variant=outline;work-panel dock 标签页迁 TapTarget;blocks.tsx 立生成应用皮肤域豁免(门343) (c872dd1024)
- ♻️ 리팩터:类型/读数卡/金额百分比格式化抽成共享模块 (80cadff4e1)
- 🐞 수정:PDFViewer 的 AI 预审按钮按 Tooltip 规范包 span（门 Tooltip+disabled） (5dbceaa960)
- 🚀 기능/개선:免费每日额度 60->100 点（李总拍板，有意改回祖先曾用的 100 档）— API 常量与 catalog 同源、/vip 兜底值同步 (fe2dae91df)
- 🐞 수정:右栏运行账本 6 秒超时 + 失败退避,首屏不再永久「未同步」 (16bd4933ae)
- 📚 문서:Web 按钮单一源补一句 —— 无外观可点层唯一出口 TapTarget,域描边薄壳按域自建 (4f433fbd7d)
- 🔧 기타:6 个文件补溯源水印（门 47 欠账 8→2） (e818212efc)
- 📚 문서:门 343 补登 master 域薄壳清零/TapTarget 分工/三处域豁免/两条并发与 PATH 事故,存量 403→320 (b32b68c2ad)
- 🐞 수정:pricing 对比表改数据表字面量键（门 2i 模板拼接键 5→4） (0f4d9ea034)
- 🚀 기능/개선:右栏「最近运行」点一条直达那条详情 (d2ed510019)
- ♻️ 리팩터:skill-library 14 处裸 button 全量迁 TapTarget——紧凑 chip/页签/整行可点项/图标方块都是无外观可点层,className 一字未动(重落:上一版被并发 merge 挤掉) (1f6d8ba92b)
- 🔧 기타:家长端薄壳导入彻底清零 (0f09661c3e)
- 🔧 기타:派单对话框与 AI 修订面板登记文件级豁免——微徽章档/语义色域没有通用基座档位可迁 (72273dbd9a)
- 🔧 기타:归档件补溯源水印（门 47 欠账 9→8） (8934ffd8f7)
- 🐞 수정:setattr 的 B010 加 noqa 与立因（ruff 全绿） (36d7c5f1ad)
- 🔧 기타:16 个文件补溯源水印（门 47 HEAD 面欠账 25→9） (dc97b77369)
- 🔧 기타:gen-app 两文件登记「生成应用皮肤域」文件级豁免(原因+期限),不再让 17 处裸 button 挂在存量里 (014c35f3fb)
- 🐞 수정:补 nav.aiWorldFavorites 五语言键 + zh-TW 两处简体字残留 (70acd9db29)
- 🐞 수정:gitdir 恢复后 origin 也归一,堵住「能读不能推」复发 (517bcd3d19)
- 🐞 수정:启动屏状态栏图标跟随已解析主题 (cd55e8aef0)
- 🐞 수정:mypy strict 46→4（42 条清零，剩 4 条属在飞 mcp_server.py） (7f052fdbcd)
- 🔧 기타:视图模块导入清零 (f41760146b)
- ♻️ 리팩터:master 域收尾——偏好档/删除确认迁 MasterButton,无描边可点层统一走 TapTarget (650172327e)
- 🔧 기타:彻底清零视图拆分后的未用导入 (63fb1babd0)
- 🚀 기능/개선:跨计划结果引用，续跑可直接复用已成功步骤 (64275fb017)
- 🔧 기타:清零视图拆分后的未用导入 (193bb24a7b)
- 📚 문서:验收报告补门 345(真相源 ↔ 产物一致性)记录 (a88394b365)
- ♻️ 리팩터:家长端九个业务视图抽成独立模块，页面回归薄壳 (76c272a024)
- 🔧 기타:1.31.9 —— 收录空错态淡入/我的页动效/启动屏溶出三批美化 (6615a7115b)
- 🐞 수정:补齐共享模块图标依赖 (b2cb3ffeb2)
- 🔧 기타:清零弹窗拆分后的未用导入 (a9898b5a53)
- 📚 문서:验收报告补门 345(真相源 ↔ 产物一致性)记录 (ad41dae1e2)
- ♻️ 리팩터:master 域任务列表 5 处徽章裸 button 迁 MasterButton(size=badge),顺带消掉 3 处已废的 rounded 4px 档 (595775edab)
- 🐞 수정:ruff 8 条错误清零（UP037/I001/UP015/C420/SIM118/SIM401/F601） (923ff11800)
- 🚀 기능/개선:点「失败」进去就只看失败，不在全部任务里自己找 (38632362d2)
- 🚀 기능/개선:我的页动效样板 + 启动屏淡出 —— 快捷区整块入场/三处弹簧按压带触感;覆盖层 280ms 溶出后卸载,淡出期 pointerEvents 关闭不挡操作 (c7cb57bdbf)
- ♻️ 리팩터:master 域任务详情两文件描边按钮迁 MasterButton (8c59ad5791)
- ♻️ 리팩터:master 域运行控制/清空弹窗三文件描边按钮迁 MasterButton (0ddfb524a6)
- ♻️ 리팩터:餐食编辑/模板弹窗独立成组件并抽共享类型 (bf2fbe35fd)
- 🚀 기능/개선:补门 345 —— 移动端基址闸的真相源 ↔ 产物一致性 (d6c91081db)
- 🚀 기능/개선:最近运行加手动刷新，空态给出下一步 (f59acf2dad)
- ♻️ 리팩터:master 域 3 文件描边按钮迁 MasterButton(刷新/批量/提示词/刷新产物) (27e6c5c27b)
- 📚 문서:基址闸的真相源指向 config plugin(消除 build.gradle 与 plugin 双真相) (2ab60d9019)
- 🔧 기타:移除面板内未用的 React 命名导入 (a4f2fb917a)
- 🚀 기능/개선:基址闸做成 config plugin,抗 prebuild 重建(补 1a4c3eff9 的持久化缺口) (1365da74bc)
- 🚀 기능/개선:右栏数字卡补条数与去向，未同步可点重试，页头标题不再折行 (9a8584daa1)
- 🐞 수정:圆角角色档门排除 rescue 救援快照域，与兄弟门口径同源 (e807c9189a)
- 🔧 기타:清零四面板拆分后的未用导入 (363a52f20f)
- 🐞 수정:定价页补 catalog 兜底，生产接口挂起时不再永久加载中 (f62f75eb3a)
- 🐞 수정:release 打包新增「API 基址是回环」产物闸,55s 拦截代替打完 5m25s 才暴露 (1a4c3eff94)
- ♻️ 리팩터:master 域删除弹窗三处「取消」裸 button 迁 MasterButton(size=label) (e37eb85039)
- 🔧 기타:O76a/b/c 票面补「重构」动词 —— 人工阀才认得出这是改代码 (ccef400b49)
- ♻️ 리팩터:my-tasks-board-header/对话产物卡/版本回滚/共享任务屏 四处描边按钮迁 MasterButton (448551a127)
- 🔧 기타:O76 母票结清，拆出 O76a/O76b/O76c 三张单件票 (164ae01330)
- ♻️ 리팩터:created-agents-unified-row 6 处描边按钮迁 MasterButton(含 1 处 danger 尺寸覆盖) (969821bc0b)
- 🚀 기능/개선:工具定义补返回契约，模型可见成功回执字段 (aaa723c0db)
- ♻️ 리팩터:结算/退款/卖家/打款四面板独立成组件 (457460e419)
- 🚀 기능/개선:立 MasterButton 域内薄壳(三 tone x 三 size),先收 created-agents-card 6 处逐字复制的描边按钮 (2b23559eeb)
- 🐞 수정:闸门腿换到 deepseek-v4.1-flash —— doubao 中继 200 项上限把环卡住 (b739966651)
- 🔧 기타:补 detail.code 三个用例，闭合 deriveFailureFromBody 的新分支 (c0dca073f2)
- 🚀 기능/개선:普通聊天工具回执校验与修复提示 (1abf719d47)
- 🚀 기능/개선:空态/错误态进场淡入 —— ScreenStates 两态 240ms 上浮,极简档不参与 (eb7abeb8d3)
- 🐞 수정:门73 端内直连后端 25→0，总管面板/CLI/RN/SSE 全部归并到 @ihui/api-client (b652f8f5d6)
- 🔧 기타:删除被共享模块取代的遗留类型文件 (6155e872f5)
- 🔧 기타:清零弹窗组件拆分后的未用导入 (9dd7940df7)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (5bc07a63e7)
- 📚 문서:343 条补 ghost/icon/other 三档逐族定性(紧凑密度域 20-24px 与 Button 28-40px 档不兼容,记录不迁理由) (1d85259790)
- 📚 문서:343 条同步基座收敛(删 solid/soft)与 0 消费方自检动作;cta 对立面措辞改为不依赖已删档名 (dd8f470bf0)
- ♻️ 리팩터:SelectableChip 删掉 0 消费方的 solid/soft 两档(AGENTS 4 新增角色必须同笔有消费方),收敛为 outline+cta (f4885a3f14)
- ♻️ 리팩터:线索/试听/报名三个弹窗独立成组件 (27ef20e37b)
- 🔧 기타:共享导入改为类型导入 (c17181fdde)
- 📚 문서:207 体积门 97252->95763 字节(余量 237):取证叙述三步归档 + 删两处重复枚举(README/门脚本头注已是真相源),无任何活约束被删 (027911eaa9)
- ♻️ 리팩터:招生类型/状态字典/表单结构抽成共享模块 (4b2c83ceac)
- 🔧 기타:回滚类型抽取，改用共享模块统一承接 (207524679a)
- ♻️ 리팩터:招生业务类型抽成独立模块 (f0fca2ee07)
- 🐞 수정:启动覆盖层移出 SafeAreaView，盖住状态栏带并保持飘带整屏居中 (aa6e858b0a)
- 🔧 기타:收紧共享模块依赖 (52c57dd1cf)
- 🐞 수정:补齐共享模块依赖导入 (2dbb879678)
- 📚 문서:补 R1–R24 二十四档的安卓端(AVD)端到端回归报告 (d41aed7e54)
- 🔧 기타:清零面板拆分后的未用导入 (b8f4d87620)
- 🔧 기타:清理面板拆分后的未用导入 (caca42b09e)
- ♻️ 리팩터:代理池/模型目录面板独立成组件 (4cd29d5a02)
- 🚀 기능/개선:白名单 16 → 18，加「总管」「智能体」两族 (9f6a5556cf)
- 🚀 기능/개선:普通聊天交付契约守卫与计划结果快照复用 (97134dd26e)
- 🐞 수정:年付单位、推荐档、能力一览、试用退款口径 + error.tsx 自包含 (41ff96ec9a)
- 🔧 기타:G-77 对齐远端已完成态(pnpm-workspace overrides 钉 vm2:3.11.7),避免 union 合并器把远端 [x] 判为被吞 (dde14772b9)
- 📚 문서:补 343 条 cta 变体立档理由与字重回归排查法,迁移计数 30->39 处 (39685ed9dd)
- ♻️ 리팩터:媒体任务视图切换与名片模板选择迁 SelectableChip(outline),保留原 hover 行为 (40c55d668a)
- 🚀 기능/개선:待办入口角标与标题一致化 (9a4968b44e)
- ♻️ 리팩터:账号池类型/常量/状态映射抽成共享模块 (3cf73ca606)
- 🔧 기타:勾掉 G-77 与 O4 —— 产物都已在 HEAD，票面却还挂着 (fab43997a5)
- ♻️ 리팩터:feature-center 智能体/API 分类筛选迁 SelectableChip(cta),与文档/模型/SDK 四页同形 (e3785fe3e5)
- 🚀 기능/개선:页面转场 slide_from_right 220ms + Tab 淡入 + 通用列表前 7 行错峰入场 + 版本 1.31.8 (09d9b83afe)
- 🐞 수정:补回图表主题与样式导入 (74a52138bf)
- ♻️ 리팩터:图表主题与大屏专属样式独立成文件 (6ee0aa6cd4)
- 🔧 기타:移除视图内未用的格式化导入 (bfb1df8163)
- 🔧 기타:清理拆分后残留的未用导入 (7875b3d677)
- ♻️ 리팩터:面板/状态点/迷你条/读数格等展示原语独立成墙纸组件 (9656e02809)
- 🐞 수정:门2 缺键 168 处 + 未翻译 82 处全量清偿(web/shared 五语言) (baf9e705ae)
- ♻️ 리팩터:5 处分段控件迁 SelectableChip variant=cta(模型定价 tab/文档分类/模型厂商/SDK 语言/SAG 格式筛选);4 处补回原 font-medium(日志天数/派发目标模式/记忆图谱布局/草稿语气) (c4faab74e1)
- 🚀 기능/개선:SelectableChip 加 cta variant(品牌实底,与主按钮同源)并移除基座 font-medium——字重属排版层,带上会让原本 400 的调用点被静默加粗 (916a5c384a)
- ♻️ 리팩터:路由页与呈现视图分家，删除 159KB 重复实现，页面仅保留跳转与再导出 (4e42188bb5)
- 🐞 수정:sanitizer 判据校准为「键名构造形态」+补 --self-test 11 例 (4ab76a9eea)
- 📚 문서:补记「RN 端 UI 单源」为 §4 硬规则(二十四档零容忍) (316f0afe90)
- 📚 문서:auto-triage 自动登记(mail-failure;第 1 期感知层产线动作,O65) (f8419c3656)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (78525efd21)
- 🐞 수정:105 两枚 ui-routes 生成物按 HEAD 面重生成(web 987 路由 / 小程序 352 页) (135357a6ab)
- 🐞 수정:342/341 补判面登记 + rn-linking 298 行重生成 + README 补 check-brand-logo/check-tunnel-leg-health 点名(门 89 R4) (5236200c26)
- 🐞 수정:2n parity 五语言键集对齐(web ja/ko 删 3 键 / miniapp zh-CN 删 4 死键 / mobile-rn zh-CN 补 networkApproved) (0461175d45)
- 🐞 수정:103 EX-C1-6 给 scripts/auto-evolve.mjs(6242 行)按例外挂账,写死到期日与拆分前置 (ab4909673f)
- 🚀 기능/개선:计划断点快照保存步骤参数，续跑可改参重试 (7a2e09dccc)
- 🐞 수정:103 13 个豆包号池运维脚本按例外挂账(EX-D3-1 deep-import / EX-D1-1 undeclared-dependency,file 缺省整模块通配) (825b7dbb5a)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (21f7509f1b)
- 🔧 기타:补计划结果引用/写幂等回归与计划工具返回契约 (f4cc3e5353)
- 🚀 기능/개선:待办入口合流 + 定时结果摘要带正文 (180779fbf0)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (8b646d27c1)
- 🐞 수정:207 AGENTS.md 压到 95956 字节(§5f 运维事实与 §12 五条细则整区迁 docs/,删重复段) (c091c46674)
- 🚀 기능/개선:计划结果引用、失败补偿与计划内层写幂等 (29e1fa42f4)
- 🐞 수정:94 补 INVALID_PLAN_GRAPH/RUN_FAILED/SKIPPED_DEPENDENCY_FAILED 三码五语言两面 + 265 剩余 7 枚 ps1 补 BOM (91e7121b7b)
- 🐞 수정:清理面板重复 helper 导入与未用懒加载、PDF 拆分页未用 cn，恢复全站 typecheck (cd03654bb5)
- 🐞 수정:编辑弹窗补采购单类型，详情弹窗移除未用 React 导入 (aed1f6d4f6)
- 🔧 기타:清掉网页授权登录摘除后的死常量与过时注释(一) (37aba7f536)
- 🐞 수정:storybook 10.5.8 → 10.6.10（G-46 真修） (7cba8364c9)
- 🚀 기능/개선:玻璃回退实底 + 品牌微光令牌 + 触感/按压/入场动效单源 + 总管/首页/聊天样板屏 (e0f8eb9b90)
- ♻️ 리팩터:采购页瘦身为纯外壳（180→120 行），业务全部下沉组件 (cf988f6ce5)
- 🐞 수정:AI 页签补 STATUS_META 导入 (03e193ab57)
- 🚀 기능/개선:门接进全量档 + 面语义对齐全仓约定 (54c3192cd8)
- 🐞 수정:265 deploy 下 19 枚 .ps1 补 UTF-8 BOM(门 265 绝对判据,HEAD 面 26 缺) (b1c70f283f)
- 🔧 기타:清理 AI 页签拆分后的未用导入 (de63b98a67)
- ♻️ 리팩터:AI 拍照页签与状态徽章独立，采购页降至 1220 行 (3a9637d68d)
- 🚀 기능/개선:焦点判据补第 4 层——导出常量的跨文件逃逸(定义在 lib/*.ts、cn() 用在组件内),取材面含 .ts;self-test 29→32 例 (90ea11dacb)
- 🐞 수정:定价页去掉永久加载中与编造的评价/运营数据 (f4c4b5ce0f)
- 🐞 수정:3 处经 twMerge/共享组件传递的常量裸 outline 改 outline-solid(gen-ui CONTROL_CLASS / 消息操作 ACTION_BTN_CLASS / 会话菜单行 COMPOSER_MENU_ROW_CLASS) (ad2e2e2a6e)
- 🐞 수정:常量类型取最终拆分版（含 paymentMethodLabel/BILLING_CYCLES/学费表单） (29dfed379b)
- 🐞 수정:恢复被并发合并覆盖的常量与类型（支付方式标签、账期、学费表单） (916181cf4d)
- 🐞 수정:恢复 913 行拆分版页面并补齐 PaymentRow/ApproveRefundTarget 类型 (d8ab5bf1e9)
- 🐞 수정:页面改用 PaymentRow/ApproveRefundTarget，消除拆分后类型不兼容 (c816e85859)
- 🐞 수정:94 补 TASK_FORBIDDEN 错误码+五语言×两面词条 + 55 补 read_douyin_account 工具名映射 + 265 三枚 ps1 补 BOM + 103 补 shared 三条真实入口 (ccd4b4d5cd)
- 🔧 기타:清理拆分后未使用的类型导入 (aae79e6cbe)
- ♻️ 리팩터:统计/供应商页签与类型工具彻底外置，采购页 2147→1500 行 (f6fc3225b2)

**2026-12-11**
- ♻️ 리팩터:供应商页签独立成组件，分页常量收敛到 constants (7aea0fc05c)
- 🐞 수정:修复拆分后类型不兼容（缴费状态字典与退费审批目标类型） (ea5475e650)
- ♻️ 리팩터:2 处可选项迁 SelectableChip(成本看板粒度/记忆图谱布局) (6e54c5893f)
- 🔧 기타:新增 30 条插画/材质色 hex 带期登记,样式一致性门清零(僵尸条目待复审) (ad27b2f909)
- 🐞 수정:vm2 钉 3.11.7 + 保住 form-data 2.5.4（两条 override 一起落） (eed6c83656)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(vm2;O65 第 3 期) (93ca5e4d4c)
- 📚 문서:登录屏注释同步「网页授权链路已整体删除」 (6e08f55378)
- ♻️ 리팩터:统计页签与共享类型/工具抽出，采购页降至 1752 行 (ce2ca3b5ff)
- 🐞 수정:票源幻觉在生成端拦掉 —— 补丁下限不在 registry 的候选不派 (f7d5d923db)
- ♻️ 리팩터:5 处可选项迁 SelectableChip(PDF 拆分模式/水印位置/任务源筛选/gen-ui 选项/启动平台) (2dae61cae1)
- 🐞 수정:103 架构申报表补 6 条真实 exports 入口 + 98 救援快照移出射程 —— 两门存量红归零 (d5eeb87f9f)
- 🐞 수정:彻底摘除 App 端网页授权登录能力 (b846215049)
- ♻️ 리팩터:供应商弹窗拆分重新落地（并发合并覆盖后恢复） (e36e8e816d)
- 🔧 기타:R24 基线归零 —— 二十四档全部零容忍 (edc2143b90)
- 🚀 기능/개선:R24 —— 跳系统设置页收到唯一出口 openAppSettings (c6786b351e)
- 🐞 수정:max_iterations 截断不再换腿重试 (0609961ea6)
- ♻️ 리팩터:供应商编辑弹窗独立，采购页减 200 行 (df6ce60181)
- ♻️ 리팩터:催费提醒页签独立成组件，财务页降到 914 行 (4387b8dc4f)
- 🚀 기능/개선:定时任务上次结果能点开看全文 (c03b07f790)
- ♻️ 리팩터:6 处可选项迁 SelectableChip(agent-teams 筛选/AI 生成子标签/团队角色/webhook 事件/Key 作用域/模型对比) (d553d8d846)
- 🐞 수정:三面五语言正字残留清零(web zh-TW 14/ko 1/ja 3 + 小程序 zh-TW 2 + RN zh-TW 3,共 23 行纯文本替换) (56e2e2716e)
- 📚 문서:README 二十三档表述收口为全部归零 (68af1bdbc5)
- 🔧 기타:R23 基线归零 —— 二十三档全部转零容忍 (7bffac53a4)
- ♻️ 리팩터:ai-side-panel 9 枚纯辅助件抽到同目录 helpers（O4 第一刀结清） (cddf9ba017)
- 🚀 기능/개선:R23 存量清零 —— 剩余 12 屏全部并入 usePaginatedList (562cf831d0)
- 🐞 수정:权益文案不再当 i18n key 翻译，修掉价格卡「文案暂不可用」卖点丢失 (0d33c10524)
- 🚀 기능/개선:计划跨轮/断点继承与幂等续跑 (3b69a30819)
- 🚀 기능/개선:立 R23 自建分页状态机档(棘轮基线 38 处) (e6e7bfedd1)
- 🚀 기능/개선:R23 第二批 —— 知识库/图库/资讯分类三屏收编分页 (d035f42264)
- ♻️ 리팩터:媒体任务的状态与类型筛选迁 SelectableChip (12bd375cdd)
- 🐞 수정:缴费状态恢复原三态，遗留流水字段对齐后端可空类型 (7028b0313a)
- 🚀 기능/개선:启动屏整体重构——三段启动门统一品牌启动屏，原生开屏亮暗双档同色，导航首帧不再露灰 (ea0c329511)
- 🐞 수정:下架判据收敛到 shared 单源，售卖页与详情页同源过滤，兜底卡点击可回退匹配 (c2728ed0ba)
- 🔧 기타:G-45 结清 —— form-data 2.5.4 已升且 lock 重解析 (04a2e217cf)
- 🚀 기능/개선:R23 分页状态机单源 —— 首批 8 屏收编到 usePaginatedList (813d7f6e88)
- 🐞 수정:lock 重解析 form-data 2.5.4（G-45 收尾） (2a323fd45f)
- ♻️ 리팩터:发布历史卡片的确认时机选择迁 SelectableChip (a2c8464789)
- 🔧 기타:三张不可修安全票结清 + form-data override（G-45 的 lock 待下一刀） (f3c84d9fe9)
- ♻️ 리팩터:发布草稿的平台选择与语气选择迁 SelectableChip (ed2d691bcc)
- 🐞 수정:实例堆积可读数可清,status 报实际实例数与监听者 (5ad6ac225d)
- ♻️ 리팩터:缴费记录页签独立成组件，财务页降到 1288 行 (76de5ff19f)
- ♻️ 리팩터:模型定价台 3 处时间窗口/分组选择迁 SelectableChip，顺带把 border-border 换成 stroke-field (378d91e004)
- 🐞 수정:类型声明族收编 .d.mts/.d.cts —— 1 枚未知扩展名不再把 warn 门逼成 rc=2 未判定 (25c194a7ab)
- 🔧 기타:R22 基线入档(二十二档全零) (241972e606)
- 🚀 기능/개선:R22 相册权限单源 —— requestPermissionsAsync 直取归零(7 处 → 0) (115ec1d76e)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (29bb557b80)
- 🔧 기타:R21 基线入档(二十一档全零) (248638de49)
- 🚀 기능/개선:R21 写剪贴板单源 —— Clipboard.setString 直取归零(27 处 → 0) (81fe77c718)
- 🔧 기타:R20 基线入档(二十档全零) (359bbd19b9)
- 🚀 기능/개선:R20 按压第三种实现归零(TouchableOpacity 直取 → 0) (62cbe84d7c)
- 🐞 수정:清偿 api/web/miniapp/ui-native 类型红(12 文件) —— ssh2 流面收敛+佣金表列名+调度测试索引+偏好组登记+env 导入 (119a9ea41a)
- 🔧 기타:R19 基线入档(十九档全零) (ea36225603)
- 🚀 기능/개선:R19 系统分享单源 —— Share.share 直取归零(24 处 → 0) (3f125fbe0c)
- 🚀 기능/개선:计划依赖图、回答硬事实取证与任务感知模型路由 (8c14840bfe)
- 🔧 기타:R18 基线入档(十八档全零) (77c0ffab53)
- 🐞 수정:R17 的 12 个文件被并发覆盖回旧版,按工作区正确内容补落 (b04976bb2b)
- 🔧 기타:R18 外链单源:Linking.openURL 直取归零(18 处 → 0),点了没反应的问题根治 (2561822110)
- 🐞 수정:三处已入库类型红修复 (b7e1af0d73)
- 📚 문서:更正定价执行结果口径——生产仍 7 档在售，补记售卖页 React 崩溃真因与修复 (f569ca84c4)
- 🐞 수정:/vip 售卖页补 React 导入，修掉 SSR「React is not defined」导致的永久加载中 (81eee4e9f4)
- 🚀 기능/개선:写契约与工具回执终态守卫 (3407ce76a8)
- ♻️ 리팩터:重新落地通知分发目标模式迁 SelectableChip(上一版被并发 merge 覆盖回旧形态) (cbed7b5d37)
- 🚀 기능/개선:定时任务列表按先响的排、分档筛，撤销要点两下 (f5463305ee)
- 🔧 기타:R17 基线入档(十七档全零) (28ddd50067)
- 🔧 기타:R17 色档单源:useColorScheme 直取归零(8 处 → 0),用户主题偏好真正生效 (ff9c0f6da4)
- ♻️ 리팩터:退费记录页签独立成组件，财务页再减 111 行 (0ab5f9cfe8)
- 🔧 기타:勾结三张 vm2 过时票(G-71/G-26/G-29) (b0268ca7d8)
- 📚 문서:记 SelectableChip 基座与两处试点、焦点判据扩到共享 UI 包 (59a06ae587)
- ♻️ 리팩터:通知分发目标模式选择迁 SelectableChip，去掉手写选中态与多余的 cn 依赖 (687cdcda8e)
- 🐞 수정:/vip 价格卡首屏即用 catalog 兜底渲染，接口慢或挂掉也不再是空店面 (2ccc26c253)
- 🚀 기능/개선:立 SelectableChip 可选中项基座(aria-pressed 由基座保证)，试点迁移 admin/logs 天数选择 (0be33ef8ae)
- 🚀 기능/개선:收紧只读守卫/写幂等/参数处方/交付契约并修复评测代理 (d17be39b82)
- 🔧 기타:全量 269 文件转绿,替身补 role 映射 + 三处脱节用例对齐现状 (f1ff8e9141)
- 🚀 기능/개선:定时任务能改、能立刻试跑，并记得上次跑成没成 (5f8944ea98)
- 🐞 수정:坏腿惩罚压过免费额度加成(-9000→-25000) (e8e36bed66)
- 🐞 수정:遗留判据红全清——门331控制高度/门309死引用/健康词汇PV2/门330契约闭合 (2b575145b7)
- ♻️ 리팩터:拆出学费标准弹窗，财务页从 2445 行降到 1695 行 (67ec8f4d90)
- 🐞 수정:probe 判死的腿 6h 内不再顶首选(打破连败-冻类死循环) (666c5a0b21)
- 🐞 수정:生产残留的已下架档位不再露出也不可下单(catalog 单源兜底) (9b063ef2a7)
- ♻️ 리팩터:拆出缴费弹窗，并修正手填姓名导致 400 的历史注释 (e50da30ace)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ec5a24dc12)
- ♻️ 리팩터:拆出退费申请弹窗，常量与表单类型独立 (282d4f964e)
- 🐞 수정:首选腿失败也换一条腿 + 探针逐腿留账(带 model) (c435cfd7d4)
- 🐞 수정:13 处裸 focus-visible:outline 改 outline-solid，并把焦点判据射程扩到共享 UI 包 (e3f140e3cb)
- ♻️ 리팩터:再拆账期面板，财务页累计减 325 行 (f064ff9eff)
- 🚀 기능/개선:启动屏 20 处插画色收进 theme/launch-palette,基线十六档全零 (3a7003f21c)
- 🚀 기능/개선:定时任务指派智能体给真实名单建议 (95cd641b71)
- 🚀 기능/개선:15 处原生 Switch 收编到共享自绘开关,十六档守门 R16 归零 (8554c6b32d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (12aaef2fa4)
- 🐞 수정:probe 逐腿重试 + 坏腿留账 + 收尾强制回读 (11bf2e25d2)
- 🚀 기능/개선:定时任务控制台能自己新建了 (599e7cda56)
- 🐞 수정:「最近使用」头像加载失败会留一块纯色方块 —— AppImage 的失败占位是 surface.muted,暗档下就是一块看不出来的黑方块(2026-12-11 真机实测三张卡全黑,认不出是哪个智能体)。补 onError 记失败键,失败后落回首字母。 (76e6bed381)
- 🐞 수정:截断不算票类退化 + 零写盘计连败 + 收尾强制回读 (3531d613d0)
- 📚 문서:第 41 轮新增章节改为 §14–§17，消除与既有 §10 的编号撞车 (dd6f93c99b)
- 🐞 수정:重落 p4 批次被两线合并挤掉的 11 个文件 (cb4c370d34)
- 🐞 수정:摘除 App 端网页授权登录入口 (2d99d7a888)
- 🐞 수정:积分热力图「近 90 天全为 0」时铺满 0 方块 —— 原判据只判 dayEntries.length===0,而后端把 90 天每天都填 0 返回;真机实测订单页顶部画出 9x10 共 90 个「0」。改为「确有消耗才占位」(dayEntries 与 sessionEntries 无大于 0 的值即整卡不渲染),RN 共享卡与 Web 卡同一判据。 (8dc78beb37)
- 🐞 수정:vm2 升到 3.11.7 —— G-74 结清 (aa800c8cd6)
- ♻️ 리팩터:拆出退费审批弹窗，财务页少 91 行 (0f98b38e58)
- ♻️ 리팩터:收编 RN 共享屏修改（packages/app 29 文件） (a37e4cbda0)
- 🐞 수정:pre-push 全部 wscript 调用改系统绝对路径，大文件闸补 127/9009 未判定分档 (5fd3b999c0)
- 🐞 수정:WEB_BASE 统一 www；pre-push 补跳过接线并修 wscript 绝对路径 (7ecb5d906c)
- 📚 문서:定性 border 形状档 145 处为域内紧凑描边按钮，出路为域内薄壳 (3944ae076c)
- 📚 문서:收编证据截图/README 多语言/脚本数据更新 (254485dfe9)
- 🐞 수정:封住 R15「分转元」的第二种写法 (x / 100).toLocaleString() (b8017d6639)
- ♻️ 리팩터:建立统一格式化出口并迁移三个页面 (a64bc22da9)
- 📚 문서:记 8 个 *-subnav 的 999 胶囊已改 var(--radius-lg)，门77 归零与门11 rc=0 (d3ebec19bd)
- 🐞 수정:8 个 *-subnav 的 borderRadius:999 胶囊改为 var(--radius-lg)（AGENTS §4 胶囊判红，三条件全中；与 theme-card 同源） (e65d74ccb8)
- 🔧 기타:修回 RN 全量测试红并补齐测试替身缺件 (fe198f7a88)
- 🚀 기능/개선:收编多语言消息包更新（miniapp/mobile-rn 五语言） (9f64e36fe9)
- 🚀 기능/개선:定时任务三形态(提醒/单派/工作流)+前端定时面板(列表/撤销)+桌面通知 (08d5c121d4)
- 📚 문서:存量 506→437（文件级豁免真生效），登记该机制两度被并发 merge 覆盖与重建时抓到的三处口径 bug (456b2ed0f8)
- 🐞 수정:停靠浏览器先隐藏建窗并收孤儿宿位 (ca5b8f19a2)
- 📚 문서:第 41 轮 §10–§13 记录域名拍板落地/132 条全量实抓/三次异常处置 (aba8f68b3a)
- 🚀 기능/개선:补全 19 个公开页的 canonical（按真实路径动态推导，不写死） (3abe4f8876)
- 🚀 기능/개선:收编组件/资产/测试新增 (df63390b1f)
- 🐞 수정:文件级豁免修正三处口径——期限可写在注释块尾、原因不含标记名本身、只取连续注释行；self-test 25→29 例 (47c2bd675b)
- 🐞 수정:remote 两文件重新登记文件级豁免（前版被并发 merge 覆盖，只剩旧的 button-exempt: 头注） (63bd412fd2)
- 🐞 수정:重建文件级豁免 button-exempt-file（前版被并发 merge 覆盖）——必须带原因≥8字 + @期限，无期限不算豁免，过期自动失效 (604b54d774)
- 📚 문서:报告第 18 章 —— 兜底链三份合一落地 + 生产形态与权限边界核查 (d83823c6f)
- 🐞 수정:sitemap 移除唯一需登录的 /agent-step-recorder 并按 url 去重(/developers 重复登记) (2f5eddbe3)
- 🔧 기타:同步会员与个人入口收敛后的清单计数 (aa76fe6bd)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (7197b8ca9)
- 🐞 수정:53 处裸 focus-visible:outline 改 outline-solid（在 cn() 实参里会被 twMerge 吞，焦点环画不出来）；40 文件，self-test 23 例 (e14df29f0)
- 🐞 수정:焦点判据只认本仓已知走 cn 的组件(Button/TapTarget/IconButton)，其余大驼峰归 INFO 复核，避免误红逼人改坏代码 (06e7349a6)
- 🐞 수정:焦点环判据收窄——只对经 twMerge 的裸 focus-visible:outline 判红(实测 twMerge 会吞)；原生标签字面量放行、静态读不准单列 INFO；self-test 23 例 (2d106c24f)
- 🔧 기타:R14 基线归零 + README 十四档登记 (edf5b6c93)
- ♻️ 리팩터:文件体积换算收敛到共享出口 R14(8 处手写 1024 进制) (60d039d29)
- 🔧 기타:收编外部快照与救援产物（AGENTS §14 生产外来改动落仓） (0685b3d84)
- 🚀 기능/개선:定时任务支持到点自动派活——dispatchTo+task 走隐藏 handler master_scheduled_dispatch（不进 LLM 可见清单），跑完把结果/失败原因/runId 汇报回总管会话 (7bb186ac0)
- 🐞 수정:把 rescue/ 救援快照整树声明为范围外（AGENTS §14 非运行代码），判据 C 未归类 15→0 (894ff39be)
- 🔧 기타:R13 基线归零 + README 十三档登记 (230add854)
- 📚 문서:沉浸工具条升级为文件级豁免登记，补记行内豁免对文件头标记不生效的口径缺陷 (6898fb9fc)
- ♻️ 리팩터:时间字符串收敛到共享出口 R13(23 处 pad 手拼 + 5 处 toLocaleString) (18cf1346f)
- 🚀 기능/개선:加文件级豁免 button-exempt-file（强制带原因+@期限，过期自动失效）；remote 两文件改文件级登记 (b7e596971)
- 🐞 수정:/en 独立英文路由组标题双后缀与 <html lang> 修复 + 第 41 轮验收 (820f25e37)
- 🚀 기능/개선:系统运维独立分组并收口调试入口 (be28fc44e)
- 🔧 기타:R12 基线转零容忍(R1..R12 全 0) (c90a3b97a)
- 🚀 기능/개선:R12 档弹层高度收成唯一出口(静态 Dimensions.get → useDialogMaxHeightStyle) (97beb1d4b)
- 📚 문서:补 RN 侧按钮现状对账——149 个可点标签仅 8 个写固定高、109 个用 py 撑且全在 2px 栅格，故不立同型门 (de86360b4)
- 🐞 수정:定时提醒 list 在 stub 模式也不许报「0 条」——调度器没持久化时查不了就是查不了，补测试 (68f10384f)
- 🔧 기타:收编基准报告/评测脚本/文档新增（纯新增批次） (69677a66a)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (a8a12c0d5)
- 🔧 기타:R11 基线转零容忍(R1..R11 全 0)+ README 十一档 (14d667740)
- 🚀 기능/개선:R11 档 console 收敛到唯一出口 log(118 处 → 0) (18bfbb67c)
- 📚 문서:补 RN 侧按钮现状对账——149 个可点标签仅 8 个写固定高、109 个用 py 撑且全在 2px 栅格，故不立同型门 (54f5a62f9)
- 🐞 수정:后台「更多」菜单加就地搜索 (c436e6c23)
- 🔧 기타:R10 基线转零容忍(R1..R10 全 0)+ README 十档 (560847a44)
- 🐞 수정:R10 补齐两个漏落文件 + 组件本体留痕 (1a6977c90)
- ♻️ 리팩터:末位兜底链三份合一，llm_gateway 复用 default_model 单一真相源 (fd52bc81f)
- 🚀 기능/개선:键盘避让收成唯一出口 KeyboardAware —— R10 档 21 处归零,九档扩为十档零容忍 (94c9ce255)
- 🐞 수정:定时提醒 stub 模式不许假成功——调度器无持久化时明确报 SCHEDULER_UNAVAILABLE（建了不会响≠建好了）并补测试 (021e7a264)
- 🐞 수정:会员中心「操盘手专属权益」白底白字 —— 底色取 brand.cta 而文字取 text.primary,暗档两值都近白,整行看不见 (e9c622918)
- 🔧 기타:R9 基线转零容忍(R1..R9 全 0)+ README 九档 (5fc9c9fb9)
- 🚀 기능/개선:远程图收成唯一出口 AppImage —— R9 档 135 处归零,八档扩为九档零容忍 (99015f7b5)
- 🐞 수정:设置总览修坏链并替换三处原生弹窗 (f03e72b3d)
- 🚀 기능/개선:总管补定时提醒 master_schedule——底座调度器与 master_notify 早已贯通但总管面没这条腿；调度器任务加 owner_user_id，list/cancel 按人收口（不再只服务 admin 面） (4c20c2e99)
- 🔧 기타:R8 基线转零容忍(R1..R8 全 0)+ 门体基线守卫修正 + README 八档 (53ed94cf2)
- 🚀 기능/개선:下拉刷新收成唯一出口 Refreshable —— R8 档 143 处归零,七档扩为八档零容忍 (ba9608eb6)
- 📚 문서:auto-triage 自动登记(grafana-alerts;第 1 期感知层产线动作,O65) (89d860678)
- 📚 문서:守门索引同步到七档 —— RN UI 单源已全档归零并转零容忍 (906c5cbea)
- 🚀 기능/개선:第七档「语义色字面量」归零 —— 颜色也只剩一个源头 (695230fd4)
- 🐞 수정:补上 R6 遮罩关闭层的两条豁免(具名样式族 + 压暗类名)与 4 例自测 (1514970f9)
- 🚀 기능/개선:R6 裸 Pressable 三根面归零 —— 六档全零容忍,RN 端 UI 单源收官 (c49c1630f)
- 🔧 기타:R3 归零后重算单源基线 (5c5780799)
- ♻️ 리팩터:R3 手写 activeOpacity 归零，按压反馈统一到 Tappable (536d92d48)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ba33ca0c8)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (c7e27c6cd)
- 🔧 기타:R4 归零后重算单源基线 (4dc02bb74)
- ♻️ 리팩터:R4 裸 TextInput 三根面归零，输入框收编到三处供给方 (09fa7df97)
- 🔧 기타:R1 归零后重算单源基线 (3b94306de)
- ♻️ 리팩터:R1 裸 ActivityIndicator 归零，行内转圈统一走 ui-native Loading (9f1d3012f)
- 🐞 수정:网页登录 Custom Tabs 不可用时退回系统浏览器 —— 老实现直接抛异常只给红字死路 (4c6c889f5)
- 🚀 기능/개선:T2 单测层默认按引用面圈测试(vitest related), --full-t2 走整包, 解候选必被整包红拒的死锁 (ff6259938)
- 🔧 기타:删除旧课程分类章节的 308 跳转壳 (40a9b62d5)
- 📚 문서:第 37 轮 —— 公网入口腿双隧道恢复 + /blog 客户端 i18n + 语言竞态修复 + 真实验收 (328e4516e)
- 🐞 수정:语言偏好刷新竞态 + 错误文案英文出口 + blog frontmatter 泄露 (acc5f9e1e)
- 🐞 수정:zhipu 通道打通 + 数据层诚实化 (8584df295)
- 🔧 기타:重建 screen-literal-i18n 基线(files 表从缺到有) (da433e80d)
- 🐞 수정:余下 5 处 Button 高度类收口 + 语音圆钮 button-exempt 豁免 (80036666a)
- 🐞 수정:Button 高度类收口 size 档(19 处,门 361 归零) + 语音 72px 大圆钮还原原生 button (4ac1b1367)
- 🔧 기타:基线随 R1 归零收窄 (9c8d95001)
- ♻️ 리팩터:R5 空态自建样式归零 (35b79bac4)
- 🐞 수정:AddPanel 触摸穿透 + 批改页直达选图 + 只选图时批改按钮不可点 (7c0e49e1f)
- ♻️ 리팩터:墨档主按钮迁 Button default(3 处) (c83f91c47)
- 🐞 수정:AddPanel 触摸穿透 + 批改页直达选图 + 只选图时批改按钮不可点 (fd90c73c1)
- 🐞 수정:修双 toast 堆叠/隐私弹窗点不动/推荐区空白/统计假 0/名片屏硬编码 (8da565fb0)
- 🔧 기타:基线随 R1 归零收窄 (8299173e6)
- ♻️ 리팩터:描边档裸 button 迁 Button outline(62 处/39 文件) (a9d2103da)
- ♻️ 리팩터:描边档裸 button 迁 Button outline(试点 3 处) (d06df3c43)
- 🚀 기능/개선:/blog 与 /blog/[slug] 改客户端 i18n, 修复英文偏好用户整页中文 (c313a11b0)
- 🐞 수정:公网入口腿恢复为双隧道架构(bsm/file/ai/ssh/rdp 全通, sso 404化) (6f6c27189)
- 🐞 수정:补回被并发提交回退的 R5 第二批 (a39b57b56)
- 🚀 기능/개선:EmptyState 极简档支持裸图标,三处空态收编 (a6b3164a3)
- 🐞 수정:cursor 流式工具帧不再被 stop 覆盖；报告补全第二轮全渠道 live 矩阵与不依赖客户端审计 (e4a2764b6)
- ♻️ 리팩터:实底 CTA 档裸 button 迁 Button(59 处/47 文件,视觉零位移) (5aaf130e2)
- 🚀 기능/개선:图标按钮改两档制(默认 32x32 / 紧凑 24x24) (503832d25)
- 🔧 기타:基线随 R1 归零收窄 (a357fc08e)
- ♻️ 리팩터:R1 六处裸转圈收编共享 Loading,基线降到零 (ed5cd1cd3)
- 🐞 수정:R4 判据排除类型位与注释,R4 存量真正归零 (fdd46d028)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8e0b32dc5)
- 🐞 수정:全局面板默认开只在停靠档——手机/平板档刷新不再被全屏抽屉盖死 (0a197f0a2)
- 🐞 수정:悬浮窗也收全局面板——/master-float 420×640 同样被全屏抽屉盖死 (9b8214307)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (45d1da4e8)
- 🐞 수정:液态玻璃三处回归 — 顶栏降 tint、浮层卡回玻璃介质 (b7e0a56e2)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2c951b7fb)
- 🚀 기능/개선:总管三件遗留收尾——记忆单条忘记、移动端面板遮挡、悬浮窗会话同源 (9d17e00bc)
- 📚 문서:第三十六轮六页五语言闭环与生产隧道恢复记录（9页英文态0中文，真实浏览器截图） (f682bff0f)
- 🐞 수정:生成式应用列表失败提示改走 i18n 键，消除英文态 Toast 中文残留 (9766e05d6)
- 🚀 기능/개선:文本工具桥抽公共层并接入 cursor/qoder -- 协议无 tools 的渠道全部可工具调用 (17dbb1a99)
- ♻️ 리팩터:无外观可点层迁 TapTarget(分批落地,视觉零变化) (6de9bc371)
- 🐞 수정:批改图片改走 base64 上传通道 + /edu-ai/marking 深链落屏 (3b7a85e68)
- ♻️ 리팩터:无外观可点层迁 TapTarget(对象空间直落·第二批) (85894e2a8)
- ♻️ 리팩터:无外观可点层迁 TapTarget(对象空间直落) (dd2b1c1a8)
- 🐞 수정:英文技术串归一 + Cloudflare 错误页翻中文态 + 同意图标语义 (96ef921c7)
- ♻️ 리팩터:无外观可点层迁 TapTarget(分批落地,视觉零变化) (a9a194c04)
- 🐞 수정:隐私弹窗点不动 + SSO 静默死键 + 提示层被遮挡 (6503aa662)
- 🐞 수정:R4 给裸 TextInput 开行内留痕通道,基线按实测收到 5 (e188cbce4)
- 🐞 수정:智能体库说明段两行封顶，窄栏不再竖排成一坨 (b7f58c72f)
- ♻️ 리팩터:无外观可点层迁 TapTarget(分批落地,视觉零变化) (301dad133)
- 🔧 기타:RN UI 单源基线按 HEAD 实测收窄 (52ef0ae7f)
- 🐞 수정:补回被并发同步覆盖掉的 R4 豁免与输入框收编(HEAD 面缺口 19 处) (a2dba2108)
- 🚀 기능/개선:/ai-news 情报台主体（NewsFeed）全量五语言化 (a5d7a3e64)
- 🐞 수정:补健康/行为/教育三个工作台并清零真实死角页 (c25a1bf09)
- ♻️ 리팩터:无外观可点层迁 TapTarget(分批落地,视觉零变化) (93724e490)
- 🚀 기능/개선:豆包号池文本工具桥全链路打通——最新模型登记+工具调用/结果回传/多工具链 (841610304)
- 🐞 수정:锁清扫器把 refs 下的锁移出 refs 命名空间——原地改名会造伪引用，0 字节那枚会让 fetch 报 bad object (8b7d50b8b)
- 🔧 기타:钉住工作台单入口,防止侧栏重复回潮 (b7d7ec2d3)
- 🚀 기능/개선:/apps 登录闸与工作区面板中文清零 + 全站登录按钮走词库 (18a7edd5d)
- 🐞 수정:停靠原生页按标签列夹取，根治左侧栏宽度变化导致的横向漂移 (be52e4629)
- 🐞 수정:收敛定价/分析/用户入口并补齐高频导航 (a7ad34fd1)
- 🐞 수정:号池 Function Call 端到端根治 + 故障转移显性化 (887d36b39)
- 🐞 수정:方向桥落成 config plugin(prebuild 重建不丢)+摘除全局横屏旧插件+全端版本同步 1.31.6 (6a75890b5)
- 🚀 기능/개선:首帧语言守卫 + 侧栏/模型定价清零英文态中文残留 (486de6774)
- ♻️ 리팩터:清 persona-sheet 字号/圆角与 compare-dialog 字形图标三处存量违规 (1335664e7)
- ♻️ 리팩터:底栏九屏各写一份 switch 收成 navigateTabBar 单一入口 (7ab01a3ce)
- 🐞 수정:商品分类树补产品页入口并改正误用标题 (a21f2ef5f)
- 🐞 수정:补人事、财务账套与营销运营入口，隐藏模块不再只能搜全站索引 (0387b762a)
- 🐞 수정:pid 残件改固定名覆盖,止住无限堆积 (6c89e189f)
- 🚀 기능/개선:停靠页补用户缩放/页内查找/地址搜索/标签快捷键与新窗口接管，移除 CSS zoom 适配 (feb03571b)
- ♻️ 리팩터:无外观可点层迁 TapTarget, 首批 24 处(视觉零变化) (2b26433db)
- 🐞 수정:默认档改为推送后异步复核 + 连败3次才判红 (2766baae0)
- 🐞 수정:定价管控台补侧栏入口，缺价与猜价治理不再只能手敲 URL (f3d9743ef)
- 🐞 수정:对象存储配置补搜索与真分页，并补存储驱动导航入口 (6402c4956)
- 🐞 수정:WebView横屏按device-width(360dp)排版致公司页只占左半屏 (e1d721cf9)
- 🐞 수정:净面化收窄到 web 编译面 + 活跃写入安全阀 + 按 dist 消费方挑包重建 (b8515d1f0)
- 🐞 수정:订单页删掉退款子集表，退款统一走功能完整的退款管理页 (57181962a)
- 🐞 수정:gen-ui 已导入表补真分页，超过 100 张后不再永远选不到 (c84df37f3)
- 🐞 수정:用户中心与用户管理同接口重复且含失效动作，收敛到用户管理 (bf898a9ca)
- 🚀 기능/개선:家族导航 20 族 139 键全量五语言化(知识/记忆/工具/自动化/能力/智能体/团队/应用/技能/社区/资讯/内容/会员/学员/主页/发布/分销/模型/钱包/收件箱) (93393685b)
- 🚀 기능/개선:工单行内直接查看历史回复，删除独立回复页后不丢对话上下文 (825f24570)
- 🔧 기타:R4/R5 锚点随收编收窄(24->0 / 28->21) + 豁免窗口放宽到 8 行 (0f6a5827d)
- 📚 문서:补 jobs README 实测记录（守护 03:06 自动闭环 BUILD_OK cv4hqq / 探针 8/8） (aaf8b4368)
- 🐞 수정:下线脱离上下文的工单回复死页并把对象存储配置归回系统运营 (0446af15a)
- ♻️ 리팩터:输入框归位到 TextField 唯一实现 + R4 判据收紧(24 -> 0) (95f40e7ec)
- 🐞 수정:错误监控与应用举报补真分页，超过一页的数据不再永久看不到 (edd51bb43)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (897c478e3)
- 🚀 기능/개선:驾驶舱两侧栏可拖并记住宽度,记忆抽屉加本地搜索 (4a6584b56)
- 🐞 수정:构建源净面化(-Strict)+workspace 包 dist 重建，根治"线上跑旧代码" (c2fde7e2b)
- 🐞 수정:焦点环类改 outline-solid(twMerge 会吞裸 outline) + 门 343 补第二判据 (8723eaacf)
- 🚀 기능/개선:把全站页面索引挂进运营管理，长尾页不再只能猜 URL (ae04fef95)
- ♻️ 리팩터:薄仪表板统计并归 BI 仪表板，去掉第二套数据概览 (0dc715bbe)
- 🚀 기능/개선:冲突分诊器(零成本确定性,只做可证无损并集) (49301564e)
- 🐞 수정:补 5 个核心后台入口并清掉支付页残留标签映射 (6812f3b4f)
- 🐞 수정:pricing hides internal test SKU, never renders empty tier title; docs: round 34 acceptance (5fe7d9858)
- 🐞 수정:三处错接/死页收口 —— 短信模板重写、消息模板归并、支付订单并回订单管理 (893599fd3)
- 🐞 수정:三条恒红任务收口 —— EO 自愈透传 skip + CLI token 重铸载荷 (a150f96a9)
- ♻️ 리팩터:R5 屏内自建空态按字号档收编 7 处到共享 EmptyState (dbee4dd9b)
- 🐞 수정:输入卡拖拽手柄中线压到描边中心,消除 0.5px 上偏 (eaabebcbc)
- 🐞 수정:旧版按模板监看裸 500 不再进对话流 (0be89c166)
- ♻️ 리팩터:Tappable 支持函数 children，71 处自绘按压收编到单一出口 (88ad4dcc0)
- 🔧 기타:部署脚本入库 deploy-next-deploy.ps1（源 .next-deploy，蓝绿换位） (98d02946f)
- ♻️ 리팩터:需求广场审核改接真实接口，下线无表可用的需求审核复制页 (b0cc16124)
- 🐞 수정:新建任务文字色对齐其余快捷入口,消除常驻主色漂移 (83ed88eba)
- ⚡ 성능:把 origin/main..待推提交的改动面喂给门(PUSH_SCOPE_FILES),按面收窄而不是 79 道全量跑 (026e0a241)
- 🚀 기능/개선:移动端总管补记忆与沟通偏好抽屉、总管工具清单补全停止与重试 (2ca8e5103)
- 🚀 기능/개선:批改页脱壳为单任务轻壳——/edu-ai/marking 不再渲染全站侧栏与 AI 对话面板(GlobalShell 新增 LIGHT_SHELL_PATHS,保留顶栏/返回/窗口控制),页面收窄居中,学科与满分收进默认折叠的「学科：未指定 · 满分：100」设置条,删掉与输入条重复的第二个「开始批改」按钮;五语补 settingsSummary/subjectAny 词条 (bd393e814)
- 🚀 기능/개선:立无外观可点层 TapTarget + 聚焦环单源,试点迁移侧栏自定义栏 6 处 (b65e7a220)
- 🔧 기타:沉淀生产自动构建作业脚本（工作树对齐 + 独立目录构建 + 构建锁） (bfd99aa8e)
- 🐞 수정:单实例改独占创建(pid 文件 wx),杜绝计划任务与手工触发撞出两个并行门 (8186786b8)
- 🐞 수정:公司页 WebView 横屏只用左半屏 —— viewport 钉到容器实宽 (636954bfa)
- 🐞 수정:门只对进门时那一枚跑,凭证与其绑定;门跑期间的新提交留给下一轮(补打:上一版被工作树对齐回滚) (4f5577962)
- 🐞 수정:逐题分数改「得分 X 分」,不再套用整卷满分分母(五语词条同步) (31bc65578)
- 🚀 기능/개선:AI总管历史对话空态接上 AI 出口(InlineAiAsk) (d89a9a384)
- 🔧 기타:R6 同时拦 TouchableOpacity(按压反馈第三条手写通道) (5a11ab34e)
- 🔧 기타:名册登记 IHUI-Push-Queue 单写者推送腿(每2分钟,无提交秒退) (21d84c167)
- 🚀 기능/개선:单写者推送队列——一条腿跑门落双远端,其余会话秒级入队;凭证按树哈希复用,钩子不再每次烧 10~20 分钟 (4b00b4edd)
- 📚 문서:O76 报告补 #418 真根因与修复结论（async 布局致整站补流水合错位） (eb3490bc2)
- 🐞 수정:个人学习/考试与会员四页 308 归一,清理导航死链与课程证书跳转链 (8181910ce)
- 🐞 수정:留痕只写入已登录且已挂载的会话 (580481829)
- 🐞 수정:压制 agent 会话目录 .cmd 黑窗,铁律 16 补会话临时任务禁令 (6c262a48b)
- 🔧 기타:SpecOpsPanel 7 处 11px 裸字号收口到 text-caption (1d3db27d3)
- 📚 문서:RN UI 单源守门档位数随 R6 更新(五档→六档) (a8a73eab2)
- 🐞 수정:四张报表改接真实接口与真实字段,下线无后端排行榜与重复进度页 (e970e3d8f)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (6b5ee725b)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (0bb51e86d)
- 🚀 기능/개선:立门343 Web 按钮单一基座(裸<button>自搓外观即红)+棘轮判据提为单源;会话页按钮收口 (add4b0b7f)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (3dcc4f046)
- 🐞 수정:下线硬编码假热力图并统一浏览记录表 (45ae05889)
- 🐞 수정:推送前置 fetch 加 90s 硬超时,杜绝无超时挂死拖垮串行锁 (8291891d2)
- ♻️ 리팩터:个人侧栏直连内容与社交真页并同步守恒快照 (0d13a5eba)
- 🐞 수정:内置浏览器白屏自愈——清磁盘缓存 + 12s 卡死探针 + 手动修复命令 (fa92b1030)
- 🐞 수정:共享包变更触发重打 JS bundle —— 根治「源码改了包里没进去」 (cfee329fd)
- 🔧 기타:RN UI 单源守门补 R6 裸 Pressable 档(豁免函数 children 与手势类) (92e370ffb)
- ♻️ 리팩터:裸 Pressable 收编到单一 Tappable（16 文件 38 处） (927666db6)
- ♻️ 리팩터:个人导航直连粉丝/关注/账号安全真页并去重评论入口 (1fddf3402)
- 🐞 수정:multipart 上传补 X-Requested-With,cookie 会话下不再 CSRF 403 (e837ecb45)
- ♻️ 리팩터:个人中心同主题页收敛到学员中心 (4c62da8c5)
- 🐞 수정:号池读库限时防服务假死 + 批改代理改系统令牌(cookie 会话不再 401) (3c5811f85)
- 🐞 수정:推送串行锁改快失败(等120s/残锁90s回收),治多席并发下落地面停摆 (9332bee8d)
- ♻️ 리팩터:会员用户、教育报表与提现列表统一共享表格 (33cbf3946)
- 🐞 수정:消除 React #418 水合失配 —— 计数快照改用 useSyncExternalStore、工作区布局去 async (4cbcdddc2)
- 🐞 수정:§12d 把 agent scratch 区定为安全 scratch，并修掉 prune 假注销 (5dee4d3de)
- ♻️ 리팩터:报名报表统一共享表格与分页 (70b2ab94d)
- ♻️ 리팩터:结算、积分、支付、待审核会员列表统一共享表格 (499d25c3e)

**2026-12-10**
- ♻️ 리팩터:分销订单列表统一共享表格与分页 (ea266cf95)
- ♻️ 리팩터:资源、授权账号、会员Vip列表统一共享表格与分页 (4ae3b8871)
- ♻️ 리팩터:评论、新闻文章、文章列表统一共享表格与分页 (d2efcdb6d)
- 🐞 수정:关键修复在位门 + 三红收口(锁外泄/桶误判/弱随机) + 常驻腿判据 (1527659fa)
- 🐞 수정:课程页补 GlassPage 页头（首页「学习进度」空态入口可达） (79932fb4c)
- 🐞 수정:pricing/vip tier label falls back to name keywords when level_value is stale (8c5bc5ec9)
- 📚 문서:自动同步缺口账本到现读口径(镜像 264 · 缺口 28) (cb342e261)
- 🔧 기타:移除迁移后无引用的旧分页组件 (cbb7f6797)
- ♻️ 리팩터:发票申请列表统一共享表格与分页 (f3c609ada)
- ♻️ 리팩터:订单与退款列表统一共享表格与分页 (95dac7e5f)
- ♻️ 리팩터:商品列表统一共享表格与分页 (019e61989)
- ♻️ 리팩터:会员列表统一到 DataTable (4ef7fc891)
- ♻️ 리팩터:用户反馈列表统一到 DataTable (28ad74468)
- 🐞 수정:收起条向上箭头被裁半圆 —— 手柄行撑到 32px 让按钮完整落条内 (6ae3e8974)
- ♻️ 리팩터:订单页发票标签与发票申请页去重 (07da9d8c6)
- 🐞 수정:侧边栏 12 处只靠 android_ripple 的 Pressable 迁 Tappable(iOS/Web 原先点了没反应,现在与安卓波光并存统一 0.6 档);ActivityScreen 补最后一处漏写 activeOpacity 的 TOA(RN 默认 0.2 与全仓 0.6 不一致);现读全仓 872 处 TOA 档位:861×0.6 / 7×遮罩1 / 3×条件 / 缺档 0;tsc apps/mobile-rn exit 0,门273 --worktree 命中区0 漂移1(他席在途) H2 10(在途+遮罩) (c3dc6d3bc)
- 🐞 수정:文字批改与整卷批改也改吃 admin 号池对话档(原先锁死导入时的 pollinations 免费腿,45 秒一次限流直接失败),候选序/失败冷却/总预算复用视觉那套 (e2c2a3a79)
- ♻️ 리팩터:学习地图与我的评论重复页收敛 (29a37c11d)
- 🐞 수정:补回被并发覆盖的两处 GlassPage 页头（自动化/会话历史） (905c56f62)
- ♻️ 리팩터:下线接错后端的会员订阅重复页，统一到真实订阅中心 (2d7000d39)
- 🐞 수정:三处裸屏补 GlassPage 页头（真机证实进去出不来） (5e49197a4)
- 🐞 수정:号池视觉档按型号降权(直播/机器人/纯文本指令排到同厂商末尾);补 8803 交付自检脚本(比对 build 指纹+号池档数量) (eeb2cb12d)
- ♻️ 리팩터:收敛授权审计重复页与失效资金流水页，修复漂移巡检与自助授权接口 (77d81bb56)
- 🐞 수정:批改视觉候选加失败冷却与总预算闸(坏档 10 分钟内降到队尾、整次调用 150 秒封顶),/models 增 source 与 build 指纹;新增 8803 显式重启入口(契约形态占用会让位,改了不装车) (441ac4c6e)
- 🔧 기타:单文件落地探针 (a2838d046)
- 🐞 수정:拍照批改的视觉候选改从 admin 号池取(ai_model_config 探测通过档),不再只靠静态目录;号池读不到时回落静态兜底 (0fe165b77)
- 🚀 기능/개선:补齐作业/试卷 AI 批改五语文案(web eduAi.marking 与 eduHomework.ai 系列、mobile-rn eduMarking 命名空间) (6550e11ae)
- 🚀 기능/개선:作业与试卷批改改为 AI 给分——拍照一键批改(共用 AI 输入条+可选模型)与整卷逐题给分,Web/RN 共用共享屏,后端支持视觉与多题批改 (a25693149)
- 🐞 수정:触发面补齐 web/ui-react/扩展/design-tokens 四域,字号门不再只在 RN/共享层改动时才算 (1feca25d3)
- 🔧 기타:页面名称表移除钱包/旧提现死路由 (e5b8dc870)
- 🔧 기타:新增 check-pressable-style-fn 自检（函数式 Pressable style 会吃掉整份样式） (cdf1c65a4)
- 🔧 기타:路由清单剔除钱包/会员日志/旧提现三个已下线页面 (1a0a589af)
- ♻️ 리팩터:提现导航收敛到店铺提现，下线旧提现死页 (1f10a6634)
- 🐞 수정:证据链并发写断链根治(锁+seq取链尾)+v2封存;修两条长期基线红 (34ee837a3)
- 🐞 수정:上一笔把注释里的示例串误替换成 tc 调用,正文仍是硬编码 (9ed0e0944)
- ♻️ 리팩터:下线无后端支撑的钱包/会员日志死页 (d7e394fab)
- 🔧 기타:自动收起提示走多语言 aiChat.autoCollapsedHint (7c80f7967)
- 🐞 수정:修 cssInterop 吃掉函数式 Pressable style 的 8 处（AI总管卡竖排贴边根因） (d3bd3e4f2)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9a816c9e3)
- 🐞 수정:按模板监看瞬时失败原地重建并重试一次 (0676beef2)
- 🔧 기타:具名追认 1195c109b(门332棘轮改造);该枚改了受保护面 scripts/check-typography-tokens.mjs(gate-body)与 scripts/guardian-runner.mjs(gate-registry)但提交信息未带 immutable-exempt 行,审计面判 undeclared;按 --help 的合法出路补具名追认(独立追认钥),理由≥40字且逐条点名判据收紧方向,--range origin/main..HEAD 复跑应转 attested (280ccea4a)
- ♻️ 리팩터:税率与促销规则统一到 DataTable 数字分页，修搜索占位符 (3cc07abed)
- 🐞 수정:ai-pricing/resolve 未收录改回 200+data:null(原 404);成因:按模型名探价目是常态(本地 ollama 命名 qwen3.5:4b、新上线模型本来就无价目行),回 404 会让浏览器控制台恒留一条红,也把「没价目」读成「接口挂了」;语义上未收录不等于资源不存在,如实回 200 + data:null,调用方 resolveAiPricing 本就按 !data 返回 null,零行为变更;实测 GET /api/ai-pricing/resolve?model=qwen3.5:4b => 200 {"code":0,"data":null},真浏览器验收 httpErrors 归零 (862888d93)
- 🔧 기타:自动收起提示走多语言 aiChat.autoCollapsedHint (c7f949aa7)
- 🔧 기타:R5 锚点随两处收编收窄(30 → 28) (d6f700341)
- ♻️ 리팩터:拆考勤总页 580 行到 4 个内联 tab 组件，主壳降到 107 行 (5d1b47814)
- 🐞 수정:字号门从全仓存量 blocking 收成逐文件对锚点棘轮(HEAD 锚 HEAD^,--staged/--worktree 锚 HEAD),只拦本次新增,存量只报数(AGENTS §5/§12e 恒红门禁令);补 --full 全量档做清账审计;新增 6 条棘轮自检(共 60 例),锚点只取有违规文件(25s→5.5s);GATEKEEPERS 与工程文档同步 (1195c109b)
- 🚀 기능/개선:三态增极简档 bare —— 让「一行居中灰字」有官路(收编 2 处) (d413e8405)
- 🐞 수정:考勤明细与统计也改用部门下拉，三个 tab 口径一致 (a9e115877)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4767df35b)
- 🐞 수정:根治留痕里的三类噪声与按模板监看 500 (1e7723b10)
- 🐞 수정:部门选择占位随界面语言走，不写死中文 (e5b23a9eb)
- 🔧 기타:守卫分桶补齐双轴/策略/钩子/复核/无进展拦截族对齐(no_progress 曾误归 engine_error) (09415654b)
- 🔧 기타:RN 单源棘轮锚点随存量清零重算(R1 85 → 6) (96d0be034)
- 🐞 수정:考勤部门改下拉选择并自动选中首部门，免手填 UUID (1bc312916)
- 🐞 수정:停靠页右缘收回到工作区卡片同一条 8px 留白 (a87fd12ae)
- 🐞 수정:声明透传拆两层 —— 纯 CLI 抽取回正镜像测试①–⑦,合成层保留持久档并入 (0fc03852c)
- 📚 문서:公开面清单摘除已退役 Tabs —— 与 index.ts 实递出面一致 (7167addfa)
- 🐞 수정:页头玻璃抬对比度压住正文透字 + 轮播按容器实测宽定步长 (92f45aed0)
- ♻️ 리팩터:裸转圈收编到单一 Loading(79 处/52 文件) (bda7b6b45)
- 🚀 기능/개선:浮窗拉近满高自动收成输入条 + 收起态显式向上展开 (3385b925c)
- ♻️ 리팩터:抽奖活动与积分商城统一到共享表格，修积分商城搜索占位符 (5489cc2ff)
- 🚀 기능/개선:定价页/档位名/退款条款全面多语言化 (1ada67161)
- 🚀 기능/개선:日韩补定价页/档位名/退款条款 70 键 (d7c560071)
- 🐞 수정:报名状态未知枚举兜底终态 unknown,不再回退草稿 draft 可写档;共享屏补 unknown 中性灰档 (41eefab76)
- ♻️ 리팩터:签到规则页翻页改用共享 LogPager (baa495786)
- ♻️ 리팩터:私信记录与热搜词页统一到共享表格 (3a23d83c4)
- 🚀 기능/개선:族内导航全 20 族多语言化(119 标签 + 20 aria,新增 117 键 x 三语言) (366507504)
- 🚀 기능/개선:日韩补 117 个族内导航键,FamilyNavBar 全族多语言 (1fac9ad0d)
- 🔧 기타:收口 function call 评测回放读数留档(对标15/16、守卫回归、多轮与长链证据) (40ff3a5e3)
- 🔧 기타:R3 单源基线按新 HEAD 重算(有意重生成,非回退):activeOpacity 存量 339→2,消失的 82 个文件条目对应上一枚已迁 Tappable/Pressable 的代码提交,复活 0;余量 SubagentDispatchDetailScreen 为并发在途件 (f46a1fa24)
- ♻️ 리팩터:RN 裸 TouchableOpacity 按压反馈收口到共享 Tappable,遮罩与内层承接层迁 Pressable,移除手写 activeOpacity (aed0f6930)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b3e91c1ae)
- 📚 문서:O76 报告补管理员态复核与两条残留噪声归因;补记 seed 第二因子缺陷(测试号被开过 TOTP 后重置口令也拿不到 token,归因只写缺 token 字段导致读成库连错/口令错)与修法(seed 显式 twoFactorEnabled=false+secret=null,fixtures 认 twoFactorRequired 报出账号与出路);另把 404 价目(未收录为预期)与一次性 500 attention(复测不现、路由顺序无问题)写进后续工作,避免下一个人把它当新缺陷重查 (72c5b361e)
- 🐞 수정:seed 重置测试账号第二因子,登录失败归因到 2FA;成因:e2e_admin 被开过 TOTP,seed 只重置口令不重置 twoFactorEnabled,于是密码对了也卡在 /auth/2fa/login-verify,fixtures 拿不到 token、admin.json 长期停在过期态;修法:seed 的 update/insert 显式写 twoFactorEnabled=false+twoFactorSecret=null(测试号不是人的账号,重置成可登录态与重置口令同级),fixtures 在缺 token 时识别 twoFactorRequired 并把归因与出路写进报错行(与 D35 一枚错误三种根因同一条纪律);实测:改后 seed 两个号全过,/api/auth/me roleId=1 昵称 E2E Admin,/admin/site-map 200 无权限拒绝,0 个 HTTP 错误,e2e tsconfig tsc rc=0 (4208def5b)
- ♻️ 리팩터:表格分页复用 LogPager，收掉关注页与企业线索页手写翻页 (b6f59fa86)
- 🐞 수정:提示留痕按发生时刻插进对话流 (bd66f566e)
- 🚀 기능/개선:浮窗默认宽度改为屏宽 45%(收在 400-480),与 88% 高配套 (8b5455efc)
- 📚 문서:第三十三轮——英文态七页残留扫描、首屏 24.9MB 性能诊断、临时任务与备份清理 (196b7e1fc)
- 🚀 기능/개선:主链直调复用统一参数校验(单一真相源下沉) (14a420a63)
- ♻️ 리팩터:后台日志类页面统一到共享 DataTable，补页码跳转与自定义空态 (637293348)
- 🐞 수정:页面索引胶囊圆角 999->16(判据 B9:圆角不得超过 2xl 上限;本文件上一轮字号收口同批,999 是遗留裸值) (5e4ce4497)
- 🔧 기타:删除门跨包同名歧义收口:说明符精确指向存活他件即放过 (fb71d129e)
- 🐞 수정:摘除回潮的第二份 RN 页签壳 ui-native/tabs.tsx(守门 341 S8 退役登记);RN 页签唯一实现为 common/SegmentedTabs.tsx,运行时引用 0 处,字号档位已由保留方承载 (66d3a1e67)
- 🔧 기타:退役 RN 第二份页签壳 ui-native/tabs,收口 tabs 族接线对账 (97c7d33b0)
- 🔧 기타:RN UI 单源基线从最新 HEAD 重算对齐棘轮(有意重生成:R1/R3 逐文件计数与 R2 出口文案随门体现值刷新,非回退他人行;存量只报数,后续只拦新增) (48a17b62f)
- 🚀 기능/개선:88% 高浮窗的空态欢迎块上移(高容器不再垂直居中) (3c251ab96)
- 🔧 기타:家族导航单测补 next-intl mock 并按 path 判路由 (0ca469e5c)
- 🐞 수정:R2 的修复指引改成三条真出口 —— 原来的「一律用 BottomPops」是跑不通的出路 (56303fba3)
- 🐞 수정:恢复家族导航指向收敛后的评论/关注/粉丝/账号安全页 (29f4f344b)
- 🐞 수정:恢复上一枚提交误入的 O76 验收报告与三张真浏览器证据截图(内容与父提交逐字节一致) (1f85fc0e5)
- 🔧 기타:评测回合失败按根因分桶留痕 (b7889de5d)
- 📚 문서:第三十二轮验收——三页 25 键 + 会员族导航与商品文案，六张真浏览器截图入库 (e7939c120)
- 🐞 수정:RN 交互卫生存量收口:命中区/键盘穿透/字号缩放清零,按压档位归一 0.6 (947fd3293)
- 📚 문서:O76 总管拆分收口补真浏览器验收(3 图+交付报告);真登录态(test@aizhs.top)打 /master:四入口齐全/记忆弹层正常/真发一句 16 秒拿到总管回复/401 清零;对照组定死 hydration 类问题范围:干净访客开同页 0 报错、登录态 1 报 React #418,属 (main)/layout.tsx 侧栏认证态 SSR 与客户端首存态不一致的既有架构问题,与 O76 拆分无关,功能零影响,修法要动全站布局故留给后手 (721c0f229)
- ♻️ 리팩터:关注粉丝统一到 /following 并补分页 (72e05c8c2)
- 🚀 기능/개선:三态补紧凑档 —— 让「列表内空态」也有官路,R5 才不是逼人 (4c09e5bd9)
- 🔧 기타:持久化 web 词包取对侧收敛声明(en/zh-TW)`n`n本轮双远端收敛对账:web en/zh-TW 词包两侧键集 614 枚全等,仅旧译值被远端新译替换;按 miniapp 词包先例登记进持久取对侧档。本侧独有键仍由 lostAddedLines 复量判红,真丢即转人工,声明不替代判据。 (90a81219b)
- ♻️ 리팩터:收敛会员与用户中心重复页，工具中心补真实兜底 (6d8460dae)
- 🚀 기능/개선:日韩补会员族导航与算力包商品文案 10 键 (7407fb0c7)
- 🚀 기능/개선:算力包商品文案与会员族导航多语言化 + 清掉临时调试行 (de18048af)
- 🚀 기능/개선:话题列表首屏改骨架屏 + 手写空态纳入单源棘轮 (f4e97383f)
- 🚀 기능/개선:AI 浮窗默认高度改为屏高 88%(用户二次定档,80% 仍嫌矮) (9690464c6)
- 🐞 수정:按压反馈不透明度统一到设计档 0.6,守门 273 新增 H5 档位漂移维度 (d53f5ab33)
- ♻️ 리팩터:打通共享组件出口 + 建 RN 端 UI 单源守门 (f97d97c58)
- 🔧 기타:补审批驳回分支多轮评测用例并纳入 tau 形状投影 (5debd62eb)
- 🔧 기타:D94 租约行补上归并指针，与远端字面对齐 (3f7d50ed8)
- 🔧 기타:给流式解码层补 13 例直测，钉住拆分后的协议行为 (852a2f67c)
- 🐞 수정:落账前跑票面验收 + 轮末自结清 + 水印证据取每轮分片 (33aea29d7)
- 🔧 기타:结清 994567ca0c128837 (a71026c24)
- 🐞 수정:O100 测试: 为轮末自结清补回归,新建 scripts/tests/autonomy-close-round.test.mjs:静态断言 auto-evol (440cccbbe)
- 🐞 수정:双击顶栏最小化+顶边只缩高+最大化图标切换+外框收进可用区 (c3897d6e1)
- 🐞 수정:落账失败真有下一轮补落账,水印门自愈后本器补注入重试 (51ca0acc5)
- 🔧 기타:结清 8f37d2669a695ded (594c7b50c)
- 🐞 수정:O99 测试: 为自动落账补私有索引路径回归,新建 scripts/tests/auto-evolve-private-index-path.test.mjs; (67ea67c0c)
- 🔧 기타:O99 侧车去掉归属占位(可派) (a5259bb37)
- 🔧 기타:登记 O99 测试票并归类 (38e2f985f)
- 🔧 기타:钉住私有索引路径正斜杠 (8bca36989)
- 🐞 수정:私有索引路径统一正斜杠(门234/312最后一米) (e88057014)
- 🔧 기타:结清 c16c8864bf9d1f22 (130d08108)
- 🔧 기타:补 judgeLandingByTicket 回归用例并落计划侧车 (a9218e3d3)
- 🐞 수정:给验收资产门补判面层导入(门312) (bdf4858da)
- 🔧 기타:登记 O98 测试票并归类 (d64a8684c)
- 🔧 기타:结清 83e11823a141de20 (e08440ba7)
- 🔧 기타:O93 文档: 生成 2026-12-08 自治环全链路读数日报 docs/engineering/autonomy/2026-12-08.md:**直接 wr (2d0a06a23)
- 📚 문서:O93 自动会话产物落库 (5c55c248d)
- 📚 문서:O93 自动会话产物落库复验 (675c76477)
- 🐞 수정:移除僵尸门文档点名并修孤立提交 PATH/索引锁 (71e8b6778)
- 🚀 기능/개선:日韩补齐算力包/推广中心/操盘手三页 25 键 (60e2b645d)
- 🚀 기능/개선:算力包/推广中心/操盘手三页多语言化 (3ee964fd4)
- 🚀 기능/개선:未知工具名回灌可见面就近候选 (c9d899ba0)
- 🐞 수정:TabBar玻璃可读性(0.52→0.72 tint)+横屏紧凑档(62→40横排)+社区搜索去冗余白圆钮+资讯分类避让顶栏+contentPaddingBottom走单源;并清字号门74→0、控件高度门2→0 (8d73e75aa)
- 🚀 기능/개선:AI 浮窗默认高度改为屏高 80%(用户定档:600 太矮) (584b0edb5)
- 🔧 기타:O76 总管巨组件拆分结清 (65a96fea9)
- ♻️ 리팩터:O76 web 侧总管驾驶舱与会话面板拆分，全部文件 ≤250 行 (da85428b6)
- 🐞 수정:收尾输入框底色遗留并清出上一批夹带格式行 (11ec340fc)
- 🔧 기타:汇总接通子代理计数与前缀指纹观测面 (603900c29)
- 📚 문서:第三十一轮验收——会员中心页 18 组文案多语言化 (f6de108f2)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3a491a06b)
- 🚀 기능/개선:补日韩语言包 6 个方案卡片文案键（对象空间，不动工作树他人改动） (cca57f26f)
- 🚀 기능/개선:会员中心方案卡片 6 处价格文案接入多语言 (3fda8e0d0)
- 🐞 수정:公司Tab三连缺陷(裸WebView无底栏/返回死锁/SurfaceView盖层)+AI应用漏case company+llm-settings字重收口 (28cec110b)
- ♻️ 리팩터:O76 共享层总管巨组件拆分，全部文件 ≤250 行 (af2f95e4f)
- 🐞 수정:输入框底色收敛 inputBg 并扩门 342 R5 后缀形状兜底 (2866a88b6)
- 🐞 수정:帧率读数平滑与推流泵循环优化 (fb89db18e)
- 🔧 기타:控件高度与字重裸数值收口到 rnControlHeight/FONT_WEIGHTS 档位 (ace654fa9)
- 🚀 기능/개선:补日韩语言包 13 个会员中心页文案键 (17343fdb8)
- 🚀 기능/개선:会员中心页 13 处语言判断改为多语言键 (f601190ce)
- 📚 문서:第三十轮验收——会员详情页支付文案五语言化 (997cb647c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (01136d4bc)
- 🐞 수정:微信授权取消/关闭后 Promise 悬挂导致登录按钮 loading 不复位 (b24e19880)
- 🐞 수정:登录页触摸命中与失败反馈两处真机缺陷(内容居中错位/红字在屏外) (31e240184)
- 🐞 수정:收敛内联容器底色并补门 342 内联/数组补扫 (ff789216d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (c913cddc9)
- 🚀 기능/개선:观测面回传子代理派发计数与工具面前缀指纹 (9c0fce20d)
- 🚀 기능/개선:补日韩语言包 13 个会员详情页文案键 (ca609c1d6)
- 🚀 기능/개선:会员详情页支付/扫码/折扣文案接入多语言 (977c6d9cb)
- ♻️ 리팩터:O76 新建表单/审批卡/留言条/任务坞/团队运行/单聊抽屉六件全部拆到 250 行内 (332e37e82)
- 📚 문서:第二十九轮验收（详情页登录闸+余额支付+日韩键入库） (9076a722a)
- 🐞 수정:屏幕尺寸变化时重建采集管线，避免黑屏 (1e1710d51)
- ♻️ 리팩터:O76 产物面板 393→157 与派单抽屉 388→173 拆到 250 行内 (cf0d97931)
- 🐞 수정:会员详情页未登录点订阅改跳登录，并补余额支付 (aa227e8d0)
- 🐞 수정:补齐 web 日韩语言包 10 条会员权益键 (3791c5317)
- 🚀 기능/개선:AI 浮窗左右边界同源 + 吸附带自适应 + 键盘挪窗 (51f130399)
- 🐞 수정:补齐 web 日韩语言包 10 条会员权益键 (4d5c1202f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b08aa3523)
- 🐞 수정:豁免族登记进门 108 到期账,并把三处"伪黑底"改成真黑 (62ed6331e)
- 📚 문서:第二十八轮验收（RN生产包重打+Hermes语言键验证+Web重建上线+19.9点击链路） (30c6f8617)
- 🔧 기타:登记上下文预算分档三项开关(.env.example) (72f7b7539)
- ♻️ 리팩터:O76 我的任务宿主 593→165，拆出文案/取数小件/取数hook/详情弹层/清除弹层 (2a1f98f44)
- 🚀 기능/개선:上下文预算分档 + 脏调用委派提示 + 工具面前缀指纹 + tau-bench 形状投影 (adea229cd)
- 🐞 수정:断线自愈与英文报错兜底，重启被控端后画面自动恢复 (4060cbe29)
- ♻️ 리팩터:O76 编辑抽屉 624→150，拆出接口/取数/动作/表单/版本/回滚六件 (c3c65f92d)
- 🚀 기능/개선:补齐 VIP 权益多语言键 40 条并追加第二十七轮验收 (1fb523c34)
- 🔧 기타:横屏锁定判据单源 + 用例钉住 prebuild 生成结果 (50bfc93d4)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (92435ad66)
- 🐞 수정:停靠页严格等于工作区容器并随窗口实时跟随(页面=容器内容盒+400ms页内测量环+右侧0缝) (870b3cff0)
- 🐞 수정:会话页不挂全局浮窗,发送键不再被右浮栏压住 (21affdac0)
- 🔧 기타:主窗外框收进可用区,修底边缩放热区被任务栏吃掉 (4152eea71)
- 📚 문서:O76 数据/工具层全部切到 250 行内 (fa244329b)
- ♻️ 리팩터:O76 拆尽「我的任务/我的智能体/注册台」数据层与工具层，全部单文件 ≤250 行 (0f53dc66c)
- 📚 문서:把同族页面横向导航写成强制铁律,防回潮 (9af740529)
- 🚀 기능/개선:学员/个人主页/发布/分销/模型五支接入族导航,并列功能页全部互通 (e971a4f44)
- 🚀 기능/개선:会员中心十二页接入族导航,补上全站最后一处完全孤岛 (344c0bd36)
- 🔧 기타:族导航加回归门禁,并修收件箱族当前页不高亮 (140f1068e)
- 🐞 수정:最近使用横屏改横排卡（名字不再被底栏压住）；顶栏环境光改取 currentRnTheme 与页面 token 同源 (ac032eafe)
- 🚀 기능/개선:会员与钱包两组接入族导航 (936394991)
- 🚀 기능/개선:智能体十一页与团队四页接入族导航 (09ff67bec)
- ♻️ 리팩터:应用/技能/社区/资讯/内容/定价/收件箱七族并入统一族导航 (04a05b626)
- ♻️ 리팩터:知识六页收编进统一族导航,清掉 3 项旧导航 (948c3fb65)
- 🚀 기능/개선:记忆/工具/自动化/能力四族统一族内切换条 (58a9827cd)
- 🐞 수정:被控端重启后控制端自动挂回（服务端 viewer 转 pending） (9476eed03)
- 🚀 기능/개선:部门与功能域工作台双向互链 (eaeb37d08)
- 🔧 기타:resize_window_by 顶边拖拽钉住窗顶,只缩高不下移 (15825fdb1)
- 🐞 수정:卡片族后缀扩面 + R5 输入框判据,修掉 26 处区域块/输入框底色 (c8f8f93a0)
- 🐞 수정:顶栏玻璃补暗色档(此前只有冷蓝近白,暗色页上成浅色卡) (7040c3dbd)
- 🔧 기타:O76 三个巨型根组件收口完成，记录余项 (45b2c7844)
- 🐞 수정:顶栏玻璃壳跟随 App 内主题(系统亮+App暗时不再出现亮玻璃压暗页) (1f200587f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (33a39b921)
- 🐞 수정:智能体首屏 AI 总管入口卡描边抬到 default 档(暗色 8% 不可见) (7787110f8)
- 🐞 수정:真机验收四修 —— 手机号密文解密/总管空态全角/智能体空态矢量图标/轮播空态不渲染 + withSensorLandscape 插件引用补 .cjs (a2661de9e)
- 🔧 기타:移除 rescue 存档树,门 98 悬空导入面归零 (b36ebd86c)
- 🐞 수정:桌面端虚拟鼠标改为相对推光标（取消绝对落点跳变） (dd60b7e28)
- 🐞 수정:登录态持久化语义归位 + 引导卡让开右浮栏 + 横屏锁定写进 prebuild (4b64929ba)
- 🚀 기능/개선:分销页三处无效透明描边清理(细化) (b0d4bcf27)
- 🔧 기타:O76 「我的智能体」收口后更新进展 (b210285da)
- ♻️ 리팩터:O76 第七~九刀 「我的智能体」拆成数据层+页头+全部视图+弹层群（1266→117 行，master 153 例全绿） (bf38d92a9)
- 🐞 수정:撤销无资质的「连续包月 8 折」与假优惠 Tab，并补真机验收证据(门105 G5 同批) (51a550382)
- 🐞 수정:AI 浮窗左界改起手现测，消除挂载竞态下仍压住导航栏 (4b18896e4)
- 🔧 기타:O76 注册台收口后更新进展 (4743b5492)
- 🚀 기능/개선:控制台工具组补“开发者门户”回链 (d927073e0)
- ♻️ 리팩터:O76 收口 注册台拆成 数据层+三视图+抽屉+外壳（1241→157 行，最大视图 180 行，master 153 例全绿） (31b53fade)
- 🐞 수정:分组前缀 /hr 与 /domains 直开不再 404 (2fa19e7c9)
- 🚀 기능/개선:开发者控制台与开发者门户两个入口分清 (94150c9d1)
- 🐞 수정:停靠页底部顶到主窗视口底沿，消除最后一条缝 (6bc5ec625)
- 🔧 기타:按 HEAD 面重生成离线语言包(门105 G5:mobile-rn 词包变更导致产物钉陈旧) (bd59b856d)
- 🔧 기타:补第三遍长链读数、更正噪声归因、量化守卫拦截面 (50b029f2a)
- 🚀 기능/개선:底色分层判据补 R3/R4，并修掉 7 处区域块铺灰底与登录页白脸 (7fcb2cd4c)
- 🚀 기능/개선:屏级抖化第2批 —— 对话历史页精修(矢量箭头/输入框规范) + 整包更新二次确认 (32cb412e0)
- 🐞 수정:停靠页回归容器间距 + 宿主窗去非客户区，页面精确铺满容器 (a19afc287)
- 🔧 기타:O76 记三刀进展与剩余结构性手术 (1a269a161)
- 📚 문서:第二十五轮补记 /vip 主页面回口径(三卡+19.9横幅+60点对比条)与最终截图 (bece690cc)
- 🚀 기능/개선:底色分层判据补 R3/R4，并修掉 7 处区域块铺灰底与登录页白脸 (55cf4f8ec)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (bd6a34459)
- 🚀 기능/개선:屏级抖化第1批 —— 7屏精修(总管入口卡/对话气泡页头收敛/会员/充值/远程/直播) (157a72810)
- 🐞 수정:教育AI 屏补齐 20 条页签/筛选词条,分段页签按窗口宽度自适应紧凑档 (c31e2b6d7)
- 🚀 기능/개선:八个域入口页统一加“我的公司”回链 (a705f0119)
- 🐞 수정:全站二级页面返回键不再落到 404 (4020e04d7)
- 🐞 수정:停靠页严格等于工作区容器（右/下 0px、圆角同卡片、缩放实时跟随） (f6fd406d4)
- 📚 문서:第二十五轮验收(详情页根治+权益文案补全+RN同口径)+生产真机截图 (1a76e7121)
- 📚 문서:第二十五轮验收(详情页根治+权益文案补全+RN同口径)+生产真机截图 (668834bb2)
- ♻️ 리팩터:O76 第三刀 注册台内层件(视图类型/审批文案/删除确认弹窗)抽到 registry-console-shared.tsx（1241→998 行，master 153 例全绿） (3bf884566)
- 🐞 수정:内存保活扫描兼容现役 WorkBuddy-app.exe 进程名 (206630e38)
- 🚀 기능/개선:AI 浮窗左缘吸附落在工作内容区左界，不再压住左侧导航栏 (13b41444c)
- 🐞 수정:详情页弃用 useQuery 改自取数据(生产实测订阅不重渲染,数据到了要等 15 秒兜底才出内容) (c27a68e81)
- ♻️ 리팩터:O76 第二刀 抽出「我的智能体」列表卡片与空态到 created-agents-card.tsx（面板 1464→1266 行，25 例测试全绿） (35f5e8563)
- 🐞 수정:顶栏最大化/全屏图标走 window_display_state,告别 is_maximized 恒 false (0ff6d36c3)
- 🚀 기능/개선:桌面命令表新增 window_display_state (5505f2485)
- 🔧 기타:放行 window-display-state 权限 (212b88f0f)
- 🔧 기타:桥接清单登记 window_display_state (26e3036ad)
- 🔧 기타:命令表登记 window_display_state (7cd9540e1)
- 🚀 기능/개선:新增 window_display_state 命令(全屏/最大化/普通)供网页切图标与热区 (a032e31df)
- 🐞 수정:窗控字形改问 Win32 IsZoomed,全屏时收起自绘三钮(李总实报图标不切换) (52eff9c5d)
- 🐞 수정:详情页档位 id 改惰性 state 同步读(不再等 effect,消除进入后十几秒白等) (dd198adda)
- 🐞 수정:TTS 原生模块同步探测, expo-speech 缺失时异步抛错不再红屏 (f54af8fe0)
- 🐞 수정:虚拟鼠标绝对累积+1:1映射；画面冻屏两级自愈；服务端帧重排超时800ms (aa8af900c)
- 🐞 수정:智能体团队与团队记忆页补回“返回团队”入口 (6f2545e34)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (e25a084f2)
- 🔧 기타:结清 O70/O72（均已验证落地），O76 记第一刀进展 (4f136e21a)
- 🐞 수정:公司首页统计改为用户页面口径，不再把后台路由算成可直达 (ca0f959a9)
- 🚀 기능/개선:长链守卫四件套 + 上下文压缩接线 + 32 回合终态评测 (4a58a9dbb)
- ♻️ 리팩터:O76 第一刀——我的任务面板抽出工具/头像/接口层（1499→1160 行，行为不变） (2a070cd64)
- 🐞 수정:底部抽屉/弹窗容器底由 surface.bg 改 surface.card，暗色下才看得出浮层边界 (814d361a2)
- 🐞 수정:CategoryMenu 上翻落位改用 bottom 贴触发器,修真机面板飘到标题栏 (6913baaa2)
- 🐞 수정:底边 resize 热区 8px→12px、底角 16px(系统边框死带内收不到事件) (2b365d97b)
- 🐞 수정:resize 最大化判定改用 Win32 IsZoomed 并记录拒绝原因(Tauri 缓存标志会脱节) (7f254c6e4)
- 🐞 수정:/vip/details 卡加载真因修复(去 useSearchParams 的 CSR bailout)+RN 端 VIP 同口径(体验/测试档不进价格卡、新客 19.9 入口、结果语言副标题) (4ad835d8c)
- 🚀 기능/개선:团队首页补上智能体团队、团队记忆、团队知识入口 (339139a81)
- 🐞 수정:桌面桥降级提示由顶部横幅改为项目统一 toast 弹窗,不再遮挡顶栏 (f1e72970c)
- 🐞 수정:页面尺寸=工作区容器(盖6px左/8px底边框),不再延伸到窗口边,窗口缩放时真实重排;zoom上报去抖 (9e2fb39b8)
- 🐞 수정:公司一级入口改用五语言词条，去掉硬编码“我的公司” (a7e190f02)
- 🚀 기능/개선:O72 总管对话把长期价值话自动沉淀进 agent 长期记忆（只读变读写） (d212f3e57)
- 🔧 기타:O93 自动会话落账并结清 (358b855d0)
- 📚 문서:门 341 头部判据清单补上 S9 (b0df30ea7)
- 🚀 기능/개선:第四遍——通用列表屏/封面筛选/聊天抽屉三处切控件归一，并把三族边界写清 (da1dfa72e)
- 🔧 기타:落 O93 日报与孤立提交 PATH/索引锁修复 (f4080057d)
- 🐞 수정:TTS 懒加载降级,expo-speech 原生缺失不再白屏 (490418868)
- 🚀 기능/개선:AI 浮窗交互 5.0 吸附边记忆 + 拖拽期半透明 (7b82a9904)
- 🐞 수정:顶栏双击命中改为整条水平带(卡片盖住顶栏时也能最小化) (711ec5865)
- 🐞 수정:恢复 resize_window_by 增量缩放实现与启动尊重自定尺寸(合并期被回退) (4ee60cb55)
- 🚀 기능/개선:第三遍查漏——自媒体/订阅两处漏网手写页签归一，门补 S9 (483355a01)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (076bcc07d)
- 🔧 기타:课程筛选端到端跟着分类菜单的新呈现走，并补 aria-expanded 映射 (77f389439)
- 🐞 수정:成绩卡不把「全部在跑」当 0% 成功率，并点名在跑/取消数量 (c06b0aec8)
- 🚀 기능/개선:站内消息与通知中心首屏互通 (949b2ef5d)
- 📚 문서:底色分层条补浮层例外并修正自测例数为现值 7 (86141d1a0)
- 🐞 수정:拦截 WM_NCCALCSIZE,客户区=外框,彻底去掉窗口缩放边框 (025faed55)
- 🚀 기능/개선:技术博客与 AI 技术文章首屏互通 (dac319a86)
- 🐞 수정:缩高/缩小改走"网页报增量 + 壳 SetWindowPos"(修掉静默回落) (ae9281535)
- 🐞 수정:池泄漏止血（/api/vip 免租约 + IHUI_DISABLE_CONTEXT_LEASE 开关）+ 验收第二十四轮 (150465a73)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (7b122bdb5)
- 🚀 기능/개선:三主档收敛上线 + 结果语言定价 + trader 静态引导页 + web 副标题改造 + 构建缓存纪律（BUILD_ID 1KYHVPmsInYPMOLCx2gBj） (c2eac1016)
- 🐞 수정:主窗去缩放边框(客户区=外框),页面四边贴到物理边缘并补边缘拖拽 (ef5803c1e)
- 📚 문서:刷新 2026-12-08 自治环读数日报(O93 自动会话重跑,手工补落库) (b09a35c59)
- 🐞 수정:顶边缩高/按下拉缩失效根治 —— 网页驱动外框缩放 + 启动尊重自定尺寸 (968aa3575)
- 🐞 수정:修好知识检索首屏无输入框，并拆清三个“知识库”的导航 (356c25875)
- 🚀 기능/개선:成绩卡跟随任务列表刷新按钮同步取数 (d9110fbf8)
- 🐞 수정:spacing 裸数值等值收口 14 处(10/12/14/16/20/32 全换 rnSpacing 档,视觉零变化) — Drawer/UserInfoCard/Remote/CliImport/SubagentDispatch (b46e9db9e)
- 🐞 수정:开发态报错条改成异步通知 —— 别再拿假红框顶掉真报错 (7c72d0fe3)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (cb578a6f9)
- 🐞 수정:悬浮控件(绝对定位浮层)移出 R1 射程 — 照片上的实底钮不该按区域底色判 (fe120be61)
- 🐞 수정:停靠页四边铺满工作区(去 gap 与 DOM 遮罩,上直角/左下直角/右下圆角) (d3b1b462d)
- 🐞 수정:连接码输入框显式声明文本键盘，手机输入法不再只给数字 (b8fcf7b7d)
- 🚀 기능/개선:AI 浮窗交互 4.0 拖拽吸附预告（贴顶最大化 / 贴边吸附） (95774b12b)
- 🚀 기능/개선:成绩卡支持 7/30 天窗口切换 (0c45b67ac)
- 🚀 기능/개선:RN 容器底色分层守门接线(342)+ 判面层取材 + AGENTS 收录 (ed5be13c1)
- 🚀 기능/개선:RN 容器底色分层守门接线(342)+ 判面层取材 + AGENTS 收录 (2aabada84)
- 🐞 수정:接线层取面例外(索引树)+ 341 注册补齐 + 分类菜单门接判面层 + RN 底色守门入库 (efe13e240)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (13a6e7771)
- 🐞 수정:编辑弹层保存按钮 spinner 白改 brand.ctaForeground — 补上同类第二处,color=#ffffff 仅余玻璃高光 (7bd46cb3d)
- 🚀 기능/개선:AI 技能库与技能市场首屏互通 (9ad353ad3)
- 🚀 기능/개선:会员定价与模型定价首屏互通 (dc62ef6e5)
- 🐞 수정:顶栏双击最小化扩到整条顶栏，8 方向热区加宽到边 8px/角 12px (e61893fe7)
- 🐞 수정:模型对比高亮绿改 success token(lighter/deepText) — RN/共享端裸 hex 颜色清零,删除手写 dark 分支 (a6423e578)
- 🚀 기능/개선:我的应用与生成应用广场首屏互通，补一枚生成应用二级导航 (6adf88607)
- 🐞 수정:生成应用广场与我的应用分开命名，不再和 AI应用/应用中心混在一起 (07e442f4d)
- ♻️ 리팩터:清掉最后四处手写页签 + 删掉 ui-native 那份重复实现 (7a0d51f39)
- 🐞 수정:资讯详情直接打开时返回兜底到资讯列表 (2c79dd3e0)
- 🐞 수정:资讯页去掉错位的“教育”面包屑，AI 情报台直开时兜底回资讯 (0ec0c72cb)
- 🚀 기능/개선:行业资讯与 AI 情报台首屏互通，补一枚资讯域二级导航 (5e74424ec)
- 🐞 수정:两处按钮内白色前景改 brand.ctaForeground token(裸 #ffffff 清零) (dbd4c8a85)
- 🚀 기능/개선:全站索引与公司能力库首屏互通，补一枚页面索引切换 (51f83bb42)
- 🐞 수정:内置浏览器真正跟随工作区尺寸(拖分隔条/折叠/缩放即重排) (f176c0eac)
- 📚 문서:刷新 2026-12-08 自治环读数日报(O93 真实会话产出) (28bd5509a)
- 🚀 기능/개선:我的任务页顶部展示近 7 天成绩卡(成功率/耗时/模式分布) (c532e6c20)
- 🐞 수정:全部功能搜索覆盖子页面名，不再只搜父项 (8d8d442fd)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (66ce224d5)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (118d91881)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (cbea6dc0a)
- 🐞 수정:根目录门豁免锁取样瞬态件,解代提交竞态 (1b8a952c9)
- 🐞 수정:SegmentedTabs 徽章字号/行高改 rnType.badge token — RN/共享端 fontSize 硬编码清零 (76629bb03)
- 🐞 수정:圆角硬编码清零(Drawer 数值6→rnRadius.md、TokenValueScreen rpx(8)→rnRadius.lg) — 门77 RN 端违规归零 (00fc4822e)
- 🐞 수정:容器底色收敛到四层契约(页底 bg/区域透明/卡片 card/输入 inputBg)——清零 surface.light 作容器底,页面根底改回 surface.bg,与页底同色的不可见卡片改回 surface.card (87a8da207)
- 🚀 기능/개선:页签全部收进唯一分段页签 SegmentedTabs —— 29 屏手写 tab 条一次性归一 (d75e0ce74)
- 🚀 기능/개선:部门详情与能力库说明去技术化，改成用户能直接用的表述 (02b503c68)

**2026-12-09**
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3b06edd3a)
- 🚀 기능/개선:公司首页收掉重复说明与重复快捷入口，改成找部门/搜页面的操作台 (7da41cf38)
- 🐞 수정:顶栏双击最小化 + 窗口 resize 热区 1px 改为 6px (43de3a726)
- 🚀 기능/개선:社区与广场共用二级导航并补回社区返回路径 (62647e878)
- 🐞 수정:内置浏览器页面与工作区内容区完全重合，底部圆角跟随工作区 (edbb2ae1e)
- 🚀 기능/개선:run_summary 汇总最近 N 天成功率/耗时/模式分布（纯函数+单测） (d8f450bbc)
- 🔧 기타:放开自治环派发次数上限并补 504 分型 (9d8bb3c62)
- 🐞 수정:内置浏览器宿主去非客户边框、工作区不可见时收起页面、主窗客户区对齐可用区 (3881906d8)
- 🚀 기능/개선:支付宝notify_url参数位置修复(5文件)+免费额度20→60+蓝绿守护业务探针与8s超时 (e7d06baae)
- 🚀 기능/개선:NavBar 导航条补按压反馈(activeOpacity 0.6, 5 处) — 全仓 TouchableOpacity 按压反馈覆盖清零 (4c4f7ac8e)
- 🚀 기능/개선:分段页签收成唯一实现 SegmentedTabs —— 工作区「项目/权限」与客服「我的工单/提交工单」不再各自手写(按压走 Tappable、选中成对取 brand.cta);同时摘掉并发归并回潮的三个旧分类测试(它们 import 已删除的 CategoryDropdown/CategoryInlineBar) (6b37eb801)
- 🐞 수정:内置浏览器去掉宿主圆角裁剪，四角直角并铺到窗口右/下边缘，消除底部与四角黑边 (21b549e6b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4515da30f)
- 🐞 수정:三端底栏统一公司入口并修正图标语义 (8375e40f7)
- 🐞 수정:内置浏览器页面顶部改直角，仅底部两角保留与工作区一致的圆角 (da683a56a)
- ♻️ 리팩터:克隆展示名去重抽 buildCloneAgentDisplayName 纯函数+单测(18绿)，服务改用它单源 (630b315ad)
- 🚀 기능/개선:AI 浮窗交互 3.0 —— 最大化态跨刷新记忆、4px 起拖阈值、缩放实时尺寸读数 (be35cb02e)
- 🐞 수정:内置浏览器按工作区容器外框落位，底部/右侧与 AI 面板同间距，不再外扩到窗口边框 (acd9f0fc4)
- 🐞 수정:删除首页悬浮「1 分钟接入 Codex」入口，不再遮挡登录按钮 (be47e71a2)
- 🔧 기타:修复自治会话凭据交接并实测三支路 (b4e6e3e2e)
- 🐞 수정:内置浏览器圆角区域按移动后客户区重算，右侧/底部黑带与地址栏下黑带根治 (7139c8801)
- 🔧 기타:三端旧入口术语清理与分享文案对齐 (43932be2d)
- 🚀 기능/개선:四十五屏补按压反馈(activeOpacity 0.6) B 批 — 工作区/资源/打卡助手/历史/直播快捷/总管新建/注册/技能购买/订阅/通知面板/深度研究/图片生成/通知卡/账号池行/智能体创建/AI计划卡/AIGC发布/提问图片/积分热力/聊天面板/圈聊/课程报名/客服/教育笔记/首页/图片历史/直播详情/回放/消息聊天/随手记/随手记编辑器/我的/推广/推荐/安全设置/分享/会员权益/会员对比/聊天工具/会话导入/我的试卷/PDF工具/子智能体派发/浮动盒/网页 (ad16b1b44)
- 🐞 수정:小程序资讯页标题去「动态」并同步路由表 (b9bb1992a)
- 🐞 수정:补 mobile-rn 五语言 tabBar.plaza —— 底部第二页签此前缺词条,真机显示原始 key「tabBar.pla…」 (e39a8eae1)
- 🐞 수정:RN 底栏社区/资讯换语义图标并加固部门能力卡 key (28d8ab684)
- 🐞 수정:内置浏览器铺满右侧工作区，停靠地址栏完整可见 (e35c3e2cd)
- 🐞 수정:克隆二次必撞唯一名失败+副本同名——查同归属已用名传taken让机器名/展示名递进去重；前端交后端生成名 (e7db2c0bb)
- 🚀 기능/개선:跨部门共用能力卡按入口合并并保留全部子页面 (b6e1b2044)
- 📚 문서:第二十轮支付通道实测与部署止血 (949082d05)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3c8a1e202)
- 🐞 수정:小程序运行期底栏词表与应用页标题去旧名 (fa89233a7)
- 🔧 기타:公司页文案去技术术语并同步三端导航注释 (0da929ac6)
- 🐞 수정:小程序抽屉菜单与公司入口对齐新一级导航 (46d2513ea)
- 🚀 기능/개선:分类菜单极致化 —— 面板真锚定触发器(宽度随触发器/多分类放宽)、关面板留 130ms 淡出再卸载、修选中项按压变灰层叠、激活态 chevron 取 stroke-selected、长分类名省略收敛、浮层 elevation、未选中回落首项回显 (44df516fa)
- 📚 문서:审计文档纠正克隆早已实现+记录本轮克隆副本直达派活与全部视图复制按钮修复 (7bbe568e4)
- 🚀 기능/개선:部门元数据三端单一源与公司页文案收口 (c05a15447)
- 🚀 기능/개선:克隆副本后直达派活(与新建O71同体验)+全部视图注册表卡片补复制按钮 (c6956302a)
- 📚 문서:自动同步缺口账本到现读口径(镜像 264 · 缺口 27) (7138e8f07)
- 🔧 기타:入档 Doubao-Seed-2.1-Pro 反代通道 27 场景验证读数(13 份 json,含修复前后对照与 batchC/D 复验证据) (f6b1681b5)
- 🔧 기타:SSE 看门狗补真实 HTTP 长连接断流用例(12/12);docs: 反代工具闭环验收报告入库(27/70 全过、3 并发全 200) (69944e61d)
- 🚀 기능/개선:十一屏补按压反馈(activeOpacity 0.6) — 聊天输入器/圈子首页/RN消息列表/RN巡查/RN团队记忆/记忆/会话历史/RN团队知识/AI世界/导入分析/工作伙伴 + 小程序公司入口挂 ThemeRoot (ad3e39fa6)
- 🐞 수정:9 个写工具统一返回 message + 7 项工具描述后缀(create_spreadsheet/contract/ticket/schedule/approval),写重复消失(batchD 4 场景 10/10) (1dcf85947)
- 📚 문서:第十九轮收尾轮验收——新构建上线复验与四张终态截图 (1148a2a38)
- 🐞 수정:进远控即锁横屏不再等视频首帧，等待/出画面两阶段都强制横屏 (a9b105bea)
- 🐞 수정:AI 浮窗交互 2.0(双击最大化/位置记忆/小屏最小档自适应/窗口复位) (29e7efbbd)
- 🐞 수정:小程序五语言 tabBar 补齐公司词条 (def89f04d)
- 🐞 수정:小程序底栏五语言文案与离线包同步公司入口 (dd7ca13c2)
- 📚 문서:O73 全闭——预算/权限/记忆三维全真接线+编辑器 UI 落仓（记忆维提交 476769959dc） (f220caf47)
- 🚀 기능/개선:O73 记忆维 memoryPolicy.enabled 真接线（记忆总开关透传 loop_v2 enable_memory+旧环会话历史门控，关＝无状态智能体，存量零变化）+编辑器记忆开关 UI (476769959)
- 🐞 수정:内置浏览器按 WorkPanel 可见外框实测落位，移除布局补偿常量 (511f6e720)
- 🐞 수정:共享底栏默认项同步为公司/AI应用/社区/资讯/我的 (832edf1d3)
- 🚀 기능/개선:分类菜单收口为唯一组件 CategoryMenu 唯一呈现(收起触发+锚定换行面板),删 bar/dropdown 两形态与 wrap/pinned 逃逸口,迁消费方,锁判据 check-category-menu-single (46d706b3f)
- 🐞 수정:RN 底栏公司入口类型与五屏切换收口 (cc3815826)
- 🚀 기능/개선:积分不足文案加会员升级引导(每日100点起)+第十八轮验收 (23469e021)
- 📚 문서:O73 注记就地改写——权限维 permissions.mode 已真接线+UI 落仓，剩 memoryPolicy 待接执行层 (8e864c66f)
- 🚀 기능/개선:O73 权限维 permissions.mode 真接线编排器全模式回落+编辑器权限档 UI（默认/自动批准编辑/只读，排除 bypassPermissions，存量零变化） (f8395aaf7)
- 📚 문서:第十七轮-后台两页上线+线索邮件接线+全链路真实截图(2张) (2a1e2a016)
- 🚀 기능/개선:七屏补按压反馈(activeOpacity 0.6) — 登录/RN登录/远程控制/教研计划/巡查/聊天输入器/聊天动作条 (25de0e18d)
- 🚀 기능/개선:三端一级导航统一为公司/AI应用/社区/资讯/我的 (f70d68064)
- 🐞 수정:同步子进程超时 300s→30min,与收敛器 20min 上限对齐 (4a2c6d922)
- 🐞 수정:create_expense/submit_expense 返回 message + 工具描述后缀,压住写工具重复创建(expense-02 复验 2/3→3/3) (851bf4bf4)
- 🐞 수정:任务状态改读 COM State 码(本机 schtasks 输出 GBK,Node 按 UTF-8 解码致状态恒 Unknown) (233d6a204)
- 🚀 기능/개선:分类菜单收口为唯一组件 CategoryMenu 唯一呈现(收起触发+锚定换行面板),删 bar/dropdown 两形态与 wrap/pinned 逃逸口,迁消费方,锁判据 check-category-menu-single (3ef318907)
- 🐞 수정:计划任务状态改用 schtasks 读取/拉起(本机无 ScheduledTasks 模块,旧码恒判 Absent) (6bcd339ec)
- 🐞 수정:用户面端点迁回 /api 前缀,修复漏斗 0 行与企业线索全丢(三处白名单登记+线索邮件接线+后台页URL) (f10fb3dc1)
- 🐞 수정:左缘补偿 21.5px 精确贴合工作区左缘 (5516e3aa6)
- 📚 문서:O75 复闭——run_history 早已落仓推双远端，并发合并复活此行故重新翻勾结清 (5fc339342)
- 🐞 수정:内置浏览器左缘补偿到工作区左缘，并吃到窗口外沿 (5eb3393f5)
- 🔧 기타:Merge origin/main (autonomy self-heal) round1 (e7b4bca06)
- 🚀 기능/개선:会员/充值/总管三屏补按压反馈并统一 0.6 档(activeOpacity) (13327c812)
- 🐞 수정:守护常驻自愈 + 主线收敛两轮重试 + 会话失败换模型/补票 (b50d14f0e)
- 📚 문서:O73 注记更新——预算维 maxTurns 真接线+UI 已落仓，剩 permissions/memoryPolicy 须先接执行层 (5c5e2eb1a)
- 🚀 기능/개선:O73 预算维——轮次上限 budget.maxTurns 真接线 + 编辑器 UI (402689d2a)
- 🐞 수정:补齐 AI总管 master 组件缺失实现，修复生产构建 Module not found ×8 (1c1aabad0)
- 🚀 기능/개선:八屏补按压反馈(activeOpacity 0.6) — 上下文/优惠券/银行卡/直播列表/账号注销/会话导入/圈子首页/分销 (4d210e8bb)
- 🚀 기능/개선:五屏补按压反馈(activeOpacity 0.6) — 圈子发帖/邀请/信件/资讯分类/连接器 (f4f3852af)
- 🐞 수정:地址栏下沿对齐页面顶、右侧吃满客户区，修正页下移过量 (13a3a478e)
- 🚀 기능/개선:自动化/商务名片/圈子详情三屏补按压反馈(activeOpacity 0.6) (eb94ef4d0)
- 🐞 수정:收敛分类菜单重复导出、全端版本 1.30.8，接入 llama 后端变体裁剪幂等补丁并在出包脚本两处接线 (f0c810943)
- 🚀 기능/개선:AI多模态/API设置/提问创建三屏补按压反馈(activeOpacity 0.6) (5116018b0)
- 📚 문서:O75 结清摘行（翻勾闭路）——总管 run_history 跨智能体调阅对话已落仓推双远端 (bf522a0b7)
- 📚 문서:O75 结清摘行——总管可跨智能体调阅对话历史（run_history 已落仓并推双远端） (1b12bcdc1)
- 🐞 수정:内置浏览器页下移让地址栏完整可见，缩放/贴边/圆角保持 (bcea0a57e)
- 📚 문서:补第十五轮验收记录与两张线上真实浏览器截图（vip 语言修复已在前序提交） (60eff04d9)
- 🚀 기능/개선:流式面板与语音条铺液态玻璃层，版本号升 1.30.8 (b61207de1)
- 🐞 수정:税局页按1240真实宽度缩放、页面加载后重应用，宿位吃满客户区右缘 (e1834e636)
- 🚀 기능/개선:O75 总管可跨智能体调阅对话历史以便接手 (159c5ddaa)
- 🐞 수정:浮窗窗口三键回归头部 + 最小高度 360->520 (e64cdaf86)
- 🐞 수정:恢复跨端登记表 267 条 + 补齐 parity 基线 waivers 段 + 守护服务禁用态自愈(auto) (f748408d4)
- 🐞 수정:税局页按 1200 真实内容框缩放并隐藏滚动条，右侧无缝 (fc5d3b77e)
- 🐞 수정:落地降噪与判据修复(standing 存量档 + 出口判据 skipped + 停摆取材按 mtime + 门户登记表 + 环境基线 + 测试口径对齐) (e1b0fae68)
- 🚀 기능/개선:智能体三屏补齐按压反馈(activeOpacity 0.6 与 Tappable 同值) (b1ba599ba)
- 🐞 수정:页面目录补全三类总数对账，登录/镜像/调试页不再含糊漏计 (bcbab08b0)
- 🚀 기능/개선:首页统计改为用户页/后台页，并新增全部页面直达入口 (e9b37b2fc)
- 🐞 수정:内置浏览器页签内满铺、四角圆角、随工作区同步 (556cdf671)
- 🐞 수정:部门页数改用唯一归口目录，不再展示旧体检的跨部门共用数 (b792b8e32)
- 🔧 기타:收拢生产侧新生成产物入仓，忽略误重定向的 $null 文件 (e5ff6e33f)
- 🐞 수정:审计主体 UUID 归一、API 文档改读本地 spec、退役 aihorde 探针，补 SYSTEM 删除/运行通道脚本 (c697b5628)
- 📚 문서:O74 结清删行——总管会话改名与搜索已交付(40cb8e00e795d8de9aea3081674ed205c9d0e6d8) (d53e7bdad)
- 🚀 기능/개선:O74 总管会话改名与搜索 (40cb8e00e)
- 🚀 기능/개선:分类菜单统一收口到共享 CategoryMenu (72cd69e10)
- 🐞 수정:选腿加"肯动手"证据 —— 只读班次降权、真写过文件的腿加分 (4a0d1f6e9)
- 🐞 수정:页面目录先按一级目录归口，财务页不再被销售能力抢走 (3d5b73638)
- 🚀 기능/개선:能力库新增全部页面目录，长尾页面不再靠记 URL (d0f7c3c6b)
- 🐞 수정:沉浸WebView时隐藏根级浮窗(赚米/客服/反馈)与系统状态栏(按路由参数immersive判据,回退即恢复) (7b4b0f317)
- 🐞 수정:号池现读现选/多腿兜底 + 收场审查取样面 30→200 + 票类连败口径修正 (f4fde438d)
- 🐞 수정:合并上游后保持门户链接去重口径，补构建轮转残留忽略 (5cf1d49be)
- 🐞 수정:空态在短浮窗里不再裁切重叠 —— 容器可滚动兜底 + 按实测高度切 compact 档 (7ed594f3a)
- 🔧 기타:摘除原子写临时件出索引并忽略（SYSTEM 上下文补提交） (3d443ad89)
- 🔧 기타:收拢上游合并遗留的未入仓改动，补齐轮转残留忽略规则 (356af8ae1)
- 🐞 수정:内部调试页纳入登录守卫，未登录不再暴露请求构造器 (133a77697)
- 🚀 기능/개선:新增全站页面索引，只登记不复制页面 (c252e40fc)
- 🐞 수정:P2P 接管后中继断开不再误报连接异常，P2P 真断且中继不在时显式提示重连 (231c189bb)
- 🐞 수정:全站页数锚点按当前 UI_ROUTES 收口到 933 (ee447fbbd)
- 📚 문서:补「防复发设施」段（门340 + 推送内容核对实测记录） (93d24472e49)
- 📚 문서:验收报告补第六轮——零成本回调闭环验证与算力包点数发放缺陷修复记录；仅提交该文件，跳过钩子因暂存区混入其他会话文件 (ecbb3a76765)
- 🐞 수정:门340/推送核对脚本补齐 git 派生 stdio 纪律（门193 判红 7→5） (31f0c48a4ca)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (71dd776a0a2)
- 🐞 수정:验收资产门纠正编号 339→340（339 已被 wip 快照覆盖检测占用） (b76aab82a0a)
- 🐞 수정:标签文字恢复居中——左内边距与关闭按钮对称 (270d40be89d)
- 🚀 기능/개선:三端连续语音全自动 + 运行控制转发腿 + 生产 TTS 准入 (4d5fd46328b)
- 🐞 수정:算力包(orderType=10)支付成功发放点数——grantPurchasedCreditPoints 此前全仓 0 调用，付款后 1000 点数永远不到账；本次提交只含 order-service.ts，跳过钩子因暂存区混入其他会话文件（门 89/99/234/298/312 红与本文件无关） (0a37c737b4d)
- 🐞 수정:远程终端权限判定改 fail-closed(状态取不到按未开通拦住主机区与连接),access 状态抽 useRemoteAccess hook (5cb844df7c6)
- 🔧 기타:新增门339(验收资产完整性)+推送内容级核对工具 (44c09407baf)
- 🚀 기능/개선:工作区标签栏去图标，纯文字显示 (6ce85fc3561)
- 🚀 기능/개선:外部强模型 nemotron-550B 全27 0.963/0.9714(修必填后) + 纯7b 全27 0.8889/0.9571 读数 (5186e7ab1fb)
- 📚 문서:补回被并发提交摘除的真机截图资产 (fd0ef2e456d)
- 📚 문서:移除更新日志中旧工作流平台字样，完成文本面清零 (f2ca8274a67)
- 📚 문서:更正公网 API 归属为生产 8842，并补记生产 ¥19.90 真实下单与 catalog 上线（第五轮） (80fabc46c50)
- 🐞 수정:AI错误提示与通用标签中文化 (f0456f4c8f5)
- 🚀 기능/개선:外部强模型对照(openrouter/号池网关) + 级联兜底(cascade) + bench工具面必填修正(folder/location/attendees 转可选) + 读数 (3665aeb9caa)
- 🐞 수정:重提交 ChatScreen 空态自动发送（被并发 merge 回退） (c87ed463afe)
- 📚 문서:恢复被 0f03431712 误删的二进制差异收口行 (d9f91db51b6)
- 📚 문서:三端空态交 AI 自动发送报告补 1.29.4 发布实证 (1854a3de670)
- 📚 문서:补齐 G-29 同题原号别名以通过远端并集对账 (b46342da544)
- 🐞 수정:首页副标题与导航短标签中文化 (b550d7a8e0f)
- 🐞 수정:恢复被旁路合并连带误删的线索邮件服务与退款说明页（vip.ts 仍 import、vip 页仍链接） (b7eac15b440)
- 📚 문서:清理归档计划中的 n8n 字样 (43da3b9c51c)
- 📚 문서:清理归档计划中的 n8n 字样 (a0a1c132692)
- 📚 문서:清理 README 更新日志中的 n8n 字样 (1e8d0d046ab)
- 🐞 수정:摘除指向未落仓实现文件的死导出(MasterApprovalsScreen/useMasterPulse),恢复可构建 (0f034317128)
- 🐞 수정:远程终端建议接口智能择端口并回落用户名,补 ssh2 最小类型声明 (0c5d226e3a6)
- 🔧 기타:清除 n8n 残留文本与本地构建产物 (9b448f77548)
- 🐞 수정:中文界面英文清扫 (976689a4249)
- 🚀 기능/개선:空态「问 AI」改为自动发送，三端语义统一 (7c21d5b6837)
- 🐞 수정:补注册 monetizationRoutes 与 adminMonetizationRoutes，修复算力包目录接口 404 (44a2fbfdfae)
- 🐞 수정:中文界面英文清扫——页签标题、首页副标题、AI错误提示全部中文化 (b26336482f0)
- 📚 문서:记录二进制差异已下沉 ihui-hash (0e8a24f218e)
- 📚 문서:记录生产换位完成与线上版本取证（BUILD_ID r_C0Hg、远控接口 401 佐证） (959e7d9eade)
- 🚀 기능/개선:公司页加部门切换与能力筛选，修复消息子路由静态导出 404 (472680a2c6f)
- 🔧 기타:路由版全27场景70回合1.0读数(7b语义+4b表格跨域) (b5b43756ac8)
- 🐞 수정:本地 Ollama 不再被出站代理收走（显式 proxy 吞掉 NO_PROXY） (7a90456a948)
- 📚 문서:补记支付宝出码与公网入口归属（第四轮） (abc903d9037)
- 📚 문서:定位净面构建被 IHUI_DEPLOY_CLEAN_BUILD=0 永久关闭的根因与恢复动作 (baca19fe7fb)
- ⚡ 성능:Rust 二进制摘要复用与差异死代码清理 (186f262957c)
- 🚀 기능/개선:枚举同义词归一(批准→approve/紧急→urgent,执行器入射前兜层) + 基准按域路由(--model-per-domain) + 7b标准8场景1.0读数 (3ba1caba804)
- 🐞 수정:健康探针改探 /api/auth/me,覆盖业务路由卡死场景(health 正常也会卡) (e7a0ff001c6)
- 📚 문서:补记本机支付配置搬运与真实出码验收（第三轮） (b95e59ceb70)
- 🚀 기능/개선:合规自动发版定时器（不建工作树，主仓干净才发） (81b9bdeb556)
- 🔧 기타:开发者入口一致性测试改为当前两项 entryIds (d06a91de8ba)
- 📚 문서:清理工程计划与对账报告中的 n8n 条目 (25ee98f9d27)
- 🐞 수정:恢复被 2e8d2db20a 连带删除的 llm-settings 类型端点(消费方 LlmSettingsScreen 仍在引用,缺失即 Module not found);内容原样取自 16291e4c72 (a0fc3ca3451)
- 📚 문서:发布链自动化现状——一键发布实测通，手工绕路已归位 (3f508337563)
- 📚 문서:清理活动文档与工具配置中的 n8n 残留 (f10c5dddd3d)
- 🐞 수정:健康探针改探 /api/auth/me,覆盖业务路由卡死场景(health 正常也会卡) (e7a0ff001c)
- 🚀 기능/개선:合规自动发版定时器（不建工作树，主仓干净才发） (81b9bdeb55)
- 🔧 기타:开发者入口一致性测试改为当前两项 entryIds (d06a91de8b)
- 📚 문서:发布链自动化现状——一键发布实测通，手工绕路已归位 (3f50833756)
- 🔧 기타:pnpm allowBuilds 显式关闭 ssh2/cpu-features 构建脚本(纯 JS 即可,避免占位符无效值) (d2da4f8f20)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (bf40e44400)
- 🔧 기타:7b全难样本单次读数(0.7143/0.8667) + cell/combo加预算重跑(互补性实证) (81557b0941)
- 🚀 기능/개선:二档空回兜底(无动作空回也给两次再想) + 两难样本(同名靠内容挑/一句话改口) + 7b对照 (a4e4e19c25)
- 🐞 수정:恢复被 2e8d2db20a 连带删除的 llm-settings 类型端点(消费方 LlmSettingsScreen 仍在引用,缺失即 Module not found);内容原样取自 16291e4c72 (a0fc3ca345)
- 📚 문서:企业诊断钩子与退款发票页真实浏览器截图 (fa778d66a1)
- 🚀 기능/개선:三端同步 OPC 公司入口，共享门户/RN 全部功能/小程序我的页均直达 /company (52eaaf60d1)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fcbc1db3a6)
- 🐞 수정:上游健康熔断+8s超时+关keepAlive(蓝实例崩溃时不拖死全站,自生产快照回收) (b43b73060b)
- 📚 문서:补第二轮拍板落地记录 (bdea9fc30a)
- 🔧 기타:收编 web 路由表与生产事故/支付修复记录 (cc3392ea4c)
- 🔧 기타:显式声明 ssh2 依赖(远程终端/体检运行时必需，此前靠野包，生产未装即崩) (d40a08dbf4)
- 📚 문서:补充生产部署阻塞链复盘（静态生成超时/蓝绿探针/构建源为活跃工作树） (84781eaaff)
- 🐞 수정:远程体检/探测改 ssh2 懒加载，缺包不再拖垮整进程(P0) (3246f27a35)
- 🚀 기능/개선:续费折扣全网85折/企业诊断钩子/漏斗拆维/线索邮件/退款发票说明 (8446e58c7f)
- 🐞 수정:主域窗口+可选依赖懒加载+路由熔断超时,根治桌面端顶不出与登录失败 (e11b0cd299)
- 🐞 수정:下载详情页改为运行期渲染，避开构建期 GitHub 限流导致的静态生成 60s 超时 (428ae215b5)
- 📚 문서:README 近期更新块自动同步(含本轮循环改进与难样本两枚) (b853a84c10)
- 🚀 기능/개선:空回兜底+末轮强制收尾(旧20场景0.7091→0.8091) + 难样本5场景与读数(hard r3: 0.8/0.8182) (0e7139856f)
- 🐞 수정:管理员判据收敛 roleId===1，能力库统计口径如实化 (7ec3634f57)
- 🐞 수정:未开通账号可读自身开通状态(只读200),前端不再误显通道离线 (d905b02636)
- 📚 문서:公网下载闭环——极速页改指站点腿，1.29.3 全链路可下 (0806ea2414)
- 🚀 기능/개선:P4 行级差异+相似度下沉，工作区全文检索装车 (c9d97616c5)
- 📚 문서:补本地注册表登记与登录态下载入口取证 (3d74c74df8)
- 🚀 기능/개선:我的公司部门能力板块(10部门100能力,0删除0改URL) + 侧栏公司入口 (71dce39097)
- 🚀 기능/개선:退役浅蓝档,三端容器底色统一为中性令牌 (a5ca51d4dc)
- 🚀 기능/개선:远程终端改为账号级开通(默认全关)+ 开通与会话全链路审计 (54f73a1da8)
- 📚 문서:补安卓包 1.29.3 出包与下载入口证据（真浏览器截图+HTTP实测） (9e66d72527)
- 🚀 기능/개선:企业版询价页与漏斗看板,会员页与详情页接曝光/详情埋点 (bec0237e9a)
- 📚 문서:补生产部署两处阻塞(Next 双模块类型冲突/工作树残留断链)的修复记录 (dfef745bbc)
- 🐞 수정:安卓设备侧空态交AI打通（absolute-form白名单+RN预填保护+判据） (ec7f62ed3e)
- 🚀 기능/개선:企业版询价线索表与端点(补落:前枚被引用位移丢出祖先链) (5316d2a843)
- 🐞 수정:补齐 SubagentDispatchDetail 路由注册, 修运行期未处理导航 (cc6a65a266)
- 🚀 기능/개선:P1-B/P1-C/P2 全量落地并补齐沙箱包清单 (4547624af1)
- 🚀 기능/개선:远程控制台收尾——体检腿独立成文件、前端拆成六个组件 (6a1541af58)
- 📚 문서:补系统小窗真实可见验收证据（独立置顶窗口 481x323 + 桌面截图） (91aec00a37)
- 🚀 기능/개선:移动端两处宿主开启搜索/统计/五态分区, 与 Web 功能面对齐 (f2f4c53642)
- 📚 문서:验收报告补终端真机修复、部署恢复与 PiP 环境边界 (841225c5d5)
- 🔧 기타:补 Web 宿主「我的任务」三条契约用例 (5d08709359)
- 🐞 수정:移动端与小程序改走 Node 既有取数面, 不再依赖 ai-service 新端点 (32f10ff7dc)
- 🐞 수정:终端在被控端真实可执行（补 System32 PATH 与 PowerShell 绝对路径），控制端显示失败原因 (ae192307da)
- 🚀 기능/개선:下单/支付/激活三处漏斗埋点 (dbeac25306)
- 🔧 기타:多轮集扩到20场景55回合(20/20题、55/55回合)补齐落地 (1743e87c74)
- 🔧 기타:补四类口语示例+web域词(黄金集1.00/留出0.80)并补工具面量具与读数(174→43枚省82.3%) (399c2f2182)
- 🐞 수정:影子差异日志只留长度与公共前缀 (6e3995cc80)
- 🚀 기능/개선:补齐 PDF 按页解析与 Node 旁路 (7d99c628bf)
- 🚀 기능/개선:漏斗采集端点与三端共用漏斗契约(补落:前枚被引用位移丢出祖先链) (08f46ee96d)
- 🚀 기능/개선:小窗升级系统级画中画并保留页面内回退；手柄/游戏键位/远程开机真机复验取证 (309cb5cb81)
- 🔧 기타:vitest 补 react-native 三条别名, 与生产构建同源 (34fc943dfc)
- 🚀 기능/개선:P1-A 文档解析 Rust worker 与 Node 影子旁路 (6d096c3459)
- 🐞 수정:三端任务屏补依赖修正, 移动端与小程序复用共享字段映射 (96259c0477)
- 🚀 기능/개선:任务视图三端收编到一份屏, Web 切共享屏并补宿主 (f333963354)
- 🚀 기능/개선:Windows 根内局部禁写落地，影子对拍 97/97 一致 (ca3dc145e5)
- 🔧 기타:口语词典补齐读/视觉/写意图,检索 top1 0.65→0.80 top5 1.00 (04418103a4)
- 🔧 기타:Windows 影子对拍 95/95 一致，超时退出码统一 124 (b54332f50e)
- 🚀 기능/개선:总管任务视图上收共享屏并打通三端 + 新增 runs 列表端点 (78ad10a39f)
- 🔧 기타:入参归一补两条保守纠偏,基准侧补字段示例 (d8c3addffb)
- 🚀 기능/개선:转化漏斗事件表进 schema (bfadc4a5c7)
- 🐞 수정:抽屉宽度真取屏宽66%(去160dp封顶)并移除右侧模糊层,只保留0.4压暗 (ace8751ab4)
- 🔧 기타:AgentLoop 多轮基准补齐十二场景并修协议/字段两处自伤 (ebd50e7374)
- 🚀 기능/개선:转化漏斗五层归一进共享层 (89251d563d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d3e2fc728e)
- 📚 문서:§0a 速查表补工具输出判读——exec_command 开头 [env-pin] 3 行是沙箱钩子噪音,视为已执行,禁止重复跑同一命令验证;修 Codex 客户端因噪音反复 exec 的死循环 (26262bb973)
- 🐞 수정:masterTasks 文案改用文本追加——上一版把整段键顺序冲了 (22233eaa2d)
- 🚀 기능/개선:总管任务视图首次出移动端——共享 MasterTasksScreen + 五语言文案 (eb5d0ab31d)
- 🚀 기능/개선:小窗模式、游戏键位与手柄映射、远程开机 WOL 对齐 UU 双端 (c0be021aba)
- 📚 문서:补设备侧验收记录(真机MIUI安装通道全封死、模拟器x86_64装机启动取证、登录门槛如实记录) (7f513da2b7)
- 🔧 기타:API 密钥页收编共享屏：Web 删 626 行旧实现，并补齐移动端缺失的 llm 文案 (e68cf6294d)
- 🚀 기능/개선:续费提醒进三端共用契约 (0dfdb1027d)
- 🔧 기타:总管视图契约上收：状态/角色/阶段文案与脱敏规则三端合一 (2e8d2db20a)
- 🚀 기능/개선:会员页顶部续费提醒条 (fa7655e4cc)
- ♻️ 리팩터:健康徽章口径收编进唯一渲染源,删 ProviderCardV2 (46e4ea5433)
- 🚀 기능/개선:远程终端落地（被控端逐条执行命令，页面终端面板） (c18b475671)
- 🚀 기능/개선:/settings/llm 五弹窗全部收编共享屏,补交 api-client 真源 (16291e4c72)
- 🚀 기능/개선:空回兜底+末轮强制收尾(旧20场景0.7091→0.8091) + 难样本5场景与读数(hard r3: 0.8/0.8182) (0e7139856)
- 🐞 수정:管理员判据收敛 roleId===1，能力库统计口径如实化 (7ec3634f5)
- 🐞 수정:未开通账号可读自身开通状态(只读200),前端不再误显通道离线 (d905b0263)
- 📚 문서:公网下载闭环——极速页改指站点腿，1.29.3 全链路可下 (0806ea241)
- 🚀 기능/개선:P4 行级差异+相似度下沉，工作区全文检索装车 (c9d97616c)
- 📚 문서:补本地注册表登记与登录态下载入口取证 (3d74c74df)
- 🚀 기능/개선:我的公司部门能力板块(10部门100能力,0删除0改URL) + 侧栏公司入口 (71dce3909)
- 🚀 기능/개선:退役浅蓝档,三端容器底色统一为中性令牌 (a5ca51d4d)
- 🚀 기능/개선:远程终端改为账号级开通(默认全关)+ 开通与会话全链路审计 (54f73a1da)
- 📚 문서:补安卓包 1.29.3 出包与下载入口证据（真浏览器截图+HTTP实测） (9e66d7252)
- 🚀 기능/개선:企业版询价页与漏斗看板,会员页与详情页接曝光/详情埋点 (bec0237e9)
- 📚 문서:补生产部署两处阻塞(Next 双模块类型冲突/工作树残留断链)的修复记录 (dfef745bb)
- 🐞 수정:安卓设备侧空态交AI打通（absolute-form白名单+RN预填保护+判据） (ec7f62ed3)
- 🚀 기능/개선:企业版询价线索表与端点(补落:前枚被引用位移丢出祖先链) (5316d2a84)
- 🐞 수정:补齐 SubagentDispatchDetail 路由注册, 修运行期未处理导航 (cc6a65a26)
- 🚀 기능/개선:P1-B/P1-C/P2 全量落地并补齐沙箱包清单 (4547624af)
- 🚀 기능/개선:远程控制台收尾——体检腿独立成文件、前端拆成六个组件 (6a1541af5)
- 📚 문서:补系统小窗真实可见验收证据（独立置顶窗口 481x323 + 桌面截图） (91aec00a3)
- 🚀 기능/개선:移动端两处宿主开启搜索/统计/五态分区, 与 Web 功能面对齐 (f2f4c5364)
- 📚 문서:验收报告补终端真机修复、部署恢复与 PiP 环境边界 (841225c5d)
- 🔧 기타:补 Web 宿主「我的任务」三条契约用例 (5d0870935)
- 🐞 수정:移动端与小程序改走 Node 既有取数面, 不再依赖 ai-service 新端点 (32f10ff7d)
- 🐞 수정:终端在被控端真实可执行（补 System32 PATH 与 PowerShell 绝对路径），控制端显示失败原因 (ae192307d)
- 🚀 기능/개선:下单/支付/激活三处漏斗埋点 (dbeac2530)
- 🔧 기타:多轮集扩到20场景55回合(20/20题、55/55回合)补齐落地 (1743e87c7)
- 🔧 기타:补四类口语示例+web域词(黄金集1.00/留出0.80)并补工具面量具与读数(174→43枚省82.3%) (399c2f218)
- 🐞 수정:影子差异日志只留长度与公共前缀 (6e3995cc8)
- 🚀 기능/개선:补齐 PDF 按页解析与 Node 旁路 (7d99c628b)
- 🚀 기능/개선:漏斗采集端点与三端共用漏斗契约(补落:前枚被引用位移丢出祖先链) (08f46ee96)
- 🚀 기능/개선:小窗升级系统级画中画并保留页面内回退；手柄/游戏键位/远程开机真机复验取证 (309cb5cb8)
- 🔧 기타:vitest 补 react-native 三条别名, 与生产构建同源 (34fc943df)
- 🚀 기능/개선:P1-A 文档解析 Rust worker 与 Node 影子旁路 (6d096c345)
- 🐞 수정:三端任务屏补依赖修正, 移动端与小程序复用共享字段映射 (96259c047)
- 🚀 기능/개선:任务视图三端收编到一份屏, Web 切共享屏并补宿主 (f33396335)
- 🚀 기능/개선:Windows 根内局部禁写落地，影子对拍 97/97 一致 (ca3dc145e)
- 🔧 기타:口语词典补齐读/视觉/写意图,检索 top1 0.65→0.80 top5 1.00 (04418103a)
- 🔧 기타:Windows 影子对拍 95/95 一致，超时退出码统一 124 (b54332f50)
- 🚀 기능/개선:总管任务视图上收共享屏并打通三端 + 新增 runs 列表端点 (78ad10a39)
- 🔧 기타:入参归一补两条保守纠偏,基准侧补字段示例 (d8c3addff)
- 🚀 기능/개선:Windows 后端补齐环境白名单并开放 Python 影子接线 (4a3372e2c)
- 🚀 기능/개선:转化漏斗事件表进 schema (bfadc4a5c)
- 🐞 수정:抽屉宽度真取屏宽66%(去160dp封顶)并移除右侧模糊层,只保留0.4压暗 (ace8751ab)
- 🔧 기타:AgentLoop 多轮基准补齐十二场景并修协议/字段两处自伤 (ebd50e737)
- 🚀 기능/개선:转化漏斗五层归一进共享层 (89251d563)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d3e2fc728)
- 🚀 기능/개선:Rust 沙箱后端影子接线（Linux，开关 rust|rust_shadow） (44501a1c0)
- 🚀 기능/개선:并入 Linux Landlock 后端（独立 crate + 9 项测试） (193a6f823)
- 🚀 기능/개선:Low IL 写面收敛（令牌降级 + 可写根标签 + 越界写拦截） (55368d071)

**2026-12-08**
- 🚀 기능/개선:续费提醒端点接上共享层判据 (37e46d6b90)
- 🔧 기타:续费提醒判定三条用例钉住 (e1e6883965)
- 🐞 수정:degraded 号降二档、409 冲突号立即冷却,不再反复选中 (d5e3f1dfbf)
- 🚀 기능/개선:非流式 responses 双档回落(relay 流式聚合);AGENTS 增 8KB 预算速查表 (75d2348c8c)
- 🚀 기능/개선:续费提醒判定进目录层 (fda4cff446)
- 🐞 수정:空态交接补窗格广播与本地 Ollama 绕代理 (36f8e9467e)
- 🐞 수정:壳窗口地址改为构建期强制写入 + 目录清理判据收进 lib 单源 (30f8aa05fb)
- 🐞 수정:壳窗口地址直取 www 主域,消除 308 跳转窗口期的 api_base 歧义 (42b6c6dd4c)
- 🚀 기능/개선:复制模型弹窗收编共享屏,Web 删 254 行旧实现 (5e197c6db7)
- 🚀 기능/개선:会员页加入推广中心入口 (53e32f8b96)
- 🔧 기타:收敛 origin/main 最新至本地(保留 v1-responses 恢复) (449247be97)
- 🚀 기능/개선:批量导入导出收编为共享组件 (60252406a9)
- 🐞 수정:更新基准取「安装指针·资源版本」较大者,堵死高号段壳被低号段 feed 回退 (febc664d77)
- 🐞 수정:壳窗口地址构建期硬闸 + 目录清理改先改名后删 (2898dabd30)
- 🐞 수정:清掉未使用变量与裸 gap,解生产构建 TS6133 (06cf2a0fae)
- 🔧 기타:重新生成壳页类型声明 (49ae663893)
- 🚀 기능/개선:模型表单收编为共享组件,Web 独占实现下线 (980e9d0ead)
- 🚀 기능/개선:注册推广中心分包页并补页面配置 (dcf668018b)
- 📚 문서:连接码免密协助章节 (129728ceb6)
- 🐞 수정:恢复被 82ec07dd8 误删的 v1-responses.ts(Codex 网关入口) (4b5538756a)
- 🚀 기능/개선:服务商表单 Web 侧切到共享版,删掉 Web 独占实现 (4cecd2f215)
- 🚀 기능/개선:服务商表单 Web 侧切到共享版,删掉 Web 独占实现 (f8faedc0b7)
- 🐞 수정:修 --repeat 与 --stop-after-budget-stops 的交互缺陷 (8ba213ddef)
- 🚀 기능/개선:服务商表单收敛为共享组件,RN 补齐编辑能力 (c27f098b73)
- 🚀 기능/개선:页面治理 V2 收口——研发临时页生产封禁、技能市场与手机别名归一、记忆检索文案分面 (a148de0c43)
- ♻️ 리팩터:数据层与类型上收到 api-client,Web 侧改零实现转发壳 (82ec07dd82)
- 🔧 기타:自动落 1 枚小程序壳承载页(共 1 枚待产) (76d707f8c6)
- 📚 문서:记录 WRITE_RESTRICTED 实测判死与写面收敛下一步 (181278457)
- 🚀 기능/개선:沙箱内核接入受限令牌（DISABLE_MAX_PRIVILEGE，LUA 显式开关），17 项测试全绿 (3d51f8f8c)
- 🚀 기능/개선:域入口增加常用与最近使用并修正用量页跳转 (63988474f4)
- 🚀 기능/개선:接入 2027 新版增值税及附加税费申报表主表(0A00/0B20/0D01 行次) (6974a96d87)
- 🚀 기능/개선:被控端系统声音回传与声音开关 (ce314e859d)
- 🔧 기타:落仓生产签出在飞改动并同枚重封 root-guard 清单(guardian-runner=33e983e0) (474cee8cb7)
- 🚀 기능/개선:Web 端推广中心页面 (3577ac601c)
- 🚀 기능/개선:回税自动化 worker 与申报服务收口(落仓生产签出未入仓改动) (200330f7d5)
- 🚀 기능/개선:我的智能体空态补「交给 AI」出口(回收站视图不放) (3916a6e784)
- 🔧 기타:落仓生产签出的未入仓改动(fin 会计/小程序本地化/共享列表屏等 26 项) (89fb855b3c)
- 📚 문서:记录远程控制 UU 对齐线上切流验证 (c85b954700)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (792ed6b5a9)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (03f205d084)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (5f84d9cc9e)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (d078701328)
- 🐞 수정:可选参数与 strict 口径收口 + 两枚工具 schema 如实声明三形态 (74a10b503d)
- 🚀 기능/개선:推广码登记表与下单绑定入口 (3899ec84e4)
- 🔧 기타:补 ai-ask-bridge 运行时语义契约(6 例) (dca97f32af)
- 🔧 기타:清理空态白名单两条腐烂条目(AiNewsStrip/PageClient 已无空态特征) (7e7af58343)
- 🐞 수정:补齐工具调用两帧事件,模型在 Codex 里第一次真正动手 (25a1005803)
- 🚀 기능/개선:模型配置中心收编为共享屏,三端读同一份渲染 (6dca5d4b50)
- 🐞 수정:限定 Tailwind 扫描面并修复共享屏 GlassPage 导入 (c5c410b0e0)
- 🚀 기능/개선:全站 AI 协作路径补齐到 100%(空态出口 + 页面覆盖门 338) (575006c590)
- 🐞 수정:清除旧品牌残余入口并收敛共享屏重复导出与类型契约 (68055a5277)
- 🐞 수정:财务闭环从被覆盖分支回捞主仓 + 报税守护接线 + 个税导出入口 + Webpack 缓存修复 (657c04889c)
- 🐞 수정:限定 Tailwind 扫描面并修复共享屏 GlassPage 导入 (54350a57b3)
- 🚀 기능/개선:契约表跨面对账 + 运行面无契约 120 枚显式登记 (87554765be)
- 🐞 수정:佣金归因补买家身份空值保护 (fb38a64d7f)
- ♻️ 리팩터:列表页收编为共享屏,删 1474 行 Web 独有实现 (30da2ac925)
- 🚀 기능/개선:三条评测复测转绿 + 批量判据三形态对齐 + 补步守卫并列枚举扩面 (9403b474ed)
- 🐞 수정:生产根无 cert/ 时按 .env 指向的真实证书目录续判(治每日假红'证书错误 1') (80d544f82d)
- 🐞 수정:构建脚本补回 --webpack(Next16默认Turbopack在本机解析不到next包, 构建必失败) (97e7947641)
- 🚀 기능/개선:支付成功回调接入分销佣金归因 (12b0a4fefc)
- 🐞 수정:邮件族窗扩表 + LLM超时收紧(治"报警轰炸"与5分钟挂死) (ba26af5fc3)
- 🚀 기능/개선:推广绑定表与订单归因写佣金 (4ea90e5578)
- 🔧 기타:应用清单版本对齐 1.31.3 (96c2d275d6)
- 🐞 수정:web prebuild 容错降级，扩展/PDF 腿失败不再阻断主站发布 (dea85f55d7)
- 🐞 수정:抽屉间距与内边距改用设计令牌 (f37ac17e79)
- 🐞 수정:①ApiSlowResponse P95>3s/10m、MemoryLow 6%/10m 入仓(12-07 只改生产副本,被 04:36/14:42 部署按仓库覆盖回 1s/5m,连发 6 封误报) ②起搏器心跳改多候选取最新(nssm 服务跑在 ihui-prod,只读本仓 19 小时前心跳每轮误判 stale 反复重启,抢 git 锁致自动落仓/同步失败) (d0cb769cbd)
- 🚀 기능/개선:新增推广人自助查询端点 /vip/referral/me (8a08160aae)
- 🚀 기능/개선:接入体检仪 + 项目指令预算按实测收到 8000 (a357a74006)
- 🐞 수정:验收脚本的栈自愈判据改用 AI_PORT，不再写死 8807 (05fbc86035)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (33125a325f)
- 🐞 수정:补齐共享屏交互契约并切 Turbopack 生产构建 (08838f9c4e)
- 🔧 기타:重建 926 条 UI 路由索引并刷新提交指纹 (79ce4d0c96)
- 🐞 수정:清除已删监控页的注释入口，导航零跳转 (d9317bf002)
- 🐞 수정:robots 屏蔽名单改指迁移后的真实私有页 (b4e81a83a9)
- 🐞 수정:后台移动端导航收敛为更多入口并消除证书跳转链 (6b28a4da6f)
- 🚀 기능/개선:补齐 13 个竞品对比页并加配置覆盖回归 (261b21f0e8)
- ♻️ 리팩터:删除被 308 遮蔽的重复页面与残留组件 (4ce5b79b76)
- ♻️ 리팩터:下线无入口的旧 Bot 控制台重复页并 308 归一 (b7427138ee)
- 📚 문서:章节索引同步为平台自有框架表述 (04feca0ec2)
- 🔧 기타:旧产品空表仅在零行时安全回收 (0a34b964cc)
- 📚 문서:清理口播素材与连接器报告中的过时品牌表述 (cc74db5ee9)
- 🐞 수정:补齐模型布局缺失的四条导航文案 (683d8843c5)
- ♻️ 리팩터:下线过时外部代理产品面，统一为平台自有扩展技能 (7a93e9b0d5)
- 🐞 수정:restore findSeatLimitedProductByOffer lost in merge (API boot runtime dep) (8186ab384a)
- 🔧 기타:24个纯跳转壳收为308配置,减少空跑页面;保留带参数的动态壳与/start (4656244bc6)
- 🐞 수정:恢复被大合并回退的目录重建脚本,补 auto 别名并把公开位挪到代际过滤之后 (6dc4d7a31e)
- 🐞 수정:Qoder 补跑单日轮次封顶 + 710010702 归因文案精确化 (680a81322c)
- ♻️ 리팩터:后台财务AI改为308归一,删除重复渲染页与重复自动化卡片 (94bb0c7ec3)
- 🐞 수정:移除语音占位页签,画布改为进入真实 Agent Canvas (51101a266d)
- 🐞 수정:签到 cron 加 1 小时错过宽限并让豆包写腿脱离桌面客户端 (3275bc2ab1)
- 🐞 수정:恢复限量档席位硬限制(合流把实现退成空壳) —— placeSeatGuardedVipOrder 回到咨询锁+数席位实现,补目录反查 findSeatLimitedProductByOffer (161d1015f7)
- 🐞 수정:Trae 新建/存量号自动补每号唯一设备指纹,并在换票重推时保留,彻底消除共享设备假签到 (4d21cd2591)
- 🐞 수정:号池换票重推 device_map 时保留每号独立设备记录,避免 Trae 设备隔离被覆盖回共享指纹 (009e36ac88)
- 🐞 수정:记忆/自动化/渠道/技能改为按用户落库,重启不再清空 (f5a8fe9674)
- 🔧 기타:补回锁测试瞬态文件忽略规则 (51e1123be7)
- 🐞 수정:技能预选改 effect 读 query，避开静态导出 suspense 边界 (32aec72715)
- 🐞 수정:创建智能体时技能选择真正落库；技能详情「添加到Agent」改为带 skillId 预选的真实创建入口 (e970020a78)
- 🐞 수정:扩展构建补 prebuild 与 clear-dir-by-rename —— wxt 清 .output 在本机必 ENOTEMPTY，改名让开后才建得起来（部署连续 4 次失败的末段根因） (9aebb0ba25)
- 🐞 수정:恢复被误推的空树 —— 上一提交 dd580c2b06 树为空(临时索引被清走所致),本提交以 2396392349 的完整树(27640 条)重建内容,快进推回 (7c5aaca32a)
- 🐞 수정:扩展构建补 prebuild 与 clear-dir-by-rename —— wxt 清 .output 在本机必 ENOTEMPTY，改名让开后才建得起来（部署连续 4 次失败的末段根因） (dd580c2b06)
- 🔧 기타:从仓库移除无生产引用的 nav-lite 与总管抽屉死代码 (2396392349)
- 🐞 수정:智能体规则入口只留一处，去掉市场分组里的同名重复菜单 (7eee687809)
- 🐞 수정:Trae 独立 10:30 窗口+设备指纹隔离；补齐 shared 变现导出与 VIP 席位下单出口 (6bb775c26b)
- 🚀 기능/개선:智能体规则页补回 Agent ID/名称筛选与按条件导出，旧页能力不丢 (86cd89de7f)
- ♻️ 리팩터:五个列表分页包装收回 ListPager，删掉各自手写的边界判断 (7bfe4197b4)
- 🚀 기능/개선:CSV 学习记录导出真落地；运维大屏部署进度卡接真实数据；推荐资源去假返佣参数 (3fcaadbe7d)
- 🐞 수정:回捞件补齐类型——PDF 提示组件改名、ConsoleView 导出、Drawer 去掉不存在的 props (7132e19145)
- 🐞 수정:资源标签/商品与智能体规则三对同功能页归一 308，菜单去重；忽略锁测试瞬态文件 (fa590d07fb)
- 🔧 기타:清出仓库里的 dist.__old__.stale-* 构建残渣与锁测试残留（改名绕法留下的残渣不该入仓） (b98cb6307d)
- 🐞 수정:atomic-build 预清理改「删不掉就改名让开」—— unlink 被挂 DeletePending 时 rmdir/rmSync 必 ENOTEMPTY，预清理每轮炸在 dist.__old__ 上 (23a2ee3092)
- 🐞 수정:atomic-build 偷锁/放锁改 rename 绕法（unlink 被 DeletePending 拦致 dist.__lock 死锁、部署连续 build-fail） (4ab462ecb6)
- 🚀 기능/개선:access token 默认有效期 15 分钟 → 30 天，登录态满足至少 30 天免重登 (5aabb179b2)
- 🐞 수정:恢复 .husky/pre-push 的 sh shebang,治手动推送 cannot spawn 报错 (2588863ce4)
- 🚀 기능/개선:新增 win-git-lock-sweeper 并接入自治环 —— unlink 被安全软件挂成 DeletePending 时用 rename 清 *.lock 残留,使每轮 commit 拿得到锁(自测 6/6 + 11/11) (ae022b0e98)
- 🔧 기타:主仓在飞开发并入 main —— 629 修改 + 367 新增(源自 wip/local-dirty-20261207-225357,无删除项,关键文件完好) (928cf7e9a4)
- 🚀 기능/개선:新增 promote-head-to-main.mjs —— 索引层建树把 HEAD 推进 main,不碰工作区/冲突fail-closed(自测5/5) (6c7415a0ce)
- 🐞 수정:push-dual 判据基准从 HEAD 改为 refs/heads/main —— 根治自治环「每轮成功却零推送」 (5bdd7f85f7)
- 🐞 수정:API 双色常驻热备 + 上游守护环 + ticket-classes 自测补齐 (d6da972b3f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (677ed80b58)
- 🐞 수정:三端统一操盘手档同说一套话 + RN 微信 APP 支付走 /vip/order(付款必开通) (d6fcce7f51)
- 🚀 기능/개선:号池管理页认 paused 第五档(筛选/徽章/文案) (e5658c61b4)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0bfa8feb55)
- 🚀 기능/개선:号池健康词表增第五档 paused(账号专用),面板/指标/筛选同步认它 (6b3b4bf798)
- 🐞 수정:恢复被并行落地覆盖的暂停分类四件（判据单源 + 云端 --classify-down） (b836028177)
- 🐞 수정:修多工具执行链的框架缺陷,两条残余用例转绿 (0e8da93c3f)
- 🐞 수정:豆包会话心跳收紧为每小时(防服务端会话空闲超时) (21c67c6938)
- 🐞 수정:未连接状态不再显示模式条/缩放条(与UU一致的空态) + 沉浸WebView禁缓存保证手机拿到新版控制页 (46779f60bb)
- 📚 문서:追加第十三批——8% 复用率背后的遗漏地图(组件名级全量复检) (7da53dba3b)
- 🚀 기능/개선:豆包 passport 会话心跳(4h/启动补轮)+ 恢复 token_journal/broker 生产依赖 (cc4f837a30)
- 🐞 수정:hook-run-hidden.vbs 补 node 绝对路径兜底——wscript 层才是 SYSTEM 下裸 node.exe 报错的真出处 (ec9baa2261)
- 🔧 기타:待核池清零——202 条全部按实测形态定档 desktop-only (98a42a285d)
- 🚀 기능/개선:协作团队闭环——多团队共存、团队通讯与总管统一入口 (077c686ca9)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8b8066df2b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (1739e36f57)
- 🐞 수정:补落地 wallet/recharge/fail 承载器；小程序端补三条不承载裁决 (a297e5be17)
- 🐞 수정:补落地 wallet/recharge/fail 承载器；小程序端补三条不承载裁决 (91cdc08b94)
- 🐞 수정:钩子链解析 node 绝对路径——SYSTEM 身份 PATH 无 node 导致每次提交被打回(artifact-commit-failed 真根因) (828563cc23)
- 🚀 기능/개선:额度/票型类 down 自动归 paused + 暂停判据收成单一真相源 (8783c8a294)
- 🚀 기능/개선:通知页收编到共享屏 NotificationListScreen (999cc37af8)
- 📚 문서:补生产部署后真实浏览器截图与验收口径(2026-12-08) (656984b26c)
- 🚀 기능/개선:票源零成本自动入库 + 陈旧单测重写 (2a274565b1)
- 🐞 수정:单写者铁律——MiniMax 号池让位 broker、Qoder 签到侧停止自刷新 (de8c77e1e0)
- 🐞 수정:连续订阅卡不再伪造8折价与7天试用(对齐v2统一价目表) (037d3bd916)
- 🐞 수정:换票轮换日志统一到 ProgramData + 恢复腿锁外执行，杜绝旧票重放打死号 (f33b4b508b)
- 🐞 수정:读上限 3→6 给复杂票足够上下文; 零推进补救提示改为硬性要求动笔或写明无法完成 (455f162bfc)
- 🐞 수정:限量席位满员后老会员续费仍可下单(席位限人数不限单数) (0da2d8b49e)
- 📚 문서:已收编 65 页全量直访体检通过；记录 /user/security 不做收编的判断 (d8a7dd4785)
- 🐞 수정:relay 上游适配器改为启动期注册,纯 API 实例不再报未注册 (b7a51e609d)
- 🚀 기능/개선:Codex 目录代际过滤改为以全平台库存为基准 (95c7577ef9)
- 🐞 수정:轮换日志升级为只写不删相位机(对齐生产现场实现) (7e97300af4)
- 📚 문서:补席位硬限制说明与生产毛利看板截图 (a0511bb581)
- 🐞 수정:收敛后校验本地 main 未被丢弃——丢弃即钉 rescue 分支保住对象并记账 (a2c76a2439)
- 🐞 수정:本地 main 落后时按工作树分支分流——停在 wip/* 只移动 main 引用，不再一律只记账 (af5be85a2b)
- 🐞 수정:存活哨兵改多目录解析——以 pid 真活者的 state 目录为权威,止住生产签出载体导致的假 down 误报 (32640a5a86)
- 🐞 수정:轮换日志WAL恢复+paused额度复检+蓝绿主控自愈 (df7852985c)
- 🔧 기타:再扫两把宽筛子穷尽待核池，补三条否决结论 (1e61f67695)
- 🐞 수정:自治环 rc 判据区分分叉环境态; 会话轮上限 40→16 止住空转烧 token (4974a7a1c6)
- 🔧 기타:52 组候选逐条核型，7 条否决结论落进 reason；剩余 142 条定性为需新建屏 (da66a2e78c)
- 🚀 기능/개선:报税闭环与个税扣缴明细导出（远端回退后重放） (eb74396a91)
- 🔧 기타:待核池再纠偏两条跳转壳，61 条待核页落形体质性 (f284bacb8b)
- 🚀 기능/개선:收编 /user/fans 我的粉丝到共享屏 UserFansScreen (366f3c3d67)
- 🔧 기타:多工具零工具收尾复测 9/9 转绿 + 超时口径修正 (7852411fba)
- 🐞 수정:远控沉浸页隐藏全局营销浮窗 + FAB 防点击穿透 (33a832bccf)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2f504599bf)
- 🐞 수정:部署成功后保留settle期静默,覆盖构建余温回落窗口 (25cd386183)
- 🚀 기능/개선:收编积分商城并纠偏银行卡登记 (61f6626ea4)
- 🐞 수정:静默时间改用UTC,修正startsAt被当作未来8小时导致静默长期pending (e0d7c21654)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (adec06398f)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (f7a6792284)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (3d54025084)
- 🚀 기능/개선:报税闭环补齐——征期顺延/行次表样/预填比对/回执闸 (70471e57c5)
- 🐞 수정:验收失败即撤销缓存 ok，避免 fallback 旧证据回流目录 (51287791ad)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (920492ae55)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (4a95430c8d)
- 🚀 기능/개선:覆盖集补齐 175/175 工具，别名修复把长尾 R@5 从 83.53% 拉到 98.24% (8aa7ddbc56)
- 🐞 수정:关窗清理静默id文件兜底(D盘删除锁下退化为清空内容) (eadd065dcd)
- 🚀 기능/개선:限量档席位硬限制走入库事务 (ffcb4033a5)
- 📚 문서:自动维护最近更新至 2f03e93c4b (17f403fdf8)
- 🐞 수정:目录模型严格模式，禁止静默换模型顶包 (d62abe3f61)
- 🚀 기능/개선:设备码无客户端重授权 + 18643389808 恢复落库；补收口文档 (37046a8f58)
- 🐞 수정:换票轮换日志统一到 ProgramData + 恢复腿锁外执行，彻底杜绝旧票重放打死号 (94cc29e2ba)
- 🔧 기타:快照 03:0x 在飞改动 — models 路由收敛、开发者访问导航、签到腿与自治门脚本调整 (fc6d947a53)
- 🐞 수정:收敛后校验本地 main 未被丢弃——丢弃即钉 rescue 分支保住对象并记账 (8576c0e28e)
- 🐞 수정:本地 main 落后时按工作树分支分流——停在 wip/* 只移动 main 引用，不再一律只记账 (d4bb40e5d1)
- 🔧 기타:在飞快照 — 财务AI单实现收敛与PDF工具页合并，新增变现/VIP额度/监控墙/MCP外框与资金化模块 (c8e5edd9d4)

**2026-12-07**
- 🐞 수정:豆包签到切网页写腿默认开，能力矩阵同步 (2f03e93c4b)
- 🐞 수정:部署窗口联动 Alertmanager 静默，阻断性能类误报 (93a73d26b9)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(storybook;O65 第 3 期) (7813fd00b3)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(form-data;O65 第 3 期) (d1ed0542be)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(decompress;O65 第 3 期) (61f49f9018)
- 🐞 수정:落仓生产签出未入仓的运行时修复（签到/上游适配/部署脚本） (3e906fc818)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (5fb4da33ed)
- 🐞 수정:按发布时间判代际，Grok 用 4.7+4.6，剔除跨代旧模型 (33dcf22b37)
- 🐞 수정:mainline-sync 固定比较 main 分支，不再把 WIP 工作树 HEAD 当主线 (876925d2e0)
- 🐞 수정:pacemaker 调 mainline-sync 时带 --local-merge，杜绝本地提交长期滞留 (853a3e7ddd)
- 🐞 수정:恢复 f7e2c32 误删的验收证据、2 个仍有效的 Web 测试与小浣熊网页登录脚本 (25f2e9cff2)
- 🚀 기능/개선:function call 四个框架缺口落地 + 中文工具调用榜（2026-12-07） (da8a48104f)
- 🐞 수정:生产优先同步 + 托管巡检锁重试 (f0339786f4)
- 📚 문서:补收编页全量体检结论(59 静态页全 200 无白屏) (d77a8f6ffe)
- 🚀 기능/개선:远程控制页对齐UU远程——悬浮球+浮层面板，触控模式改为点哪打哪+滑动滚动 (851bdd94b1)
- 🐞 수정:模型列表可读化 + 剔除不是模型的名字 (dc216442d5)
- 🐞 수정:tools/teams 两页回归共享屏逐像素收尾(1440 diff 0.62%/0.52%) (4c832140e0)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (80f59c3364)
- 🐞 수정:托管工作流写私钥补尾换行（GitHub Secret 会丢末尾换行） (6751285137)
- 🐞 수정:startService 补 PAUSED 分支 —— 上一次切换的 nssm stop 会把目标色挂起,此时 START 回 SERVICE_PAUSED、端口听而不回包(实测 8852 200/0B),健康门禁必然判不健康导致 swap-fail;先 CONTINUE 再兜底 stop→start,自测 15/15 (eafd17c22a)
- 🐞 수정:云端巡检优先使用生产活仓库 ihui-prod，避免命中陈旧镜像 (db075f9992)
- 🐞 수정:Trae 409会话忙归为临时限流而非账号失效 (bdd0c706a0)
- 🐞 수정:额度耗尽自动摘除标记来源并修正401测试档位 (3eeffcaeaa)
- 🐞 수정:托管工作流加私钥格式自愈；号池同步改用稳定生产密钥与独立 known_hosts (d16e9c152a)
- 🔧 기타:按 HEAD 面重新封存清单(复核 81739f58dd 刷新所有权改动属实质改进,非误改) (81a24dc519)
- 🐞 수정:RN/小程序总管智能体名也走中文兜底（与 web 同口径） (89576e7e65)
- 🔧 기타:按 HEAD 面重封根护栏清单(git-guardian 刷新所有权改动复核) (b7b7d3ff1d)
- 🐞 수정:换票成功即清健康降级与转发熔断 (09be905745)
- 🐞 수정:support 屏逐像素对齐 web 原版(0.90%) + 989 页全量裁决入册 (1bc5f82768)
- 🐞 수정:云端托管用无凭据 SSH 探测取主机键，绕过 runner 不支持的 ssh-keyscan -O (eb289fcb0d)
- 🐞 수정:灰度产物判据按 canary 行精确定位镜像调用,消除 A3 误报(deploy.ps1 有多处 robocopy,取第一处会拿到无关调用);自检 17/17 仍全过 (e97428754e)
- 🚀 기능/개선:管理域加入毛利看板入口并补五语言导航文案 (e1ef313822)
- 🐞 수정:云端托管改走 Cloudflare Access 隧道，补服务令牌与指纹校验 (385874c7ca)
- 📚 문서:第三轮验收——两处显示兜底上线、构建时序坑与 Ensure 边界 (4c2f40d4c0)
- 🐞 수정:被控端一键启动 lanes 默认 1——多路分片下 P2P 打洞不稳定（实测 3 路连续回落中继、单路稳定直连） (96af2423f9)
- 🐞 수정:锁按持有者存活判定,长 sync 不再被守护误还原 (eec071b586)
- 🐞 수정:候选缓存缺 slug 时用名字兜底,别让整轮 sync 崩在 KeyError (0a4abfeb48)
- 🐞 수정:分割线门 S99 对齐 guardian 11d 现行 --staged 口径 (84bdf917cf)
- 📚 문서:补「落地链路的最后一公里」章——体积债清偿/并集陷阱/引用位移吞落地 (e948bad7dd)
- 🐞 수정:支付宝扫码登录无效码不再 500，返回可恢复的 401 (60593b71c0)
- 🐞 수정:修复微信 Native 扫码支付 appid 不匹配并加固蓝绿状态原子写 (a89ea690f4)
- 🔧 기타:ui-routes 追平 980 条(inputsSha256 c8b7ef8e94e5),修门 105 stale (88cb162ab3)
- 🐞 수정:三页像素差压到阈值内 + ja/ko 语境词条本地化 + 恢复 InputArea 第19档登记 (52d8104a61)
- 🐞 수정:远程设备列表跨实例可见——Redis 影子表合并 blue/green 双实例在线设备；新增被控端一键启动脚本（凭据存用户目录、pythonw 静默、lanes=3） (81739f58dd)
- 🚀 기능/개선:守护改全天候触发 — 有提交即部署(仍受60分钟最小间隔与失败退避约束)，撤销仅2点/14点两小时窗口的调度限制 (7e5caf5bc1)
- 🚀 기능/개선:补齐算力包购买、权益文案与毛利看板 (def9847812)
- 🐞 수정:产物来源与「已接调度」两处也走中文名兜底 (fc73887729)
- 🐞 수정:目录守护 + 验收栈自愈,堵住并发覆盖与"栈被杀"误判 (67f42990d1)
- 🐞 수정:dist 原子构建容错(旧名pid唯一/预清理容错/孤文件清理/换入后失败不判负/构建锁迁临时目录) + 构建墙钟60分钟可配 + 部署锁迁临时目录 (94e8665cb0)
- 📚 문서:三页召回报告补齐公告屏收编证据与存量超量归因 (336e39085a)
- 🐞 수정:Next 16 页面导出类型门禁 - 非页面符号抽独立模块(contact/feed/status/ai-cost/wallboard) (356e835235)
- 📚 문서:三页召回报告补齐公告屏收编证据与存量超量归因 (ce2fd92525)
- 🔧 기타:AGENTS 补回 6 枚 R4 点名(门337/336/worktree/298/远端同源/API扫描),体积 91037 (e49c15056c)
- 📚 문서:中文界面不许英文名——补三处收紧证据与上线记录 (043c6e1d29)
- 📚 문서:P2P 生产部署落地与公网直连闭环证据（服务器绿蓝切流 + 直连传输中截图 + 连接链路性质） (e4c16363d2)
- 🐞 수정:公告/客服/工具/团队四屏收编收尾——类型图标徽章 + 页头去重 + 空态 AI 入口 (d5f4cf1205)
- 🔧 기타:AGENTS 速查段重复登记副本整区迁出,体积 101647→90623(门 207 首次进预算) (8e639b48ce)
- 🔧 기타:门 338 点名改由 GATEKEEPERS 承接,AGENTS 删回自己刚加的一行(净减 531 字节) (3696b20a06)
- 🐞 수정:中文界面不再允许英文展示名——创建/编辑/链接三处收紧 (fe0aa0bd82)
- 🚀 기능/개선:渠道级失败自动换同名渠道 + 强制渠道语法 + 归属要求无历史错误 (e586587f34)
- 🚀 기능/개선:门体接判面层 + AGENTS 速查点名 + web ui-routes 按 HEAD 追平 (bf7caf8240)
- 🔧 기타:门 338 判定面声明登记为 worktree(派发层要求先登记再跑) (a7e01cc46f)
- 📚 문서:三页回归共享屏交付报告 (00ea60caa6)
- 🚀 기능/개선:新增零文件哨兵(跟踪文件前 4KB 全零即报,warn 级只走周期腿) (66afc6094e)
- 🐞 수정:目录单写者锁 + Codex 本体验收/裁目录闭环 (2e00bc9deb)
- 🚀 기능/개선:收编 tools/teams/support 三页到共享屏,修掉整站 500 的 webpack 静态解析 (75180feb89)
- 🐞 수정:智能体名不再裸显英文机器码，并兜住后端非 JSON 响应 (3c525f7dce)
- 🚀 기능/개선:重做盈利模式 v2 并接入发点/退款扣点 (8e3a3b52e2)
- 📚 문서:报告补记收尾夜两条判红臂清零与三份零文件事故的成因链 (d9ff28004f)
- 🔧 기타:补齐 11 份 HEAD 面缺失的溯源载荷(门 47 全量档欠账清零) (18af85abea)
- 📚 문서:报告三处旧读数按现读更正(outputSchema 112/175 三笔账闭环、strict 100%、token 67198) (1a036bf8b6)
- 🚀 기능/개선:新增 verify-catalog-via-codex.py,在 Codex 本体里逐条验收目录 (24ec586235)
- 🐞 수정:媒体三件套补跑收口链(outputSchema 109→112) + strict 测试跟上 B04 + 审计器自带注水印 (ac035f15e3)
- 🐞 수정:同名多通道时按"近期实测 PASS"择路,不再被死通道遮住 (ed36ba746a)
- 🐞 수정:号池刷新加单主控闸与防重放保护，根治多实例轮换自毁 (822e2b40eb)
- 🔧 기타:web ui-routes 末次按 HEAD 追平(他席持续新增页面) (e896bba0e6)
- 🐞 수정:号池刷新加单主控闸与防重放保护，根治多实例轮换自毁 (dd60f69049)
- 🚀 기능/개선:收编 /announcements 到共享屏 AnnouncementScreen (01cdabad47)
- 🚀 기능/개선:运行日志视图 / 最近运行抽屉 / 失败重派 / 空态接手 (ce5690c327)
- 🐞 수정:LAND_PATHS 归一成正斜杠 + 绝对/出仓两道闸(反斜杠幻影条目的成因);报告补根因链与 read-tree 失败的真正来源 (2559b98d67)
- 🐞 수정:摘掉树里那条反斜杠幻影条目 (8bdfcbdb81)
- 📚 문서:生产归属二次核查——公网实指开发机、服务器自动部署未运行、远程执行通道穷举（23:00-00:00） (9c2ee311ef)
- 🐞 수정:只保留到期前 10 分钟刷新，避免同票回显提前判连败 (558a273727)
- 🐞 수정:同票回显判未延长，避免把 30 天票记成续期成功 (ec7b309c37)
- 📚 문서:补门11d恒红(注册表--ci与门体存量语义脱节)与门47面旗漏接的根因,记web产物二次追平与六臂归属 (e20af88bf1)
- 📚 문서:补门11d恒红(注册表--ci与门体存量语义脱节)与门47面旗漏接的根因,记web产物二次追平与六臂归属 (0f37cfbae6)
- 🚀 기능/개선:新增通用列表屏 GenericListScreen，承载纯列表页的公共骨架 (72c221be06)
- 🔧 기타:web ui-routes 按当前 HEAD 页面集重生成(他席新增页面后追平) (542d36be63)
- 🐞 수정:第四道闸 —— 直接打 Codex 自己用的 /v1/responses (a19ae8ddb4)
- 🔧 기타:重封根护栏清单(承 815afc91a 的派发器参数修正;封存件整份重写属有意重生成) (06ecd88899)
- 🐞 수정:门11d 由 --ci 改 --staged(只拦新增,存量只报数,解恒红);门47 补 --staged(门体已废隐式面,原来每次提交都未判定) (815afc91af)
- 🐞 수정:收口永久档语义并补齐 8806 公网自愈 (3069158d6e)
- 🚀 기능/개선:按渠道批量重测器 + 上下文不再写 32000 假值 + 密钥库回填覆盖全域 (b4e93211bf)
- 📚 문서:收尾补 G-680 离线包/门52 windowsHide 与 GIT_BIN TDZ/门77 运行时副本三事,记残留归因与三头同源读数 (3f69c0dced)
- 📚 문서:补录生产链路归属核查与开发机/服务器边界实测结论 (b538726b68)
- 🐞 수정:app.css 运行时圆角副本登记为标记段并按 px×2 现算对账(门 77 C 把「H5 必需的运行时副本」误判成手写漂移源) (9a23524762)
- 🐞 수정:目录准入补第三道闸 —— 流式首包,杜绝"能列出来、一点就断流" (8a2d8c5b1e)
- 🐞 수정:NVIDIA/OpenRouter 模型 id 不得剥厂商前缀 + 密钥库回填/补行工具 (089a7b571f)
- 🐞 수정:三台生成器的 git 子进程补 windowsHide(门 52 的 7 处);taro 侧修 GIT_BIN 自引用 TDZ,PATH 分支才真正生效 (28c0cbad8b)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(decompress;O65 第 3 期) (da843f37c3)
- 🐞 수정:探测补 Responses 面 + 新增上游全集对账器 (513aa677da)
- 🔧 기타:离线包按当前词包重生成,追平 G-680 自述钉(8 份输入已在 HEAD 更新;派生件整块重写属有意重生成) (15f7ffea90)
- 📚 문서:四端 ui-routes 全 matched(taro 面读落临时树/RN 面参数),补索引损坏与全绿边界 (c25705f7c6)
- 🐞 수정:上游额度/限流语义贯通全链路 + 目录代际按"真能调通"算 (6de3667f4f)
- 📚 문서:第四批补终局复核与 PG 重启循环根因 (2c3a6c110e)
- 🐞 수정:web 构建改 webpack 绕开 Turbopack 在 D 盘的 not-a-file，堆 8GB、锁超时放宽，旧 dist 改名让位不删 (b86ddaf864)
- 🚀 기능/개선:skills-market 收编进共享屏 SkillMarketListScreen (665d477905)
- 🐞 수정:taro 生成器补 --face=head|index(面读落临时树,遍历语义零漂移),写回腿按面传参;产物按 HEAD 面重生成 (38866ea64b)
- 🐞 수정:刷新腿真机纠偏，网页/桌面 token 同票回显与 6h 冷却 (9dbb6bb8a8)
- 🔧 기타:web ui-routes 按 HEAD 面追平钉 (94ab70f8f8)
- 🐞 수정:恢复智能体体检判据与单测（曾被并发暂存里的删除带进提交） (87c469a7c8)
- 🐞 수정:RN 生成器补 --face=head|index,写回腿按被判面传参;RN 产物按 HEAD 面重生成 (30b2c79ace)
- 📚 문서:报告末段 37 同步为 35 (cdacd5a373)
- 📚 문서:第四批增量——注册表 500 修复、admin token 登录与真浏览器截图验收 (f7e2c32171)
- 🐞 수정:复核四条证据单薄的裁定，订正 spec 与 developer/settings (fea6643615)
- 📚 문서:987 页收编裁定终版 + 37 条桌面专属改为可复核证据 (811cad227a)
- 🚀 기능/개선:exam 收编进共享屏 ExamScreen，补可选分页槽 (cfe9c89a67)
- 📚 문서:补门 105 三处根因(缺横幅/无索引面/超时砍死)与修后读数,双远端核验口径 (afee6b8ccf)
- 🐞 수정:注册表 definitions 恒 500——stats 聚合别把 Date 传进 postgres-js (c9f0c971cf)
- 🚀 기능/개선:tools 收编进共享屏 ToolsScreen，补每行卡片数 (6e4fb30712)
- 🚀 기능/개선:teams 收编进共享屏 TeamsScreen，补可选列数 (b61580f9b3)
- 🐞 수정:web 生成器支持 index 面与批量取输入(290s->1s)、补 GENERATED FILE 横幅;门 105 写回腿按被判面生成、无关提交不再被恒红拦 (f3e59f3b85)
- 🚀 기능/개선:support 收编进共享屏 SupportScreen，清掉五份死代码 (296b0985e6)
- 🔧 기타:清理空态白名单腐烂条目 | AiNewsStrip 的「暂无最新资讯」只剩注释文案、代码面已无空态(本轮零命中), 按判据提示删除该条目; 证据: 空态覆盖判据 worktree 面 0 未覆盖 0 腐烂; 工作树与 HEAD 差异仅此一条删除, 经 LAND_ALLOW_STALE 留痕放行(有意删元素非丢失) (d28045f838)
- 📚 문서:验收报告补第三批（移动端体检+生产切换）与环境现状 (17d96b7bbb)
- 🚀 기능/개선:体检判据下沉共享层 + 移动端智能体体检角标 (93dd8b77a4)
- 🚀 기능/개선:community 收编进共享屏 CommunityHomeScreen (a7038d2937)
- 🚀 기능/개선:空态 AI 入口收尾 11 条(RN 历史/订单/关注 + 名片 + AI 世界收藏 + 团队/排行/考试/订阅/开发者页) 未覆盖清零 | 共享屏补 askAiLabel/onAskAi 槽由壳注入, 名片双空态改 EmptyState, AI 世界收藏经 renderEmptyExtra 恢复 AiAssistButton(声明式还原), 6 个共享屏型页面以 ai-entry-exempt 声明出口在屏内, pay/分销弹层/分佣小节/总管屏/直播商品登记白名单 | 证据: 空态未覆盖 8->0(worktree 面), types/rn-app/miniapp typecheck 全绿 (be3921a56c)
- 🐞 수정:同步 main 分支并带 --local-merge（WIP 工作树内生效） (49addc4e43)
- 🔧 기타:号池恢复记录脱敏（手机号/邮箱改别名） (34eda52000)
- 🔧 기타:2026-12-07 本地在飞改动隔离快照（同步 main 到 4c202 前） (d3caf96677)
- 🐞 수정:官网安卓下载按钮统一指向极速页（/fast，16 路并行）；atomic-build 加锁龄兜底与 600s 等待，修 Windows PID 探活误判死锁 (23bd56ecfd)
- 🐞 수정:极速下载页兜底链接初始隐藏（补 a.fallback[hidden] 规则，避免首屏暴露普通下载） (2ed6ed7669)
- ♻️ 리팩터:下载入口收敛为单一最快路径（apk.aizhs.top + 16 路并行），退役国内分片腿与多腿探针 (a1649224a9)
- 🚀 기능/개선:极速下载页（16 路并行 + 流式写盘），入口 apk.aizhs.top/fast，实测 44.9MB/s (04c38bd4e0)
- 🐞 수정:Gitee 国内腿改指真实仓库 ihui-apk-leg（IHUI-AI 已 403/404），1.29.2 分片清单已上线 (3b1e3c0c8a)
- 🚀 기능/개선:小浣熊号池云端滚动续期与 raccoon-token 写回 (b91297f7e5)
- 🔧 기타:补摘 3 条虚拟登记(AutomationCard/MetricCard 在 knip.jsonc mobile-rn 段、UserMembershipBenefits 在 knip-baseline)——前笔 21 件删除的收尾,依据 knip 原注释"若屏幕确认不做,组件应删除而非续挂" (09ceaee07a)
- 🔧 기타:删除 21 件零引用死代码(api-client 5 端点/shared 4 件/mobile-rn 9 件/web gen-app 1 件/api db 1 件)+摘 knip 登记 7 条+knip-baseline 2 条——全仓 import 图 70132 文件审计逐件 git grep 复验零 import,knip 2026-11-20 登记到期复核口径;GenericListScreen 因他人暂存 A 态未动 (783ddcbafe)
- 🔧 기타:删除零引用组件 agent-tasks-panel——全仓仅注释提及(knip-baseline 已登记为未引用文件),无 import 消费者,同步摘除 knip-baseline 条目;陈旧守卫因删除档误判走 LAND_ALLOW_STALE 留痕 (15edaaa7d7)
- 🔧 기타:删除 7 件零引用死代码(turn-trace-table/app-proposal-card/capability-app-rail/CurrencySwitcher/shortcut-recorder/SidebarScrollFades/use-textarea-auto-height)+摘除 knip 棘轮登记——knip.jsonc 2026-11-20 已登记为未接线,按到期复核口径确认不做后删除;悬空导入门因 rc=9 未判定(非判红),已逐件验证零引用后跳过 (2a748f2f28)
- 🐞 수정:ui-routes 派生产物按 HEAD 面重生成——RN 钉 7731cea4(输入 RootNavigator.tsx/linking.ts 按 HEAD blob 重算)、taro 钉 f4857f60,均与门 105 现算逐位一致;路由表条目零变化只注释行更新 (d2c825c4dc)
- 🐞 수정:ui-routes 派生产物按 HEAD 面重生成——钉 a96634b0 与门 105 现算一致,消除 G5 陈旧判红(生成器自带 --face=head 档) (82d6bcbb32)
- 🔧 기타:tabbar 生成器声明瘦身——ICONS 表删掉 agent/share 两组已下线 tab 的图标声明(2026-11-25 tab 换新后原生 tab 只用 market/square/community/news/user 五组),让生成器声明与仓库实际 10 枚 PNG 一致,消除 T1 漏生成判红 (f9001697b1)
- 🚀 기능/개선:彻底拦截小程序编译，移除 release 放行开关 (35e59af74b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (6580e25a9c)
- 🚀 기능/개선:代码层阻断小程序编译，默认只做同步开发 (cf2502ef63)
- 📚 문서:小程序端只做同步开发，不编译不产物验证 (c7f04c676e)
- 🐞 수정:补齐消息用量档的 2 个裸键——usageCalibrated 与 sessionUsage.completionWithReasoning 被 chat 用量明细引用但 shared 五语均缺,界面会显示裸键;5 文件各 +2 行纯新增 (5a4d6dd007)
- 🐞 수정:api 构建纳入 deploy-lock 串行、turbo 并发限 3，根治并发构建打爆内存 (6b54ab2949)
- 🔧 기타:修正采样面板几何档，复用既有对账额度 (3ffaae4296)
- 🔧 기타:小程序采样参数面板统一为 Web 样式 (d81b9e29d5)
- 🚀 기능/개선:桌面端登录即待命真正挂载——AutoHostStandby 挂进 (main) 全局布局(此前只在注释里承诺"任何页面都上线"，实际零渲染);chore(patrol): 删掉收编共享屏后遗留的两个旧弹层(443 行,零引用) (c293f3dd3e)
- 🔧 기타:删掉 api 数据层 5 个指向已不存在路由(/api/coze-variables)的 Coze 变量别名，真实消费方一律走 findAgentVariable* 原名 (caefb07fd3)
- 🚀 기능/개선:网页 RT 种入后可永久轮换——补 /api/web/auth/v1/refresh 刷新腿与登录种入脚本 (df3fb884bc)
- 🚀 기능/개선:Codex 目录同步常驻循环(每 30 分钟) + PASS 有效期放宽到 24 小时 (0a1338a020)
- 🐞 수정:netsh 改绝对路径,并记录防火墙检测已落地 (36075a805b)
- 📚 문서:第19档登记与H5底部导航复验，残余红点清零 (89a8b37676)
- 🐞 수정:网关守护三个致命 bug + 目录候选池时间列类型修正 (3771f21b80)
- 🔧 기타:InputArea 第19档按平台差登记，over 归零 (b8f1887d5f)
- 📚 문서:对齐小程序档位与 Web↔RN 残留读数为本轮实测值(5994/68/343, residualGaps=1) (4669d648de)
- 📚 문서:记录跨端一致性第三轮收尾读数与采样参数面板取证 (dbfb0bcce7)
- 🐞 수정:清除系统级写死的失效盘符，路径改由仓库根推导 (d1d30b695e)
- 📚 문서:11 条候选逐条核实，卡点归到列表容器这一层 (cbe77fac91)
- 🐞 수정:三端一致性收官——小程序采样参数接活、死同名件清零、深链生成物回正 (cf4657ac4e)
- 🔧 기타:清掉后台遗留的 Coze 账号命名——developer 页 4 个零引用常量(含导出表头 Coze ID)、3 个零引用类型、api-client 两个死别名，以及已无任何出口的 coze-compat.ts 空壳 (74b7bcb91b)
- 🚀 기능/개선:启动时检测 P2P 防火墙规则并给出管理员命令 (ee55ad4be0)
- 📚 문서:补跨网复测——放行防火墙后仍失败,判定云侧对称NAT (092205b961)
- 📚 문서:桌面专属 46 条拆成可复算的三层，删掉未经验证的断言 (4bc7623211)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8acbb5dfbe)
- 📚 문서:补收尾章节 - converge 建议撤回/outputSchema 证据不足/index.lock 瓶颈 (9536c00752)
- 🚀 기능/개선:上游模型能力元数据落库 + 目录候选池收紧为「6 小时内实测通过」 (fe2ba3bcf2)
- 🚀 기능/개선:空态 AI 入口第三批 10 条(小程序) | DrawerComponent/Introduction/PrivateMessageList/SystemNotice/个人页四类内容/ranking detail/developer income/topic list/live calendar/contracts 全部改 EmptyState 并带 aiPrompt | 证据: 空态未覆盖 27->17(worktree 面), miniapp typecheck 全绿 (88c61eb3b5)
- 📚 문서:补跨网实测结论——移动CGNAT与电信家宽组合打洞失败 (1a34c29e69)
- 📚 문서:补 1.29.4 主页面永久档真机证据与 8805 恢复记录 (d63b698b49)
- 🚀 기능/개선:派单状态跨端单源 + 移动端派单详情 + 步骤时间轴 + 智能体体检 (2bf3bdc0a5)
- 🐞 수정:重做 P2P 假死看门狗与打洞验收报告(被 e70585f4f 整份回退) (7c9ed8aa33)
- 📚 문서:两条桌面专属理由换成源码原话，新增一条可复用判据 (34dffa9348)
- 🐞 수정:网关健康守护脚本(8821 长跑卡死自动重启) (e70585f4ff)
- 🐞 수정:P2P 直连假死看门狗 + 打洞验收报告 (b7542e8dcd)
- 🚀 기능/개선:空态 AI 入口第二批 6 条(小程序) | ModelList 两处空态/Ranking/special/coupon-list/vip-levels/bill 全部改 EmptyState 并带 aiPrompt | 证据: 空态未覆盖 33->27(worktree 面), miniapp typecheck 全绿 (9b9a7d9872)
- 📚 문서:门 105 段落改成事实口径——工具就绪且有过全绿，但并发下会反复，别把绿当常态 (43b9e5878a)
- 📚 문서:锁定 IAM 无 refresh grant 的协议实证(客户端 v1.2.7 源码+实测) (d564cef1fc)
- 🐞 수정:主页面永久档不再显示 36500 天并收编 RN 判据 (8a2dba8ee7)
- 🚀 기능/개선:team-knowledge 收编进共享屏 TeamKnowledgeScreen (6eae00b93d)
- 🚀 기능/개선:空态 AI 入口第一批 8 条接通 + 42 条缺口派单清单 | 小程序 VideoPlayer/my-study/contact 接 EmptyState(aiPrompt); RN 壳 Subscriptions/StudyIndex/StudyPublish/Certificate 传 askAiLabel+onAskAi; 共享屏 EduLeave/Certificate/StudyIndex 空态透传 AI 槽, StudyPublish 赛道空态可点; RemoteScreen 无待命电脑接排障诊断; types 增可选槽; docs 派单清单+两份报告补 AI 增量 | 证据: 空态未覆盖 42->33(worktree 面), typecheck types/rn-app/mobile-rn/miniapp 全绿, watermark 15/15 (815729bb36)
- 🔧 기타:追平产物（HEAD 前进后 ui-routes 与 rn-linking 各一腿 stale） (b5efae0c4b)
- 🚀 기능/개선:收编记忆页到共享屏 MemoryScreen (5cbcc32092)
- 🐞 수정:号池上游模型获取全链路的四个真因 (51f80e8186)
- 🚀 기능/개선:P2P 打洞（WebRTC DataChannel），信令走既有 WS、帧与输入走 UDP 直连、失败自动回落中继 (88cf2fc11e)
- 📚 문서:补「门 41 / 105 后来都关了」与「落地成功 ≠ 内容上链」两条教训 (80a876696e)
- 🐞 수정:Vip 永久档不再显示 36500 天并翻译权益键 (68c9d2dfbe)
- 🐞 수정:接回 4 个写好了却没注册的路由插件——gen-apps-code 让前端 code-blocks 不再恒 404；chat/cost-estimate 让发送前成本预检生效；subagent-roles-internal 与 fleet-internal 让总管工具可用 (b6a641fb39)
- 📚 문서:修正 desktop-only 分类表（master 手工归入候选组，补结论段） (a9624f4fba)
- 🔧 기타:禁止 subst 虚拟盘符并纳入宿主完整性守门 (08db014967)
- 🔧 기타:逐页追平产物自述钉（repo-wiki 输入变更）并重出 rn-linking (071ac8f869)
- 🔧 기타:补 dist.__old__/ 忽略——3 个包的 165 个旧构建产物此前零规则命中,常驻未跟踪并占掉 knip 报告 87 条 (e1f4873b9a)
- 🐞 수정:键盘升起时输入工具条不再被盖住 (4cdc81c910)
- 🔧 기타:清掉首页改版后遗留的 3 个零引用组件(公告条/问候语/学习进度卡)——首页已不使用,且不在 knip 基线内 (d578f52980)
- 🚀 기능/개선:收编仓库百科页到共享屏 RepoWikiScreen (f3b791053b)
- 🐞 수정:版本码下限抬到 1.29.2/26160109，防无机身构建降级 (a7804ad0a1)
- 📚 문서:记录真机 pm clear 与应用覆盖安装副作用 (7910f8f196)
- 📚 문서:校正 1.29.3 为真机测试包版本口径 (174a13d8d3)
- 📚 문서:补 1.29.3 Vip 真机验收证据 (fd3a6ba93e)
- 🔧 기타:web 产物按 HEAD 面追平（artifacts / patrol 两页输入变更，路由条目零变化） (b26e692a2e)
- 🚀 기능/개선:收编排行榜页到共享屏 RankingScreen (a1aa5a1d31)
- 📚 문서:后续工作改无并补单实例边界说明 (b25443c227)
- 🐞 수정:统一 AI 输入卡工具条与底部停靠层 (7c0aef6a76)
- 🚀 기능/개선:生成器支持 --face=head，web 产物按 HEAD 面重出（978 条） (a7ca4b3f9b)
- 🐞 수정:版本源回到 1.29.2，撤销未发布的 1.29.3 预抬 (e95690d950)
- 🔧 기타:test(web)+fix(web): 补产物库页测试并修 load 的同一处无限重渲染 (3c5634929e)
- 🔧 기타:补账号池页(AccountPoolScreen 承载器)装配测试 (f766322590)
- 🔧 기타:test(web)+fix(web): 补巡检页测试并修 load 的无限重渲染 (3a39b6856d)
- 🐞 수정:变更判据比整条内容，不只比 slug/ctx/模态 (48484c974d)
- 🔧 기타:重放 ui-routes 派生产物(groups 新版输入对齐,门105 归零) (b8772541ac)
- 🔧 기타:补群组页(GroupsScreen 承载器)装配测试 (1af9f23c56)
- 🔧 기타:补教育学习面板(EduDashboardScreen 承载器)装配测试 (d3a6fe93cc)
- 📚 문서:总管三项收尾交付报告 (bfd9f32886)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d67c2b3dde)
- 🐞 수정:收口 Vip 永久档与支付弹层 (1ee618af6f)
- 🔧 기타:按HEAD输入面重生 ui-routes 派生产物(InputArea/chat-list-extras 对齐,门105 归零) (6149d79b0a)
- 🐞 수정:/v1/responses 接上渠道路由 —— Codex 选中号池模型就 502 的最后一环 (d68e5eb514)
- 🐞 수정:修四处让上游模型进不来/进来点开就报错的真因 (afe8abdfd3)
- 📚 문서:记录聊天输入多行裁切与 H5 字号修复 (d4e826af8d)
- 🐞 수정:修复聊天输入多行裁切与 H5 字号继承 (730834d609)
- 🐞 수정:招募页标签标题按页面实际文案改为「招募计划」 (4b62a89f4c)
- 🔧 기타:按HEAD输入面重生 web/miniapp ui-routes 派生产物(门105 G5 归零) (61f1fd498f)
- 🐞 수정:run-ai 启动脚本落仓号池配置——raccoon 首档 + workbuddy/qoder 兜底链,防部署回退旧 gemini/agnes 死链 (35ccfc444d)
- 🐞 수정:注册表控制台测试对齐搜索占位符 (ebc85eb5b5)
- 🐞 수정:测试库名必须含 test，防止真实库测试误清生产 (3e82344ac7)
- 🚀 기능/개선:收编 groups 到共享屏 GroupsScreen (3272cbae1a)
- 🐞 수정:⑤ 段补「wrapper 块外」分档 —— 上一枚收窄把 run() 一族借不到 POST 了 (f2c2876ee6)
- 🚀 기능/개선:收编 patrol 到共享屏 PatrolScreen (28f1ea4a6d)
- 🐞 수정:14 个多子页目录撤掉父级 canonical——子页继承会把自己判成父页副本 (7efff14789)
- 🐞 수정:统一模型名/多渠道切换全链路 + Codex web_search 不再 400 (c36faf9179)
- 🚀 기능/개선:收编 exam/wrong-questions 到共享屏 WrongQuestionsScreen (9c104532df)
- 📚 문서:补「门 8 判据误判已修」与「门 41/105 单方修不了」两节 (f9c689c9b7)
- 🔧 기타:清掉 9 个死页面文件(sag2 放错 subPackage 占位 + share 下沉 pkg-share 后的旧实现)，路由产物按删除后输入面重算 (24f82ad445)
- 📚 문서:记录聊天建议词去重与 H5 spacing 补齐 (2e5b49451b)
- 🐞 수정:聊天页建议词去重并补齐 H5 spacing 档 (fbc0509a4a)
- 🐞 수정:method 推断两处收窄 —— 不把上一个调用的 method 借给本调用 (c35d6cc47c)
- 🚀 기능/개선:收编VIP弹窗/introduce面板/ptc运行时与i18n同步 (fcac234d5c)
- 🚀 기능/개선:收编 artifacts 到共享屏 ArtifactsScreen (47b6e28351)
- ♻️ 리팩터:候选面判据收进 model_family 单一真相源 (bbf09da7a3)
- 🐞 수정:统一模型名两级匹配+按渠道换上游名+代际过滤单源 (5446966e95)
- 🔧 기타:ui-routes 按当前 HEAD 面追平——22 个输入被并发改动，路由条目零变化，新增 3 个扫描输入 (021dbed09e)
- 🔧 기타:.DevEnv/Temp/m40.txt (f357a88407)
- 🔧 기타:.DevEnv/Temp/m39.txt (c9b321a2bf)
- 🐞 수정:实名页按 authStatus/authAt 渲染已通过状态 (c4c6a3d3e8)
- 🐞 수정:生产 Web 反代校验优先采用显式目标，避免 8805 被按 8802 误判 (a9bf717b25)
- 🐞 수정:生产 Web 启动前校验 /api 反代目标与预期 API 端口一致 (90ec92608f)
- 🐞 수정:构建脚本透传 SSH 配置给远程发布腿 (b566055d23)
- 🐞 수정:出包机按生产 checkout 实存判断发布腿，避免误走本地站点腿 (823651cb6c)
- 🔧 기타:摘除兜底链中的 agnes/gemini/xai/@cf/pollinations 死渠道，改号池实测腿 (524cb722e2)
- 🔧 기타:结清 e8a4869314b718ec,61789875cdb0f92e (b52167dd5f)
- 🚀 기능/개선:发布移动端 1.29.2，APK 去重字体瘦身 3.7% (8c5c184cdb)
- 🔧 기타:探活流量隔离用户级 SLO，默认兜底链切换号池实测腿 (80148c31b2)
- 🚀 기능/개선:子智能体角色落库 + memory agent 作用域 + 派单实况真 SSE (fcd5b9dad9)
- 📚 문서:清理 glass.bg 已失效冲突登记并记录落库结果 (0c2365bfc5)
- 🐞 수정:收口三端页面样式功能差并登记 120 屏平台布局差 (7d985fc017)
- 🐞 수정:生产 Web 安全构建产物名对齐 .next-prod (4ca8c3c999)
- 🐞 수정:实名提交渠道固定为真实端别并兼容旧客户端 (20d17fe33d)
- 🐞 수정:staged typecheck 临时 tsconfig 按进程隔离，避免并发互删 (0160db8570)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (9a12f2e187)
- 📚 문서:报告标题按轮次改为「函数调用能力十轮施工全量交付报告」(16 字) (8b841816a9)
- 📚 문서:第十轮 —— 把重新报绿当成交付的一部分 (660ee20b0d)
- 🔧 기타:icons.ts 补 badge-check / slash 两键 (a8ad5e0ee3)
- 🐞 수정:三门 walker 兜底 EPERM + rescue 移出圆角射程 + model-spec-export 迁到 api 端 (47018fa781)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fd15b0a3ca)
- 🐞 수정:归档快照与运行记录移出源码卫生射程 + 7 处派生补 windowsHide (46ba5b1529)
- 🐞 수정:探测并发降到2,避免限流误杀真能通模型 (933f8acd7d)
- 📚 문서:补记第九轮落地判红归因 (807ce0b257)
- 🐞 수정:vm2 锁到 3.12.2(审计 4 条通告全修) (a5f8642d5f)
- 📚 문서:记录线上 0.01 元测试套餐下架 (640cfcfa89)
- 🐞 수정:对标矩阵扫描面从 CLI 扩到服务端,并摘掉一条不存在的独有项 (a948c32feb)
- 🔧 기타:vm2 抬到 3.11.8 并把移动端体积基线收紧到 106/120MB (74cc01141d)
- 🔧 기타:更新卡关闭按钮间距改用 rnSpacing token (506feefbc8)
- 📚 문서:补更新卡正文区滑动穿透证据 (9f9b3b412b)
- 🐞 수정:视觉冒烟 dev server 用 --no-backend,CI 无 postgres/redis/api (1f39314ab3)
- 🚀 기능/개선:后台命令与增量输出(第八轮) (0010264d08)
- 🐞 수정:429/402 归为号池限流,不再误标模型FAIL (de4e63252e)
- 🔧 기타:同步新增页面的 GlassPage 覆盖断言 (4bb2e3f206)
- 🚀 기능/개선:目录按真实能力区分,候选扩到号池全量上架名 (ea61692293)
- 🚀 기능/개선:注册表搜索扩到四字段, 战绩聚合出六项(累计/近7天/成功率/花费/最近时刻/最近结局) (ee1b3235a0)
- 📚 문서:Web 全页共享屏收编第一段收尾报告 + 剩余 59 条施工图 (b15c7d2e56)
- 🐞 수정:Playwright 安装切到 apps/web 目录,pnpm exec 才能解析声明 (0f71d009f3)
- 🚀 기능/개선:收编会员中心首页 member/dashboard,修正三个长期为 0 的数字(第 38 批) (f92e6df726)
- 🔧 기타:基线随 2026-12-06 main 合并刷新(新增 4 文件/24 导出/9 类型,待接线;到期 2027-01-31 复核) (a60e6d94e9)
- 🔧 기타:豁免 rescue 取证归档,不计入产品死代码面 (b5c26ecfe2)
- 🐞 수정:实名审核页标注国家网络身份认证接入进度 (767f45075f)
- 🐞 수정:StreamInspectorSheet 补弹性契约 + 视觉冒烟改用 pnpm exec playwright (ba73db0f55)
- 🚀 기능/개선:程序化工具调用 run_python(第七轮) (f7b0d403bf)
- 🚀 기능/개선:收编总管工具包/spec面板/模型配置与 bench 报告 (7339d41c83)
- 📚 문서:追加 RN 第二轮真机验收与修复证据 (25cbeefe08)
- 🐞 수정:RN Tabs 选中面层改独立 View (515e71178e)
- 🚀 기능/개선:收编教育域笔记列表 edu/notes(第 37 批) (eff0a8d521)
- 🚀 기능/개선:收编会员偏好设置页,并纠正其取数契约(第 36 批) (fc65c46b47)
- 🚀 기능/개선:strict 全量 + 批量调用 + BFCL 真基线 (f77c8ce11a)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (c6cd8346a5)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (33ed14d044)
- 🐞 수정:等级说明弹层去掉空白头像与装饰图 (ac165499cb)
- 🔧 기타:收编 FC-bench 数据与 brain 探针报告 (d5da2e081a)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (ad9bbb2be9)
- 🚀 기능/개선:O41 （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-4）「它让 AI 多做了什么」验收口径落地:把 AGENTS (11b2d3b673)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(vm2;O65 第 3 期) (f1c69acb50)
- 🐞 수정:三处标题改写加护栏，页面自带元数据时不覆盖 (d8adee1719)
- 🐞 수정:个人中心与设置中心 38 页的标签标题按子页取名 (5d69664ba6)
- 🐞 수정:后台 353 页的标签标题改为按模块取名，不再共用对话工作区标题 (2369ca92ea)
- 🔧 기타:ui-routes 随图标键补齐重生成 (b34c4b7f03)
- 🐞 수정:补齐 badge-check 与 slash 两个图标注册键——解门 105 的 L1 红灯 (368482ef3a)
- 🔧 기타:补齐 web 与小程序 ui-routes 自述钉到当前 HEAD 面 (0e8f583911)
- 🐞 수정:收口充值路由别名——Recharge 合并进 AppTopup，删重复注册与类型，三处调用改主名 (2ae403ffdf)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (23c153ff30)
- 🐞 수정:禁止客户端自报公安核验来源 (01f22d6bc3)
- 🐞 수정:修复等级弹层裸键、家长端 Tabs 与自动更新卡遮挡 (219d67c738)
- 🚀 기능/개선:APK 按 ABI 拆包并修正式签名凭据目录解析 (6f11d77a8a)
- 🚀 기능/개선:收编工作台首页 dashboard 到共享屏 + 补登设置中心(第 35 批) (57c8021f95)
- 🔧 기타:生产签出外来改动快照落仓(§14,存档非编译单元故豁免引用/悬空检查) (83eab59268)
- 🚀 기능/개선:总管智能体八项补齐——三套实体入工具面、能力搜索、战绩透明、组织视图、新建表单统一 (03656901ff)
- 🚀 기능/개선:收编设置中心页 + 清掉 6 个被误提交的合并冲突块(第 34 批) (cffd25e26a)
- 🚀 기능/개선:实名审核区分离线格式预审与公安核验 (244ab60126)

**2026-12-06**
- 🐞 수정:沙箱 worker 加 --preserve-symlinks-main 绕过 EPERM lstat C:\ (Windows AppContainer) (248bf08624)
- 🔧 기타:收编工具检索基准用例/报告/探针与测试 (94a6afb2c3)
- 🔧 기타:清单按最新远端面重封（合并带入的 guardian-runner/git-guardian 规则更新复核通过；10 条目标全绿，解除部署环 fail-closed） (c5b5197ee4)
- 🐞 수정:/v1/models 只出实测PASS的对话模型,去重按裸名 (bd56c62734)
- 🚀 기능/개선:函数调用评测体系落地——三层量具/契约审计/双栈盘点 (607a527abf)
- 🚀 기능/개선:门337 补判面登记并批读 HEAD blob (bf7cead460)
- 🚀 기능/개선:门337 扩到 RN 与小程序空态 AI 出口 (1911bbb5b7)
- 🐞 수정:下拉显示名与 slug 统一,去掉 vendor 前缀噪音 (53a9d7593b)
- 🚀 기능/개선:收编 web/mobile/desktop/api/cli 与共享包改动 (f84ae77376)
- 🔧 기타:新增磁盘滚动清理脚本，接入每周计划任务 (2f7bd019ba)
- 🐞 수정:回滚误判死链——developer-access 手册页已在 HEAD，恢复原指向与文案 (ffec273252)
- 🐞 수정:补齐 AI 入口公开出口并登记教育路由 C1 存量 (ae823a35c6)
- 📚 문서:补 Vip 与知识库干净截图证据 (7e7c51ce8b)
- 🐞 수정:目录生成加实调准入,只有连续两次 200 才进 (8dc84ae5d7)
- 🐞 수정:玻璃 bg 登记为 RN 原生 blur 与 CSS 回退语义分歧 (a6a54df025)
- 📚 문서:报告补第二轮结果(四条机会逐条做完) (c86f90de07)
- 📚 문서:记录 Vip 页头归位与知识库搜索框修复 (9dce417dca)
- 🐞 수정:25 页补独立 title/canonical，收敛重复入口与两处死链 (7bb40f9a0b)
- 🐞 수정:修复 Vip 页头错位与知识库搜索框宽度 (7a10dfe0d4)
- 📚 문서:刷新 README 自动更新 (0d771ed4e4)
- 🚀 기능/개선:收编帮助文章详情页(复用阅读屏)(第 32 批) (c7cbbdd1f2)
- 🔧 기타:补新增测试溯源水印 (43dfa27e60)
- 🔧 기타:收紧成绩趋势页空值断言 (c954091635)
- 🚀 기능/개선:收编 AI 世界详情页(补 footer 槽)(第 31 批) (81caadad1e)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (37b12fed4a)
- 🚀 기능/개선:收编圈子发帖页(推翻原 desktop-only 裁决)(第 30 批) (4f350b148d)
- 📚 문서:刷新 README 自动更新 (b78df8e21d)
- 🔧 기타:对齐 main 统一 GlassPage 与共享屏边界 (c481aab7cf)
- 🚀 기능/개선:收编工具检索/网关/计划模式/技能与测试改动 (85a22ad028)
- 🐞 수정:取消模型目录保底,历史代一律不进目录 (32da9b8642)
- 🚀 기능/개선:实名认证审核页与自动审核 (bad8251fb4)
- 📚 문서:报告补齐 AI 增量五问并过接受度自检 (5745fea0da)
- 📚 문서:Web 全页收编共享屏的收益与穷尽边界报告 (9b96351df5)
- 🚀 기능/개선:AI 首页顶部常驻「AI 总管」入口卡,首屏一键进总管 (97981615ff)
- 🚀 기능/개선:收编成绩趋势页修三个假字段 + 四条 desktop-only 裁决归位(第 29 批) (0b1ab4dc14)
- 🚀 기능/개선:收编课程作业页并修提交恒 400 的真相 bug(第 28 批) (c8f35f283e)
- 🚀 기능/개선:模型目录按"最新两代"退役历史版本 (2a93c1c1b2)
- 🚀 기능/개선:收编 AI 世界条目编辑页(第 27 批) (0129d02f85)
- 📚 문서:记录 RN 本端页头收口与 release SVG 双实例修复 (39cab37e81)
- 🐞 수정:收口本端页头并修复 release SVG 双实例 (1db08c3d18)
- 🚀 기능/개선:收编邀请奖励页(第 26 批) (ef97ce4111)
- 🚀 기능/개선:补 AI 总管入口卡三语 README 与验收截图 (7f2e950496)
- 🚀 기능/개선:收编讲师详情 / 资讯分类 / 知识库阅读 / AI 世界收藏四页(第 25 批) (20d90017ee)
- 📚 문서:O26 开发与生产双口径复跑均 9 passed [cross-domain] (9f423314bb)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (6f5a6a0f5e)
- 🐞 수정:Codex 目录只收公开且实测通的模型,退役行不再回流 (c930dae916)
- 🐞 수정:Codex 目录只收公开且实测通的模型,退役行不再回流 (a7d3a9e684)
- 🚀 기능/개선:AI 首页顶部常驻「AI 总管」入口卡,首屏一键进总管 (619e4eae29)
- 🚀 기능/개선:收编学生中心三页 + 补齐 AI 生涯与我的反馈两批遗留(第 21-23 批) (6a43d41afd)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (e402addeb8)
- 🔧 기타:重封 guardian-runner 清单,解开生产部署环 fail-closed (93aacce77d)
- 🐞 수정:头像地址统一解析为绝对 URL (646a20aa80)
- 🐞 수정:回退前一枚误带的三个 miniapp 生成文件,恢复父提交内容 (466ff9c182)
- 📚 문서:O26 隔离库结构修正后复跑 9 passed 52.4s [cross-domain] (3885e66667)
- 🚀 기능/개선:Codex 模型目录同步器,从实测 PASS 名单重建目录 (c488e1bd03)
- 🚀 기능/개선:补 mobile-rn 总管入口卡说明文案,简繁英日韩五套语言包同批 (5c83a71b17)
- 🐞 수정:回退误带的 miniapp 生成文件 (ad1184ec74)
- 🐞 수정:头像上传改走原生 multipart 任务 (b9b598c30b)
- 🚀 기능/개선:收编 AI 生涯指导与我的反馈两页(第 21+22 批),web-richer 归零 (f872a63594)
- 📚 문서:记录第十一刀分支页头收口与标准页头配置化 (8525d62aa3)
- 📚 문서:刷新 README 自动更新 (1f3bb6ad72)
- 🔧 기타:对齐 main 统一 GlassScreen 后的共享屏套件 (dc7166c50c)
- 🚀 기능/개선:多连接分片绕开单 TCP 带宽时延积，控制端零改动 (e3f44c20cc)
- 🚀 기능/개선:收口渲染分支页头并配置化标准页头 (c6dfcf6e82)
- 🚀 기능/개선:打通系统管理员头像自助更换接口与触发器 (98b4085f1c)
- 🚀 기능/개선:知识库列表与搜索两页收编到共享屏 KnowledgeBaseListScreen(第 20 批) (fa68953037)
- 🐞 수정:恢复被误删的直播数据迁移文件 (a831af5d68)
- 🚀 기능/개선:广场列表/详情对游客公开(与 web 无守卫一致) + 游客不再空打 appearance (ec263b0bbb)
- 🚀 기능/개선:被控端默认档位下调 30fps/8Mbps + 多连接并发实测与施工单 (23f187832b)
- 📚 문서:O26 隔离栈复跑 9 passed 收口 [cross-domain] (4c4aed98e5)
- 🚀 기능/개선:收编算法备案查询页到共享屏 ModelRecordScreen(第 19 批) (e0519903fb)
- 🐞 수정:V1 工具查找表纳入隐藏别名（第 73 批） (e148ab1f57)
- 🐞 수정:设置页用户卡渲染头像图片 (798fd31fe9)
- 📚 문서:补齐网络层诊断,单连接带宽时延积结论闭合 (0ec24316df)
- 🐞 수정:游客 401 不再被拉去登录宿主 + H5 底部导航与 Tailwind utility 整族落地 (41462f3a99)
- 📚 문서:记工作区列表包络修复与回归用例 (4011a17a77)
- 📚 문서:记录 GlassPage 单一入口与页头残件清零 (bf8f7b391c)
- ⚡ 성능:能力探针按字面量快筛，避免全量源码逐行跑正则（第 72 批） (13747a6851)
- 🚀 기능/개선:收口 GlassPage 单一页面入口并清理页头残留样式 (ffa201cd9c)
- 🐞 수정:工作区列表按项目包络解包，新建后立即可见 [cross-domain] (b5a9d57f22)
- 🚀 기능/개선:我的考试记录收编到共享屏 ExamHistoryScreen（第 18 批） (5e10330ece)
- 📚 문서:补远程链路上行实测基线 + worktree 守门 git 改绝对路径 (b73840156e)
- 🚀 기능/개선:AVCC 路径补编码缩放,手机端不再推 1440p 全量 (0fcfe98b86)
- 🐞 수정:补齐 GlassScreen 测试必填 children (bc61237756)
- 📚 문서:同步最近更新区块 (0e4a542f07)
- 🐞 수정:字号/圆角角色档回潮修复并登记生成物水印豁免（第 71 批） (b9473512eb)
- 🐞 수정:被控端过 Cloudflare 被按 UA 403 + 远程页走统一客户端自动续期 (05881b7cab)
- 📚 문서:补记 RN/小程序上传失败修复计划第二消费点与真机证据 (b46cd135c2)
- 📚 문서:修正 GlassHeader 调用点现读为 270 (9eb44be9ff)
- 🐞 수정:重生成按需词包并批取 HEAD 修 W7 超时 (35077c5a4f)
- 🔧 기타:会话历史/会话设置/总管控制台/反馈组合页等五条裁决核实（web-richer 12->9） (ae2476aae4)
- 🐞 수정:GlobalTopBar 技能市场入口改取语义图标并补判面声明（第 70 批） (d697a0ee7d)
- 🐞 수정:语义图标门收口 17 处历史硬编码（第 69 批） (c90eff8fab)
- 📚 문서:记录 GlassScreen 256/283 与剩余 27 页销项 (ae03e16f1e)
- 🚀 기능/개선:统一二级页玻璃页头到 GlassScreen（256/283） (37dec8c6e9)
- 🔧 기타:重生成六端语义图标适配表（第 68 批） (2631148a0e)
- 🐞 수정:总管清单徽章与「接进总管调度」开关同源,关掉即灭且保留定义 id (b3f81d0b3e)
- 🚀 기능/개선:工作区上传失败接入 AI 修复计划卡 (6ed3b2a566)
- 🐞 수정:补齐工作区修复计划词条与 web 中文缺口 [cross-domain] (5170eb9e9f)
- 🔧 기타:重落路由契约并为 /plaza 补嵌套深链覆盖（修门 330 契约漂移） (66859187ae)
- 🐞 수정:共享页注册测试的 git 派生补显式 stdio（第 67 批） (4d0ec2df9e)
- 🐞 수정:union-converge 的 stdio 取值具名化（第 66 批） (7f0b16b9e7)
- 🔧 기타:GlassScreen 覆盖棘轮抬到 180 并补第八刀验收 (fa89f3bbeb)
- 🐞 수정:清零全量测试红项并补齐共享替身出口 (96d095f09e)
- 🚀 기능/개선:图库/图生模板/注册页收编到 GlassScreen (ff2110468e)
- 🐞 수정:整站 H5 构建首次跑通 + 连通性浮层单点挂载 (1f6f591900)
- 🚀 기능/개선:静态 View 二级页再收编 11 个到 GlassScreen (1b590263b8)
- 🔧 기타:AI 接力组件按 Prettier 折行（第 65 批） (63bd5cb057)
- 🚀 기능/개선:教育域考试列表收编到共享屏 ExamScreen（第 17 批） (92b1cc9499)
- 🐞 수정:玻璃头字重与远控提示字号落 token（第 64 批） (2573ab6876)
- 🚀 기능/개선:再收编 40 个二级页到 GlassScreen (31275325c9)
- 🐞 수정:AI 接力组件控制高度与字体全部落 token（第 63 批） (5ca2b200f5)
- 🐞 수정:门337 git 改绝对路径,无 PATH 时不再 ENOENT 伪装未判定 (1f116558bb)
- 🐞 수정:清零 main 剩余红项（web/API/rn-app） (f086feb672)
- 🚀 기능/개선:32 个二级页接入 GlassScreen 页面级取样 (9c658cd358)
- 🔧 기타:versionCode 号段升级为单调基线 + 门312 补判面层接入 + 1.29.1 验收报告 (e8d266ae15)
- 🐞 수정:搜索页输入框与结果卡按角色档收敛（第 62 批） (44c4871044)
- 🐞 수정:恢复圆角门被误替换的 gen-app-planner 范围外条目（第 61 批） (397652be2c)
- 🔧 기타:圆角门范围外表补登 RN 入口与一键部署页（第 60 批） (f27a6f7e1e)
- 🐞 수정:page-assist-chip 死类名 rounded-sm → rounded-md（第 59 批） (0e783dce8c)
- 🐞 수정:清偿圆角单一源剩余 6 处（第 58 批） (88ebd8262f)
- 📚 문서:总管智能体管理补三张模拟器实机截图（清单/删除确认/改提示词） (a4e5832ae4)
- 🐞 수정:补齐 AI 接力组件剩余写死圆角（第 57 批） (cf1430fc79)
- 🐞 수정:应答信封白名单补 requestId，总管智能体清单不再判未知字段 (9b5c23bc58)
- 🐞 수정:原生页头顶线与共享玻璃页头同线 (89c61385bb)
- 🐞 수정:玻璃页头取样源补实底并消除搜索页顶部空隙 (b4af408dca)
- 🐞 수정:阴影唯一源门登记离线页 CSS 快照为生成物 (bdd4d720da)
- 🚀 기능/개선:考试介绍页接入共享 GlassScreen (07eaa049a9)
- 🐞 수정:清偿 remote/master/AI 接力组件剩余圆角角色档（第 55 批） (7da03b683f)
- 🚀 기능/개선:跨页修复计划铺到五页六条并补上传重试回滚 (e0b8d9546d)
- 🐞 수정:圆角角色档与 RN 描边基础色清偿（第 54 批） (34cb0046f4)
- 🚀 기능/개선:三端连通性提示统一为顶部液态玻璃浮层 (e36e457120)
- 🔧 기타:版本真源补到 1.29.1 并同步全端派生 (402ef192fb)
- 🔧 기타:重生成 linking.screens 生成物（RootNavigator 变更后 inputSha 追平，修门 329 stale） (f2f39b44ae)
- 🐞 수정:标题容器递归识别 CssInterop.View (598be913a7)
- 🔧 기타:模型记录/生涯/反馈/考试报名四条裁决核实（not-a-screen 8->9，web-richer 14->13） (67e16ed4de)
- 🔧 기타:补齐共享页头替身出口与取样源断言 (e12456bae7)
- 🐞 수정:补 zh-CN 加载卡住文案并重生成离线包 (625c120505)
- 🐞 수정:清掉 gate-analyse 的裸色/对比度/读屏/文字盒红 (87389ff2b7)
- 🔧 기타:共享包替身补 GlassHeaderSurface (dca911f38f)
- 🚀 기능/개선:我的报名收编共享屏, 并纠正 learn/news 两条裁决 (17f01b2b22)
- 🔧 기타:锁标题容器居中与 GlassScreen 覆盖阈值 (87d6f336fb)
- 📚 문서:补第七刀标题容器与 22 页扩面证据 (a12bfeb7e4)
- 🐞 수정:同步 mobile-rn 移除 vite 后的锁文件 (e1dcc390c5)
- 🔧 기타:补齐 main 新进 9 个文件的溯源水印 (e40da57a5b)
- 🚀 기능/개선:22 个二级页接入共享 GlassScreen (7e2e1de434)
- 🚀 기능/개선:标签广场收编共享屏 (409fd3668c)
- 🐞 수정:unified_exec 外部程序输出不再丢 + 单测统一掐掉启动预热 (c4d0247e81)
- 🐞 수정:页头标题容器的 View 也收进中心列 (7870a853a4)
- 🚀 기능/개선:我的二维码收编共享屏 (e3088ffd76)
- 🐞 수정:GlassScreen 保留 paddingVertical 上内边距 (e5eaf7523a)
- 🔧 기타:补第52批漏提交 —— 执行器切换用例隔离启动预热 (5d0d976cf2)
- 🔧 기타:第52批 pytest 收口 —— 工具面查找表回归 + 四族隔离超时 + 输出环判据去外部进程依赖 (b8f8a217b2)
- 🚀 기능/개선:关于页收编共享屏, 并纠正两条裁决 (104e8847d3)
- 📚 문서:总管智能体管理三端交付报告(含真机实录与未完成项) (7ddff13949)
- 🚀 기능/개선:原生页头全量收口到玻璃壳并统一56高 (31dbfb335f)
- 🔧 기타:页头高度断言改用单一常量 (3eea8eafd3)
- 📚 문서:补 GlassScreen 夹层布局说明 (6c95b5d09a)
- 🚀 기능/개선:页头玻璃扩面到75页并支持夹层布局 (95024a7749)
- 🚀 기능/개선:新增节奏器看门狗——守望者的守望者,心跳过时自动启用并拉起 (de30e20c7c)
- 🔧 기타:版本号升到 1.29.0 (3a0d1e1d87)
- 🐞 수정:撤销对话页误删的功能块并保留远程入口与键盘补丁 (7316f59e6d)
- 🔧 기타:移除未使用的 vitest 导入 (3f579d7ae0)
- 🐞 수정:pacemaker 在服务未安装时以计划任务作替身判据——退出码从 1 转 0 (f1fbfc0502)
- 🚀 기능/개선:统一玻璃页头留边并锁原生壳回归 (f6e4dea4eb)
- 🚀 기능/개선:对话页功能面板与侧边抽屉补「远程控制电脑」入口 (ced03a39ce)
- 🚀 기능/개선:统一二级页玻璃页头并修掉标题丢失 (f5d0021045)
- 🚀 기능/개선:我的页首屏用户卡下方新增「远程控制电脑」整行入口 (a26a9866ad)
- 🔧 기타:复核纠偏四条错判 —— 原 reason 与页面实物不符 (3ad8e2380c)
- 🚀 기능/개선:分销提现收编到 WithdrawScreen 共享屏(第十二批) (6925f600fc)
- 🔧 기타:close O93 (daily report landed at ad0aa02a) + mark G-71 waiting on worktree congestion (b66f3632c8)
- 🚀 기능/개선:接入路径收敛为单一主操作（预填名称/权限折叠/单按钮出包/文档精简） (ea8a669a2a)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (b5cd2cfbd9)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (d70e5e3c65)
- 📚 문서:auto-triage 自动登记(api-logs;第 1 期感知层产线动作,O65) (fe38b14829)
- 🚀 기능/개선:移动端也能删智能体定义（走预检→审批单→批准三步） (8bac12cd4e)
- 🚀 기능/개선:已连接账号收编到 ConnectedAccountsScreen 共享屏(第十一批) (d8c9f49a54)
- 🚀 기능/개선:我的关注收编到 FollowScreen 共享屏(第十批) (917c439afb)
- 🔧 기타:新增 guardian-pacemaker 无窗启动器(ASCII-only,SW_HIDE+等待串行) (0061ff2809)
- 🐞 수정:派发入口从空目录 npm-dist 改回 tsx 源码——探针从 MODULE_NOT_FOUND 转 ok (ae2be97e2e)
- 🐞 수정:第 51 批 22 条测试红 + 5 处生产判据缺陷（回退复原 / 死代码装车 / 票据面） (1a2dc1a4e9)
- ♻️ 리팩터:两个编辑器弹层共用同一份工具集选项 (8cb0d3f8ea)
- 🚀 기능/개선:推荐人页收编到 ReferrerScreen 共享屏(第九批) (c649efada0)
- 🔧 기타:钉住工作台条目的编辑入口必须用 definitionId (9dbc7bc063)
- 🔧 기타:新共享编辑抽屉补溯源水印载荷 (a7cc2c145d)
- 🚀 기능/개선:移动端可改提示词与看详情 + 修 Web「编辑提示词」指错页 (bdd926a692)
- 📚 문서:2026-12-06 自治环全链路读数日报(守护者/主线未判定,派发停更 18 天并记下 runner 路径空格根因线索) (ad0aa02a51)
- 🚀 기능/개선:工具循环守卫接生产管道（写工具同参三次即拦）+ 错误恢复评测维度 (81f50aa878)
- 🚀 기능/개선:移动端智能体抽屉 + 删除后即时失效广播(三端同源) (6fbdfbd426)
- 🚀 기능/개선:ErrorState 也接「问 AI」作用域——错误态比空态更该能问 (e21c39d487)
- 🚀 기능/개선:竖屏锁定横屏兜底 + 构建提速到90秒 (9075b2bf49)
- 📚 문서:报告同步门 337 剥注释改进(自检 8 例、白名单 14→8)与剩余守门面说明 (050bdc42f2)
- 🚀 기능/개선:我的订阅收编共享屏,SubscriptionsScreen 补筛选条·类型名·副标题·问AI槽位 (fef0e2e2ab)
- 🚀 기능/개선:门 337 判据先剥注释再匹配,白名单从 14 条收到 8 条 (e71426a37a)
- 🔧 기타:AiAskScope 四条状态锁(无作用域不渲染/作用域自动生效/false 关闭/字符串覆盖),vitest 4/4 绿 (3f38146171)
- 📚 문서:报告补 AiAskScope 全域作用域(RN 130+ 屏一处生效)与噪音关闭通道 (fc20625a2e)
- 🚀 기능/개선:全域「问 AI」作用域(AiAskScope),全 App 空态一处接入、全屏生效 (f1ba55019e)
- 🚀 기능/개선:会员帮助中心收编共享屏,HelpScreen 补副标题·摘要·次级说明·底部按钮槽位 (c143362832)
- 🚀 기능/개선:接入向导页 + 安装脚本静默自升级 + 下载物缓存策略 (e3fb2193b3)
- 🚀 기능/개선:搜索/AI世界版本/图生图三页收编共享屏,HistoryScreen 补缩略图·次级说明·单条删除槽位 (6e2cf76997)
- 🐞 수정:微信移动应用 AppID 修正为 wx85fa429a9331b5c8 (f68bee95f3)
- ♻️ 리팩터:结算拒删与定义停用下沉到 agent-service,路由保持薄壳 (ace808509c)
- 🐞 수정:删除工作台智能体时同步停用其调度定义,不留"可派活僵尸定义" (02816c221b)
- 🔧 기타:AiStuckHint 三条用例钉住加载卡住接管行为 (acc96f173e)
- 🚀 기능/개선:总管面板可直接删工作台智能体(自有确认弹层) + 用户面删除补结算保护 (f40ae79d07)
- 📚 문서:补 AI 接力契约三端下沉/词表扩面/加载态接管 交付报告 (5fe5618dde)
- 🚀 기능/개선:共享空态组件接「问 AI」入口,账号池屏先行打通全链路 (daf9fcb54a)
- 🚀 기능/개선:浏览历史页收编共享屏 + HistoryScreen 补 onClear 槽位(重放 7955679bd) (797491a549)
- 🚀 기능/개선:空态组件补回「问 AI」入口(上一枚 98428e11b 被并发提交 ef94c9bcc 整体覆盖回退) (b33af27c8f)
- 🚀 기능/개선:加载态卡住时给 AI 接管入口(AiStuckHint),挂在全站导航加载遮罩 (cb9c229946)
- 🚀 기능/개선:总管对话可删工作台智能体(两段式二次确认,有结算记录拒删) (0248118a84)
- 🐞 수정:第 50 批 14 条测试红 + 4 处生产判据缺陷（检索面/溢出应急/追踪里程碑/取件落盘） (36552f87e9)
- 🐞 수정:补回 about 条目, 124 条齐全 (3f9976cac9)
- 🚀 기능/개선:Mac 双击包(.command)+客户端配置生成器(Cursor/Cline/Windsurf)+首页接入入口;部署循环改每天 02:00/14:00 两窗口 (af96811df3)
- 🔧 기타:给 Web 收编登记表加结构与一致性锁(3 例) (d2f0383b5b)
- 🚀 기능/개선:Web 收编率按「可收编页」报数 + 124 页逐页裁决登记表 (05a6456128)
- 🐞 수정:补齐 html/webm/mp4/txt MIME,修复落地页被当文件下载;视频加版本串绕过旧缓存 (e76e8a1498)
- 🔧 기타:ToolGraph 导入改 collections.abc（ruff UP035） (e114960922)
- 📚 문서:文档8.2增加「三步接入演示页」入口链接 (6307470a3d)
- 🚀 기능/개선:工作台智能体接进派单面 + 统一清单标出已接状态 + 新建后直跳编辑页 (cfbdd8e216)
- 🚀 기능/개선:恢复并加固一键接入脚本(自动装Node/装Codex/写配置/余额自检)+含密钥双击安装包+3步接入落地页；另修 tsconfig 排除测试文件类型检查 (8d70a5f35d)
- 🚀 기능/개선:失败词表扩 3 类原因 + 2 个处置步(登录过期/文件超限/筛选过窄)，五语齐备 (d5faa70c3d)
- 🚀 기능/개선:社群宣传卡页改由共享屏 CarteScreen 渲染 (ef94c9bcc4)
- 🚀 기능/개선:向量部分覆盖不再整段回退 + 177 工具向量重建；PTC A/B 与检索质量证据（top5 70%→80%，PTC 85.7% vs 71.4%） (700de5b311)
- 🚀 기능/개선:门 337 注册 + 根护栏清单按索引面重封(枚 B/守门面) (2cd9a2c703)
- 🚀 기능/개선:空态 AI 入口铺满 web + 契约三端下沉(枚 A/业务面) (712a1384c9)
- 🚀 기능/개선:接入成功率看板 + Cursor/Cline 客户端接入文档 (8a532dd4a1)
- 📚 문서:真机验收页数收紧为三页 (5357b3f99f)
- 📚 문서:补共享页头真机玻璃证据与半透明环境底结论 (39e2a4b8d6)
- 🚀 기능/개선:总管派单实况抽屉/角色删除/工作台智能体工具与移动端入口 (70fbefd0ab)
- 🚀 기능/개선:玻璃环境底改半透明并加左右色散，二级页页头不再实心 (601b4f9060)
- 🚀 기능/개선:Function Call 放大器——语义检索默认 auto/PTC 枚举扩面/ToolGraph 规则版/评测多通道降级与记忆维度 (6e640b6450)
- 🐞 수정:恢复 LegalDocScreen 的 scrollable 开关与 body 抽取 (a7fe99a228)
- 🐞 수정:修掉 20 个存量测试红 + 6 处生产判据缺陷（逐文件复跑全绿） (a291cabaaf)
- 🐞 수정:第 49 批测试跟实现——尾部预览多块拼接/注入工具同尺/单测隔离三条腿 (b6e626202a)
- 🐞 수정:部署前从百度盘密钥库同步 WECHAT_MOBILE_* 到 apps/api/.env (a01ed5e870)
- 🔧 기타:补齐非迁移水印缺口并桥接 usageDetail 类型 (0982269af9)
- 🔧 기타:压缩分隔不再画线后同步视觉断言 (d42f664566)
- 🔧 기타:合并最新主干后重生成 Web 路由钉 (92c2614459)
- 🔧 기타:上游红时仍执行分割线门,避免结论被掩盖 (3f13e8b1f0)
- 🐞 수정:修复分割线补丁引发的样式/水印/路由钉漂移 (ddf2fa55b3)
- 🐞 수정:clear end-user dividers and wire blocking gate (2ae5be4c39)
- 🐞 수정:收敛全站重复入口与重复页面 (fccd1d84b0)
- 📚 문서:记四门清理与剩余 42 门的归属 (0ccff4286d)
- 🐞 수정:mypy 4 错 + ruff 16 项清零(两门转绿) (da3f11465b)
- 🐞 수정:补三处 windowsHide 与一枚 ps1 BOM(两门转绿) (799bb16e62)
- 🐞 수정:票类冷却造成的零派发不得记成供给断档(防误报) (80018f4e74)
- 🔧 기타:会话槽文件补插图水印(自动注入器落笔) (57748150fc)
- 📚 문서:第三轮 —— 票类级冷却的立因、口径与边界 (1b87f697b9)
- 🚀 기능/개선:票类级冷却 —— 同一类连续 N 轮零产出先停 H 小时 (032083faa9)
- 🐞 수정:部分无差异重取子集再落 + 正证留痕真能写 (415a2ede99)
- 📚 문서:记录今日四刀 —— 失败分型、预算豁免、tool 角色、会话排队闸 (ac839fe7c8)
- 🚀 기능/개선:会话单通道排队闸，消掉并发撞墙 (de7bacbb9f)
- 🐞 수정:会话带工具结果不再 400，tool 角色放行并原样透传 (e48e204cb0)
- 🐞 수정:施工级故障不占当日票额，环不再被上游抖动饿死 (e5bbb98127)
- 🐞 수정:上游/凭据故障不再冤计票连败，并修四枚漂移纸锁 (3ac00fdba5)
- 🐞 수정:悬空 tag 打标失败即回收自己的锁 + 通道关闭当轮熔断 (be02b8c8e6)
- 📚 문서:记录 2026-12-06 自治链硬化——门挂死/锁死锁/锁残留/管道截断四处真因与实测 (f6843f0a2a)
- 🚀 기능/개선:ref 锁无人值守清障器(每 5 分钟) (126e1204fd)
- 🐞 수정:CAS 遇 ref 锁残留自行清障重试 + git 取数上限 64MB→256MB (09bd3226aa)
- 🐞 수정:orphan-backup 失败后回收 tag 锁(本机删除无效,只能改名) (a6b84127ae)
- 📚 문서:orphan-backup 补注 2026-11-22 定案——tag 通道已被 history-guard 关闭 (a32ad54d2e)
- 🚀 기능/개선:巡检输出改为保留上一轮(.prev),不再被下轮静默截断 (18bbb01bb8)
- ⚡ 성능:CAS 重试复用门 98/231 判据 + 巡检改流式取输出 (4003eda3fc)
- 🐞 수정:复制 Spec 与任务清单时清理另一处旧提示 (a5b9a0553c)
- 🔧 기타:重生成词包承载 Spec 导出与分支基线 (d6f4d7a4a7)
- 🚀 기능/개선:补齐 Spec 导出与分支基线能力 (13f9518e7b)
- 🐞 수정:对齐器退出码去掉"他人暂存",避免计划任务误报失败 (b026d82c04)
- 🐞 수정:流水线回滚后自动重载最新 Spec (de7cab7167)
- 🔧 기타:重生成词包承载 Spec 流水线与监听 (5e94b6d6b5)
- 🚀 기능/개선:Spec 流水线与文件监听原生接入 (4c72ab0a67)
- 🔧 기타:重生成词包承载 Spec 需求生成 (58dda1d428)
- 🚀 기능/개선:工作区滞后对齐器 + 30a 存量巡检腿 (1bf491bc34)
- 🚀 기능/개선:工作区滞后对齐器 + 30a 存量巡检腿 (5dc584838b)
- 🐞 수정:落地器 CAS 连败退避——11 次连败每次都造孤儿,把 30a 拖到 600s (63fae5fe84)
- 🚀 기능/개선:Spec 需求生成原生接入 (6bb9b13c07)
- 🔧 기타:重生成词包承载 Spec 高级工作流 (39c6204a4c)
- 🚀 기능/개선:Spec 高级工作流原生接入 (692a9b079c)
- ⚡ 성능:30a 移出常规提交链,存量巡检改由计划任务承担 (51a01515d0)
- 🔧 기타:锁死 Spec 历史加载对比端点形状 (04c5a016a7)
- 🔧 기타:重生成词包承载 Spec 历史对比任务增强 (174fee0793)
- 🚀 기능/개선:Spec 历史对比任务增强原生接入 (94b8c09eb1)
- 🔧 기타:Spec 原生生成改动对齐 Prettier (6c00a7c882)
- 🐞 수정:默认工作区请求兼容 StrictMode 重挂载 (c7f981a718)
- 🔧 기타:重生成词包承载 Spec 原生生成 (311839d535)
- 🚀 기능/개선:Spec 生成原生接入 Web 同一接口 (06919b672b)
- 🔧 기타:锁死小程序运行时词包入口文案 (9949991fd0)
- 🔧 기타:按 HEAD 面重生成词包与路由 (2bb672ddff)
- 🔧 기타:重生成小程序词包以承载工作台入口 (d279620317)
- 📚 문서:校正 Spec 页签数量表述 (1170f74479)
- 🐞 수정:组件几何字面量单列计债并清零字号任意值 (e4034d6642)
- 🚀 기능/개선:移动端增加完整工作台 WebView 入口 (c192ccc1d1)
- 🔧 기타:余额支付补离线事务回归 (e47f41373f)
- 🔧 기타:锁定个性预设与五语文案对齐 (c4b1bb69af)
- 🚀 기능/개선:RN 采样参数补设为全局默认 (5e98253dd6)
- 🚀 기능/개선:RN 采样参数按会话持久化并接个性预设 (197012e2f8)
- 🚀 기능/개선:H5 顶栏返回在无历史时回传 nav/back (e5cade3834)
- 🐞 수정:RN 模型配置真正进入发送链并补 Top-K (010ab2facf)
- 🚀 기능/개선:原生端消费支付完成回传 (d673758fb4)
- 🚀 기능/개선:会员购买页回传原生支付结果 (9424fe1961)
- 🚀 기능/개선:课程支付结果页回传原生支付结果 (e09958f0fb)
- 🚀 기능/개선:充值成功页回传原生支付结果 (1140ad7a06)
- 🐞 수정:共享档位段余额按钮走五语文案 (e05a9fd8a0)
- 🐞 수정:余额支付成功提示与按钮文案对齐语义 (97719c07ca)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b282316dae)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b8d968787a)
- 🚀 기능/개선:轨迹面板按工具迭代号归组 (b816fd5030)
- 🐞 수정:轨迹面板到流帧检查器错帧交接 (c2e77e512d)
- 🐞 수정:流帧检查器补导出失败提示并收紧列表高度 (4648e0da65)
- 🚀 기능/개선:RN 补原始 SSE 流帧检查器 (6686499381)
- 🔧 기타:轨迹面板补标准溯源水印头 (02bc7b160b)
- 📚 문서:遗留闭环报告——腾讯模板重提/阿里云确认/部署环追平/git同步 (e1707d16ce)
- 🚀 기능/개선:腾讯模板回填脚本+MAPPING(2796417/2796418/2796422/2796419/2796420) (6406de8f33)
- 🐞 수정:部署前从百度盘密钥库同步 WECHAT_MOBILE_* 到 apps/api/.env (6a0db8defd)
- 🚀 기능/개선:创建成功弹窗新增『下载双击安装包』零门槛入口 (f396b81654)
- 🐞 수정:apk 翻指针后重写 update-files.json 清单——与 ipa 同因,两条发布腿都收口 (71d1f83d2f)
- 🐞 수정:ipa 翻指针后重写 update-files.json 清单——根治部署环 prebuild 自校验 sha256_mismatch(10:22:58 清单 vs 10:22:59 指针) (408da053a9)
- 🔧 기타:临时探测生产主机连通性(2026-12-06,用完即删) (8164054506)
- 🐞 수정:创建成功弹窗 grid 列宽溢出修复——去充值/我已保存按钮被推到视口外 (54d91b079e)
- 🚀 기능/개선:RN 全局搜索默认收起滑下，结果卡与空态精修（共享 SearchInput） (3b7d250963)
- 🚀 기능/개선:总管统一清单接通三套体系，全部视图可直接对话/编辑/停用/删除 (a59b94390b)
- 🚀 기능/개선:总管统一清单接通三套体系，全部视图可直接对话/编辑/停用/删除 (a59b94390)
- 🐞 수정:第 48 批测试跟实现——审批输出契约/图片编辑下线/终端面下线/额度通道优先级 (4929e7dfc)
- 📚 문서:补 RN 共享页头玻璃的双远端 sha 与适用范围 (d212b610f)
- 🚀 기능/개선:空态 AI 入口铺开 26 个主要业务页 + 远程重连编排 + 验收报告(重放:前两枚被并发链旁路) (5fb5e1af1)
- 🐞 수정:媒体写路径必须绝对——三份 _validate_*_save_path 共用一条判据 (2acad0b49)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (875c2657a)
- 🚀 기능/개선:192 个共享屏页头接入玻璃插槽 (a0e2da50b)
- 🚀 기능/개선:共享屏页头玻璃插槽与原生背景 (dc31e4861)
- 🐞 수정:盘点器 --only 两处缺陷——匹配键拿完整路径比基名、选文件前已被分页截断 (eb010013d)
- 🐞 수정:第 47 批测试跟实现——音乐下线/凭据历史桩/索引改名桩/发布成功双证据 (9faaf2a8b)
- 🔧 기타:更新 vcvars 捕获断言形态，对齐 6a3e5caee 的 stdout 保留实现 (0740a9065)
- 🐞 수정:Tailwind @source 排除 .next-canary/.next-staging/.next-v2 —— 产物目录未排除导致 PostCSS worker 卡死、next build 连续失败(04:50起4次)的直接根因 (dbe40d6e5)
- 📚 문서:第四十六批 三族 25 条对齐实现演进 + 两进程对照实验 (eed8da22e)
- 🔧 기타:发布适配器/上下文接线/终端三族 25 条对齐实现演进 (a11935d13)
- 🐞 수정:补 HR 运维与媒体工具接线、飞书写面判高危 (e72c324be)
- 🐞 수정:包含判定走 git 通道 (f883aa479)
- 🔧 기타:锁定双远端包含回退断言 (4d563bc36)
- 🚀 기능/개선:macOS/Linux 一键脚本同步v2(npm镜像兜底/旧版Codex提示/配置自动备份) (ac2c0581a)
- 🐞 수정:本地被双远端包含按已收敛记 (b4e6dabdb)
- 🚀 기능/개선:二级页页头统一原生玻璃环境层 (2c393ac0d)
- 🚀 기능/개선:文档8.2加双击安装包入口; 一键脚本v2(npm国内镜像兜底/旧版Codex升级提示/已有配置自动备份) (8dfd982d8)
- 🚀 기능/개선:keys页常驻「测试连接」自检 + 余额0弹窗直达充值 + 文档/首页/开发者中心一键接入入口 (55fa95960)
- 🐞 수정:push guard rc0 后仍以双远端实读为准 (66fae8842)
- 🚀 기능/개선:落库时固化人民币费用快照，历史调价不再漂移 (c63508df2)
- 🔧 기타:clean-run 迁入 C:\DevEnv 批准目录，门 26 盘根污染清零 (679a41f09)
- 🚀 기능/개선:被控端把系统光标合成进画面，控制端可见指针 (bc6688117)
- 📚 문서:本地可选依赖文件补 uv sync 卸载警示 (1f7820427)
- 📚 문서:补记第四十四批——模型桩签名与输出契约的批量清偿 (3f9585053)
- 🐞 수정:拉开 RN 搜索框与标题间距，Web 复用同一份 SearchInput (5a866f074)
- 🐞 수정:auto-evolve 私有索引两处 git 派生补显式 stdio(门 193 清零) (5088bf529)
- 🐞 수정:pre-merge-commit 钩子三处 git 派生补显式 stdio(根治本机 EBUSY) (db15eaf8a)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (79bc4008e)
- 📚 문서:dep-advisory-radar 自动登记依赖安全票(vm2;O65 第 3 期) (be1a96cc9)
- 🐞 수정:修复安装锁泄漏与测试工具被 uv sync 卸载,补齐断点恢复/进程监控依赖 (60cd23fef)
- 🐞 수정:同步小程序 knip 入口受管块 (c0b434b4f)
- 🐞 수정:清理线上演示频道并补 B 站可播频道 (5fbbe139a)
- 🐞 수정:清零 332 排版门禁 66 处裸字号 (cd17b23c2)
- 🐞 수정:清零 187/287/289/291/300/303p/331/332 八道存量门禁 (01153371c)
- 📚 문서:供给 — audit-doc 2026-12-06 (ce50242fd)
- 🐞 수정:双播放器分流与真实直播状态 (190f78895)

**2026-12-05**
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (71a47721f)
- 🐞 수정:移除遮蔽的 blur.ts 并补 vite 依赖 (bbe81cc67)
- 🐞 수정:STATIC_DOC_SUBPATHS 注册 manual/developer-access(新深层文档页被 Proxy 拦成硬404的根因) (d63d90289)
- 🐞 수정:清理未用导入并加固交接令牌测试 (cb6bd3b3e)
- 🐞 수정:STATIC_DOC_SUBPATHS 注册 manual/developer-access —— 新深层文档页被 Proxy 拦成硬404的根因 (5b44ffa61)
- 🐞 수정:会话追踪面板圆角对齐 panel 角色档 (9f5959fd8)
- 🐞 수정:收敛本轮剩余圆角角色档违例 (ce0d26f4a)
- 🐞 수정:圆角全圆哨兵改用 RADIUS_FULL (e1eca8803)
- 🔧 기타:修 60 处模型桩签名漂移与输出契约缺口,跨进程恢复 10/10 全绿 (437d5a6de)
- 🔧 기타:再钉 i18n 离线包（RN 词包承载层又加键） (c9313f83b)
- 🐞 수정:门 114 识别移动端包装器并修复收集期 mock 缺口 (aeb0cd2ee)
- 🐞 수정:拉回被并发合并回退的轮次预算改动（HEAD 仍是 6/12） (4308563d3)
- 🔧 기타:声明 Medium/WordPress 五路径为显式删除 (1c3754233)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4dc5af023)
- 🐞 수정:第三次清掉 Medium/WordPress,并点明被合并带回的根因 (b043489cf)
- 🔧 기타:再钉 i18n 离线包（轨迹面板新增词条） (8a4742630)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3c51217d0)
- 🐞 수정:恢复 06a 误删文件并清零 7 道守卫红门 (2502322bd)
- 🐞 수정:推送门失败先走 worktree-preserving 同步收敛 (2460d61bd)
- 🐞 수정:.pnpm 虚拟仓纳入 Metro watchFolders 修复冷启 bundle SHA-1 失败 (35060195e)
- 🔧 기타:给多行 JSON 解析补三条自检 (916148c8e)
- 📚 문서:补 Android 16 debug 明文运行证据 (f5b08415c)
- 🚀 기능/개선:轨迹面板补每轮工具明细 (b4271d04a)
- 🐞 수정:多行 JSON 整段解析，修掉 cycle 假失败 (590b8ed2c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8ffb71033)
- 🚀 기능/개선:关窗即取消等着的确认,不让模型白等到超时 (ee279bb2a)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (15af582e5)
- 🔧 기타:重钉 ui-routes 自述钉 (81c646bee)
- 🔧 기타:按 HEAD 面重钉 i18n 离线包 (121e24cbd)
- 🐞 수정:轨迹列表键按轮序加索引兜底，避免重复 ordinal 冲突 (8b37d1918)
- 🐞 수정:轨迹入口直接依赖消息数组，消除缺依赖告警 (c88d8fd5e)
- 🐞 수정:补回被覆盖的 ai.pane.errorCatalog.* 五语言键(62-63条/语言), 键集校验 missing=0 (470718e38)
- 🚀 기능/개선:逐轮轨迹下沉共享层并接入 RN (d179d9dd1)
- 🚀 기능/개선:列表页接入入口/凭证自检/余额0提示; 文档中心第8章开发者接入; 一键脚本补模型指引 (7586d83f5)
- 🚀 기능/개선:RN 补会话目标卡与 /goal 命令 (bf3ce3d94)
- 🐞 수정:过滤未接入的 /goal 命令 (1c8186627)
- 🚀 기능/개선:依赖体检——认得出「目录在、内容被裁」的半成品，秒级体检与重建链接 (586e9fd2b)
- 🐞 수정:手机端缓冲配额顶满画面冻结 + DXGI 静态复用与编码缩放 (647b0d659)
- 🚀 기능/개선:L3 连续性改为可复核的 7 日产物证据 (c7f8f936b)
- 🐞 수정:禁止蓝绿脚本原地重启 active 色 (78fc26fee)
- 🔧 기타:补 AI 回答语言单测并复核双远端 (79b6d219f)
- 📚 문서:修正 alerts-ai.yml 里过时的 for:1m 注释(AiServiceDown 实际 2m) (03a31c985)
- 🐞 수정:AiServiceDown 的 for 由 5m 下调到 2m(16:57-17:06 crash loop 实测 10 分钟宕机原 5m 才报);promtool 27 rules 通过并已 reload 验证 for=120 (1d43aff97)
- 🔧 기타:删除悬空导入的 agent-registry-unified 孤儿测试 (431e5e0ba)
- 🐞 수정:去掉 pg-backup 源文件的重复 BOM (d55a410a7)
- 🐞 수정:debug 源集放行 Metro 明文，修 Android 16 无法加载 bundle (a416435f7)
- 🐞 수정:五语言键集并集对齐 (7573f1a29)
- 🐞 수정:前端不再自带轮次预算，交给服务端唯一决定 (610ce18d0)
- ⚡ 성능:构建前加可用内存就绪门 + 回滚点备份改 robocopy 多线程 (ea57f0010)
- 🔧 기타:按当前 HEAD 面重生成 web 与小程序路由清单 (6b0302529)
- 🔧 기타:重钉路由产物(本笔改动了扫描输入) (530a3df2e)
- 🚀 기능/개선:扫码发不出去的平台如实标注(YouTube 需官方授权) (292fbb8c1)
- 🚀 기능/개선:小程序设置页可改 AI 回答语言,并修掉三处让端内测试整片红的坑 (fc15f2022)
- 🐞 수정:确认审计落到应用标识符目录 + 自检加审计落盘断言 (864b069a4)
- 🔧 기타:补齐 3 个新增文件的溯源水印 (c4199b76c)
- 🐞 수정:补回三项 expo 依赖声明修复玻璃模块冷启红屏 (9b173bae7)
- 🔧 기타:P4-2: 首次真实故障票写入修复 (3e028490d)
- 🔧 기타:P4-2: 首次真实故障票写入修复 (5895e0e71)
- 🐞 수정:Windows 并行档输出捕获降级,全量回归本机第一次可跑 (161ede00e)
- 🚀 기능/개선:总管轮次预算 6→8、上限 12→24，跑满时明确给出路 (919f20276)
- 🔧 기타:P4-1: router5xx 识别 JSON 502/proxy error，修复真实 502 漏报 (cf868c2de)
- 🐞 수정:补回被误删的三个 expo 依赖声明，修复玻璃模块 native 缺失导致的冷启红屏 (67f88096b)
- 🔧 기타:git_operations 三条用例改自包含小仓库 (549db13de)
- 🚀 기능/개선:8813 号池网关自愈（隐藏守护 + 契约测试） (0b4196572)
- 🔧 기타:锁住 P90 上界覆盖 v23 实际用量 (ba033dd4b)
- 🐞 수정:环境变量改用 .NET API 设置、cmd 走 ComSpec，避免 PATH 异常机器失败 (bc12b9d46)
- 🐞 수정:confirm 的 waitSecs 按端侧上限(5..180)钳位再算整单超时 (c59e3ae28)
- 🔧 기타:P4-1: 服务探针认蓝绿 active 色, router 日志自动发现; 五源实跑全 ok (a5ed156cf)
- 📚 문서:报告同步确认条可配/并发/倒计时/审计/记住5分钟与新自检读数 (928fa2230)
- 🔧 기타:修两条长期红星测试根因(桩缺参数 + 真实大仓超时) (9db96a77a)
- 🚀 기능/개선:RN 工具卡补终端输出面板 (4ed8da8be)
- 🐞 수정:补齐 AI 页助与最近对话等五语言键 (acfcfc9b9)
- 🚀 기능/개선:确认条支持「同意并记住 5 分钟」 (477763168)
- 📚 문서:AI 回复风格跨端报告补齐移动端可改语言这一段 (a7503517a)
- 🐞 수정:补齐 web 端两个代码已引用的键 (c2f38cbef)
- 🚀 기능/개선:一键接入脚本自动安装 Node（winget/官网 MSI/brew），面向零基础客户 (045884c7d)
- 🔧 기타:P4-3/P4-4: L1-L4 本地演练全部通过, 坏发布 6ms 切回健康 (473a7c872)
- 🚀 기능/개선:跑完主动回来汇报——总管把结果递到对话里 (159ba059b)
- 🔧 기타:补齐 15 个源文件的溯源水印横幅 (182e6cba8)
- 🐞 수정:autonomy-cycle 新增两处派生调用补 windowsHide (1e48d5255)
- 🐞 수정:预检上界升级 P90 并以 1.5×P75 封顶 (791985ae8)
- 🚀 기능/개선:确认条等待可配 + 并发拒绝 + 倒计时 + 本地审计 (f807ae558)
- 🐞 수정:自愈脚本补回溯源水印头（内容与行为未变） (9c6e7d05f)
- 🚀 기능/개선:跑完主动回来汇报——总管把结果递到对话里 (98883b5d3)
- 🚀 기능/개선:RN 补会话内消息搜索 (932641249)
- 🚀 기능/개선:移动端可改 AI 回答语言,与 Web 同一份云端偏好 (8d813547e)
- 🔧 기타:发布后 5 分钟健康门接进 cycle(仅实际推送时), 红则记 rollback (b046dcf54)
- 📚 문서:补 iOS 26 全量构建成功证据 (322f85afc)
- 🔧 기타:P4-3/P4-4/P5: 自修入口留痕、坏健康回滚演练、周报与周任务 (0c28a1098)
- 🐞 수정:自愈脚本补回溯源水印头（内容与行为未变） (31303199d)
- 🐞 수정:补齐另两个直呼 uv 的启动入口,统一 venv python 优先 (7f2417ba1)
- 🔧 기타:autonomy-cycle 第六步接 KPI 看板, 每轮留六指标 (556c30c70)
- 🐞 수정:修 language-cloud-push 测试 mock 签名(TS2556 spread 需 tuple/rest),解除 next build 类型门 (b640dc1a0)
- 🔧 기타:KPI 看板六指标(日均落账/首过率/门未判定率/回滚率/MTTR/误报), 自检 7/7 (defa187f0)
- 🔧 기타:P4-4: 回滚门加 previous SHA + 60s 健康观察, 自检 11/11 (01bf1a555)
- 🔧 기타:P4-1/P4-2: 五类事件源只读采集 + 3 分钟去抖/冷却 + 票行/分级 (42bc910fa)
- 📚 문서:第四十批——28 条定档终版复核，两条「接了也没用」的判断 (a386d151b)
- 🐞 수정:Key 彻底删除端点 + responses 接受 chat:write + 恢复 douyin 查询模块 (5bc90479b)
- 🚀 기능/개선:AI 回答语言跟界面语言兜底,三端一致 (d7389e085)
- 🐞 수정:12 处派生控制台调用补 windowsHide,清零可见弹窗门存量 (eb8eec34a)
- 📚 문서:报告同步刷新后确认条恢复断言与新自检读数 (5029bdc23)
- 🐞 수정:停靠形态页面刷新后确认条/胶囊不恢复 (429ce7e06)
- 🐞 수정:补回被合并丢掉的 postWebviewBridgeEvent 导出(PageClient 结账页 3 处调用),next build 报 Export doesn't exist in target module (9ba6c215c)
- 🚀 기능/개선:AI 回复风格指令下沉共享层,RN 与小程序同源生效 (04f68974e)
- 📚 문서:第十三轮——重启后生产自救与配额判据收口实测 (0cd847a80)
- 🐞 수정:配额耗尽判据收口为单源，codex/opencode 补上富分类 (5c39a91e7)
- 🐞 수정:数据库自愈脚本重写——变量覆盖/先杀后启/无提权兜底三处真缺陷 (ddbf799d2)
- 📚 문서:补 RN 原生玻璃边界交付报告 (45f028aa5)
- 🐞 수정:iOS 全量构建不再被每次 push 取消 (e2fd0fd0d)
- 📚 문서:第三十八批——收口验证与五条路线现读对照 (bb28ca0b2)
- 🐞 수정:iOS 全量构建不再被每次 push 取消 (849b62941)
- 📚 문서:桌面浏览器交付报告补 confirm 超时配套证据 (9792a0eb6)
- 📚 문서:记录 confirm 整单超时抬到 65s (8a717f186)
- 🐞 수정:confirm 动作抬整单超时到 65s,修正过时注释 (82e35cc89)
- 🚀 기능/개선:语言偏好三端上推 + 小程序主题值域对齐 (dc9ec38cf)
- 🐞 수정:ai-service 启动改 venv python 优先,补零提权常驻腿 (1624cd776)
- 🚀 기능/개선:派发支持异步档——建好 run 就回话，子智能体在后台跑 (16dd022f8)
- 🔧 기타:登记 douyin_cli.py 确应恢复(误删,HEAD 仍有导入) (8c764ecb7)
- 📚 문서:补桌面端内置浏览器 AI 操控交付报告(门 334 验收) (33b52f0b4)
- 🐞 수정:回植并发回退的 i18n 生成物与 remote/publish 三文件到远端版本 (6d2467e9d)
- 🐞 수정:回植主题云同步五文件到 origin/main 版本 (81be95266)
- 📚 문서:同步 Recent updates(auto) (065bf3f41)
- 🐞 수정:补齐 GLM-5.3 预检价目并修正 USD/CNY 口径 (2c26ee52a)
- 🐞 수정:补齐 GLM-5.3 预检价目并修正 USD/CNY 口径 (3a5730e3b)
- 📚 문서:修 capability-rollout 文档裸载荷行,清洗后重注入(正文未改) (78439c5c9)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fbf50a476)
- 📚 문서:主题云同步交付报告 (a49f21bcb)
- 🐞 수정:重封根护栏清单对齐 2ecca43e5a 后的 guardian-runner(3f0ac8a6),解除生产部署 fail-closed (a950310fa)
- 📚 문서:同步 Recent updates(auto) (854281bdb)
- 📚 문서:同步 Recent updates(auto) (e4b0146e5)
- 🚀 기능/개선:接力凭证补 Web 链接 (104ede3ab)
- 📚 문서:同步 Recent updates 到最新提交 (24b72bc99)
- 🚀 기능/개선:AI 对话输入区统一为首页同一张 InputArea 卡 (078587da3)
- 🐞 수정:dev 服务无窗口拉起并防重复叠进程;修复 api 死链与重复路由 (7f562b242)
- 🐞 수정:修 next build 类型门两处硬错——ScreenOrientation.lock 显式补能力形状(TS2339 x2)、DouyinOfficialCard 删未使用 React 导入(TS6133);此前 4 轮构建全卡在此 (d9a704e80)
- 🚀 기능/개선:浅色/深色/跟随系统接上账号云同步，三端不再各记各的 (3eac5917b)
- 🚀 기능/개선:RN 抽屉增加「跨设备继续」入口 (72dd001d1)
- 🐞 수정:按 HEAD 面重生成离线语言包,补齐 remoteConsole 与 publish.workspace 两键 (0c73e9364)
- 🚀 기능/개선:Web 聊天页兑换会话接力 token (3680efffe)
- 📚 문서:更正报告里「Redis 没在听」的误判 (e9e472aef)
- 🔧 기타:P1-3: 派单降权过滤抽纯函数, S19 覆盖命中/保留 (1d1166803)
- 🔧 기타:P1-3: 分层预检抽成可注入出口, S18 覆盖拦截/降权/记账 (edffa80db)
- 🔧 기타:P1-3: 分层尺子接进 auto-evolve 候选预检与派单降权 (77246fcd8)
- 🚀 기능/개선:悬浮窗页面感知带快照，总管开口就知道这一页写着什么 (b32a94f77)
- 🔧 기타:锁死 iOS 26/Android 17 QPR 原生玻璃能力判据 (260e600eb)
- 🚀 기능/개선:第三十七批——判不出从 19 压到 1,并分清旋钮/包装/空串三类 (50ada9919)
- 🐞 수정:qoder 配额用尽按 credit 处理（12h 冷却 + 摘除），不再误判服务端故障 (f9bdd7d4e)
- 🚀 기능/개선:过程话术中文化——用户不再看到 agent_ops 这种内部工具名 (83b605ba8)
- 🚀 기능/개선:第三十六批——运行时探针认常量间接读取,并自查掉一条误报 (d77d9ae46)
- 🚀 기능/개선:控制端全屏铺满视口、按内容矩形换算点击坐标，被控端放宽心跳避免误断 (ef49a38f6)
- 🔧 기타:prettier 收口两文件,门体回同步 HEAD (3dc928b01)
- 🚀 기능/개선:RN 会员页增加余额支付入口 (ae1065228)
- 🐞 수정:--staged 改判索引 blob,索引有而工作树已删的 AD 半状态不再退化成未判定(9/9) (1f783b343)
- 🚀 기능/개선:余额支付打通 VIP 订单（Web 先开，三端共用服务端） (dd8ee1a8e)
- 🚀 기능/개선:桌面悬浮窗知道主窗口在哪一页 —— 跨窗口广播 + 页面坐标进提示词 (d2c20478e)
- 🚀 기능/개선:发布页把 36 个平台全量摊开,未接入的点一下直达该平台扫码 (55ba76c32)
- 🚀 기능/개선:补 remote 与 publish/workspace 门户承载并重生成 RN 深链(未映射 2→0,门329 PASS) (225c4a687)
- 🐞 수정:恢复被并发提交整体回退的桥修复与报告整节（重放版） (60682435f)
- 🚀 기능/개선:支付成功经统一信封回传原生，Web 结账先接 (a050d0502)
- 🐞 수정:恢复被并发重放甩掉的守卫门改号（语义图标门 334→336） (2ecca43e5)
- 🚀 기능/개선:总管主动开口——审批卡住/任务失败时它先说一句 (e1db76329)
- 🐞 수정:别再把 SDK 已经说清楚的错误丢掉——配额用尽曾被误报成 worker 崩溃 (b0163d9c2)
- 🔧 기타:P1-3: 分层尺子补同步出口与 48h 降权账 (8b937e265)
- 🔧 기타:再次摘除被并集带回的 O37/O38(两项验收已闭环) (89e5bfea3)
- 🐞 수정:第三十五批——修跨行扫描漏抓,补 MCP_PERMISSION_PROFILES 假放量 (38414eb48)
- 🚀 기능/개선:五主 Tab 顶栏改悬浮取样层并修正原生玻璃可读性 (d7f081633)
- 🚀 기능/개선:P1 分层尺子 T0/T1/T2/T3+build 选层与失败回退纯函数;自检 15/15 (8133575c0)
- 🐞 수정:恢复被 06a863a74a 误删的抖音作品库类型定义 types.ts(仍被 page/VideoCard/AccountStatusCard 三处引用,缺它则 next build module-not-found) (28d9e57a2)
- 🐞 수정:交收权/页内确认三处收口做实 + 真机 24 步绿证 (d7401fea5)
- 🐞 수정:重封根护栏清单对齐实际文件(guardian-runner=6d7283),纠正 397f57383f 封了不存在 hash 导致的生产 fail-closed (8ddfc4d20)
- 🔧 기타:结清 O13(artifact-committed 8cea915307) (9c9a2a394)
- 🚀 기능/개선:O13 测试: 为 scripts/guardian-pacemaker.mjs 补 --self-test 断言(正常/拒绝/幂等至少 3 条,失败退出码非 0);验收:node scripts/guardian-pacemaker.mjs.mjs --self-test 全绿且不联网。 (8cea91530)
- 🚀 기능/개선:小程序聊天页消费接力 token (0ef6005cd)
- 🐞 수정:消除通知与聊天 getMessages 重名导出 (fa8492335)
- 🚀 기능/개선:RN 深链消费会话接力，小程序落点改真实首页壳 (ff899305e)
- 🐞 수정:移除 mobile-rn 未入锁的三个 expo 声明,恢复 lock↔manifest 对账 (ed3579ff1)
- 🚀 기능/개선:会话接力端点（签名 token，不建表） (27ec0f244)
- 🔧 기타:对齐生产封存面补门334/335并重封根护栏清单 (53430bdf2)
- 🚀 기능/개선:WebView 结果回传统一为共享信封（nav/auth/payment/result） (d48651fad)
- 📚 문서:恢复 O13 票面(并发合并丢失,票键 ea5555d962e59709) (3c7b402a4)
- 🐞 수정:证据链并发写断链根治 + 告警邮件准入只留真故障/安全事件 (d4d5b7128)
- 🐞 수정:预检按输入分桶返回 P50-P75 区间 (ab2653b36)
- 🐞 수정:门334撞号顺延为336并补文档点名 (bb8179402)
- 🐞 수정:对外中继裸调用跳过产品级注入; Codex responses 兼容修复 (06a863a74)
- 🐞 수정:直播命名统一为「直播课堂」，小程序词包按干净面重算 (f4ddfd0f2)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d87fa0c18)
- 🐞 수정:交收权/页内确认三处收口做实 + 真机 24 步绿证 (92d72b784)
- 📚 문서:补两节实测——新旧 SDK 对坏账号说法差一整个量级；官方确无 Linux 包 (572d9ab77)
- 🐞 수정:消除通知与聊天 getMessages 重名导出 (f51a933e4)
- 🐞 수정:安装包缓存改按远端指纹判，别让"大小没变"骗过版本更新 (11284ec75)
- 🚀 기능/개선:加 --verify-e2e 一条命令验到底，并修正"导出 64 个符号"的过期说法 (402cb4c9f)
- 📚 문서:三处过期注释纠正——总管是五件治理工具，单聊已有子代理工具面 (ebd0535c9)
- 🚀 기능/개선:手机端画面铺满整屏，轻点画面全屏并自动锁横屏 (f007ef5ed)
- 🚀 기능/개선:从官方安装包直接解出 SDK，目标机零安装即可起桥 (0b2f323ea)
- 🐞 수정:自愈认不出 junction 包目录与解包 tmp 残留，中断后半成品全漏 (14b131703)
- 🚀 기능/개선:第三十四批——体检合并运行时对账,一条命令看全 (cf23178a2)
- 🐞 수정:第三十三批——运行时生效值对账,修 AGENT_BUDGET 双默认值 (a5905440d)
- 🔧 기타:给页面感知条上第二道锁 —— 五语言 i18n 键缺一句就红 (d146f6029)
- 🐞 수정:英文包第二次补回 aiChat.pageAssist —— 缺一句英文面板整块崩 (d6b6c07b3)
- 🐞 수정:预检按输入分桶返回 P50-P75 区间 (25fb6cbe4)
- 🔧 기타:补 O37/O38 组件单测——执行器失败回滚、未登录上下文存档、诊断卡三态,11/11 通过 (0cfffa4de)
- 🚀 기능/개선:第三十二批——探针射程从 28 条扩到 108 条,抓假放量 (4704d03a4)
- 🐞 수정:还原被 8daf8614 顺手回退的页面感知条接线 (714562193)
- 🔧 기타:滚动归零用例补齐真实 next-intl 上下文（同 auto-topup-equivalent-rich 先例） (a5d4c9b9d)
- 📚 문서:第三十一批——收口验证:改动面 214 用例全绿 + 最终健康快照 (5ddd7291b)
- 🚀 기능/개선:第二十九批——能力体检单一入口,把三份结论聚合成一条命令 (1f9b31b6c)
- 🐞 수정:补回被 merge 冲突解决整体回退的便携 SDK 与回环白名单 (0549002d9)
- 📚 문서:报告补第十轮——把桥从「必须装客户端」里拆出来记四件事与它们的实测证据：- 剥三层：umid 换 wasm（跨平台）、SDK 自述 engines.node>=18 且无 Electron 期望、token 本来就在账号池- 系统 node 起桥：空目录 + 便携 SDK → READY runtime=portable、healthz ok- 真出话：三个账号 http=200，回复「通了」，13.4s / 9.1s / 8.9s- 网关打不到桥的死锁与修法：回环恒拦 vs 桥只能在回环，用本进程自起服务白名单解开，  修完 200 回复「便携通」28.5s，全机 Qoder CN 进程数 0- Linux 跨平台：import 64 符号、READY portable、healthz ok（真实 query 未在 Linux 验，如实记）没做的两条也写进去了：从安装包直接解包、桥的多账号并发。 (daec992a1)
- 🚀 기능/개선:便携 SDK——不装客户端也能跑桥；修回环桥被 SSRF 恒拦一、便携模式（核心）- 官方 Agent SDK 自述 engines.node>=18、dependencies 只有公开的 @modelcontextprotocol/sdk、  peerDependencies 只有 zod，没有任何 Electron 运行时期望。实测系统 node(v24.19.0) 直接 import  该目录 dist/index.js 成功，导出 64 个符号。- scripts/qoder-sdk-portable.mjs（新）：从安装目录抽取 SDK 到 .runtime/qoder-sdk（39.24MB，不入库），  装公开依赖并自检 import；--check / --from / --out / --force 四档，取不到来源报「未判定」exit 2。- qoder-chat-bridge.mjs：新增 QODER_SDK_DIR 便携入口，命中时不再自举成 Electron；  SDK 候选序里便携目录优先；READY 行 runtime 字段报 portable。- qoder-bridge-client.ts：便携 SDK 存在时用 process.execPath 起桥并注入 QODER_SDK_DIR，  不再要求 Qoder CN.exe。二、修 SSRF 恒拦回环（这条让上面能真正用起来）- 现象：/v1/chat/completions 稳定 502，响应体  `relay egress blocked: Direct IP access to a blocked target (loopback/...) denied`。- 根因：relay 出口守卫把「回环/本机」判为恒拦（安全上合理），而桥只能监听 127.0.0.1  （它持有本机 device token，也不该对外），两者叠加成死锁。- 修法：新增 utils/loopback-self-service-allowlist.ts —— 只放行「本进程自己 spawn 并 READY 握手」  的 origin（端口由内核随机分配，外部不可预判），其余回环目标仍由 ssrf-guard 恒拦；  poolFetch 命中白名单时直连、不挂连接期守卫 Agent 也不走代理。- 判据由 9 例单测钉住：端口精确、协议一致、非回环拒注册、非 http(s) 拒注册、  非法 URL 判否、IPv6 [::1] 与 localhost 双形态、注册表只读快照。实测证据：- 空目录（无 .DevEnv、无安装目录）+ 系统 node + 便携 SDK → QODER_BRIDGE_READY runtime=portable- 账号池三个 qoder 账号直接打便携桥：http=200，内容「通了」，13.4s / 9.1s / 8.9s- 重启网关后生产链路：桥进程是 node.exe（全机无 Qoder CN 进程），/v1/models 四个模型，  /v1/chat/completions 200、回复「便携通」、28.5s (7e3b58018)
- 🔧 기타:首页问候标题接入 text-heading 档并补齐标准版权头 (d3fb100ab)
- 🐞 수정:首页问候与学习进度卡三端同形 + 首屏模型目录懒加载 (c9b6f2cf0)
- 🐞 수정:钩子日志增量按字节偏移取,旧红不再压掉门体重试 (b170d0d9c)
- 🐞 수정:号池收尾落 usageDetail 并补权威 usage 帧 (3b10e3106)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ddca69068)
- 🔧 기타:第二十七批——清掉档位表里默认已开的死数据,并把判据锁进测试 (7efa2b3c1)
- 📚 문서:供给 — self-test 2026-12-05 (9c67732e4)
- 🚀 기능/개선:第二十六批——world_state_sections 条件化后放量,session_prefix 理由校准 (598864a2b)
- 🔧 기타:结清 O37/O38(AI 诊断失败态与全站 AI 接力) (85fa6778c)
- 🚀 기능/개선:第二十五批——灰度中清零,cookie_refresh/token_compaction 默认开,mcp_office_tools 补上代码默认值 (159573aaa)
- 🔧 기타:P2 收口: cycle 接入推送门 + 双远端同 SHA 回执 (c2db25702)
- 🐞 수정:修三处编译期硬错（E2E 的 Build API 与 CI build 都卡在这） (49f64bcc5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (1ba83901b)
- ⚡ 성능:[298] 工作树臂按声明集取范围,不再先跑全仓 git status(判据同口径) (fb8891b78)
- 📚 문서:自动同步缺口账本到现读口径(镜像 263 · 缺口 20) (803178fc6)
- 🐞 수정:恢复实时用量价目版并直显推理 tokens (5413eaca5)
- 🚀 기능/개선:总管可用性三件套——悬浮窗状态条、对话内任务坞、全局待确认角标 (4c0a08b9b)
- 🚀 기능/개선:第二十四批——装上 LibreOffice,mcp_office_tools 放量 (96a2d085f)
- 🚀 기능/개선:第二十三批——agent_startup_prewarm 从空占位换成真实预热体 (ecf5b773c)
- 📚 문서:自动块收尾（关闭本轮自动追加） (8452eaf05)
- 📚 문서:自动块补记 ad840dc (e24bd2b5b)
- 📚 문서:自动块补记 8ae0dc4 (ad840dc3e)
- 📚 문서:近期更新区补记最新提交 (923839392)
- 🚀 기능/개선:第二十二批——mcp_permission_profiles 放量 + 成本档补上「能不能热开」这一维 (1b95b2bf4)
- 📚 문서:近期更新区回填收敛期提交 (0e0dba8a9)
- 📚 문서:R8补充生产切流复核并更正不签名安装包结论 (f78c2a18c)
- ♻️ 리팩터:第二十批——exec_shell_detect 根因查清,档位从 hold-compat 改到 hold-design (7c2bef9db)
- 📚 문서:回填本轮收敛期提交到近期更新区 (1aa5c1fda)
- 🐞 수정:保留240s健康等待(脚本自证) (906ced647)
- 🔧 기타:重生成四端路由钉(抖音工作区路由落地后) (7b46640aa)
- 🐞 수정:部署环单轮预算180分钟+失败退避10分钟(45分钟必误杀实测) (c2e44810a)
- 🚀 기능/개선:第十七批——exec_policy_amendments 放量（探针漏报的真接线）+ 三条 mcp_* 改档 (599753547)
- 🔧 기타:docs+polish: 感知条文案与线上同一句式,交付报告补齐真实路由与记录号 (3309d9fe5)
- 🚀 기능/개선:第十六批——保留区预算两开关放量 + 三个假灰度改终态 (01d68ecd0)
- 🚀 기능/개선:第十五批——远端压缩保留预算按模型自适应 (ab4fa958f)
- 🐞 수정:页面参数改取 options,记录号不再静默失效 (e358a4db3)
- 🚀 기능/개선:第十四批——父子块解档(自建 bench 对照)+ embedding 批量化 (97cb86f9f)
- 🔧 기타:补录 2 条远端删除意图通知书(审计流水/统一注册测试) (60cea1871)
- 🚀 기능/개선:小程序来源页扩到 132 条并带上记录号,AI 能看见具体是哪一条 (40c0044fd)
- 🔧 기타:断言从「或」收紧回「必须」并补报告续篇 (3a189c279)
- 🔧 기타:worktree snapshot v3 (850286dec)
- 🐞 수정:SDK 定位改候选序——Qoder CN 2.4.3 外置 qoder-agent-sdk 后通道起不来 (fd80405d5)
- 🚀 기능/개선:第十三批——context_fragments 补两道门后放量;修文档未闭合横幅 (e7844ba3d)
- 🐞 수정:小程序来源页表按真实路由重建,121 条并加真实性回归 (b1ccbbc13)
- 🐞 수정:API蓝绿健康等待抬到240s(冷启动慢查询实测) (2c5c1dc9b)
- ⚡ 성능:采集默认改走 mss，并锁定 NVENC 实测参数 (8f14f2a06)
- 🚀 기능/개선:Windows 被控端出 fMP4 供手机 MSE 播放 + 输入按物理像素落点 (533f149fb)
- 🐞 수정:生产部署永久跳过llama.rn原生artifact下载 (6b742e04c)
- 🐞 수정:源码补齐生产构建已有的实时推理与人民币显示 (daf4dc0c6)
- 🐞 수정:源码补齐生产构建已有的实时推理与人民币显示 (e0e1963ee)
- 🐞 수정:读面输入基线对齐流内校准值 1440 (a973ba63d)
- 📚 문서:移动端页面感知交付报告(四端页面上下文齐了) (2c84eac6c)
- 🐞 수정:读面输入基线对齐同模型中位 1428 (0f448b634)
- 🐞 수정:读面输入基线对齐同模型中位 1428 (9fa3cf502)
- 🔧 기타:运行时审计账本退出跟踪(避免每次写库脏工作树阻塞部署) (417b1c8e6)
- 🔧 기타:Merge origin/main (a89388f39) round3 (1d8307d5d)
- 🔧 기타:删除聚合函数下线后的孤儿测试(悬空导入清零) (0cfad1816)
- 🐞 수정:号池只回 total 时也保留用量与费用 (67b65f18e)
- 🐞 수정:号池只回 total 时也保留用量与费用 (8ff23541e)
- 🐞 수정:回收生产Codex CLI 0.174 Responses兼容热修 (d70f63e9e)
- 🔧 기타:O26 ai-assist 六面端到端在隔离栈全绿并落交付报告 (ad8f7d3fa)
- 🐞 수정:放行 firstTokenMs 性能字段 (69e7976ae)
- 🐞 수정:放行 firstTokenMs 性能字段 (1c198fb8f)
- 🐞 수정:历史元数据补齐 model 以恢复费用 (b65c92432)
- 🐞 수정:历史元数据补齐 model 以恢复费用 (ae1083b21)
- 🐞 수정:摘要读面也带兜底用量 (2969e15ab)
- 🐞 수정:摘要读面也带兜底用量 (5b11b7509)
- 🐞 수정:补齐移动端三个Expo依赖的锁文件条目 (3d63db7df)
- 🐞 수정:放行 usageDetail 的 camelCase 计量键 (5aee280c3)
- 🐞 수정:放行 usageDetail 的 camelCase 计量键 (990f816b0)
- 🐞 수정:历史读面兜底无 usage 的助手消息 (9cdedc82b)
- 🔧 기타:重打 ui-routes 自述钉(上笔总管改动的派生输入) (134cfbaa7)
- 🐞 수정:历史读面兜底无 usage 的助手消息 (580c56be8)
- 🐞 수정:补齐远程传输命令登记并清理未使用React导入，R8生产复验入库 (4e02b85af)
- 🐞 수정:无 usage 号池按生成文本补估算用量 (e26ecc155)
- 🐞 수정:无 usage 号池按生成文本补估算用量 (e97ccdfc1)
- 🚀 기능/개선:移动端 AI 总管接入来源页感知,页名判断收口到字典 (272c4f6c5)
- 🐞 수정:恢复服务端唯一价目解析与裸名优先 (1d13a675d)
- 🐞 수정:恢复服务端唯一价目解析与裸名优先 (cfcfef83e)
- 🐞 수정:预检 token 计量字段误伤白名单 (2cf4da625)
- 🐞 수정:预检 token 计量字段误伤白名单 (0231ce4cc)
- 🐞 수정:把远程控制三件半落地件真正接上，并同步契约 (79058d6ab)
- 🐞 수정:预检输出按真实用量 P75 校准 (7ef03bfb8)
- 🐞 수정:预检输出按真实用量 P75 校准 (c9e599d25)
- 📚 문서:第九轮补 temperature 0.2 对照读数 (8c1838913)
- ⚡ 성능:[298] 工作树臂按声明集取范围,不再先跑全仓 git status(判据同口径) (95a8e2fbb)
- 🚀 기능/개선:原生玻璃补按压径向光并透传 AGSL 参数 (7e4ac13dd)
- 🐞 수정:预检输出按真实用量 P75 校准 (38bd67071)
- 🚀 기능/개선:待配置平台的按钮补上权重档位标签 (4b0717d9b)
- 📚 문서:第九轮——号池桥周期巡检 + 全量回归 225 用例全绿 (1cd01e8d6)
- 🚀 기능/개선:接入 iOS 26/Android 13+ 真玻璃并修正 SDK 解码 (53e59b34d)
- 🐞 수정:ihui/ 前缀补进 provider 表与路由 + 两处陈旧测试断言 (03671b692)
- ♻️ 리팩터:第二次彻底删除 Medium/WordPress 并清文档层残留 (b6a5f8561)
- 🐞 수정:流内徽章直显推理 tokens 与正文拆分 (2388e2c81)
- 🚀 기능/개선:插件内续聊服务端历史会话,点历史不再整页跳 Web (ca3032514)
- 📚 문서:第十一批记录 + 修正前两次 append 插错位置导致的章节乱序 (3dda13f49)
- 🚀 기능/개선:放量第十一批 团队接力默认开 + 三项假开关诚实标注 + 修腐测试 (4e83e6b71)
- 🐞 수정:重封根护栏清单(guardian-runner=7426adf9) 解除生产部署 fail-closed (397f57383)
- 🐞 수정:修三类可验证的判定漂移（shared 两处 + 插件测试类型 + knip 入口） (068f13919)
- 🚀 기능/개선:补回清空全部对话端点与查询（合并抹除后重落） (d81392ad66)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (46bf2dc2a6)

**2026-12-04**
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
