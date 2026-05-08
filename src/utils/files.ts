import type { ReferenceImage } from '../types';

export function fileToReferenceImage(file: File): Promise<ReferenceImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('이미지를 읽는 중 오류가 발생했습니다.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const [, meta = '', base64 = ''] = dataUrl.match(/^data:(.*);base64,(.*)$/) || [];
      if (!base64) {
        reject(new Error('이미지를 Base64로 변환하지 못했습니다.'));
        return;
      }
      resolve({
        dataUrl,
        base64,
        mimeType: meta || file.type || 'image/png',
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  });
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
