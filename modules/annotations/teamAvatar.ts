const avatarPrefix = 'data:image/jpeg;base64,';
const maxEncodedAvatarLength = 16 * 1024;

export function teamAvatarSource(value: string): string | undefined {
  if (value.length > avatarPrefix.length + maxEncodedAvatarLength) return undefined;
  return /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : undefined;
}

export function teamAvatarInitial(name: string): string {
  return Array.from(name.trim())[0] || '山';
}

export function teamAvatarPin(avatar: string, name: string): HTMLSpanElement {
  const face = document.createElement('span');
  face.className = 'annotation-team-face';
  face.textContent = teamAvatarInitial(name);
  const source = teamAvatarSource(avatar);
  if (source) {
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.onerror = () => image.remove();
    image.src = source;
    face.appendChild(image);
  }
  return face;
}
