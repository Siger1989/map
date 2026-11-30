import { useRef, useState } from 'react';

export type SocialPerson = { id: string; name: string; avatar?: string };
const maxAvatarBytes = 12 * 1024;
const avatarPrefix = 'data:image/jpeg;base64,';

function avatarUrl(value?: string) {
  return value && value.length <= avatarPrefix.length + maxAvatarBytes / 3 * 4 &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value) ? value : undefined;
}

export function AvatarImage({ person, className = '' }: { person: Pick<SocialPerson, 'name' | 'avatar'>; className?: string }) {
  const source = avatarUrl(person.avatar);
  return <span className={`social-avatar ${className}`} aria-hidden="true">
    {source ? <img src={source} alt="" loading="lazy" decoding="async" /> : Array.from(person.name.trim())[0] || '山'}
  </span>;
}

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('此图片无法读取，请选择 JPG 或 PNG。')); };
    image.src = url;
  });
}

export async function compressAvatar(file: File) {
  const image = await loadImage(file);
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('此图片无法读取。');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('此设备暂时无法压缩头像。');
  const square = Math.min(image.naturalWidth, image.naturalHeight);
  for (const size of [128, 96, 72, 48]) {
    canvas.width = canvas.height = Math.min(size, square);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (image.naturalWidth - square) / 2, (image.naturalHeight - square) / 2,
      square, square, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.84, 0.68, 0.5, 0.36]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (avatarUrl(dataUrl)) return dataUrl;
    }
  }
  throw new Error('头像压缩后仍超过 12 KiB，请选择另一张图片。');
}

export function AvatarControl({ profile, disabled, onSave }: {
  profile: SocialPerson;
  disabled?: boolean;
  onSave: (avatar: string) => Promise<boolean>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  async function choose(file: File | undefined) {
    if (!file) return;
    setProcessing(true);
    setPreview(undefined);
    setError('');
    try { setPreview(await compressAvatar(file)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : '无法读取图片。'); }
    finally { setProcessing(false); }
  }
  async function save(avatar: string) {
    setError('');
    if (await onSave(avatar)) setPreview(undefined);
  }
  return <>
    <div className="friends-row friends-avatar-profile">
      <AvatarImage person={{ ...profile, avatar: preview ?? profile.avatar }} />
      <input ref={input} type="file" accept="image/*" aria-label="头像图片" hidden onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        void choose(file);
      }} />
      {preview ? <>
        <button type="button" disabled={disabled} onClick={() => void save(preview)}>保存头像</button>
        <button type="button" disabled={disabled} onClick={() => setPreview(undefined)}>取消</button>
      </> : <>
        <button type="button" disabled={disabled || processing} onClick={() => input.current?.click()}>{processing ? '正在压缩…' : '选择头像'}</button>
        {profile.avatar && <button type="button" disabled={disabled || processing} onClick={() => void save('')}>移除头像</button>}
      </>}
    </div>
    {error && <p role="alert">{error}</p>}
  </>;
}
