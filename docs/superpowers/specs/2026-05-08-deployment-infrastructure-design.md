# 배포 인프라 설계 (작업 #1)

- **상태**: 승인 대기
- **작성일**: 2026-05-08
- **대상**: AI Pink + Sugar's 상세페이지/썸네일 빌더
- **저장소**: C:\Temp\Playground\detailpage-auto
- **현재 브랜치**: master

## 목적

현재 프로젝트는 로컬 개발만 가능한 상태이며, 공개 배포에 필요한 안전장치(.gitignore, 배포 설정, 환경변수 처리, BYOK 영속화)가 부재하다. 이 문서는 Vercel 공개 배포를 위한 최소 인프라 셋업을 정의한다.

## 결정 사항

| 항목 | 결정 |
|------|------|
| 배포 플랫폼 | Vercel |
| 사용자 모델 | 공개 BYOK (Bring Your Own Key) |
| API 키 저장 위치 | 브라우저 `localStorage` |
| 환경변수 fallback | 제거 (`VITE_GEMINI_API_KEY`, `API_KEY`) |
| 서버리스 프록시 | 미사용 (직접 호출 유지) |
| AI 제공자 | Gemini 단일 (멀티프로바이더는 별도 작업) |

### 결정의 근거

- **BYOK 공개 배포** → 운영자 비용 부담 없음, 사용자 자율 관리
- **localStorage** → 새로고침 시 키 손실 방지, 서버 미경유 (가장 안전한 BYOK 영속화)
- **VITE_* fallback 제거** → Vite는 `VITE_*` 변수를 빌드 결과물에 그대로 인라인하므로, 공개 BYOK 사이트에서 운영자 키가 노출될 위험을 원천 차단
- **프록시 미사용** → BYOK 모델에서 프록시는 불필요한 복잡도. 사용자 키가 운영자 서버를 거치면 신뢰 문제 발생

## 변경 범위

### 신규 파일 (3건)

#### 1. `.gitignore`
배포 전 가장 시급. 현재 `node_modules/`, `dist/`, `.npm-cache/`가 git status에 노출됨.

제외 대상:
- 의존성: `node_modules/`, `.npm-cache/`
- 빌드 산출물: `dist/`, `tsconfig.tsbuildinfo`
- 환경변수: `.env`, `.env.local`, `.env.*.local`
- 에디터/OS: `.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db`
- Vercel 로컬: `.vercel/`
- 로그: `*.log`, `npm-debug.log*`

#### 2. `vercel.json`
Vite SPA를 Vercel에 배포할 때 클라이언트 라우팅 fallback 보장 + 캐시 정책.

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

#### 3. `.env.example`
ENV 키가 필요 없음을 명시. 향후 작업(멀티프로바이더 등)에서 추가될 자리만 마련.

```
# This project uses BYOK (Bring Your Own Key).
# Users enter their own Gemini API key at runtime in the browser.
# No environment variables are required for production deployment.
#
# (Reserved for future use, e.g., multi-provider support.)
```

### 수정 파일 (5건)

#### 4. `src/services/geminiService.ts`
- `getApiKey()`에서 `import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.API_KEY` fallback 제거
- 함수는 입력값(`inputKey.trim()`)만 반환
- 빈 문자열일 경우 `createClient`가 기존처럼 한국어 에러 throw

```ts
// Before
export function getApiKey(inputKey: string) {
  const envKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.API_KEY;
  return inputKey.trim() || envKey || '';
}

// After
export function getApiKey(inputKey: string) {
  return inputKey.trim();
}
```

#### 5. `src/App.tsx`
- `useState('')` 초기값을 lazy initializer로 변경 → `localStorage.getItem('gemini_api_key')` 복원
- `useEffect`로 `apiKey` 변경 시 localStorage 자동 저장 (빈 값이면 제거)

```ts
const [apiKey, setApiKey] = useState<string>(() =>
  typeof window !== 'undefined' ? (localStorage.getItem('gemini_api_key') ?? '') : ''
);

useEffect(() => {
  if (apiKey) localStorage.setItem('gemini_api_key', apiKey);
  else localStorage.removeItem('gemini_api_key');
}, [apiKey]);
```

#### 6. `src/components/ApiKeyBar.tsx`
- BYOK 보안 안내 배너 추가
- 문구: "키는 본 브라우저(localStorage)에만 저장되며, Google API로 직접 전송됩니다. 운영자 서버를 경유하지 않습니다."
- 위치: API 키 입력 행 아래 작은 글씨로
- 아이콘: `ShieldCheck` 또는 `Info` (lucide-react)
- 새로고침 시 복원되는 동작과 일관

