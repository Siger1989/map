import { metresBetween } from '../navigation/types.ts';
import type { DeviceSkyOptics, DeviceSkyPose } from './deviceSkyCamera.ts';
import type { JourneyPlaybackFrame, SkyJourneyCoordinate } from './journeyPlayback.ts';

const radiusM = 6_371_008.8;
const degrees = 180 / Math.PI;
// The composed frame masks approximately 5.5% at the top, 9.2% at the bottom.
const targetSky = .055 + (.908 - .055) * .29;
const northSubjectBand = [0.50, 0.56] as const;
const subjectBand = [0.58, 0.81] as const;
// A stabilized view can let the arrow move within the terrain, above the lower HUD.
const gimbalSubjectBand = [0.45, 0.865] as const;
export const JOURNEY_MIN_EYE_HEIGHT_M = 29;
const maxTerrainLiftM = 80;
const horizonSamples = [
  22, 32, 43, 56, 70, 86, 105, 128, 154, 185, 220, 261, 310, 370, 440, 525, 625, 745,
  890, 1070, 1300, 1580, 1930, 2360, 2890, 3540, 4350, 5350, 6600, 8200, 10300, 13200,
  17300, 22400, 29000,
].map(distance=>({
  distance, sinArc:Math.sin(distance/radiusM), cosArc:Math.cos(distance/radiusM),
  curvature:distance*distance/(2*radiusM),
}));
export const JOURNEY_CAMERA_NORTH_DEG = 0;
export const JOURNEY_CAMERA_LAG_M = 90;
export const JOURNEY_CAMERA_HEIGHT_M = 43;
export const JOURNEY_CAMERA_DISTANCE_MIN_M = 55;
export const JOURNEY_CAMERA_DISTANCE_MAX_M = 200;
export const JOURNEY_CAMERA_DISTANCE_STEP_M = 5;

export interface JourneyCameraTerrain {
  heightAt: (longitude: number, latitude: number) => number | null;
  skylineHeightAt?: (longitude: number, latitude: number) => number | null;
  horizonAt?: (bearing: number, position: SkyJourneyCoordinate, altitude: number) => number | null;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const wrap = (angle: number) => ((angle % 360) + 360) % 360;
const usable = (height: number | null | undefined): height is number => height != null && Number.isFinite(height);

export function normalizeJourneyCameraDistance(distanceM: number) {
  if (!Number.isFinite(distanceM)) return JOURNEY_CAMERA_LAG_M;
  const step = JOURNEY_CAMERA_DISTANCE_STEP_M;
  return clamp(Math.round(distanceM / step) * step, JOURNEY_CAMERA_DISTANCE_MIN_M, JOURNEY_CAMERA_DISTANCE_MAX_M);
}

export function interpolateJourneyCoordinates(from: SkyJourneyCoordinate, to: SkyJourneyCoordinate, ratio: number): [number, number] {
  if (ratio <= 0) return [...from];
  if (ratio >= 1) return [...to];
  const unit = (coordinate: SkyJourneyCoordinate) => {
    const [longitude, latitude] = coordinate.map(value => value / degrees);
    return [Math.cos(latitude) * Math.cos(longitude), Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude)];
  };
  const first = unit(from);
  const second = unit(to);
  const separation = Math.acos(Math.min(1, Math.max(-1, first.reduce((sum, value, i) => sum + value * second[i], 0))));
  const sine = Math.sin(separation);
  if (sine < 0.000001) {
    // At very short separations a normalized longitude interpolation avoids precision loss.
    // Exactly antipodal points have no unique shorter geodesic, so choose one consistently.
    const delta = (to[0] - from[0] + 540) % 360 - 180;
    return [((from[0] + ratio * delta + 540) % 360) - 180, from[1] + ratio * (to[1] - from[1])];
  }
  const a = Math.sin((1 - ratio) * separation) / sine;
  const b = Math.sin(ratio * separation) / sine;
  const [x, y, z] = first.map((value, index) => a * value + b * second[index]);
  return [Math.atan2(y, x) * degrees, Math.atan2(z, Math.hypot(x, y)) * degrees];
}

export function journeyBearing(from: SkyJourneyCoordinate, to: SkyJourneyCoordinate) {
  const [lon1, lat1] = from.map(angle => angle / degrees);
  const [lon2, lat2] = to.map(angle => angle / degrees);
  const diff = lon2 - lon1;
  return wrap(Math.atan2(Math.sin(diff) * Math.cos(lat2),
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(diff)) * degrees);
}

export function journeyDestination(origin: SkyJourneyCoordinate, bearing: number, distance: number): [number, number] {
  if (distance === 0) return [...origin];
  const [lng, lat] = origin.map(value => value / degrees);
  const angle = distance / radiusM;
  const azimuth = bearing / degrees;
  const endLat = Math.asin(clamp(Math.sin(lat) * Math.cos(angle) +
    Math.cos(lat) * Math.sin(angle) * Math.cos(azimuth), -1, 1));
  const endLng = lng + Math.atan2(Math.sin(azimuth) * Math.sin(angle) * Math.cos(lat),
    Math.cos(angle) - Math.sin(lat) * Math.sin(endLat));
  return [wrap(endLng * degrees + 180) - 180, endLat * degrees];
}

