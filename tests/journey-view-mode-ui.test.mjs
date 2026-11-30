import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';

let bundleId=0;
async function loadJourneyViewer(){
  const id=bundleId++;
  await build({
    stdin:{contents:"export {JourneyViewer} from './modules/sky/JourneyViewer.tsx';",resolveDir:process.cwd(),loader:'tsx'},
    outfile:`.openai/journey-view-mode-test-${id}/JourneyViewer.js`,bundle:true,format:'esm',platform:'node',
    packages:'external',jsx:'automatic',loader:{'.css':'empty'},
    plugins:[{name:'journey-view-mode-ui-test-doubles',setup(api){
      const stub=(suffix,contents,loader='js')=>{
        api.onResolve({filter:new RegExp(suffix)},()=>({path:suffix,namespace:'journey-view-mode-test'}));
        api.onLoad({filter:new RegExp(suffix),namespace:'journey-view-mode-test'},()=>({contents,loader,resolveDir:process.cwd()}));
      };
      stub('journeyPlayback',`
        export function createJourneyPlayback(){return {totalDistanceM:1000,segments:[{points:[{distanceM:0,coordinates:[103.57,30.9]}],startDistanceM:0,endDistanceM:1000}]};}
        export function getJourneyPlaybackFrame(model,distance){return {coordinates:[103.57+distance/100000,30.9],cameraCoordinates:[103.57,30.9],timeMs:1795917600000+distance*1000,distanceM:distance,elevationM:600,cameraElevationM:643,headingDeg:90,arrowHeadingDeg:90,cameraHeadingDeg:0,cameraTarget:[103.57,30.9],lookAt:[103.58,30.9],lookAtElevationM:600,cameraHeightM:43,cameraLagM:90,cameraTurnRadiusM:20,segmentIndex:0};}
        export function journeyCameraSettings(model,seconds,distance,mode){window.__viewModeCalls.push(mode);return {cameraHeightM:43,cameraLagM:distance,cameraMotion:undefined,mode};}
      `);
      stub('astronomy',`export function getObserverTimeZone(){return 'UTC';}`);
      stub('journeyCamera',`export const JOURNEY_CAMERA_DISTANCE_MAX_M=200,JOURNEY_CAMERA_DISTANCE_MIN_M=55,JOURNEY_CAMERA_DISTANCE_STEP_M=5,JOURNEY_CAMERA_LAG_M=90;export const normalizeJourneyCameraDistance=x=>Math.max(55,Math.min(200,Math.round(x/5)*5));`);
      stub('journeyClock',`export const journeyInstant=value=>Date.parse(value);export const journeyNextDay=()=>null;export const journeyTimeAt=(start,end,f)=>start+(end-start)*f;export const localMinute=value=>new Date(value).toISOString().slice(0,16);`);
      stub('JourneyStage',`
        import {useEffect,useRef} from 'react';
        const buffer={status:'ready',loaded:1,total:1,frameReady:true,frameDegraded:false,frameTerrainOnly:true,frameHasImagery:false,detailLoaded:1,detailTotal:1,minDetailZoom:10,throughDistanceM:1000,readyThroughDistanceM:1000,unavailableTiles:0};
        export function JourneyStage({progress,onCanvas,onBuffer,onImagery,onPresent,onFrame,captureFrames}){
          const canvas=useRef({width:320,height:180,getContext(){return {drawImage(){}}}});
          useEffect(()=>{onCanvas(canvas.current);onBuffer(buffer);onImagery('ready');return()=>onCanvas(null);},[onCanvas,onBuffer,onImagery]);
          useEffect(()=>{onPresent(progress);if(captureFrames)onFrame(canvas.current,progress);},[progress,captureFrames,onFrame,onPresent]);
          return null;
        }
      `,'tsx');
      stub('JourneySkyLayers',`import {useState} from 'react';export function useJourneySkyLayers(){return useState({sun:true,moon:true,constellations:false,milkyWay:false,constellationId:'all'});}export function JourneySkyLayers(){return null;}`,'tsx');
      stub('types',`export const plainText=value=>String(value??'');`);
      stub('journeyRecorder',`export async function startSkyJourneyRecording(){return {mimeType:'video/mp4',timedFrames:false,requestFrame:()=>true,pause(){},resume(){},stop:async()=>new Blob(['mp4'],{type:'video/mp4'}),cancel(){window.__recordingCancelled=true;}};}export async function saveSkyJourneyRecording(){}`);
      stub('delivery',`export function canShareGeneratedFile(){return true;}export async function deliverFile(){return 'done';}`);
    }}],
  });
  return (await import(`../.openai/journey-view-mode-test-${id}/JourneyViewer.js?bundle=${id}`)).JourneyViewer;
}

