import { TRACK_STORAGE } from '../modules/tracks/drawing.ts';

export type TrackArchiveBridge = {
  trackArchiveRead(): string | null;
  trackArchiveWrite(value: string): boolean;
};


function storageError(message: string) {
  if (typeof DOMException !== 'undefined')
    return new DOMException(message, 'QuotaExceededError');
  const error = new Error(message);
  error.name = 'QuotaExceededError';
  return error;
}

function hasLongRecordedTrack(value: string) {
  try {
    const tracks: unknown = JSON.parse(value);
    return Array.isArray(tracks) && tracks.some((track) =>
      track?.source === 'recorded' && Array.isArray(track.segments) &&
      track.segments.reduce((sum: number, line: unknown) =>
        sum + (Array.isArray(line) ? line.length : 0), 0) > 6000,
    );
  } catch {
    return false;
  }
}

/** Route only TRACK_STORAGE through the native disk archive; all other keys keep browser semantics. */
export function createTrackArchiveStorage<T extends Storage>(
  storage: T,
  bridge: TrackArchiveBridge,
): T {
  let nativeArchiveLoaded = false;
  let nativeArchive: string | null = null;
  const readNative = () => {
    if (!nativeArchiveLoaded) {
      const raw = bridge.trackArchiveRead();
      if (raw === '') throw new Error('原生轨迹存档读取失败，旧存档仍保留');
      nativeArchive = raw;
      nativeArchiveLoaded = true;
    }
    return nativeArchive;
  };
  const writeNative = (value: string) => {
    if (!bridge.trackArchiveWrite(value))
      throw storageError('设备存储空间不足，轨迹未保存；原存档与实走记录仍保留');
    const verified = bridge.trackArchiveRead();
    if (verified === '') throw new Error('原生轨迹存档读取失败，原存档仍保留');
    if (verified === null || verified !== value)
      throw new Error('原生轨迹存档写入未确认，原存档与实走记录仍保留');
    nativeArchive = verified;
    nativeArchiveLoaded = true;
  };
  const replaceLocalWithPlaceholder = () => {
    try {
      storage.setItem(TRACK_STORAGE, '[]');
    } catch {
      // The native archive is already verified; remove only this duplicate key.
      storage.removeItem(TRACK_STORAGE);
      try { storage.setItem(TRACK_STORAGE, '[]'); } catch {}
    }
  };
  const getTrackArchive = () => readNative() ?? storage.getItem(TRACK_STORAGE);
  const setTrackArchive = (value: string) => {
    const native = readNative();
    if (native !== null || hasLongRecordedTrack(value)) {
      writeNative(value);
      replaceLocalWithPlaceholder();
      return;
    }
    try {
      storage.setItem(TRACK_STORAGE, value);
    } catch (error) {
      if (!(error instanceof Error) || !/quota|存储空间|storage/i.test(`${error.name} ${error.message}`))
        throw error;
      writeNative(value);
      replaceLocalWithPlaceholder();
    }
  };
  const removeTrackArchive = () => {
    if (readNative() !== null) {
      writeNative('[]');
      replaceLocalWithPlaceholder();
    } else {
      storage.removeItem(TRACK_STORAGE);
    }
  };

  return new Proxy(storage, {
    get(target, property) {
      if (property === 'getItem')
        return (key: string) => String(key) === TRACK_STORAGE
          ? getTrackArchive()
          : target.getItem(String(key));
      if (property === 'setItem')
        return (key: string, value: string) => String(key) === TRACK_STORAGE
          ? setTrackArchive(String(value))
          : target.setItem(String(key), String(value));
      if (property === 'removeItem')
        return (key: string) => String(key) === TRACK_STORAGE
          ? removeTrackArchive()
          : target.removeItem(String(key));
      if (property === TRACK_STORAGE) return getTrackArchive();
      if (property === 'length') {
        const hasArchive = readNative() !== null;
        const hasLocalArchive = target.getItem(TRACK_STORAGE) !== null;
        return target.length + (hasArchive && !hasLocalArchive ? 1 : 0);
      }
      if (property === 'key')
        return (index: number) => {
          const key = target.key(index);
          if (key !== null) return key;
          if (
            index === target.length &&
            readNative() !== null &&
            target.getItem(TRACK_STORAGE) === null
          )
            return TRACK_STORAGE;
          return null;
        };
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
    set(target, property, value) {
      if (property === TRACK_STORAGE) {
        setTrackArchive(String(value));
        return true;
      }
      return Reflect.set(target, property, value, target);
    },
    deleteProperty(target, property) {
      if (property === TRACK_STORAGE) {
        removeTrackArchive();
        return true;
      }
      return Reflect.deleteProperty(target, property);
    },
  });
}

/** Install before React mounts so existing synchronous archive flows use one path. */
export function installTrackArchiveStorage(view: Window = window) {
  const bridge = (view as Window & { GuanyunNative?: Partial<TrackArchiveBridge> }).GuanyunNative;
  if (!bridge?.trackArchiveRead || !bridge.trackArchiveWrite) return false;
  try {
    Object.defineProperty(view, 'localStorage', {
      configurable: true,
      value: createTrackArchiveStorage(view.localStorage, bridge as TrackArchiveBridge),
    });
    return true;
  } catch {
    return false;
  }
}