function altitudeAngle(heightDelta: number, distance: number) {
  return Math.atan2(heightDelta - distance * distance / (2 * radiusM), distance) * degrees;
}

function viewAngle(screenY: number, tangent: number) {
  return Math.atan((1 - 2 * screenY) * tangent) * degrees;
}

/** Preserve motion inside the normal framing range and ease into the limit without a hard stop. */
export function limitCameraOffset(value: number, limit: number, linearFraction = .5) {
  if (limit <= 0) return 0;
  const linear = limit * linearFraction;
  const tail = limit - linear;
  const magnitude = Math.abs(value);
  if (magnitude <= linear) return value;
  return Math.sign(value) * (linear + tail * Math.tanh((magnitude - linear) / tail));
}

export function keepJourneySubjectInFrame(pitch: number, eye: number, subject: number, distance: number, verticalFov: number, cushioned = false, northUp = false) {
  if (distance <= .1) return pitch;
  const tangent = Math.tan(clamp(verticalFov, 10, 150) / degrees / 2);
  const elevation = altitudeAngle(subject - eye, distance);
  const band = northUp ? northSubjectBand : cushioned ? gimbalSubjectBand : subjectBand;
  const low = elevation - viewAngle(band[0], tangent);
  const high = elevation - viewAngle(band[1], tangent);
  if (!cushioned || northUp) return clamp(pitch, low, high);
  const center = (low + high) / 2;
  return center + limitCameraOffset(pitch - center, (high - low) / 2, .8);
}

function heightAt(terrain: JourneyCameraTerrain | undefined, point: SkyJourneyCoordinate) {
  const height = terrain?.heightAt(point[0], point[1]);
  return usable(height) ? height : null;
}

function estimateSkyline(terrain: JourneyCameraTerrain, camera: SkyJourneyCoordinate, altitude: number,
  bearing: number, horizontalFov: number) {
  const sections: number[] = [];
  const tangent = Math.tan(horizontalFov / degrees / 2);
  const read = terrain.skylineHeightAt ?? terrain.heightAt;
  const lon0 = camera[0], lat0 = camera[1] / degrees;
  const sinLat = Math.sin(lat0), cosLat = Math.cos(lat0);
  for (const column of [-.85, -.56, -.28, 0, .28, .56, .85]) {
    const yaw = Math.atan(column * tangent);
    const azimuth = wrap(bearing + yaw * degrees);
    let peak = terrain.horizonAt?.(azimuth, camera, altitude) ?? -Infinity;
    if (!Number.isFinite(peak)) {
      // All samples along this ray share its origin, bearing and arc distances.
      const cosBearing = Math.cos(azimuth/degrees), sinBearing = Math.sin(azimuth/degrees);
      let steepest = -Infinity;
      for (const {distance, sinArc, cosArc, curvature} of horizonSamples) {
        const sinDest = clamp(sinLat*cosArc + cosLat*sinArc*cosBearing,-1,1);
        const latitude = Math.asin(sinDest)*degrees;
        const longitude = lon0 + Math.atan2(sinBearing*sinArc*cosLat,cosArc-sinLat*sinDest)*degrees;
        const ground = read(wrap(longitude+180)-180,latitude);
        if (usable(ground)) steepest = Math.max(steepest, (ground-altitude-curvature)/distance);
      }
      if (Number.isFinite(steepest)) peak=Math.atan(steepest)*degrees;
    }
    if (Number.isFinite(peak)) {
      // Convert the bearing ray to the vertical plane used by the pinhole viewport.
      sections.push(Math.atan(Math.tan(peak / degrees) / Math.cos(yaw)) * degrees);
    }
  }
  return sections;
}

function visibleSky(sections: readonly number[], pitch: number, tangent: number) {
  let total = 0;
  for (const horizon of sections) {
    const angle = clamp(horizon - pitch, -89, 89) / degrees;
    total += clamp((1 - Math.tan(angle) / tangent) / 2, 0, 1);
  }
  return total / sections.length;
}

