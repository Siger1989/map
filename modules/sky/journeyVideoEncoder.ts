import type { SkyJourneyRecording } from './journeyRecorder';

/** Frame-driven H.264 encoding preserves the compositor's requested presentation timestamps. */
export async function startJourneyVideoEncoder(
  canvas: HTMLCanvasElement,
  fps: number,
  limit: number,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<SkyJourneyRecording | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const width = canvas.width, height = canvas.height;
  const config: VideoEncoderConfig = {
    codec: 'avc1.42001f', width, height, bitrate: 3_000_000, framerate: fps,
    latencyMode: 'realtime', hardwareAcceleration: 'no-preference',
  };
  let supported: VideoEncoderSupport;
  try { supported = await VideoEncoder.isConfigSupported(config); }
  catch { return null; }
  if (!supported.supported) return null;
  signal?.throwIfAborted();

  const { EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output, BufferTarget } = await import('mediabunny');
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const source = new EncodedVideoPacketSource('avc');
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  signal?.throwIfAborted();
  const frameDuration = Math.round(1_000_000 / fps);
  const begun = performance.now();
  let pausedAt: number | null = null, pausedMs = 0, previous = -1, frames = 0;
  let lastKeyFrame = -2_000_000, bytes = 0, packets = 0, finishing = false, ended = false;
  let deadline: ReturnType<typeof setTimeout>;
  const pending: Promise<void>[] = [];
  let resolve!: (blob: Blob) => void, reject!: (error: unknown) => void;
  const result = new Promise<Blob>((ok, fail) => { resolve = ok; reject = fail; });
  void result.catch(() => {});
  let encoder: VideoEncoder;
  const clean = () => { clearTimeout(deadline); signal?.removeEventListener('abort', cancel); if (encoder.state !== 'closed') encoder.close(); };
  const fail = (error: unknown) => {
    if (ended) return;
    ended = true; clean(); void output.cancel().catch(() => {}); reject(error);
  };
  function cancel() { fail(signal?.aborted ? signal.reason : new DOMException('录像已取消', 'AbortError')); }
  encoder = new VideoEncoder({
    output(chunk, metadata) {
      if (ended) return;
      bytes += chunk.byteLength;
      if (bytes > maxBytes) { fail(new Error('录像超过 64 MB，请缩短回放')); return; }
      try {
        const packet = EncodedPacket.fromEncodedChunk(chunk);
        const timed = packet.duration ? packet : packet.clone({ duration: frameDuration / 1_000_000 });
        const writing = source.add(timed, metadata);
        pending.push(writing);
        writing.catch(fail);
        packets++;
      } catch (error) { fail(error); }
    },
    error(error) { fail(error); },
  });
  try { encoder.configure(supported.config ?? config); }
  catch { encoder.close(); await output.cancel().catch(() => {}); return null; }
  function requestFrame(force = false, timeUs?: number) {
    if (ended || finishing || pausedAt !== null || encoder.encodeQueueSize >= 6) return false;
    const timestamp = timeUs === undefined
      ? previous < 0 ? 0 : Math.max(previous + 1, Math.round((performance.now() - begun - pausedMs) * 1_000))
      : Math.round(timeUs);
    if (!Number.isSafeInteger(timestamp) || timestamp < 0 || timestamp <= previous) return false;
    if (timestamp > 120_000_000 || frames >= Math.ceil(120 * fps) + 1) {
      fail(new Error('录像超过成片时长或帧数上限')); return false;
    }
    if (!force && timeUs === undefined && previous >= 0 && timestamp - previous < frameDuration) return false;
    let frame: VideoFrame | undefined;
    try {
      frame = new VideoFrame(canvas, { timestamp, duration: frameDuration });
      const keyFrame = timestamp - lastKeyFrame >= 2_000_000;
      encoder.encode(frame, { keyFrame });
      if (keyFrame) lastKeyFrame = timestamp;
      previous = timestamp; frames++; return true;
    } catch (error) { fail(error); return false; }
    finally { frame?.close(); }
  }
  const pause = () => { if (!ended && pausedAt === null) pausedAt = performance.now(); };
  const resume = () => { if (pausedAt === null) return; pausedMs += performance.now() - pausedAt; pausedAt = null; };
  const stop = () => {
    if (ended || finishing) return result;
    finishing = true; clearTimeout(deadline);
    deadline = setTimeout(() => fail(new Error('录像编码结束超时')), 8_000);
    void encoder.flush().then(async () => {
      if (ended) return;
      await Promise.all(pending);
      if (!packets) throw new Error('录像没有可保存的画面');
      source.close(); await output.finalize();
      const buffer = target.buffer;
      if (!buffer?.byteLength) throw new Error('未生成有效 MP4 文件');
      if (buffer.byteLength > maxBytes) throw new Error('录像超过 64 MB，请缩短回放');
      ended = true; clean(); resolve(new Blob([buffer], { type: 'video/mp4' }));
    }).catch(fail);
    return result;
  };
  deadline = setTimeout(() => fail(new Error('录像超时，回放尚未录完')), limit);
  signal?.addEventListener('abort', cancel, { once: true });
  return { mimeType: 'video/mp4', timedFrames: true, requestFrame, pause, resume, stop, cancel };
}
