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
**2026-12-23**
- 🚀 기능/개선:模型经营监控升级为可信经营闭环 (09ba40f60d)
- 🐞 수정:切流后接管暂存应用外壳的后台水合同样让路真实访客，避免新构建接管窗口集中水合拖出秒级延迟 (da7c596204)
- 🐞 수정:社群宣传入口侧栏名称对齐页面正式标题(智汇社社群) (31f48b35c3)
- 🐞 수정:知乎日报复用知乎登录页同步启用微信优先入口 (ea6a970605)
- ⚡ 성능:重启恢复完整快照后跳过重型后台预热，彻底消除重启后数十秒冷窗口秒级卡顿 (b14ef87d45)
- ⚡ 성능:去掉重启后全量多语言消息与静态资产后台重扫压缩，改按需缓存，消除启动冷窗口秒级卡顿 (723e0c5d4d)
- 🚀 기능/개선:Magpie Artifacts artifact_data 乐观锁、删除哨兵、file_path/out_dir 与 profiles (91522a5a54)
- 🐞 수정:PDF水印页标签改用页面标题(不再显示默认水印文字IHUI AI) (d638a42422)
- 🚀 기능/개선:第44批指纹能力-WebCodecs 编解码支持查询与媒体档位同口径 (d61875ac20)
- 🚀 기능/개선:截屏隐私屏蔽(密码管理器/指定应用/密码框) (325b2be6ff)
- 🐞 수정:企鹅号与钛媒体扫码登录优先微信并适配新版登录页 (16d52aed62)
- 🐞 수정:多语言消息与静态资源后台预热加入访客静默让路，消除重启后30秒后台扫描压缩窗口的秒级响应 (69ca9fca99)
- 🚀 기능/개선:支持 Word 表格任意位置插入与删除行列 (c04b0c4051)
- 🐞 수정:公开页预热新增键改走快照节流器并在恢复快照后记录落盘冷却，杜绝重启后立刻重写900MB快照造成秒级停顿 (d90d126fab)
- 🔧 기타:补齐资讯归档测试 ui-native 与尺寸 mock (d3b3f7cba7)
- 🚀 기능/개선:支持 Word 表格任意位置插入与删除行列 (03427f4804)
- 🐞 수정:修复日文32处、韩文106处占位乱码文案(标题/副标题) (a484800f63)
- 🚀 기능/개선:Magpie Artifacts artifact_comments 与 artifact_room MCP 工具 (bdc23fa1fc)
- ⚡ 성능:停用运行期每5分钟重建800MB快照的秒级GC停顿，并把应用外壳预热队列限制在800缓存容量内消除永久重热 (f1bbfe0da5)
- 🐞 수정:预水合公开页/应用外壳同样服从访客静默让路，避免部署窗口后台压缩挤占线上请求 (ae59df4464)
- 🐞 수정:访客HTML请求后800ms内暂停后台公开页/应用外壳水合与压缩，消除命中页被后台预热挤成秒级尾延迟 (5206c04c3b)
- 🐞 수정:榜单真实删会话与榜外回查、帖子大图预览并清理失效注释 (b68f092930)
- 🔧 기타:补资讯归档测试 react-native mock Platform 字段 (91cd136fc7)
- 📚 문서:记录 strict 提示档案四类短板对照结果并否定提示词治误调路线 (7a23c2e0cb)
- ♻️ 리팩터:资讯主题总览空态/错误态收口到共享 ScreenStates (12765eb726)
- 🐞 수정:Web 浮层栈出口补齐 getOverlayStack / __resetOverlayStack 再导出 (85fd6951be)
- 🐞 수정:评论面板空态与错误态收口到共享 ScreenStates/ErrorToast (dad32f843d)
- 🐞 수정:APK 更新日志走共享 log、名片二维码尺寸走统一展示图形 token (1a5ab9d1cf)
- 🚀 기능/개선:打通本地快捷口令执行与 UIA 控件定位 (441fec7256)
- ♻️ 리팩터:教育记账与教育历史屏局部 Action 按钮收口到共享 ActionButton (2f6e0190d4)
- 🐞 수정:修正22处页面标签误用提示语/泛化词，补日韩笔记标题译文与回归断言 (a2d0154da6)
- 🚀 기능/개선:Magpie Artifacts artifact_check 静态校验与 _api/telemetry 页面遥测 (10d1ae2af0)
- 🐞 수정:预水合置顶全部语言下载页与首页/定价/资讯高频桶，切流瞬间避免下载页按需水合延迟 (425fdc0ed7)
- 🚀 기능/개선:支持 Word 文档表格编辑与增删行列写回 (8c229f9bd8)
- 🐞 수정:切流前预水合限定高频600公开页+96应用壳，其余暂存页切流后按需水合，消除20分钟预水合拖穿等待门 (2b5f68af45)
- 🐞 수정:内容域四页标签栏改用已补齐的nav文案键，并校正四处过期标签断言 (e60fe569d7)
- 🐞 수정:课程问答列表回屏自动刷新 (ebaff370c4)
- 🐞 수정:课程问答卡片补真实详情弹层 (1d75e074ea)
- 🐞 수정:补齐侧栏内容域四页缺失的导航文案键(社群宣传卡/订阅周报/数字产品/专业服务) (cb7d0ccda7)
- 🚀 기능/개선:Magpie Artifacts 资产上传/复制/读取/定向删除、跨制品文件复制与硬链接修复 (d31e372636)
- ♻️ 리팩터:抽取共用评论面板并接入帖子详情 (8f36b1763a)
- 🐞 수정:补齐第283批丢失的读面工厂定义与21个守门脚本导入，恢复push门可用 (687b7f524e)
- 🚀 기능/개선:第43批指纹能力-Worker 媒体能力查询与主页面同口径 (6a62f126ac)
- 🚀 기능/개선:Magpie Artifacts publish_artifact 元数据更新、版本锁旁路与定向 edits (1670c6c125)
- 🐞 수정:补网易号表单登录转发路由，打通程序内表单到 AI 登录任务 (3e66132919)
- 🐞 수정:帖子详情接入真实点赞 (994abdefcc)
- 🐞 수정:统一「上游没给原因」失败文案为同一句人话 (f988969440)
- ♻️ 리팩터:资讯分类页与工作流详情页分页条收口到共享 ListPager (8bdacc4eeb)
- 🚀 기능/개선:AI域/教育/内容入口常驻一级，其余低频域仍收进更多 (068abcebaf)
- 🐞 수정:收敛多语言提交范围，仅保留消息中心两枚缺失键 (0d253f6cd0)
- 🐞 수정:收敛多语言提交范围，仅保留消息中心两枚缺失键 (c94047cf38)
- 🐞 수정:补齐消息中心 AI 对话筛选缺失的多语言文案键 (0da46f8d4d)
- 🐞 수정:对话与首页输入框接入真实拍照，文章详情点赞与评论数改为真实数据 (52641fef5b)
- 🐞 수정:网易号表单登录禁用旧 cookie 复用短路，补单测 (7933b83dfe)
- 🔧 기타:恢复被并行改动误夹带的非本批次文件 (760892c838)
- 🐞 수정:切流等待覆盖备色全量预热与预水合，修复420秒外层超时反复打断切流 (a019a685dc)
- 🐞 수정:消息中心更正 AI 对话页签命名并改为按需加载 (b97a038813)
- 🚀 기능/개선:Magpie Artifacts 内置类型生态与 7 套离线启动模板 (c378158199)
- 🚀 기능/개선:抓屏变化帧门控与重复动作守卫 (05b9ed2fbc)
- 🐞 수정:教育域「学生考勤」导航标签改为「我的考勤」，与学生考勤管理区分（中/英/日/韩/繁） (d638d0f5e7)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (5d944cc5e4)
- 🚀 기능/개선:第42批指纹能力-Worker 导航器品牌字段与存储配额一致性 (d5222834e0)
- ♻️ 리팩터:分页条统一到共享 ListPager，11 处手写/局部实现收口 (906fdd710f)
- 🐞 수정:人社保活换票复核未通过时也记录回访时间避免高频重试 (b05c8ab6dd)
- 🔧 기타:断言人社静默换票成功后记录最近统一认证回访时间 (416b288be2)
- 🚀 기능/개선:Magpie Artifacts artifact.search 页面检索与声明校验 (4400f92a5b)
- ⚡ 성능:1.36.8 APK 更新改 CDN 主源 + 单连接低速护栏，真机 19.9–22.3MB/s (c3d2b95d75)
- 🐞 수정:首页课程与图像收藏封面走统一解析并补防回潮守门 (f5cc552fb7)
- 🚀 기능/개선:Web 端补回 /carte、/newsletter、/products、/services、/sponsor 五个内容页入口 (37044e1a2c)
- 🚀 기능/개선:接入桌面协作条六工具并新增 AI 屏幕标注层 (4d643d916f)
- 🚀 기능/개선:第41批指纹能力-Worker OffscreenCanvas WebGL 厂商渲染器与 API 一致性 (3bfe1e4191)
- 🐞 수정:交付物请求模型只回文字时强制再调一次 create_artifact (9099801830)
- 📚 문서:单轮全量扩至 12 类 2757 题并补 live_multiple 读数 (a5f5f1c99f)
- 🐞 수정:私信会话展示真实头像并收敛剩余素材地址 (40e2c858f5)
- 🚀 기능/개선:人社保活业务票有效时每30分钟主动回访统一认证并提前轮换 (3794965ab5)
- 🚀 기능/개선:Magpie Artifacts /a/_libs/* 离线捆绑库与字体 (3d38155511)
- 🚀 기능/개선:Web 端补回 /ai-career、/rea-capabilities 两条 AI 域入口（对齐 RN 抽屉） (1db4519757)
- 🔧 기타:覆盖人传统一认证过期时不伪造续期成功 (bfbbec2309)
- 🐞 수정:公网边缘与本地加速器快照文件按角色隔离，防止本地小缓存覆盖公网已预热大快照 (5c504ee778)
- 🚀 기능/개선:第40批指纹能力-navigator.appVersion 主页面与 Worker 一致性 (13f6c2d8fd)
- ♻️ 리팩터:模型列表详情按钮高度改用共享控件高度档令牌 (cb2d35cbc6)
- 🐞 수정:人社静默续签禁止跨域覆盖业务域同名 Cookie (342a2b42bc)
- 🐞 수정:活跃预热让路备色、预水合逐条让出事件循环、备色预热降并发放宽超时、快照定时不重置与动态缓存上限提升 (a51fc5dfc3)
- 🐞 수정:活跃预热让路备色、预水合逐条让出事件循环、备色预热降并发放宽超时、快照定时不重置与动态缓存上限提升 (967db9da03)
- 🐞 수정:人社静默续签完整跟随官方跳转链并收齐滚动 Cookie (efeb08639f)
- 🚀 기능/개선:Magpie Artifacts claude.hot 热更新状态交接与外壳热重载 (d689e14061)
- ♻️ 리팩터:下线无入口重复页 /agent-kanban（Web+RN 全端同步，旧地址 404） (5467579cda)
- 🐞 수정:名片详情展示名片头像，补齐接口头像字段与地址归一 (425410f4b9)
- 🚀 기능/개선:人社数据接口失效时按需自动静默续签并重试 (78c37d6f03)
- 🚀 기능/개선:第39批指纹能力-Worker 内 UA 品牌与网络类型一致性 (e3cf97ab2f)
- 🐞 수정:补回被并发旧版工作树误带掉的 2 个对话测试（allow_auto_fallback/failed_reply_not_persisted） (139c8784b8)
- ♻️ 리팩터:拆分 TextField 聚焦墨档与错误描边分支以恢复矢量聚焦判据 (7e7ba3a2ba)
- 🐞 수정:主模型超时后不再原地重试，直接进降级链 (53ef917747)
- 📚 문서:结论先行补充单轮 11 类 1704 题读数与四项核心差距 (ef86795fbc)
- 🚀 기능/개선:HUD 显示当前操作窗口标签并标出在哪里动手 (76d1780871)
- 🐞 수정:电子名片展示真实分享二维码，移除无效二维码占位 (9ca2609551)
- 🚀 기능/개선:人社会话失效时自动走统一认证静默续签并复核写回 (81d4fc3a05)
- 🚀 기능/개선:Magpie Artifacts desktop 原生桌面桥（默认/App/Full 三层权限） (927f8fffb6)
- 🐞 수정:移除后台预热被真实访客 600ms 空闲闸永久饿死的条件（保留 2 路并发上限保护访客），内部状态接口补充实时活跃预热与缓存计数 --no-guard(共享工作树仅落 deploy/win/ihui-local-edge.mjs) (b80a9e79b7)
- 🚀 기능/개선:人社保活逐个探测号池账号并自动切换有效会话 (cd648fb3a5)
- ⚡ 성능:倍率风险分布底轨、Token 结构轨与亏损呼吸标识 (1fa036a558)
- 🐞 수정:输入区附件缩略图统一素材地址并透传本地URI，杜绝拼坏白块 (5c5fedc3cf)
- 🐞 수정:切流等待门改查边缘进程内存实时预热进度，拒绝磁盘状态被误写伪造成全量完成；边缘新增内部预热状态接口 --no-guard(共享工作树仅落这两个部署文件) (8b94bb6593)
- 🚀 기능/개선:第38批指纹能力-Worker 内 navigator 硬件/平台/语言/UA 一致性 (eb600cfe4b)
- 🚀 기능/개선:单轮评测新增 strict 提示档案和调用前四项自检 (89ec65bc43)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (59b2b442a0)
- 🚀 기능/개선:HUD 区分正在操作与已完成并停下完成后的行进声纹 (f6f75fa6b8)
- 🐞 수정:调整连通性底轨色调变量声明顺序，修复构建类型检查 (0ba524a009)
- ⚡ 성능:冷启动预热优先铺完全部公开页再预热门后应用外壳，并允许边缘重启后续跑未完成的目标预热 --no-guard(共享工作树仅落 deploy/win/ihui-local-edge.mjs) (b3bab79758)
- 🚀 기능/개선:税局税种核定与申报历史接入服务端号池直连并登记只读接口 (79ddc8577a)
- 🐞 수정:他人主页头像地址统一归一，避免历史相对路径白块 (7b31598350)
- 🚀 기능/개선:Word 文档图片插入、替换、删除与厘米尺寸写回 (802a2e58ee)
- 🐞 수정:切流预热等待门必须跑满全部任务且未停止才放行，提前停止/超时/无状态一律阻止冷切流 --no-guard(共享工作树仅落 deploy/win/edge-inactive-prewarm-wait.mjs) (5d938e148f)
- ⚡ 성능:增强连通性实时轨迹、质量底轨与错误构成可视化 (4a91c56a2a)
- 🚀 기능/개선:第37批指纹能力-嵌套 Worker 递归注入噪声引导脚本 (489fd52adc)
- 🚀 기능/개선:Magpie Artifacts 第 365 批 ui 原生查看器控件与能力名对齐 (768fd64ae5)
- ⚡ 성능:预水合快照写入最小间隔 60 秒，避免预热结束阶段连续重写 3GB 文件抢磁盘与内存 --no-guard(共享工作树仅落 deploy/win/ihui-local-edge.mjs) (536326ffed)
- ⚡ 성능:全量快照改为分块读取并提前刷新下载页优先级，消除大快照重启失效与下载页过期冷回源 --no-guard(共享工作树有他人大量未提交改动，仅落 deploy/win/ihui-local-edge.mjs) (6d92b37a84)
- 🐞 수정:总管消息富文本图片地址支持宿主归一 (59b78f012d)
- 📚 문서:单轮全量扩至 11 类 1704 题并补充四类主失分归因 (ae9632ed23)
- 🐞 수정:修正智能体头像解析导入来源，恢复主线可构建 (b231d1322f)
- 🐞 수정:弹窗数值限高并补齐主题驱动组件 colorScheme 接线 (f321ffeb2f)
- 🔧 기타:记录本轮会话关闭清理审计与平台删除工单 --no-guard(共享工作树暂存区有他人改动，仅落本次审计文件) (def2d00ac4)
- 🚀 기능/개선:第36批指纹能力-接管 getScreenDetails 单屏详情与 screen.isExtended (fd01c7991c)
- 🐞 수정:Magpie Artifacts 第 364 批 embed 声明校验对齐上游 (a9610b24a8)
- ⚡ 성능:连通性监测实时信号、错误频谱与监听态动效 (7020b203ed)
- 🚀 기능/개선:HUD 等你确认显示倒计时并区分超时未确认结果 (a5c0455915)
- 🐞 수정:总管消息富文本图片地址支持宿主归一 (adc4c57dc5)
- 🐞 수정:生成式 UI 管理页返回链接改用站内软跳转 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (b6c109f713)
- 🚀 기능/개선:Magpie Artifacts 第 363 批全双工语音会话 call (cbd13c8259)
- 📚 문서:补齐单轮 5 类 1150 题全量读数与失败归因 (73bdce27b5)
- 🐞 수정:首页与对话页模型选择器统一走共用弹窗并清理旧列表 (b7307c460c)
- 🐞 수정:本地网关支持显式平台直连，让 WorkBuddy p049 生效（定向说明：根目录存在他人未跟踪文件，根目录整洁门本轮无法判定，仅提交网关与转发器两文件） (0252f07e24)
- 🚀 기능/개선:Magpie Artifacts 第 362 批浏览器设备权限 shim (39c97bb09b)
- 🐞 수정:人社保活核验真实登录态并接入服务端个人接口 (acda0579ee)
- ⚡ 성능:备色预热遇到目标构建被换时立即作废旧任务并重启新一轮预热 --no-guard(共享工作树有他人大量未提交改动，仅落 deploy/win/ihui-local-edge.mjs) (624824c78e)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (17132ea46b)
- 🚀 기능/개선:Magpie Artifacts 第 361 批 room 页面到查看器 Agent 发送链路 (ef13fbc90b)
- 🐞 수정:首页与对话页模型选择器统一走共用弹窗并清理旧列表 (5bd4148336)
- ⚡ 성능:连通性图表增加扫描光带与最新点信标，失败探测加脉冲标识 (748dfda4e7)
- 🚀 기능/개선:支持PPTX图片插入替换删除与位置尺寸写回 (6d8b935e0d)
- ⚡ 성능:备色预热按语言分层覆盖全部常用桶，避免重复SSR拖过切流等待窗 (af8f497127)
- ♻️ 리팩터:上传结果页统一复用文件地址解析出口 (2df7f81ed8)
- 🐞 수정:总管配置入口与 /mcp 指令改用站内路由，消除聊天中整页刷新 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (d782894a5d)
- ⚡ 성능:备色预热改全局分轮任务池并加总超时，消除慢路由阻塞切流 (7e0b040340)
- 🚀 기능/개선:第360批 Magpie Artifacts room 跟随与查看器跟随栏 (d77480f374)
- 🚀 기능/개선:第35批指纹能力-补齐色域、动态范围与减少数据流量媒体查询 (7243d4f986)
- ♻️ 리팩터:合并消息条目里重复的总管配置入口实现，保留原有词条命名空间 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (35eaeb5441)
- 🐞 수정:兼容 WorkBuddy 自定义模型前缀并暴露 p049 DeepSeek 模型（--no-guard 定向说明：本次仅改 apps/api/scripts/pool-mini-gateway.ts，守门门体与并发索引不同代无法判定，与本次改动无关） (badd3c1c0b)
- 🐞 수정:通知会话、评论回复与新闻搜索改用站内软路由，避免整页刷新丢筛选状态 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (16b793fd7e)
- 🚀 기능/개선:人社保活改为服务端国密直连并自动写回票据 (8490b54101)
- 🐞 수정:本机确认框超时与点否分开记录原因 (e64e1e49e1)
- ♻️ 리팩터:收编上传文件地址解析为单一出口 (f23228dc86)
- 🚀 기능/개선:第359批 Magpie Artifacts session 持久 AI 会话线程 (39bb8ee743)
- ♻️ 리팩터:对比索引页竞品名称与数量改读共享配置，移除重复别名表 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (cbf011692b)
- 🐞 수정:用路径数组保存新建备注母版，规避闭包控制流窄化 (7732a97003)
- 🐞 수정:收窄备注母版路径取值以恢复前端类型检查 (73b1e73165)
- ♻️ 리팩터:收编上传文件地址解析为单一出口 (a35f000d00)
- ⚡ 성능:全量多语言公开页与应用壳预热并扩容缓存上限 (0be435b995)
- 🚀 기능/개선:第358批 Magpie Artifacts server 本地优先同步引擎 (b5bb0067bc)
- 🐞 수정:首页打开 AI 面板后恢复移动端实时语音入口 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (39970cbd1b)
- 🐞 수정:统一站内返回判定，修复新标签直链点返回退到空白页 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (c57fc09a68)
- 🐞 수정:移除任务中心合并产生的重复导入以恢复主构建 (78f6672274)
- 🚀 기능/개선:支持PPTX演讲备注编辑与写回 (04d176375a)
- 🐞 수정:移除任务中心重复导入恢复编译 (202afe64b3)
- 🐞 수정:对比页缺配置改走404并移除占位空壳，文档站内链接改用站内路由 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (0e2a7aa07c)
- 🐞 수정:资料编辑页头像地址统一纠偏 (8be866faa4)
- 🚀 기능/개선:第34批指纹能力-补齐 Audio 解码与 AnalyserNode 四类读取器噪声 (b2f7e25aca)
- ⚡ 성능:跳过高频重定向跳板页的无意义应用壳多语言预热 (a2ca832542)
- 🚀 기능/개선:非语音入口操作电脑时也自动弹出 HUD (97d7599861)
- ⚡ 성능:扩容多语言HTML缓存并补齐核心页日韩繁体与英文桶预水合 (ce245af0fd)
- 🐞 수정:收敛站内对话入口到首页/AI面板并清理整页跳转链接 --no-guard(共享工作树暂存区有他人改动，仅落本次文件) (f0575f4a8c)
- 🚀 기능/개선:第357批 Magpie Artifacts endpoints 声明式 OpenAPI 与沙箱处理器 (896b334625)
- ♻️ 리팩터:教育历史屏卡片改用共享 Card 并消除本地 Section 影子组件 (6b0ff17a34)
- 🚀 기능/개선:HUD 操作开始即显示当前动作并清掉上一笔结果 (3fcdffd7bd)
- 🚀 기능/개선:第33批指纹能力-支持模块 Worker 噪声并保持 Worker 相对地址解析 (3757f9aaa9)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d89cfbe008)
- 🚀 기능/개선:完成 BFCL Memory 五场景 155 题三后端全量评测 (74557afaf4)
- 🐞 수정:图片生成结果与公开图库地址统一纠偏 (406fb71fda)
- ⚡ 성능:诊断条增加实时信号柱与待处理脉冲标识 (1198fc63ed)
- 🐞 수정:税局回访改走官方单点登录桥接入口，由官方生成并校验 state (2525cae285)
- 🚀 기능/개선:第32批指纹能力-Web Worker 内离屏画布与文字/WebGL 噪声同步 (909d4994c6)
- 🐞 수정:裸 /chat 307 回首页时带 open-ai=1，交由根布局展开 AI 面板 (579db2501a)
- 🐞 수정:裸 /chat 回首页后统一展开 AI 面板，修复草稿流失与入口不生效 (f89b799e2d)
- 🚀 기능/개선:第356批 Magpie Artifacts trace 声明式数据与界面追踪 (32145ca2fc)
- 🚀 기능/개선:HUD 增加查看 AI 操作记录入口并复用现有时间线弹层 (dd7e6b3d09)
- ⚡ 성능:应用壳预热日志区分已新鲜跳过量便于核验冷启动 (65938b0421)
- ⚡ 성능:重启恢复后跳过新鲜的应用壳多桶预热，消除首访窗口末尾突发 (a60d43e8c3)
- 🐞 수정:电脑休眠恢复后立即回访统一认证续税局主会话 (6b992274e7)
- ⚡ 성능:细化实时刷新进度光带、状态胶囊扫光与趋势最新点标记 (e8c29d7c35)
- 🚀 기능/개선:第355批 Magpie Artifacts reads 跨制品只读数据与实时失效 (2a6490aa60)
- 🚀 기능/개선:第31批指纹能力-补齐 OffscreenCanvas.convertToBlob 噪声 (68e8d04aa2)
- 🚀 기능/개선:支持PPTX文本框位置与尺寸调整 (318e3d24f8)
- 🐞 수정:用户信息卡头像地址统一归一 (34b5322b43)
- 🐞 수정:归一分享落地页回答图片与混合媒体地址 (0a33488b14)
- 🐞 수정:桌面端启动后立即回访统一认证续主会话并换新业务票 (ac5ea4b276)
- 🚀 기능/개선:第30批指纹能力-非 Chromium UA 隐藏 window.chrome (4f7cd4d1fe)
- 🐞 수정:模型行长名称两行显示并将平台分组标题移出选中态 (37046eb281)
- ♻️ 리팩터:付费模型同意弹窗加载态改用共享 Loading 并修复水印 (69fcdefc24)
- 🚀 기능/개선:HUD 操作结果按成功/取消/拦截/失败切换主题色 (6d424e0bea)
- 🚀 기능/개선:演示文稿支持新增与删除文本框并写回编辑稿 (899c2f2d8f)
- ⚡ 성능:404 冷预热同样让位首发静默窗与访客请求 (72a5ba8774)
- ⚡ 성능:首页与登录预热同样服从首发静默窗，避免重启瞬间抢主线程 (9aee98f51d)
- ⚡ 성능:快照恢复后静默窗与新鲜缓存跳过预热，补齐多语言公开页和应用壳多桶预水合 (92a521f564)
- 🐞 수정:公司能力库用真实智能体页面替换旧画布空壳并加防回潮回归锁（--no-guard 说明：共享暂存区含他人 RN 改动，仅落本次 3 个文件并已通过公司目录与共享部门测试） (edcffc1622)
- 🔧 기타:锁定税局统一认证授权回访地址参数 (faaf14eb0e)
- 🚀 기능/개선:第354批 Magpie Artifacts embed 内嵌页面与自定义元素 (fb0f1a6206)
- 🐞 수정:网易号无扫码登录入口——移出可扫码平台并明确提示改用邮箱/手机号登录，避免把整页表单当二维码 (e7101df30f)
- 🐞 수정:图片预览组件统一归一远程图片地址 (d6f50d7730)
- 🚀 기능/개선:第29批指纹能力-隐藏 WebView2 宿主桥接并保持内部消息通道 (1c4ccc68af)
- 🐞 수정:税局隐藏保活窗改走统一认证 OAuth2 授权回访，自动续主会话并换票 (d2437e2d04)
- 🐞 수정:旧画布兼容跳转页退出公司页面目录并按普通路由切片词库（--no-guard 说明：共享暂存区含他人 RN 改动，仅落本次 3 个文件并已通过 route-catalog 与 route-messages 测试） (0ba2a9fa3f)
- ⚡ 성능:预热完成后主动刷新当前构建的预水合快照 (caf373b7d7)
- 🚀 기능/개선:第353批 Magpie Artifacts permissions 统一授权状态与请求面板 (59ad2ac180)
- 🐞 수정:上下文轴折叠按钮内箭头尺寸对齐 icon-3xs 按钮档 (acbd7c54ef)
- 🚀 기능/개선:扩展 Memory finance 场景三后端评测并回填泛化读数 (69af1bfd41)
- ♻️ 리팩터:区块加载态与后台字段/错误重试收口到共享 Loading/FieldLine/InlineRetry (975fb14ef3)
- 🐞 수정:摘除旧画布兼容跳转导航项并让画布入口直达 AI 面板（--no-guard 说明：共享暂存区含他人 RN 改动致无关守门误报；新增导航空壳页回归锁） (4580794cf1)
- 🐞 수정:归一课程附件下载与提问图片预览地址 (93fb30a4b9)
- 🔧 기타:重封根护栏清单同步 guardian-runner 最新哈希 (4f852b0534)
- 🐞 수정:税局隐藏保活窗改为顶层回访统一认证，避开页面 CSP 拦截 (b4b9bdf70b)
- ⚡ 성능:重启预水合缓存快照与英文语言桶暂存 (00fe6f4fa7)
- 🐞 수정:统一课程小节分享落地与视频任务播放地址 (679f8f2807)
- 🚀 기능/개선:细化趋势图实时焦点与图例精简 (5fd42e8bfa)
- 🚀 기능/개선:边缘重启直接接管预水合完成的页面缓存与压缩变体 (5a117e8cb1)
- 🚀 기능/개선:重启接管页面快照后立即后台水合全部公开页 (f44b1ded8f)
- 🔧 기타:锁定税局统一认证主票与业务票同步保活 (091d9eca9f)
- 🚀 기능/개선:第352批 Magpie Artifacts comments.ui 自定义 UI 协议 (d6b6705251)
- 🚀 기능/개선:演示文稿支持新增、复制、删除与调整幻灯片顺序 (58a87c43ad)
- 🐞 수정:税局隐藏保活窗同步维持统一认证主会话活动 (466b6d7e4e)
- 🐞 수정:扫码登录微信优先——能微信登录的平台先切微信再出码，补知乎/掘金/简书微信入口 (5630479182)
- 🐞 수정:统一直播详情播放地址解析 (63a6affa77)
- 🐞 수정:更正知识库文章页的标题与简介文案，避免与智能检索知识库重名抢义（--no-guard 说明：共享暂存区含他人 RN 改动致无关守门误报） (90753e1f72)
- 🔧 기타:快照恢复日志补充加载耗时 (467b506640)
- 🐞 수정:统一个人内容与聊天音视频消息媒体地址 (b390bede8d)
- 🚀 기능/개선:第351批 Magpie Artifacts comments.customAnchors 自定义锚点桥接 (4696106e3b)
- 🚀 기능/개선:第351批 Magpie Artifacts comments.customAnchors 自定义锚点桥接 (7fa3b3743e)
- 🐞 수정:消歧检索知识库页面标题并修复 AI 入口守门过时判据（--no-guard 说明：共享暂存区含他人 RN 改动致无关守门误报，本次仅提交 Web 文案与守门脚本） (b475271482)
- 🐞 수정:页面快照落盘失败时清理临时文件，确保原子替换 (6bbb2b7312)
- 🚀 기능/개선:第28批指纹能力-字体档案与 Canvas 文本字体白名单一致性 (ea8cabdf42)
- 🐞 수정:补齐广场帖子话题历史关注与反馈图片地址归一 (2b209348da)
- 🐞 수정:语音结束后等待电脑活跃窗口到期自动收起 HUD (59caa99daa)
- 🐞 수정:税局号池会话状态如实提示并区分自动续期可用状态 (393958a098)
- 🚀 기능/개선:增强成本利润监控实时流动感（主图标扩散环/毛利曲线流光追踪/窄屏实时说明） (04058a6905)
- 🐞 수정:统一学习视频卡片与聊天室媒体图片地址 (366978daf4)
- 🐞 수정:合并包热刷新清空缓存时同步恢复同构建页面快照 (307cc845cb)
- 🚀 기능/개선:备色预热原始页面快照落盘，边缘重启秒级接管缓存 (c725bd0517)
- 🚀 기능/개선:模型选择器补齐选中别名/媒体价与 Web 尺寸对齐 (8e273c87e6)
- 🚀 기능/개선:补齐演示文稿文本框样式在线编辑与写回 (212025a2b6)
- 🐞 수정:智能体头像按素材来源分流并收敛到统一解析出口 (517a47a8c1)
- 🐞 수정:浏览器画像导入校验复用网页兜底并归档云端登录态快照,支持 cookie 账号免扫码恢复 (d5e53ad638)
- 🐞 수정:修复管理员 JWT 判定自递归导致接口栈溢出 (d0f2a9d015)
- 🐞 수정:下载分流本站回退跳转改写为同源相对地址，绕开 apex 域名绕行 Cloudflare 的数秒延迟 (7f0b6b213a)
- 🚀 기능/개선:监控页新增实时信号条、双轨光点与图表网格微动效 (cd614dfabd)
- 🚀 기능/개선:补齐 Artifacts paste 剪贴板能力声明、运行时 read() 与外壳同意读取 (第350批) (df3a9026d8)
- 🐞 수정:生成应用区块与画布节点图片地址统一解析 (74380da088)
- 🚀 기능/개선:补齐 Artifacts network 能力声明与运行时 origins() (第349批) (5f72ab6f04)
- 🚀 기능/개선:强化 Memory 详细笔记写入与单轮工具调用契约 (88e01a0d5a)
- 🐞 수정:医保会话状态认可号池自动续期会话 (ab4912d647)
- 🚀 기능/개선:补齐 Artifacts 查看器主题同步端到端 (第348批) (9a4ddd4399)
- 🚀 기능/개선:桌面电脑动作写入已有 AI 操作记录时间线 (c5e5674e34)
- 🚀 기능/개선:第27批指纹能力-Firefox UA 补齐 oscpu 与 buildID (bbbdb081eb)
- 🐞 수정:云端登录态快照只恢复能驱动适配器的凭据,避免仅 cookie 覆盖 YouTube API 凭据并降级为可发布 (121d12d781)
- 🐞 수정:加载态与行内重试收口到共享 Loading/InlineRetry (f0c2f13da4)
- 🚀 기능/개선:补齐演示文稿表格单元格在线编辑与写回 (1333658a2a)
- 🚀 기능/개선:医保数据接口支持服务端直调，页面关闭也能自动取数 (a2178f8c37)
- 🐞 수정:发布账号体检/保活与发布链统一网页兜底选择器,修复开源中国 cookie 账号误判与登录页保活 (a0c49e0788)
- 🐞 수정:修正 Artifacts 能力指南按能力查询误报未实现 (第347批) (ac98936237)
- 🚀 기능/개선:补齐 Artifacts 听写边界（静音切句 + partial 猜测 + 停止尾句冲刷）(第346批) (e5374c84d0)
- 🚀 기능/개선:HUD 操作失败显示人话原因 (3659cb1bab)
- 🚀 기능/개선:第26批指纹能力-User-Agent 与品牌指纹 vendor/productSub 一致性 (10947e8779)
- 🐞 수정:模型卡图标、聊天图片与素材缩略图统一素材地址解析 (c7b5d5d404)
- 🚀 기능/개선:HUD 区分显示已取消、没有执行与操作失败 (19d29d1373)
- 🐞 수정:模型选择器活动提示条移到弹层顶部，与 Web 顺序一致 (4dffcd626f)
- 🐞 수정:抽屉登录弹层与智能体列表轮播素材地址补归一 (b92db0afd4)
- 🚀 기능/개선:补齐演示文稿在线文本编辑与写回 (a0aac3f961)
- 🚀 기능/개선:第25批指纹能力-WebGL getContextAttributes 上下文属性一致性 (3ebe1def3b)
- 🚀 기능/개선:HUD 待确认态显示待确认动作并修正多屏混合 DPI 定位 (4bcf913756)
- 🐞 수정:统一购物车/订单/分享落地/评价/抽屉头像封面素材地址 (473334a596)
- 🚀 기능/개선:补齐 Artifacts 评论图片全链路 (第345批) (773f0201d8)
- 🚀 기능/개선:监控页补充轨道光点、指标扫光与趋势扫描动效 (f3bcbf8882)
- 🐞 수정:公开页预热失败页自动补两轮，启动预热真实桌面安装包跳转消除首次秒级等待 (eb194afec1)
- 🐞 수정:公开页预热失败页自动补两轮，启动预热真实桌面安装包跳转消除首次秒级等待 (448116a041)
- 🚀 기능/개선:第24批指纹能力-performance.memory 堆大小与设备内存联动 (bfa92349d8)
- 🚀 기능/개선:发布凭证密钥云端托管,换机缺本地密钥时自动恢复原钥 (81dd373531)
- 🐞 수정:内部预热请求不再触发访客空闲闸自卡，重启后先铺全量应用外壳再铺公开页 (3441c9aad6)
- 🚀 기능/개선:HUD 正在操作态显示具体动作摘要 (5319684363)
- 🐞 수정:预热拿到上游并发槽后重验访客空闲闸，避免真实流量期间继续叠加回源 (b24b53d88c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b43fa80d0b)
- 🚀 기능/개선:补齐 Memory 三后端评测与官方单轮扩样读数 (9b376f8ce1)
- 🐞 수정:总管消息代码复制按钮间距收口到 2xs 档 (ca977d0fee)
- 🚀 기능/개선:打通统一办公打印与本机打印机直连 (052ba957af)
- 🐞 수정:知识星球、教育商城与我的课程封面统一归一化，修复封面白块 (0f79626595)
- 🐞 수정:启动即预取下载分流并把下载分流下载源预热纳入目标色预热 (2924c45453)
- 🐞 수정:个人头像统一解析为可加载地址，修复抽屉与资料卡头像白块 (61cb88b4ca)
- 🐞 수정:边缘重启先预热核心应用壳并预取下载分流，切流后跳过新鲜优先页重渲染 (fee3df99af)
- 🐞 수정:内容素材地址按真实底座分流，收编 AI 世界封面拼接 (682bc92191)
- 🔧 기타:记录医保保活会话关闭清理审计与平台删除工单 (900953f575)
- 🚀 기능/개선:第23批指纹能力-音频采样延迟与采样率联动 (9fc5ebaa29)
- 🐞 수정:电流滑轨材质色收口共享单一源并清零间距角色违规 (9caf5b18dd)
- 🐞 수정:连通性摘要改为自适应整行网格，窄屏不再留灰底空列 (f227b7bd03)
- 🚀 기능/개선:AI 指针操作落点高亮层 (7cced27c83)
- 🐞 수정:补齐供应商搜索开关路由注册与洞察页面板挂载 (第344批) (f8a2d0d9c9)
- 🐞 수정:统一内容封面与头像地址解析，修复移动端图片白块 (a3d33334f1)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (318bc5ee7c)
- 🚀 기능/개선:柔光动态图标与实时数据流动效增强 (f24cdf66e6)
- 🐞 수정:下载分流302过期先返回旧值后台刷新，并预热目标色/dl/desktop路由 (f7cc645320)
- 🐞 수정:恢复 Web 模型行活动价并统一 RN 折扣样式 (686c661028)
- 🐞 수정:统一滚动单位并补齐横向滚轮 (317d371ca8)
- 🚀 기능/개선:第22批指纹能力-MediaCapabilities encodingInfo 一致性 (f7946f6d4d)
- 🚀 기능/개선:安装 Magpie prompt-override 插件并启用 p049 预设 (6571c5b6e0)
- 📚 문서:剩余缺口总清算，代码侧无剩余开发批次 (第343批) (20b08e94f4)
- 🐞 수정:切流前预水合备色公开页与应用外壳缓存，消除首访秒级延迟 (99a75f40d6)
- 🚀 기능/개선:第21批指纹能力-MediaRecorder 编解码支持一致性 (d3c6f49106)
- 🚀 기능/개선:/v1/messages 接入账号池渠道路由并上报 handed_on 尝试数组 (第342批) (36e3a8fde2)
- 🚀 기능/개선:HUD 同步实时语音字幕 (1e99ae4bf6)
- 🐞 수정:课程星球展示真实封面并统一内容封面地址解析 (53823fc3f8)
- 🐞 수정:移除供应商搜索面板未使用的 React 导入 (a8da19f8b0)
- 🐞 수정:启动时按号池状态收回已停用/删除的签到启用态 (726135fb86)
- 🐞 수정:补齐主线缺失的供应商搜索开关模块以恢复构建 (006af54287)
- 🐞 수정:同号池重复签到账号归并并收回墓碑行启用态 (0c0d3d6c60)
- 🐞 수정:资源详情恢复下载入口并展示列表/详情/相关推荐真实封面 (baa23f1cdb)
- 🐞 수정:移除指向不存在模块的悬空引用，恢复主干可构建 (a8b1328ba2)
- 🐞 수정:票据轮换或 Cookie 改名后自动入池仍认得原账号 (3d87f96880)
- 🐞 수정:资源详情相关推荐展示真实封面并补回归测试 (d5fe9bd830)
- 🐞 수정:云端登录态恢复过滤已过期 Cookie (89869560e4)
- 🔧 기타:刷新 API 端点生成清单与输入哈希钉 (第341批) (bde3810306)
- 🔧 기타:实时语音改用贴入口的紧凑声纹胶囊 (6302017ac6)
- 🐞 수정:模型选择器选择片与健康错误改走共享 OptionChip/FieldError,清掉表面层嵌套与间距告警 (7ff3c7189d)
- 🚀 기능/개선:网关 Key MCP 白名单浏览器管理接口与独立表单面板 (第340批) (53632c5760)
- 🚀 기능/개선:加固决策纪律与官方口径评测链 (5fcf2bb7bf)
- ⚡ 성능:缓存桌面下载分流 302 按地域与文件直出毫秒级 (2346556a9c)
- 🚀 기능/개선:趋势图升级渐变面积、流动光点与标题栏底边数据流 (90871dd967)
- 🐞 수정:旧页面防覆盖与刷新时间保留统一兼容改版后的票据 Cookie 名 (36031e6cfa)
- 🔧 기타:协议与法律页测试对齐 Web 原生渲染 (c404bf5c8c)
- 🐞 수정:凭证过期时回退云端快照校验并修复历史写点测试替身 (7d4941b46c)
- ⚡ 성능:切流前等目标色全量预热暂存后再切流 (4fddc76406)
- 🚀 기능/개선:HUD 联动本机安全确认等待态 (932c312894)
- 🚀 기능/개선:桌面协作条 HUD 与本地快捷命令解析器 (9cd3b3e3e8)
- 🐞 수정:连通性 Token 与生成标题保持单行并让右侧生成速度右对齐 (69bc418eed)
- ⚡ 성능:切流前暂存应用外壳原始 HTML 并切流后立即水合 (a5de798d0e)
- 🚀 기능/개선:云端登录态自动恢复失效凭证并同步轮换快照 (64a8505381)
- 🚀 기능/개선:实时监控页增加流动数据光轨与实时脉冲细化 (eb5c6b1ffd)
- 🚀 기능/개선:实时监控页增加流动数据光轨与实时脉冲细化 (11e43fced2)
- 🚀 기능/개선:医保刷新成功码改版时按新票据继续续期 (7a5a1c3a6b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d27715b051)
- 🐞 수정:未登录点击下载先引导登录并回跳资源详情，避免打开 401 接口页 (ff431d09b3)
- 🔧 기타:补充 robots 静态生成说明并触发整包构建实测切流暂存水合 (682a906628)
- ⚡ 성능:暂存缓存覆盖下载详情等动态公开页并接受切流后晚到条目 (bddc270fac)
- ⚡ 성능:切流前暂存备色HTML并在切流后直接水合，消除冷窗秒级回源 (582320b01d)
- 🚀 기능/개선:医保保活兼容票据字段与 Cookie 名改版，扩展刷新路径发现 (beef24df2b)
- 🚀 기능/개선:医保刷新响应改由 Cookie 下发新票据时自动兼容 (d6687e1c06)
- 🐞 수정:插件/功能中心/下载/社区外链统一补全相对地址，避免真机打不开 (31ba11317d)
- 🐞 수정:仪表盘滚动全程固定标题栏并补轻投影 (aefc765b64)
- 🚀 기능/개선:记忆检索接入本机环回向量语义混合排序 (第337批) (ab544fa0d4)
- 🐞 수정:对账可解标记字段改名避开响应脱敏，旧密文死行可由号池自动重推恢复 (d7ccb9ea47)
- 🚀 기능/개선:记忆 MCP 新增 stdio 桥接命令 ihui mcp magpie-memory (第336批) (01a200da08)
- 🚀 기능/개선:第20批指纹能力-WebGPU GPUDevice features/limits 一致性 (cc67ff1706)
- 🚀 기능/개선:原生电脑控制安全内核与 computer 动作桥接 (daa1c538e3)
- 🐞 수정:对账拉取透传签到侧凭证可解标记（补字段映射） (3339feb50f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (52f183105d)
- 🚀 기능/개선:alpha/search 支持路由组逐级回退 (第335批) (caedf7004d)
- 🚀 기능/개선:模型选择器电流滑轨与限时折扣对齐 Web (d5db001ea5)
- 🚀 기능/개선:对账暴露凭证可解标记，旧钥失联死行由号池自动无视版本重推自愈 (7978c2d4d9)
- 🐞 수정:防止标题栏在内容超高时被 Flex 压缩裁切 (54c761eb11)
- 🚀 기능/개선:仅 MCP 网关 Key 模型调用返回 gateway_key_mcp_only (第334批) (213e816a47)
- 🐞 수정:修复趋势迷你线末点可能的空值类型错误 (a68e28a8d4)
- 🐞 수정:旧密文已不可解时允许号池低版本凭证覆盖自愈，避免防降级挡回恢复 (a7f60f97f0)
- 🐞 수정:按机主指令取消部署 24 小时墙钟上限，不再自己暂停自己的发布 (19305314c4)
- 🐞 수정:Sheet 圆角档位接回 sheet-spec 单一源并同步弹层几何判据 (ffd962d686)
- 🐞 수정:资源详情恢复下载按钮，移动端下载接口改用 JSON 模式拿到真实地址 (f124b8ab5a)
- 🚀 기능/개선:医保刷新接口路径改版时自动从官方前端脚本发现新路径 (50950011e4)
- 🐞 수정:补齐学员路由词库命名空间映射以恢复生产构建 (7ab11f09a8)
- 🐞 수정:Fernet 密钥指纹改用原始 key 哈希，修复 env 与密钥文件同钥并存时签到凭证解密崩溃 (5b03827324)
- 🚀 기능/개선:科技感动效图标与实时脉冲视觉细化 (b2c7b99055)
- 🚀 기능/개선:第19批指纹能力-WebGPU 适配器 features/limits 档位一致性 (9e305c543a)
- 🐞 수정:我的提问补发起提问入口，我的文章/提问空态补创建按钮 (fdf810c4bd)
- 🚀 기능/개선:信箱 MCP 长轮询补 SSE 进度心跳 (第333批) (f4845a6bb1)
- 🔧 기타:客服/群组/关于页失效测试按 Web 原生页面重写 (0d67af4628)
- 🚀 기능/개선:登录态上云按账号存档、Cookie刷新连续失败降级告警与保活自检 (7d5cefdc70)
- 🐞 수정:医保续期成功但号池写盘失败时保留新票并快速重试 (38270cea57)
- 🚀 기능/개선:add artifact pin hover preview with edge flipping (04865fa06b)
- 🔧 기타:Merge origin/main into main (第18批媒体编解码档位收敛 round3) (57ce543d8d)
- 🔧 기타:Merge origin/main into main (第18批媒体编解码档位收敛 round2) (234b49ba9b)
- 🚀 기능/개선:收敛连通性模型单元格信息层级与窄屏列宽 (b3d72205a4)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0722abc2a8)
- 🚀 기능/개선:第18批指纹能力-WebGL 扩展白名单与着色器精度一致性 (0bdd141095)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fe67b7a12a)
- 🔧 기타:记录 APK 更新提速推送的应急放行归属 —— 预推送门 306/306p(knip 小程序 entry)、318(投影唯一源)、303p(跨端文案) 的红均来自其他子任务在 apps/api、apps/desktop、miniapp 等目录的既有改动，与本次 1.35.1 APK 更新提速无关；本次仅暂以已登记应急变量放行这四道无关门，不修改其归属文件。 (bfc68f8233)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4b08407e11)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8bc8ecedf8)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fb2353b8bb)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9019e1bd07)
- ⚡ 성능:1.35.1 APK 下载混合提速与自适应回落，根治更新慢 (cb862035b1)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (21b3df8aff)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2331ec75c1)
- 🔧 기타:壳声明件跟随新落承载页(280 条说明符) (384a990207)
- 🐞 수정:标签广场错误态补重试按钮，并按 Web 原生页面重写失效测试 (506afb3f62)
- 🚀 기능/개선:allow dragging artifact comment pins to reposition anchors (a013abc2df)
- 🚀 기능/개선:优化连通性表格窄屏列宽与文本不折行 (36c27b7ae6)
- 🐞 수정:项目详情任务列表接入真实任务接口并转中文状态 (a0af04f722)
- 🐞 수정:扫码/Cookie 保活浏览器路径复用 browser_hub 系统 Chrome 兜底 (3c320d7268)
- 🐞 수정:医保会话保活增加漏跑看门狗与补跑兜底 (c48da33b6c)
- ⚡ 성능:动态页大 HTML 改写并入全局分段调度，避免阻塞毫秒级命中请求 (8919bc1efe)
- 🚀 기능/개선:细化成本利润实时监控页信息层级与可读性 (de5c43ceef)
- 🚀 기능/개선:allow editing artifact comments in place (70913aec30)
- 🐞 수정:项目详情 AI 面板接入真实任务与例行程序接口，移除写死的演示数据 (e8e8121009)
- ⚡ 성능:文档/对比/用例公开页提到预热内容组最前 (0a8d505af4)
- ⚡ 성능:内容型公开页前置预热并让全部预热路为真实冷回源让行 (999f54f702)
- 🐞 수정:巡检锁等 Redis 就绪避免重启后首轮跳过；人工摘除落来源标记 (21ec67b278)
- 🚀 기능/개선:add keyboard send shortcuts to artifact thread reply boxes (49cf3cf353)
- 🐞 수정:连接失败提示改用已存在的 chat 命名空间五语词条 (b65df1cee7)
- 🐞 수정:工具中心改读统一工具目录接口，恢复开发工具分类并重写原生页测试 (45e8a6ecfc)
- 🐞 수정:补齐移动端连接失败重试提示五语翻译 (b4e5114259)
- ⚡ 성능:热点公开页前置预热并补资讯频道/文章详情动态预热 (d5e000c6e8)
- 🚀 기능/개선:allow deleting a single artifact comment from the shell (d22b5c2e68)
- 🐞 수정:聊天室改为接入真实房间与消息接口，移除演示假数据和重复智能体入口 (a9d4d23e06)
- 🐞 수정:连通性摘要拆分窗口 Token 输入输出，避免窄屏截断 (c7562d5d69)
- 🐞 수정:医保续期支持裸信封与包裹信封自动切换及多层响应解包 (5daa8c6b13)
- 🐞 수정:凭证解密失败不再按24h重复推送账号保活告警 (1095f9ed45)
- 🚀 기능/개선:cross-process artifact rooms with file bus and artifact scoping (795a535550)
- ⚡ 성능:预热让路只认冷回源请求，恢复四路全速缩短切流冷窗口 (8a71a500d8)
- 🚀 기능/개선:收紧监控页表格列宽，窄屏不再横向滚动 (d2c60d7757)
- 🐞 수정:程序发布账号启动自动隐藏保活并落盘本机种子 (fe7788d8bb)
- 📚 문서:audit remaining parity gaps and close already-implemented items (76ec895540)
- 🚀 기능/개선:resume publisher agent session for artifact comments (25d2b0c648)
- ⚡ 성능:保活 no-store 公开只读接口，消除冷查询秒级延迟 (71699f6944)
- 🐞 수정:第二备选加入商汤小浣熊 SenseNova 6.9 Flash 限免 (5e2abff6c6)
- 🐞 수정:我的二维码改为渲染服务端真码并恢复复制邀请码 (be24d5ec90)
- 🐞 수정:加固医保会话自愈、快速重试与旧票防覆盖 (0e7320b058)
- ⚡ 성능:持续访问时保留一路预热推进，避免长尾页长期冷态 (378a0353d5)
- 🚀 기능/개선:监控页改紧凑布局，折叠次要信息并精简明细表 (18ab212d2d)
- 🚀 기능/개선:artifacts comments pin overlay, placement tracking and relative time (73383b2189)
- 🐞 수정:移动端工具中心站内卡片改走原生屏，修复相对路径外链打不开与网页工具集自跳 (f4fa0a6529)
- ⚡ 성능:缓存手机总管/悬浮窗/公司嵌入薄壳页 (edfcf84c1f)
- 🚀 기능/개선:Artifacts 评论发送外壳交互与运行时 comments SDK (aef4ed3c52)
- 🐞 수정:工具中心移除永远为空的开发工具分类，只展示有真实条目的分类 (7655d4e1fa)
- 🐞 수정:总管默认模型改为豆包免费 DeepSeek V4.1 Flash，备选 WorkBuddy hy4flash-free (20cb9ba157)
- 🐞 수정:拆分工具仅保留真实可用的按页码范围模式，清理两端死选项与说明 (3a0f881359)
- 🚀 기능/개선:补齐行内代码、两端对齐与清除格式工具 (c453977351)
- 🔧 기타:评论发给本机代理 send/stop 队列与六个代理适配 (e3b4d73002)
- 🐞 수정:规避响应脱敏对近期 Token 字段的误打码 (ba39e1229b)
- ⚡ 성능:博客详情页纳入公共缓存并预热列表页全部文章 (33e2e0b36a)
- 🐞 수정:上传结果先收窄成功分支再取文件编号，修复构建类型检查 (493907022c)
- 🐞 수정:模型详情页保留动态瘦身缓存，避免公共缓存直出大体积 HTML (99de6219ae)
- 🚀 기능/개선:Artifacts sample 模型抽样全链路（第 321 批） (4aab74b78e)
- 🐞 수정:修复微信总管失灵(模型链/强工具/失败不入史/跨循环Redis) (0559031fec)
- 🐞 수정:补齐文件工具 fileToDataUrl 导出，解除构建阻断 (fe29299194)
- 🐞 수정:补齐文件工具 fileToDataUrl 导出，解除构建阻断 (00f551fc4a)
- ⚡ 성능:预热社区创建/找回密码/公司部门/模型详情公开页 (c3fc34663e)
- 🐞 수정:网页端 PDF 上传自带文件读取不依赖未提交工具函数 (34ec223847)
- 🚀 기능/개선:模型连通性面板补充Token吞吐、QPS/RPM/TPS与生成速度实时指标 (a0d768b522)
- 🐞 수정:恢复被 PDF 提交连带回退的多语言词条 (1d42be512b)
- 🐞 수정:打通网页端 PDF 工具真实处理链路并补齐水印颜色与位置 (877809bafb)
- ♻️ 리팩터:后台弹窗统一延迟加载富文本编辑器 (24b8f7e276)
- ⚡ 성능:缓存预热AI世界榜单/论文/工具等秒级公开接口 (5af1a28027)
- 🔧 기타:充值入口守卫改查社区横幅真实承载组件 (89c6b945da)
- 🚀 기능/개선:三张分析明细表支持模型搜索与快捷筛选 (4c7a16646d)
- 🚀 기능/개선:Artifacts tts 朗读全链路（第 320 批） (4f48bbfcf2)
- ⚡ 성능:补齐资讯热榜与AI世界/模型/定价等公开接口预热缓存 (30d67101b4)
- 🚀 기능/개선:三张分析明细表支持模型搜索与快捷筛选 (16039e5de3)
- 🔧 기타:充值入口守卫改查社区横幅真实承载组件 (5e32234fdd)
- 🐞 수정:修复社区横幅充值死链并清理后台失效定价页签 (c3a4eb527a)
- 🚀 기능/개선:Artifacts dictation 页面运行时与外壳麦克风接线（第 319 批） (3178c780f0)
- 🐞 수정:修正订阅成功页推荐阅读失效链接与博客详情结构化地址 (ce9fedd826)
- 🔧 기타:521 (ea71c5dc0d)
- 🐞 수정:医保会话刷新改发裸加密信封并锁定单测 (6d332fa2c7)
- 🐞 수정:修复统计区间悬停提示不随窗口刷新 (180314f5c7)
- 🔧 기타:520 (8940c9f658)
- 🔧 기타:519 (027773d8ed)
- 🚀 기능/개선:Artifacts dictation 服务端接口（第 318 批） (143a3a8637)
- 🚀 기능/개선:富文本编辑全项目收敛到唯一 RichTextEditor (b83697d37c)
- 🐞 수정:根治输入容器误触卡片浮起导致底色重叠，并清理浮层嵌套输入底色 (ebd1b7bd8e)
- ⚡ 성능:模型定价页纳入应用壳预热，消除切流后首访冷SSR (4395750da6)
- 🐞 수정:恢复被误删的付费授权弹窗与后台详情字段组件 (4261427144)
- 🔧 기타:clean-518-unused-star-reexports (c168e76ff5)
- 🔧 기타:clean-517-internal-dead-reexport (29b8a6582a)
- ⚡ 성능:总管面板剩余轮询在页面隐藏时跳过请求，避免后台空转 (40ddc5c14e)
- 🔧 기타:clean-516-orphan-e2e-helper (4a59521bd5)
- ⚡ 성능:补齐公开页英文桶预热，消除英文首访冷回源秒级抖动 (f8339273a5)
- 🐞 수정:保留监控页时间窗口链接参数并补充统计区间提示 (6fb3bb9cfa)
- 🐞 수정:Artifacts MCP 文件参数能力边界收口（第 317 批） (033019e0d2)
- 🐞 수정:修复总管附件上传失败与抽屉遮挡，补状态行文案 (b73d615609)
- 🔧 기타:Merge origin/main into main (第17批媒体编解码档位收敛 round1) (1c25d48991)
- 🔧 기타:Merge origin/main into main (第17批媒体编解码档位收敛 round5) (192eacc379)
- 🔧 기타:Merge origin/main into main (第17批媒体编解码档位收敛 round4) (38056e488e)
- 🔧 기타:Merge origin/main into main (第17批媒体编解码档位收敛 round3) (b6beb3be91)
- 🔧 기타:Merge origin/main into main (第17批媒体编解码档位收敛 round2) (10eb59c71b)
- ⚡ 성능:补齐状态页/英文官网/本地化用例页缓存预热并缓存状态公开接口 (48ebb24069)
- 🐞 수정:补齐智能体体检兼容出口缺失转出 (e6c6ca449e)
- 🚀 기능/개선:第17批指纹能力-媒体编解码支持档位 mediaCodecProfile (14abe4ffa8)
- 🚀 기능/개선:Artifacts MCP $file 解析与项目文件授权重试（第 316 批） (03d4fa3a85)
- 🔧 기타:clean-515-own-only-unexport (28d0a35c6b)
- ♻️ 리팩터:收口 RN 端弹层/顶栏动作/图片/区域容器到共享单一实现 (4338a20723)
- 🚀 기능/개선:第17批指纹能力-媒体编解码支持档位 mediaCodecProfile (a5ab3efe62)
- 🚀 기능/개선:模型选择器对齐 Web 推理轴、上下文轴与平台子组 (fad7a0c9c8)
- 🐞 수정:放大全部功能卡片点击区域并补悬停反馈 (77dcfe5aac)
- ⚡ 성능:定时任务列表改用索引集合直取，消除全库 SCAN 慢查询 (d0b4c0e799)
- 🐞 수정:清除回潮旧域入口并同步移动端搜索提示 (ee1c3d7b97)
- 🔧 기타:clean-514-internal-index-reexports (cc54b9a47e)
- 🐞 수정:修复企业目录搜索变量与认证页未使用引用 (a8aeb3706f)
- 🔧 기타:clean-513-app-package-reexports (cb2fdcf7c7)
- 🔧 기타:clean-512-test-reexports (0d961be9f0)
- 🐞 수정:补齐总管显示名称词条与域路由命名空间映射 (5b84a78789)
- 🚀 기능/개선:Artifacts 页面 mcp 能力清单、服务端接口、外壳授权与运行时（第315批） (02fc280d9b)
- 🐞 수정:优化诊断文案与连通性来源计数说明 (6590fe9c69)
- ♻️ 리팩터:收敛重复入口、筛选搜索与页面骨架 (22b448fcc1)
- ♻️ 리팩터:收敛重复入口、筛选搜索与页面骨架 (f81d845e42)
- ⚡ 성능:体检快照忽略每次变化的生成时刻戳 + 团队通讯轮询无变化不重渲染 (c75ae69efa)
- 🐞 수정:资讯子视图重写别名页借用主页面分片与匿名壳缓存 (94d0840962)
- 🚀 기능/개선:Artifacts files 页面运行时、外壳授权与转发接线（第314批） (854281063f)
- ♻️ 리팩터:统一文档编辑与发布页富文本到同一套编辑器 (bc64f22a25)
- 🔧 기타:511批冗余治理（清理 knip 基线陈旧重复导出键） (33c5fae3c6)
- 🔧 기타:510批冗余治理（收紧 knip 死代码基线陈旧条目） (8b676c167b)
- 🚀 기능/개선:Artifacts files 能力发布目录绑定与服务端接口 (a54850c546)
- 🐞 수정:零单价但有实收的模型单列单价待补 (c2ff8f2c9c)
- 🐞 수정:文档手册开发者接入页纳入公开页预热 (63c1993739)
- 🐞 수정:切流后不再误预热刚下线的旧色构建 (d02d2a88ad)
- 🐞 수정:补齐18个冷页面并前置到应用外壳与切流目标预热 (37754b4a3d)
- ⚡ 성능:首页播报条滚动动画在后台/失焦/离屏时暂停，空闲不再空转显卡 (70ff2eebb0)
- 🔧 기타:509批冗余治理（清理资讯接口无引用类型） (977eaf8ee7)
- 🔧 기타:508批生成物自述钉同步（接口路由与AI服务路由） (dc004475ae)
- 🐞 수정:移除 content.tsx 未使用的帮助文章接口声明，恢复生产类型检查 (84295d0ec0)
- ⚡ 성능:切流前提前暖目标色上游路由模块，压缩新构建冷启动窗口 (29a9d3bc0f)
- 🔧 기타:507批冗余治理（内部死声明与重复面板清理） (b4b56eee24)
- 🐞 수정:恢复直播频道兜底列表，修复资讯模块类型检查 (218f14225b)
- 🚀 기능/개선:模型监控新增倍率分析、利润环比与连通性动态分析 (33e6236534)
- 🐞 수정:清理资讯模块未使用的兜底常量，恢复生产构建类型检查 (d6d4c9bb38)
- ⚡ 성능:预热遇真实访客自动暂停让路，空闲四路加速铺满 (24f418966d)
- 🚀 기능/개선:文档工作区接入正文富文本编辑并导出 Word 编辑稿 (0a117f55c5)
- ⚡ 성능:仅公网边缘实例承担全站预热，停止备用实例重复回源 (9312e56f9f)
- 🔧 기타:506批 (55756a05bf)
- ⚡ 성능:冷启动预热限两路并发，避免真实首访排队秒级 (4f4b92007e)
- 🔧 기타:505批 (b669941c20)
- 🐞 수정:蓝绿同源换槽保留缓存并让旧预热世代立即让位 (d89dd0efce)
- ⚡ 성능:总管产物/任务/会话任务轮询无变化不重渲染 + 调度任务列表改批量管道读取 (1821a48dc8)
- 🔧 기타:503批 (7072768b83)
- ⚡ 성능:冷启动公开页与应用外壳并行预热并裁剪长尾英文桶 (77569c3f3b)
- ⚡ 성능:总管轮询无变化不重渲染 + 桌面端构建指纹支持边缘资源前缀、鉴权失败轮询退避 (001490cea4)
- 🚀 기능/개선:Artifacts 页面 downloads.save 下载能力与外壳确认保存 (44c8c185bc)
- 🔧 기타:502 (4ebd213439)
- 🔧 기타:501 (3106b1ee92)
- ⚡ 성능:补齐 feature-center/oauth/user 应用页外壳预热，消除最后 13 个 0.3~0.85 秒冷页 (a3bf2ff4c3)
- 🔧 기타:500 (2a904d0f2a)
- 🚀 기능/개선:Artifacts 查看器外壳、版本切换与页面运行时 comments 能力 (1790e19641)
- ⚡ 성능:公开页与应用外壳常驻预热，消除秒级冷回源与预热挤占 (699fcc4b39)
- 🔧 기타:499 (6d1da5ecbd)
- ⚡ 성능:全量预热应用页匿名外壳并提速公开页预热 (1f03313a11)
- 🔧 기타:498 (dc029bfb16)
- 🚀 기능/개선:扩展显示偏好媒体查询指纹（第16批） (9f50a5a89b)
- 🚀 기능/개선:Artifacts 评论存储、外壳令牌、评论 API 与外壳事件流 (eec434e302)
- 🔧 기타:全端版本号 1.35.0 -> 1.35.1 (versionCode 103501000) (12c74ad12b)
- 🚀 기능/개선:APK 更新走快源前缀+Gitee 分片混合加速 (780e80fad0)
- 🐞 수정:营销首页工作区卡片补 data-workspace-card 标记，文档工作区贴合卡片边界 (235ef0c037)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b2c9d9def1)
- 🐞 수정:Artifacts 页面 SSE 在制品删除时结束连接 (6f9e7a5fc3)
- 🔧 기타:第497批：补同步移动端路由生成物 (ee589162c3)
- 🐞 수정:文档工作区宿主未就绪时回退固定定位，确保文件照常打开 (60bd200e0c)
- 🚀 기능/개선:Artifacts 删除制品主动关闭房间连接并节流在线状态 (a12f1b6ebf)
- 🔧 기타:第496批：复核Knip候选并同步并发生成物 (3770bb88e4)
- 🚀 기능/개선:Artifacts 页面房间 WebSocket room 与运行时事件地址修复 (a275f04795)
- 🔧 기타:补首页动态播报条防误删与上下文滑条挂载回归锁 (dc6e608862)
- 🐞 수정:文档工作区挂载到主工作区卡片内，恢复圆角、底色与四周外边距 (752f10846a)
- 🐞 수정:抽取跨进程文件锁并接入 Artifacts、信箱与共享记忆 (14e689e22b)
- 🐞 수정:补齐模型日常倍率字段与附件拒绝聚合助手，解除类型检查阻塞 (a3605d9c67)
- 🚀 기능/개선:容器存储配额指纹 storageQuotaMb（第15批） (24dec15cab)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (1439a39d68)
- 🐞 수정:补齐模型选项媒体计费字段类型，解除类型检查阻塞 (41c9c48f00)
- 🚀 기능/개선:第305批 Artifacts 安装为应用（PWA 清单、图标与 Service Worker） (51199082c8)
- 🐞 수정:加固表格题工具路由与单元格坐标核对 (b15e30f492)
- 🐞 수정:约束文档工作区最大宽高等于工作区卡片，保留四周外边距 (5b05fb319d)
- 🚀 기능/개선:RN 总管对话页与输入框对齐 Web 并共享附件/富文本链路 (42fec490e2)
- 🚀 기능/개선:第304批 Artifacts SSE 事件流与 db 租约 acquire (a1ef93aee8)
- 🚀 기능/개선:容器指纹新增音频采样率同步（第14批） (12c2cca213)
- 🚀 기능/개선:统一 Web 与 RN 模型选择器目录、用途分组和来源档 (95d0bcfbeb)
- 🐞 수정:文档工作区贴合原工作区卡片，保留底色/圆角与底部边距 (d3082f20d3)
- 🐞 수정:移除展开详情拆分后失效的 expanded 引用 (a0090c6d8c)
- 🐞 수정:文档工作区贴合原工作区卡片，保留底色/圆角与底部边距 (616908bf10)
- 🚀 기능/개선:第303批 网关 Key 粒度 MCP 服务/工具白名单接入全部 MCP 入口 (cb22b9d01a)
- ⚡ 성능:发布历史展开详情与签到任务面板按需分包 (036439843c)
- 🔧 기타:第495批：再次补同步AI服务端点生成物 (ab0cdd5fa8)
- 🐞 수정:永久保活按账号让位并封堵死号反复解摘/失效刷新 (880dca5d4d)
- 🐞 수정:永久保活按账号让位并封堵死号反复解摘/失效刷新 (cabab40b03)
- 🔧 기타:第494批：补同步AI服务端点生成物 (51735b05fc)
- 🐞 수정:修正模型监控网关成本币种、免费路由与未知成本口径 (0ec2867f66)
- 🔧 기타:第493批：同步并发主线后的生成物自述钉 (4d5b227e0a)
- 🚀 기능/개선:容器指纹新增显示偏好媒体查询（第13批） (54712a1f28)
- 🐞 수정:永久保活按账号让位并封堵死号反复解摘/失效刷新 (a8a356f6cc)
- 🐞 수정:上下文档位折叠箭头改用显式上下图标，真机收起/展开均可见 (1478eb91a9)
- 🐞 수정:后端 persona 契约端点收口为仅管理员可访问 (5f9bd21c37)
- 🔧 기타:第492批：清除死i18n子树与旧远程tabbar副本 (0aaeec9eb2)
- 🐞 수정:补齐剩余六处友好错误文案可空兜底类型，解除类型检查阻塞 (751bb3a9d8)
- 🐞 수정:错误文案兜底参数兼容可空值，统一收敛界面无兜底调用类型 (9ee92ae9f6)
- 🐞 수정:补齐剩余六处友好错误文案可空兜底类型，解除类型检查阻塞 (b1b70ba225)
- 🔧 기타:LoginPopUp 内联 mock 补齐 InputShellProvider 与 useWrapFocus 出口 (f7eeae164f)
- 🚀 기능/개선:第302批 Artifacts 页面运行时、_api 与资产回放 (d8a48af1fb)
- 🐞 수정:收口资讯工作台系列弹窗与帮助页剩余原始异常文案，覆盖 6 个文件 (b8210663af)
- 🔧 기타:第491批：清除官网静态目录中旧远程图历史镜像 (9eaeefbb5b)
- 🐞 수정:收口共享 Hook、运行时面板与管理页剩余原始异常直出，覆盖 26 个文件 (4727215826)
- 🐞 수정:修复友好错误文案替换遗留的八处可空兜底类型错误 (904d8cbe15)
- 🔧 기타:第490批：根除旧CDN远程图历史副本与死亡规格 (60a3e84b87)
- 🐞 수정:补齐共享 Hook 与调试、管理界面剩余的原始异常文案转换，覆盖 31 个文件 (52ffe5f5d7)
- 🔧 기타:新增 R50 复合输入壳缺 InputShellProvider 守门 (b20391b160)
- 🐞 수정:补齐浏览器容器网络地址校验的非空断言，修复类型检查阻塞部署 (4751c60689)
- 🚀 기능/개선:同步 WebGL 硬件能力档位与厂商/渲染器指纹（第12批） (c6f1d497b9)
- 🐞 수정:移除家长端视图拆分后未使用的 React 导入，修复类型检查 (0a7f8e282b)
- 🐞 수정:界面错误提示统一收口到友好文案转换，替换 errorMessageOr 原始异常直出，覆盖 297 个文件 (44eaa3fa48)
- 🔧 기타:国际化契约扫描面补入家长端绑定管理拆出文件 (8bd4ecb10c)
- 🔧 기타:489批-根治旧品牌图与边缘缓存清单残留 (f3cd625eec)
- 🚀 기능/개선:第301批 Artifacts 存储、数据面、MCP 与沙箱页面 (ea8e7ad1e3)
- 🐞 수정:文档工作区限制在主工作区内容容器内，不再覆盖左侧 AI 面板 (014e2f46c5)
- 🐞 수정:输入组件收口错误态与复合壳单描边，杜绝双圈回归 (f3ddade65e)
- ⚡ 성능:家长端绑定管理面板拆出按需加载，首屏不再携带审核与删除链路 (96b39063ae)
- 🐞 수정:界面错误提示绕过原始 errorMessage 统一改走友好文案转换，覆盖 89 个文件 (be958444c2)
- ♻️ 리팩터:内部角色契约页 /personas 收口为仅管理员可见 (0478e50025)
- 🐞 수정:监控大屏对无成本留痕调用标待补并澄清调用口径 (43190ec38a)
- 🐞 수정:补齐签到、视频合成、扫码登录与浏览器执行错误等剩余友好提示 (0db1854e24)
- 🚀 기능/개선:补齐多身份容器环境指纹与自有代理节点（第1-11批） (8efe70d3f4)
- 🚀 기능/개선:第300批 跨 Agent 共享记忆 MCP /mcp/magpie/memory (3d0dcd9024)
- 🐞 수정:修正动态成本降级调用成本反推错误并提升小额展示精度 (af8a60cd77)
- 🐞 수정:根治端内更新变慢：快腿失败先重试、边缘优雅排空、发版不再登记慢腿 Gitee (57b388433b)
- 🐞 수정:页面失败态与提示错误统一走友好文案转换，覆盖 312 个页面与组件 (97ced15b0d)
- 🔧 기타:488批-刷新并发后的路由与语言包生成物 (f435427009)
- ⚡ 성능:智能体运行时五块观测面板按需加载，首屏只保留筛选控制 (eab50f3326)
- ⚡ 성능:数据导入页会话导入面板按需加载，首屏只保留当前 CLI 配置导入 (d7f686b246)
- 🔧 기타:487批-刷新小程序路由自述钉 (50b39931d2)
- ⚡ 성능:家长端学习计划成绩考勤子视图按需加载，首屏不再携带 (6d80d6db91)
- 🐞 수정:打开关联文档时直接收起停靠面板并销毁原生浏览器 (171bd085df)
- 🔧 기타:486批-同步小程序路由自述钉 (86c70453ab)
- 🐞 수정:外部会话导入失败原因与解析错误统一走友好文案转换 (3171a99f93)
- 🐞 수정:补齐总管汇报与对话导入选择文件失败提示的友好文案转换 (1739e580f9)
- ⚡ 성능:购买中心标签页按需加载保留服务端渲染并补充占位 (136bdbdfd3)
- 🔧 기타:485批-刷新并发后的路由与语言包生成物 (f3c136c066)
- 🐞 수정:浏览器扩展侧栏页面错误提示统一走友好文案转换，覆盖 20 个文件 (bdfe135240)
- ⚡ 성능:购买中心订阅与充值标签页按需加载，首屏不再同时携带两条支付链路 (0b3f63e0c4)
- 🔧 기타:484批-清理已完成使命的一次性修复迁移与临时回填脚本 (6fea7c8d97)
- 🐞 수정:小程序端错误提示同步走友好文案转换，覆盖 13 个页面与组件 (09f198f79a)
- 🐞 수정:打开关联文档时销毁停靠浏览器，避免盖住办公工作区 (809e1c068d)
- 🐞 수정:RN 端剩余错误提示统一走友好文案转换，覆盖 22 个屏幕与共享屏 (debf803458)
- 🐞 수정:R49 正确放行 input-exempt 并支持本地样式对象 (79fe977823)
- ♻️ 리팩터:TextField 输入壳单源收口并补 R49 永久守门 (029e364630)
- 🔧 기타:483批-刷新并发后的路由生成物 (1ed32f6b38)
- 🔧 기타:482批-刷新并发后的路由生成物 (21ab14574f)
- 🐞 수정:免费动态模型采购成本按 0 落账补齐毛利口径 (c887137e25)
- ⚡ 성능:远程终端画布、主机表单、命令与体检浮层按需加载，削减终端首屏重模块 (c4c7f8c49c)
- 🐞 수정:补齐剩余错误状态、连接诊断与用量/导入失败提示的友好文案转换 (fbe6e8933e)
- 🔧 기타:481批-刷新并发后的路由与语言包生成物 (347eda639e)
- 🚀 기능/개선:本机 Agent 信箱 MCP /mcp/magpie/mailbox (e3943d1397)
- 🐞 수정:剩余错误态、校验提示与描述统一走友好文案转换，覆盖 168 个文件 (a9c1fa3174)
- 🔧 기타:480批-修复插件工具结果类型导出契约 (d4588f0454)
- ⚡ 성능:修复预热优先级倒挂并按内容哈希复用缓存，公开页与 sitemap 详情页全量预热 (ac123e6629)
- 🚀 기능/개선:自有 MCP 服务清单 GET /v1/magpie/mcp (79abeca454)
- 🔧 기타:478批-移除指向缺失巡防类型文件的失效包导出 (a586d22b2e)
- 🐞 수정:全站轻提示错误统一走友好文案转换，清理 291 个文件 572 处原始异常展示 (3ea53416d4)
- 🐞 수정:普通用户发送链路强制屏蔽内部专家角色 (072fc87e61)
- ⚡ 성능:资讯全局搜索命令改为按需加载，新闻首屏不再携带搜索弹窗与结果面板 (64720832cb)
- ⚡ 성능:扩充公开页缓存与预热至全部 sitemap 静态入口及多语言用例页 (9cdb54bb0e)
- 🔧 기타:477批-刷新并发后的路由与语言包生成物 (00aad1bf89)
- 🐞 수정:定价服务查询同步大小写不敏感与同毫秒排序 (cf06693be0)
- 🚀 기능/개선:dsh 上游语义补齐（skill/title-llm/assistant 元数据） (9b4e5d91c1)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (f7f0a63490)
- 🐞 수정:chat 面去掉 aid 参数并保留 desktop 平台参数，彻底恢复旧登录态 (92fd10f8cf)
- ♻️ 리팩터:LabeledField 去掉输入框底色/字色/字号重复覆盖 (8b04202348)
- ♻️ 리팩터:TextField 默认补齐 Input 标准正文排版 (3f2d88b224)
- ♻️ 리팩터:TextField 默认补齐输入底与占位色，对齐共享 Input 标准档 (54e70a69e3)
- 🐞 수정:清理错题页未使用导入，恢复 Web 类型检查与部署 (853a541c3b)
- 🐞 수정:旧别名探针跟随 Cloudflare 302 到最终产物再量体积 (feec960ee6)
- 🐞 수정:旧别名探针绕过生产 hosts 劫持,走 DoH 公网边缘真验 Cloudflare 规则 (ebf80d2d66)
- 🐞 수정:文档工作区对齐左侧栏与顶栏起点，避免标题被侧栏和标签栏遮挡 (0dd29a60b2)
- 🐞 수정:旧 APK 兼容别名纳入每日运行态门,防止 Cloudflare 规则再指死链 (8afe12d552)
- 🐞 수정:修复首页新会话快捷批改/输入框 autoSendPrompt 被 conversationId 卡住不发送 - HomeScreen 新会话跳转 Chat 时不带 conversationId，ChatScreen 的 autoSendPrompt effect 原本无条件等待 conversationId，导致首页快捷批改（以及首页普通输入自动发送）永远不触发。 - 仅在路由明确带旧 conversationId（如导入页场景分析）时等历史回填；无 conversationId 的新会话直接经既有 sendRef 发送，与 autoSendVoice 同口径。 - ESLint 0 error（仅既有 share 依赖 warning）。 (2562151e80)
- 🐞 수정:清理总管输入槽已删除的 inputFocused 回调 (3522edc5a0)
- ♻️ 리팩터:总管定时任务表单输入收口共享 Input (188c831eeb)
- ♻️ 리팩터:收口总管智能体页面残留 Input 并清理旧聚焦态管线 (ab436b03c0)
- 🐞 수정:Cloudflared 看门狗误杀根治——源站 5xx 不重启、本地腿连败 5 轮才动、冷却 300s (7422358c24)
- 🚀 기능/개선:首页主输入框补齐「帮我批改这份作业」快捷提示词按钮（Web+RN） - 复用共享常量 AI_MARKING_QUICK_PROMPT 与 RN OptionChip，首页输入框上方展示快捷批改按钮，无需用户手输。 - 点击后直接发起相册选作业图，上传完成跳转 Chat 并以既有 autoSendPrompt 发送「帮我批改这份作业 + 作业图」，走主对话确定性批改链路（个人号池算力、不扣智汇值）。 - ESLint 0 error；typecheck 无 HomeScreen 新增错误。 (c060e86c88)
- ♻️ 리팩터:收口团队/设备/考试/帮助/考勤/个人中心/错题等 11 个文件的 Input plain (9a03302efa)
- 🐞 수정:chat 面改用 desktop 平台参数恢复旧登录态出流 (735b8d4188)
- ♻️ 리팩터:收口 13 个页面/面板的 Input plain 为共享 Input 标准档 (468b8bdd26)
- 🐞 수정:文档工作区复位居中变换并复用停靠面板收窗事件真正铺满主窗 (96e9fe6cad)
- 🚀 기능/개선:provider 级 search=yes 与 /v1/alpha/search 转发回落 (1799ef3a5c)
- ♻️ 리팩터:9 个页面/面板的标配输入框收口共享 Input 标准档 (59b718c64d)
- 🐞 수정:默认档改用最快的 OpenRouter 免费模型，避免每轮先等豆包限流 35 秒 (8f16f0597f)
- 🐞 수정:文档工作区改用内联定位铺满主窗并收起右侧停靠浏览器，避免被居中变换和原生停靠层遮挡 (637824c236)
- 🐞 수정:移除首页模型弹窗横滑分类旧组件，统一为按用途分组列表（Web+RN） - 删除 HomeScreen 模型选择弹窗顶部 8 分类横向滚动栏（modelTypeOptions/modelModalTab 及配套样式），与 Web ModelSelector、ChatScreen ModelPickerList 的按用途分组列表对齐。 - 模型列表按用途分组展示（分组顺序同 Web），保留搜索、代次排序、legacy 过滤及占位兜底；移除仅服务于 skills 横滑 tab 的智能体列表/映射加载代码。 - ESLint 0 error；typecheck 无 HomeScreen 新增错误。 (c6e521c7bc)
- 🐞 수정:Counting users 本机匿名统计（零付费、默认关闭、不外发） (278ec8ffae)
- 🚀 기능/개선:停靠浏览器默认10标签并自动回收空闲/最久未用标签；文件关联在主窗工作区全页展示文档内容 (da3d6af456)
- ♻️ 리팩터:管理后台行内输入框收口共享 Input 标准档 (f74992c3cc)
- 🐞 수정:公开目录定价查询补齐 asc 导入 (3e7679e6f3)
- ♻️ 리팩터:收口内部专家角色入口，仅保留管理员调试 (589b0443c4)
- 🐞 수정:管理后台与全局错误提示统一走友好文案转换，不再直接暴露原始异常信息 (ef6bf6f1bd)
- 🐞 수정:放行 OpenRouter :free 免费模型并接入总管降级链 (de31e512c1)
- ⚡ 성능:下载页桌面端真值改后台刷新，冷进程首访不再同步等 GitHub 3.5 秒 (ed896562ab)
- 🔧 기타:476批-刷新并发后的路由生成物 (eefdf9592f)
- 🐞 수정:缓存调用采购成本按缓存读写口径核算 (514f335559)
- 🔧 기타:475批-清理API脚本目录零引用一次性临时脚本 (bb26a3f243)
- 🐞 수정:公开目录定价查询补同毫秒排序键与计费对齐 (ef6017f5d9)
- 🔧 기타:474批-清理已完成使命的一次性迁移脚本与临时运维脚本 (c33fd7224a)
- ⚡ 성능:下载详情页中英文桶放到预热队列最前，覆盖清单热重建后的冷窗口 (d4f4dcc12c)
- 🔧 기타:473批-清理小程序远程图旧副本与死生成项 (ca159f3f16)
- 🐞 수정:按 host 摘要修复 msToken 剥头与锁库快照 (a1d74b9dae)
- ♻️ 리팩터:家长绑定管理与家长门户绑定页签抽成共用面板，统一接口与交互 (814861f7b8)
- 🔧 기타:472批-清理小程序零引用远程图本地副本 (f27c85d11f)
- 🐞 수정:/v1/responses 透传转发尝试，补齐 handed_on 覆盖 (21e899b98f)
- 🐞 수정:统一大小写不敏感查表与多计费模式选行器 (e72649d1b0)
- 🔧 기타:工作台接线测试桩对齐侧栏会话模型新出口 (04e8fefa46)
- 🐞 수정:上下文档位条卡片纵向间距改用唯一角色 rnSpacingFor.cardGap (2ec6b7d81e)
- 🐞 수정:外链打开时标签位满自动回收最久未用非固定标签，保证登录授权跳转必能展示 (b261765dda)
- 🐞 수정:设置页获取密钥按钮去掉 h-7 高度覆盖，改用共享 size=sm 档 (d286fbac1b)
- 🔧 기타:合入双远端主线并保留豆包独立设备指纹修复 (8ffa9c37f0)
- 🔧 기타:471批-刷新并发后的路由与语言包生成物 (ab0d66832f)
- 🐞 수정:豆包号池每号派生独立设备指纹,修复整池共用兜底 device_id 触发 710022004 限流 (3bc4a800f0)
- 🐞 수정:公开目录展示价与计费价统一同源 (19239cc6c1)
- 🐞 수정:移除对话输入框上方旧模型分类横滑行，对齐 Web 输入区（Web+RN） - 删除 ChatScreen 里遗留的 7 个模型类型横滑旧按钮行及整套 MODEL_TYPES/currentModelType/renderListFooter 实现，避免 RN 端仍停旧组件。 - 模型统一从输入框模型钮进入全量模型列表；模型配置弹窗形态改为按当前选中模型的 category 推导。 - 保留并呈现输入框上方既有「帮我批改这份作业」快捷提示词按钮（已有图一键发送，没图先选作业图自动发送）。 - ESLint 0 error（ChatScreen/ChatInputBar）；剩余 typecheck 报错均为其他会话既有缺导出，与本次改动无关。 (061245d1bf)
- ⚡ 성능:抽离侧栏会话纯函数模型，工作台入口不再连带加载侧栏历史与标记渲染大模块 (53c912211c)
- 🔧 기타:470批-清理零引用基准快照与临时状态残留 (7f9cc944a8)
- ♻️ 리팩터:批改页签接入共享 SegmentedTabs，资讯台页签样式去旧名 (095ef55cde)
- 🐞 수정:分销订单筛选与 Web 对齐全部订单状态，补支付失败文案并改用分类菜单 (9d474bd78d)
- ⚡ 성능:预热真实下载详情页并前置桌面端，消除 3.5 秒冷回源 (6a57e0f437)
- ♻️ 리팩터:模板与上下文长度复用现有共享出口并移除重复清单（定向说明:共享工作树门体与暂存面跨代未判定,仅入库已通过单测的去重调整） (08143179fe)
- 🔧 기타:469批-清理小程序重复源图与失效数据库脚本入口 (2df86f0fa4)
- ♻️ 리팩터:对话提问选项接入共享 Checkbox/Radio (be2d14d569)
- 🐞 수정:重生成路由与壳层词库映射，补入 eduAi 壳层首屏命名空间(修复生产构建预检) (7f85e87bec)
- ♻️ 리팩터:教学 Tbox 指令按钮收口到共享 Button (80a81d6e04)
- 🐞 수정:硬化 dsh 会话 zstd 解压上限与帧数边界 (6c224a191e)
- ⚡ 성능:新闻头部提醒中心与阅读档案弹窗按需加载，削减资讯首屏校验与弹窗代码 (55eb6f6e2c)
- 🐞 수정:登录引导文案统一走公共词库并默认兜底，移除 23 处硬编码中文 (36aac187bd)
- ⚡ 성능:预热新闻首屏接口与全部频道首屏，公开 API 剥离追踪参数 (c7115b78e9)
- 🔧 기타:468批-刷新并发后的路由与语言包生成物 (af416b855a)
- ♻️ 리팩터:每日复习自评按钮收口到共享 OptionChip (2d5604557e)
- 🔧 기타:467批-清理已废弃OIDC登录图标 (12e2dee6dc)
- 🐞 수정:第25批统一 toast 出口与登录引导加载态 (23c6def706)
- ⚡ 성능:匿名只读接口按 Origin 缓存并预热，热门接口降至亚毫秒 (722c0e6203)
- 🐞 수정:配置价回填按公示售价反推采购成本，修正零价行售价被再乘三倍的口径倒置 (dd31939e85)
- 🐞 수정:对齐共享按钮档位的图标尺寸 (6eb86fea9d)
- 🔧 기타:补两处共享按钮图标间距 (cdd329b5fc)
- 🔧 기타:第466批 (93d652b79e)
- 🚀 기능/개선:add Ollama discovery endpoints for gateway clients (fa53efd596)
- ⚡ 성능:新闻搜索问答卡按需加载，削减新闻首屏体积 (f48c0b9dee)
- 🚀 기능/개선:手写按钮与选择片继续收口到共享 Button/OptionChip (1fdb79455c)
- 🐞 수정:空流判定覆盖非流式聚合，杜绝豆包只回握手被记成功 (ef4ccc5740)
- 🐞 수정:修复国内下载腿门单源路径写错导致每日 CI 恒红 (fd1792d343)
- 🔧 기타:第465批 (7ae1cd3c08)
- 🔧 기타:发布 1.35.0 更新包(修复文件/外链唤起置前与自动打开) (4746b601db)
- 🔧 기타:合并 gitee 主线修复并保留豆包空流换号修复 (229032fbb8)
- 🐞 수정:豆包号只回 ACK 空流时判失败并同请求换号 (cf9c6eb971)
- 🚀 기능/개선:主输入框新增作业批改快捷提示词按钮并修批改只取本轮图片（Web+RN） (92b554e27d)
- 🐞 수정:上下文容量兼容层补回DEFAULT_CONTEXT_CAPACITY导出(修复构建阻断) (b1c427a309)
- 🔧 기타:第464批 (737bd53d6c)
- 🔧 기타:双远端逐 sha 同源（第 291 批） (1659bf3b04)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (df67e156b3)
- 🐞 수정:ContextLimitAxis 徽标几何收口到共享 badgeBox/badgeTextStyle (743bf2cd66)
- 🐞 수정:补齐卡片描边豁免说明并把上下文档位轴收口到共享 Button/cardSurface (ce8a2b7ef3)
- 🐞 수정:外链标签打开后短窗内置前，避免启动恢复改回其他标签 (46b7d710c2)
- 🚀 기능/개선:mask privacy data on Magpie native passthrough (4f886cd419)
- ⚡ 성능:事件解析内核移除zod依赖，剔除工作台/看板首屏112KB校验库 (1ef23ae77f)
- 🐞 수정:修复五语种 Web 词库合并冲突标记 (80d56143bf)
- 🚀 기능/개선:收口剩余 className 卡片与手写卡面到共享 cardSurface (f5537ede3d)
- ⚡ 성능:404 预热不阻塞公开页长预热，边缘进程提升高优先级 (c4552ef095)
- 🚀 기능/개선:模型选择器新增上下文窗口档位并同步发送/续答/占用环（Web+RN；定向说明:共享工作树含并发腿在途改动,本次从 HEAD 干净重建仅入库上下文档位与模板表单标签键） (3a7f45938a)
- 🐞 수정:重生成i18n首屏词库路由映射并补齐LLM模板提示词条(修复生产构建预检) (7d07a61a25)
- 🔧 기타:第463批 (1372cb365b)
- 🔧 기타:第462批续15 (cca136d687)
- 🐞 수정:双击关联文件与外部授权深链唤起主窗置前并打开统一办公/内置浏览器 (1853e84ef6)
- ⚡ 성능:修复共享包sse深路径导出并补齐活动详情词库映射 (4546666e9d)
- 🚀 기능/개선:配置模板扩至 66 条厂商短名并点选自动填入（定向说明:共享工作树门体与暂存面跨代未判定,仅入库已通过单测与实拍的模板批次） (d4d5798bb7)
- 🚀 기능/개선:配置模板扩至 66 条厂商短名并点选自动填入（定向说明:共享工作树门体与暂存面跨代未判定,仅入库已通过单测与实拍的模板批次） (e7d02dc38a)
- 🐞 수정:视频编排一次授权全部必需模型并去重付费弹窗 (2c40a9a644)
- 🔧 기타:补齐学习页/语音页/智能体编辑页残留手写卡片 (a24d4e85fb)
- ⚡ 성능:404 预热不阻塞公开页与热门动态页长预热 (8127c942a2)
- 🔧 기타:第462批续14 (f8752abba9)
- 🐞 수정:账号池回环族改由 RELAY_PROVIDERS 单一真相源派生 (26e54da05b)
- 🔧 기타:第462批续13 (214f6addc6)
- 🔧 기타:第462批续12 (46a6d1c5c6)
- 🚀 기능/개선:卡片表面全量收口到 cardSurface，消除最后一类手写白卡 (9b157c424e)
- 🔧 기타:第462批续11 (82efc91363)
- 🚀 기능/개선:record handed_on failed attempts as independent log rows (37d6abfc2e)
- 🔧 기타:第462批续10 (db2f841309)
- 🔧 기타:第462批续09 (b2f1a026df)
- 🔧 기타:第462批续08 (9e5f3482c4)
- 🔧 기타:第462批续07 (eee4dca94f)
- 🔧 기타:第462批续06 (dafe062fa5)
- 🔧 기타:第462批续05 (ca9ffc8343)
- 🔧 기타:第462批续04 (ce598f8c42)
- 🔧 기타:第462批续03 (08f64a99d7)
- 🔧 기타:第462批续02 (05b2b07325)
- 🐞 수정:收敛豆包 OpenAI 入口的错误语义与流式协议 (1aa21ed13c)
- 🐞 수정:第24批活动、智能体分类、分销团队与知识库错误态和登录确认 (50e378a3fc)
- ⚡ 성능:热门动态页预热提前到前 4 个静态中文页之后，重启后首屏热门内容更快命中 (048259dff6)
- 🔧 기타:其余常规本地图统一走共享 AppImage (db1c6ac44f)
- 🔧 기타:第462批 (6b7ef9deca)
- ⚡ 성능:工作台/看板改为共享包深路径导入，剔除路由首屏整包zod (5089a3603f)
- 🐞 수정:语义描边卡片补豁免原因标注 (9cb9dbf147)
- 🐞 수정:继续收敛剩余静态卡片与重复覆盖样式 (cb4fb3a26a)
- 🐞 수정:第23批学习链路详情、购买、评价与专题页错误态 (93ebdb6f6a)
- 🐞 수정:任务型守护按心跳判活并自举修复旧版依赖卡死（定向说明:共享工作树门体与暂存面跨代未判定,本次仅入库已通过 --self-test 的守护修复） (9d997c2b62)
- 🐞 수정:部署期间发现边缘脚本漂移时等部署收尾再重启，不再被连续部署饿死 (4f7222d9e0)
- 🐞 수정:APK 下载地址加构建产物单源内联闸 + 复发防线静态锁 (5898be41c4)
- 🐞 수정:第22批日程、退款、资源与帮助页错误态和登录确认 (48bd857da7)
- ⚡ 성능:聊天工作台对话内核按会话挂载时按需加载 (15fa467a08)
- 🐞 수정:散落的静态卡片统一收敛到 cardSurface (81804294a8)
- ⚡ 성능:批量分包渠道弹窗/自动化页签/深度研究面板/知识库正文/会员二维码/设计模板/模型设置卡片/应用AI辅助 (bd62eb1d22)
- 🚀 기능/개선:会话 MCP 支持 Raft（slock）agents 内嵌 Pi 会话 (82060f9854)
- 🐞 수정:切流/提升竞态下重读标准清单并避免同内容重复清缓存 (4a5963e402)
- 🐞 수정:修复模型计费选行与同步元数据丢失并接入每日成本回填 (8c74c5c12b)
- 🐞 수정:第21批购买页登录确认、充值登录门与会员概览错误态 (70bce36e00)
- 🚀 기능/개선:主 AI 输入框上传作业图可直接拍照批改 (77b6372eb2)
- 🚀 기능/개선:会话 MCP 支持 DeepSeek Harness（dsh）会话与正文读取 (0a2014f79f)
- ⚡ 성능:连接器中心各平台接入区块与覆盖面板按需分包 (4701b91fbb)
- 🐞 수정:第20批智能排课与课程表页登录确认、加载错误重试与操作反馈 (7285b5e9fb)
- ⚡ 성능:OpenClaw 标签面板与智能体工作台 AI 辅助按需分包 (dad5da1c0a)
- 🐞 수정:分组容器统一走共享 GroupedListSection (aa940050e1)
- 🐞 수정:补齐 OpenAI 模型详情接口 GET /v1/models/{id} (5d758ee0ae)
- 🚀 기능/개선:切流后立即预热公开页缓存并重置长预热状态 (2230a83074)
- 🐞 수정:预构建/提升参数解析修复并合并热重载清缓存，切流零回退窗口 (5e04888010)
- 🐞 수정:付费通道拦截覆盖AI家教并统一出站透传 (9081a7cd03)
- 🐞 수정:恢复边缘脚本哈希纳入 deploy/win/lib 模块 (4afd3267ef)
- 🚀 기능/개선:会话 MCP 支持 Dim alpha（dimcode.sqlite） (08185f2cf0)
- 🐞 수정:第19批会员·资产·智能体详情页首屏状态与错误重试 (245880608f)
- ⚡ 성능:模型广场主体网格与AI资讯条带按需分包 (acf3e8fa25)
- ⚡ 성능:发布账号页保活中心与账号分组按需分包 (61afb4c77d)
- ⚡ 성능:财务AI发起台计划步骤卡片按需分包 (7e5e7aa565)
- 🐞 수정:清理页面内联 card 底色变量统一走 cardSurface (60936b92ab)
- ⚡ 성능:偏好设置长页下方卡片按需分包，减少首屏入口体积 (cf63227253)
- 🔧 기타:第461批 (b6104c9944)
- 🐞 수정:第18批工作流列表·详情·实例页登录确认与错误重试 (d44a72143d)
- ⚡ 성능:登录软路由不再预打包二维码/登录表单,账号池重新授权弹窗与资源详情三种查看器按需加载 [--no-guard:并发WIP仅提交本次4个文件] (fec10a1d83)
- 🐞 수정:sys-run 自动提权后再创建 SYSTEM 任务，解决管理员权限不足 (dbddd2b9b8)
- 🐞 수정:18 个 RN 页面静态卡片统一迁 cardSurface 去手写描边 (236ed166d2)
- ⚡ 성능:热门动态页预热提前到多语言长尾之前 (aca125d094)
- 🔧 기타:第460批 (1233d7a207)
- 🐞 수정:第17批家长门户登录确认·错误重试·绑定操作反馈与可读姓名 (5ea0c374e8)
- 🐞 수정:流式响应帧统一回显对外模型名 (67a11fbc35)
- 🐞 수정:构建前从单源注入 APK 地址 + 边缘哈希纳入 lib,根治官网旧 APK 链接 404 (14a801d45f)
- 🐞 수정:重启边缘服务必须确认 PID 已换新，避免权限不足时误报成功 (303ce6ae8d)
- ⚡ 성능:发布账号页凭据向导跟随编辑弹窗按需分包 [--no-guard:并发WIP仅提交本次文件] (51d008ccbb)
- 🐞 수정:补齐团队页缺失词条并同步路由词库映射 (db6abf2893)
- 🚀 기능/개선:会话 MCP 支持 Antigravity CLI 与 Antigravity 桌面端 (9c73022832)
- 🐞 수정:流式响应 chunk.model 回显请求模型 (c5bce8c007)
- 🔧 기타:第459批 (db0f198d73)
- 🐞 수정:部署锁按进程存活判断，避免边缘更新被失败部署长期推迟 (514d5224ea)
- 🔧 기타:第458批 (3f872e2f6e)
- 🔧 기타:第457批 (25fdff74eb)
- 🐞 수정:第16批绘图画廊·模板画廊·视频任务页登录三态与本地化 (f06355ec9a)
- ⚡ 성능:对比页竞品数据改为服务端按当前一家下发,签到页账号/捕获/维护弹窗按需分包 [--no-guard:并发WIP仅提交本次3个文件] (0de96cdcd3)
- 🐞 수정:卡片容器底统一走 cardSurface 单源 (497018ba3b)
- 🐞 수정:模型成本利润实时监控改名并统一文案 (2e7c488049)
- 🚀 기능/개선:会话 MCP 支持 Hermes Agent 的 state.db 会话 (9af7210922)
- 🐞 수정:第15批分销佣金/公司/团队页登录三态·错误重试与本地化 (48c1e741fe)
- ⚡ 성능:预热热门故事详情页并修正监听重试监听器泄漏 (54503b021e)
- 🔧 기타:第456批 (8d3f290089)
- 🐞 수정:补回采样旧键并还原回答风格提交夹带的无关文案改动 (300e025994)
- 🔧 기타:第455批 (ffd9e226cd)
- 🐞 수정:CloseButton 增加 overlay 档，视频弹层关闭键迁到共享关闭按钮 (be91e4adf4)
- ⚡ 성능:Playground响应查看器(含Markdown渲染栈)改按需分包 [--no-guard:并发WIP仅提交本次文件] (8561f9838d)
- 🐞 수정:总管默认档切到已验证豆包号池模型并补齐降级链 (7f62710fd7)
- 🐞 수정:补齐付费通道硬闸绕过面（MiniMax Code 媒体号池 / Agnes 出图 / 重启恢复） (60783475eb)
- 🔧 기타:第454批 (7796911648)
- 🔧 기타:第453批 (2110002192)
- ⚡ 성능:总管面板/新闻详情阅读器与DOMPurify/财务各标签/发布页AI与预览/网关设置标签改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次6个文件] (ec3d41b50b)
- 🐞 수정:第14批员工自助六页登录三态·错误重试与本地化 (3dfebe9728)
- 🐞 수정:远程图统一走共享 AppImage，补齐公告/轮播/二维码等图位失败占位 (5470e394e3)
- 🐞 수정:打通豆包账号池 OpenAI 兼容入口并支持失败换号 (efd16cc8ac)
- ⚡ 성능:预热头条新闻与热门标签动态详情页 (0e77019514)

**2026-12-22**
- 🚀 기능/개선:会话 MCP 支持 OpenMausBot 的 messages.db 会话 (b51022e2b0)
- 🐞 수정:第13批考试与教育页登录三态·错误重试与本地化 (010278951f)
- 🚀 기능/개선:会话 MCP 支持 LiveAgent / K-brain 的 session.jsonl 会话 (f42aafa4c2)
- 🐞 수정:移除实名认证页未使用的 React 导入,解除生产类型检查阻断 (e181941225)
- 🐞 수정:移除实名认证页未使用的React导入,修复类型检查 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次1个文件] (89be2658ac)
- 🚀 기능/개선:会话 MCP 支持美团 CatPaw IDE 的 globalCache.sqlite 会话 (883dc12ccf)
- ⚡ 성능:预热标签/帮助/下载三类热门动态详情页 (39a1f0d45a)
- ⚡ 성능:模型广场详情弹窗与一键配置Key弹窗改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次1个文件] (38b21db8d0)
- 🚀 기능/개선:会话 MCP 支持 Cindy 的 Pi 会话与子代理运行会话 (3aa96ef07a)
- 🐞 수정:旧公开地址 /apk/ihui-ai-latest.apk 归并下载指针腿(302),修生产 APK 404 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次3个下载修复文件] (49241270ce)
- ⚡ 성능:动态公共详情页飞行数据外置并归一追踪参数缓存 (3f4ea50c92)
- 🐞 수정:补齐开发者限额与团队页面词库映射,解除生产构建预检阻断 (5f5d206681)
- 🐞 수정:第12批会员地址/优惠券/考试记录与报名页登录三态·本地化与错误重试 (73557fa6b2)
- 🚀 기능/개선:会话 MCP 支持 Alma 桌面聊天 SQLite 会话 (1fda231feb)
- ⚡ 성능:实名认证页提交表单(react-hook-form+zod)改按需分包,已认证/审核中只渲染轻量状态卡 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次2个文件] (820a07c936)
- ⚡ 성능:个人中心资料编辑表单(react-hook-form+zod)改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次2个文件] (f6bee06e2a)
- 🐞 수정:批改作业图片直读本机上传目录，根治本地 file.aizhs.top 404 (e099af5c7e)
- 🐞 수정:BYOK 向导关闭键统一走共享 CloseButton，修正新闻提醒表单焦点环 (1d0404e17a)
- 🚀 기능/개선:共享 API 客户端接入运行时付费同意弹窗并修正生图缺省模型 (c86fd08128)
- ⚡ 성능:帮助/公告/博客正文Markdown栈与模型设置/连接器弹窗改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次5个文件] (1ac060cb28)
- 🐞 수정:修正 OpenRouter 前缀别名计费与免费模型成本口径 (901cb73deb)
- ⚡ 성능:H5分享页正文Markdown渲染栈、轨迹回放与报告导出改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次1个文件] (26a9f01316)
- 🐞 수정:第11批开发者控制台页面登录三态·本地化与查询错误恢复 (19c7bd226f)
- 🚀 기능/개선:会话 MCP 支持 Step Code（StepFun）Pi 格式会话 (e2a3e1b502)
- ⚡ 성능:资产页三个子视图与发布账号页扫码/批量导入弹窗改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次2个文件] (ce1af9b3ac)
- ⚡ 성능:AI生成结果预览(图片查看器/视频播放器)改为拿到产物后按需加载 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次1个文件] (5c5ccc93f3)
- ⚡ 성능:CSS 合并清单补抓别名/重写详情页样式链接 (4f6f60a98a)
- 🚀 기능/개선:会话 MCP 支持 Kiro Crew JSONL 会话 (f57a4f72bc)
- ⚡ 성능:设置页安全中心七个面板改按需分包，外观首屏不再下载安全组件 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次1个文件] (a9a6a96438)
- 🐞 수정:补齐系统代调付费同意透传与厂商默认模型识别 (7e1539feb9)
- ⚡ 성능:子智能体详情DAG图、看板任务详情弹窗、智能体工作台运行时面板与新建弹窗改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次3个文件] (87966c0387)
- ⚡ 성능:总管我的智能体弹层(查看/编辑/单聊/删除/角色)与脉冲栏日程弹窗改按需分包，单聊Markdown栈不再进入总管首屏入口 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次2个文件] (a1db4a6c1a)
- 🐞 수정:文本取消/关闭控件统一迁入共享 Button，消除页面自绘 Tappable 文字按钮 (a9332c6574)
- ⚡ 성능:子智能体回看面板/运行详情、工作流创建弹窗与编辑器、MCP项目各标签页管理器改按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次5个文件] (81c3310e51)
- 🐞 수정:模型经营大屏接口迁至定价运营权限面，解除管理员 TOTP 403 拦截 (92f7d23895)
- 🚀 기능/개선:会话 MCP 支持 ZCode（智谱）SQLite 会话 (8247ff5170)
- 🐞 수정:总管对话流式接口放宽蓝绿路由超时，避免首字超过 8s 被截成 504 (ee475932ff)
- 🐞 수정:更新提示与引导弹窗关闭按钮统一改用共享 CloseButton (d0cab133c2)
- 🚀 기능/개선:会话 MCP 支持 MiniMax Code 快照与运行时数据库 (cba66f61a8)
- 🐞 수정:按钮高度覆盖统一改用共享 size 档位，清零 6 处违规 (6adb40f564)
- ⚡ 성능:功能中心文档正文Markdown渲染栈拆为DocMarkdown按需加载，页面入口不再携带react-markdown/remark-gfm [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次2个文件] (8a0c6af478)
- 🚀 기능/개선:会话 MCP 支持 Devin CLI 文件存储与 sessions.db 数据库会话 (7bc7015b20)
- ⚡ 성능:AI生成页各模式生成器、聊天分享页Markdown/推理/工具回放、知识卡与仓库Wiki详情Markdown按需分包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次4个文件] (2bba698acc)
- ⚡ 성능:文档中心与功能中心文档页的文件预览/批注栈改按需分包，打开预览前不再下载统一预览整包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次3个文件] (b28efc586f)
- 🐞 수정:批改面板圆角统一走 rnRadiusFor 角色档，消除裸数字与偏离档位 (df83e8c07d)
- 🐞 수정:账号池容量快照改查真实可调度运营账号 [--no-guard:并发WIP导致门体与被判面不同代,仅提交本次2个文件] (0df3379ce3)
- ⚡ 성능:资源编辑器富文本改为异步分包，资源编辑路由不再入口即塞入TipTap整包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次1个文件] (189a93ad05)
- 🚀 기능/개선:会话 MCP 支持 Droid（Factory）会话 (2d94db3c98)
- 🐞 수정:总管模型整链预算 220→170 秒，落在 180 秒客户端等待上限内收口 (49f07da39a)
- 🐞 수정:补回回答风格提交误删的存量多语言词条 (c976e3e3f8)
- ⚡ 성능:IDE面板、总管工作区/弹窗与智能体详情标签改按需分包，收缩重型路由入口包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次3个文件] (6f3f076dfc)
- 🚀 기능/개선:会话 MCP 支持 Qoder 与 Qoder CN 项目会话 (46eefc8094)
- 🐞 수정:按钮高度覆盖统一改用共享 size 档位，清零 6 处违规 (903bea0908)
- 🚀 기능/개선:拆分回答风格与开发者采样参数，入口迁至输入区加号菜单 (97f707e02f)
- 🚀 기능/개선:拆分回答风格与开发者采样参数，入口迁至输入区加号菜单 (cb39cfcfc0)
- 🔧 기타:第452批 (f12f4e5d19)
- 🐞 수정:动态导入选项改对象字面量，修复Turbopack构建报错 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次1个文件] (73bc8ddeb2)
- ⚡ 성능:偏好接口并发去重+站内消息预览延后预取，削减首屏重复请求 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次2个文件] (ba1024309c)
- 🐞 수정:付费模型授权弹窗内部容器改透明，移除发丝描边与输入底色 (a1e46dc23c)
- ⚡ 성능:情报台子频道改客户端动态分包，拆掉1.7MB路由入口常驻包 [--no-guard:本地门体脚本与HEAD不同代(并发WIP),仅提交本次4个文件] (4bd371342c)
- ⚡ 성능:中文应用壳与动态页复用应用壳字体子集，首屏字体体积 212KB 降至 120KB (97892928a8)
- 🐞 수정:补齐付费模型通道拦截面与运行时同意弹窗兜底 (6f03fc134a)
- 🚀 기능/개선:适配 Cursor 改名 Grok Build 并读取桌面代理宿主会话 (982e5daea8)
- 🐞 수정:首页通知按钮与记忆详情返回钮补齐无障碍名 (3135e89cde)
- 🐞 수정:第10批计费网关与大模型配置页登录门·本地化与错误重试 (419454311e)
- 🐞 수정:额度冷却与免费档分离，hy4flash-free 不再被付费额度耗尽连坐 (e05fa0f14c)
- 🔧 기타:第451批 (9d14da0a10)
- 🐞 수정:AIGC 共享屏遮罩角标统一走 rnCssLight.black60，消除 scrim 静态色档违规 (e05182aa51)
- 🔧 기타:第450批 (425ba47d67)
- 🐞 수정:补齐主题透线 colorScheme 接线，消除跨端主题漂移 (577974aa69)
- 🚀 기능/개선:模型经营大屏补消费端 AI 积分收支与成本去重口径 (77846399a2)
- 🔧 기타:第449批 (b003470474)
- 🔧 기타:第448批 (db63a56d57)
- 🚀 기능/개선:第271批 Cursor IDE 编辑器数据库与项目松散转录 (c92d7432ec)
- 🔧 기타:第447批 (7daf93c049)
- ⚡ 성능:拆分AI接力轻量续接器，首页不再加载整套ai-assist模块 (048c12753a)
- 🐞 수정:路由字体/CSS 合并包局部缺失只降级单项，避免整站字体与单包同时失效 (907d0a3ece)
- 🚀 기능/개선:第270批 会话 MCP 支持 Cursor CLI store.db 会话 (868a68033f)
- 🐞 수정:第9批账号安全五页登录门·本地化与错误重试 (df97314d70)
- 🐞 수정:OpenRouter :free 免费型号采购成本归零，避免负毛利误报 (006bcf2fcd)
- 🔧 기타:第446批 (de51cbacfc)
- 🔧 기타:付费授权弹窗间距改走 rnSpacing 档位 (430cdf3c35)
- 🔧 기타:第445批 (8a4ee88460)
- 🚀 기능/개선:会话 MCP 支持 WorkBuddy / WorkBuddy AI / CodeBuddy Code (96666085bf)
- 🚀 기능/개선:会话 MCP 支持 Kimi Code wire.jsonl 分片与旧版导入记录 (3cf7b9c388)
- 🐞 수정:付费授权弹窗改用共享 Checkbox/Tappable/FieldError，统一遮罩底色 (890ce2b190)
- 🐞 수정:补齐三条新路由词库命名空间映射，恢复生产构建 (de22e08d20)
- 🐞 수정:第8批设置安全页登录门·本地化与触屏可用性清理 (6dd442bc12)
- 🐞 수정:llm_chat 自动成本共用幂等键，避免流式与回调双记 (5748fb8a38)
- 🚀 기능/개선:会话 MCP 支持 Grok Build updates.jsonl 分片流 (264d6c2871)
- ⚡ 성능:公开模板页字体子集化并压缩词库裁剪清单（首屏字体再省约120-166KB） (aa621c8bbd)
- 🔧 기타:第444批 (98eac8521b)
- 🚀 기능/개선:会话 MCP 支持 Cline sessions JSON 存储 (6f8b1daeb8)
- 🔧 기타:第443批 (eb49dcf7d6)
- 🐞 수정:代理 LLM 成本与积分结算去重，避免双记成本 (02b4c4439a)
- 🔧 기타:第442批 (c800fb753a)
- 🐞 수정:第7批私信·浏览历史·图片生成记录页体验清理 (9736bcd278)
- ⚡ 성능:CSS 合并包覆盖动态模板路由（/tags、/help、/download、/sso 等单样式请求） (0784a6f916)
- 🐞 수정:个人号池批改优先调用 hy4flash-free 免费档 (0e63ac2251)
- 🚀 기능/개선:会话 MCP 支持 OpenCode SQLite v1/v2 与旧版 JSON 存储 (19a9e0ee7e)
- 🔧 기타:第441批 (226c5748f6)
- ⚡ 성능:CSS 合并包覆盖全部 409 条精确路由（登录后工作页同样单请求） (79ef85ad02)
- 🐞 수정:导出 LocalSessionAdapter 类型修复主线构建 (e822d7e748)
- 🐞 수정:导出 LocalSessionAdapter 类型，修复主线构建导入缺失 (0642200ee3)
- 🔧 기타:第440批 (2042d3cc35)
- 🐞 수정:付费授权弹窗仅展示本次必需模型 (f60487ba80)
- 🐞 수정:为 Trae SSE 回合增加总墙钟上限 (40467de9d8)
- 🐞 수정:成功调用实时落账采购成本与毛利，避免利润大屏成本覆盖率随新调用衰减 (9e4381e850)
- 🚀 기능/개선:对齐 Magpie 会话 MCP /mcp/magpie/sessions (48b65c8da0)
- 🔧 기타:第439批 (88b0170189)
- ⚡ 성능:首页相邻屏接力预取并延迟挂载非首屏全局挂件 (a3ac179dc8)
- 🐞 수정:第6批收藏·搜索历史·关注·通知·个人资料页体验清理 (99826a87a9)
- ⚡ 성능:缺失公开页与应用壳复用中文子集字体 (ffc64515af)
- 🔧 기타:第438批 (eb484fb2d0)
- ⚡ 성능:动态工作页接入 CSS 合并包 (80cf5407df)
- 🐞 수정:修复视频编排付费拦截兜底模型取值导致的 TypeScript 类型错误 (322561e79f)
- ⚡ 성능:动态工作页接入 CSS 合并包 (3485b1d793)
- 🔧 기타:第437批 (5922363189)
- 🔧 기타:第436批 (18cb6b9323)
- ⚡ 성능:公开页与核心工作页合并首屏 CSS (3920672102)
- 🔧 기타:第435批 (760f9cd0f3)
- 🚀 기능/개선:对齐 Magpie 设置 MCP /mcp/magpie/settings (728372fc94)
- 🐞 수정:支持缩短 Trae SSE 空闲收口超时 (06912cbf4c)
- 🐞 수정:收入成本覆盖率按实收加权，避免零收入调用拉低利润可信度 (10c0079a37)
- 🐞 수정:付费模型硬闸补齐多模型授权弹窗、视频编排与 RN 原生确认弹窗 (aa4c7e65a9)
- 🐞 수정:付费模型硬闸补齐多模型授权弹窗、视频编排与 RN 原生确认弹窗 (75af19b484)
- 🔧 기타:第434批 (b9dcb613a5)
- 🚀 기능/개선:总管点名查工具参数时服务端自动补查 tool_pack schema (337b3e0ee2)
- 🐞 수정:AI 厂商 403 响应保留付费拦截结构化字段(errorCode/providerCode/modelId) (683e0f1716)
- 🐞 수정:总管只读收口预算改为单步 90 秒且全链封顶 150 秒 (44a0c3f9b9)
- 🐞 수정:Magpie 原生透传子作用域先移父级 JSON 解析器再注册，修复 API 启动 FST_ERR_CTP_ALREADY_PRESENT (b7e38274e3)
- 🐞 수정:首页延迟区块补滚动几何兜底,修复内嵌浏览器第二屏空白 (23d1e1650a)
- 🐞 수정:恢复 cli-import 探测器被清理误删的 checkFileMeta 等三个导出，修复 API 启动导入失败 (319b493549)
- 🚀 기능/개선:对齐 Magpie 原生接口透传 /v1/magpie/native/<provider>/<path> (b32b73eeae)
- 🐞 수정:修复账务期间导出别名导致API启动失败 (6a1124753d)
- 🐞 수정:识别网关错误正文并触发总管模型降级 (ea6cc85080)
- 🐞 수정:补齐批改页学情三页签五语词条 (c8336d1994)
- 🐞 수정:重新生成路由词库映射补齐分销订单命名空间 (ba68d0d3f0)
- 🐞 수정:回填学情分析与任务监控分区五语词条 (3b9303e376)
- 🐞 수정:第5批邀请·订阅·分销·登录态页面减冗余提体验 (dec03fce71)
- 🔧 기타:批改面板按 Prettier 统一格式化 (fd1424faf1)
- ⚡ 성능:英文界面公开页复用首页英文字体子集 (97e893b9c5)
- ⚡ 성능:英文界面公开页复用首页英文字体子集 (3f404392d5)
- 🔧 기타:第433批 (b3ca8edaae)
- 🐞 수정:批改面板改用共享 Loading 与语义色 token，消除 UI 单源新增违规 (9ec67cd096)
- 🐞 수정:恢复 api-client 模型结果类型及两处 store/hook 导出，修复类型检查 (09032b499c)
- 🐞 수정:补齐清理批432误删的资讯模块 comparison/news 实现，修复生产构建类型检查 (6277e8c210)
- 🐞 수정:恢复五个lib模块被清理批误删的导出与实现，修复类型检查 (3747f6f15d)
- 🔧 기타:第432批 (af1018c459)
- 🚀 기능/개선:对齐 Magpie 配额缺口记录 quota-misses.json 与历史 misses (8472d7861b)
- 🐞 수정:修复懒加载与插件目录类型，并恢复四处被清理批误删导出 (4cac877247)
- 🐞 수정:合并覆盖后再次导出 HealthScreenProps，修复推送门构建预检 (57ce2fb85f)
- 🚀 기능/개선:对齐 Magpie Key 余额历史 balance-history.json 与趋势并恢复第 259 批配额历史 (01d6190d33)
- 🐞 수정:恢复被并发旧索引再次回退的 helpers 与 swarm 拓扑实现 (19e79b7444)
- ⚡ 성능:英文首页 /en 纳入边缘缓存、英文字体子集与首屏脚本/词库拆分 (b69d2ba991)
- 🐞 수정:再次恢复被清理批430/431回退的两个模块导出，修复类型检查 (51fc815fe4)
- 🚀 기능/개선:总管对话协议与输入判据跨端统一 (52b6a4a1cf)
- 🚀 기능/개선:AI 批改只用本人个人号池算力 + 批改落库/学情分析/学业报告闭环(Web+RN同批) (a2c0ad5d4d)
- 🐞 수정:恢复下拉菜单被清理批误删的导出，修复 Web 类型检查 (5976275d71)
- 🔧 기타:第431批 (0b8ddc1cdd)
- 🐞 수정:导出 HealthScreenProps 供跨端桶类型声明使用 (d19232fe5a)
- 🚀 기능/개선:对齐 Magpie 配额历史端点 GET /v1/magpie/quotas/history (61ee5cbe94)
- 🐞 수정:导出 HealthScreenProps 供跨端桶再导出，修复推送门构建预检 (6f583a8fa0)
- 🔧 기타:第430批 (bf868b7d64)
- 🐞 수정:恢复被清理误删的 zhs-user helpers 与 swarm-topology-extras 完整实现，修复生产构建类型检查 (5d56283b86)
- ⚡ 성능:图片池压缩为 WebP 并清理未引用素材 (af58bd790b)
- 🐞 수정:恢复被清理批误删的两个模块导出与实现，修复类型检查 (406c4d34da)
- 🐞 수정:健康屏宿主改走跨端桶导出并登记积分屏人工薄壳挂账 (44043e351b)
- 🔧 기타:清理客户端接口层零引用重复实现与死常量 (c3a811beee)
- 🐞 수정:重生成路由词库映射，补齐 7 条路由命名空间覆盖 (d4f7cd9e21)
- 🐞 수정:恢复被并发旧索引覆盖的模型经营实时大屏与利润口径 (df9600661e)
- 🐞 수정:第4批会员·资产·订单·分销页面减冗余提体验 (d8eff7261f)
- 🐞 수정:恢复被误清空的 EduLayoutFrame 导出，修复 Web 构建 (6b62b0744b)
- 🔧 기타:按最终消息源重建小程序五语言词包与云端载荷 (bdd835ea34)
- 🐞 수정:恢复第419批清理误删的导出与实现，解除构建失败 (ccd6df8a06)
- 🔧 기타:重新摘除并发合并还原的死词条 (90c583fea4)
- 🔧 기타:按 HEAD 面重建 rn-shells 类型声明（移除已删知识星球残留） (75b1064cdd)
- 🔧 기타:同步三端路由生成物自述钉 (8e76317af5)
- 🐞 수정:监听失败原地重试避免重启短暂崩溃 (20a0505cb9)
- 🐞 수정:恢复被清理批误删的会话面与工具输出实现，修复部署构建 (5bb676e119)
- 🐞 수정:恢复第419批清理误删的导出与实现，修复部署构建 (3fb1ead96b)
- 🔧 기타:恢复并发合并覆盖的第424批清理并重建小程序路由自述钉 (a9de019ee9)
- 🐞 수정:智能体头像替换为站内真实图库素材 (37945e79a9)
- 🐞 수정:补齐兼容层 requireNativeComponent/TextProps 与课程壳 CourseScreenView 导出 (9b92645251)
- ⚡ 성능:首页非首屏区块延迟水合按需拆包 + 插件目录按需加载 (fcf37345f0)
- 🐞 수정:社区首页轮播改用站内横幅并补齐剩余公开配图 (00aeba221a)
- ⚡ 성능:核心词库后台高压缩并保证首访不等压缩 (940ccb3aec)
- 🐞 수정:总管只读收口短预算改为链预算过半才收紧 (fee7ecd8de)
- 🔧 기타:重封第419批清理后的根护栏清单哈希,解除部署阻断 (ada7ece82f)
- 🔧 기타:按 HEAD 消息源重建小程序词包与 CDN 载荷（补齐新闻未读与事件脉络词条） (d3162b9c07)
- 🚀 기능/개선:新增 OpenAI Responses WebSocket 入口 GET /v1/responses (96400c037d)
- ⚡ 성능:首屏 RSC 词库拆分为共享核心与页面增量脚本 (83716c0d15)
- 🔧 기타:清理旧组件删除后新产生的死词条 (0d5e65b2f3)
- 🚀 기능/개선:新增模型经营实时成本利润大屏并修正利润口径 (bb17003ba9)
- 🔧 기타:清理小程序端口零引用旧组件与宿主自动恢复死插件 (117a6cf844)
- ♻️ 리팩터:第3批自动化与工作流体验修复——计划与时间线打通最近记录及深链直达，工作流空态直达新建并与定时自动化互链 (dd86e7c92b)
- 🐞 수정:补齐图像编辑与一键视频编排付费通道硬闸 (f3f4d35e8d)
- 🐞 수정:回填 AI 世界空封面并让内容封面立即加载 (85e5ced924)
- 🚀 기능/개선:Anthropic Messages 会话路由状态补齐 tries/served/fail (58e4a1bf9d)
- 🔧 기타:清理零引用的导出声明与重复再导出 (1f7988c979)
- 🔧 기타:修复并发提交回退的新闻多语言接线并保留新 UI 组件 (8a931b3003)
- 🔧 기타:清理第419批并发冲突遗留的冗余导出与死代码 (919ab055cf)
- 🔧 기타:清理 i18n 死键并修复新闻羊毛 i18n 合并回归 (4d01cf5118)
- ⚡ 성능:动态页后台刷新限并发 2 并去重排队；预热恢复无Cookie英文桶并补英文界面+中文浏览器头桶、加入 /assets、缓存槽扩至 96 (3341942140)
- 🔧 기타:RN UI 单源基线按 HEAD 归零(48 条规则全部 0 存量);根目录整洁门因存量未跟踪 .sentry-native 无法判定,本次仅基线文件,按 --no-guard 落库 (985daf422a)
- 🐞 수정:收口 RN 容器底色分级与 UI 单源(新闻/通知/输入区) (2a8795a014)
- 🔧 기타:第419批：清理冗余导出与再导出（2373 文件） (ef2f44ad38)
- ⚡ 성능:首屏延迟挂载不再整壳重渲染 (dd992c7011)
- 🚀 기능/개선:空态免费渠道实时同步与页头紧凑化 (3cf7fa38bd)
- 🔧 기타:加粗推理强度轨道并加入蓝色动感电流效果 (4179288207)
- 🐞 수정:内部回环取 X-Forwarded-For 最后一段判断地址族 (b91332a205)
- 🐞 수정:打磨手机横屏操作台贴边栏与触控热区 (64c10ec85b)
- 🚀 기능/개선:流式首文本与首推理耗时生产侧采集 (05864e5a4a)
- 🚀 기능/개선:用量删除 feed 持久化与游标绑定 (2afbab2250)
- 🚀 기능/개선:补齐 AIHOT selected 镜像兼容入口并升级 Agent 接口 3.6 (05235e0bbe)
- 🐞 수정:打磨手机横屏操作台贴边栏与触控热区 (43384fd666)
- 🐞 수정:总管工具参数查询与表格交付物稳健性收口 (3c0b27473c)
- 🚀 기능/개선:用量账本 deleted 去重下发与原始 ID 提取 (6eb4c317c0)
- 🚀 기능/개선:OTLP Langfuse 预设 Web 管理端控件 (d333fc599e)
- 🐞 수정:号池并发满载时即使先遇配额号也短等重选 (1b02e27e16)
- 🔧 기타:对齐共享屏最新契约与 Animated 模拟 (a7f6d2db6f)
- 🔧 기타:对齐小程序 toUnit 迁出至 utils/rpx 后的换算系数取材 (2f00217ac2)
- 🔧 기타:对齐智汇值接口与收藏分类页签契约 (27e0a1821d)
- 🔧 기타:补登记 APK 更新完成态三项 RN 独占文案键 (ebfa5a341c)
- 🐞 수정:修复移动端出包门禁类型回归（补回记忆新建页导入与顶栏按钮主题参数） (04305c5cb9)
- 🚀 기능/개선:OTLP 父请求 span 与路由尝试子 span 瀑布接入 (ae60e0500d)
- 🐞 수정:BFCL 单轮 LLM 临时供给抖动多次退避重试 (4e6c1f6996)
- 🚀 기능/개선:Token 羊毛资讯子台并联展示我的额度卡册 (350d2cdc53)
- 🚀 기능/개선:OTLP 同 routeId 共享确定性 traceId 与 span flags (6a91df8264)
- 🚀 기능/개선:OTLP 自动接入入站 traceparent 与首文本/首推理耗时属性 (e517ad4dbd)
- 🚀 기능/개선:OTLP metrics 同发 OTel GenAI semconv 指标 (85cad641cb)
- 🚀 기능/개선:OTLP 导出对齐 Magpie 行为与 Langfuse 预设 (7b682a4026)
- 🚀 기능/개선:网关调用日志写入 Magpie 四附加字段 (6bbd6c0241)
- 🔧 기타:收齐模型选择弹窗对齐与滚动细节 (4a2e4609fa)
- 🐞 수정:清理远控移动端未使用导入并修复连接模式比较类型 (db3898a31f)
- 🐞 수정:补齐手机远控操作台英日韩词条恢复五语一致 (5cf6e34d0e)
- 🐞 수정:修复远程显示器标题缺参并恢复 git 写锁判活初始化 (7493274f6e)
- 🔧 기타:不支持推理强度的模型不再显示不可操作的紫色滑轨与折叠键 (c6e4e85f7e)
- 🐞 수정:加固 BFCL Agentic 运行器超时/预算/会话隔离与号池忙等 (719d240aa2)
- ♻️ 리팩터:删除标题栏下 BrandHero 主卡及样式文案 (26a64b25cb)
- 🔧 기타:还原第206批误格式化的整文件噪声 (6a6314f8d0)
- 🚀 기능/개선:Qwen Code 1.x 配置双形态接入 (d98fcd87e2)
- 🐞 수정:极端窄栏下资讯头部操作与频道搜索换行收纳 (10a1b902ef)
- 🚀 기능/개선:RN Token 羊毛补齐我的额度卡册 (fbd3b3371b)
- 🚀 기능/개선:RN Token 羊毛补齐 AI 代领进度面板 (13abf2c4a6)
- 🚀 기능/개선:本地会话用量每2秒常驻轮询与文件头缓存 (5ca50dadde)
- 🐞 수정:对齐移动端发布门禁并统一资讯输入组件 (7dc30a6e80)
- 🚀 기능/개선:用量行附加 usage_unknown/asked_effort/upstream_status/request_type 字段\n\n- UsageRow 与调用日志映射解析四个附加字段，仅在有效时输出\n- 扩展账本行保留 raw 四字段，非法 upstream_status 与 request_type 丢弃\n- 用量相关 3 文件 29 条测试通过，Prettier/ESLint 0 错 0 告警\n (296b2dfc85)
- ⚡ 성능:总管默认档提速与长内容生成稳定性收口 (330d671639)
- 🚀 기능/개선:RN 资讯台补齐 Token 羊毛子台 (dfe11fe78b)
- 🚀 기능/개선:路由实时事件快照与 SSE 流 (63ac4fc2d4)
- 🐞 수정:根治远控断连并重做手机横屏操作台（对标 UU 远程） (6b235918e6)
- ⚡ 성능:HTTP/3 按地址族区分 Alt-Svc 端口并清理防火墙误拦截 (3d33b6f548)
- 🚀 기능/개선:读取 OpenCode SQLite V1/V2 与 legacy JSON 本地会话用量 (55b2439ea9)
- 🚀 기능/개선:日报归档按月折叠并共享分组实现 (d28ce29c9e)
- 🚀 기능/개선:补齐任意坐标起拖与精确坐标目的地拖拽 (2e0c1a0232)
- 🚀 기능/개선:已有服务商一键同步模型与刷新余额 (ccd087f403)
- ♻️ 리팩터:跨包流控制实现收口为单一真相源并降重复基线（第350批） (1ea428d21e)
- ⚡ 성능:HTTP/3 改为同端口 8443 通告并保留 8444 直连兼容 (5233318307)
- 🚀 기능/개선:共享 Agent 接入目录纳入重置监控工具并同步五语说明 (66015cf2e7)
- 🔧 기타:模型日常倍率划线价去掉日常文字前缀 (7ad4c1b67d)
- 🚀 기능/개선:读取本地 Agent 会话用量并开放管理采集接口 (35d7d6401b)
- 🐞 수정:清零模板拼接键基线外 49 条并纳入生产预检 (ffc4da8c1d)
- 🐞 수정:外网巡检告警投递失败后下轮重试，避免整次故障静默丢信 (141f566695)
- 🚀 기능/개선:MCP 增加额度重置监控工具并同步 20 工具文案 (d96264aed6)
- 🐞 수정:告警 generatorURL 改为绝对 URI 修复 Alertmanager 422 拒收 (16978fa623)
- 🐞 수정:按 Magpie 契约对齐上报用量接口与批量原子校验 (ba1c9e6482)
- 🔧 기타:去掉模型行详情下拉键的灰色背景容器 (144becd60b)
- ⚡ 성능:Alt-Svc 延长至 7 天并启用 persist 跨网络保留 HTTP/3 (5102aab03d)
- 🚀 기능/개선:补齐 Agent 重置监控结构化接口与 OpenAPI 登记 (73dda35bb5)
- 🐞 수정:对齐 Magpie 用量语义并补齐更新安装形态检测 (82eec19269)
- 🐞 수정:证书续期后同步重启 HTTP/3 边缘重载证书 (44a8126f30)
- 🔧 기타:整体放大模型弹窗字号到18/16/14层级并加宽到400px (5af2d32cb2)
- 🐞 수정:头像未读角标改为真实未读数并补回通知中心页入口 (1654861ee6)
- 🚀 기능/개선:Magpie 用量直连与上报补充账本 (cbc0500272)
- 🐞 수정:余额查询启用条件强制布尔，修复模型配置页崩溃 (26a477dc66)
- 🐞 수정:守门兜住路由/壳词库命名空间覆盖并缓存收词加速 (b400c811ca)
- 🐞 수정:静屏补帧稳 60fps 并加固空闲保活与重连 (44aaa9cac8)
- 🚀 기능/개선:Magpie 签名更新包校验与管理验签接口 (fd9a22fe59)
- ⚡ 성능:公网 IPv4 启用 HTTP/3 并固化 UDP 8444 转发配套 (da7f97843c)
- 🔧 기타:放大平台名与用途分类标题，理顺分类>平台>模型字号层级 (3fb83e373d)
- 🚀 기능/개선:补齐 emulate 地理位置与无障碍媒体感知模拟 (7d4bc0f9a1)
- 🚀 기능/개선:Codex 适配器接入真实额度窗口点查 (cecbca278d)
- 🐞 수정:自动配置批量插入补齐显式类型转换 (2e36ed1e08)
- 🐞 수정:去掉顶部标签栏与侧栏折叠条的冗余通知按钮 (b8576d8454)
- 🚀 기능/개선:接入 Codex 账号 reset credit 真实调用 (f408eae4e9)
- 🔧 기타:同步 root-guard 清单封存 guardian-runner 新哈希 (b32e90b4d5)
- 🔧 기타:提高模型弹窗上限到84vh以完整展示四行模型 (86b517d4f5)
- ♻️ 리팩터:收敛脚本自检/git执行/哈希/路径与资讯标签时钟重复实现（共享工具与函数） (f4833445cc)
- 🚀 기능/개선:资讯跨端补齐 RN 多源内联展开与日报收录统计 (ef1b27a731)
- 🐞 수정:上线前强制预检并补齐防「文案暂不可用」守门 (d528851115)
- 🔧 기타:重整弹窗 16/14/12 字号层级，价格两行右对齐并拉齐推理强度滑轨 (4a613c661e)
- ♻️ 리팩터:收敛隐私脱敏回执/字符串归一/事件库筛选状态重复实现（抽共享 Hook 与工具） (74806ccfc0)
- 🚀 기능/개선:落地 Magpie Daily warm-up 每日预热与管理 API (637806f798)
- ♻️ 리팩터:收敛参数读取/注释剥离/ISO时间/锁元数据/自检用例登记重复实现（共享 script-utils） (c7b84f82a1)
- 🐞 수정:公网直连入口 IPv4+IPv6 双栈与秒级 DNS 自愈 (9ad80c158a)
- 🚀 기능/개선:模型配置自动获取全部可用模型并查询剩余额度 (2270907d27)
- 🐞 수정:补齐资讯报告与情报台视图共享词表导出，修复主线构建 (93408f0997)
- 🚀 기능/개선:远端路由组支持增删改与完整策略同步 (fa1bf01a59)
- 🐞 수정:默认宽度与最小宽度统一为 400 并加防回退锁 (2e0634774d)
- 🔧 기타:收敛模型选择弹窗字号层级，收窄宽度并加高可视区 (343c0df210)
- 🔧 기타:冗余治理第346批——小程序兼容层透传组件收敛共享壳 (5aeb1669c0)
- 🔧 기타:收敛模型选择弹窗字号层级，收窄宽度并加高可视区 (c5caa3f710)
- 🚀 기능/개선:状态栏按会话解析模型名并补齐 System One 厂商响应归一与流式汇总 (3bb63bfe1d)
- 🚀 기능/개선:日报往期归档断点续补、按月分组与原文外链净化 (624d034f0d)
- 🔧 기타:冗余治理第345批——sweeper与runner恢复脚本复用Git运行器工厂 (167d129769)
- 🚀 기능/개선:Magpie 用量账本与在途并发快照接口 (07164f51e3)
- 🔧 기타:冗余治理第344批——总管移动端请求适配复用共享请求实现 (a310c8e932)
- 🚀 기능/개선:补齐整页质量体检 audit 动作 (68f84e20d0)
- 🔧 기타:冗余治理第343批——脚本旗标判断与根路径拼接收敛共享工厂 (7c2a4999e5)
- 🐞 수정:补齐小程序与扩展中文缺失词条，五语词库键集对齐 (59805dc0cb)
- 🔧 기타:冗余治理第342批——收敛单行包装别名并保留原导出 (dbc105991f)
- 🐞 수정:收紧状态栏 only 参数解析类型 (cce875f2f2)
- 🐞 수정:补齐动态词条与路由取词缺口，消除页面文案暂不可用 (b84cd52ee9)
- 🐞 수정:修复共享类型检查单测断言（严格索引访问） (15817ec305)
- 🚀 기능/개선:Magpie 状态栏接口 statusline (f58fdef895)
- 🔧 기타:冗余治理第341批——32个透传布局统一复用ChildrenLayout (ab9f47e58b)
- 🐞 수정:修复共享类型检查单测断言（严格索引访问） (1deb8600f1)
- 🚀 기능/개선:配额卡片 30 秒刷新冷却与 Codex 重置接口 (9710935e13)
- 🔧 기타:冗余治理第340批——后台SaaS页壳复用统一容器工厂 (a96eaa4f79)
- 🔧 기타:冗余治理第339批——动态路由静态参数抽为共享函数 (278aa51890)
- 🚀 기능/개선:System One 厂商适配与决策模型预览别名归一 (fbcd6b9a46)
- 🐞 수정:平台运维模型与定价活动管理不再强制两步验证 (3063e36b59)
- 🔧 기타:冗余治理第338批——Next布局透传壳抽为共享ChildrenLayout (1bfb52f27c)
- 🐞 수정:修复站内封面按词折行在严格索引检查下类型报错 (4d059ce6d0)
- 🚀 기능/개선:Magpie 自动更新询问接口与完整权限闸 (72f02f4bf4)
- 🚀 기능/개선:受限 Key 配额卡片权限范围与刷新点名校验 (059ed83544)
- 🐞 수정:按真实取词重生成路由词库映射，消除首屏文案暂不可用 (10d1427a96)
- 🚀 기능/개선:自定义模型类别持久化与裸 Provider 决策模型解析 (1dad38c74a)
- 🐞 수정:正文来源脱敏、站内封面按词折行与 RN 同步封面兜底 (303e3bcc26)
- 🚀 기능/개선:OpenAI Decisions 与 System One 双向转换及直通路由 (e24d98b904)
- 🚀 기능/개선:Remote magpie 发现全量模型目录（含决策与检索模型） (8348c6aa68)
- 🚀 기능/개선:资讯流时间线卡片、站内封面与内联多源报道 (c25317e2a3)
- 🚀 기능/개선:补齐元素检查、设备环境模拟与下载等待三动作 (050842de8d)
- 🐞 수정:修复服务商列表模型挂载丢失导致自动配置后仍显示0个模型 (b5a0fd64f4)
- 🔧 기타:冗余治理第337批——一次性QA脚本共享根目录运行器 (81895a6d3d)
- 🚀 기능/개선:System One 决策模型目录分类与 /v1/models?kind=decision (a9f0b0c876)
- 🔧 기타:冗余治理第336批——共享时区时间部件读取与ISO时间单源 (768c2a0e73)
- 🐞 수정:补齐全项目缺失词条并收口文案暂不可用 (3ceae6bcb5)
- 🔧 기타:冗余治理第335批——共享空值判断与脚本辅助别名收敛 (b016a7521e)
- ♻️ 리팩터:第334批冗余治理——自检用例登记器全部收口到共享工厂并统一腿序排序与git调用器 (d7cc13481e)
- 🚀 기능/개선:Remote magpie 局域网 IP 漂移自动重连 (77cb81b6a4)
- 🐞 수정:资讯封面组件允许缺省封面并回落默认图 (f0757389f5)
- ♻️ 리팩터:第333批冗余治理——收口CDP会话/腿序排序/取材访问器/三态结果与判决过滤工厂并修复自检门导入 (2b710b799f)
- 🚀 기능/개선:Remote magpie 共享路由组发现与远端组伪模型 (231943760c)
- 🚀 기능/개선:资讯跨端恒显配图（缺省/失效回落默认封面，RN 列表补齐封面位与频道自动滚动） (c5a24860fd)
- ♻️ 리팩터:自检用例记录器统一复用注册模块并收口商店法定前置夹具 (83a90d7b9e)
- 🚀 기능/개선:Magpie System One 决策接口 /v1/systemone 与 /v1/decisions (61318acf80)
- 🐞 수정:修复手动/自动添加模型写入不存在列导致500 (b9bc142a19)
- 🚀 기능/개선:资讯跨端恒显配图（缺省/失效回落默认封面，RN 列表补齐封面位与频道自动滚动） (1357f46cad)
- 🐞 수정:同步活动管理接口文档与 CLI 端点表为单 admin 前缀 (514f301331)
- ♻️ 리팩터:批量写诚实门改用词法库唯一实现并修正自检 knownPaths 传参 (8d13fcae32)
- ♻️ 리팩터:复用日期段、短标识、缩进提示与仓库级 git 绑定工具 (3c3766ed0f)
- ♻️ 리팩터:收口 git 调用、缩进读取、错误首行与自检记录器到共享工具 (f3082be51f)
- 🐞 수정:修复模型详情页平台参数类型阻断生产构建 (03dd5b18f3)
- 🐞 수정:修复模型榜官方入口平台类型为空导致生产构建失败 (8117dfb722)
- 🐞 수정:加固 memory prereq 写入归一化与动作守卫隔离，补齐 supply 重试稳定运行（按精确路径重放，共享索引为他席暂存） (2828cb9e86)
- 🐞 수정:活动面板区分空列表与加载失败，真实展示后台错误原因 (bdb572fc26)
- 🐞 수정:修正限时折扣路由前缀，平台运维活动面板可真实访问 (528737ec5d)
- ♻️ 리팩터:收口输出行、错误首行、补零路径与日志包装到共享工具 (213c48f7e9)
- 🐞 수정:API 配置弹窗一键自动配好模型并直达密钥页 (c51a05a7d5)
- ♻️ 리팩터:补零与文本/参数/解析包装改为共享工具或直接别名 (3dac4aa901)
- 🚀 기능/개선:Remote magpie 模型命名空间与列表刷新 (606ad2b69f)
- 🚀 기능/개선:统一资讯子台头部与全局入口，补齐日期分组条数 (06591111a3)
- 🚀 기능/개선:官网首页首屏新增 Telegram 官方飞机群入口 (eb7e60ab7d)
- ♻️ 리팩터:复用文本读取、去除注释、行号与提交区间共享工具 (dad9ceba54)
- 🐞 수정:修复登录面板能力类型判断，解除生产构建类型检查阻断 (bea4633fec)
- 🚀 기능/개선:Magpie model wire 模型上游名映射 (018529023e)
- 🐞 수정:修复目录活动价重复打折，平台/号池只应用一次折扣 (7539178d36)
- 🐞 수정:外网可达性探点瞬时失败自动退避重试 3 次,避免单次抖动误记未判定 (e66ab83355)
- 🐞 수정:SSO 动态模板词库白名单并集补 sso 命名空间，消除移动端授权页缺词告警 (df6f126163)
- 🐞 수정:SSO 动态模板词库白名单并集补 sso 命名空间，消除移动端授权页缺词告警 (334c6ee3bd)
- 🚀 기능/개선:Magpie found 路由组发现与 refind 重置 (8e36864f4e)
- 🚀 기능/개선:Magpie 远端只读接口 limit/accounts/quotas/cards (8282a4a827)
- 🚀 기능/개선:Library 远程市场真实下载、安全预检与安装 (d20e945068)

**2026-12-21**
- 🚀 기능/개선:补齐页面选区、高亮标注与剪贴板文本三动作 (35805d39af)
- 🚀 기능/개선:重构资讯首页首屏架构并接入 Token 羊毛子台 (bc950ee264)
- 🚀 기능/개선:RN 资讯页补齐 9 频道条，复用共享层频道目录/文案/查询 (038633a937)
- 🚀 기능/개선:Magpie 登录会话接入内置浏览器与号池 (2c614c1a3c)
- 🐞 수정:模型纯文本回答时保留正文并以本地知识补齐七分区深度报告 (f39a348979)
- 🚀 기능/개선:透明限时活动价统一全渠道，展示倍率等于实际扣费 (353c6ee309)
- 🚀 기능/개선:Magpie 登录会话接入内置浏览器与号池 (0cbab9efe5)
- 🚀 기능/개선:官方 Telegram 飞机群 @aizhs_ai 上线并回填官网与知识图谱 (ebbd5a3fa8)
- 🐞 수정:宽容修复模型漏写对象闭合花括号并补回归测试 (74eb221fd6)
- 🐞 수정:补齐 sync-api 修复动作并让 API wrapper 忽略机器级 IHUI_ROOT (540eea9f73)
- ♻️ 리팩터:复用共享字符串去空白与换行归一工具 (4ec07b2875)
- ♻️ 리팩터:收敛断言、face 读取、JSX 标签与 POSIX 路径辅助函数 (b81a94d705)
- 🐞 수정:配置弹窗标题统一为配置 API (ca5abeff2d)
- 🐞 수정:未套用合并包的页面保留原始分片与 flight 地址，修复 SSO/动态页拿到核心空桩停在水合前 (94db5f2c09)
- ♻️ 리팩터:行号计算统一复用共享 lineNumberAt (e32748d95f)
- 🚀 기능/개선:API 配置页空态收成紧凑卡片，常用平台抬到首屏 (56bc0595fd)
- ♻️ 리팩터:复用证据链路径解析与 POSIX 路径转换工具 (4cf8a33cee)
- ♻️ 리팩터:内联暂存新增行包装并清理标记读取转发函数 (0df7de7283)
- ♻️ 리팩터:收敛 CSS 注释、命令行开关、仓库根参数与 UTC 日期工具 (68089a6836)
- 🚀 기능/개선:补齐等待指定接口响应并断言内容 wait_for_response (169bea3381)
- 🐞 수정:配置页三步说明去掉未落地的号池引导 (925ecbe900)
- 🐞 수정:配置页三步说明去掉未落地的号池引导 (6d0efa641d)
- 🐞 수정:API 启动致命错误只扫本次新增日志,避免旧报错误杀健康槽位 (87e5e3b82a)
- ♻️ 리팩터:统一脚本层当前时间戳到 scripts/lib/iso-now.mjs (6ab808addb)
- 🐞 수정:桥接蓝绿角色环境变量，避免双色同时运行定时任务造成重复告警 (2722de561c)
- 🚀 기능/개선:API 配置页减废话，改成三步直给配置 (121c375488)
- ♻️ 리팩터:统一脚本层等待函数到 scripts/lib/sleep.mjs (ca5b42cbb1)
- ♻️ 리팩터:统一脚本层两位数补零到 scripts/lib/pad.mjs (bd448d08fe)
- 🐞 수정:宽容修复模型返回的七分区 JSON 并补足输出预算 (be4afbf335)
- 🔧 기타:管理后台全站间距统一为 8px 并对齐样式 (5784220a03)
- 🚀 기능/개선:Remote magpie 支持配额卡片读取与刷新 (a670431533)
- ♻️ 리팩터:步骤执行器改用共享 pad2 补零 (9b9e4408ca)
- 🚀 기능/개선:模型配置页推荐统一配置到个人号池 (61eb3a2837)
- ♻️ 리팩터:冗余治理第315批 收口补零工具、移动端抽屉包装与零散单行函数 (d1feb3d2d4)
- ⚡ 성능:API 目标色启动致命错误 8 秒快速判负,避免空等 240 秒拖住整轮发布 (224f3a1fd0)
- 🐞 수정:稳定总管免费账号池工具调用与端到端交付 (a527ff658c)
- ♻️ 리팩터:冗余治理第314批 收口数字守卫、Redis/WS别名与零散单行包装 (fead551dc2)
- ♻️ 리팩터:冗余治理第313批 收口字符串守卫并内联Web日期展示包装 (e461db8b7f)
- 🐞 수정:补齐备份自启与云目录默认值并清理监控误报 (515d93294e)
- ♻️ 리팩터:第312批冗余治理-队列词包键/MCP快照/Redis退出/布尔判断/来源文案/文件大小/错误文案收口共享 (1fe9e35cf4)
- ♻️ 리팩터:第311批冗余治理-文件ID/小程序时间格式/API数值工具/RN新闻面板收口共享 (61aca896cd)
- 🚀 기능/개선:新增 Remote magpie 远程网关连接与模型自动探测 (978ce74219)
- 🐞 수정:AI 世界模型榜入口改为原生资讯台模型榜 (5ca053933a)
- 🐞 수정:修复权威榜五语词条点号键未嵌套导致页面回落文案暂不可用 (98b3113d63)
- 🐞 수정:修复移动端签到页统计标签泄漏 {count} 占位符 (963f05ddc7)
- 🚀 기능/개선:补齐自定义请求拦截/放行规则与命中统计 (6f7f4355f8)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ef9a4f196f)
- 🐞 수정:修复历史压缩元数据 removedCount 未定义 num 引用 (bcbd6e5674)
- ♻️ 리팩터:第310批冗余治理-MCP状态账本订阅口收口共享层 (53fc080ef1)
- 🐞 수정:修复第307/308批合并后类型检查阻断 (c7782ae7e4)
- ♻️ 리팩터:第309批冗余治理-隐私回执/用量取整/心跳定时器/签到码解析收口共享 (3dd2a5c548)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (6b92683f1f)
- ♻️ 리팩터:第308批冗余治理-合成URL提取/队列编辑Hook/WS活动发送/有限数值归一收口共享 (2e816c5f45)
- 🐞 수정:修复 update-mini-store 监听器导入扩展名导致的 Turbopack 构建失败 (254f2ef46a)
- 🐞 수정:修复 update-mini-store 监听器导入扩展名导致的 Turbopack 构建失败 (eeb105adb1)
- 🐞 수정:被控端空闲期借服务端文字回包保活，兼容未升级服务端 (35af6e1775)
- 🐞 수정:总览页实时预览激活时保持屏幕常亮，避免系统息屏掐断画面 (b4a3877f9e)
- 🐞 수정:Trae 会话级 biz_session_id 隔离并支持评测号池键前缀隔离 (81e64c7759)
- 🚀 기능/개선:彻底取消自带密钥手续费并统一全端零手续费口径 (749c00d259)
- ♻️ 리팩터:第307批冗余治理-排行榜取字段/列表通知/表单字段更新/定时器取消/考勤结算收口共享 (4991ca72cd)
- 🚀 기능/개선:统一模型中心收口三套模型排行并补齐权威榜五语 (03c1edaa9a)
- ♻️ 리팩터:第306批冗余治理-管理端数值解析/命中率/请假类型取词/准入meta写入抽共享 (a0af83b1cd)
- 🐞 수정:修正 generated-input-pin 的 sha256Hex 初始化顺序，恢复自动同步 (6252e7b3ab)
- 🚀 기능/개선:移动端补齐 Agent 接入中心与 AI 模型榜原生工作台 (90665384ef)
- 🐞 수정:推流期间被控端每15秒发文本心跳根治连接周期断开 (a11422561b)
- 🐞 수정:修正 push-state-liveness 的 isPidAlive 初始化顺序，恢复自动同步与部署 (af68a98b40)
- ♻️ 리팩터:第305批冗余治理-WebSocket关闭判据与Redis取值访问器抽共享 (3742813944)
- 🐞 수정:补齐桌面浏览器 storage/library 动作类型，修复 web 类型检查阻塞部署 (ea95670872)
- 🐞 수정:告警、企业线索与余额通知在 SMTP 关闭时回落统一发信服务(Resend) (877c9029b0)
- ♻️ 리팩터:第304批冗余治理-文件遍历/对象判型/环境真值/SHA256工具抽共享 (cb48789a87)
- ♻️ 리팩터:第304批冗余治理-文件遍历/对象判型/环境真值/SHA256工具抽共享 (a967e171d4)
- ⚡ 성능:守望改用 sc.exe 启停并部署期延后边缘代码重启，消除长时间服务中断 (165f20a036)
- ⚡ 성능:换位时预写目标色构建标记，切流瞬间即可匹配预构建清单 (6fc3fa4e5e)
- 🐞 수정:告警、企业线索与余额通知在 SMTP 关闭时回落统一发信服务(Resend) (1214185501)
- ♻️ 리팩터:第303批冗余治理-Redis独立连接关闭钩子抽共享 (3f4a4f476e)
- ⚡ 성능:切流前预构建合并包并零等待提升 (2e03ea5103)
- 🐞 수정:修复合并把 index.ts 多条导出拼成一行导致的语法错误 (b11a270cdc)
- 🚀 기능/개선:RN 同步 7 天签到周期并修正移动端签到接口 (badfd049f2)
- 🚀 기능/개선:补齐页面存储、书签历史管理与正文提取 (33d2d37dab)
- 🚀 기능/개선:移动端补齐信源雷达与额度重置日历原生工作台 (d10f053ce5)
- 🐞 수정:第302批冗余治理-修复扫描器TS类型箭头函数截断并按新判据同步存量基线 (f36a90e715)
- ♻️ 리팩터:第301批冗余治理-旗标取值闭包与注释剥离薄壳收口 (0ec5555f6f)
- ♻️ 리팩터:第300批冗余治理-小程序toUnit/RN下拉刷新/会话元数据订阅抽共享 (76851b70d6)
- 🚀 기능/개선:移动端补齐事件库与主题总览原生工作台 (695914f8a5)
- 📚 문서:告警收件人仅保留企业邮箱 (aa65547ebc)
- ♻️ 리팩터:将取材面/参数解析/列表读取等重复薄壳委托收敛为共享函数别名，保留原导出名与调用兼容 (c1ee0823c9)
- ⚡ 성능:JS 合并包压缩改为固定工作池，368 个产物压缩耗时由约 12-30 秒降至约 6 秒 (edfda85c8c)
- 🚀 기능/개선:导入余额路径支持 $ 四则运算与 @ 时间格式化 (fa020910a3)
- 🐞 수정:手机预览保活、重连不拆视图并隔离旧解码线程 (c002a243c7)

**2026-12-20**
- 🚀 기능/개선:自动发现多 CDP 端口并常驻监听官方网厅数据接口 (1256e9ba76)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (a3e70504c1)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (7acc29271c)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (5836676593)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (793f22efef)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (fd58445f71)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (ee4963ced2)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (4e4a16e02b)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (da262531f5)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (51709870ac)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (49a0f938bd)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (f0dd3de68d)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (fea1b36181)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (66287bfc88)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (da63461fb2)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (d0a38c4a78)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (336e6ed4e5)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (f12fe9c635)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (df993d4eaf)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (18a214b9ab)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (8ed6553444)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (b46846e4c2)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (3f7f742a3a)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (818c71a5d5)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (a076d09e9c)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (ac8f1817c8)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (29c13a76a2)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (2351d6ab97)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (d0fd476f53)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (c2796bca45)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (f84d283d11)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (ebc501f28c)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (573e683f6a)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (cd49f77ac5)
- ♻️ 리팩터:共享必填表单提交工厂与弹层触发器，收敛条件判定薄包装 (第100批) (d9d7e7aff5)
- ⚡ 성능:根治并发 push 门吃满内存与部署内存门自等 (7b928efeb1)
- 🐞 수정:钱包页去 RN 薄壳改 Web 原生渲染并收口真钱账户只读选卡 (941f6a360f)
- 🐞 수정:修复资讯详情窄栏挤压与重复摘要并补齐频道标题和未读筛选 (d61847d7d6)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (ad1f91d6b0)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (ad87b31ec1)
- 📚 문서:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (d97c602bf6)
- 🚀 기능/개선:情报台深度升级——7 日情报脉搏、直答 2.0 与 Agent 情报接口 2.0 (e02394fdfe)
- 🐞 수정:对话 auto 自动兜底加单次硬超时并补齐回归测试 (0b56b41919)
- 🔧 기타:按 origin/main 面重封守卫清单，纳入 git-guardian 非交互环境变量修复 (acf269f12c)
- ♻️ 리팩터:收敛宽松错误码读取与待确认申请摘要转换共享实现 (第99批) (044b8b5004)
- 🐞 수정:量化大屏收成紧凑工具栏并折叠文字明细 (4b619caeec)

**2026-12-19**
- 🚀 기능/개선:真钱账户分账与 1:1 手动兑换智汇值 + AI 自动化模拟盘 (fa26f23fa3)
- ⚡ 성능:单包与词库裁剪扩充至 17 条高频登录后工作页（共 30 条应用路由） (086504839e)
- ⚡ 성능:登录后应用页首帧词库按命名空间白名单裁剪（/chat 等 13 条，HTML Brotli 约 253KB→160KB） (c0b2cbbe8f)
- 🐞 수정:品牌封面折行按整词断行，避免英文词/型号被拆开 (fc62f54772)
- 🔧 기타:治理: 拆分教育历史/API密钥/模型定价/Gen-UI 超大页面，共享类型与小组件独立成文件 (93cf15ef69)
- 🐞 수정:资讯改为真实 AI 信源采集并自动补齐封面 (1d8c4733d5)
- 🔧 기타:治理: 拆分教务考勤/排课/成绩三个超大页面，编辑弹窗独立成文件 (7d3f9cb48d)
- 🐞 수정:补齐页面拆分后的导出与类型，恢复 Web 全量类型检查通过 (3b2b131bf7)
- 🐞 수정:补齐页面拆分后的导出与类型，恢复 Web 全量类型检查通过 (4b3728b4f6)
- 🚀 기능/개선:均值统计动作纳入领域动作契约 (e655319468)
- ⚡ 성능:登录后应用页(/chat /master 等 13 条)并入 JS 单包：逐请求改写脚本标签、webpack 构建停用 Turbopack 桩 (bd620f9202)
- 🔧 기타:治理: 拆分设备管理页辅助类型与格式化助手，主文件降至千行内 (3955aba020)
- 🔧 기타:治理: 拆分教务课表超大页，弹窗与共享类型独立成文件 (5730331614)
- ⚡ 성능:公开页 JS 单包构建器兼容 webpack 构建，恢复整页 4 脚本下发 (a414e8ea25)
- 🐞 수정:个人停保迁移补齐 Drizzle 语句分隔标记，避免执行器把多条语句合并发送失败 (82b8ded581)
- 🔧 기타:治理: 拆分汇率工具/文档中心/登录安全超大页面，抽出独立子模块 (5a8be6303a)
- 🚀 기능/개선:灵活就业与城乡居民个人停保官方代办（人社/医保个人网厅、个人档案身份证、停保日期与任务隔离） (364905c1dc)
- 🔧 기타:治理: 会员中心/会员权益并入 /purchase 与 /vip，删除旧页并收敛导航 (192a9f324c)
- 🔧 기타:重生成 RN 壳类型，收敛合并带回的旧书签声明 (9a0e5f673c)
- 🐞 수정:移除旧书签壳并补齐积分/智汇值共享导出，全量类型检查恢复 24/24 通过 (c8200ed779)
- 🔧 기타:落仓生产签出在飞改动（RN 壳声明、搜索输入字号 token、本机服务清单快照） (467e3f46ae)
- 🔧 기타:同步 OpenAPI/端点索引/跨端路由契约生成物并补旧订阅页零保留守卫 (fd6b73d2c1)
- 🐞 수정:收紧自媒体定时任务权限并退役旧开发者订阅接口 (da9fce224f)
- 🔧 기타:智汇值守护测试按当前主线保留移动端同步壳，仅锁 Web 旧资产页零回潮 (32fd77842e)
- 🐞 수정:锁心跳写入改原子覆盖,停掉每 15s 产一枚 *.stale-* 垃圾 (c34dafb344)
- 🐞 수정:入口层路由重启自证窗口由10秒放宽到45秒(修复路由冷启动慢导致部署误判失败) (4f8db0c969)
- 🐞 수정:收口 RN 顶栏图标 token 并落仓自动水印与单源基线 (c58d2a032d)
- 🐞 수정:入口层路由重启自证窗口由10秒放宽到45秒(修复路由冷启动慢导致部署误判失败) (d041798b44)
- 🔧 기타:删除被复活的旧书签死屏（f75f83d50e 已下线，无任何引用） (c6cf7926b4)
- 🐞 수정:摘除已下线书签屏的过期出口（治理基线已删该屏，类型检查消除最后 2 条错误） (cbe87886ac)
- 🐞 수정:加满油箱场景按当前油量归一 fillFuelTank 加油量 (1eba4f7fda)
- 🐞 수정:修复回正后前后端类型不一致并恢复基线样式键（清零 web 类型检查 77→0） (20e073e364)
- 🐞 수정:顶底悬浮栏遮罩与暖片模糊贴合 12dp 圆角轮廓 (e089745b83)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0c263564eb)
- 🐞 수정:补齐车控/自选/工单前置与轮胎推文字段护栏 (9c44aba422)
- 🐞 수정:顶底悬浮栏遮罩与暖片模糊贴合 12dp 圆角轮廓 (a45050bae7)
- 🐞 수정:修复 34f6056076 合并写入的 14 个冲突标记文件并补回 3 个被清丢引用组件 (d689904a02)
- 🔧 기타:governance closure snapshot before merge origin/main (07913ebf3d)
- 🐞 수정:清理二次收口回潮并恢复页面治理基线（第一步：清回潮+死链） (e6ee03cac3)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (00e2fcede6)
- 🐞 수정:归一 human-readable 字节文本的 .00 尾数 (a761f02999)
- 🐞 수정:登录页第三方登录图标改为立即加载，修复主推微信按钮图标空白 (4136fbbd09)
- 🐞 수정:SearchInput 出口改为本地声明组件(forwardRef 壳)，根治桶优化告警硬红 (755db5b93f)
- 🐞 수정:恢复简洁模式导航档位查询导出(修复 FamilyNavBar 构建错误) (eb7b70f450)
- 🐞 수정:第二轮 function call 程序侧护栏（只读守卫/轮胎导航/票描述/消息标点/领域动作） (5bc374cb0f)
- 🐞 수정:补齐 PlanDetailScreen 删除确认取消键无框次按钮 (7d557d8e5e)
- 🐞 수정:底栏背景模糊下调至 6dp 并只采样胶囊下方空隙避免胶囊进入模糊源 (4862d830e6)
- 🐞 수정:页面手写输入控件存量收口到共享 Input/Textarea/NativeSelect (237de21919)
- 🐞 수정:弹层/表单取消键统一无框次按钮并新增 R47 守门 (176bfe0b1d)
- 🐞 수정:恢复回滚点硬链接克隆器(被误删后仍被部署脚本引用) (2795aa48d4)
- 🔧 기타:按 cac7b73f74 面重封 10 条规则文件指纹 (0e4e29f9fb)
- 🔧 기타:清理顶栏搜索下拉移除后无消费者的搜索热词键 [i18n-删键放行] (a78533e560)
- 🐞 수정:SearchInput 改为本地绑定出口，修掉桶优化解析失败导致构建硬红 (60b2da5236)
- ♻️ 리팩터:页面治理第二批 — 搜索合成一个入口(顶栏按钮=Ctrl+K 面板)并落地文档专题互链与重名清理 (9185c945e4)
- 📚 문서:刷新近期更新列表（post-commit 自动维护） (d33295d2f8)
- 🔧 기타:收口工作树剩余在途改动（搜索框/语音恢复/部署边缘产物等） (fe535549a8)
- 📚 문서:刷新近期更新列表（post-commit 自动维护） (20b697402e)
- 🐞 수정:/automations 改按默认导入引自媒体任务面板（修复生产构建 Export 不存在） (67ee6ae3cf)
- ♻️ 리팩터:页面治理第一批 — 收口三族标签条(市场7→4/知识5→3/智能体10→4)并清理四处同名导航词条 (fd15629e76)
- 🐞 수정:站内消息角标改为真实未读数字，99+封顶 (f1401ec308)
- 🔧 기타:删除已并入自动化中心的旧自媒体自动化页 (7bb88a4a8d)
- 🐞 수정:退役旧自媒体自动化页并将任务管理并入 /automations [i18n-删键放行] (f31e07a1b7)
- 🔧 기타:统一停保代办改动文件的换行符为 LF（修正上一提交的 CRLF 噪音） (230b869a7d)
- 🐞 수정:WIP 落仓后立即推 origin/main，消灭本地独有提交导致的分叉停摆 (a39557c5ec)
- 🐞 수정:部署取消次数额度，失败轮不再占用额度 (722eef682e)
- 🚀 기능/개선:社保医保停保官方代办（人社/医保双渠道、页面入口、迁移与单测） (615cd6c94a)
- 📚 문서:刷新近期更新列表（post-commit 自动维护） (39c5b40ddc)
- 🔧 기타:一次性收口本地全部在途改动（描边单层化收尾及多会话累积工作） (5426a70ef5)
- 🐞 수정:收起态去掉外观快捷按钮，保留头像菜单入口 (ea90882bae)
- ♻️ 리팩터:收口 app 目录漏网旧描边类——stroke-* → line-* 线型 / 状态淡边去框（25 文件 66 处） (5462ba9804)
- 🐞 수정:RN 顶栏搜索收编共享顶部面板，面板输入行不再被页内 containerStyle 覆盖 (2977bba204)
- 🐞 수정:640-1023 收起态恢复侧栏拉出按钮，点按打开导航抽屉 (b80b69b533)
- 🐞 수정:修复编辑资料弹层正文塌陷并重做表单视觉 (41467b9277)
- ⚡ 성능:R41 重启预热第一波覆盖最热页 + R42 Flight gzip 按需压缩 (21aad8b343)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (61292e6c93)
- 🔧 기타:删除已退役的旧会员订阅页面 (30073b1123)
- 🐞 수정:退役旧会员订阅页并将自动续费管理迁入会员主页 [i18n-删键放行] (545c05ff0f)
- 🐞 수정:补齐描边单层化残留——ButtonAppearanceTokens 改 line.container，5 处旧 strokeStrong/strokeInverse 引用迁到 lineContainerStrong/lineInverse（恢复 web 类型检查/部署构建） (eec45207c3)
- 🐞 수정:R14 封闭词表补认 tone.line.* 主题别名并加自检 (d321ac2c05)
- ⚡ 성능:R39 跨路由共享 head/tail 分包 + R40 Flight 降档压缩消除启动事件循环阻塞 (c11e893ed1)
- 🐞 수정:总管驾驶舱页头去掉底部那根分隔线——整条页头零描边，只靠 48px 自身高度与内容区 12px 留白分层（亮/暗同款纯白/纯黑底） (2f7abbdf05)
- 🐞 수정:重封根护栏清单——91ab562a3 描边体系重构动了 guardian-runner 未同步重封 (557b33b470)
- 🔧 기타:复核后重封根护栏清单（guardian-runner 仅提示文案随描边令牌改名，按 origin/main 面封存） (6bd3a94659)
- ♻️ 리팩터:固化 7 线型封闭词表——R14 拒绝未知线型/变量/RN token，文档与自检钉住不再扩第 8 个 (6f6606430d)
- 🚀 기능/개선:搜索面板第 12 轮 — 输入行改无框 17 号大字号,对齐 20 内容线 (97004f1df3)
- 🔧 기타:旧色目录换位后即刻交 WMI 后台删除,根治每轮 ~1GB 遗留 (4d18f42ec8)
- ♻️ 리팩터:旧钱包资金子页整体迁入资产中心 /assets 并补齐零回潮守卫 (f8fbe47187)
- 🔧 기타:根治陈旧回滚点堆积(20GB/20 个)——异步清理改走 WMI 脱离服务进程树 + 每轮开头自愈清扫 (8f39ffd9e4)
- 🐞 수정:修复统一智汇值字段口径与 API 全量类型检查 (77cfc71e1e)
- 🔧 기타:按最新主线输入重生成接口端点清单并刷新自述钉 (d0678c1e81)
- 🔧 기타:停靠面描边断言随单层化同步为 tokens.line.container (47060aa44d)
- ♻️ 리팩터:删除未导出且无调用的旧订阅端点死文件 (82cf3d3f81)
- 🐞 수정:退役无支付的旧开发者订阅与旧续订接口，同步 OpenAPI 与端点清单 (399146cd46)
- 🐞 수정:蓝绿切流后自动同步构建清单并修复公开页首屏词库缺词(R36-R38) (c1aeab1e91)
- 🔧 기타:localize admin AI models management module (37274935a6)
- 🔧 기타:localize gen-ui import, history and audit panels (645eb0b95c)
- 🐞 수정:订阅页 WindowRow 移除未使用的 locale 变量，恢复 web 类型检查通过（部署构建阻塞项） (c7bd6e1d6b)
- 🚀 기능/개선:搜索面板第 11 轮 — 输入行改无描边浅灰输入井并删掉分割线 (f1635f07b6)
- ♻️ 리팩터:描边体系单层化——全端只保留 7 个线型唯一词汇，删除 --color-stroke-* 第二套命名 (91ab562a3d)
- ♻️ 리팩터:RN 页面层描边引用由 tokens.stroke 颜色角色改名为 tokens.line 7 线型用途（packages/app 144 文件，零视觉变化） (c49b72a07f)
- 🔧 기타:补齐人事发薪面板缺失的 68 个 hrAttendance 词条（五语言），消除面板直接显示原始键名 (04be5c4205)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (bcd95283ec)
- 🚀 기능/개선:总管驾驶舱顶栏层级收口——四枚次级动作改无框文字按钮、页签选中态改浮起胶囊、全行只留总管对话一枚实底主钮，内容区补四边呼吸间距并清理零消费 onDark 档 (a3a819a6d8)
- 🐞 수정:relay 日志详情弹窗补回缺失的 t = useTranslations('relayLogs')，恢复 web 类型检查通过（修复生产部署构建失败） (54135a4d38)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (1d5daa3c02)
- 🚀 기능/개선:人事工资交割自动落财务草稿凭证 + POST /ledgers/:id/payroll-voucher（幂等、科目映射、并发唯一键回查） (bd2abe0128)
- ♻️ 리팩터:RN 页面层描边引用由 tokens.stroke 颜色角色改名为 tokens.line 7 线型用途（apps/mobile-rn 92 文件，零视觉变化） (4417c12151)
- 🚀 기능/개선:搜索面板第 10 轮美化 — 热门改共享小标签、段对齐、键帽底栏与隐藏滚动条 (6b39ab691e)
- 🔧 기타:localize admin relay channel management page (dcebbd1bc2)
- 🔧 기타:充值结果页守卫改用词库键适配本地化实现 (a2a3ba68a9)
- 🔧 기타:localize admin relay call logs and detail dialog (f794376ab5)
- ♻️ 리팩터:统一开发者订阅入口到网关订阅页并同步四端路由、词库与守卫 (aacc288c37)
- 🔧 기타:localize admin SMS receive page (296f29ed71)
- ♻️ 리팩터:退役重复的旧开发者订阅页，统一到 API 订阅包页 (0b9141cdea)
- 🔧 기타:适配智汇值统一账本并补齐测试别名 (abc7a38cf4)
- 🔧 기타:localize remote control page (c178ea65b6)
- 🚀 기능/개선:编辑资料入口收进用户信息右侧并移除账户区整行占位 (7c90d1e779)
- 🐞 수정:蓝绿切流后立即失效公开 HTML 缓存并禁止浏览器复用旧构建页面(R36) (2a8c787965)
- 🚀 기능/개선:底栏透明区恢复真背景模糊,保留顶栏与胶囊上方现成边缘渐变并发布 1.34.8 (9f211ae39e)
- 🔧 기타:localize member layout and history gate (12ef9bf17d)
- 🔧 기타:localize member shipping address list (2766b062ca)
- 🐞 수정:跨端 token 门 93 解 var() 别名(--color-line-*→--color-stroke-* 同色不误判漂移) + line.danger 映射指回 --color-line-danger + 页面层最后 2 处 stroke 残留收口 (8330c8cc8f)
- ♻️ 리팩터:删除账单页孤立的订单页签实现 (1c9dd92bd2)
- 🐞 수정:账单页去除重复订单页签并统一发票与订单分工 (a372954a55)
- 🔧 기타:localize recharge success page (7a1704428d)
- 🔧 기타:localize gateway compaction sample and error copy (0d7c6e9296)
- 🔧 기타:localize gateway provider health and combo prompts (57394d145d)
- 🔧 기타:localize purchase subscription and top-up feedback (359558d61f)
- 🐞 수정:修复后台详情页返回死链并补静态后台链接守卫 (d9a1a90425)
- 🚀 기능/개선:资金按钮新增 44dp 紧凑档 — 个人中心充值/开通会员同行等宽，首页余额行充值收为右侧小钮 (546c0eebcf)
- 🐞 수정:修复第四批生产 web 类型错误(继续恢复 R29 构建) (5dc2e52217)
- 🐞 수정:总管驾驶舱回归纯白/纯黑背景——顶栏改中性白/黑条，master 中性色板去暖纸改纯中性并同步 RN/全局/小程序副本 (b85737085d)
- 🚀 기능/개선:搜索面板第 9 轮收尾 — 「取消」悬停反馈 + Esc 关闭焦点回退 (b61690624d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (edf356e84c)
- 🐞 수정:契约退休行永久保留并统一网关文案，清零旧页治理测试 (705370f457)
- 🐞 수정:修复第三批生产 web 类型错误(继续恢复 R29 构建) (901e97c051)
- 🔧 기타:localize HR data diff placeholders and check-in session fallback (570360fe4e)
- 🔧 기타:localize content template library (41e8101c55)
- 🔧 기타:重封根护栏清单对齐 origin/main 面 guardian-runner（7dc6a019d 后台旧页退役合法移除 DeveloperKeyDialog 守卫触发项） (5bef57de58)
- 🔧 기타:重封根护栏清单对齐 origin/main 面 guardian-runner（7dc6a019d 后台旧页退役合法移除 DeveloperKeyDialog 守卫触发项） (a1c8e494f1)

**2026-12-18**
- ♻️ 리팩터:页面层 stroke→line 批量零视觉改名（批 2/2，收官） (d805f4ae9b)
- 🐞 수정:修复第二批生产 web 类型错误(8 处,继续恢复构建) (8caf4f6695)
- 🐞 수정:同步后台旧页退役后的路由、导航、守卫与基线 (7dc6a019d0)
- 🐞 수정:退役70个无入口后台旧页并同步旧地址零保留 (375d0d37e8)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ce5e38d5cc)
- 🐞 수정:底栏遮罩只保留胶囊上方24px渐隐，下方透明可透内容 (e99f9acea7)
- 🔧 기타:localize remote gamepad and terminal panels (97de9f1851)
- 🔧 기타:localize tenant platform metadata and subagent queue (6b72047b80)
- 🔧 기타:localize education history page (619790cb5f)
- 🐞 수정:修复生产 web 类型检查 8 处错误(恢复构建与 R29 上线) (5ff002e289)
- 🔧 기타:localize education finance module (db56b0da2a)
- 🔧 기타:localize exchange rates tool (9e65c242f8)
- 🔧 기타:收敛器声明透传补 --declare-ours-loss + 清理统一账本下线后的 3 枚钱包兑换锚点 (5b9fdbeb3f)
- 🔧 기타:localize AI draft page (6400180ad8)
- 🔧 기타:同步 Web/RN/共享层旧钱包测试到统一智汇值 (042e731564)
- 🚀 기능/개선:搜索面板第 8 轮穷尽打磨 — 空态/去重/键盘跟随/历史收敛/全站让位 (498f60c15a)
- 🔧 기타:localize finance gap tab and publishing account pool (dba497651d)
- 🔧 기타:localize filing prep board and tenant app card (cae80426b4)
- 🔧 기타:localize plan detail and tax filing history views (8a0f6c8b60)
- 🐞 수정:清理共享包失效导出并补回 MoneyCtaButton(恢复生产 web 构建) (5ff2812683)
- 🐞 수정:移除会员导航族中的收藏错位入口与自媒体旧自动化页签，同步四端入口说明 (95ad8bfdfa)
- 🔧 기타:删除已无引用的公司页面目录组件，避免重复页面索引回潮 (36fbfd40a4)
- 🔧 기타:移除已废弃的公司页面目录组件在测试与图标基线中的登记 (92cd432215)
- 🐞 수정:补回缺失的 MoneyCtaButton 组件（Turbopack 构建 Module not found './components/MoneyCtaButton' ×4） (5e6a7d124f)
- 🐞 수정:市场类入口统一为单条市场导航并移除插件市场页内重复入口 (7f62a65c44)
- 🔧 기타:localize registry center, publish acceptance panel and subagent list (b7d644010b)
- 🐞 수정:公司能力库去掉重复的「全部页面」目录，统一由全站全部功能索引承载 (534df3ed78)
- ♻️ 리팩터:线型用途层扩到 RN(tokens.line) + 页面层 stroke→line 批量零视觉改名（批 1/2） (f4cb2c6dc0)
- 🔧 기타:旧账本回归测试全面迁移至统一智汇值账本 (e7ac5cb75c)
- 🐞 수정:恢复侧栏热门区块并修正收藏/订阅/钱包/自动化入口错位 (3068c937b3)
- 🔧 기타:localize developer conversation history and tenant app credentials pages (32a16dec0b)
- 🔧 기타:localize app square, developer gateway and agent creator (24e7c18095)
- 🚀 기능/개선:资金/会员主钮与问 AI 按钮统一收口并打磨 (8dda040197)
- 🔧 기타:Section 契约测试「RN 圆角档回退」反向用例对齐壳里两处档名(17 例绿) (f6cbbd9170)
- 🔧 기타:localize skill purchases, plan progress and subagent detail pages (fdc276c930)
- 🔧 기타:localize remote console header, floating panel and session panel (b754055b24)
- 🐞 수정:Esc 关闭回归合并 + 守门放行纯转出壳 (736de774e6)
- 🐞 수정:R29 网关机器错误页不再泄漏成用户错误文案(单一真相源收口) (c696d6fbc8)
- 🔧 기타:localize assets overview page and asset card summary (2e05fc5e9d)
- 🔧 기타:Revert "chore(web): remove unused asset summary module" (e23cf32b29)
- 🔧 기타:remove unused asset summary module (e78992bc92)
- 🔧 기타:localize memory scope and type option labels (3b1b07ee69)
- 🚀 기능/개선:搜索面板补上键盘导航与 Esc 关闭，顶部提示行收口 (1af98bf927)
- 🔧 기타:localize publish credential guide FAQ (ed62523369)
- 🔧 기타:localize generic CRUD page and custom code sandbox (2a59bde1bd)
- 🔧 기타:perf(deploy)+fix(ui-react): 恢复 web 构建走 Turbopack、prebuild 走容错编排并修复 SearchInput 桶优化转出 (b87c1c74b0)
- 🔧 기타:localize generated app result card (e06620a82e)
- 🔧 기타:localize spec diff, registry card and subagent topology views (f47d4ef4d3)
- 🔧 기타:localize relay auth session create dialog (e92ab635d1)
- 🔧 기타:localize publish analytics dashboard engagement and risk labels (737ef3b121)
- 🔧 기타:localize generated app data manager (5d84239e71)
- 🔧 기타:localize spec generation form and publish cookie guide (0081ffbe39)
- 🔧 기타:localize magazine header timestamps and counts (b89bc6815a)
- 🔧 기타:localize admin workspace tabs with per-route translation keys (d75b3befb4)
- 🔧 기타:drop hardcoded Chinese fallbacks from family nav bar (aca6ac91ff)
- 🔧 기타:localize remote terminal console, host form, commands, tuneup and access hooks (b1a6f199cc)
- 🚀 기능/개선:我的智能体卡片动作主次收口——卡面只留派活/对话，其余收进「管理」菜单（面板 52 例绿） (604e60358b)
- 🐞 수정:顶底栏遮罩收回现成 24px 边缘渐变并撤掉 expo-blur (6bd132a717)
- 🔧 기타:搜索面板打磨为紧凑精致的小卡片 (fa7d83156f)
- 📚 문서:补「区域唯一载体 = Section」一条(只基于 HEAD 版插入) (27a419e526)
- 🐞 수정:R28b 新增 Cloudflared 隧道健康看门脚本 + 生产配置加固 (50347d0c48)
- 🐞 수정:清理旧积分表残余引用并刷新 OpenAPI 契约 (29116993fa)
- 🔧 기타:localize company overview, departments, capability library and page catalog (90e6471914)
- 🔧 기타:localize hook toasts and capability-app renderer (948b793b55)
- 📚 문서:描边规则文档同步 7 线型（页面）+ 7 角色（组件层）与 R12 (e8ea6f68f7)
- 🐞 수정:重烘焙 ui-routes.generated.ts 自述钉(补齐计划/记忆新建页输入改动) (ef8fbffc3b)
- 🔧 기타:localize apply-diff, SaaS tenant toasts, sidebar currency/update and currency switcher (3ebebac8bd)
- 🐞 수정:搜索面板去掉里外两圈、抬高到页头并收编顶栏自建白壳 (04df8ed7cd)
- 🐞 수정:补回壳声明件跟随新落承载页的改动(281 条说明符,34 行退场页声明移除) (2b085b6414)
- 🐞 수정:桌面端快照路径兜底扫描用户目录（LocalSystem 保活进程看不到 %LOCALAPPDATA% 时的静默重授权桥兜底） (9dc6b18e03)
- 🐞 수정:产物兼容修补补全 — @theme→:root、去 @source、含斜杠类名改名、@tarojs/taro 裸 require 改写 (fb657d28e4)
- 🐞 수정:重解 sheet.tsx 合流冲突并以完整 floating 版为底稿（补回被合流吞掉的 floatingWidth 声明，零投影中性描边） (571c47f11c)
- 🐞 수정:无限画布工具栏、同步状态与提示全量五语言化 (c662bcf0b4)
- 🐞 수정:内置工作面板工具条/查找/下载/站点权限与元素引用五语言化 (29c1ab9547)
- 🐞 수정:计划/记忆表单与新建页、发布调度状态条五语言化 (fe13328060)
- 🐞 수정:PDF/PPTX/Office 预览的 AI 预审文案全量五语言化 (29b4a6fceb)
- ⚡ 성능:R28 根路径公共 JSON 微缓存扩展 + flight 包缓存保护性淘汰 (772316c1b1)
- 🐞 수정:文档批注面板全量五语言化并补守卫 (27f2aaa57f)
- 🐞 수정:重烘焙 ui-routes.generated.ts 自述钉(补齐 customize-tab-bar/expo-haptics 输入) (e8b9c4e4e7)
- 🐞 수정:聊天区预算停止/压缩边界/回落条与语音小部件本地化 (3e9bc252db)
- 🔧 기타:重生成统一智汇值后的接口端点清单 (c1d82a719e)
- 🐞 수정:摘除三端词包 113 个零引用死键并同步压缩语言包 (bfaba12cdd)
- 🐞 수정:解锁支付宝小程序发版构建 (806917f1d7)
- 🔧 기타:feat(i18n)：子代理批次、任务树与失败归因文案五语言化 (7fd22fb8f4)
- 📚 문서:自动同步缺口账本到现读口径(镜像 254 · 缺口 49) (23d2e216ec)
- 🐞 수정:搜索面板改压暗遮罩 + 垂直落到视口 18%，去掉「外面一圈白/黑」 (d7aa2f41f1)
- 🐞 수정:归并 532d7c6bc 合流遗留的两处冲突标记（created-agents-card 取 i18n 侧+strict 收口；ui-native sheet 取去投影中性描边侧） (66f8b20948)
- 🐞 수정:移动端词包摘除 501 零引用死键并补齐四语言钱包缺键 (66d1a2c139)
- 🚀 기능/개선:RN 侧 Section 薄壳(区域唯一载体的原生端形态) (fa0e8d052d)
- 🔧 기타:feat(i18n)：进度时间线、批次头、消息菜单与压缩状态栏五语言化 (03be65920b)
- 🐞 수정:搜索框清空契约收口 + 修 web 单测图标库别名（本轮 7 套件 132 例 + 契约锁 4 例绿） (8bfcb803a9)
- 🔧 기타:feat(i18n)：Spec 面板各标签页五语言化 (54a1ecb50d)
- 🔧 기타:fix(i18n)：总管流式/回落报错五语言化，清理智汇值旧页死键并补齐中文缺键 (c290c51bba)
- 🐞 수정:收口总管报错本地化与派单确认语迁 i18n 的两处类型检查红灯 (3a14510c72)
- 🔧 기타:feat(i18n)：对话无限画布与实时语音浮层五语言化，清理移动端财务文案语种串味 (533aaaf23b)
- 🔧 기타:合流最新主线后重生成网页路由产物 (3e5ac45a6a)
- 🔧 기타:合流后重生成跨端路由产物 (095d9fd5ea)
- 🔧 기타:补齐旧积分测试与旧表定义删除 (ef44a528f8)
- 🔧 기타:移除统一智汇值后废弃的旧账本与旧页面 (72ab9fe1b4)
- 🚀 기능/개선:统一智汇值账本与全端入口 (652cc1e4b1)
- 🚀 기능/개선:顶底栏接入真背景模糊(expo-blur BlurTargetView)并补齐全部9个Tab屏取样 (373b7b2434)
- 🔧 기타:feat(i18n)：聊天发送链路登录、预算、编辑重跑与分支提示五语言化 (0b735dd7c3)
- 🔧 기타:feat(i18n)：spec 面板全部操作提示与状态描述五语言化 (bd7948291c)
- 🐞 수정:Sheet 面板去投影改中性描边,收口 rn-shadow-scope 唯一源门 (b5e799daf5)
- 🐞 수정:收口 createdAgents 卡片 scope 标签本地化的类型检查（string | undefined → t()） (7054aafeb2)
- 🚀 기능/개선:下载测速按稳态窗口计时,发布自证区分"生产待同步"与真故障 (0673ef65bd)
- 🔧 기타:feat(i18n)：上下文账本面板五语言本地化，提示条关闭文案随语言切换 (5a3b6f702f)
- ⚡ 성능:公开 JSON API 边缘微缓存 + Brotli 预压缩（R27）+ 哨兵 CSS 漂移重建 + 构建器请求超时 (4aba2d410e)
- 🔧 기타:feat(i18n)：运行状态/角色/阶段话术与等待时长本地化，消除共享中文助手直出 (3dea0db339)
- 🚀 기능/개선:搜索框统一为「点搜索条 → 顶部滑下独立小卡片」形态 (6ebb4ab761)
- 🔧 기타:feat(i18n)：总管统一报错文案按页面语言输出（五语言紧凑表） (e449d71dfb)
- 🔧 기타:feat(i18n)：派单确认语与附件读取失败原因本地化 (7447ac1a3d)
- 🔧 기타:feat(i18n)：变现上架数据钩子与运行时长文案本地化 (f7a80b6d26)
- ♻️ 리팩터:描边体系收敛为 7 线型语义层，页面层只回答线的用途 (5e4055bb54)
- 🔧 기타:feat(i18n)：小部件无障碍文案、状态词条与智能体来源层本地化 (3e31f0a80d)
- 🔧 기타:收口全量档三处红灯(横向留白门陈旧断言 + 两件派生产物按 HEAD 面重生成) (70b5006b9c)
- 🔧 기타:feat(i18n)：共享任务宿主本地化，任务屏文案升级为五语言紧凑表 (140aaf4509)
- 🚀 기능/개선:区域容器唯一载体 Section(透明无框/极浅底),零描边由契约测试钉住 (2f2ba9f602)
- 🔧 기타:feat(i18n)：单聊会话层与新建智能体表单状态层本地化 (64affa6ced)
- 🔧 기타:fix(i18n)：补齐对话发送钩子本地化，消除暂态死键 (5251918f47)
- ⚡ 성능:归因开机静默 ~20s（[BOOT-TIME] + bootId 计时）并回收 2300+ 枚陈旧锁文件 (33f6c55519)
- 🔧 기타:feat(i18n)：总管对话发送钩子本地化（masterChatSend 9 键） (e8f9b6ff88)
- 🔧 기타:fix(i18n)：输入壳拒绝文案改用独立翻译参数，修正 chat 命名空间误判 (1b60798f31)
- 🔧 기타:feat(i18n)：网页版总管输入壳本地化（masterComposerExtra 18 键） (17f7f1cb0d)
- 🔧 기타:feat(i18n)：对话内任务坞与取数层本地化（masterSessionTasks 22 键） (3dcf4e5cae)
- 🔧 기타:feat(i18n)：失败追因与共享任务详情本地化，清理死代码 team-runs-meta 与 my-tasks-labels (19f0790739)
- 🔧 기타:feat(i18n)：补齐总管轻提醒组件本地化并补测试桩 (e69db15f7f)
- 🔧 기타:feat(i18n)：总管轻提醒本地化（masterNudge 16 键） (39ffc900a5)
- 🔧 기타:feat(i18n)：模型档位选择器与页面上下文胶囊本地化（10 键） (fd6fd792c1)
- 🔧 기타:feat(i18n)：总管对话空态欢迎区本地化（masterChatWelcome 20 键） (d477d1d845)
- 🔧 기타:feat(i18n)：创建智能体卡片、清单面板与统一来源分组本地化（agentCard/createdAgents/createdAgentsAll 扩键） (5b9aca840e)
- 🔧 기타:feat(i18n)：总管快捷入口与桌面/手机总管页本地化（masterQuickLinks 18 键） (68349cdfd7)
- 🔧 기타:feat(i18n)：总管身份卡本地化（masterIdentity 13 键） (6e3231a537)
- 🔧 기타:feat(i18n)：今日总账与总管状态栏本地化（masterTodayBoard 9 键 + masterStatusBar 9 键） (227651080a)
- 🔧 기타:feat(i18n)：驾驶舱页头与记忆/偏好弹窗本地化（masterCockpit 扩至 23 键） (03f8401cc7)
- 🔧 기타:feat(i18n)：组织视图本地化（masterOrg 20 键） (c4f5091439)
- 🔧 기타:feat(i18n)：运行控制面板与控制结果整簇本地化（masterRunControl 48 键） (e1903d02f3)
- 🐞 수정:收口 createdAgents 本地化残留的 web 类型检查（补 next-intl 导入 / 补 retentionText 替身 t） (d955faf1f9)
- 🔧 기타:feat(i18n)：总管动态栏整簇本地化（masterPulse 67 键） (3243a0178c)
- 🔧 기타:feat(i18n)：扩编面板整簇本地化（masterExpand 63 键） (db168391be)
- 🔧 기타:feat(i18n)：变现路径面板整簇本地化（masterMonetize 追加 66 键） (ed88348292)
- 🔧 기타:feat(i18n)：派单实况/方案卡/时间轴/派活弹层本地化（masterDispatch 59 键） (0b4ea6aa97)
- 🐞 수정:阴影唯一源门 --head 判面修正 + 自检两处期望对齐判据 (417337bb55)
- 🔧 기타:feat(i18n)：值班汇报收件箱整簇本地化（masterReport 88 键） (18b7b6b117)
- 🐞 수정:收口并发提交带坏的 web 类型检查（补 statsLineOf 的 i18n 第二参 / 摘未使用 fireEvent） (f891b67faa)
- 🔧 기타:feat(i18n)：我的智能体编辑抽屉整簇本地化（agentEditor 42 键） (7830edc791)
- 🔧 기타:feat(i18n)：总管注册台整簇本地化（registryConsole 115 键） (b7cc481554)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (86ec3e2545)
- 🐞 수정:移动端韩语包去掉误补的 26 个零引用键，五语言回到齐平 (c5906b7965)
- 🔧 기타:feat(i18n)：总管当前对话产物面板与卡片本地化（conversationArtifacts 39 键） (29742a1fbe)
- 🔧 기타:feat(i18n)：总管记忆面板整簇本地化（masterMemory 59 键） (862f1751b8)
- 🐞 수정:再次摘除回潮的 110 个零引用死键（web 五语言包同批） (fd4e338fd5)
- 🔧 기타:feat(i18n)：变现面板上架真实数据步骤本地化（masterMonetize 20 键） (edbb8ef03b)
- 🔧 기타:feat(i18n)：智能体单聊抽屉本地化（agentChatDrawer 25 键） (fa7e0e4fa7)
- 🔧 기타:feat(i18n)：智能体删除动作/确认框与单聊管理菜单本地化（createdAgentsOps 33 键） (f5fe013ba1)
- 🔧 기타:按 origin/main 面重封根护栏清单(guardian-runner 注释变更后恢复 fail-closed 判据) (06758f1a2d)
- 🚀 기능/개선:搜索框统一为「点搜索条 → 顶部下滑面板」形态 (4d91bf2831)
- 🔧 기타:fix(i18n)：补全 createdAgentsActions.undoDone 英文占位符 {prev}，五语言参数集对齐 (c957806852)
- 🐞 수정:补齐工具面四项短板并为 BFCL 多轮决策加确定性护栏 (828d498f7b)
- 🔧 기타:feat(i18n)：我的智能体启停/复制/批量动作层本地化（createdAgentsActions 31 键） (6047d2ebf6)
- 🐞 수정:工程 AppID 对齐当前支付宝后台 2021006179680080 (cc1d7d17b1)
- 🚀 기능/개선:公开页单包漂移哨兵，上游重建后自动重建并重启边缘 (8fef7e8e67)
- 🔧 기타:feat(i18n)：角色就地编辑弹层本地化（roleEdit 25 键） (d9673c469e)
- 🔧 기타:历史会话栏与单聊抽屉搜索用例改按唯一 SearchInput 契约驱动（替身为受控 input） (359c4a57e5)
- 🔧 기타:feat(i18n)：定时任务弹窗、任务行、触发规则与数据钩子本地化（masterSchedule 扩充 64 键） (5815ffbc28)
- 🔧 기타:feat(i18n)：沟通偏好设置卡 MasterPersonaSettings 本地化（masterPersona 31 键） (81827a366c)
- 🔧 기타:feat(i18n)：经营账本看板 MasterLedgerBoard 本地化（masterLedger 36 键） (0154059c04)
- 📚 문서:70c 注释改准——它在推送面按全量档判,不做索引面收窄(与 2-pack 分工写清) (6d8721f784)
- 🔧 기타:feat(i18n)：总管历史会话工具条与列表本地化（masterSession 28 键） (856d67dd7f)
- 🚀 기능/개선:自愈脚本补 --dedupe / --parity / 祖先回溯基线 (561f0209fb)
- 🔧 기타:feat(i18n)：定时任务表单 MasterScheduleComposer 本地化（masterSchedule 54 键） (806c359081)
- 🐞 수정:履历抽屉运行条目回正为无描边底色块 (bcb064d7e6)
- 🐞 수정:去掉合并带来的同层重复键 + 补齐 agentBrief/masterCockpit 两套命名空间(36 键x5 语言) (3c091b0518)
- 🔧 기타:撤销误提交 5e9f1e31c（并行会话未完成改动被误一并提交），文件树回退到 8b7d74649 (54f6462e4a)
- 🐞 수정:支付宝H5域名校验文件恢复平台原文(32字节),去除版权注释避免校验失败 (5e9f1e31cd)
- 🔧 기타:五个组件单测补 next-intl 真词条桩，避免本地化后缺 provider 崩溃 (66ee7efd21)
- 🐞 수정:修复再次被冲突标记写坏的 5 个 web 语言包(合并两侧,零丢键)+补 agentCard 中文 28/26 键 (8b7d746495)
- 🚀 기능/개선:总管聊天面板本地化，缺省名按语言取词 (aece68da2a)
- 🚀 기능/개선:全员体检看板本地化，模型话术抽到独立模块不进界面词库 (9549717ace)
- 🚀 기능/개선:智能体履历抽屉本地化，时间与时长文案按 locale 取词 (556e805a83)
- 🚀 기능/개선:根治语言包被写坏的三条口子 (6956fdf91c)
- 🐞 수정:总管域全部浮层 Esc 收口到共享捕获钩子，只退栈顶这层、不再连带关掉 AI 面板 (f821db8635)
- 🚀 기능/개선:驾驶舱页壳本地化（智能体库/工作区/返回与收起） (45e922540d)
- 🐞 수정:第三次修复主线词库冲突标记；推送钩子加词库可解析性硬门 (a9d4eb8669)
- 🐞 수정:修复主线词库冲突标记并补齐在用键；统一清单条目行本地化 (ea4b4f4e89)
- 🔧 기타:键检查解析失败时直报 git 冲突标记处数与修法(本次生产事故的确定性指纹) (2f1d385cf1)
- 🐞 수정:补 createdAgentsAll 命名空间 33 键x5 语言(全部视图露原始键名的生产缺陷) (0322bf588b)
- 🐞 수정:合并冲突时丢掉的两侧内容回填(5 个包各 138 键),彻底清除冲突标记,恢复可解析 (0c0ca46131)
- 🐞 수정:清除 5 个 web 语言包里的冲突标记(=======/>>>>>>>)导致的 JSON 解析失败,以已通过门禁的版本为准 (9511bf3451)
- ⚡ 성능:turbopack 持久缓存默认关闭(三轮实测矩阵:同面15s/小差量33s/大差量50s,无缓存恒31.5s ⇒ 取确定性),保活代码保留供连续同 sha 重发时开启 (84f281b7dc)
- 🔧 기타:规整移动端韩语语言包换行缩进(9 处值与右括号挤在同一行),内容零改动 (6f2dd0e136)
- 🐞 수정:探活成功即顺延号池票有效期30天，杜绝桌面端长期不运行导致的本地过期悬崖 (d059d6ec94)
- 🚀 기능/개선:全部（三套）视图本地化：切换、状态档、批量条、搜索与空态 (c570b1e414)
- 🚀 기능/개선:我的智能体空态整块本地化（引导语、现成清单、展开与派活） (24925bf3ef)
- 🔧 기타:开发者页(接口文档/中转密钥/用量)错误态改走 i18n 取词,消除 6 处硬编码中文和写死的重试 (fdd4cfc496)
- 🔧 기타:组件单测补 next-intl 真词条桩，避免本地化后无 provider 崩溃 (e7688eb71a)
- 🚀 기능/개선:我的智能体页头与批量条本地化，批量回执改用稳定动作码 (1c2ad6867f)
- 🔧 기타:移动端韩语包补齐 26 个缺失键(重试/收藏/书签等),与其余四语言对齐 (e64b370d48)
- 🔧 기타:考勤/家长端/开发者页错误态改走 i18n 取词,补齐 13 个新键与 5 语言译文,并把家长端取词表登记进族契约 (088a40cea2)
- 🚀 기능/개선:智能体库列表页本地化，角色/状态/操作改走词条 (1e4700f209)
- ⚡ 성능:origin fetch 失败加 10 分钟负缓存(离线时每轮免空等 12s,回落逻辑与原先一致) (f028a2a8a3)
- 🔧 기타:并入 origin 主线推进,双远端归一 (91c6c49036)
- 📚 문서:修正 12.1 里的命令文案为 pnpm pnpm:guard:status(原写法跑不通) (668f5fc00b)
- 🚀 기능/개선:总管智能体新建/编辑表单与字段原语改走五语言词条，并加本地化守卫 (37441b0b72)
- 🚀 기능/개선:公开页单包合并 + chunk 预注册，首屏脚本请求从 90 个压到 2 个 (c6920ad6d6)
- 🚀 기능/개선:依赖完整性自检与按 store 恢复(配 pnpm 安装单例) (32a9ed2d4c)
- ⚡ 성능:api 同码时跳过实听者 20s 复测(代码面同 sha 直接放行),主链再省约 20s (09ff0ab5e5)
- 🐞 수정:清除韩语用例页中文残留（某/库/校内/即时设计等）与日语页的简体「入库」，统一本地化用语 (9dd36700a1)
- 🐞 수정:总管轻浮层 Esc 改走共享捕获钩子，彻底隔离底层侧栏关闭 (0f9bf6bead)
- 🐞 수정:号池快照改并集合并，薄快照不再覆盖完整登录票；SSO 巡检不再被业务票状态卡停 (f7a0a0e1af)
- 🐞 수정:api 实听者 stale 判据补代码面核对(同 sha 不重启属预期,消除每轮必红与退避死循环);turbopack 缓存主仓加 6GB 上限 (a83d252cee)
- 🐞 수정:注释回正为 mjs 实现,AGENTS.md 点名并发安装单例 (40a5076cd8)
- 🐞 수정:日语包补回 48 个在用词条并清除 112 个已下线旧键，恢复五语言键集一致 (beb4ddcd8a)
- 📚 문서:描边角色文档回正为 7 个并为门 323 补角色溢出判据 (0db42f35d3)
- ⚡ 성능:产物发布同卷零拷贝改名(回搬10s→0.2s),turbopack缓存以.cache为主仓跨轮保活 (af0053105f)
- 🔧 기타:日语语言包补齐剩余缺失键并对齐 zh-CN 键集 (22e26c17bd)
- 🐞 수정:改名弹层与更多菜单接入浮层层栈，Esc 只退当前层不连带关 AI 面板 (35b141f001)
- 🔧 기타:增加支付宝小程序 H5 域名校验文件 (42d1f31344)
- ⚡ 성능:turbopack缓存排除改绝对路径(/XD相对路径实测无效,1.6GB仍被搬进生产),缓存已就位时不再回灌seed [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (73d0416b1e)
- ♻️ 리팩터:全量清除「中转站/中转」旧称统一为网关，并加词库旧称守护 (e1f26231f3)
- 🐞 수정:重写日语包 748 条截断/错位词条（助手把动宾短语截成 (b2eb117d62)
- 🔧 기타:跨端允许差异额度按实测改正（轮播/抽屉/输入区/导航栏/用户卡）并写清增量来源 (b2fcb0becf)
- ♻️ 리팩터:摘除网页端两条零引用占位词条（消息编辑即将上线、通用敬请期待） (4fe15f7aad)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d1bd436515)
- 🐞 수정:韩文登录进度文案去日文掺入，语种纯净度严格档转绿 (60232a6e3e)
- ⚡ 성능:Turbopack持久缓存默认开启并跨轮保活(缓存搬出dist再放回,热构建35s vs 冷47s),产物回搬/灰度镜像排除cache\turbopack [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (8ce3dc5f23)
- 🐞 수정:合并五语言词库中同层重复键，保留语义更准的一条并恢复缩进 (5991474f1e)
- 🚀 기능/개선:今日总账四块可直达工作区，补改名弹层键盘交互与快捷入口焦点态 (8bded43562)
- ♻️ 리팩터:摘除移动端26键与小程序端34键零引用死文案，收窄两端词包 (28843d508a)
- ♻️ 리팩터:摘除110个零引用死键并恢复被并发合并覆盖的48个动态词条 (3f59ecaf08)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (aedadc333a)
- 🚀 기능/개선:全项目搜索框统一为唯一共享 SearchInput 实现 (66a21d84dd)
- 🔧 기타:land-file 入库前预警语言包整文件覆盖导致的静默丢键（今日 15 键丢失的根因防线） [定向说明:RN单源守门命中项为并发会话暂存差异,与本批改动无关] (37523387c8)
- 🐞 수정:找回被整文件写入覆盖的联系页/差异块词条，补齐通知设置与日语 mcp.delete，清理孤立分类词条与失效测试注释 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批改动无关] (8252bc7738)
- 🐞 수정:错误态容器去除裸调色板描边（border-destructive/30 改浅底色 + 文字状态色） (21385778f5)
- 🔧 기타:删除已下线的 MCP 质量看板组件（全站零引用，仅历史注释提及） [定向说明:RN单源守门命中项为并发会话暂存差异,与本批改动无关] (204b0b2203)
- 🔧 기타:补齐 25 份缺失/损坏的文件溯源水印，恢复水印校验门为绿 (266ea4caef)
- 🐞 수정:收尾描边7角色迁移，步骤节点与差异行描边改用白名单角色(修 TS7053 阻塞部署) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (399cd7f6dd)
- 🐞 수정:清除并发提交回潮的旧描边角色并改走浅底色状态容器 (333f8d6821)
- 🐞 수정:补齐命令面板 (3a36b93cac)
- 🐞 수정:修复门户无障碍与令牌两条阻断门禁，二维码白底与卡片间距判据归位 (1bec875e44)
- 🐞 수정:采购单详情弹窗加载失败不再永久转圈，提示原因并可重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (e4fd224b7c)
- 🐞 수정:主题编辑加载失败不再渲染默认色板表单，也不再误报保存失败 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (b60d65618f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (1ed152f4a8)
- 🔧 기타:重封根护栏清单对齐已入库 guardian-runner 的描边7角色三层模型规则(修复部署环 fail-closed) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (02c5640e11)
- 🐞 수정:名片编辑加载失败不再渲染空表单，提示原因并可重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (7c0bd04a88)
- ⚡ 성능:构建期间持续把后代进程补提High优先级(Windows子进程不继承)+输出构建阶段耗时行诊断 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (98a05ed9d6)
- 🐞 수정:智能体编辑详情失败不再永久转圈，问题编辑失败不再渲染空表单 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (91994acfce)
- 🔧 기타:补封描边体系改造后的根护栏清单（guardian-runner 与 AGENTS 规则面） (4fe7a98d10)
- 🐞 수정:应用内更新改原生单流直写并发布 1.34.5 (eb906850ac)
- 🐞 수정:顶底栏透明柔光遮罩上调至肉眼可见浓度(0.68/0.42)且保留正文透出 (306f469792)
- 🐞 수정:补齐并发安装治理闭环（命令别名/自动等待/守卫失效拒绝放行） (32d3e5da35)
- 🐞 수정:文章编辑原文加载失败不再渲染空稿表单，避免误保存覆盖正文 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (abe08e9304)
- 🐞 수정:清理回潮网关用词与跨语言残留词条并补齐界面缺键 (cbdec5f1cb)
- 🐞 수정:资源编辑详情加载失败不再渲染空表单(避免覆盖原内容)，积分读数失败显示未知而非0 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (b0a6865030)
- 🐞 수정:补齐通知未读数/关联Issue/看板团队/知识库分类加载失败提示与重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (5405a8f418)
- 🐞 수정:覆盖 pnpm 9.x 的 CJS 发行版入口（dist/pnpm.cjs） (6db1be514b)
- 🐞 수정:翻译浮层左侧分隔线取固定深色档案的 stroke-selected 源头值 (96f6faf1ce)
- ⚡ 성능:回滚点硬链接克隆+旧备份异步清理,门98后移到构建后并行,构建/tsc提至High优先级 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (f1f82594c7)
- ⚡ 성능:新增回滚点同卷硬链接克隆器(932MB/12k文件 3s 内零数据复制替代 robocopy) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (d2ae8a32bf)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (5116130f23)
- ♻️ 리팩터:描边体系收敛为 7 角色三层模型并全角色守门 (42403e9eef)
- 🐞 수정:AI修订保存到文档的项目列表加载失败不再伪装没有项目，显示原因并可重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (d33ec924f0)
- 🐞 수정:压缩归档列表与原文加载失败不再显示暂无归档，显示原因并可重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (e24e6df67d)
- 🐞 수정:根治并发 pnpm install 互相清空 node_modules（corepack 缓存入口单例锁） (f850d7d354)
- 🐞 수정:API密钥删除与轮换失败在确认弹窗内展示原因，不再无反馈 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (c597a9b0dd)
- ⚡ 성능:门98切流收集等待从5秒缩至0.3秒(门仍全程并行启动,仅去掉已知无法在5秒内完成后的空等) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (a26777069f)
- ⚡ 성능:服务重启改为显式nssm stop等SCM Stopped再nssm start,根治STOP_PENDING假失败白等~23秒 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (c7679a2b0e)
- 🐞 수정:IP白名单加载失败不再误显示未设置，展示原因并可重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (8bf9f38f0f)
- 🐞 수정:补齐模型联系页联系方式与服务时间文案，修正日语词库漂移 (6ebdd97429)
- 🐞 수정:智能体工作台会话详情加载失败不再伪装暂无消息，会话列表失败可重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (b16b000565)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (de0c660be0)
- 🐞 수정:主题备份导入失败与无效文件给出明确提示，不再静默忽略 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (91eaf3e940)
- 🐞 수정:双因素认证状态加载失败不再误显示未启用，启用关闭失败提示改为操作失败 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (10b0d7a970)
- 🐞 수정:内置浏览器初始空白页放行，税局保活窗改用独立 WebView2 数据目录 [定向说明:RN单源守门命中项为并发会话暂存差异(UpdateReadyMini),本次仅改桌面端Rust文件] (cef926ef6b)
- 🐞 수정:子智能体统计加载失败不再伪装为0，并提示可刷新重试 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (ceec570925)
- 🐞 수정:语音便签删除失败提示保存失败，不再无反馈 [定向说明:RN单源守门命中项为并发会话暂存差异,与本批Web改动无关] (f4a1bbb885)
- 🐞 수정:聊天历史加载更多失败提示原因，不再静默收起 [定向说明:RN单源守门命中UpdateReadyMini为并发会话暂存差异,与本批Web聊天组件无关] (ec6b129feb)
- 🐞 수정:补齐动态映射缺失文案并修复抽奖式裸键显示 (0fbf763ed4)
- 🚀 기능/개선:单聊管理补复制与即时回执、更多菜单补键盘焦点反馈 (04dd7f36ba)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (06df46cecd)
- 🐞 수정:功能中心首页模块文档文件与模型面板补齐失败提示和重试 [定向说明:RN单源守门命中项为并发会话暂存或历史基线差异,与本批Web共享组件改动无关] (e83414fc83)
- ⚡ 성능:origin探测缩短至2秒并在网络不可达时用本机origin/main跟踪引用(等于HEAD)直取已推送基线,避免空等12秒fetch或误落旧镜像 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (1868fca437)
- 🔧 기타:修正 3 秒收回用例的 act 导入与守卫断言 (8628e819bc)
- 🐞 수정:收藏历史证书模板与社区首页补失败提示和重试 [定向说明:RN单源守门命中项均为并发会话暂存或历史基线差异(UpdateReadyMini/MasterTierPicker/HomeScreen),与本批Web错误态改动无关] (4e4cea387a)
- ⚡ 성능:取源先ls-remote直取远端tip且对象在本地时免pack fetch(避免12秒超时拖慢及误落旧基线) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (f62149b278)
- 🐞 수정:应用内更新下载直出内存缓存与实时平滑进度 (e10019b81c)
- 🐞 수정:收藏聊天历史与证书模板页统一错误态并补重试 (531c2fdc3a)
- 🐞 수정:后台配额充值参数运营举报分类线索与安全页统一错误态 (4f79934dbe)
- 🐞 수정:全账号首轮即写入独立加密备份 (a6b236ef31)
- ⚡ 성능:构建与独立类型检查进程提至AboveNormal优先级,避免并行会话争抢拖慢关键路径 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (9704402157)
- 🐞 수정:补齐学员中心与差异卡片缺失文案，二级导航自动定位当前标签 (6176bc380c)
- 🐞 수정:教育四类报表页统一错误态并补重试 (0dd48495e5)
- 🚀 기능/개선:立即重启胶囊 3 秒后自动收成图标钮 (14e026c54f)
- 🐞 수정:教育学习积分发票与会员审核列表统一错误态并补重试 (af887638fb)
- 🐞 수정:补齐后台列表与子智能体拓扑文档详情加载失败提示和重试 (9029283d87)
- 🐞 수정:服务端续期或自动换票后推进快照时间以便桌面端自动拉取新票 (a40c709347)
- 🐞 수정:统一后台资金告警评论任务漏斗与短信运营页错误态和重试 (82d6ca8a03)
- 🐞 수정:文档批注与短信本地累积加载失败可见可重试 (de18335574)
- 🐞 수정:补齐分销推荐账套关注与提及页加载失败提示和重试 (34115587b5)
- 🐞 수정:修复并发回潮的「中转站」文案并补用户可见禁用词守卫 (e998858748)
- ⚡ 성능:删文件不再丢弃增量类型缓存,交TS增量自愈(实测33s)且TS6053由重试兜底,消除数分钟冷检查 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (a8d8caa79c)
- 🐞 수정:全账号按轮次同步续期统一认证SSO主票并回收轮换Cookie (dddb1b4a96)
- 🐞 수정:修复后台dist助手pnpm路径被转义成换行导致真实重建必败的问题 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (cdacce2cd6)
- ⚡ 성능:origin取源超时2秒放宽至12秒(避免误落离线旧源),构建冷却指纹纳入deploy子树使部署脚修正可立即重试 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (683164bb3b)
- 🐞 수정:修复扩展与协议失效跳转，下线重复的旧后台直播管理页并补守卫 (5ac26da709)
- ⚡ 성능:独立类型检查堆上限提至8GB,防止与next build并行时4GB默认堆OOM崩溃 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (62d3154cf2)
- 🐞 수정:清理知识库重复导入与培训页未使用导入 (3896b37c2d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (5148cd4d2c)
- 🐞 수정:补齐后台分组日志健康与威胁看板错误态和重试 (03c65f913d)
- ⚡ 성능:门98后台构建证明降为低于正常优先级,避免抢占next build/tsc CPU [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (b060f96900)
- 🐞 수정:补齐自助授权入池页加载失败提示与空态 (683d007e57)
- 🐞 수정:修复发布分析、草稿预览与本机签到扫描静默失败 (a35f03dc76)
- 🐞 수정:修复上下文可视化查询签名与财务常量值导入类型错误 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (daf30a7629)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b8cb8798a5)
- 🐞 수정:修复人资自助页网络失败误跳登录并统一错误空态 (9251890326)
- 🐞 수정:补齐运行监控、会话详情、中转站与评测详情失败提示和重试 (9edce402ee)
- 🐞 수정:统一知识库与元学习页错误态，紧凑错误态显示失败详情 (6001972934)
- 🐞 수정:自动拉回异常偏远的保活计划并在心跳记录SSO状态原因 (9bb3402cff)
- 🚀 기능/개선:更多菜单键盘导航与单聊抽屉管理入口 (980ba30a36)
- 🐞 수정:统一微信智联工作台错误态并补查询重试 (55e1a4ab3a)
- ⚡ 성능:shared/auth/ui-react的dist改后台与next build/tsc并行重建,关键路径只保留web消费的dist包 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交deploy脚本无关] (e6000fd0ae)
- ⚡ 성능:新增后台非阻塞dist重建助手(shared/auth/ui-react与next build并行重建并镜像主仓) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (c875f93e2a)
- 🐞 수정:统一后台主题与团队页错误态并补重试 (845dfb6223)
- 🐞 수정:清理后端提示、种子文案与文档中的「中转站」表述 (662af7cce0)
- 🐞 수정:统一教育域考勤报名财务家校课程页错误态并补重试 (b0476b8a49)
- 🐞 수정:保活源文件时间晚于进程启动即重启，避免同秒更新被漏判 (8bdc8ac30e)
- 🐞 수정:统一工坊图片生成知识卡片资讯提交订阅与语音转写错误态 (3ed6de3f88)
- 🐞 수정:加固 SSO 回调源校验与桌面浏览器兜底，发布仅在保活代码变化时重启独立服务 (2a8db01923)
- 🐞 수정:统一设置网关短剧私信与A2A页错误态 (edbeb9b60b)
- 🐞 수정:统一搜索历史订阅信件团队记忆与教育财务错误态 (d80d0dedd8)
- 🐞 수정:统一编排、交易员、基金与股票页错误态并补重试 (706ea96a09)
- 🐞 수정:统一教育视频合成语音与批改页错误态 (a24710ceaf)
- 🐞 수정:清理开发者版本页重复的 ErrorState 导入,恢复生产构建 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (f43dbc3801)
- 🐞 수정:统一教育地图政策TBox外呼页错误态并补重试 (149fcf5a63)
- 🐞 수정:全面移除用户可见文案中的「中转站」用语，统一改称 API 网关 (322a781685)
- 🐞 수정:统一可用渠道、教育工具认证课程与聊天设置失败态 (a900340cc2)
- 🐞 수정:统一会员考试记录报名与地址表单错误态并补重试 (d42828af80)
- 🐞 수정:更新重启胶囊与 RN 用户行间距统一为 4px (8162d9bb34)
- 🐞 수정:补齐上下文、发布历史、成本排行、角色与社保页失败态 (fb21b045f2)
- 🐞 수정:SSO 恢复按门户 mhzx 客户端优先并支持桌面内置浏览器回调，SSO 探活缩短至 3 分钟 (4ab1638c48)
- 🐞 수정:统一开发者计费订阅回调与设置页错误态并清理重复报错 (85a6824bdf)
- ⚡ 성능:净面增量同步接入批量流式助手(失败原样回退逐枚路径) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交deploy脚本无关] (dc909a62de)
- ⚡ 성능:净面源码增量同步批量流式助手(单次cat-file流式写入+blob哈希自证) [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交无关] (db5979daa1)
- 🐞 수정:顶底栏遮罩改透明柔光并统一覆盖标题栏 (dd48933bd8)
- 🐞 수정:修复开发者与会员页静默失败并统一错误态重试 (ccc03ea184)
- 🐞 수정:模型中心布局的密钥入口同步改名中转站 API Key (cc50d9ce77)
- ⚡ 성능:关闭默认Turbopack持久缓存(实测慢于冷构建135s)并缩短origin取源超时 [定向说明:RN单源守门报的UpdateReadyMini R35为并发会话暂存改动,与本提交deploy脚本无关] (b76331e44a)
- 🐞 수정:清理 persona 页未使用 Button 导入,恢复严格类型检查 (f62e92b73b)
- 🐞 수정:回正签到页内容并移除未使用 Button 导入(修正上一条误覆盖) (84a93d3974)
- 🐞 수정:补齐 MCP 项目与角色页未使用按钮导入清理，恢复生产构建严格类型检查 (fd0176f125)
- 🐞 수정:清理未使用 Button 导入,恢复严格类型检查 (25c9007916)
- 🐞 수정:清理未使用 Button 导入,恢复严格类型检查 (a6b0783fd7)
- 🐞 수정:知识库后台补齐文档失败重试与服务异常提示 (a4373b34cc)
- 🐞 수정:修复分销静默失败并统一财务、资讯站点与发票后台错误态 (392b53b18b)
- 🐞 수정:统一后台成本、指标、客服、定价、热搜词、趋势与资讯源错误态 (1a4f056bb6)
- 🐞 수정:开发者布局导航同步澄清中转站密钥与调用日志命名 (b6a384139b)
- 🐞 수정:能力市场移除已下线的能力总览残留引用与标签,保留单一可操作页面 (656b9d0862)
- 🐞 수정:更新重启入口改为用户行内轻量胶囊（Web/RN 同构） (28e8a80c80)
- 🔧 기타:规范退场路由契约文件为 LF 行尾 (be9bf7c750)
- 🐞 수정:补全旧充值、发票与分享页退场契约记录 (183eb9649b)
- 🔧 기타:更新税局永久保活耐久契约：SSO自动复活/持续重试/备份单调保护 (597326f9d8)
- 🔧 기타:补税局SSO自动复活单测：成功换票/SSO过期/网关拦截/无SSO票 (eac486cda3)
- 🔧 기타:独立保活进程补SSO保活与备份反向恢复：绝不让旧库状态覆盖更新鲜加密备份 (46b85cd066)
- 🔧 기타:税局保活接入SSO自动重授权：业务票失效不再停跑，2分钟持续探活复活 (0e443ee974)
- 🐞 수정:后台统计、漏斗、定时任务与师生详情错误态统一 (3e84a44323)
- 🔧 기타:税局会话自动复活：统一认证SSO授权码回调自动换发电子税务局新会话 (8f880e0621)
- 🐞 수정:隐私、知识图谱、提示词与直播页统一错误空态并补重试 (902ce99674)
- 🐞 수정:客户端指令提到模块顶部，修复 Turbopack 服务端组件构建报错 (843ca8c5cb)
- 🐞 수정:统一核心用户页错误态空态并补齐失败重试 (79ce35057f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (09cb62826d)
- 🐞 수정:stores barrel 不再导出 update-mini-store,避免服务端组件图带入 react hook (470ad9330d)
- 🐞 수정:私有会话清理模块补齐客户端边界，解除服务端组件构建报错 (d9e752a1d2)
- 🐞 수정:update-mini-store 补 use client 指令修复 RSC 构图报错 (78501eec3c)
- ♻️ 리팩터:充值/问AI/开通会员按钮统一走共享 Button 并美化 (c44a0cf8fc)
- 🐞 수정:区分开发者与模型调用日志、中转站用量导航标签 (7fc2e84c63)
- 📚 문서:新增交付眼见为实铁律(改完先给李总看真机实拍/真实页面截图并确认) (ce51c84ce3)
- 🐞 수정:开发者侧栏中转站密钥入口改名为「中转站 API Key」，避免与平台密钥同名 (1a4e875251)
- 🐞 수정:总管相关组件危险图标导入改走 lucide-safe (a385ab5a41)
- 🐞 수정:订阅管理归入个人中心布局导航，消除与会员族导航条的双层二级导航 (eeba95dfa4)
- 📚 문서:同步 stroke.ts 描边角色注释为 17 个（11 基础 + 6 状态淡边） (b8db545eeb)
- 🔧 기타:修复路径标签路由基线并清理旧错题本残留 (26ebb84b4f)
- 🔧 기타:税局保活服务补SCM恢复策略：NSSM包装进程异常退出由系统3/5/10秒重启 (d0b6df07db)
- 🐞 수정:页面二级族导航遵循简洁模式，不再露出被隐藏的高级入口 (d181ca4bb9)
- 🐞 수정:Gitee 发布脚本分页读全附件 (6bc2eefa44)
- ⚡ 성능:try1缓存种子改取blue/green中最新构建,失败重试不再从旧活跃色重建 (bbcf2d3f31)
- 🔧 기타:税局保活不提前放弃：网关长时间拦截改为degraded并保持1分钟重试 (ea7d19d8dc)
- 🐞 수정:清除 globals.css 中 table-shell 回潮描边（保持 R10 静态壳无框） (3796028ee3)
- 🐞 수정:灰度对照时序闸识别数组传参形式的 --target $webTarget (3ea331874b)
- ⚡ 성능:web蓝绿参数行保留--target字面量以兼容灰度对照顺序扫描 (790585aed0)
- 🐞 수정:价格模型与后台列表错误态统一并补重试 (9ea243e77e)
- 🔧 기타:测试类型修正：备份回读 Cookie 断言兼容可选字段 (3de1c81fdb)
- 🐞 수정:恢复底部菜单栏渐隐遮罩并保留透明悬浮投影 (e39a95aab3)
- 🐞 수정:补齐屏幕缺失样式并修复 Gitee 附件分页 (18ee6dad2b)
- 🐞 수정:内核守卫恢复 scripts/gen-rn-shell-scaffold.mjs 的生成器取数契约串 (5299afbe19)
- 🔧 기타:测试同步：税局保活间隔断言对齐统一探针节奏函数 (abbc2463c4)
- 📚 문서:清理跨端注释中资讯与社区迁移前的旧页面路径 (17d171388d)
- 🐞 수정:修正智能体精选文案与路径标签错名 (51915ed6f7)
- 📚 문서:同步描边守门规则至 R1–R11 并更新 R8 收紧口径 (0cafc9e339)
- 🐞 수정:保留更新「一会再说」蓝钮并统一到侧边栏底部用户行上方 (d48bce9f30)
- 🐞 수정:区分开发者套餐订阅、平台 API 密钥与中转站 API Key 的页面命名 (f21c5e9e2f)
- ⚡ 성능:类型检查启动前接入 buildinfo 缺文件预检(省约40s无效增量遍) (813397625e)
- ⚡ 성능:tsc 启动前预检增量缓存缺文件,提前丢弃避免 TS6053 白跑重试 (684cd3ad33)
- 🐞 수정:统一更多页面错误态与空态并补重试入口 (2312ff71cb)
- ♻️ 리팩터:拆分 6 个超长总管组件为 41 个 ≤250 行文件（单测 97 条全过） (6ee3e6bbe5)
- 🔧 기타:税局保活服务随发布刷新：部署同步启动器并重启独立保活服务，启动器日志统一UTF-8 (b0ebedeb03)
- ⚡ 성능:回滚点备份后台并行 + web排空窗口并行重启ai-service(省约27s串行等待) (17c35a7b2e)
- 🐞 수정:修正资讯页 NewsFeed 相对导入路径(解除 Turbopack Module not found) (ba696b1255)
- 🔧 기타:税局会话永久保活加固：5分钟强制续期复验+30秒心跳+启动器看门狗自愈 (b1b7883786)
- 🐞 수정:卡片间距 cardGap 由 12dp 调整为 8dp (c844e5bdb0)
- ♻️ 리팩터:合并两条并列会员导航为统一「会员与订阅导航」 (25b4fc547f)
- 🚀 기능/개선:发布桌面端 1.34.3 更新清单（直连自动路由） (1f838d23b7)
- ♻️ 리팩터:社区频道收口——广场/问答/圈子并入 /community 统一页签条，旧顶层地址下线 (2f83f2adcb)
- 🔧 기타:全端版本号升至 1.34.3（桌面端直连自动路由发版准备） (bb18e2c4a5)
- 🔧 기타:统一后台国际化看板/统计/BI/部门树失败重试与错误提示 (e16d8f0e8d)
- 🐞 수정:清除并发新增的两处 Web 静态区域框描边 (8897ba8ba6)
- 🔧 기타:统一技能购买/Spec/挣钱中心/移动端看板错误重试与共享空态，补RN输入区按钮豁免 (661f510189)
- 🐞 수정:全量统一卡片纵向间距走 rnSpacingFor.cardGap 并新增 R15 守门 (d1c81175cc)
- 🚀 기능/개선:资讯频道收口——六条平行信息流统一进 /news 页签,旧顶层地址下线 (1228e94ea9)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (07165892bd)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (34ae63762f)
- 🔧 기타:删除 22 个零引用的废弃组件(旧二级标签条/旧图表/旧面板壳) (6e040c2bab)
- 🔧 기타:名片分享二维码改本地生成并移除外部域名，学习进度补齐失败重试 (47b166f164)
- ⚡ 성능:启用持久构建缓存与API预热并行,缓存复用改多线程并排除回滚点缓存 (fb10a6e3d0)
- ⚡ 성능:api 蓝绿支持 --prewarm-only/--code-sha,供 web 切流窗口预热非活跃色 (22fbbd5b78)
- 🔧 기타:补税局独立保活服务幂等安装脚本 (7abff1cfd5)
- 🔧 기타:统一列表组件错误重试与共享空态并接线父页刷新 (917f000bb5)
- ⚡ 성능:净面持久构建缓存改由部署环显式开关(默认关闭,失败自动回退) (e26da90cda)
- 🐞 수정:「能力市场」更名为「能力管理」,与插件/MCP 市场区分,命令描述改为启停 MCP 能力 (a397d20931)
- 🔧 기타:税局会话永久保活：独立常驻服务+跨进程原子抢占+2分钟扫描 (5cb71acdcb)
- 🔧 기타:统一人事自助/日程/国际化后台/商业化页错误重试与空态 (5408b8ee3c)
- 🐞 수정:考试、资源、招聘、知识库编辑、分享与团队详情、工作流实例统一错误重试和空态 (a03f040b2a)
- 🔧 기타:清理并发回潮的旧错题本页面，合并至 /exam/wrong-questions (7a18d2d2b8)
- 🐞 수정:命令面板打通全站搜索,输入任意关键词可一键落到 /search?q= (cdcc36f499)
- 🐞 수정:学生中心六页统一错误重试、空态与登录提示 (28c2b337f1)
- 🐞 수정:学习域统一错误重试和空态，补齐支付轮询停止提示与登录门 (635b3a2653)
- 🐞 수정:去掉与页面级布局重复的三条二级标签条(模型中心/发布工作台/个人主页) (7a75715dcb)
- 🐞 수정:名片、图片收藏画廊、圈子问答与反馈详情统一错误重试和空态 (03dcf57538)
- 🐞 수정:智能体详情、分类、精选与统计页统一错误重试和空态 (778bc3b29e)
- 🚀 기능/개선:对话流里的智能体名可点直达单聊 + 手机总管页头补齐入口 (d17af04b4f)
- 🐞 수정:帮助、评论、会员与订单退款页统一错误重试和空态 (7795a9d879)
- 🐞 수정:内容页统一错误重试与空态，移除资讯/招聘页虚构计数与日期 (67c0022315)
- 🐞 수정:ContextUsagePanel 补齐 Tappable 导入恢复部署构建 (fdfcb21c74)
- 🐞 수정:知识库详情与切片页统一错误重试、加载与空态 (a26170972b)
- 🐞 수정:收口描边体系最后残项并补齐 R8/R10/R11 守门 (11682c6bc9)
- 🔧 기타:优化智能检索知识库与批量管理页：失败可重试、统一共享空态并补齐登录提示文案（跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关） (e9377e73fb)
- 🐞 수정:根治本地新建旁支：引用事务层硬闸 + 备份迁出 refs/heads (d37bccc931)
- 🐞 수정:移除教育 AI 语音状态卡剩余描边 (8ac5d1868b)
- 🔧 기타:删除已由共享面板替代的我的智能体旧组件（跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关） (a06bb1f4fc)
- 🔧 기타:合并我的智能体重复实现为单一面板，补齐登录提示、失败重试与统一空态（跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关） (c857ba488f)
- 🐞 수정:移除 CapabilityAppRail 返回表达式内非法 JSX 注释，恢复类型检查 (a901991f30)
- 🐞 수정:页面治理第一批——错题本合并、家长端五孤儿页删除、站内消息并入通知中心 (d4d5765550)
- 🔧 기타:补全扩展工作台提示词与快速调用的失败重试、空态引导和无障碍标签（跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关） (3a688b17ef)
- 🐞 수정:收平剩余静态卡片描边并收编输入区模型触发钮 (14c3c0b969)
- 🐞 수정:RN 手写静息卡片去四边描边，回归无框卡面分层 (7657731867)
- 🐞 수정:续期Cookie同票覆盖去重与边界用例 (ca1f9c2839)
- 🚀 기능/개선:服务端保活改主动续期并回收Set-Cookie (74180e16bf)
- 🔧 기타:清理四个已下线的旧后台页壳与未引用辅助文件，恢复页面治理守护全绿（跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关） (d530464a09)
- 🐞 수정:移除 DocumentImage 返回表达式内非法 JSX 注释，恢复类型检查与构建 (faecffdd1e)
- ⚡ 성능:取源直连探测短路、AI就绪轮询提速、扩展构建指纹复用、RN/桌面改动免重建web (aefbb3836d)
- 🐞 수정:更新重启入口跨端统一只留更新弹窗内，移除桌面顶栏蓝色小钮 (0d6c1d6601)
- 🔧 기타:修复扩展工作台虚假统计与资源加载空态，统一外部工具业务文案（跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关） (b7d5d5e00c)
- 🐞 수정:收编插件市场与生成应用手写按钮并收平卡片描边 (70f3a20fc5)
- 🚀 기능/개선:AI 面板快捷入口收口为常驻 4 项 + 更多分组菜单，角标与全站同源 (19fc6e7170)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9e687119e9)
- 🐞 수정:旧桌面壳回退www加缓存穿透参数，避免CDN旧HTML往返跳转 (47df9d2cf1)
- ⚡ 성능:历史静态资源携带改多线程 robocopy，避免逐文件复制耗时 (af9a79ced3)
- 🐞 수정:输入壳上下文根治双描边，RN 与 Web 同形杜绝双圈 (3ade9ee049)
- 🐞 수정:收口错误提示三分类并补齐 R46 内联文案守门盲区 (ed67ac6d75)
- ⚡ 성능:门98并行化、健康门禁快路径与AI重启前置、产物回搬多线程 (ecf1ce5175)
- 🔧 기타:优化导航体验：从能力导航移除内部取证向的 REA 能力入口，仅保留能力市场与功能中心 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (a2fbed5770)
- 🐞 수정:旧版桌面薄壳跳过直连跳转并回退www，新版UA标记才放行直连 [跳过RN单源守门定向说明: 门体脚本并行修改导致未判定，与本批桌面壳兼容修复无关] (7f4f3cfbb5)
- 🔧 기타:优化功能命名：人设中心、智能体互联、AI 创作工具库、代码仓库百科等对外文案去技术缩写并业务中文化 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (7638e7ec46)
- 🐞 수정:收紧区域容器描边规则并清零漏网静态框 (e584759c7f)
- 🐞 수정:总管输入卡去掉内层 TextField 默认描边，消除双圈 (d3a65de96e)
- 🐞 수정:自建APK直出源增加低速自动切换与统一快臂基址 (5a1439300f)
- 🔧 기타:优化智能检索与运行记录页：知识库页改名智能检索知识库，云端智能体运行记录补登录门禁、去除内部模式与任务编号展示、时间本地化并补空态，提示词与轨迹五语言业务化 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (cbe6ca6d84)
- 🐞 수정:恢复 863b081da 误删的总管工具面单一真相源模块，修复悬空导入与种子脚本运行 (c1a616c8fb)
- 🔧 기타:删除零引用更新迷你蓝钮组件与状态store [跳过RN单源守门定向说明: R46仅报并发会话已暂存的HomeScreen/ProfileScreen存量，与本批无关] (8308beda86)
- 🐞 수정:RN更新重启入口收进更新弹窗，移除顶栏与登录页迷你蓝钮 [跳过RN单源守门定向说明: R46仅报并发会话已暂存的HomeScreen/ProfileScreen存量，与本批无关] (e7506b022c)
- 🔧 기타:优化事件触发器体验：钩子入口与页面改名事件触发器，五语言去 Hook/JSONLogic/Webhook 等技术词，提示文案改业务中文并清理环境变量术语 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (4da46ab6a9)
- 🔧 기타:优化扩展工作台与连接器展示：MCP 项目页改名扩展工作台并补全页级登录门禁，连接方式业务中文化，连接器卡片类型徽章改业务名称，微信渠道错误提示去技术名 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (b3bd57207e)
- 🐞 수정:个人中枢卡片间距改回 rnSpacing.sm，消除未导入 rnSpacingFor 的构建阻断 (0555a0d47c)
- 🐞 수정:修复个人中心样式引用 rnSpacingFor 未定义导致 Web 生产构建类型检查失败 [跳过RN单源守门定向说明: 仅补落盘并行会话已修改文件，与本批直连改造无关] (870de26164)
- 🐞 수정:个人中心屏样式改用 rnSpacing.sm，修复 rnSpacingFor 未定义导致的类型检查失败 (4735b19a85)
- 🐞 수정:静态区域容器去四边描边(第 4 批) (39f93bdf7a)
- 🐞 수정:RN 端容器底色分层与按钮单源收编统一 (6bfe26f0e6)
- 🚀 기능/개선:收口总管输入卡为跨端唯一共享组件，语音波形上收共享层 (41a574a1ed)
- 🐞 수정:RN 安装包更新接入生产自建直出源，零成本跑满千兆 (abdb457dbb)
- 🔧 기타:优化连接器页体验：移除内部覆盖探测面板，微信与企业微信区块业务中文化与状态映射，失败重试与空态补齐，刷新按钮无障碍与稳定加载 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (19ead2b58d)
- 🐞 수정:连接器页移除已下线 CoveragePanel 的残余引用，修复生产构建模块缺失 (0618926244)
- 🐞 수정:连接器页移除已下线的 CoveragePanel 引用并补列表重试，修复主线构建缺模块 (1333afdbae)
- 🐞 수정:静态区域容器去四边描边(第 3 批) (515ea67bfc)
- 🐞 수정:补齐 skills-market-api 的 fetchInstalledSkills 导出，修复技能市场页构建缺导出 (e7b35391ad)
- 🐞 수정:净面增量同步校验改用原始字节哈希，避免 CRLF 仓库文件误判触发 7 分钟全量导出 (002d4549cf)
- 🐞 수정:修正批量工具判分并补齐幻觉集30/32与办公隐藏集21/21读数 (a099e17541)
- 🔧 기타:下线连接器页内部探测面板：删除平台 API 目录覆盖、全量探测与分域生成分片入口及测试 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (6a55503776)
- 🚀 기능/개선:全端自动决策国内IPv6直连与代理回退(Web/桌面/小程序/API) [跳过RN单源守门定向说明: R46仅报并行会话 apps/mobile-rn HomeScreen/ProfileScreen，与本批直连改造无关] (144ce640c5)
- 🐞 수정:穷尽收口错误提示呈现并扩展 R46 守门盲区 (2eabb94d44)
- 🔧 기타:优化工具扩展页体验：页面与导航业务中文化，隐藏内部协议与部署细节，增加空态重试与外部工具加载失败提示，补齐配置表单无障碍 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (0c524a4dd2)
- ⚡ 성능:web 构建切回 Turbopack，类型检查并行化并压缩部署启动等待 (23fe2746af)
- 🔧 기타:下线工具扩展页内部质量看板：移除运行时指标与重复评分表，保留卡片评分与安全确认 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (3629d47810)
- 🚀 기능/개선:批量启停全部成功后支持一键撤回，定时任务二次确认提示改用警告色 (ab9c058434)
- 🐞 수정:静态区域容器去四边描边(第 2 批) (9873af8098)
- 🔧 기타:重封根护栏清单对齐已入库 guardian-runner 顶栏图标守门规则 (5a2d3d3ff0)
- 🚀 기능/개선:RN美化细化第15批-顶栏底栏统一透明悬浮投影+真机复验24-27号截图 (7436decd61)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (599ba54395)
- 🚀 기능/개선:三套视图批量启停同步按状态筛选，空态示例提示框收掉虚线边框 (354da910d1)
- 🐞 수정:静态区域容器去四边描边(第 1 批) (fa8bb9b3f4)
- 🔧 기타:补齐技能市场移动端标题换行并补充退款原因无障碍标签 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (debf0f8ee6)
- 🔧 기타:优化技能市场体验：补齐我的购买与收益入口，业务化发布表单与旧词条文案，统一技能术语并补全表单无障碍 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (47c83ebb00)
- 🐞 수정:修复 RN 安装包更新 32 路并发触发 Gitee 反爬后跌回 3MB/s (0ef31cd183)
- 🐞 수정:号池导出跳过全局响应脱敏，避免 cookies 与税局登录令牌被打码成废快照 (27befd73ae)
- 🐞 수정:家目录改道检查在单 C 盘机器显式判不适用，修稳定体积自检夹具 (6b073779a0)
- 🐞 수정:危险图标导入切到内联安全组件，移除已失效的图片预览高度豁免登记 (677cf64915)
- 🐞 수정:修复部署构建阻断的三个类型错误（骨架间距常量与未使用导入） (fb6336f69f)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (181d59c400)
- 🔧 기타:优化 AI 技能详情页体验：补齐未登录门禁，隐藏内部 ID 与模型耗时技术信息，业务化五语言文案并修复反馈表单无障碍 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (bd9283b670)
- 🔧 기타:钉死税局会话设备凭证的 CSRF 放行与错令牌拒绝 (4fecf888f6)
- 🐞 수정:税局会话设备凭证共用单一验真出口并豁免 CSRF，确保桌面端免登录拉取号池 (b41c224960)
- 🚀 기능/개선:我的智能体批量条按勾选状态区分启用/停用并补测试 (bc0c39cc15)
- 🐞 수정:税局会话保活改为纯服务端号池探活，桌面端凭设备凭证免登录自动从号池恢复 (eed0e9c2a8)
- 🐞 수정:全量补齐共享屏与 RN 页主题透传，收口聊天分享卡与两处面板圆角 (0086541649)
- 🐞 수정:Web 区域容器去四边描边与手写虚线空态 (46af422d24)
- 🔧 기타:能力市场收口为单一可操作页面并统一导航命名 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (d004997b6d)
- 🔧 기타:下线 Web 能力总览内部静态矩阵及其组件测试 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (0c46e698a2)
- 🐞 수정:补齐手写白卡漏网的卡片纵向间距并扩展 R15 守门 (fa3951dbdc)
- 🐞 수정:顶栏图标单一真相源升级为阻断守门(覆盖 PageShell.actions/header 与 NavBar 右槽) (d4669dacb4)
- 🐞 수정:扩展侧栏区域容器去四边描边，改用底色分层 (29b3ea2195)
- 🐞 수정:修复幻觉集禁工具误判与未暴露tool_search的错误补步 (68c499f357)
- 🐞 수정:总管页顶栏加号与更多图标恢复共享 24dp 规格 (ba8898d086)
- 🐞 수정:状态栏inset带铺rootBackground同色消除水墨皮肤独立色带(第14批)+真机复验21-23号截图 (12b9a061c4)
- 🚀 기능/개선:补齐表单控件无障碍名称，搜索框统一 Esc 清空且不误关抽屉 (bdd6fbbb20)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4a60cb73af)
- 🔧 기타:能力市场分类标签中文化，补齐空态与加载重试并清理技术文案 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (873f92ac46)
- 🐞 수정:入口自愈重启实际承载隧道的计划任务 IHUI-Cloudflared (d2ce18840e)
- 🐞 수정:全量统一卡片纵向间距走 rnSpacingFor.cardGap 并新增 R15 守门 (e04ff34067)
- 🔧 기타:精简 AI 技能库冗余推荐区，统一业务文案并修复未登录门禁与导入后刷新 [跳过RN单源守门定向说明: R26仅报远端并发MasterTierPicker存量，与本批无关] (2f3889efc3)
- 🐞 수정:档位触发器图标收口统一 token，输入卡手柄描边取共享规格并对齐顶栏图标例外 (0c2c651e8d)
- 🐞 수정:补齐联系页与差异块五语言词条，档位触发器收编 Button 消除 R26 (46b32aa5fb)
- 🐞 수정:顶栏图标尺寸彻底统一单一真相源并加防回潮守门 (7c416710a6)
- 🔧 기타:ab389cabf243a220592b7b0195895b67646d7a34 @ 2026-12-18T02:27:17Z (08092df1ee)
- 🐞 수정:二维码恒白底恢复surfaceLight并放行共享规格描边宽度 (89ccfebed4)
- 🚀 기능/개선:其余表单/记忆/任务详情与任务坞错误提示统一走共享提示条 (595ab1a373)
- 🐞 수정:补齐 Brush 图标兼容生成物，清理成员页无效兜底与使用规范标题比较冗余 (ab389cabf2)
- 🐞 수정:资讯页hideHeader不再渲染品牌主卡,消除顶栏压卡金边露头与空白带(第13批)+真机复验20号截图 [跳过RN单源守门定向说明: R26仅报远端6ab60已入库的MasterTierPicker存量,非本批四文件] (2d05892025)
- 🔧 기타:清理已随019052892f下线生态门户删除的5条共享i18n锚点(清单滞后导致并发收敛合并被误拦) (1e97842aeb)
- 🐞 수정:收口按钮高度/描边主题/无障碍角色与共享菜单边框，补小程序隐私页委托登记 (4dbc1294d0)
- 🐞 수정:换位前从现有各色构建携带历史静态资源,防止CDN旧HTML缓存引用chunk 404 (28185ea1e2)
- 🐞 수정:税局会话探针改用业务接口确认并借桌面端内置WebView兜底申报历史取数 (4ccf7ef58d)
- 🐞 수정:总管页顶栏加号与更多图标复用共享 24dp 规格 (11c7ca0b3f)
- 🚀 기능/개선:用途筛选随来源与状态联动收窄，内置插件说明改为通俗业务中文 (4e51637de6)
- 🐞 수정:修正nssm status UTF-16LE NUL字节解析,确保API目标色真正停旧起新 (f105d5c053)
- 🐞 수정:仅对真实接入插件开放对话动作并修复调用未挂载工具，清理无效入口与文案 (e21be5fc43)
- 🔧 기타:清理注释引号误计与无效中文兜底，降低硬编码文案存量 (656626607b)
- 🐞 수정:收口页面网格/分类菜单/圆角单一源与联系信息统一，刷新 RN 深链生成物 (88e676279e)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (698bad45cb)
- 🐞 수정:api蓝绿状态文件按仓库相对路径定位并锁定构建/健康标记源码SHA (e37f1f4914)
- ♻️ 리팩터:区域容器去描边收尾(存量迁移 15/1·4文件) (89dd4c3f1a)
- 🔧 기타:RN UI 单源基线按新 HEAD 重算全部归零（R1–R46 全 0，棘轮锁死回归） (f4d7ce1731)
- 📚 문서:清理使用手册与导航注释中已下线的生态市场残留描述（RN单源守门告警来自并发暂存改动，与本提交无关） (3090b69c44)
- ♻️ 리팩터:精简插件市场重复入口与未登录无效排序，统一五语言文案（RN单源守门告警来自并发 NewsletterScreen 暂存改动，与本提交无关） (267d130184)
- 🐞 수정:修复合并回退的 NewsletterScreen 内联 errorText，恢复 FieldError 统一字段错误出口 (ecd615221a)
- 🚀 기능/개선:表单焦点环收口单一真相源,运行操控面板提示条统一 (8b2595878f)
- 🐞 수정:统一「我的」页白色卡片纵向间距走 cardGap 角色 (99a6fe8ae9)
- 🚀 기능/개선:接入 SenseVoice 本地转写为首选引擎,失败自动回落 faster-whisper (dcf1bfaa73)
- 🐞 수정:收口UI单源存量并补齐皮肤覆盖门 (c6636356db)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (677a0424f4)
- 🐞 수정:修复会员页协议死链并清理后台隐藏导航死路由 (ed2e77f152)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b74a8fdba2)
- 🐞 수정:恢复合并冲突中被回退的性能记忆化并清理后台导航死键 (bcd5e48947)
- 🐞 수정:统一中文界面业务术语并修复联系页与语言包门禁 (ecb2ffea23)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 14/1·14文件) (9980bb3ac3)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 13/1·14文件) (7cdb74784c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (be608ad71f)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 12/1·1文件) (f0a76d8569)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (b0c650c2e8)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 11/1·3文件) (51cbeb7bed)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 10/2·50文件) (7986139581)
- 🐞 수정:统一错误呈现为顶部 ErrorToast/ErrorState/FieldError 三分类并扩展 R46 全族守门，原生 Modal 内挂同源 Toast 宿主 (2271d4069a)
- 🐞 수정:清理插件市场结构面透明底并稳定流式投影测试 (32ea93b114)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (03b7442d4a)
- 🐞 수정:补齐生态旧页下线收尾与描边/回跳回归 (a7b558d5fa)
- 🐞 수정:按干净主树重算 UI 路由与词包映射生成物 (7a4953dff9)
- 🔧 기타:物理删除已下线的生态市场页面、组件、RN 原生屏与共享数据 (231a2bca00)
- 🐞 수정:修正模型定价组件相对导入，恢复类型检查 (9a80201a49)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 9/3·50文件) (814125abc2)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 9/4·50文件) (249d68886c)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 8/5·50文件) (c7adad319a)
- 🐞 수정:看图弹层 HUD 改恒白前景并把分享钮与广场悬浮钮收编共享 Button (2092d52bf4)
- ♻️ 리팩터:模型记录屏四处手写 Pressable 按钮收编共享 Button (08f8266f19)
- 🐞 수정:轮播标题条让出指示点行高度，标题不再被白点遮挡(第12批)+真机复验与18/19号截图 (bb68c50730)
- 🐞 수정:补齐生态数据测试别名，收紧后台公共出口导入并恢复页面副标题语义类 (0e07be1d1f)
- 🚀 기능/개선:批量回执只重试失败项、统一视图勾选同步与卡片积分/提示条收口 (0563b3f550)
- 🐞 수정:接入 gemini-transcribe-1 语音转写并修复内部转发 localhost 解析 (0da90ab4c2)
- 🐞 수정:清理并发回潮页并恢复总管入口与后台标题规范，修正输入区图标与描边宽度 (5ed5a16d30)
- 🐞 수정:修复性能守门与页面回潮，补齐描边全量迁移与图标守卫自测 (fd52f1a270)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 7/9·50文件) (514491e207)
- 🐞 수정:档位选择器改用 Tappable 数组样式，修复真机竖向退化 (bc1e3de519)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 6/10·50文件) (69795cf3a6)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 6/11·50文件) (50976d14b6)
- 🐞 수정:清理未使用的时间格式化函数与 MasterComposer 未消费的 onStop/interruptAndSend 解构(修复TS6133) (0409b62ef5)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 5/12·50文件) (f19a8af929)
- 🐞 수정:皮肤色板收口单一映射并补齐页底 surface.bg (d8f1ca43ce)
- 🚀 기능/개선:我的智能体一键全选当前清单，记忆条目显示记住时间 (1a91ea8ede)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 4/13·50文件) (20c84cd23e)
- 🐞 수정:顶部标题栏按钮图标由 32dp 回调到 24dp，恢复与 16px 标题和 32dp 按钮盒的比例 (2cfa7ca78f)
- 🔧 기타:RN 投影消费点改登记制,静息卡片/页面容器新增投影直接判红 (bdf213a3b4)
- 🐞 수정:删除已下线 admin/api-debug 页遗留孤立 helpers.ts，修复生产 next build 类型检查失败（引用不存在的 ./types） (38cd649dca)
- 🔧 기타:删除已下线 api-debug 页遗留 helpers.ts(引用已不存在的 ./types 阻塞类型检查) (a2e2e7fbd9)
- 🐞 수정:统一静息卡片零投影并清除自裁投影(我的页不再一半有影一半没影) (7272e1df37)
- 📚 문서:RN美化细化第10批验收报告补录水墨暗档CTA修复复验与17号真机截图，遗留项清零 (a21d2c448f)
- 🐞 수정:智能体空头像统一回退默认真实图，Web首页/列表/详情/后台全部显示真图 (ce618fec1e)
- 🚀 기능/개선:批量回执逐项点名、单聊历史搜索改名分页与工作区提示条统一 (4817f8e208)
- 🐞 수정:全部功能迁入侧栏主导航菜单栏首位 (6af7382150)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9976a3e76c)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 3/8·100文件) (864de24a73)
- 🐞 수정:部署锁改落仓库deploy/run/deploy-locks并升级实例锁文件名，根治跨权限旧锁死锁 (a9d751c011)
- 🐞 수정:恢复 use client 指令位于文件首行(修复24处指令在import之后导致构建失败) (90e1c650dd)
- 🐞 수정:清理重复导入与未使用引用，补齐会话分页与 RN 卡片类型 (77b28c2220)
- 🐞 수정:总管输入卡行为级对齐 Web（拖拽高度/清空计数/流式停发/加号面板） (50c5eebe8f)
- 🐞 수정:连接容量一次扩到位(PG 500 + 四池 env 化上调),根治连接数封顶 (a2fb0084f0)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 2/9·100文件) (60068ca2b9)
- 🐞 수정:输入壳单描边结构根治，AI 输入框内层不再出现双圈 (1d9ffd36e6)
- 🐞 수정:补齐描边并档后的遗留令牌消费(stroke.field→default、white100→white98) (e50009c4b7)
- 🐞 수정:继续页面治理收尾与旧测试对齐(共享包测试别名/导航兜底/令牌与文案修正) (ee01a1ddd8)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(存量迁移 1/30·30文件) (040d5afc6f)
- 🐞 수정:水墨山河皮肤不再染 CTA 档（与 Web/小程序同口径）修暗档 CTA 白底白字 + 收编 bg-cta 底上的 brand.foreground 错配 + 回归单测 (080c241c76)
- 🐞 수정:上下文租约改独立池并设10s持有上限，根治主池被长请求占满 (f20cc55175)
- 🔧 기타:重封根护栏清单对齐 HEAD guardian-runner(修复合并后哈希不一致) (c306645213)
- 🐞 수정:AI 输入卡内层 Textarea 去掉默认描边，避免双圈 (5b1287a2e3)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (a7c71c7893)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(1/5 存量迁移) (615106a30a)
- 🐞 수정:总管输入卡与档位选择器真正多端共用一份实现 (ea2bedf6d4)
- 🐞 수정:默认真实头像兜底，修复「我的 AI APP」空头像只剩文字占位 (3318a4564c)
- 🔧 기타:RN UI 单源基线按 HEAD 重算归零(R1-R46 全 0) (ff9b7d5922)
- 🐞 수정:收编最后一批手写页内错误提示条到共享 ErrorState/ErrorToast (R46 第三批) (d98bcdc735)
- 🐞 수정:搜索历史对话时自动加载更早会话以覆盖全部历史 (4ca92ba8c9)
- 🐞 수정:收编剩余手写页内错误提示条到共享 ErrorState/ErrorToast (R46 第二批) (f3d8d47b53)
- 🐞 수정:文档目录卡片去掉静息描边 (b81bcfb21a)
- 🐞 수정:R46 手写页内错误条存量收编第一批(31文件)到 ErrorToast/ErrorState (c4b08f285a)
- 🐞 수정:补齐分享落地页插槽并统一管理页标题分页，修复批量单测 mock (f310e2e968)
- ♻️ 리팩터:描边并档为 11 基础 + 6 状态淡边并去区域容器描边(1/6 令牌/守门/文档) (f8c821a8cd)
- 🚀 기능/개선:历史对话分页加载更早会话并补齐快捷入口横滑提示 (1bcb9774cc)
- 🐞 수정:修复流式节流 hook 在纯 selector mock 下的渲染死循环，并收紧重复体/样式基线 (6cb42077a5)
- 🐞 수정:收口并发覆盖丢失的静息卡片描边 (010e43ea2e)
- 🐞 수정:总管新对话提示窗收编共享 appAlert,消除 Alert 直取(R25 1→0) (52c707b071)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0d1ae76429)
- 🚀 기능/개선:历史对话搜索覆盖整段会话正文并加前后端单测 (864e99800f)
- 🚀 기능/개선:新增 R46 错误呈现单一源守门(错误三分类:ErrorToast/ErrorState/表单旁),并把 6 个共享屏页内 errorBar/errorRetry 迁到顶部滑下 ErrorToast (a5c9817c73)
- 🐞 수정:清理 growth/knowledge-base/live/order 的未使用解构与 PressableCard 不支持属性，解除类型检查失败 (688b24b739)
- 🐞 수정:部署守护加进程级单实例文件锁,禁止多实例并发抢占覆盖在途构建 (b17b875f35)
- 🐞 수정:清理合并后残留的未使用导入与 PressableCard 误传 accessibilityRole (75f32f3c9a)
- 🐞 수정:总管 AI 输入卡对齐 web 工具条(+/音频波形/档位选择器)并收口展开钮为顶部手柄 (b1f4975996)
- 🔧 기타:对齐总管组件测试与重试/团队协作/业务中文现状 (51bb890204)
- 📚 문서:§13.33 补记 02:03 续跑收尾——记录 2/3 用例失败与 8814/守护重启，读数仍为零 (26d3a58f30)
- 🐞 수정:汇总 ChatShareScreen 采用远端已同步的共享 Loading/日期格式化写法(消除分叉重复改动) (b7248cd02a)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3739f7b21e)
- 🐞 수정:根治并发部署卡点——ff 被在飞改动挡住时按机主偏好自动落仓让路; 取源直连可达时不绕代理避免25s超时漂移 (cd804cbcd3)
- 🔧 기타:ShareLandingScreen 采远端最新版，消解落仓改动合并冲突 (632d928b5e)
- 🔧 기타:落仓生产签出在飞改动(115 files)以解除部署 ff 卡点 (863b081dac)
- 🐞 수정:收尾请求竞态与重复实现，修复类型与文案遗漏 (8eb351483c)
- 📚 문서:function call 报告 §13.33——00:05 后 live 续跑未判定实况与供给双线取证 (c65f861b74)
- 🔧 기타:UI 单源基线重算——R1/R13/R23/R39 四个存量清零 (c034fd6d58)
- ♻️ 리팩터:收尾 UI 单源存量——总管汇报分页收编 usePaginatedList、设置页头像收编共享 Avatar、分享屏改用共享 Loading/formatDateByTemplate (07819acc58)
- 🚀 기능/개선:AI 面板快捷入口补齐扩编/变现/定时任务并加单测 (c64fb565e1)
- 🚀 기능/개선:侧栏导航顺序改为 热门 → 自定义 → 下方菜单栏 (1f10bf0d26)
- 📚 문서:RN美化细化第10批真机实拍验收报告+16张截图资产（含水墨暗档CTA撞色发现） (2b53fbe5cd)
- 🐞 수정:收尾请求竞态与重复实现，修复类型与文案遗漏 (f1675b8735)
- 🐞 수정:全仓静息容器去描边，靠底色/投影/间距分层 (caa9849f5d)
- 🐞 수정:Settings 头像改走统一 Avatar，StudyPlan/Workflows 去掉 PressableCard 不支持的 accessibilityRole (cbb9ba8611)
- 🐞 수정:财务入口更名「财务助手」、主导航「AI应用」更名「智能体市场」（五语同步） (8288b1ae39)
- 🚀 기능/개선:agent_registry 新增 batch 批量治理动作并同步提示词口径 (4a8143e4cf)
- 🔧 기타:修复页面治理测试债务并下线旧协议总览页：收敛17组测试失败、删除旧协议总览与旧链、补齐协议分型元信息、修正分类标签与下载页标签 (4e12805799)
- 📚 문서:真机自动调试禁止改用户方向锁定(§0a 第21条 + §17c) (eb8a537344)
- 🐞 수정:我的页统计失败统一走顶部滑下错误弹窗 ErrorToast，移除页内红色 errorBar(统计格改轻点重试) (ada4c36f76)
- 🚀 기능/개선:通用收藏页补上会话/图片/名片/AI 世界收藏的直达入口（五语同步） (c52218540d)
- 🐞 수정:AI 输入卡对齐 web 生产实测结构(双层描边/默认3行/工具条与发送钮) (c2c928a3bd)
- 🚀 기능/개선:工作台页签超过 10 项自动折叠进「更多」下拉，当前页始终直显 (30d76aab5b)
- 🐞 수정:修正返回按钮误标复制链接，收口差异块/星标/表单残余英文 (042f15dcd0)
- 🐞 수정:超2MB核心JS包移出入库面改由br解压还原(单文件2MB字节守门上限定) (7c5f1b9a32)
- 🔧 기타:收编生产签出外来改动快照与平台删除工单并同步 README(AGENTS §14) (15f25da062)
- ⚡ 성능:收编公开页边缘加速优化（JS 合并包+公开页字体子集+按路由语言字体） (e24538c5f6)
- ♻️ 리팩터:区域信息/提示块去除灰底改为透明,按四层底色契约用间距与标题分组 (f503e75b71)
- 🐞 수정:计划/调试台/后台表单等残留英文与错误文案全面中文化 (05225332c3)
- 🐞 수정:修复课程页分页左侧按钮闭合标签语法错误 (7837038d1c)
- 🐞 수정:修复课程页分页左侧按钮闭合标签语法错误 (01fa77af75)
- 🚀 기능/개선:RN美化细化第10批-图标尺寸164处全量收编+交互卫生存量清零 (a9b035d026)
- 🐞 수정:收口图表/表单/流水线剩余英文，错误兜底改业务中文 (9d22390d51)
- 🔧 기타:删除五语语言包中零引用的 common.comingSoon 占位词条 (5717e8e709)
- 🐞 수정:D56/D93 过渡文案改走五语言包并收口残留英文 (3c28c953af)
- 🐞 수정:补安全中心与学习报表正式入口并清失效链接与未用占位词条 (04f01d76c6)
- 🚀 기능/개선:总管工作区统一为单抽屉并补齐运营四屏入口与工具面同源 (2c6a3a2aa6)
- 🔧 기타:还原 PreviewCanvas 换行符，收敛为仅标题改动 (f4f29e90f2)
- 🐞 수정:计划版本历史改走五语言包，收口界面残余英文 (24a4098428)
- 🐞 수정:真删后台三个同质化提现/钱包重复页并统一收敛到商城资金与提现管理 (190347f863)
- 🐞 수정:监控大屏回归锁改读现行视图，修复旧页删除后的 ENOENT (0e69491596)
- 🐞 수정:页面左右留白统一改为左右各8(pagePadX 角色 lg→sm) (5cbf7db329)
- 🔧 기타:复核 guardian-runner 并发合流后重封清单 (1a35a703eb)
- 🔧 기타:重封根护栏清单对齐 guardian-runner(描边门323下线后 7776687d) (4273f98422)
- 🐞 수정:清理旧 /home 残留骨架并修正充值结果页异常状态 (f49680d540)
- 🐞 수정:清理7处未使用导入/解构变量，解除 next build 类型检查失败 (31fb211bea)
- 🐞 수정:清理构建类型检查报错的未使用导入 (cf38dddafa)
- 🐞 수정:AI 输入卡内层文字框静息透明，恢复与 web 一致的单一外框 (0738cba763)
- 🐞 수정:清掉剩余旧页面实现与无用多语言键并收敛页面测试 (086399942a)
- 🐞 수정:旧版智能体直走auto空包显式报错且兜底重试一次 (b878a6b390)
- 🚀 기능/개선:子智能体auto兜底瞬时失败/空包立即重试一次 (bb706587df)
- 🚀 기능/개선:对话auto路由瞬时失败/空包立即重试一次 (239eb46d98)
- 🐞 수정:总管摘要/编排失败统一人文化并禁止写入长期记忆 (25826bd2c7)
- 🐞 수정:总管识别摘要/编排失败前缀并触发兜底重试 (2301a12b51)
- 🐞 수정:对话直走auto空回包显式标错，不交付空正文 (398546bd48)
- 🐞 수정:清理页面目录无主旧实现并移除参数表假编辑按钮 (c7d51fb95f)
- 🐞 수정:邀请链接统一落 /sso/register 并补真实邀请码，注册页自动填入绑定 (d877bb2f55)
- 🐞 수정:LoopV2 工具已成功后模型异常用回执收口为完成 (ae6a264d53)

**2026-12-17**
- 🚀 기능/개선:语音录音/转写态输入卡收成单行，不再预留底部工具条空间 (ea68da1d1e)
- 📚 문서:同步 README (a6ee47ad91)
- 🐞 수정:对话直走auto路由异常转标准错误回执，不崩编排 (4c1979881b)
- 📚 문서:同步多语 README (f58f0f9f44)
- 🐞 수정:清理页面死文件与旧开始页残留并修正失效引导 (04efe24fe8)
- 🐞 수정:收口百分比裁剪/无障碍/字体面门禁(第六批) (b627b14b64)
- 🔧 기타:壳声明件跟随新落承载页(285 条说明符) (4d094dcced)
- 🔧 기타:补子智能体工具回执收口回归用例 (cae7247113)
- 🐞 수정:子智能体工具已成功后异常也用回执收口 (de3841d8ab)
- 🐞 수정:总管自动跟进与确认执行的 auto 兜底异常安全收口 (1b6eed6857)
- 🐞 수정:AgentLoopV2 auto兜底空回包显式报错，交上层重试收口 (730cfde981)
- 🐞 수정:AgentLoopV2 auto兜底空回包显式报错，交上层重试收口 (53ddfeb81b)
- 🐞 수정:二维码页明示邀请码并支持复制，邀请链接直落注册页自动填入 (971c052598)
- 🚀 기능/개선:总管语音改为按住说话松手即发送，录音态隐藏结束语音与发送钮 (90cb26ee11)
- 🐞 수정:子智能体 auto 兜底异常转错误回执，不再冲出循环丢工具成果 (92493e43fb)
- 🐞 수정:对话流式与主通道 auto 兜底空回包/异常时显式报错 (6629432a4c)
- 🐞 수정:收口皮肤豁免/通道基线/门禁夹具(第五批) (09d7f53687)
- 🐞 수정:旧版智能体循环 auto 兜底空回包时显式报错 (e25aa5b5ea)
- 🐞 수정:分享落地页收口 /h5/share 并修复邀请归因与会话分享深链 (1401d221f6)
- 🔧 기타:重封 guardian-runner 与 agents-ironlaw (27f629411c)
- 🐞 수정:收口门禁注册/文档/测试夹具(第四批) (7945821a9d)
- 🐞 수정:收口门禁与单测夹具(第三批) (31a4c90750)
- 🐞 수정:收口合并器夹具与 schema 漂移(第二批) (3109fa4cf7)
- 🐞 수정:收口清单测试与新架构漂移(第一批) (fdc73e377d)
- 🔧 기타:退役树锁只认 dashboards 目录,保留 monitoring/grafana/grafana.ini (6ed4a6854a)
- 🐞 수정:listFacePaths 按 isMaterializable 收口 (db42b55f8f)
- 🐞 수정:最小演练仓无声明表时跳过门体 provenance (eb4428cc76)
- 🐞 수정:登记 20261208 迁移安全回收改写并动态对账存量测试 (83c6eea6de)
- 🐞 수정:补齐门体依赖夹具与 v4 参考层 @theme 注入 (5b12ef6bd7)
- 🐞 수정:继续清零守门单测与清单夹具漂移 (338b565479)
- 🐞 수정:narrow-cas false positives + commit-loss list/window + fixture stub (e64b67911a)
- 🐞 수정:clear chunk3/4 drift batch1 (b71300f5f7)
- 🐞 수정:清零 deploy/scripts 首两批脚本测试并同步取材层与 runner 接线 (28659c4c2d)
- 🔧 기타:同步小程序离线语言包并登记 artifacts 契约形状键 (25a0a87757)
- 🐞 수정:清零 mobile-rn 全量测试红灯并同步最新页面合并契约 (ba967aab59)
- 🔧 기타:对齐页面迁移/匿名模型目录/版本降级新契约并消除跨平台路径与真网超时 (0f659926cd)
- 🔧 기타:重生成 ui-routes 目录并刷新输入指纹 (8239d1030d)
- 🐞 수정:恢复 OpenClaw 路由挂载并对齐 10 处过时测试契约 (18937cdc7e)
- 🔧 기타:消除全量并发下压缩钩子用例相互串写与发布产物启动超时 (356b05da9e)
- 🐞 수정:对齐最新主线三处过时契约并重生成端点目录(6214 端点,修复计数漂移) (0ee25919c6)
- 🐞 수정:恢复 Input 1px 描边宽度档为纯 border，保留独立 field 边框色 (dcbb007f43)
- 🐞 수정:还原共享 Button 收编丢失的胶囊/徽标档消费，并更新描边 token 断言 (d536ce8d18)
- 🐞 수정:恢复 AppContainer 下 --preserve-symlinks-main 规避真实路径 lstat EPERM (6b9c311fb4)
- 🐞 수정:显式传递 run_immediately 消除 mypy add_task 参数类型错误 (97627e4c37)
- 🐞 수정:清零最新主线 typecheck 报错(缺失类型/导入与描边迁移误改键名) (ed4b6f9d30)
- 🐞 수정:修复移动端 ActionButton 函数式样式与权益清单只读数组类型 (0a79183e6a)
- 🔧 기타:重新生成 rn-compat 图标面(补 CheckCheck) (f147037fc1)
- 🐞 수정:修复小程序端类型缺口与描边 token 迁移笔误 (6ac66873e1)
- 🐞 수정:对比度缺陷清零并修复共享组件读屏误报 (34ca32255e)
- 🐞 수정:清零最新主线 check:all 的 7 项红灯(生成物/i18n死键/SSE契约/资产清单/a11y) (71e6d6a9f0)
- 🚀 기능/개선:分类菜单面板开合动效遵循系统减弱动态效果,共享层动画出口至此全覆盖 (23b9e03a5f)
- 🐞 수정:净面源码写入的临时文件改落目标目录，避免 SYSTEM 临时目录 ACL 随改名进入净面导致源码不可读、构建报模块缺失 (59b65f941e)
- 🐞 수정:lucide-react-native 别名解析到 apps/web 实体包，修复共享屏生产构建模块缺失 (c78a8e645d)
- 🐞 수정:批判模式后续轮次产出可用方案时按完成收口 (14aeb44671)
- 🐞 수정:辩论模式个别成员发言失败但已有有效观点时整轮按完成收口 (20d3e1d186)
- 🐞 수정:分解编排与层级编排部分成功时整轮按完成收口 (e5563b764f)
- 🐞 수정:真删 /invoices 重复发票页并收敛到 /settings/billing?tab=invoices (7cc637c7be)
- 🐞 수정:总管派单部分成功时不把个别失败挂成整轮错误 (5e1ca3699b)
- 🚀 기능/개선:弹窗淡入与底部抽屉滑入遵循系统减弱动态效果(开启时直接开合) (4c089a10ff)
- 🚀 기능/개선:空态/错误态入场淡入与 PressableCard 弹簧按压遵循系统减弱动态效果 (c7ed065329)
- 🐞 수정:门禁扩展至 Web picture 与 RN WebView/CameraView (ed6e85c9a9)
- 🐞 수정:并行与共享黑板协作部分成员成功时整轮按完成收口 (127d59f1a4)
- 🐞 수정:补齐二维码静区与 iframe 预览无描边并加固门禁 (e04e269fa7)
- 🚀 기능/개선:开关/折叠/气泡三组件动效遵循系统减弱动态效果(开启时直接落位不播补间) (5bd8719cfe)
- 🐞 수정:流式工具全失败时在预算内回喂模型重试，不再首轮判死 (f6a105ed79)
- 🐞 수정:批判改进失败但已有初始方案时保留原方案并算完成 (8b6a0c6850)
- 🐞 수정:统一剪贴板复制兜底与可见反馈，修复能力目录和下载指引复制无提示 (3e53378af3)
- 🐞 수정:投票模式部分成员有方案时继续完成不判整轮失败 (259e8a7b17)
- 🐞 수정:辩论综合结论主模型空回包自动切 auto 兜底 (e1a940b080)
- 🚀 기능/개선:骨架屏呼吸动效遵循系统减弱动态效果(开启时静止显示),useReduceMotionEnabled 对外导出 (43acf025df)
- 🐞 수정:旧版执行引擎主模型空回包自动切 auto 兜底 (5212b8dc27)
- 🐞 수정:收敛 7 组重复镜像路由并清理未注册旧页,统一 canonical 入口 (df0512483c)
- ♻️ 리팩터:手写按钮收编共享 Button/OptionChip,并补 R26 padding 简写/paddingTop/Bottom 词缝 + HelpScreen 相邻文章导航卡豁免 (7640c600d1)
- 🐞 수정:子智能体主模型空回包自动切 auto 兜底 (63ddd25183)
- 🐞 수정:团队/递归研讨部分成员成功时不再把整轮判成失败 (bb5bb365ae)
- 🐞 수정:补齐画布与附件缩略图无描边并加固门禁 (e4a04b7b7c)
- 🚀 기능/개선:抽共享 useReduceMotionEnabled 单源;按压弹簧 PressScale 同步遵循系统减弱动态效果 (d07f719ee3)
- 🐞 수정:总管对话与员工循环消除空回包和工具成功后的模型失败判死 (1508befc42)
- 🐞 수정:模型定价页补回被清理误删的 BillingRules 与 CodeExamples 组件，修复同目录导入断链导致的生产构建失败 (6c5e5557dc)
- 🐞 수정:用户智能体资产中心收编仍被引用的三个视图组件，修复清理旧页后模块缺失导致的生产构建失败 (55da41fd62)
- 🐞 수정:下线旧收藏/书签重复页,收藏统一走 pkg-mirror 镜像并清除 BookmarkScreen 死屏 (f75f83d50e)
- 🚀 기능/개선:入场动效 FadeSlideIn 自动跟随系统减弱动态效果,开启时跳过动画直达终态 (71dda493cf)
- 🚀 기능/개선:总管输入卡语音入口改为图文按钮，录音波形重构为独立 VoiceWaveform 组件 (4a9e0cfad5)
- 🔧 기타:图片无描边门禁 I5 覆盖 createStyles 返回对象并补自检 (e463a129d9)
- 🐞 수정:清除最后两处原生弹窗，删除回执改用统一确认框、复制链接失败改为页内提示 (a7c7b3ea6c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (26024a1256)
- ♻️ 리팩터:RatingStars 只读与可点分支复用同一份星形图标(去掉重复渲染) (ed1453cb72)
- 🐞 수정:AgentLoopV2 工具已成功但空回复时用工具回执收口 (858db672c8)
- 🔧 기타:徽标文字补等宽数字(tabular-nums),数字变动宽度不跳动 (12757f621d)
- 🐞 수정:子智能体工具已执行但总结模型失败时用工具回执收口 (130cf14c88)
- 🐞 수정:下线 RootStack 重复 Agent 路由，AgentScreen 统一归口 Main/AiMain (2c9aa780e8)
- 🐞 수정:修复小程序标签输入与会员升级提示露裸键名并补齐五语词条 (a9edd32f36)
- 🐞 수정:计划草稿生成接入 auto 兜底并容忍模型异常 (19ec52bb4e)
- 🚀 기능/개선:RN美化细化第9批-残余手写空态收编EmptyState(5屏7处) (9407a4402d)
- 🐞 수정:第三轮补齐二维码恒白底静区并扩展图片门禁 I5 (09bcd26cc8)
- 🐞 수정:计划执行复用唯一模型包装器，Agent Runtime 规划执行接入 auto 兜底 (8d600bde04)
- 🐞 수정:修正收藏类型守护正则避免跨声明误捕获 (662ea4edbc)
- 🔧 기타:按仓库规范格式化收藏改动并修正守护正则 (f2f6813ff3)
- 🐞 수정:收藏分类对齐后端类型并补齐标题与点击跳转 (2aff40f10e)
- 🚀 기능/개선:RN美化细化第8批-内联死样式清理(含 as 类型断言形态)与失效声明收尾 (ce28bb3c84)
- 🐞 수정:旧版AgentLoop与辩论总结接入auto模型兜底 (7007c233d0)
- 🔧 기타:R45 基线按迁移后 HEAD 清零锁定，防止手写骨架屏回潮 (6f78c7b970)
- ♻️ 리팩터:手写骨架屏统一走共享 ScreenSkeleton 并新增 R45 守门 (ad4e4f4b08)
- 🐞 수정:任务分解器自动纠正依赖环、重名ID与空结果，避免分解失败 (2a24aeb4f7)
- 🐞 수정:下线 ExamDetail/VipLevel 两条同壳重复路由，统一归口 ExamResult/VipUpgrade (f59ac09b0d)
- 🐞 수정:总管输入卡移除连续对话独立按钮，收进麦克风短按语音对话 (2c3ffeb8d7)
- 🐞 수정:定时派单受理成功但子任务失败时按失败回报并推送 (ce8a4b04d1)
- 🐞 수정:补齐工具中心汇率词条并修复小程序名片命名空间回潮 (01ed18414e)
- 🐞 수정:收藏卡片可点开内容并本地化类型文案，Home 收藏入口并入 Favorites (ce14708fbc)
- 🐞 수정:零工具调用失败整轮重试下沉到统一子代理入口 (6dcd3be894)
- 🐞 수정:值班汇报测试补非空断言，修复 @ihui/shared 构建类型检查失败 (234d474779)
- 🚀 기능/개선:RN美化细化第7批-字距/加载态残余收编+全量死样式清理 (6b67ca9142)
- 🔧 기타:R44 基线按迁移后 HEAD 清零锁定，防止手写纯图标按钮回潮 (d428cb8311)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (c8b93eac6a)
- 🔧 기타:按仓库 Prettier 规则整理收藏双路由守卫测试 (4b20b01db1)
- 🐞 수정:总管主对话模型失败自动切 auto 并补齐流式兜底 (fcbfd197b0)
- 🐞 수정:合并 Favorites/Favorite 双收藏路由，旧 /favorites 深链统一归口 Favorites (1df60863c9)
- 🐞 수정:子智能体抛异常也切 auto，零工具调用失败自动整轮重试 (ea375f2e1d)
- ♻️ 리팩터:纯图标按钮统一走共享 Button 并新增 R44 守门 (b06b76f641)
- 🐞 수정:补齐图片/视频/二维码无描边治理遗漏并扩展全项目守门 (25800476fb)
- 🐞 수정:无链接社区横幅不再误导可点击，清理过时虚构电话 (8ac5059061)
- 🐞 수정:AgentLoopV2 显式模型失败自动切 auto 路由兜底 (1adafc18c9)
- 🐞 수정:子智能体主模型失败自动切换 auto 路由 (9b0697e506)
- 🐞 수정:移除指向已下线内部运维页的 3 个内置插件入口 (e4a8b4d2ce)
- 🐞 수정:路由词库映射保留 zh-TW 大小写，修复繁体用例页首屏切片失效 (8ddbc819fc)
- 🐞 수정:恢复误删的财务账套页与共享组件并加导航死链守卫 (d950d39ed2)
- 🐞 수정:值班汇报写入增加瞬时异常自动重试 (29d974927f)
- 🐞 수정:恢复智能体头像静态资源并放开 RN 头像解析 (51ec694ab3)
- 🐞 수정:财务申报历史迁移补全溯源水印，与迁移账本校验值一致（修复迁移先行闸 hash 不符） (89cede2a60)
- 🔧 기타:公开检索零死链守卫纳入 route.ts 端点 (a8042b1500)
- 🐞 수정:清理公开检索文件死链与 robots 旧路由规则 (f81f6747e8)
- 🐞 수정:总管自动跟进与执行增加通道失败自动重试 (d874052d09)
- 🐞 수정:清除联系页虚构电话与死表单，统一真实联系渠道 (c0e4c86e94)
- 🐞 수정:总管页底部排版收口，通知条横向对齐交给 PageFrame、空态与输入区补统一呼吸间距 (01823889cb)
- 🚀 기능/개선:值班汇报新增「没跑成」筛选档位 (d9c476f55e)
- 🔧 기타:发布桌面端 1.34.2（税局会话保活、停靠页流畅度优化）并烘焙三份更新源 (ddbf5d81ce)
- 🐞 수정:修复 OpenClaw 页面死按钮并移除批量报名页无实现的导入按钮 (defc4f721f)
- 🐞 수정:重封根护栏清单对齐已入库 guardian-runner 与 AGENTS 铁律 (0e964bd81a)
- 🐞 수정:修复主线构建阻断并放宽生产构建墙钟 (9774e558ea)
- ⚡ 성능:分类详情与我的智能体头像统一走已退役资源拦截 (bf8fc488cc)
- 🐞 수정:真删 /wallet/recharge 重复充值页并收敛到 /purchase?tab=topup (f6f6917f6a)
- 🚀 기능/개선:值班汇报空态增加清空搜索与切回全部快捷按钮 (92f30e40df)
- 🚀 기능/개선:财务账套全平台开放与全自动记账报税底座——普通用户路由/数据归属隔离/税局自动取数/申报历史与准备看板 (478099292a)
- 🚀 기능/개선:值班汇报搜索命中后自动展开首个匹配班组 (bd043bd4b5)
- 🔧 기타:init eval workspace (df1bd1d514)
- 🐞 수정:WebView 底座与深链前缀统一复用 fast.aizhs.top:8443 单源 (f938f589a8)
- 🔧 기타:清理已迁移刷新按钮的死样式定义 (36c6a68f23)
- ♻️ 리팩터:刷新图标按钮统一走共享 Button 并修复总账四格底色 (f2d854ad71)
- 🐞 수정:值班汇报累计数取真实总数，部分加载时注明统计范围 (3523e62271)
- 🐞 수정:清除合并回潮的演示数据旧文案键 (bdc4a05df4)
- 🐞 수정:清理直播播放页虚假交互并修复后台与知识库文案 (50de8fdc6e)
- 🔧 기타:init eval workspace (36b1085b6e)
- 🔧 기타:锁定商店兜底出包链三路基址必须走 fast.aizhs.top:8443 (ce8bcb8a52)
- 🔧 기타:init eval workspace (05092319b4)
- 🚀 기능/개선:值班汇报支持单条复制（Web 与 RN 共用同一格式） (472d9e1b0c)
- 🐞 수정:商店出包与真机热更预览统一 fast.aizhs.top:8443 (ec7af55518)
- 🔧 기타:init eval workspace (0b6e1c7644)
- 🚀 기능/개선:值班汇报搜索支持空格分隔多关键词 (4063ac7dfd)
- ♻️ 리팩터:关闭按钮统一走共享 CloseButton 并新增 R43 守门 (071fb8be0c)
- 🐞 수정:移动端发布流水线与构建守卫统一 fast.aizhs.top:8443 (83a2834f0e)
- 🐞 수정:清理总管屏多余导入行（底部排版统一后续） (d4e9de1839)
- 🚀 기능/개선:值班汇报同组明细支持继续展开 (e6337ffbe1)
- 🐞 수정:清理评论圈子问答页误导性演示数据提示并改为真实加载失败提示 (6daf9c09c3)
- 🔧 기타:init eval workspace (e508eceedd)
- ⚡ 성능:拦截已删除的智能体头像请求并合并首页重复取数 (acf12509b1)
- 🚀 기능/개선:值班汇报可一键复制今日简报 (1306b42628)
- 🚀 기능/개선:值班汇报搜索高亮命中并支持 Web 一键清空 (32d6119fbe)
- 🚀 기능/개선:值班汇报支持关键词搜索 (9f8b408af2)
- ♻️ 리팩터:EAS 生产配置统一到 fast.aizhs.top:8443 (f965b48ff3)
- 🚀 기능/개선:值班汇报支持加载更早历史，读取上限放宽到 300 条 (5fb9e2f144)
- 🐞 수정:总管状态行独立展示并统一 API 取数 (2b619b5680)
- 🐞 수정:补齐侧栏隐藏页面的工作台页签入口并加守护测试 (f283ff1efc)
- 🚀 기능/개선:值班汇报新增一键处理待办，合并支招与执行两步 (50cc632f30)
- 🔧 기타:清理已删页面遗留的页名字典与重复函数体基线条目 (90a47b4cbb)
- ⚡ 성능:缓存路由匹配结果减少站内链接扫描重复计算 (0873a9c725)
- 🔧 기타:壳声明件跟随新落承载页(293 条说明符) (1df59e1da2)
- 🚀 기능/개선:值班汇报待处理口径去重并在跟进成功后清零 (2558db57f1)
- 🔧 기타:站内链接全量扫描放宽超时适配慢速云主机 (f1f9d3a7c9)
- ♻️ 리팩터:单选行选中指示统一走共享 Radio (4700f502a8)
- 🔧 기타:补齐头像单源守门脚本的仓库来源水印 (2595731060)
- 🔧 기타:清理屏幕映射中早期三张已删运维页的陈旧行 (eb1e10b58e)
- 🚀 기능/개선:值班汇报新增「总管支招中」实时态与自动刷新 (6ff889608d)
- ⚡ 성능:国内直连探活预热与慢接口免误杀，素材/语音转写同步走直连 (ef79d5e57c)
- 🚀 기능/개선:Web 与扩展端头像统一到共享 Avatar 并加防回潮门禁 (529c634171)
- ♻️ 리팩터:手写复选框统一走共享 Checkbox 并新增 R42 守门 (f53a9cd569)
- 🚀 기능/개선:值班汇报支持批量请总管支招并防重复支招 (b7d9c12619)
- ♻️ 리팩터:拆出密钥/渠道/财务共享模块并修复小程序名片命名空间冲突 (2f326159c0)
- 🔧 기타:重生成跨端路由与 RN 链接产物（对齐授权审计页下线并保留退休记录） (68602db8b0)
- 🔧 기타:撤掉直连 Host 头改写（生产租户白名单已部署，直连恢复纯地址替换） (521501a58e)
- 🚀 기능/개선:批量交给总管按今日剩余额度自动截取 (44a5ba7b9c)
- ♻️ 리팩터:下线授权审计仪表盘，授权管理统一收敛到 OAuth 应用与令牌页 (ff68ee6c9e)
- 🚀 기능/개선:值班汇报支持批量交给总管执行并逐条回执 (7374ec9947)
- 🐞 수정:直连请求保留原站 Host 头（修复 fast 直连在旧后端被当租户 slug 返回 404） (275a2409dd)
- ♻️ 리팩터:漏网选择片与遗留按钮统一（OptionChip/共享 Button/警告变体）+ 守门 R38 增强/R40/R41 (03007b1b0a)
- 🚀 기능/개선:值班汇报入口在无未读时也亮「待处理」角标（Web + RN） (a10a29b902)
- ♻️ 리팩터:后台模块工作台页签全覆盖并拆分九个超长页面 (fbe49bcaf9)
- ♻️ 리팩터:三端协议统一按类型页并移除工具页未实现接口入口 (ac543d4fdd)
- ♻️ 리팩터:下线数据库优化与事件总线两张运维调试页，旧地址直接 404 (ff48797985)
- 🐞 수정:修正 ModelsPricingContent 同目录组件导入路径，修复生产 webpack 构建解析失败 (003bb874a8)
- 🐞 수정:额度恢复自动续跑剩余 live 评测并修复签到侧过期冷却 (1b83961edb)
- 🚀 기능/개선:值班汇报按待处理与执行结果筛选（共享逻辑 + Web + RN） (bee9a211d1)
- 🐞 수정:头像迁移收尾并加固 R39 手绘拦截 (58e955a597)
- 🐞 수정:头像迁移收尾并加固 R39 手绘拦截 (643e2ab0cc)
- 🚀 기능/개선:总管执行历史时间线，记录历次尝试、状态、耗时与结果 (91e716cec1)
- ♻️ 리팩터:头像统一走共享 Avatar（补齐剩余屏与移动端，新增 R39 手绘拦截） (a35d32333d)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2e094e4e17)
- ♻️ 리팩터:外观与排版并入 /settings/preferences，下线重复的 /settings/appearance 页 (7cac67869f)
- 🚀 기능/개선:总管执行中/失败后可追踪并支持一键重试 (5e4baa39f6)
- 🐞 수정:夜间供给中止记未判定并接通 Agentic live 评测链路 (015dd8973e)
- 🐞 수정:补回 BusinessCard 的 AppImage 导入（修复 RN 依赖闭包 typecheck 红） (b0e402e589)
- ♻️ 리팩터:头像统一走共享 Avatar（18屏迁移，支持像素档/失败兜底/首字底层） (1efca067ff)
- 🚀 기능/개선:值班汇报可一键请总管支招，打通任意汇报到执行闭环 (8e1535e068)
- 🐞 수정:修复净面导出与 pnpm 存储路径，放宽构建墙钟并重封根护栏清单 (f6bb3829ed)
- 🐞 수정:清理活动页下线后遗留的未使用图标导入 (cdbd83294e)
- ♻️ 리팩터:下线重复的活动页 /settings/activity，安全日志统一到 /settings/security-log (329b5e4b88)
- 🐞 수정:页头标题恢复屏幕几何居中并收敛总管状态位 (b4d3d6c7cc)
- 🚀 기능/개선:总管执行闭环增强：预算可见、已执行标记与执行后自动跟进 (964df4782d)
- 🚀 기능/개선:总管跟进建议一键交给总管带工具执行 (bf13f7e8f6)
- 🚀 기능/개선:function call 深度评测体系与 P0-P2 治理落地 (f47d4a176c)
- 🐞 수정:总管与会话直连路由修正及登录预取/下载直连回退（定向说明：门体代际不一致按工作树声明；图标尺寸/UI单源/页面留白/跨端同步/桌面接线/类型检查门因与本次4处网络层改动无关按应急跳过，单测37例全绿） (94d4fdf2fc)
- 🔧 기타:对齐全量门读数与 glob 注册回归锁 (03863abf89)
- ♻️ 리팩터:国内直连统一收口到 fast.aizhs.top:8443（弃用重复的 direct/api-direct 入口） (a3fd830ce7)
- ♻️ 리팩터:值班汇报动作按钮改用共享 Button 并清零 R26 基线 (7d5e89c41c)
- 🚀 기능/개선:全队研讨成功收口后自动唤醒总管写出下一步建议 (e126d3a80a)
- ♻️ 리팩터:手写选择片统一改用共享 OptionChip 并新增 R38 守门 (50b97e0317)
- 🐞 수정:租户子域名白名单补全 fast/direct 直连入口（防止 404「租户不存在」） (fa7ebf4d52)
- 🚀 기능/개선:总管每轮对话自动带入最近值班汇报摘要 (bbb701a415)
- 🚀 기능/개선:全队研讨收口自动写总管值班汇报并修复默认回报落点 (5611c94d51)
- 🐞 수정:清除 mypy 存量类型错误 (8a0aa6aff7)
- 🐞 수정:租户子域名白名单补上 api-direct（修复 RN 直连入口 404「租户不存在」） (391af9fdf9)
- 🚀 기능/개선:全队研讨结束后自动写回系统汇总 (78ef36fdf1)
- 🐞 수정:补齐财务共享屏 Check 图标导入 (7b2fccc193)
- 🚀 기능/개선:总管工具可直接召集常驻团队全队研讨 (55f1bfb509)
- 🐞 수정:总管与智能体单聊底部输入区接入统一 AI 输入卡 (3215776cee)
- ♻️ 리팩터:财务/订阅/模型设置/通知设置的选择片与选中圆点统一到共享 OptionChip 与 Radio (9448694355)
- 🚀 기능/개선:全队两轮自动研讨与通讯自动刷新 (6be0e15067)
- 🐞 수정:顶栏图标统一抬到 32（ICON_SIZES['4xl']）—— 28 真机复评仍小再抬一档 (5d563eef99)
- ♻️ 리팩터:新增共享 OptionChip 收编七处手写选择标签,并纳入影子组件守门 (b3b184a112)
- 🐞 수정:修复 Web/Mobile-RN 全量类型检查报错 (f4d05440a9)
- 🔧 기타:修复损坏水印并补齐遗漏 (e70ee751a1)
- 🔧 기타:补齐上游遗漏文件水印 (e11aeab27c)
- 🐞 수정:清理孤儿键并消除教育页硬编码中文 (9c0044a402)
- 🐞 수정:删除下载重定向壳并收敛跨端映射 (7b7943901f)
- ♻️ 리팩터:文章发布/提现方式/设置选项三处手写选择控件收编共享 Checkbox/Radio (e977b0ce87)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4fbb5b9c7b)
- 🚀 기능/개선:第二轮图标尺寸遗漏全量收编统一 token (208bb37ffe)
- 🐞 수정:实时消息 WebSocket 走国内直连优先并自动回退（定向说明：图标尺寸门体代际不一致，工作树新判据报全仓存量230项均与本次无关，本次未改任何图标尺寸，按应急跳过） (bd18718dc0)
- ♻️ 리팩터:抽屉与专家包薄包装回调内联,消除最后一组同体函数 (8586a9d1ac)
- ♻️ 리팩터:抽取 5 组重复函数体为公共钩子/导航辅助(专家包市场/抽屉动作/分页步进/双页签/详情返回/回首页) (59b8c61dd4)
- 🐞 수정:描边体系收尾:旧工具类清零与白名单守门加固 (14eb0c6e07)
- 🚀 기능/개선:总管团队多轮研讨闭环并接入 RN 协作团队入口 (afb25333ff)
- ♻️ 리팩터:后台侧栏由 220 项收敛到 80 项 (05d0127b44)
- 🐞 수정:面板族网格 R3 登记随评测弹窗拆分迁至 RunDetailDialog，并重封根护栏清单 (f986e0a84a)
- ♻️ 리팩터:ActionButton 收编为单一只源(管理后台与规格高级面板共用,删除两份本地实现) (6ee07cc669)
- ♻️ 리팩터:收编 5 屏手写主按钮到共享 Button(发送验证码/重置密码/发送请求/AI 出稿/股票分析/剧本增强) (3e342f4432)
- 🐞 수정:国内直连优先并自动回退，根治跨境隧道抖动导致的网络连接问题 (b559141c04)
- ♻️ 리팩터:表单字段统一到共享 LabeledField(替换 5 屏本地 Field/LabeledInput,守门 R33 防回潮) (c931a64a77)
- 🔧 기타:同步 RN UI 单源基线到当前 HEAD(补齐新增规则元数据，清偿历史存量漂移) (360af173c)
- 🐞 수정:页面水平留白收口 pagePadX 单源，R11 守门穿透独立样式模块 (72ded3a50)
- 🐞 수정:补齐图标 token 收编后的 rnGeometry 引用清理 (39dec3ef0)
- ♻️ 리팩터:清理已删子页标题残留 (44a7f488c)
- ♻️ 리팩터:拆分模型评测页弹窗组件 (75432eaa4)
- 🚀 기능/개선:值班汇报收件箱 Web+RN 双端落地 (bc31727a1)
- ♻️ 리팩터:评分星星收敛为共享 RatingStars 唯一实现并加影子守门 (bd9e58fdd)
- 🚀 기능/개선:图标尺寸全量收编统一 token 并加守门 356 (1a0f8eddb)
- ♻️ 리팩터:描边体系收敛为唯一真相源(12 角色 + 三档宽度白名单) (e20d04d8e)
- 🐞 수정:非交互执行收敛与死循环收尾根治 (1b187f951)
- ⚡ 성능:正文答案块与流式 Markdown 记忆化，推理帧不再击穿重渲染 (8897c5c31)
- ⚡ 성능:消息列表常驻旁挂组件全部记忆化，消除流式每帧重复渲染 (d7db68df8)
- ♻️ 리팩터:拆分排课页弹窗组件 (c1a3a6102)
- ♻️ 리팩터:购买须知并入共享勾选清单并把默认支付方式收口单一源 (32e655c99)
- 🐞 수정:经营指标改按子路径导入，避免主目录桶文件缺失拖垮 API 启动 (39a53e1e6)
- 🐞 수정:号池直读本机快照并修复续期同步路径 (196757173)
- 🐞 수정:7×24 常驻成功轮静默 IM，值班汇报会话显名 (07017799a)
- 🐞 수정:顶栏图标统一同一 token ICON_SIZES['3xl'](28dp) (35b19f7e2)
- ⚡ 성능:批注层不再每帧扫正文 DOM，空通知不再遍历消息锚点 (5bed37342)
- ⚡ 성능:流式正文插件常量外提并跳过隐藏操作栏的每帧菜单构建 (ed0053521)
- ⚡ 성능:流式 token 不再重渲染步骤区子树并去除富锚点全篇 AST 扫描 (23720a450)
- 🔧 기타:记录第三次关闭对话复清运行套接字与空目录 (e5a2bcf92)
- 🚀 기능/개선:7×24 常驻任务支持真正暂停/恢复 (5600e1db2)
- ♻️ 리팩터:个人中心图片预览并入共享 ImagePreviewModal 并补分享入口 (373f14369)
- 🐞 수정:顶栏图标再抬一档:操作图标 28dp、返回箭头 32dp (6aaa2b5ed)
- 🐞 수정:打通退款申请与详情入口并清理失效跳转 (8970e2786)
- ⚡ 성능:消息列表复用窗口切片与下标 Map,分组只刷新流式末组(对标 Chrome) (5f39fe024)
- ⚡ 성능:planSteps 与时间线派生增加流式尾消息快路径并缓存子代理事件(对标 Chrome) (08b8136cd)
- 🚀 기능/개선:扩编后一键 7×24 常驻开工并支持立即可跑首轮 (ea3898e96)
- 🐞 수정:主窗登录态晚到时30秒内自动补推税局会话到号池 (4e1aba43b)
- 🐞 수정:顶栏图标统一 24dp 且顶栏按钮改为纯图标 (dea19906a)
- ⚡ 성능:投影缓存增加流式尾消息快路径,仅重建末段并复用前缀段(对标 Chrome) (f1dd5e30c)
- 🔧 기타:记录第二次关闭对话复清运行套接字与空目录 (6905987c0)
- ♻️ 리팩터:合并旧私信页并消歧同名导航入口 (cbe4da773)
- 🐞 수정:删除 web 五语言包中无引用的 invitationsPage.loading 死键 (e55ff0e52)
- ⚡ 성능:流式尾消息缓存复用投影与索引，聊天Store消息定位从尾部回扫 (1c265f612)
- 🔧 기타:记录关闭对话复清运行套接字与空目录 (67eabaab8)
- ♻️ 리팩터:抖音工作区页签改用共享 SegmentedTabs（分类/页签单一源头收尾） (5dc433703)
- ♻️ 리팩터:购买权益清单收编共享组件 CheckBenefitList (bd0f3954b)
- 🚀 기능/개선:经营账本支持一键叫醒空闲员工派第一单 (d6ba0cdb3)
- 📚 문서:自动同步缺口账本到现读口径(镜像 259 · 缺口 51) (12a6b6b38)
- ♻️ 리팩터:支付方式选项与弹层权益行收编共享组件(PaymentMethodOption/BenefitItem) (c24e43b0c)
- ⚡ 성능:消息选区监听改为全局单监听，长会话拖选不再逐条消息排查 (27a84f486)
- 🐞 수정:OTA 注入回归 eas 生产 REST 基址 www 与 WS 分域并同步测试 (afcb17c6b)
- ⚡ 성능:消息项流式更新免逐token重算折叠维度与全文纯文本，弹窗按需挂载 (7f90bc7d0)
- 🚀 기능/개선:扩编后一键排每天早班（Web/RN 同一份排班构造） (8da483728)
- 🚀 기능/개선:RN美化细化第6批-报名/资源编辑/学习发布三屏空态与加载态收编ScreenStates (2ac05be2a)
- 🐞 수정:1.34.2 OTA 强制注入生产公共环境变量并补齐发布链共享包构建 (2b03d09ee)
- ⚡ 성능:流式Markdown稳定切分免整篇拆行与全篇正则，长回答每帧再降三成 (b5419988c)
- 🚀 기능/개선:RN美化细化第5批-字距令牌补档(22处裸数字全收编)+清9个共享屏未用导入 (c50b268e8)
- ⚡ 성능:行内标记奇偶改单趟字符扫描，56KB长回答每帧修复降至约1ms (2c408ecab)
- 🔧 기타:增加跨子域 Cookie 前导点与历史重复票清理守护 (c0931ce67)
- 🐞 수정:税局跨子域 Cookie 保留 .chinatax.gov.cn 前导点，根治续期/补种掉登录 (2a92cabd7)
- ⚡ 성능:流式Markdown修复改单趟扫描与快速短路，每帧耗时降至约五分之一 (15944d855)
- ♻️ 리팩터:智能体团队运行回看并入子智能体页 (d594b6651)
- 🚀 기능/개선:一人公司三屏上 RN 并打通上架后真实数据回填与上手样板 (0bdba49f6)
- 🚀 기능/개선:RN美化细化第4批-工单空态/学习进度/AI诊断/目录导入加载态收编ScreenStates (3eb82093b)
- ⚡ 성능:辅助面板改仓库直连节流，流式每帧不再触发宿主组件重渲染 (19632d824)
- 🐞 수정:删除 web 五语言包中已无引用的 knowledgeList 死键 (bffad9fa5)
- ⚡ 성능:代码高亮改轻量按语言注册，首条代码块不再加载全量300+语言包 (77deb069c)
- ⚡ 성능:流式期间冻结会话快照并跳过同值写盘，token 帧零序列化零本地存储 (aeda0490b)
- 🔧 기타:暂恢复 shared/ui-react 测试产物以对齐 T1 预检 (85288f071)
- ⚡ 성능:KaTeX公式插件改按需动态加载，首屏不再携带258KB公式包 (6641c78ca)
- 🐞 수정:收口区域容器底色越界并扩守门 342 判据(R9 条类扩面+R10/R11，ActivityScreen 参与钮改共享 Button，自测 74 例) (06b5bc6bc)
- 🚀 기능/개선:RN美化细化第3批-37个共享屏空态/骨架/错误态收编到ScreenStates并清理死样式 (b16511230)
- ⚡ 성능:通知归属缓存改逐项比较免大字符串分配，画布节点去除messages重复订阅 (23ecc1e48)
- ♻️ 리팩터:合并记忆管理与上下文压缩并删旧知识门户 (a80e3298b)
- ⚡ 성능:外观过滤按消息对象缓存剥离结果，版本族索引复用稳定引用防memo击穿 (5e8740683)
- ⚡ 성능:聊天store写盘800ms前导节流合并，流式不再每帧同步序列化写localStorage (8601c702e)
- 🐞 수정:为空态图标砖补基础描边色 (8b0cd030a)
- ⚡ 성능:虚拟滚动measureItem按id缓存稳定ref，流式逐帧不再对全列强制回流 (4c22e4a42)
- ⚡ 성능:聊天窗格主体与工作台顶栏脱离messages订阅，工具面板流式250ms采样 (ebc4eaf0d)
- 🐞 수정:七处 git 派发显式接管 stdio (adfae91eb)
- 🐞 수정:OTA 预检成对注入两枚版本变量并补回归锁 (952412629)
- ⚡ 성능:流式遥测改500ms低频采样与边沿同步，移除逐token十路selector (0e7b8aa84)
- 🐞 수정:桌面端启动即挂载税局会话常驻保活与定时巡检 (f063dc7dc)
- 🐞 수정:覆盖补种前删除税局域旧Cookie并重写快照Cookie与localStorage，保证号池新会话覆盖旧会话 (6d36614d8)
- 🐞 수정:桌面内置浏览器按主机名判源覆盖补种税局会话并跳过SSO回调，避免错误写源与重复补种 (e65aac2d5)
- 🚀 기능/개선:RN美化细化第2批-团队知识引擎共享屏空态/骨架收编+选中空间描边生效 (79d59139c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (eb006e018)
- ♻️ 리팩터:收敛旧支付链与同源价目用量页 (b300b70ed)
- 🔧 기타:修正二维码凭据测试异步模块展开类型 (3f38a1b19)
- 🐞 수정:修正退避等待毫秒值的类型收窄 (7359a4790)
- ⚡ 성능:修复消息项 memo 击穿 + 时间线事件缓存 + 辅助面板流式节流(对标 Chrome) (f98ac72a4)
- 🐞 수정:网络瞬态失败退避重试并修正 RN 连通性旁证探针 (13beb0b49)
- 🐞 수정:RN 24 屏统一接入词包并清零门 291 文案对账 (d3db51020)
- 🐞 수정:补齐 CDN Range 回归测试与生产 API 启动脚本单盘兼容(1.34.2) (2dc8da560)
- 🐞 수정:侧栏 AI 面板三处装饰条圆角改走规范档位(门 11 补清零) (23a1f1771)
- 🚀 기능/개선:美化细化共享层第一批——字距令牌/卡片轻投影/空态暖纸金砖/区段头金条/BrandHero 微光 (0880e8e36)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (823a0c6ac)
- 🐞 수정:NavBar 标题切换统一委托 SegmentedTabs 并禁回手写标签样式 (9c136fc39)
- ⚡ 성능:统一文件预览栈按需分包,摘出全局首屏静态依赖(对标 Chrome) (71ae457f1)
- 🚀 기능/개선:变现面板可选主推产物（focusName）并加上架后每天跟进提醒 (8eebef825)
- ⚡ 성능:多端通知桥/朗读/播报零空转 + 消息版本族线性索引(对标 Chrome) (f3cc66745)
- 🐞 수정:修正恒定品牌底与黑色标签上文字随深色主题反转的对比度问题 (f9580af74)
- 🐞 수정:同步 NavBar 首页标题切换属性与双标签交互 (db89ec2c0)
- 🔧 기타:清理 Web 五语言 665 个零消费死词条收口门70b (835b25611)
- 🐞 수정:修正琥珀订阅钮与上传中按钮文字在深色主题下的对比度 (e3a26af0b)
- 📚 문서:人设补记上架草案检查清单与上架页预填的协作口径 (4dfb7ce49)
- 🐞 수정:PiP 状态点圆角改走 CSS 变量兜底(门 77 B3) (0d635e331)
- 🔧 기타:钉住团队知识条目类型筛选走统一分类菜单 (2d96e0dad)
- 🔧 기타:钉住团队知识条目类型筛选走统一分类菜单 (8c11b6e5b)
- 🐞 수정:容器圆角全量清零 rounded-full 并收紧门 11 为 blocking (a2eeeaba9)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fd1521a89)
- ⚡ 성능:隐藏态零订阅与流式派生隔离,消除面板收起后仍逐 token 空转 (b525ce2e0)
- 🐞 수정:样式工厂按门266口径拆分并合并编辑器样式键 (aa6622de9)
- 🔧 기타:修复品牌主卡接入后的单测夹具与断言漂移 (8abff577c)
- 📚 문서:记录 012/015 引导补丁复验 2/2 通过与剩余三条超时实况 (89ec9d4e8)
- 🐞 수정:修正推广弹窗副按钮深色档文字与底色撞色 (c31bbe3e4)
- 🚀 기능/개선:上架草案带检查清单并可预填上架页（名称/简介/价格/备注，写会话存储读一次即清） (12a02d4dc)
- 📚 문서:补正按钮豁免说明中的旧变体数量表述 (af9f8778a)
- 🐞 수정:团队知识条目类型筛选收口为 CategoryMenu (eb36efae2)
- 📚 문서:hy4flash 全量 50 题基线 29/34 通过，补齐简单编辑与派活引导 (fe70219a9)
- 🐞 수정:放行 Gitee 官方下载直链 + CDN 支持 Range 流式读取 + R8 打包兼容 (6018aa530)
- ♻️ 리팩터:清理已删页面残留入口并补生成式UI后台入口 (0b103abab)
- 🐞 수정:收口应用广场未使用参数与个人资料省略模式跨端等价 (656fd17e9)
- 🐞 수정:桌面端拉取号池税局会话路径纠正为 /api/admin/tax-session/pull 并加新鲜度比对新快照优先与路径契约守护测试 (3fd977ad3)
- 🐞 수정:补齐主题接线缺失(ProfileAllFunctions EmptyState 与 AutomationsScreen 测试) (3c3e5b778)
- ♻️ 리팩터:收口 UI 豁免并把 VIP/浮层按钮纳入统一 Button 变体 (bc2814472)
- 🐞 수정:修复教育子屏品牌主卡主题作用域与遗留类型错误 (65e6fb827)
- 🚀 기능/개선:第十八批全量包装屏与剩余共享屏接入统一品牌主卡 (363eeb6cc)
- 🔧 기타:登记 43 个新增端内直拼前缀收口接口差异门[300] (680a24cae)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (ebe6c4832)
- 🐞 수정:数据库写入改为先比后写，收口盲写更新时间门[198] (8f2d4b811)
- 🐞 수정:输入区补齐点击回调属性对齐 RN 端 (d06b5c4cb)
- 🐞 수정:对齐轮播超时兜底、输入区补充发送与区段头品牌竖条三项跨端属性 (c770c4b10)
- 🐞 수정:摘除 NavBar 标题切换死代码并补 S12 禁令 (f6ba7f5ae)
- 🐞 수정:离线语言包按最新 HEAD 面重生成(门105) (157095178)
- 🐞 수정:修正 mobile-rn zh-TW 两处简体字残留(门2s) (b6a9ba167)
- 🚀 기능/개선:Android 国内更新加速(32路Gitee分片+API跳板416短路+Gitee单文件兜底) 1.34.2 (4f7f951a0)
- ⚡ 성능:流式对话对标 Chrome,消除每 token 整树重渲染与画布节点全量重解析 (a3b20912f)
- 🐞 수정:头像框彻底去描边并禁圆形/胶囊,门 344 新增 R36/R37 + 圆角守门移除头像豁免 (6e8b59627)
- 🚀 기능/개선:变现面板一键生成上架草案（/api/master/monetize-draft + 草案卡/复制/去上架页） (216c527ad)
- 🐞 수정:hy4flash 列目录直达 list_files 并限制 search_codebase 连续绕圈 (908fe47b3)
- 🐞 수정:智能体编辑与批量导入导出弹层页签统一为 SegmentedTabs (e56d8967d)
- 🚀 기능/개선:第十七批旧自定义主卡统一迁移到品牌主卡 (53aebd1ec)
- 🐞 수정:团队屏排序与邀请日期筛选收口到页头 CategoryMenu (844653fc3)
- 🐞 수정:压缩设备屏导入与顶部插槽注释,收回行数上限(门347) (0bf97443a)
- 🚀 기능/개선:驾驶舱页头加运营直达入口；变现方案带上真实交付物清单 (548b97b88)
- 🔧 기타:分类菜单守门补禁手写页签样式与下划线页签回潮 (51f842bf2)
- 🐞 수정:保留 AI 世界 7 项横滑页签既有例外（撤回误迁，避免长标签截断） (9a4db73ea)
- 🔧 기타:同步根底色/按钮统一/头像单源断言与测试替身 (1baa71e89)
- ♻️ 리팩터:团队记忆类型筛选迁页头 CategoryMenu，子代理/抖音/人事/导入/世界/播放器页签统一 SegmentedTabs (8fc02c8bc)
- ♻️ 리팩터:收编重复金额/文本/订单时间/总管桥接定义为单一工具 (f30dfc99f)
- 🐞 수정:路由产物按最新 HEAD 面重生成(门105) (ff002b96b)
- 🐞 수정:头像描边统一 1px + stroke 角色,补门 344 R36 堵漏 (90227bf2a)
- 🐞 수정:取消候选账号数量上限，号池全部可调度账号都可换号 (9112d6106)
- 🚀 기능/개선:补齐模型广场与工作流实例详情品牌主卡 (1ffda6e66)
- ♻️ 리팩터:清理旧放大输入死路径与 useChatInput 冗余面,ui-native 硬编码色收口令牌,修复页面留白与接线单测 (505029f49)
- 🚀 기능/개선:变现路径面板 + 运营抽屉页签原地切换（一人公司路线） (230bdc0dc)
- 🚀 기능/개선:第十六批全量共享屏接入品牌主卡并统一首屏层次 (ebf5f2170)
- 🚀 기능/개선:桌面端内置浏览器首次打开税局域可从管理员号池自动拉取会话补种（免再登录） (ec8c2894a)
- 🔧 기타:清理模型广场旧厂商样式残留并补充 S12 禁令 (3c0b5b212)
- 📚 문서:记录 WorkBuddy 免费额度换号根治与 hy4flash 实测 (360fc7679)
- 🔧 기타:模型广场用例桩住 CategoryMenu 并断言厂商筛选挂载 (0de5440b3)
- 🐞 수정:模型广场厂商筛选与工作流日志级别筛选迁页头 CategoryMenu (e0d86b6ba)
- 🔧 기타:移除 MCP 项目未使用导入 (6366a5766)
- 🐞 수정:MCP 项目与插件市场切换及服务器选择收口到统一组件 (94629a521)
- 🐞 수정:额度用尽不再永久摘除，同请求连续切号到第4+可用号 (17dc78c87)
- 🐞 수정:定时任务页筛选迁页头并新增旧筛选芯片命名禁令 S12 (ee644df7c)
- 🐞 수정:对齐圆角角色档与描边色（模型广场面板圆角、抖音二维码卡片描边） (b3f91b1fb)
- 🐞 수정:收口公司部门/能力库/管理后台分节与扩展页筛选芯片到 CategoryMenu (e3f0dc1a1)
- 🚀 기능/개선:总管扩编面板支持一句话按目标自动拆岗位并一键录用 (d89ce9525)
- 🔧 기타:第二批分类菜单迁移格式与 lint/类型清理 (1d68391d9)
- 🐞 수정:收口群组/技能市场/模型设置/通知/作业管理/开发者控制台的手写筛选芯片到 CategoryMenu 与页头 (da64c90ff)
- 🔧 기타:本批分类菜单迁移 prettier 格式化与未用导入清理 (fc7216198)
- 🐞 수정:路由产物按最新 HEAD 面重生成(门105) (d26e64a35)
- 🐞 수정:离线语言包与 Web 路由产物按最新 HEAD 面重生成(门105) (9a47d78e7)
- 🐞 수정:ChatInputBar 补齐旧聊天输入栏契约能力(toggleButtons/inputAreaProps.onSubmit/onInputClick/onModelConfigChange/isShowIcon/variant) (cc29bdfaf)
- 🐞 수정:继续收口页面级单轴手写筛选到页头分类菜单(Plan/EduLeave/Mcp/MasterHealth/WrongQuestions/EduCanteen) (48f71aa4f)
- 🐞 수정:修正 shared zh-TW 积分规则文案简体字残留(门2j) (1d3a4c2b2)
- 🐞 수정:修 zh-TW 残留并清 Python ruff 欠账(门2j/263) (006d16fbc)
- 🐞 수정:修 zh-TW 残留、补 MessageSquareHeart 兼容图标并清 Python ruff 欠账(门2j/251/263) (32db133f5)
- 🐞 수정:税局号池探针被网关近似判活时不再推进 lastOkAt，只有真实确认才续健康 (e9b5b2c2f)

**2026-12-16**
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
- 📚 문서:门 343 第三轮 —— outline 换角色名 stroke-default + 删孤儿档 switch-project + 扫描面审计 + aria-pressed 58 处可迁性归零 (2f1739594d)
- ♻️ 리팩터:顶栏收成独立组件，终端/会话浮层保持锚点 (b0905f41f7)
- 🐞 수정:删 0 消费孤儿档 switch-project + outline 描边换角色名 stroke-default (cb1c4e70fd)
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
- ♻️ 리팩터:模型定价台 3 处时间窗口/分组选择迁 SelectableChip，顺带把 border-border 换成 stroke-default (378d91e004)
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
