import { GoogleGenAI, Type } from '@google/genai';
import type { DetailImageSegment, PageLength, ProductBrief, ReferenceImage, ThumbnailOptions } from '../types';

const TEXT_MODEL = 'gemini-3-pro-preview';
const IMAGE_MODEL = 'gemini-3-pro-image-preview';

const fallbackFlows: Record<5 | 7 | 9, string[]> = {
  5: ['Hook', 'Solution', 'Clarity', 'Service', 'Risk Reversal'],
  7: ['Hook', 'Solution', 'Clarity', 'Social Proof', 'Detail Deep Dive', 'Service', 'Risk Reversal'],
  9: [
    'Hook',
    'Brand Story',
    'Solution',
    'Clarity',
    'Competitor Comparison',
    'Social Proof',
    'Detail Deep Dive',
    'Service',
    'Risk Reversal',
  ],
};

export function getApiKey(inputKey: string) {
  return inputKey.trim();
}

function createClient(apiKey: string) {
  if (!apiKey) {
    throw new Error('Gemini API 키를 입력해주세요.');
  }
  return new GoogleGenAI({ apiKey });
}

function resolveLength(pageLength: PageLength, brief: ProductBrief): 5 | 7 | 9 {
  if (pageLength !== 'auto') return pageLength;
  const highIntent = /가전|가구|건강|뷰티|패션|유아|프리미엄|고가|세트|기능|기기/.test(brief.category + brief.features);
  if (highIntent) return 9;
  const lowIntent = /소모품|문구|간식|생활|저가|단품/.test(brief.category + brief.features);
  return lowIntent ? 5 : 7;
}

function imagePart(referenceImage?: ReferenceImage | null) {
  if (!referenceImage) return null;
  return {
    inlineData: {
      mimeType: referenceImage.mimeType,
      data: referenceImage.base64,
    },
  };
}

export async function recommendFeatures(apiKey: string, productName: string, category: string) {
  const ai = createClient(apiKey);
  const result = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: `한국 이커머스 셀러 관점에서 "${productName}" (${category})의 판매 포인트를 5개 추천해줘. 각 항목은 자연스러운 한국어 한 문장으로만 작성하고 영어 표현은 쓰지 마.`,
  });
  return result.text?.trim() || '';
}

export async function planDetailPage(apiKey: string, brief: ProductBrief): Promise<DetailImageSegment[]> {
  const ai = createClient(apiKey);
  const length = resolveLength(brief.pageLength, brief);
  const flow = fallbackFlows[length];
  const referenceNotice = brief.referenceImage
    ? '사용자가 실제 제품 이미지를 첨부했다. 제품의 형태, 색상, 소재감을 기획과 이미지 프롬프트에 반영하라.'
    : '제품 사진이 없으므로 보편적인 상품 촬영 기준으로 기획하라.';

  const prompt = `
너는 한국 스마트스토어/쿠팡 상세페이지 전문 전략가다.
입력된 상품 정보를 바탕으로 ${length}장 상세페이지 통이미지 구성을 JSON으로 설계하라.

판매 논리 순서:
${flow.map((item, index) => `${index + 1}. ${item}`).join('\n')}

필수 제약:
- Key Message는 반드시 100% 자연스러운 한국어로 작성한다.
- 헤드라인에 Premium, Best, Sale, MD Pick 같은 영어를 쓰지 않는다.
- visualPrompt는 9:16 세로 이커머스 웹 배너로 생성될 수 있게 구체적으로 작성한다.
- 각 섹션은 사용자가 바로 수정할 수 있도록 짧고 명확해야 한다.
- ${referenceNotice}

상품 정보:
- 상품명: ${brief.productName}
- 카테고리: ${brief.category}
- 가격: ${brief.price || '미입력'}
- 프로모션: ${brief.promotion || '미입력'}
- 특징/강점: ${brief.features}
- 타겟 성별: ${brief.targetGender.join(', ') || '전체'}
- 타겟 연령대: ${brief.targetAges.join(', ') || '전체'}

반환은 아래 형태의 JSON 배열만 허용한다.
[
  {
    "id": "segment-1",
    "title": "이미지 1 (문제 제기)",
    "logicalSections": ["Hook"],
    "keyMessage": "한국어 카피",
    "visualPrompt": "9:16 세로 이미지 묘사"
  }
]
`;

  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }, ...(imagePart(brief.referenceImage) ? [imagePart(brief.referenceImage)!] : [])] }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          required: ['id', 'title', 'logicalSections', 'keyMessage', 'visualPrompt'],
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            logicalSections: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyMessage: { type: Type.STRING },
            visualPrompt: { type: Type.STRING },
          },
        },
      },
    },
  });

  const text = response.text?.trim();
  if (!text) throw new Error('Gemini가 기획안을 반환하지 않았습니다.');
  return JSON.parse(text).slice(0, length);
}

