import { useState } from 'react';
import { Download, Loader2, Sparkles } from 'lucide-react';
import type { ReferenceImage, ThumbnailOptions } from '../types';
import { downloadDataUrl } from '../utils/files';
import { generateThumbnail, getApiKey } from '../services/geminiService';
import ImageUploader from './ImageUploader';

interface ThumbnailGeneratorProps {
  apiKeyInput: string;
}

const styleOptions = [
  { value: 'clean', label: '깔끔' },
  { value: 'lifestyle', label: '라이프스타일' },
  { value: 'creative', label: '창의적' },
] as const;

const modelOptions = [
  { value: 'none', label: '모델 없음' },
  { value: 'hand', label: '손 모델' },
  { value: 'foot', label: '발 모델' },
  { value: 'hair', label: '헤어 모델' },
  { value: 'person', label: '인물 모델' },
] as const;

const positions = [
  { value: 'top', label: '상단' },
  { value: 'center', label: '중앙' },
  { value: 'bottom', label: '하단' },
] as const;

export default function ThumbnailGenerator({ apiKeyInput }: ThumbnailGeneratorProps) {
  const [options, setOptions] = useState<ThumbnailOptions>({
    productName: '',
    features: '',
    style: 'clean',
    modelElement: 'none',
    overlayText: '',
    textPosition: 'bottom',
    referenceImage: null,
  });
  const [imageUrl, setImageUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');

  const update = <K extends keyof ThumbnailOptions>(key: K, value: ThumbnailOptions[K]) => {
    setOptions((current) => ({ ...current, [key]: value }));
  };

  const handleGenerate = async () => {
    setError('');
    if (!options.productName.trim()) {
      setError('상품명을 입력해주세요.');
      return;
    }
    setIsGenerating(true);
    try {
      setImageUrl(await generateThumbnail(getApiKey(apiKeyInput), options));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '썸네일 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[380px_1fr]">
      <aside className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">정사각형 썸네일 제작</h2>
        <div className="space-y-4">
          <Field label="상품명">
            <input value={options.productName} onChange={(event) => update('productName', event.target.value)} className="input" placeholder="예: 초경량 러닝화" />
          </Field>
          <Field label="특징">
            <textarea value={options.features} onChange={(event) => update('features', event.target.value)} className="input min-h-28 resize-y" placeholder="가벼움, 쿠션감, 통기성 등" />
          </Field>
          <ButtonGroup label="스타일" options={styleOptions} selected={options.style} onSelect={(value) => update('style', value)} />
          <ButtonGroup label="요소" options={modelOptions} selected={options.modelElement} onSelect={(value) => update('modelElement', value)} />
          <Field label="텍스트 오버레이">
            <input value={options.overlayText} onChange={(event) => update('overlayText', event.target.value)} className="input" placeholder="예: 하루 종일 편안하게" />
          </Field>
          <ButtonGroup label="텍스트 위치" options={positions} selected={options.textPosition} onSelect={(value) => update('textPosition', value)} />
          <ImageUploader image={options.referenceImage} onChange={(image: ReferenceImage | null) => update('referenceImage', image)} />
          <button type="button" onClick={handleGenerate} disabled={isGenerating} className="flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-3 font-bold text-white hover:bg-slate-800 disabled:opacity-60">
            {isGenerating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            썸네일 생성
          </button>
          {error && <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</div>}
        </div>
      </aside>

      <main className="flex min-h-[620px] items-center justify-center rounded-md border border-slate-200 bg-white p-4 shadow-sm">
        {imageUrl ? (
          <div className="w-full max-w-xl">
            <div className="aspect-square overflow-hidden rounded-md border border-slate-200 bg-slate-100">
              <img src={imageUrl} alt="생성된 썸네일" className="h-full w-full object-cover" />
            </div>
            <button type="button" onClick={() => downloadDataUrl(imageUrl, 'thumbnail.png')} className="mt-4 inline-flex items-center gap-2 rounded-md bg-sky-600 px-4 py-2 text-sm font-bold text-white hover:bg-sky-700">
              <Download className="h-4 w-4" />
              다운로드
            </button>
          </div>
        ) : (
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">1:1 상품 썸네일을 만듭니다</h2>
            <p className="mt-2 max-w-lg text-slate-600">원본 이미지가 있으면 제품 형태를 유지하고, 선택한 스타일과 텍스트 위치에 맞춰 썸네일을 생성합니다.</p>
          </div>
        )}
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-800">{label}</span>
      {children}
    </label>
  );
}

function ButtonGroup<T extends string>({ label, options, selected, onSelect }: { label: string; options: ReadonlyArray<{ value: T; label: string }>; selected: T; onSelect: (value: T) => void }) {
  return (
    <div>
      <span className="mb-2 block text-sm font-semibold text-slate-800">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option.value} type="button" onClick={() => onSelect(option.value)} className={`rounded-md border px-3 py-2 text-sm font-semibold ${selected === option.value ? 'border-sky-600 bg-sky-50 text-sky-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