function skyPitch(sections: readonly number[], tangent: number) {
  let low = -78, high = 45;
  for (let iteration = 0; iteration < 12; iteration++) {
    const mid = (low + high) / 2;
    if (visibleSky(sections, mid, tangent) < targetSky) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function journeyFramingDistance(frame: JourneyPlaybackFrame, horizontalFov: number) {
  // Keep the full loop within the portrait field of view without chasing the arrow around it.
  const loopRadius = frame.cameraHoldRadiusM ?? 0;
  if (!loopRadius) return frame.cameraLagM;
  const halfFov = clamp(horizontalFov, 10, 150) / degrees / 2;
  const fitDistance = loopRadius / (0.86 * Math.sin(halfFov));
  const extraDistance = Math.max(0, fitDistance - frame.cameraLagM) * (frame.cameraHoldWeight ?? 0);
  return frame.cameraLagM + extraDistance;
}

export function resolveJourneyCamera(
  frame: JourneyPlaybackFrame,
  optics: DeviceSkyOptics,
  terrain?: JourneyCameraTerrain,
) {
  const subjectGround = heightAt(terrain, frame.coordinates);
  const subjectAltitude = subjectGround !== null ? subjectGround + 1
    : usable(frame.elevationM) ? frame.elevationM + 1 : null;
  const height = frame.cameraHeightM ?? JOURNEY_CAMERA_HEIGHT_M;
  const fallback = frame.cameraElevationM ?? (subjectAltitude !== null ? subjectAltitude - 1 + height : null);
  // In follow mode a loop can hold this target while the arrow keeps walking.
  const northUp = frame.viewMode !== 'follow';
  const framingPoint = northUp ? frame.coordinates : frame.cameraTarget;
  const framingGround = northUp ? subjectGround : heightAt(terrain, framingPoint);
  const framingAltitude = framingGround !== null ? framingGround + 1
    : northUp ? subjectAltitude : fallback === null ? null : fallback - height + 1;
  const azimuth = frame.cameraHeadingDeg ?? JOURNEY_CAMERA_NORTH_DEG;
  const tangent = Math.tan(clamp(optics.verticalFov, 10, 150) / degrees / 2);

  const boom = journeyFramingDistance(frame, optics.horizontalFov);
  const nominalPosition = boom > frame.cameraLagM ? journeyDestination(frame.cameraTarget, azimuth + 180, boom) : frame.cameraCoordinates;

  function evaluate(position: [number, number], eyeHeight: number) {
    const ground = heightAt(terrain, position);
    if (ground === null && position !== nominalPosition) return null;
    let altitude = ground !== null ? ground + eyeHeight : fallback;
    if (altitude !== null && framingAltitude !== null) {
      altitude = Math.max(altitude, framingAltitude + Math.min(eyeHeight, eyeHeight < height ? 20 : 35));
    }
    const distance = metresBetween(position, [...framingPoint]);
    let subjectOccluded = false;
    if (terrain && ground !== null && framingGround !== null && framingAltitude !== null && altitude !== null && distance > 1) {
      let minimumVisible = altitude;
      const subjectBearing = journeyBearing(position, framingPoint);
      for (const fraction of [.10, .20, .30, .40, .50, .60, .70, .80, .90, .95]) {
        const obstacle = heightAt(terrain, journeyDestination(position, subjectBearing, distance * fraction));
        if (obstacle === null) continue;
        minimumVisible = Math.max(minimumVisible, (obstacle + 0.7 - fraction * framingAltitude) / (1 - fraction));
      }
      altitude = Math.min(minimumVisible, altitude + maxTerrainLiftM);
      subjectOccluded = altitude + .01 < minimumVisible;
    }

    const groundKnown = ground !== null && framingGround !== null;
    const skyline = terrain && altitude !== null ? estimateSkyline(terrain, position, altitude, azimuth, optics.horizontalFov) : [];
    const sections = skyline.length ? skyline : [0];
    const desiredPitch = skyPitch(sections, tangent);
    let pitch = desiredPitch;
    if (altitude !== null && framingAltitude !== null)
      pitch = keepJourneySubjectInFrame(pitch, altitude, framingAltitude, distance, optics.verticalFov, Boolean(frame.cameraMotion), northUp);
    pitch = clamp(pitch, -78, 45);
    return { position, altitude, subjectAltitude, groundKnown, subjectOccluded, distance, desiredPitch,
      skyFraction: visibleSky(sections, pitch, tangent), pose: { azimuth, altitude: pitch, roll: 0 } satisfies DeviceSkyPose };
  }

  const base = evaluate(nominalPosition, height)!;
  let best = base;
  if (base.groundKnown && base.distance > 1 && frame.headingDeg !== null &&
      (base.subjectOccluded || (!northUp && base.skyFraction < targetSky - .012))) {
    const travel = azimuth + 180;
    const reducedEye = Math.min(height, JOURNEY_MIN_EYE_HEIGHT_M);
    const setback = boom + clamp((targetSky - base.skyFraction) * 400, 13, 67);
    const score = (candidate: typeof base) =>
      (northUp ? 0 : Math.abs(targetSky - candidate.skyFraction)) + (candidate.subjectOccluded ? 1 : 0) +
      Math.abs(candidate.distance - base.distance) * .0006;
    const improvedAt = (distance: number, eye: number) => {
      const point = distance === boom ? nominalPosition : journeyDestination(frame.cameraTarget, travel, distance);
      const candidate = evaluate(point, eye);
      if (candidate && score(candidate) < score(best)) best = candidate;
    };
    improvedAt(boom, reducedEye);
    if (best.subjectOccluded || (!northUp && best.skyFraction < targetSky - .02)) {
      improvedAt(setback, (height + reducedEye) / 2);
      if (best.subjectOccluded || (!northUp && best.skyFraction < targetSky - .022)) improvedAt(setback, reducedEye);
    }
  }
  return best;
}
