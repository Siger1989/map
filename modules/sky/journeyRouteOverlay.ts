import { visibleRouteSamples } from './journeyRouteStrips.ts';
export { visibleRouteSamples as routeSamples, upcomingRouteFocus as routeImageryFocus } from './journeyRouteStrips.ts';
import type { JourneyPlaybackFrame, JourneyPlaybackModel } from './journeyPlayback';
import { earthAxis, earthPosition, type Vec3 } from './satelliteTerrainGeometry.ts';

export interface JourneyTerrainRoute { model: JourneyPlaybackModel; frame: JourneyPlaybackFrame }
export type HeightAt = (lng: number, lat: number) => number | null;
export interface RouteProjection {
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  tanX: number;
  tanY: number;
  near: number;
  far: number;
  width: number;
  height: number;
}
function project(world: Vec3, view: RouteProjection) {
  const relative = world.map((value, i) => value - view.eye[i]);
  const dot = (axis: Vec3) => relative[0] * axis[0] + relative[1] * axis[1] + relative[2] * axis[2];
  return { x: dot(view.right) / view.tanX, y: dot(view.up) / view.tanY, z: dot(view.forward) };
}

function ndc(p: ReturnType<typeof project>, { near, far }: RouteProjection): Vec3 {
  return [p.x / p.z, p.y / p.z, (far + near) / (far - near) - 2 * near * far / ((far - near) * p.z)];
}

function clipNear(a: ReturnType<typeof project>, b: ReturnType<typeof project>, near: number) {
  if (a.z < near && b.z < near) return null;
  const clamp = (p: typeof a, q: typeof a) => {
    if (p.z >= near) return p;
    const t = (near - p.z) / (q.z - p.z);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: near };
  };
  return [clamp(a, b), clamp(b, a)] as const;
}

function strip(vertices: number[], a: Vec3, b: Vec3, width: number, view: RouteProjection) {
  const dx = (b[0] - a[0]) * view.width;
  const dy = (b[1] - a[1]) * view.height;
  const length = Math.hypot(dx, dy);
  if (length < .001) return;
  const x = -dy / length * width / view.width;
  const y = dx / length * width / view.height;
  vertices.push(a[0]+x,a[1]+y,a[2], a[0]-x,a[1]-y,a[2], b[0]+x,b[1]+y,b[2],
    b[0]+x,b[1]+y,b[2], a[0]-x,a[1]-y,a[2], b[0]-x,b[1]-y,b[2]);
}

export function buildJourneyRouteOverlay(route: JourneyTerrainRoute, view: RouteProjection, heightAt: HeightAt, subjectAltitude: number | null) {
  const past: number[] = [], future: number[] = [], casing: number[] = [];
  let previous: ReturnType<typeof project> | null = null;
  let previousSegment = -1;
  for (const { coordinate: [lng,lat], distance, segmentIndex } of visibleRouteSamples(route)) {
    if (segmentIndex !== previousSegment) previous = null;
    previousSegment = segmentIndex;
    const ground = heightAt(lng,lat);
    const current = ground === null ? null : project(earthPosition(lng,lat,ground+1.25),view);
    if (previous && current) {
      const endpoints=clipNear(previous,current,view.near);
      if(endpoints){
        const a=ndc(endpoints[0],view), b=ndc(endpoints[1],view);
        strip(casing,a,b,8,view);
        strip(distance<=route.frame.distanceM?past:future,a,b,4.5,view);
      }
    }
    previous=current;
  }
  let outline: number[] = [], arrow: number[] = [];
  if(subjectAltitude!==null){
    const [lng,lat]=route.frame.coordinates;
    const world=earthPosition(lng,lat,subjectAltitude+2.5);
    const heading=earthAxis(lng,lat,route.frame.arrowHeadingDeg??0,0);
    const tip=world.map((value,i)=>value+heading[i]*8) as Vec3;
    const center=project(world,view), ahead=project(tip,view);
    if(center.z>view.near && ahead.z>view.near){
      const [x,y,z]=ndc(center,view);
      const end=ndc(ahead,view);
      const dx=(end[0]-x)*view.width,dy=(end[1]-y)*view.height;
      const length=Math.hypot(dx,dy);
      const ux=length>0.01?dx/length:0,uy=length>0.01?dy/length:1;
      const shape=(size:number)=>{
        const point=(along:number,across:number)=>[x+(ux*along-uy*across)*size/view.width,y+(uy*along+ux*across)*size/view.height,z];
        const top=point(1,0),left=point(-.7,-.7),right=point(-.7,.7),notch=point(-.22,0);
        return [...top,...left,...notch,...top,...notch,...right];
      };
      if(Math.abs(x)<1.08 && Math.abs(y)<1.08){outline=shape(41);arrow=shape(33);}
    }
  }
  return { past, future, casing, outline, arrow };
}
