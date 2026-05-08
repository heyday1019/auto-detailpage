import { useEffect, useState } from 'react';
import { BadgeHelp, Images, LayoutPanelTop, Sparkles } from 'lucide-react';
import ApiKeyBar from './components/ApiKeyBar';
import DetailPlanner from './components/DetailPlanner';
import ThumbnailGenerator from './components/ThumbnailGenerator';

type Tab = 'detail' | 'thumbnail';

export default function App() {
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

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-1 flex items-center gap-2 text-sm font-bold text-sky-700">
              <Sparkles className="h-4 w-4" />
              AI Pink + Sugar's
            </div>
            <h1 className="text-2xl font-black tracking-normal text-slate-950">AI 상세페이지 및 썸네일 빌더</h1>
          </div>
          <nav className="flex rounded-md border border-slate-200 bg-slate-100 p-1">
            <button type="button" onClick={() => setTab('detail')} className={`inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-bold ${tab === 'detail' ? 'bg-white text-sky-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              <LayoutPanelTop className="h-4 w-4" />
              상세페이지 제작
            </button>
            <button type="button" onClick={() => setTab('thumbnail')} className={`inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-bold ${tab === 'thumbnail' ? 'bg-white text-sky-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              <Images className="h-4 w-4" />
              썸네일 제작
            </button>
          </nav>
        </div>
      </header>

      <ApiKeyBar apiKey={apiKey} onApiKeyChange={setApiKey} />
      <PersistentLinks />

      {tab === 'detail' ? <DetailPlanner apiKeyInput={apiKey} /> : <ThumbnailGenerator apiKeyInput={apiKey} />}
    </div>
  );
}

function PersistentLinks() {
  return (
    <div className="border-b border-slate-200 bg-slate-900">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2 text-sm text-slate-200">
        <span className="inline-flex items-center gap-1 font-semibold">
          <BadgeHelp className="h-4 w-4 text-sky-300" />
          참고 링크
        </span>
        <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" className="hover:text-white">
          Google AI Studio
        </a>
        <a href="https://ai.google.dev/gemini-api/docs/image-generation" target="_blank" rel="noreferrer" className="hover:text-white">
          이미지 생성 문서
        </a>
        <a href="https://tailwindcss.com/docs" target="_blank" rel="noreferrer" className="hover:text-white">
          Tailwind CSS
        </a>
      </div>
    </div>
  );
}
