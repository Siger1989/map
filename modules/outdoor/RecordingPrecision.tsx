import { useEffect, useId, useState } from 'react';
import type { useRecordingPreferences } from './useRecordingPreferences';
import { DEFAULT_RECORDING_ACCURACY } from './recordingPreferences';

export function RecordingPrecision({
  preferences,
}: {
  preferences: ReturnType<typeof useRecordingPreferences>;
}) {
  const [input, setInput] = useState(String(preferences.maximum));
  const inputId = useId();
  useEffect(() => setInput(String(preferences.maximum)), [preferences.maximum]);
  return (
    <details className="recording-precision">
      <summary>记录精度 · 估计误差 ≤{preferences.maximum} 米</summary>
      <label htmlFor={inputId}>允许记录的最大估计误差（米）</label>
      <div className="outdoor-actions recording-precision-row">
        <input
          id={inputId}
          aria-label="允许记录的最大估计误差（米）"
          type="number"
          min={5}
          max={80}
          step={1}
          inputMode="numeric"
          value={input}
          disabled={!preferences.supported || preferences.pending}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          disabled={!preferences.supported || preferences.pending}
          onClick={() => void preferences.update(Number(input))}
        >
          应用精度设置
        </button>
        <button
          disabled={!preferences.supported || preferences.pending}
          onClick={() => {
            void preferences.update(DEFAULT_RECORDING_ACCURACY).then(saved => {
              if (saved) setInput(String(DEFAULT_RECORDING_ACCURACY));
            });
          }}
        >
          恢复默认
        </button>
      </div>
      <p className="route-note">
        可设5–80米，默认30米；保存后对新定位点生效。数值越小筛选越严格，弱信号时会长时间不记点，轨迹出现长直线。这是接受门槛，不是定位精度保证。
      </p>
      {!preferences.supported && (
        <p className="route-note">{window.ShantuMac?.version === 1 ? 'macOS 记录配置尚未确认，暂不能修改。' : '当前安装包仍使用80米门槛，请升级后设置。'}</p>
      )}
      {preferences.error && (
        <p role="status" className="route-error">
          {preferences.error}
        </p>
      )}
    </details>
  );
}
