# Deployment Infrastructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Vercel 공개 BYOK 배포에 필요한 최소 인프라(.gitignore, vercel.json, .env.example)와 코드 정리(env fallback 제거, localStorage 영속화, 보안 안내, devDeps 정리, SEO/favicon)를 적용한다.

**Architecture:** SPA(Vite + React 19) → Vercel 정적 호스팅. 사용자 브라우저에서 Gemini API 직접 호출(BYOK). 운영자 서버/프록시/환경변수 키 전혀 없음. localStorage 키는 `gemini_api_key`.

**Tech Stack:** Vite 7, React 19, TypeScript 5.8, TailwindCSS(CDN, 차후 작업에서 정식화), @google/genai 1.x, lucide-react.

**Spec:** `docs/superpowers/specs/2026-05-08-deployment-infrastructure-design.md`

**Working dir:** `C:\Temp\Playground\detailpage-auto` (Windows, PowerShell)

---

## File Structure

```
.gitignore                                 NEW  - 의존성/빌드/환경변수/IDE 산출물 제외
vercel.json                                NEW  - SPA rewrite + 캐시 헤더
.env.example                               NEW  - BYOK 안내 (env 키 미사용)
docs/superpowers/specs/...                 (이미 작성됨)
docs/superpowers/plans/...                 (이 파일)
src/services/geminiService.ts              MOD  - getApiKey() env fallback 제거
src/App.tsx                                MOD  - localStorage 영속화 (lazy init + effect)
src/components/ApiKeyBar.tsx               MOD  - BYOK 보안 안내 문구 추가
package.json                               MOD  - vite/typescript/@vitejs/plugin-react → devDependencies
index.html                                 MOD  - meta description + 인라인 SVG favicon
```

각 파일은 단일 책임: 보안 경계(ApiKeyBar 안내), 영속화(App.tsx state), API 호출(geminiService) 분리 유지.

---

## Task 1: Add `.gitignore`

가장 시급. 현재 `node_modules/`, `dist/`, `.npm-cache/`가 추적 대상으로 노출된 상태.

**Files:**
- Create: `.gitignore`

- [ ] **Step 1: Create the file with full content**

Write `.gitignore`:

```gitignore
# Dependencies
node_modules/
.npm-cache/
.pnp
.pnp.js

# Build output
dist/
dist-ssr/
*.local

# TypeScript
*.tsbuildinfo

# Environment variables
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Vercel
.vercel/

# Editor / IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
```

- [ ] **Step 2: Verify untracked noise is now ignored**

Run: `git status --short`

Expected: 출력에 `node_modules/`, `dist/`, `.npm-cache/`, `tsconfig.tsbuildinfo`가 **나타나지 않아야** 한다. 새로 추가한 `.gitignore` 와 `package.json`, `package-lock.json`, `index.html`, `tsconfig.json`, `vite.config.ts`, `src/`만 untracked로 보여야 한다.

- [ ] **Step 3: Commit**

```bash
git add .gitignore
git commit -m "chore: add .gitignore for node_modules, dist, env files"
```

---

## Task 2: Add `vercel.json`

Vite SPA의 클라이언트 라우팅 fallback + 정적 자산 캐시.

**Files:**
- Create: `vercel.json`

- [ ] **Step 1: Create the file**

Write `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    }
  ]
}
```

- [ ] **Step 2: Validate JSON syntax**

Run: `node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8')); console.log('ok')"`

Expected: `ok`

- [ ] **Step 3: Commit**

```bash
git add vercel.json
git commit -m "chore: add vercel.json with SPA rewrite and asset caching"
```

---

## Task 3: Add `.env.example`

ENV 키가 필요 없음을 명시 — 향후 멀티프로바이더 작업 시 자리만 보존.

**Files:**
- Create: `.env.example`

- [ ] **Step 1: Create the file**

Write `.env.example`:

```
# This project uses BYOK (Bring Your Own Key).
# Users enter their own Gemini API key at runtime in the browser.
# No environment variables are required for production deployment.
#
# Reserved for future use (e.g., multi-provider support).
```

- [ ] **Step 2: Confirm `.env.example` is NOT ignored by .gitignore**

Run: `git check-ignore -v .env.example`

Expected: 종료 코드 1, 출력 없음 (`.env.example`은 패턴 `.env`/`.env.local`/`.env.*.local`에 매칭되지 않음). `.env`만 매칭되도록 .gitignore 작성됨.

- [ ] **Step 3: Commit**

```bash
git add .env.example
git commit -m "docs: add .env.example documenting BYOK model"
```

---

