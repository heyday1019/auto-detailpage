import { useMemo, useState } from 'react';
import { Download, Loader2, PencilLine, Sparkles, WandSparkles } from 'lucide-react';
import type { DetailImageSegment, PageLength, ProductBrief, ReferenceImage } from '../types';
import { downloadDataUrl } from '../utils/files';
import { generateSectionImage, getApiKey, planDetailPage, recommendFeatures } from '../services/geminiService';
import ImageUploader from './ImageUploader';

const categories = ['패션', '뷰티', '식품', '생활용품', '가전', '건강', '유아', '반려동물', '문구', '기타'];
const genders = ['전체', '남성', '여성'];
const ages = ['10대', '20대', '30대', '40대', '50대', '60대'];
const lengths: Array<{ value: PageLength; label: string; hint: string }> = [
  { value: 'auto', label: 'AI 추천', hint: '상품 특성 자동 판단' },
  { value: 5, label: '5장', hint: '핵심 논리 집중' },
  { value: 7, label: '7장', hint: '일반 구성' },
  { value: 9, label: '9장', hint: '고관여 설득' },
];

interface DetailPlannerProps {
  apiKeyInput: string;
}

export default function DetailPlanner({ apiKeyInput }: DetailPlannerProps) {
  const [step, setStep] = useState(1);
  const [brief, setBrief] = useState<ProductBrief>({
    productName: '',
    category: '생활용품',
    price: '',
    promotion: '',
    features: '',
    targetGender: ['전체'],
    targetAges: ['20대', '30대'],
    pageLength: 'auto',
    referenceImage: null,
  });
  const [segments, setSegments] = useState<DetailImageSegment[]>([]);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isRecommending, setIsRecommending] = useState(false);
  const [error, setError] = useState('');

  const generatedCount = useMemo(() => segments.filter((segment) => segment.imageUrl).length, [segments]);

  const updateBrief = <K extends keyof ProductBrief>(key: K, value: ProductBrief[K]) => {
    setBrief((current) => ({ ...current, [key]: value }));
  };

  const toggle = (field: 'targetGender' | 'targetAges', value: string) => {
    setBrief((current) => {
      const exists = current[field].includes(value);
      const next = exists ? current[field].filter((item) => item !== value) : [...current[field], value];
      return { ...current, [field]: next.length ? next : field === 'targetGender' ? ['전체'] : [] };
    });
  };

  const handleRecommend = async () => {
    setError('');
    setIsRecommending(true);
    try {
      const result = await recommendFeatures(getApiKey(apiKeyInput), brief.productName || '상품', brief.category);
      updateBrief('features', result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '특징 추천 중 오류가 발생했습니다.');
    } finally {
      setIsRecommending(false);
    }
  };

  const handlePlan = async () => {
    setError('');
    if (!brief.productName.trim() || !brief.features.trim() || !brief.referenceImage) {
      setError('상품명, 특징, 레퍼런스 이미지는 상세페이지 기획에 필요합니다.');
      return;
    }
    setIsPlanning(true);
    try {
      const planned = await planDetailPage(getApiKey(apiKeyInput), brief);
      setSegments(planned);
      setStep(2);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '기획안 생성 중 오류가 발생했습니다.');
    } finally {
      setIsPlanning(false);
    }
  };

  const updateSegment = (id: string, patch: Partial<DetailImageSegment>) => {
    setSegments((current) => current.map((segment) => (segment.id === id ? { ...segment, ...patch } : segment)));
  };

  const generateAll = async () => {
    setError('');
    setStep(3);
    for (const segment of segments) {
      updateSegment(segment.id, { isGenerating: true });
      try {
        const imageUrl = await generateSectionImage(getApiKey(apiKeyInput), segment, brief);
        updateSegment(segment.id, { imageUrl, isGenerating: false });
      } catch (caught) {
        updateSegment(segment.id, { isGenerating: false });
        setError(caught instanceof Error ? caught.message : '이미지 생성 중 오류가 발생했습니다.');
        break;
      }
    }
  };

  const downloadAll = () => {
    segments.forEach((segment, index) => {
      if (segment.imageUrl) downloadDataUrl(segment.imageUrl, `detail-section-${index + 1}.png`);
    });
  };

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[360px_1fr]">
      <aside className="space-y-4">
        <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <PencilLine className="h-5 w-5 text-sky-600" />
            <h2 className="text-lg font-bold">Step 1. 정보 입력</h2>
          </div>
          <div className="space-y-4">
            <Field label="상품명">
              <input value={brief.productName} onChange={(event) => updateBrief('productName', event.target.value)} className="input" placeholder="예: 저자극 수분 선크림" />
            </Field>
            <Field label="카테고리">
              <select value={brief.category} onChange={(event) => updateBrief('category', event.target.value)} className="input">
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="가격">
                <input value={brief.price} onChange={(event) => updateBrief('price', event.target.value)} className="input" placeholder="29,900원" />
              </Field>
              <Field label="프로모션">
                <input value={brief.promotion} onChange={(event) => updateBrief('promotion', event.target.value)} className="input" placeholder="무료배송" />
              </Field>
            </div>
            <Field label="특징">
              <textarea value={brief.features} onChange={(event) => updateBrief('features', event.target.value)} className="input min-h-28 resize-y" placeholder="주요 기능, 소재, 고객 문제, 차별점을 입력하세요." />
              <button type="button" onClick={handleRecommend} className="mt-2 inline-flex items-center gap-2 rounded-md bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60" disabled={isRecommending}>
                {isRecommending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                AI 자동 추천
              </button>
            </Field>
            <ChoiceGroup label="타겟 성별" values={genders} selected={brief.targetGender} onToggle={(value) => toggle('targetGender', value)} />
            <ChoiceGroup label="연령대" values={ages} selected={brief.targetAges} onToggle={(value) => toggle('targetAges', value)} />
            <Field label="상세페이지 길이">
              <div className="grid grid-cols-2 gap-2">
                {lengths.map((item) => (
                  <button key={String(item.value)} type="button" onClick={() => updateBrief('pageLength', item.value)} className={`rounded-md border px-3 py-2 text-left text-sm ${brief.pageLength === item.value ? 'border-sky-600 bg-sky-50 text-sky-900' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                    <b className="block">{item.label}</b>
                    <span className="text-xs text-slate-500">{item.hint}</span>
                  </button>
                ))}
              </div>
            </Field>
            <ImageUploader required image={brief.referenceImage} onChange={(image: ReferenceImage | null) => updateBrief('referenceImage', image)} />
            <button type="button" onClick={handlePlan} disabled={isPlanning} className="flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-3 font-bold text-white hover:bg-slate-800 disabled:opacity-60">
              {isPlanning ? <Loader2 className="h-5 w-5 animate-spin" /> : <WandSparkles className="h-5 w-5" />}
              전략 기획 생성
            </button>
          </div>
        </div>
      </aside>

      <main className="space-y-4">
        <Progress step={step} count={segments.length} generated={generatedCount} />
        {error && <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}
        {segments.length === 0 ? (
          <div className="flex min-h-[560px] items-center justify-center rounded-md border border-dashed border-slate-300 bg-white p-8 text-center">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">판매 논리가 적용된 상세페이지를 만듭니다</h2>
              <p className="mt-2 max-w-xl text-slate-600">상품 정보와 실제 제품 사진을 입력하면 후킹, 해결, 입증, 디테일, 신뢰 흐름에 맞춰 5~9장 기획안을 생성합니다.</p>
            </div>
          </div>
        ) : (
          <>
            <section className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-bold">Step 2. 전략 기획안</h2>
                <button type="button" onClick={generateAll} className="inline-flex items-center justify-center gap-2 rounded-md bg-sky-600 px-4 py-2 text-sm font-bold text-white hover:bg-sky-700">
                  <WandSparkles className="h-4 w-4" />
                  Step 3 이미지 일괄 생성
                </button>
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                {segments.map((segment, index) => (
                  <article key={segment.id} className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <input value={segment.title} onChange={(event) => updateSegment(segment.id, { title: event.target.value })} className="w-full text-base font-bold outline-none" />
                      <span className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">{index + 1}</span>
                    </div>
                    <div className="mb-3 flex flex-wrap gap-1">
                      {segment.logicalSections.map((tag) => (
                        <span key={tag} className="rounded bg-sky-50 px-2 py-1 text-xs font-bold text-sky-700">{tag}</span>
                      ))}
                    </div>
                    <label className="text-xs font-bold text-slate-500">한글 카피</label>
                    <textarea value={segment.keyMessage} onChange={(event) => updateSegment(segment.id, { keyMessage: event.target.value })} className="input mt-1 min-h-20 resize-y font-semibold" />
                    <label className="mt-3 block text-xs font-bold text-slate-500">비주얼 프롬프트</label>
                    <textarea value={segment.visualPrompt} onChange={(event) => updateSegment(segment.id, { visualPrompt: event.target.value })} className="input mt-1 min-h-28 resize-y" />
                  </article>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-bold">Step 3. 통이미지 미리보기</h2>
                <button type="button" onClick={downloadAll} disabled={!generatedCount} className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                  <Download className="h-4 w-4" />
                  전체 다운로드
                </button>
              </div>
              <div className="mx-auto max-w-md overflow-hidden rounded-md border border-slate-200 bg-slate-100 shadow-sm">
                {segments.map((segment, index) => (
                  <div key={segment.id} className="relative aspect-[9/16] border-b border-slate-200 bg-white last:border-b-0">
                    {segment.imageUrl ? (
                      <>
                        <img src={segment.imageUrl} alt={segment.title} className="h-full w-full object-cover" />
                        <button type="button" onClick={() => downloadDataUrl(segment.imageUrl!, `detail-section-${index + 1}.png`)} className="absolute right-3 top-3 rounded-md bg-white/90 p-2 text-slate-700 shadow hover:bg-white" aria-label="개별 다운로드">
                          <Download className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <div className="flex h-full items-center justify-center p-6 text-center text-slate-500">
                        {segment.isGenerating ? (
                          <span className="inline-flex items-center gap-2 font-semibold text-sky-700"><Loader2 className="h-5 w-5 animate-spin" /> 생성 중</span>
                        ) : (
                          <span>{segment.title} 이미지 대기</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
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

function ChoiceGroup({ label, values, selected, onToggle }: { label: string; values: string[]; selected: string[]; onToggle: (value: string) => void }) {
  return (
    <div>
      <span className="mb-2 block text-sm font-semibold text-slate-800">{label}</span>
      <div className="flex flex-wrap gap-2">
        {values.map((value) => (
          <button key={value} type="button" onClick={() => onToggle(value)} className={`rounded-md border px-3 py-2 text-sm font-semibold ${selected.includes(value) ? 'border-sky-600 bg-sky-50 text-sky-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            {value}
          </button>
        ))}
      </div>
    </div>
  );
}

function Progress({ step, count, generated }: { step: number; count: number; generated: number }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-3">
        {['정보 입력', '전략 기획', '이미지 생성'].map((label, index) => {
          const current = step >= index + 1;
          return (
            <div key={label} className={`rounded-md px-3 py-2 ${current ? 'bg-sky-50 text-sky-800' : 'bg-slate-50 text-slate-500'}`}>
              <b className="block text-sm">Step {index + 1}</b>
              <span className="text-sm">{label}</span>
            </div>
          );
        })}
      </div>
      {!!count && <p className="mt-3 text-sm font-medium text-slate-600">생성 진행률: {generated}/{count}</p>}
    </div>
  );
}
