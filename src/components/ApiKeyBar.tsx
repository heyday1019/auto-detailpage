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