## Task 4: Remove env fallback from `geminiService.ts`

`VITE_*` 변수는 빌드 결과물에 인라인되므로 공개 BYOK에서 운영자 키 노출 위험 차단.

**Files:**
- Modify: `src/services/geminiService.ts:23-26`

- [ ] **Step 1: Edit `getApiKey`**

Replace exactly:

```ts
export function getApiKey(inputKey: string) {
  const envKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.API_KEY;
  return inputKey.trim() || envKey || '';
}
```

with:

```ts
export function getApiKey(inputKey: string) {
  return inputKey.trim();
}
```

- [ ] **Step 2: Build and confirm bundle does not reference env keys**

Run: `npm run build`

Expected: `dist/` 빌드 성공. TypeScript 에러 없음.

Run: `node -e "const fs=require('fs'),p=require('path');function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)])}const hits=walk('dist').filter(f=>/\.(html|js|css)$/.test(f)).filter(f=>/VITE_GEMINI_API_KEY|process\.env\.API_KEY|import\.meta\.env\.API_KEY/.test(fs.readFileSync(f,'utf8')));console.log(hits.length?'LEAK:'+hits.join(','):'clean')"`

Expected: `clean`

- [ ] **Step 3: Commit**

```bash
git add src/services/geminiService.ts
git commit -m "refactor(api): remove VITE_GEMINI_API_KEY fallback for BYOK security"
```

---

## Task 5: Add localStorage persistence in `App.tsx`

API 키를 새로고침 후에도 유지 (브라우저 단 BYOK).

**Files:**
- Modify: `src/App.tsx:1` (imports), `src/App.tsx:11` (state init), 새 effect 추가

- [ ] **Step 1: Update import line and state**

Replace exactly:

```tsx
import { useState } from 'react';
```

with:

```tsx
import { useEffect, useState } from 'react';
```

Then replace exactly:

```tsx
  const [tab, setTab] = useState<Tab>('detail');
  const [apiKey, setApiKey] = useState('');
```

with:

```tsx
  const [tab, setTab] = useState<Tab>('detail');
  const [apiKey, setApiKey] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return localStorage.getItem('gemini_api_key') ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (apiKey) localStorage.setItem('gemini_api_key', apiKey);
      else localStorage.removeItem('gemini_api_key');
    } catch {
      // localStorage may be disabled (private mode, quota); silently ignore
    }
  }, [apiKey]);
```

- [ ] **Step 2: Build to confirm types compile**

Run: `npm run build`

Expected: 빌드 성공, 에러 없음.

- [ ] **Step 3: Manual verification (optional but recommended)**

Run: `npm run preview`

Open http://localhost:4173 → API 키 칸에 임의 문자열 입력 → 새로고침. 입력값이 자동 복원되는지 확인. 입력 비우고 새로고침 → 빈 칸 유지.

DevTools → Application → Local Storage → `gemini_api_key` 키 확인.

Stop preview server (Ctrl+C).

- [ ] **Step 4: Commit**

```bash
git add src/App.tsx
git commit -m "feat(api-key): persist Gemini API key to localStorage"
```

---

## Task 6: Add BYOK security notice to `ApiKeyBar.tsx`

사용자가 보안 모델을 명확히 이해하도록 시각적 안내.

**Files:**
- Modify: `src/components/ApiKeyBar.tsx`

- [ ] **Step 1: Replace the entire component file**

Replace exactly:

```tsx
import { ExternalLink, KeyRound, ShieldCheck } from 'lucide-react';

interface ApiKeyBarProps {
  apiKey: string;
  onApiKeyChange: (value: string) => void;
}

export default function ApiKeyBar({ apiKey, onApiKeyChange }: ApiKeyBarProps) {
  return (
    <section className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <ShieldCheck className="h-4 w-4 text-sky-600" />
          <span>Gemini API 연결</span>
        </div>
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 lg:max-w-xl">
          <KeyRound className="h-4 w-4 shrink-0 text-slate-500" />
          <input
            value={apiKey}
            onChange={(event) => onApiKeyChange(event.target.value)}
            type="password"
            placeholder="Google AI Studio API Key 입력 또는 환경변수 사용"
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900"
          >
            API 키 발급 <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="https://ai.google.dev/gemini-api/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900"
          >
            Gemini 문서 <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
```

with:

