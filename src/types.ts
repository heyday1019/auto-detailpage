export interface ReferenceImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  name: string;
}

export interface ProductBrief {
  productName: string;
  category: string;
  price: string;
  promotion: string;
  features: string;
  targetGender: string[];
  targetAges: string[];
  pageLength: PageLength;
  referenceImage?: ReferenceImage | null;
}

export interface DetailImageSegment {
  id: string;
  title: string;
  logicalSections: string[];
  keyMessage: string;
  visualPrompt: string;
  imageUrl?: string;
  isGenerating?: boolean;
}

export type PageLength = 5 | 7 | 9 | 'auto';

export interface ThumbnailOptions {
  productName: string;
  features: string;
  style: 'clean' | 'lifestyle' | 'creative';
  modelElement: 'none' | 'hand' | 'foot' | 'hair' | 'person';
  overlayText: string;
  textPosition: 'top' | 'center' | 'bottom';
  referenceImage?: ReferenceImage | null;
}
