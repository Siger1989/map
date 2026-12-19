export type ManualCameraPose = {
  pitch: number;
  bearing?: number;
};

/**
 * Record a manual camera adjustment: always preserves tilt (`pitch`), and holds
 * `bearing` only when the user actually rotated (until subsequent movement re-aligns).
 */
export function recordManualPose(
  previous: ManualCameraPose | null,
  next: { pitch: number; bearing?: number },
): ManualCameraPose {
  const pitch = Math.max(0, Math.min(80, next.pitch));
  if (typeof next.bearing === 'number' && Number.isFinite(next.bearing)) {
    return { pitch, bearing: next.bearing };
  }
  return previous?.bearing !== undefined
    ? { pitch, bearing: previous.bearing }
    : { pitch };
}

/**
 * Once the user moves, release any temporary manual heading override so heading-up
 * modes automatically re-align to travel/compass direction while keeping tilt (`pitch`).
 */
export function realignPoseOnMove(pose: ManualCameraPose | null): ManualCameraPose | null {
  if (!pose) return null;
  return pose.bearing === undefined ? pose : { pitch: pose.pitch };
}