```tsx
import { ExternalLink, Info, KeyRound, ShieldCheck } from 'lucide-react';

interface ApiKeyBarProps {
  apiKey: string;
  onApiKeyChange: (value: string) => void;
}

export default function ApiKeyBar({ apiKey, onApiKeyChange }: ApiKeyBarProps) {
  return (
    <section className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <ShieldCheck className="h-4 w-4 text-sky-600" />
          <span>Gemini API 연결</span>
        </div>
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 lg:max-w-xl">
          <KeyRound className="h-4 w-4 shrink-0 text-slate-500" />
          <input
            value={apiKey}
            onChange={(event) => onApiKeyChange(event.target.value)}
            type="password"
            placeholder="Google AI Studio API Key 입력"
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900"
          >
            API 키 발급 <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="https://ai.google.dev/gemini-api/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900"
          >
            Gemini 문서 <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl items-start gap-2 px-4 pb-3 text-xs text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <p>
          입력한 키는 본 브라우저(localStorage)에만 저장되며 Google API로 직접 전송됩니다. 운영자 서버를 경유하지 않습니다.
        </p>
      </div>
    </section>
  );
}
```

변경 핵심:
- `Info` 아이콘 import 추가
- placeholder에서 "또는 환경변수 사용" 문구 제거 (env fallback 삭제와 일관)
- 본문 하단에 BYOK 안내 문구 블록 신설

- [ ] **Step 2: Build to confirm types compile**

Run: `npm run build`

Expected: 빌드 성공.

- [ ] **Step 3: Commit**

```bash
git add src/components/ApiKeyBar.tsx
git commit -m "feat(ui): add BYOK security notice to ApiKeyBar"
```

---

## Task 7: Move build tools to `devDependencies`

`vite`, `typescript`, `@vitejs/plugin-react`는 런타임 코드에 포함되지 않음. devDeps로 정확히 분류.

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Replace `package.json` content**

Replace exactly:

```json
{
  "name": "ai-pink-sugars-builder",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc -b && vite build",
    "preview": "vite preview --host 0.0.0.0"
  },
  "dependencies": {
    "@google/genai": "^1.0.0",
    "@vitejs/plugin-react": "^5.0.0",
    "lucide-react": "^0.468.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "typescript": "^5.8.0",
    "vite": "^7.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.2.14",
    "@types/react-dom": "^19.2.3"
  }
}
```

with:

```json
{
  "name": "ai-pink-sugars-builder",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc -b && vite build",
    "preview": "vite preview --host 0.0.0.0"
  },
  "dependencies": {
    "@google/genai": "^1.0.0",
    "lucide-react": "^0.468.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.2.14",
    "@types/react-dom": "^19.2.3",
    "@vitejs/plugin-react": "^5.0.0",
    "typescript": "^5.8.0",
    "vite": "^7.0.0"
  }
}
```

- [ ] **Step 2: Reinstall to refresh `package-lock.json`**

Run: `npm install`

Expected: 성공. `package-lock.json` 갱신됨. 새 `node_modules/` 다운로드는 거의 없음(같은 버전).

- [ ] **Step 3: Confirm build still works**

Run: `npm run build`

Expected: TypeScript 컴파일 + Vite 빌드 모두 성공. `dist/index.html` 생성 확인.

Run (PowerShell): `Test-Path dist/index.html`

Expected: `True`

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore(deps): move vite/typescript/plugin-react to devDependencies"
```

---

## Task 8: Add SEO meta + favicon to `index.html`

**Files:**
- Modify: `index.html`

- [ ] **Step 1: Replace `<head>` section**

Replace exactly:

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AI Pink + Sugar's AI 상세페이지 및 썸네일 빌더</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
      tailwind.config = {
        theme: {
          extend: {
            fontFamily: {
              sans: ['Pretendard', 'Inter', 'system-ui', 'sans-serif'],
            },
            colors: {
              ink: '#182032',
            },
          },
        },
      };
    </script>
  </head>
```

with:

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="한국 이커머스 셀러를 위한 AI 기반 상세페이지 및 썸네일 자동 생성 도구. 상품 정보와 레퍼런스 이미지를 입력하면 판매 논리에 맞춘 9:16 통이미지와 1:1 썸네일을 생성합니다." />
    <meta name="theme-color" content="#0284c7" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="AI Pink + Sugar's AI 상세페이지 및 썸네일 빌더" />
    <meta property="og:description" content="AI로 한국 이커머스 상세페이지와 썸네일을 1분 만에 만듭니다." />
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230284c7' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z'/%3E%3C/svg%3E" />
    <title>AI Pink + Sugar's AI 상세페이지 및 썸네일 빌더</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
      tailwind.config = {
        theme: {
          extend: {
            fontFamily: {
              sans: ['Pretendard', 'Inter', 'system-ui', 'sans-serif'],
            },
            colors: {
              ink: '#182032',
            },
          },
        },
      };
    </script>
  </head>