#### 7. `package.json`
의존성 분류 정리:
- `dependencies`에서 제거 → `devDependencies`로 이동:
  - `@vitejs/plugin-react`
  - `typescript`
  - `@types/react` (이미 dev에 있음, 중복 확인)
  - `@types/react-dom` (이미 dev에 있음, 중복 확인)

이유: 런타임에 필요 없고 빌드/타입체크용. 프로덕션 의존성을 작게 유지해 호스팅 빌드 시간 단축.

#### 8. `index.html`
SEO 및 브랜딩 최소 보강:
- `<meta name="description" content="한국 이커머스 셀러를 위한 AI 기반 상세페이지 및 썸네일 자동 생성 도구">` 추가
- `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,..."` 인라인 SVG favicon (별도 파일 없이)
- `<html lang="ko">` 유지 (이미 적용됨)

## 데이터 흐름

```
[사용자 입력]
     ↓
ApiKeyBar (input)
     ↓
App.apiKey state ←→ localStorage('gemini_api_key')
     ↓
DetailPlanner / ThumbnailGenerator (props)
     ↓
geminiService.getApiKey() → 입력값 그대로 반환
     ↓
GoogleGenAI client (브라우저 → Google API 직접 호출)
```

운영자 서버, 환경변수, 프록시 모두 경유하지 않음.

## 명시적 비범위 (Out of Scope)

다음은 향후 작업으로 분리:

- **멀티 프로바이더 지원** (OpenAI/Claude) — 별도 설계 필요 (이미지 생성 제약 등)
- **TailwindCSS CDN → 정식 설치** — 빌드 품질 개선 작업
- **이미지 합성 / 개별 재생성 / 4종 동시 생성** — 기능 작업
- **localStorage 전체 폼 데이터 영속화** (입력 정보, 기획안 등) — UX 작업
- **에러 바운더리, 분석/모니터링 도구** — 안정성 작업
- **커스텀 도메인 연결** — 사용자가 Vercel 대시보드에서 직접 진행

## 배포 절차 (산출물 활용)

1. 변경사항 commit
2. GitHub 저장소 push (`origin master` 또는 `main`)
3. Vercel 대시보드에서 "Import Project" → 저장소 선택
4. 프레임워크 자동 감지(Vite) — `vercel.json`이 추가 보장 제공
5. Deploy → 발급된 `*.vercel.app` URL을 사용자에게 공유
6. 첫 사용자: API 키 발급 페이지(이미 UI에 링크) → 키 입력 → 자동 저장

## 위험 요소 및 완화

| 위험 | 영향 | 완화 |
|------|------|------|
| 사용자가 보안 모델을 오해 (서버 거치는 것으로 착각) | 신뢰 저하 | ApiKeyBar에 명시적 안내 문구 + README 추가 가능 |
| localStorage가 차단된 브라우저 | 키 자동 저장 동작 안 함 | typeof window 체크로 SSR/제한 환경에서도 throw 안 함. 미저장 상태에서도 입력만 되면 정상 동작 |
| 사용자가 잘못된 키를 입력 | 401 에러 | geminiService가 한국어 에러 throw. 컴포넌트 단에서 표시 (이미 구현됨) |
| `VITE_*` 제거가 로컬 개발자 워크플로 깨뜨림 | 개발 편의 저하 | 입력 UI가 이미 동일 역할. localStorage 저장으로 한 번만 입력하면 충분 |

## 성공 기준

- [ ] `git status`에 `node_modules/`, `dist/`, `.npm-cache/` 노출되지 않음
- [ ] `npm run build` 성공
- [ ] 빌드 산출물(`dist/`)에서 `VITE_GEMINI_API_KEY`/`API_KEY` 문자열 검색 시 결과 없음
- [ ] 로컬 `npm run preview`로 SPA fallback 동작 확인
- [ ] 키 입력 → 새로고침 후에도 자동 복원되어 추가 호출 가능
- [ ] ApiKeyBar에 BYOK 보안 안내 문구가 시각적으로 노출됨
- [ ] Vercel 배포 후 발급된 URL에서 정상 동작 (배포 단계는 사용자 수행)

## 참고

- Vite + Vercel 기본 설정: 자동 감지되지만 `vercel.json`을 두면 캐시 정책 등을 명시적 통제 가능
- 향후 멀티프로바이더 작업 시: `localStorage` 키 네이밍을 `api_key_<provider>`로 분리 (이번 작업의 `gemini_api_key`와 호환)
