type ArticleBridge = {
  tripArticleStart?: (id: string, url: string) => boolean;
  tripArticleResult?: (id: string) => string;
  tripArticleCancel?: (id: string) => void;
};


/** Read an explicitly supplied article after the user taps; native Android performs the request. */
export async function readArticle(rawUrl: string, signal: AbortSignal): Promise<string> {
  let url: URL;
  try { url = new URL(rawUrl.trim()); } catch { throw new Error('请输入有效的文章链接'); }
  url.hash = '';
  if (url.href.length > 4096 || url.protocol !== 'https:' || url.username || url.password)
    throw new Error('文章链接必须是公开的 HTTPS 网页链接');
  const bridge = typeof window !== 'undefined' ? (window as unknown as { GuanyunNative?: ArticleBridge }).GuanyunNative : undefined;
  if (!bridge?.tripArticleStart || !bridge.tripArticleResult || !bridge.tripArticleCancel)
    throw new Error('当前版本暂不支持安全读取文章');
  const id = `article-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  if (signal.aborted) throw new DOMException('已取消', 'AbortError');
  if (!bridge.tripArticleStart(id, url.href)) throw new Error('文章链接无法安全访问，请检查链接后重试');
  let done = false;
  const cancel = () => { if (!done) bridge.tripArticleCancel!(id); };
  signal.addEventListener('abort', cancel, { once: true });
  const deadline = Date.now() + 25000;
  try {
    while (Date.now() < deadline) {
      if (signal.aborted) throw new DOMException('已取消', 'AbortError');
      const result = bridge.tripArticleResult(id);
      if (result) {
        done = true;
        if (/^(文章读取失败|文章链接)/.test(result)) throw new Error(result);
        return result.slice(0, 6000);
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('读取文章超时，请稍后重试');
  } finally {
    signal.removeEventListener('abort', cancel);
    if (!done) bridge.tripArticleCancel(id);
  }
}

export function extractUrl(text:string) {
  return text.match(/https:\/\/[^\s<>"，。！？、）】』」]+/i)?.[0]?.replace(/[),.!?]+$/,'') || '';
}

/** Rasterize only the chosen screenshot. Do not transmit the original file or its metadata. */
export async function screenshotData(file:File):Promise<string> {
  if (file.size > 16*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type))
    throw new Error('请选择 16 MB 以内的 JPG、PNG 或 WebP 截图。');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    for (const bound of [1920,1600,1280,960]) {
      const scale = Math.min(1,bound/Math.max(image.width,image.height));
      canvas.width = Math.max(1,Math.round(image.width*scale));
      canvas.height = Math.max(1,Math.round(image.height*scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const data = canvas.toDataURL('image/jpeg',.83);
      if (data.startsWith('data:image/jpeg;base64,') && data.length<=1250000) return data;
    }
    throw new Error('截图过大，请分段截图。');
  } finally { image.close(); }
}