```

추가된 항목: description, theme-color, og:type/title/description, 인라인 SVG favicon (Sparkles 아이콘 sky-600 색상).

- [ ] **Step 2: Build to confirm HTML still valid**

Run: `npm run build`

Expected: 빌드 성공. `dist/index.html`에 새 메타태그와 favicon `<link>` 포함됨.

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "chore(seo): add meta description, og tags, and inline SVG favicon"
```

---

## Task 9: Final integration verification

모든 변경이 통합 동작하는지 마지막 점검.

**Files:** (없음 — 검증만)

- [ ] **Step 1: Clean build**

Run (PowerShell): `Remove-Item -Recurse -Force dist -ErrorAction SilentlyContinue; npm run build`

Expected: 빌드 성공.

- [ ] **Step 2: Verify dist does not contain the removed env keys**

Run: `node -e "const fs=require('fs'),p=require('path');function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)])}const hits=walk('dist').filter(f=>/\.(html|js|css)$/.test(f)).filter(f=>/VITE_GEMINI_API_KEY/.test(fs.readFileSync(f,'utf8')));console.log(hits.length?'LEAK:'+hits.join(','):'clean')"`

Expected: `clean`

- [ ] **Step 3: Verify dist/index.html includes new metadata**

Run: `node -e "const html=require('fs').readFileSync('dist/index.html','utf8');console.log(['description','og:title','rel=\"icon\"'].every(s=>html.includes(s))?'meta-ok':'meta-missing')"`

Expected: `meta-ok`

- [ ] **Step 4: Test SPA fallback locally**

Run (background ok): `npm run preview`

Open http://localhost:4173/ → 페이지 로드 확인.
Open http://localhost:4173/some/random/path → `index.html`이 응답되며 React 앱이 마운트되어야 함 (404 아님).

DevTools → Application → Local Storage:
- 페이지에서 API 키 입력 → `gemini_api_key`에 저장 확인
- 새로고침 → 입력값 자동 복원
- 입력값 모두 삭제 → localStorage 키 제거 확인

ApiKeyBar 하단에 BYOK 안내 문구 가시 확인 ("입력한 키는 본 브라우저(localStorage)에만 저장되며…").

Stop preview server (Ctrl+C).

- [ ] **Step 5: Verify git status is clean**

Run: `git status --short`

Expected: 빈 출력. (또는 `package-lock.json` 1줄 수정만 — 이전 task에서 이미 커밋했어야 함)

- [ ] **Step 6: Verify .gitignore is effective**

Run: `git check-ignore node_modules dist .npm-cache .env`

Expected: 모두 출력됨 (= 무시 대상). `.env.example`은 `git check-ignore .env.example` 실행 시 종료 코드 1.

- [ ] **Step 7: Final spec checklist (manual)**

Spec `success criteria` 8개 항목을 다시 확인:
- [x] git status에 node_modules/dist/.npm-cache 노출 안 됨
- [x] npm run build 성공
- [x] dist에 VITE_GEMINI_API_KEY 검색 결과 없음
- [x] preview에서 SPA fallback 동작
- [x] 키 입력 → 새로고침 자동 복원
- [x] BYOK 보안 안내 문구 가시
- [ ] Vercel 배포 후 정상 동작 — **사용자가 별도 수행** (이 plan 범위 밖)
- [x] devDependencies 분류 정상화

- [ ] **Step 8: Commit summary tag (optional)**

전체 작업이 끝났다는 마커. 코드 변경 없이 빈 커밋이 부담스러우면 생략.

```bash
git tag -a deploy-infra-v1 -m "Deployment infrastructure ready (Task #1 complete)"
```

---

## Notes for the implementing agent

- **Windows/PowerShell**: 명령어 chaining은 `;` 또는 `if ($?) { ... }` 사용. `&&`는 PowerShell 5.1에서 안 됨. Bash 스타일 명령은 Bash tool 사용.
- **commit 메시지**: Co-Authored-By trailer는 본 plan에서는 생략 가능 (TDD 사이클 내 초소형 커밋들).
- **Task 5 Step 3, Task 9 Step 4**의 manual 브라우저 검증은 수행 불가능하면 명시적으로 "skipped: cannot run interactive browser session"이라고 보고할 것. 자동화된 grep/build 검증은 스킵 금지.
- **Vercel 배포 자체**: 이 plan에는 포함되지 않음. 사용자가 GitHub push → Vercel 대시보드 import 단계 직접 수행.
