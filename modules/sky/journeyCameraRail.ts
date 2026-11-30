import type { DeviceSkyOptics, DeviceSkyPose } from './deviceSkyCamera.ts';
import { metresBetween } from '../navigation/types.ts';
import { JOURNEY_MIN_EYE_HEIGHT_M, JOURNEY_CAMERA_NORTH_DEG, journeyDestination, journeyFramingDistance, keepJourneySubjectInFrame, resolveJourneyCamera, type JourneyCameraTerrain } from './journeyCamera.ts';
import { getJourneySegmentFrame, type JourneyPlaybackFrame, type JourneyPlaybackModel } from './journeyPlayback.ts';

interface FollowView {
  position: [number, number];
  altitude: number | null;
  subjectAltitude: number | null;
  pose: DeviceSkyPose;
}

type Control = ReturnType<typeof resolveJourneyCamera>;

/** Smooth the boom and pitch along the trail. Screen refresh and video encoding run at different rates. */
export function createJourneyCameraRail() {
  let model: JourneyPlaybackModel | undefined;
  let motion: JourneyPlaybackFrame['cameraMotion'];
  let settingsKey = '';
  // Keep solved control points as imagery refines underneath them. An unresolved
  // point may try again on the next terrain revision. Scrubbing to a new section
  // solves its own four local points immediately, without crossing the gap.
  const controls = new Map<string, { value: Control; boom: number; revision: number }>();
  const endPitches = new Map<number, number>();

  function resolve(route: JourneyPlaybackModel, frame: JourneyPlaybackFrame, optics: DeviceSkyOptics,
    terrain: JourneyCameraTerrain, revision: number): FollowView {
    const segment = route.segments[frame.segmentIndex];
    if (!segment || frame.headingDeg === null || frame.cameraLagM === 0) return resolveJourneyCamera(frame, optics, terrain);
    const key = [frame.viewMode, frame.cameraLagM, frame.cameraHeightM, frame.cameraTurnRadiusM,
      optics.horizontalFov, optics.verticalFov].join('/');
    if (model !== route || motion !== frame.cameraMotion || key !== settingsKey) {
      controls.clear();
      endPitches.clear();
      model = route;
      motion = frame.cameraMotion;
      settingsKey = key;
    }
    const spacing = motion ? Math.max(12, Math.min(150, motion.metresPerSecond * .22))
      : Math.max(16, Math.min(52, frame.cameraTurnRadiusM * .55));
    const accumulate = (segmentIndex: number, cameraStation: number, blend: number,
      sum: { height: number; pitch: number; distance: number; weight: number; expected: number }) => {
      const sampleSegment = route.segments[segmentIndex];
      if (!sampleSegment) return;
      const length = sampleSegment.endDistanceM - sampleSegment.startDistanceM;
      if (!(length > 0)) return;
      const intervals = Math.max(1, Math.ceil(length / spacing));
      const offset = (cameraStation - sampleSegment.startDistanceM) / length * intervals;
      const index = Math.floor(offset);
      const t = offset - index, s = 1 - t;
      // The four positive cubic B-spline weights share position, velocity and
      // acceleration at each knot, including when the terrain solver changes boom.
      const weights = [s*s*s / 6, (4 - 6*t*t + 3*t*t*t) / 6,
        (4 - 6*s*s + 3*s*s*s) / 6, t*t*t / 6];
      for (let i = 0; i < 4; i++) {
        const influence = weights[i] * blend;
        if (!influence) continue;
        sum.expected += influence;
        const knot = Math.max(0, Math.min(intervals, index + i - 1));
        const controlKey = `${segmentIndex}/${knot}`;
        let entry = controls.get(controlKey);
        if (!entry || (!entry.value.groundKnown && entry.revision !== revision)) {
          const sample = getJourneySegmentFrame(sampleSegment, segmentIndex, sampleSegment.startDistanceM + length * knot / intervals,
            { viewMode:frame.viewMode, cameraHeightM:frame.cameraHeightM, cameraLagM:frame.cameraLagM, turnRadiusM:frame.cameraTurnRadiusM, cameraMotion:motion });
          const solved = resolveJourneyCamera(sample, optics, terrain);
          entry = { value: solved, boom: motion ? metresBetween([...sample.cameraTarget], solved.position) : solved.distance, revision };
          if (controls.size >= 384 && !controls.has(controlKey)) controls.delete(controls.keys().next().value!);
          controls.set(controlKey, entry);
        }
        const control = entry.value;
        if (!control.groundKnown || control.altitude === null) continue;
        sum.height += influence * control.altitude;
        sum.pitch += influence * control.pose.altitude;
        sum.distance += influence * entry.boom;
        sum.weight += influence;
      }
    };
    const transitionM = motion
      ? Math.max(24, motion.metresPerSecond)
      : Math.min(48, Math.max(24, frame.cameraTurnRadiusM * .5));
    const contiguous = (index: number) => index > 0 &&
      Math.abs(route.segments[index - 1].endDistanceM - route.segments[index].startDistanceM) < .001;
    const effectiveEndPitch = (targetIndex: number): number | null => {
      const cached = endPitches.get(targetIndex);
      if (cached !== undefined) return cached;
      const chain: number[] = [];
      let index = targetIndex;
      while (index >= 0 && !endPitches.has(index)) {
        chain.push(index);
        if (!contiguous(index)) break;
        const current = route.segments[index];
        // The end of a segment at least one full fade window long is already
        // independent of earlier segments, even if early terrain is unavailable.
        if (current.endDistanceM - current.startDistanceM >= transitionM) break;
        index--;
      }
      let effective = index >= 0 ? endPitches.get(index) ?? null : null;
      for (let i = chain.length - 1; i >= 0; i--) {
        const currentIndex = chain[i];
        const current = route.segments[currentIndex];
        if (!current) return null;
        const sum = { height: 0, pitch: 0, distance: 0, weight: 0, expected: 0 };
        accumulate(currentIndex, current.endDistanceM, 1, sum);
        if (!sum.weight) return null;
        const raw = sum.pitch / sum.weight;
        if (effective !== null && contiguous(currentIndex)) {
          const length = current.endDistanceM - current.startDistanceM;
          const t = Math.max(0, Math.min(1, length / transitionM));
          const fade = t * t * (3 - 2 * t);
          effective = effective * (1 - fade) + raw * fade;
        } else {
          effective = raw;
        }
        if (Math.abs(sum.expected - sum.weight) < 1e-6) endPitches.set(currentIndex, effective);
      }
      return effective;
    };
    // Blend the two solved poses. Interpolating their station numbers can sweep
    // through kilometres of earlier laps in a few frames as the hold releases.
    const held = frame.cameraHoldWeight ?? 0;
    const sum = { height: 0, pitch: 0, distance: 0, weight: 0, expected: 0 };
    if (held < 1) accumulate(frame.segmentIndex, frame.distanceM, 1 - held, sum);
    if (held > 0 && frame.cameraHoldStationM !== undefined)
      accumulate(frame.segmentIndex, frame.cameraHoldStationM, held, sum);
    if (!sum.weight) return resolveJourneyCamera(frame, optics, terrain);
    let distance = sum.distance / sum.weight;
    if (frame.cameraHoldRadiusM) distance = Math.max(distance, journeyFramingDistance(frame, optics.horizontalFov));
    const azimuth = frame.cameraHeadingDeg ?? JOURNEY_CAMERA_NORTH_DEG;
    const position = journeyDestination(frame.cameraTarget, azimuth + 180, distance);
    const ground = terrain.heightAt(...position);
    const sampledSubject = terrain.heightAt(...frame.coordinates);
    const subject = sampledSubject !== null && Number.isFinite(sampledSubject) ? sampledSubject : frame.elevationM;
    const subjectAltitude = subject === null ? null : subject + 1;
    // Allow the rail to pass above narrow crests falling between control points.
    const clearance = Math.min(frame.cameraHeightM, JOURNEY_MIN_EYE_HEIGHT_M);
    const preferredAltitude = sum.height / sum.weight;
    const floor = ground !== null && Number.isFinite(ground) ? ground + clearance : -Infinity;
    const overlap = motion ? Math.max(0, 4 - Math.abs(floor - preferredAltitude)) : 0;
    const altitude = Math.max(preferredAltitude, floor) + overlap * overlap / 16;
    let pitch = sum.pitch / sum.weight;
    if (frame.viewMode === 'follow' && frame.segmentIndex > 0 && contiguous(frame.segmentIndex) &&
      frame.distanceM - segment.startDistanceM < transitionM) {
      const previousPitch = effectiveEndPitch(frame.segmentIndex - 1);
      if (previousPitch !== null) {
        const t = Math.max(0, Math.min(1, (frame.distanceM - segment.startDistanceM) / transitionM));
        const fade = t * t * (3 - 2 * t);
        pitch = previousPitch * (1 - fade) + pitch * fade;
      }
    }
    if (frame.viewMode !== 'follow' && subjectAltitude !== null)
      pitch = keepJourneySubjectInFrame(pitch, altitude, subjectAltitude, motion ? metresBetween(position, frame.coordinates) : distance,
        optics.verticalFov, Boolean(motion), true);
    return { position, altitude, subjectAltitude, pose: { azimuth, altitude: pitch, roll: 0 } };
  }
  return { resolve };
}