function installDom(){
  const {window,document}=parseHTML('<html><body></body></html>');
  window.localStorage={getItem(){return null;},setItem(){}};
  window.clearTimeout=globalThis.clearTimeout;window.setTimeout=globalThis.setTimeout;
  Object.defineProperty(globalThis,'window',{configurable:true,value:window});
  Object.defineProperty(globalThis,'document',{configurable:true,value:document});
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true,ResizeObserver:class{observe(){}disconnect(){}},
    requestAnimationFrame:callback=>setTimeout(()=>callback(performance.now()),8),cancelAnimationFrame:clearTimeout});
  const createElement=document.createElement.bind(document);
  document.createElement=(name,...args)=>{const element=createElement(name,...args);if(name==='canvas')element.getContext=()=>({drawImage(){}});return element;};
  window.__viewModeCalls=[];window.__recordingCancelled=false;
  return {window,document};
}

test('mode defaults north, switching retains scrub position, and recording locks both choices',async t=>{
  installDom();
  const React=await import('react'),{createRoot}=await import('react-dom/client'),JourneyViewer=await loadJourneyViewer();
  const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
  t.after(async()=>{await React.act(async()=>root.unmount());});
  const journey={name:'UI测试行程',segments:[[{coordinates:[103.57,30.9],timeMs:1795917600000},{coordinates:[103.58,30.9],timeMs:1795918600000}]]};
  const choices=[{id:'current',group:'当前',name:'测试图源',source:null}];
  await React.act(async()=>root.render(React.createElement(JourneyViewer,{journey,sourceChoices:choices,onClose(){}})));
  const north=host.querySelector('[role="group"][aria-label="行程视角"] button[aria-pressed="true"]');
  assert.equal(north?.textContent,'指北');
  assert.equal(host.querySelector('.journey-viewer').getAttribute('data-view-mode'),'north');

  const slider=host.querySelector('input[aria-label="行程进度"]');
  const sliderProps=slider[Object.keys(slider).find(key=>key.startsWith('__reactProps$'))];
  assert.equal(typeof sliderProps?.onChange,'function','the route range must stay connected to React progress state');
  await React.act(async()=>sliderProps.onChange({target:{value:'4200'}}));
  const progress=slider.value;
  const follow=host.querySelector('[role="group"][aria-label="行程视角"] button:nth-child(1)');
  const returnNorth=host.querySelector('[role="group"][aria-label="行程视角"] button:nth-child(2)');
  await React.act(async()=>follow.dispatchEvent(new window.Event('click',{bubbles:true})));
  assert.equal(host.querySelector('.journey-viewer').getAttribute('data-view-mode'),'follow');
  assert.equal(slider.value,progress,'switching camera modes must keep the selected route position');
  assert.equal(window.__viewModeCalls.at(-1),'follow');
  await React.act(async()=>returnNorth.dispatchEvent(new window.Event('click',{bubbles:true})));
  assert.equal(host.querySelector('.journey-viewer').getAttribute('data-view-mode'),'north');
  assert.equal(slider.value,progress);

  const record=host.querySelector('.journey-actions button:last-of-type');
  await React.act(async()=>{
    record.dispatchEvent(new window.Event('click',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,40));
  });
  assert.equal(host.querySelector('.journey-viewer').getAttribute('data-view-mode'),'north');
  assert.equal([...host.querySelectorAll('.journey-view-mode button')].every(button=>button.disabled),true);
});

test('north compass draws an N label and a distinct upward-pointing arrow',async()=>{
  const {drawNorthCompass}=await import('../modules/sky/journeyCompass.ts');
  const labels=[],points=[];
  const ctx={save(){},restore(){},beginPath(){},arc(){},fill(){},stroke(){},fillText(text,x,y){labels.push({text,x,y});},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},closePath(){}};
  drawNorthCompass(ctx,390,700);
  assert.deepEqual(labels.map(item=>item.text),['N']);
  assert.equal(points.length,4);
  assert.ok(points[0][1]<points[1][1]&&points[0][1]<points[3][1],'the arrow tip must point to the top of the canvas');
});