function extractImageData(response: unknown): string {
  const candidates = (response as { candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }> }).candidates || [];
  for (const candidate of candidates) {
    for (const part of candidate.content?.parts || []) {
      if (part.inlineData?.data) {
        return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
      }
    }
  }
  throw new Error('이미지 데이터가 응답에 포함되지 않았습니다.');
}

export async function generateSectionImage(
  apiKey: string,
  segment: DetailImageSegment,
  brief: ProductBrief,
): Promise<string> {
  const ai = createClient(apiKey);
  const prompt = `
고품질 한국 이커머스 상세페이지용 9:16 세로 웹 배너를 생성하라.
첨부된 이미지가 있다면 반드시 메인 제품으로 사용하고 제품의 형태와 색상을 유지하라.

상품명: ${brief.productName}
섹션 제목: ${segment.title}
판매 논리: ${segment.logicalSections.join(', ')}
이미지 안에 명확히 렌더링할 한글 카피: "${segment.keyMessage}"
비주얼 지시: ${segment.visualPrompt}

디자인 지시:
- 한국어 텍스트가 깨지지 않게 크고 선명하게 배치한다.
- 상품이 한눈에 보이고 배경/소품은 상품 판매력을 높이는 수준으로만 사용한다.
- 과도한 영어, 의미 없는 워터마크, 가짜 로고를 넣지 않는다.
`;

  const response = await ai.models.generateContent({
    model: IMAGE_MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }, ...(imagePart(brief.referenceImage) ? [imagePart(brief.referenceImage)!] : [])] }],
  });
  return extractImageData(response);
}

export async function generateThumbnail(apiKey: string, options: ThumbnailOptions): Promise<string> {
  const ai = createClient(apiKey);
  const styleMap = {
    clean: '깔끔한 스튜디오형 상품 썸네일',
    lifestyle: '실사용 장면이 느껴지는 라이프스타일 썸네일',
    creative: '시선을 끄는 창의적인 광고형 썸네일',
  };
  const modelMap = {
    none: '인물이나 모델 없이 제품 중심',
    hand: '손 모델 포함',
    foot: '발 모델 포함',
    hair: '헤어 모델 포함',
    person: '인물 모델 포함',
  };

  const prompt = `
정사각형 1:1 한국 이커머스 상품 썸네일을 생성하라.
첨부된 이미지가 있다면 원본 제품의 생김새를 유지하라.

상품명: ${options.productName}
특징: ${options.features}
스타일: ${styleMap[options.style]}
모델/요소: ${modelMap[options.modelElement]}
텍스트 오버레이: "${options.overlayText || options.productName}"
텍스트 위치: ${options.textPosition}

한국어 텍스트는 선명하고 자연스럽게 렌더링한다. 영어 문구, 워터마크, 가짜 로고는 넣지 않는다.
`;

  const response = await ai.models.generateContent({
    model: IMAGE_MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }, ...(imagePart(options.referenceImage) ? [imagePart(options.referenceImage)!] : [])] }],
  });
  return extractImageData(response);
}
