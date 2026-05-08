import { ImagePlus, X } from 'lucide-react';
import type { ReferenceImage } from '../types';
import { fileToReferenceImage } from '../utils/files';

interface ImageUploaderProps {
  image?: ReferenceImage | null;
  required?: boolean;
  onChange: (image: ReferenceImage | null) => void;
}

export default function ImageUploader({ image, required, onChange }: ImageUploaderProps) {
  const handleFile = async (file?: File) => {
    if (!file) return;
    onChange(await fileToReferenceImage(file));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-800">레퍼런스 이미지 {required && <b className="text-rose-600">*</b>}</span>
        {image && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-rose-600"
          >
            <X className="h-4 w-4" />
            제거
          </button>
        )}
      </div>
      <label className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-sky-400 hover:bg-sky-50">
        {image ? (
          <img src={image.dataUrl} alt={image.name} className="max-h-56 rounded-md object-contain" />
        ) : (
          <>
            <ImagePlus className="mb-2 h-8 w-8 text-sky-600" />
            <span className="text-sm font-semibold text-slate-700">제품 사진 업로드</span>
            <span className="mt-1 text-xs text-slate-500">기획과 이미지 생성에서 제품 외형 유지에 사용됩니다.</span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </label>
    </div>
  );
}
