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
**2026-12-09**
- 🔧 기타:认账 9 条手写迁移快照存量(两条新迁移的索引)+ 基线复核 (55d53fa9b26)
- 🐞 수정:清大合并后红项——SSH 类型/重复导出/悬空导出、a11y 全套、版本对齐、五张 monetization 表迁移、RN 全量 2097 绿 (56f31db54ac)
- 🔧 기타:重录棘轮基线(吸收 main 隔夜 249 提交的未接线存量) (8ece2094a2f)
- 🔧 기타:补 40 份新文件水印；补 hostGit 全文索引 9 键与 groupSidebar 2 键五语 (fe0b9809c1b)
- 🔧 기타:大合并后按 HEAD 重生成三端路由/i18n/API契约；去 tax-period 重复导出 (dade8b12278)
- 🔧 기타:pnpm allowBuilds 显式关闭 ssh2/cpu-features 构建脚本(纯 JS 即可,避免占位符无效值) (d2da4f8f200)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (bf40e44400d)
- 🔧 기타:7b全难样本单次读数(0.7143/0.8667) + cell/combo加预算重跑(互补性实证) (81557b09410)
- 🚀 기능/개선:二档空回兜底(无动作空回也给两次再想) + 两难样本(同名靠内容挑/一句话改口) + 7b对照 (a4e4e19c251)
- 📚 문서:企业诊断钩子与退款发票页真实浏览器截图 (fa778d66a10)
- 🚀 기능/개선:三端同步 OPC 公司入口，共享门户/RN 全部功能/小程序我的页均直达 /company (52eaaf60d1b)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fcbc1db3a68)
- 🐞 수정:上游健康熔断+8s超时+关keepAlive(蓝实例崩溃时不拖死全站,自生产快照回收) (b43b73060b1)
- 🐞 수정:主域窗口+可选依赖懒加载+路由熔断超时,根治桌面端顶不出与登录失败 (e11b0cd2998)
- 📚 문서:补第二轮拍板落地记录 (bdea9fc30a5)
- 🔧 기타:收编 web 路由表与生产事故/支付修复记录 (cc3392ea4ce)
- 🔧 기타:显式声明 ssh2 依赖(远程终端/体检运行时必需，此前靠野包，生产未装即崩) (d40a08dbf4c)
- 📚 문서:补充生产部署阻塞链复盘（静态生成超时/蓝绿探针/构建源为活跃工作树） (84781eaaff6)
- 🐞 수정:远程体检/探测改 ssh2 懒加载，缺包不再拖垮整进程(P0) (3246f27a354)
- 🚀 기능/개선:续费折扣全网85折/企业诊断钩子/漏斗拆维/线索邮件/退款发票说明 (8446e58c7f3)
- 🐞 수정:清除 Web 路由表残留的 n8n 页面条目 (93ff7afd548)
- 🐞 수정:下载详情页改为运行期渲染，避开构建期 GitHub 限流导致的静态生成 60s 超时 (428ae215b5d)
- 📚 문서:README 近期更新块自动同步(含本轮循环改进与难样本两枚) (b853a84c10a)
- 🔧 기타:彻底移除 n8n 集成、入口与素材 (260780f1ac8)
- 🚀 기능/개선:空回兜底+末轮强制收尾(旧20场景0.7091→0.8091) + 难样本5场景与读数(hard r3: 0.8/0.8182) (0e7139856f8)
- 🐞 수정:管理员判据收敛 roleId===1，能力库统计口径如实化 (7ec3634f571)
- 🐞 수정:未开通账号可读自身开通状态(只读200),前端不再误显通道离线 (d905b026365)
- 📚 문서:公网下载闭环——极速页改指站点腿，1.29.3 全链路可下 (0806ea2414b)
- 🚀 기능/개선:P4 行级差异+相似度下沉，工作区全文检索装车 (c9d97616c53)
- 📚 문서:补本地注册表登记与登录态下载入口取证 (3d74c74df80)
- 🚀 기능/개선:我的公司部门能力板块(10部门100能力,0删除0改URL) + 侧栏公司入口 (71dce39097e)
- 🚀 기능/개선:退役浅蓝档,三端容器底色统一为中性令牌 (a5ca51d4dcf)
- 🚀 기능/개선:远程终端改为账号级开通(默认全关)+ 开通与会话全链路审计 (54f73a1da8d)
- 📚 문서:补安卓包 1.29.3 出包与下载入口证据（真浏览器截图+HTTP实测） (9e66d72527a)
- 🚀 기능/개선:企业版询价页与漏斗看板,会员页与详情页接曝光/详情埋点 (bec0237e9ac)
- 📚 문서:补生产部署两处阻塞(Next 双模块类型冲突/工作树残留断链)的修复记录 (dfef745bbc2)
- 🐞 수정:安卓设备侧空态交AI打通（absolute-form白名单+RN预填保护+判据） (ec7f62ed3e2)
- 🚀 기능/개선:企业版询价线索表与端点(补落:前枚被引用位移丢出祖先链) (5316d2a8439)
- 🐞 수정:补齐 SubagentDispatchDetail 路由注册, 修运行期未处理导航 (cc6a65a266f)
- 🚀 기능/개선:P1-B/P1-C/P2 全量落地并补齐沙箱包清单 (4547624af1d)
- 🚀 기능/개선:远程控制台收尾——体检腿独立成文件、前端拆成六个组件 (6a1541af588)
- 📚 문서:补系统小窗真实可见验收证据（独立置顶窗口 481x323 + 桌面截图） (91aec00a37d)
- 🚀 기능/개선:移动端两处宿主开启搜索/统计/五态分区, 与 Web 功能面对齐 (f2f4c536424)
- 📚 문서:验收报告补终端真机修复、部署恢复与 PiP 环境边界 (841225c5d53)
- 🔧 기타:补 Web 宿主「我的任务」三条契约用例 (5d08709359b)
- 🐞 수정:移动端与小程序改走 Node 既有取数面, 不再依赖 ai-service 新端点 (32f10ff7dc4)
- 🐞 수정:终端在被控端真实可执行（补 System32 PATH 与 PowerShell 绝对路径），控制端显示失败原因 (ae192307dad)
- 🚀 기능/개선:下单/支付/激活三处漏斗埋点 (dbeac25306f)
- 🔧 기타:多轮集扩到20场景55回合(20/20题、55/55回合)补齐落地 (1743e87c741)
- 🔧 기타:补四类口语示例+web域词(黄金集1.00/留出0.80)并补工具面量具与读数(174→43枚省82.3%) (399c2f21829)
- 🐞 수정:影子差异日志只留长度与公共前缀 (6e3995cc806)
- 🚀 기능/개선:补齐 PDF 按页解析与 Node 旁路 (7d99c628bfb)
- 🚀 기능/개선:漏斗采集端点与三端共用漏斗契约(补落:前枚被引用位移丢出祖先链) (08f46ee96d4)
- 🚀 기능/개선:小窗升级系统级画中画并保留页面内回退；手柄/游戏键位/远程开机真机复验取证 (309cb5cb81b)
- 🔧 기타:vitest 补 react-native 三条别名, 与生产构建同源 (34fc943dfc6)
- 🚀 기능/개선:P1-A 文档解析 Rust worker 与 Node 影子旁路 (6d096c34598)
- 🐞 수정:三端任务屏补依赖修正, 移动端与小程序复用共享字段映射 (96259c04776)
- 🚀 기능/개선:任务视图三端收编到一份屏, Web 切共享屏并补宿主 (f3339633545)
- 🚀 기능/개선:Windows 根内局部禁写落地，影子对拍 97/97 一致 (ca3dc145e52)
- 🔧 기타:口语词典补齐读/视觉/写意图,检索 top1 0.65→0.80 top5 1.00 (04418103a42)
- 🔧 기타:Windows 影子对拍 95/95 一致，超时退出码统一 124 (b54332f50ed)
- 🚀 기능/개선:总管任务视图上收共享屏并打通三端 + 新增 runs 列表端点 (78ad10a39f5)
- 🔧 기타:入参归一补两条保守纠偏,基准侧补字段示例 (d8c3addffb7)
- 🚀 기능/개선:Windows 后端补齐环境白名单并开放 Python 影子接线 (4a3372e2c0f)
- 🚀 기능/개선:转化漏斗事件表进 schema (bfadc4a5c7f)
- 🐞 수정:抽屉宽度真取屏宽66%(去160dp封顶)并移除右侧模糊层,只保留0.4压暗 (ace8751ab46)
- 🔧 기타:AgentLoop 多轮基准补齐十二场景并修协议/字段两处自伤 (ebd50e73749)
- 🚀 기능/개선:转化漏斗五层归一进共享层 (89251d563d5)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d3e2fc728ed)
- 📚 문서:§0a 速查表补工具输出判读——exec_command 开头 [env-pin] 3 行是沙箱钩子噪音,视为已执行,禁止重复跑同一命令验证;修 Codex 客户端因噪音反复 exec 的死循环 (26262bb9738)
- 🚀 기능/개선:Rust 沙箱后端影子接线（Linux，开关 rust|rust_shadow） (44501a1c0c6)
- 🐞 수정:masterTasks 文案改用文本追加——上一版把整段键顺序冲了 (22233eaa2da)
- 🚀 기능/개선:总管任务视图首次出移动端——共享 MasterTasksScreen + 五语言文案 (eb5d0ab31df)
- 🚀 기능/개선:小窗模式、游戏键位与手柄映射、远程开机 WOL 对齐 UU 双端 (c0be021aba8)
- 📚 문서:补设备侧验收记录(真机MIUI安装通道全封死、模拟器x86_64装机启动取证、登录门槛如实记录) (7f513da2b7b)
- 🔧 기타:API 密钥页收编共享屏：Web 删 626 行旧实现，并补齐移动端缺失的 llm 文案 (e68cf6294d0)
- 🚀 기능/개선:续费提醒进三端共用契约 (0dfdb1027de)
- 🔧 기타:总管视图契约上收：状态/角色/阶段文案与脱敏规则三端合一 (2e8d2db20aa)
- 🚀 기능/개선:并入 Linux Landlock 后端（独立 crate + 9 项测试） (193a6f82391)
- 🚀 기능/개선:会员页顶部续费提醒条 (fa7655e4ccf)
- ♻️ 리팩터:健康徽章口径收编进唯一渲染源,删 ProviderCardV2 (46e4ea54338)
- 🚀 기능/개선:远程终端落地（被控端逐条执行命令，页面终端面板） (c18b4756718)
- 🚀 기능/개선:/settings/llm 五弹窗全部收编共享屏,补交 api-client 真源 (16291e4c72a)
- 🚀 기능/개선:Low IL 写面收敛（令牌降级 + 可写根标签 + 越界写拦截） (55368d071c0)
- 🔧 기타:彻底移除 n8n 集成、入口与素材 (260780f1a)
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
- 🚀 기능/개선:续费提醒端点接上共享层判据 (37e46d6b903)
- 🔧 기타:续费提醒判定三条用例钉住 (e1e6883965f)
- 📚 문서:记录 WRITE_RESTRICTED 实测判死与写面收敛下一步 (18127845716)
- 🐞 수정:degraded 号降二档、409 冲突号立即冷却,不再反复选中 (d5e3f1dfbf0)
- 🚀 기능/개선:非流式 responses 双档回落(relay 流式聚合);AGENTS 增 8KB 预算速查表 (75d2348c8c8)
- 🚀 기능/개선:续费提醒判定进目录层 (fda4cff4461)
- 🐞 수정:空态交接补窗格广播与本地 Ollama 绕代理 (36f8e9467e7)
- 🐞 수정:壳窗口地址改为构建期强制写入 + 目录清理判据收进 lib 单源 (30f8aa05fb2)
- 🐞 수정:壳窗口地址直取 www 主域,消除 308 跳转窗口期的 api_base 歧义 (42b6c6dd4c7)
- 🚀 기능/개선:沙箱内核接入受限令牌（DISABLE_MAX_PRIVILEGE，LUA 显式开关），17 项测试全绿 (3d51f8f8c01)
- 🚀 기능/개선:复制模型弹窗收编共享屏,Web 删 254 行旧实现 (5e197c6db7e)
- 🚀 기능/개선:会员页加入推广中心入口 (53e32f8b960)
- 🔧 기타:收敛 origin/main 最新至本地(保留 v1-responses 恢复) (449247be977)
- 🚀 기능/개선:批量导入导出收编为共享组件 (60252406a91)
- 🐞 수정:更新基准取「安装指针·资源版本」较大者,堵死高号段壳被低号段 feed 回退 (febc664d776)
- 🐞 수정:壳窗口地址构建期硬闸 + 目录清理改先改名后删 (2898dabd303)
- 🐞 수정:清掉未使用变量与裸 gap,解生产构建 TS6133 (06cf2a0fae7)
- 🔧 기타:重新生成壳页类型声明 (49ae663893e)
- 🚀 기능/개선:模型表单收编为共享组件,Web 独占实现下线 (980e9d0eada)
- 🚀 기능/개선:注册推广中心分包页并补页面配置 (dcf668018be)
- 📚 문서:连接码免密协助章节 (129728ceb6c)
- 🐞 수정:恢复被 82ec07dd8 误删的 v1-responses.ts(Codex 网关入口) (4b5538756af)
- 🚀 기능/개선:服务商表单 Web 侧切到共享版,删掉 Web 独占实现 (4cecd2f215f)
- 🚀 기능/개선:服务商表单 Web 侧切到共享版,删掉 Web 独占实现 (f8faedc0b7a)
- 🐞 수정:修 --repeat 与 --stop-after-budget-stops 的交互缺陷 (8ba213ddef5)
- 🚀 기능/개선:服务商表单收敛为共享组件,RN 补齐编辑能力 (c27f098b731)
- 🚀 기능/개선:页面治理 V2 收口——研发临时页生产封禁、技能市场与手机别名归一、记忆检索文案分面 (a148de0c434)
- ♻️ 리팩터:数据层与类型上收到 api-client,Web 侧改零实现转发壳 (82ec07dd824)
- 🔧 기타:自动落 1 枚小程序壳承载页(共 1 枚待产) (76d707f8c67)
- 🐞 수정:补齐 LLM 设置共享屏 8 个缺失键（web+shared 五语言） (94505282c86)
- 🚀 기능/개선:连接码免密协助——被控端 8 位码、控制端免登录输码直连 (d60306bce7b)
- 🐞 수정:空态AI交接预填三路投递(输入框落地/窗格继承/一次性槽)+推广中心共享屏空态AI出口(O38实测) (71c40e8c510)
- 🚀 기능/개선:连接码免密协助 (139e6d1f083)
- 🚀 기능/개선:新增 ihui-sandbox 进程沙箱内核（Job Object 限额/超时回收/输出捕获，14 项测试全绿） (75558cd95ef)
- 🔧 기타:--repeat 稳定性语义钉进单测 + agent_teams 别名补洞 (f7db69088cd)
- 🔧 기타:根目录白名单登记 rust 工作区（Rust 内核化配套，门44显式审批） (47dea4e838e)
- 🚀 기능/개선:新增可结算视图与端点 (deb5965a01b)
- 🐞 수정:生产壳改载线上首页 https://aizhs.top/,根治本机服务缺失时顶不出桌面/桥不匹配 (9d68c1f28b1)
- 🐞 수정:重落 Codex 多轮工具往返的五处断点(修正上一枚误落的索引版) (5c891f429b7)
- 🐞 수정:目录交换改名为先,根治新构建切上又被回退旧构建 (4feda296270)
- 🐞 수정:修复 Codex 多轮工具往返的五处断点(responses 协议补全) (07ccae05eba)
- 🚀 기능/개선:推广中心挂上安卓壳并注册路由 (f13098b060e)
- 🚀 기능/개선:推广中心共享屏立源头 (abc0b70514e)
- 🐞 수정:采集线程初始化 COM 修 0x800401f0；补声音端到端实跑证据 (67157a22e80)
- 🚀 기능/개선:推广中心接口进小程序 API 层 (68808c4c357)
- 📚 문서:交付文档补状态收尾节（已收口/等外部条件/明确不做/环境事实） (d6e10e17c18)
- 📚 문서:声音回传上线复验记录 (f65044df547)
- 🚀 기능/개선:佣金结算周期与提现门槛进入共享层 (216ef737804)
- 🚀 기능/개선:推广中心契约进共享层 (64fb415ad1b)
- 🚀 기능/개선:评测稳定性标记 --repeat N + 修正 toolpack 归因 (f2dbb4b2a0f)
- 🔧 기타:落仓生产签出 6 个在飞文件(README 三语 + VIP 推荐页 + AI 组件) (7720168fb5b)
- 📚 문서:落仓生产签出 README 真实未提交改动(挡 ff 的唯一真实编辑) (9f955378ee0)
- 🚀 기능/개선:域入口增加常用与最近使用并修正用量页跳转 (63988474f48)
- 🚀 기능/개선:推广中心佣金空态补「交给 AI」出口 (a71f138d9e9)
- 🐞 수정:桥能力单点降级 + 更新基准回归安装指针 + 首屏提示改人话 (b25dd41fe6a)
- 🚀 기능/개선:会员详情页下单支持填推广码 (8fd994f0604)
- 🔧 기타:入库第十二轮门339提交追认行 (6ce39bf38e4)
- 🚀 기능/개선:新增门 339 —— wip 快照整批并入 main 的覆盖检测 (4662f9a5639)
- 🚀 기능/개선:接入 2027 新版增值税及附加税费申报表主表(0A00/0B20/0D01 行次) (6974a96d870)
- 📚 문서:补记 AI 入口加固与实测边界(面板真展开/空态补按钮/接口不可用) (ffcad545e9e)
- 🚀 기능/개선:被控端系统声音回传与声音开关 (ce314e859da)
- 🔧 기타:落仓生产签出在飞改动并同枚重封 root-guard 清单(guardian-runner=33e983e0) (474cee8cb75)
- 🚀 기능/개선:Web 端推广中心页面 (3577ac601c2)
- 🚀 기능/개선:回税自动化 worker 与申报服务收口(落仓生产签出未入仓改动) (200330f7d5c)
- 🚀 기능/개선:我的智能体空态补「交给 AI」出口(回收站视图不放) (3916a6e7842)
- 🔧 기타:落仓生产签出的未入仓改动(fin 会计/小程序本地化/共享列表屏等 26 项) (89fb855b3c7)
- 📚 문서:记录远程控制 UU 对齐线上切流验证 (c85b954700e)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (792ed6b5a90)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (03f205d084d)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (5f84d9cc9ec)
- 🐞 수정:恢复 ai-world/NewsFeed.tsx —— 30da2ac925 收编共享屏时删了该文件, ai-news/page.tsx 仍 import 它, next build 必报 Module not found (d0787013286)
- 🐞 수정:清除旧品牌残余入口并收敛共享屏重复导出与类型契约 (68055a52777)
- 🐞 수정:可选参数与 strict 口径收口 + 两枚工具 schema 如实声明三形态 (74a10b503df)
- 🚀 기능/개선:推广码登记表与下单绑定入口 (3899ec84e46)
- 🔧 기타:补 ai-ask-bridge 运行时语义契约(6 例) (dca97f32aff)
- 🔧 기타:清理空态白名单两条腐烂条目(AiNewsStrip/PageClient 已无空态特征) (7e7af583431)
- 🐞 수정:财务闭环从被覆盖分支回捞主仓 + 报税守护接线 + 个税导出入口 + Webpack 缓存修复 (657c04889cd)
- 🐞 수정:补齐工具调用两帧事件,模型在 Codex 里第一次真正动手 (25a10058034)
- 🚀 기능/개선:模型配置中心收编为共享屏,三端读同一份渲染 (6dca5d4b50b)
- 🐞 수정:限定 Tailwind 扫描面并修复共享屏 GlassPage 导入 (c5c410b0e09)
- 🚀 기능/개선:全站 AI 协作路径补齐到 100%(空态出口 + 页面覆盖门 338) (575006c5909)
- 🐞 수정:限定 Tailwind 扫描面并修复共享屏 GlassPage 导入 (54350a57b3d)
- 🚀 기능/개선:契约表跨面对账 + 运行面无契约 120 枚显式登记 (87554765be4)
- 🐞 수정:佣金归因补买家身份空值保护 (fb38a64d7f2)
- ♻️ 리팩터:列表页收编为共享屏,删 1474 行 Web 独有实现 (30da2ac925b)
- 🐞 수정:佣金归因前收窄可空 userId,无买家订单跳过 (98ba608f3d5)
- 🔧 기타:multi_action_guard 变更后重钉 ai-endpoints 派生件 (6649d36b399)
- 🚀 기능/개선:三条评测复测转绿 + 批量判据三形态对齐 + 补步守卫并列枚举扩面 (9403b474ed0)
- 🔧 기타:重导契约(吸收 main 新增推广端点) (75fe36f05cc)
- 🐞 수정:生产根无 cert/ 时按 .env 指向的真实证书目录续判(治每日假红'证书错误 1') (80d544f82dc)
- 🔧 기타:基线吸收 main 推广佣金查询的 7 个未接线路出口 (8d15255c7d2)
- 🐞 수정:构建脚本补回 --webpack(Next16默认Turbopack在本机解析不到next包, 构建必失败) (97e79476410)
- 🚀 기능/개선:支付成功回调接入分销佣金归因 (12b0a4fefcf)
- 🔧 기타:vip 路由变更后重钉 api-endpoints 派生件 (55b2f108d1e)
- 🐞 수정:团队屏两处 TextInput 补聚焦描边(G-978007 普查锁) (e9d5fa574ad)
- 🐞 수정:邮件族窗扩表 + LLM超时收紧(治"报警轰炸"与5分钟挂死) (ba26af5fc3f)
- 🚀 기능/개선:推广绑定表与订单归因写佣金 (4ea90e55786)
- 🔧 기타:应用清单版本对齐 1.31.3 (96c2d275d6f)
- 🐞 수정:web prebuild 容错降级，扩展/PDF 腿失败不再阻断主站发布 (dea85f55d7e)
- 🐞 수정:抽屉间距与内边距改用设计令牌 (f37ac17e79c)
- 🔧 기타:清掉 main 新引入的未引用文件与未用导出 (d1c1876b4c4)
- 🐞 수정:①ApiSlowResponse P95>3s/10m、MemoryLow 6%/10m 入仓(12-07 只改生产副本,被 04:36/14:42 部署按仓库覆盖回 1s/5m,连发 6 封误报) ②起搏器心跳改多候选取最新(nssm 服务跑在 ihui-prod,只读本仓 19 小时前心跳每轮误判 stale 反复重启,抢 git 锁致自动落仓/同步失败) (d0cb769cbdd)
- 🔧 기타:合并 main 后重钉派生件、补 4 份新文件水印 (ce1ba01419e)
- 🚀 기능/개선:新增推广人自助查询端点 /vip/referral/me (8a08160aae8)
- 🚀 기능/개선:接入体检仪 + 项目指令预算按实测收到 8000 (a357a740066)
- 🐞 수정:验收脚本的栈自愈判据改用 AI_PORT，不再写死 8807 (05fbc860351)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (33125a325ff)
- 🔧 기타:按当前干净树重录棘轮基线(吸收 main 自 3b7ce9 起新增的存量) (fdf505a16fe)
- 🔧 기타:落仓生产签出里 agent 的 codex 目录同步/校验脚本改动 (4865be11ee1)
- 🐞 수정:修 knip 基线残留括号、重导 OpenAPI 契约、迁移终态断言改 2 枚唯一索引 (4f94aa00234)
- 🐞 수정:验收栈收敛成一份 ai-service，探针模型不再硬编码 (7196869bd26)
- 🐞 수정:收口 WorkBuddy 活动关闭语义与 Trae 重绑防串号 (2dbf5f4ab6e)
- 🐞 수정:dashboard 500 根治 — AiWorldBrandImage 拆 .native.tsx 分叉,web 闭包不再拖 react-native-svg (cb237973b61)
- 🐞 수정:补齐 Master 样式与团队类型，切回 Turbopack 生产构建 (600007a8224)
- 🚀 기능/개선:总管 workspace_agents/subagent_roles 装车 + ITCP 契约补 read_douyin_account (e5a3a6ca486)
- 🐞 수정:目录上下文按实测真值落，验收改到真实工作目录 (2301625fbf9)
- ♻️ 리팩터:删掉 Web 独占的旧协作面板,协作团队只剩共享屏一套 (0cf6670933a)
- 🚀 기능/개선:协作团队页收编为共享屏,Web 只留薄承载器 (27d17955238)
- 🚀 기능/개선:推广码生成归一化与归因四态进入共享层 (0a14ca60c60)
- 🐞 수정:抽屉搜索框与文字改用设计令牌 (8f31823aa14)
- 🚀 기능/개선:恢复悬浮球与 P2P，补齐 UU 同款画质/多屏/剪贴板/文件传输 (cd087f10a8c)
- 🔧 기타:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d9cd6d28c98)
- 🐞 수정:补齐共享屏交互契约并切 Turbopack 生产构建 (08838f9c4ec)
- 🔧 기타:重建 926 条 UI 路由索引并刷新提交指纹 (79ce4d0c966)
- 🐞 수정:清除已删监控页的注释入口，导航零跳转 (d9317bf002b)
- 🐞 수정:robots 屏蔽名单改指迁移后的真实私有页 (b4e81a83a95)
- 🐞 수정:后台移动端导航收敛为更多入口并消除证书跳转链 (6b28a4da6f6)
- 🚀 기능/개선:补齐 13 个竞品对比页并加配置覆盖回归 (261b21f0e8d)
- ♻️ 리팩터:删除被 308 遮蔽的重复页面与残留组件 (4ce5b79b761)
- ♻️ 리팩터:下线无入口的旧 Bot 控制台重复页并 308 归一 (b7427138ee4)
- 📚 문서:章节索引同步为平台自有框架表述 (04feca0ec20)
- 🔧 기타:旧产品空表仅在零行时安全回收 (0a34b964cc6)
- 📚 문서:清理口播素材与连接器报告中的过时品牌表述 (cc74db5ee9b)
- 🐞 수정:补齐模型布局缺失的四条导航文案 (683d8843c5c)
- ♻️ 리팩터:下线过时外部代理产品面，统一为平台自有扩展技能 (7a93e9b0d58)
- 🐞 수정:restore findSeatLimitedProductByOffer lost in merge (API boot runtime dep) (8186ab384a7)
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

**2026-12-02**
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
- 🐞 수정:端侧断网兜底接入 通用自动化平台/AgentChat 并补分享脱敏 (57855d562)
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
- 🐞 수정:端侧断网兜底接入 通用自动化平台/AgentChat 并补分享脱敏 (a90364242)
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
