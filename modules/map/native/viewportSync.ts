import type { NativeMapViewport } from './types';

type PublishViewport = (viewport: NativeMapViewport, signal: AbortSignal) => Promise<boolean>;

/** The bridge may apply a viewport before its acknowledgement reaches the WebView. */
export class NativeMapViewportSync {
  private acknowledged: string | null = null;
  private request: { key: string; controller: AbortController; result: Promise<boolean> } | null = null;

  publish(viewport: NativeMapViewport, send: PublishViewport): Promise<boolean> {
    const key = JSON.stringify(viewport);
    if (this.request?.key === key) return this.request.result;
    if (!this.request && this.acknowledged === key) return Promise.resolve(true);

    this.request?.controller.abort();
    this.acknowledged = null;
    const controller = new AbortController();
    const result = send(viewport, controller.signal).then(applied => {
      if (controller.signal.aborted) return false;
      if (applied) this.acknowledged = key;
      return applied;
    }).finally(() => {
      if (this.request?.controller === controller) this.request = null;
    });
    this.request = { key, controller, result };
    return result;
  }

  reset() {
    this.request?.controller.abort();
    this.request = null;
    this.acknowledged = null;
  }
}
