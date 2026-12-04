import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { resolvedRouteTerminals } from './routeTerminals';
import { selectedEdgeData, syncSelectedEdges } from './selectedEdgeLayer';
import { syncTrackNotes } from './trackNotes';
import { invalidateOverlayData, syncOverlayData, syncPlaceLabelLayerOrder } from '../map/overlayData';
import { routeLineOpacityExpression, routeLineWidthExpression } from '../map/zoomLineWidth.ts';
import { createNavigationCueChevronImage } from '../guidance/navigationCueImage.ts';
import {
  syncRouteWarnings,
  type RouteWarning,
} from '../routeDisplay/RouteWarnings';
import type { FeatureCollection } from 'geojson';
import type { Coordinate } from '../navigation/types';
import type { ManualTrack, ScreenPoint } from './drawing';
import type { TrackStyle } from './style';
import { metricLineParts } from '../routeAnalysis/metrics';
import { profilePreviewIndex, profilePreviewMoves } from './profilePreviewGeometry';
import { sameTrackFeature } from './trackFeatureDiff';
import { SegmentHandleCache } from './SegmentHandleCache';
import { cameraDetailZoom } from '../map/cameraDetailZoom';
import { prepareVisibleNodeMove, moves as visibleNodeMoves } from './visibleNodeMove';
import type { SnapViewport } from './snapping';
import { pickLinePoint, type TrackLinePoint } from './linePoint';
import {
  pickTrackContinuation,
  TRACK_CONTINUATION_TOLERANCE,
  type TrackContinuationHit,
} from './prepareTrackContinuation';
import { withTerrainProjectionScope } from '../map/terrainProjectionScope';
import type { TrackEdgeColors } from './edgeColors';
import {
  DRAFT_ID,
  equalCoordinate,
  type TrackNode,
} from './editing';
import {
  draftTrackRenderItem,
  savedTrackRenderItem,
  trackLineFeatures,
  trackNodeFeatures,
  trackRendersNodes,
} from './trackFeatures';
export type TrackOverlay = {
  analysisMarkers?: RouteWarning[];
  analysisParts?: {
    trackId: string;
    parts: ReturnType<typeof metricLineParts>;
    sourceSegments?: Coordinate[][];
    profileSegments?: Coordinate[][];
  };
  saved: ManualTrack[];
  draft: Coordinate[][];
  draftEdgeColors?: TrackEdgeColors;
  visible: boolean;
  style: TrackStyle;
  nodes: Coordinate[];
  selectedId?: string | null;
  reversed?: boolean;
  drawing?: boolean;
  connecting?: boolean;
  editing?: boolean;
  snapTargets?: boolean;
  movableTrackId?: string | null;
  alternativeId?: string;
  activeNode?: TrackNode | null;
  nodeSelection?: { trackId: string; points: Coordinate[] };
  linePoint?: TrackLinePoint | null;
  preview?: { node: TrackNode; coordinate: Coordinate } | null;
};
const EMPTY_NODE_COORDINATES: Coordinate[] = [];
const TRACK_LAYER_IDS = [
  'manual-track-outline',
  'manual-track-line',
  'manual-track-node',
  'manual-track-selected-node',
  'manual-track-endpoint-label',
  'track-line-selection-halo',
  'track-line-selection',
];
export class TrackLayer {
  private state: TrackOverlay | null = null;
  private baselineSource: GeoJSONSource | null = null;
  private baselineFeatures = new Map<string | number, FeatureCollection['features'][number]>();
  private trackFeatureIds = new Map<string, Set<string | number>>();
  private nodeFeatures = new Map<string, Set<string | number>>();
  private lineFeatures = new Map<string, Set<string | number>>();
  private nodePreviewGeometryIndexed = false;
  private activePreview: TrackOverlay['preview'] = null;
  private selectedEdgeSource: GeoJSONSource | null = null;
  private trackNotesSource: GeoJSONSource | null = null;
  private routeWarningsSource: GeoJSONSource | null = null;
  private lineSelectionSource: GeoJSONSource | null = null;
  private selectedEdgeTrackId: string | null = null;
  private selectedEdgeGeometry: FeatureCollection['features'][number]['geometry'] | null = null;
  private selectedEdgeBaseline: FeatureCollection | null = null;
  private previewRevision = 0;
  private recoveryAttempted = new WeakSet<GeoJSONSource>();
  private projectionValid = false;
  private projectionEpoch = 0;
  private handleCameraKey = '';
  private handleCameraEpoch = 0;
  private handleCache = new SegmentHandleCache();
  constructor(private map: MapLibreMap, private getViewport: () => SnapViewport | null = () => null) {
    if (typeof map.getZoom === 'function') cameraDetailZoom(map);
    // MapLibre emits source errors after catching worker failures; updateData's
    // promise may resolve. Retry once per source/sync, never an unbounded loop.
    map.on?.('error', event => {
      const id = (event as { sourceId?: string }).sourceId;
      if (id !== 'manual-tracks' && id !== 'manual-track-selection-edge') return;
      const source = map.getSource(id) as GeoJSONSource | undefined;
      const expected = id === 'manual-tracks' ? this.baselineSource : this.selectedEdgeSource;
      if (!source || source !== expected || this.recoveryAttempted.has(source)) return;
      this.recoveryAttempted.add(source);
      // A synchronous failure can arrive before the new canonical indexes commit.
      queueMicrotask(() => {
        if (map.getSource(id) !== source) return;
        if (id === 'manual-tracks') this.restoreCanonicalBaseline(source, 'Could not restore route source after worker error');
        else if (this.selectedEdgeBaseline) {
          invalidateOverlayData(map, id);
          void source.setData(this.selectedEdgeBaseline).then(() => {
            if (map.getSource(id) === source) this.previewSelectedEdge(this.activePreview, this.previewRevision);
          }).catch(error => console.warn('Could not restore selection after worker error', error));
        }
      });
    });
    // Handle visibility is selected by screen-space spacing, so camera movement
    // invalidates the result even when route geometry itself has not changed.
    map.on?.('movestart', () => {
      this.projectionValid = false;
      this.projectionEpoch++;
    });
    map.on?.('styledata', () => {
      const source = map.getSource('manual-tracks');
      if (
        source !== this.baselineSource ||
        TRACK_LAYER_IDS.some((id) => !map.getLayer(id))
      ) this.invalidateProjectedHandles();
    });
    map.on?.('webglcontextlost', () => this.invalidateProjectedHandles());
    map.on?.('webglcontextrestored', () => this.invalidateProjectedHandles());
    map.on?.('terrain', () => this.invalidateProjectedHandles());
    map.on?.('resize', () => this.invalidateProjectedHandles());
    map.on?.('sourcedata', (event) => {
      const terrainSource = map.getTerrain()?.source;
      if (terrainSource && event.sourceId === terrainSource) this.invalidateProjectedHandles();
    });
  }
  pickLine(point: ScreenPoint): TrackLinePoint | null {
    const id = this.pickTrack(point),
      state = this.state;
    if (!id || !state?.visible || id === 'live-recording') return null;
    const segments =
      id === DRAFT_ID
        ? state.draft
        : state.saved.find((t) => t.id === id)?.segments;
    return segments
      ? pickLinePoint(id, segments, point, (p) => this.map.project(p))
      : null;
  }
  pickNode(
    point: ScreenPoint,
    accept?: (node: TrackNode) => boolean,
    radius = 22,
  ): TrackNode | null {
    if (!this.map.getLayer('manual-track-node')) return null;
    const hits = this.map
      .queryRenderedFeatures(
        [
          [point.x - 22, point.y - 22],
          [point.x + 22, point.y + 22],
        ],
        { layers: ['manual-track-node'] },
      )
      .map((feature) => {
        const p = feature.properties;
        const coordinate: Coordinate = [Number(p.nodeLng ?? p.lng), Number(p.nodeLat ?? p.lat)];
        const screen = this.map.project([Number(p.lng), Number(p.lat)]);
        return {
          trackId: String(p.trackId),
          coordinate,
          distance: Math.hypot(screen.x - point.x, screen.y - point.y),
        };
      })
      .filter((hit) => hit.distance <= radius && (!accept || accept(hit)))
      .sort((a, b) => a.distance - b.distance || a.trackId.localeCompare(b.trackId) ||
        a.coordinate[1] - b.coordinate[1] || a.coordinate[0] - b.coordinate[0]);
    return hits[0] ?? null;
  }
  /** Capture the rendered control nodes once, before either pane changes selection. */
  pickEditableNode(point: ScreenPoint, accept?: (node: TrackNode) => boolean): TrackNode | null {
    const node = this.pickNode(point, accept);
    if (!node) return null;
    const segments = node.trackId === DRAFT_ID ? this.state?.draft
      : this.state?.saved.find(track => String(track.id) === node.trackId)?.segments;
    if (!segments) return node;
    const controls = this.handleCache.boundaryControls(node.trackId);
    for (const id of this.trackFeatureIds.get(node.trackId) ?? []) {
      const feature = this.baselineFeatures.get(id);
      if (feature?.geometry.type !== 'Point') continue;
      const props = feature.properties ?? {};
      controls.push([Number(props.nodeLng ?? props.lng), Number(props.nodeLat ?? props.lat)]);
    }
    const controlMove = prepareVisibleNodeMove(segments, node.coordinate, controls);
    return controlMove ? { ...node, controlMove } : node;
  }
  pickTrack(point: ScreenPoint): string | null {
    const node = this.pickNode(point);
    if (node) return node.trackId;
    if (!this.map.getLayer('manual-track-line')) return null;
    const hits = this.map.queryRenderedFeatures(
      [
        [point.x - 10, point.y - 10],
        [point.x + 10, point.y + 10],
      ],
      { layers: ['manual-track-line'] },
    );
    return hits[0]?.properties.trackId ?? null;
  }
  /** Refine only saved lines that MapLibre rendered near this tap. */
  pickContinuation(point: ScreenPoint): TrackContinuationHit | null {
    const state = this.state;
    if (!state?.visible) return null;
    let hits: ReturnType<MapLibreMap['queryRenderedFeatures']>;
    try {
      if (!this.map.getLayer('manual-track-line')) return null;
      hits = this.map.queryRenderedFeatures(
        [
          [point.x - TRACK_CONTINUATION_TOLERANCE, point.y - TRACK_CONTINUATION_TOLERANCE],
          [point.x + TRACK_CONTINUATION_TOLERANCE, point.y + TRACK_CONTINUATION_TOLERANCE],
        ],
        { layers: ['manual-track-line'] },
      );
    } catch {
      return null;
    }
    if (!hits.length) return null;

    const renderedIds = new Set<string>();
    for (const feature of hits) {
      const id = feature.properties?.trackId;
      if (id !== undefined && id !== null) renderedIds.add(String(id));
    }
    if (!renderedIds.size) return null;
    const candidates = state.saved.filter((track) =>
      !track.hidden && track.id !== DRAFT_ID && track.id !== 'live-recording' &&
      renderedIds.has(String(track.id)),
    );
    if (!candidates.length) return null;

    return withTerrainProjectionScope(this.map, () =>
      pickTrackContinuation(
        candidates,
        point,
        (coordinate) => this.map.project(coordinate),
        { draftEmpty: true, tolerance: TRACK_CONTINUATION_TOLERANCE },
      ),
    );
  }
  sync(state: TrackOverlay) {
    this.recoveryAttempted = new WeakSet();
    if (this.canSkipUnchangedBrowseSync(state)) {
      syncPlaceLabelLayerOrder(this.map);
      return;
    }
    const previous = this.state;
    const hadActivePreview = !!this.activePreview;
    if (hadActivePreview) this.preview(null);
    if (
      !hadActivePreview &&
      previous &&
      this.projectionValid &&
      !this.map.isMoving?.() &&
      this.canPatchActiveNode(previous, state)
    ) {
      const source = this.map.getSource('manual-tracks') as GeoJSONSource | undefined;
      const layersIntact = TRACK_LAYER_IDS.every((id) => this.map.getLayer(id));
      if (source && source === this.baselineSource && layersIntact && typeof source.updateData === 'function') {
        this.state = state;
        if (this.patchActiveNode(source, previous.activeNode, state.activeNode)) {
          // Selection geometry is independent, but syncing it here preserves
          // correctness if its source was replaced between layer syncs.
          syncSelectedEdges(this.map, state);
          const selectedEdges = selectedEdgeData(state);
          this.selectedEdgeBaseline = selectedEdges;
          this.selectedEdgeSource = this.map.getSource('manual-track-selection-edge') as GeoJSONSource | undefined ?? null;
          this.selectedEdgeTrackId = state.nodeSelection?.trackId ?? null;
          this.selectedEdgeGeometry = selectedEdges.features[0]?.geometry ?? null;
          return;
        }
      }
    }
    if (
      !hadActivePreview && previous && this.projectionValid && !this.map.isMoving?.() &&
      this.canPatchSingleTrack(previous, state)
    ) {
      const source = this.map.getSource('manual-tracks') as GeoJSONSource | undefined;
      if (source && source === this.baselineSource && TRACK_LAYER_IDS.every((id) => this.map.getLayer(id)) && typeof source.updateData === 'function' && this.patchSingleTrack(source, previous, state)) return;
    }
    if (
      !hadActivePreview && previous && this.projectionValid && !this.map.isMoving?.() &&
      this.canPatchHandleVisibility(previous, state)
    ) {
      const source = this.map.getSource('manual-tracks') as GeoJSONSource | undefined;
      if (source && source === this.baselineSource && TRACK_LAYER_IDS.every((id) => this.map.getLayer(id)) && typeof source.updateData === 'function' && this.patchHandleVisibility(source, previous, state)) return;
    }
    syncRouteWarnings(this.map, state.analysisMarkers ?? []);
    this.state = state;
    const m = this.map;
    if (!m.getSource('manual-tracks'))
      m.addSource('manual-tracks', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    if (!m.getLayer('manual-track-line')) {
      m.addLayer({
        id: 'manual-track-outline',
        type: 'line',
        source: 'manual-tracks',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['get', 'selected'], '#ffffff', '#0a141c'],
          'line-opacity': routeLineOpacityExpression(['*', 0.88, ['get', 'opacity']]),
          'line-width': routeLineWidthExpression([
            '+', ['get', 'width'], ['case', ['get', 'selected'], 4, 3],
          ]),
        },
      });
      m.addLayer({
        id: 'manual-track-line',
        type: 'line',
        source: 'manual-tracks',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': routeLineOpacityExpression(['get', 'opacity']),
          'line-width': routeLineWidthExpression(['get', 'width']),
        },
      });
      if (m.hasImage && m.addImage) {
        if (!m.hasImage('manual-track-flow-chevron')) {
          const chevron = createNavigationCueChevronImage('#ffffff');
          if (chevron) m.addImage('manual-track-flow-chevron', chevron, { pixelRatio: 2, sdf: false });
        }
        m.addLayer({
          id: 'manual-track-chevrons',
          type: 'symbol',
          source: 'manual-tracks',
          filter: ['==', ['geometry-type'], 'LineString'],
          layout: {
            'symbol-placement': 'line',
            'symbol-spacing': 84,
            'icon-image': 'manual-track-flow-chevron',
            'icon-size': 0.52,
            'icon-rotation-alignment': 'map',
            'icon-pitch-alignment': 'map',
            'icon-allow-overlap': false,
            'icon-ignore-placement': true,
          },
          paint: {
            'icon-opacity': routeLineOpacityExpression(['*', ['coalesce', ['get', 'opacity'], 1], 0.82]),
          },
        });
      }
      m.addLayer({
        id: 'manual-track-node',
        type: 'circle',
        source: 'manual-tracks',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': ['/', ['coalesce', ['get', 'pointSize'], 8], 2],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.8,
        },
      });
      m.addLayer({
        id: 'manual-track-selected-node',
        type: 'circle',
        source: 'manual-tracks',
        filter: [
          'all',
          ['==', ['geometry-type'], 'Point'],
          ['==', ['get', 'active'], true],
        ],
        paint: {
          'circle-radius': ['/', ['coalesce', ['get', 'pointSize'], 8], 2],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
          'circle-pitch-alignment': 'viewport',
          'circle-pitch-scale': 'viewport',
        },
      });
      m.addLayer({
        id: 'manual-track-endpoint-label',
        type: 'symbol',
        source: 'manual-tracks',
        filter: ['has', 'endpointLabel'],
        layout: {
          'text-field': ['get', 'endpointLabel'],
          'text-size': 12,
          'text-font': ['Noto Sans Regular'],
          'text-anchor': 'bottom',
          'text-offset': [0, -1],
          'text-max-width': 12,
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#fff5cf',
          'text-halo-color': '#0e161d',
          'text-halo-width': 2.4,
        },
      });
    }
    const renderItems = state.visible
      ? [...state.saved.map(savedTrackRenderItem), draftTrackRenderItem(state)]
      : [];
    const data: FeatureCollection = {
      type: 'FeatureCollection',
      features: renderItems.flatMap((item) => trackLineFeatures(item, state)),
    };
    if (state.visible) {
      // Endpoint labels also belong to selection mode, not only editable node handles.
      if (state.editing === false && state.selectedId) {
        const selected = state.selectedId === DRAFT_ID ? { id:DRAFT_ID, segments:state.draft } : state.saved.find(t => t.id === state.selectedId);
        if (selected) {
          const ends = resolvedRouteTerminals(selected);
          if (state.reversed) ends.reverse();
          ends.forEach((coordinates, i) => { if (coordinates) data.features.push({type:'Feature', properties:{ trackId:selected.id, selected:true, color:i ? '#db7829' : '#16824b', endpointLabel:i ? '终点' : '起点', lng:coordinates[0], lat:coordinates[1] }, geometry:{type:'Point', coordinates}}); });
        }
      }
      for (const item of renderItems) {
        if (!trackRendersNodes(item, state)) continue;
        const track = item.track;
        const [routeStart, routeEnd] = resolvedRouteTerminals(track);
        const positions = this.routeHandles(
          String(track.id),
          track.segments,
          track.nodes ?? EMPTY_NODE_COORDINATES,
          track.id === state.selectedId || !!state.connecting ||
            (!!state.snapTargets && track.id !== DRAFT_ID && !track.hidden && track.source !== 'recorded' && track.samples === undefined),
        );
        for(const terminal of [routeStart,routeEnd]) if(terminal && !positions.some(point=>equalCoordinate(point,terminal)))positions.push(terminal);
        if (
          state.activeNode?.trackId === track.id &&
          !positions.some((p) =>
            equalCoordinate(p, state.activeNode!.coordinate),
          ) &&
          track.segments.some((s) =>
            s.some((p) => equalCoordinate(p, state.activeNode!.coordinate)),
          )
        )
          positions.push(state.activeNode.coordinate);
        data.features.push(...trackNodeFeatures(item, state, this.visiblePositions(positions)));
      }
    }
    // Stable per-track IDs let a one-route edit add/remove only that route's features.
    const baselineFeatures = new Map<string | number, FeatureCollection['features'][number]>();
    const nodeFeatures = new Map<string, Set<string | number>>();
    const lineFeatures = new Map<string, Set<string | number>>();
    const trackFeatureIds = new Map<string, Set<string | number>>();
    assignTrackFeatureIds(data.features);
    for (const feature of data.features) indexFeature(
      feature, baselineFeatures, trackFeatureIds, nodeFeatures, lineFeatures, state.editing !== false,
    );
    this.baselineFeatures = baselineFeatures;
    this.trackFeatureIds = trackFeatureIds;
    this.nodeFeatures = nodeFeatures;
    this.lineFeatures = lineFeatures;
    this.nodePreviewGeometryIndexed = state.editing !== false;
    syncSelectedEdges(m, state);
    const selectedEdges = selectedEdgeData(state);
    this.selectedEdgeBaseline = selectedEdges;
    this.selectedEdgeSource = m.getSource('manual-track-selection-edge') as GeoJSONSource | undefined ?? null;
    this.selectedEdgeTrackId = state.nodeSelection?.trackId ?? null;
    this.selectedEdgeGeometry = selectedEdges.features[0]?.geometry ?? null;
    syncTrackNotes(m, state.visible ? state.saved : []);
    syncOverlayData(m, 'manual-tracks', data);
    this.baselineSource = m.getSource('manual-tracks') as GeoJSONSource | undefined ?? null;
    if (!m.getSource('track-line-selection'))
      m.addSource('track-line-selection', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    if (!m.getLayer('track-line-selection-halo'))
      m.addLayer({
        id: 'track-line-selection-halo', type: 'circle', source: 'track-line-selection',
        paint: {
          'circle-radius': 10, 'circle-color': '#20b978', 'circle-opacity': 0.25,
          'circle-blur': 0.35, 'circle-pitch-alignment': 'viewport', 'circle-pitch-scale': 'viewport',
        },
      });
    if (!m.getLayer('track-line-selection'))
      m.addLayer({
        id: 'track-line-selection',
        type: 'circle',
        source: 'track-line-selection',
        paint: {
          'circle-color': '#20dc84',
          'circle-radius': 5,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
          'circle-pitch-alignment': 'viewport',
          'circle-pitch-scale': 'viewport',
        },
      });
    syncOverlayData(m, 'track-line-selection', {
      type: 'FeatureCollection',
      features:
        state.visible && state.linePoint
          ? [
              {
                type: 'Feature',
                properties: {},
                geometry: {
                  type: 'Point',
                  coordinates: state.linePoint.coordinate,
                },
              },
            ]
          : [],
    });
    this.trackNotesSource = m.getSource('manual-track-notes') as GeoJSONSource | undefined ?? null;
    this.routeWarningsSource = m.getSource('route-grade-warnings') as GeoJSONSource | undefined ?? null;
    this.lineSelectionSource = m.getSource('track-line-selection') as GeoJSONSource | undefined ?? null;
    const currentTrackIds = new Set(state.saved.map((track) => String(track.id)));
    currentTrackIds.add(DRAFT_ID);
    this.handleCache.retain(currentTrackIds);
    this.projectionValid = !this.map.isMoving?.();
  }

  private invalidateProjectedHandles() {
    this.projectionValid = false;
    this.projectionEpoch++;
  }

  private canSkipUnchangedBrowseSync(state: TrackOverlay) {
    if (state !== this.state || state.editing !== false || this.activePreview || !this.baselineSource ||
      this.map.getSource('manual-tracks') !== this.baselineSource ||
      this.map.getSource('manual-track-selection-edge') !== this.selectedEdgeSource ||
      this.map.getSource('manual-track-notes') !== this.trackNotesSource ||
      this.map.getSource('route-grade-warnings') !== this.routeWarningsSource ||
      this.map.getSource('track-line-selection') !== this.lineSelectionSource ||
      !this.map.getLayer('manual-track-selection-edge') ||
      TRACK_LAYER_IDS.some(id => !this.map.getLayer(id)) ||
      !this.map.getLayer('manual-track-notes-line') ||
      !this.map.getLayer('manual-track-notes-point') ||
      !this.map.getLayer('route-grade-warning-dot') ||
      !this.map.getLayer('route-grade-warning-label')) return false;
    return true;
  }

  private routeHandles(
    trackId: string,
    segments: Coordinate[][],
    explicit: Coordinate[],
    expanded: boolean,
  ) {
    const moving = this.map.isMoving?.() ?? false;
    const viewport = this.getViewport();
    let epoch = this.projectionEpoch;
    if (viewport && this.map.getCenter && this.map.getZoom && this.map.getPitch && this.map.getBearing) {
      const center = this.map.getCenter();
      const cameraKey = [center.lng, center.lat, this.map.getZoom(), this.map.getPitch(),
        this.map.getBearing(), viewport.width, viewport.height].join(',');
      if (cameraKey !== this.handleCameraKey) {
        this.handleCameraKey = cameraKey;
        this.handleCameraEpoch++;
      }
      epoch = this.handleCameraEpoch;
    }
    return this.handleCache.get(
      trackId,
      segments,
      explicit,
      expanded,
      epoch,
      (point) => this.map.project(point),
      moving,
      // Pan/DEM corrections refresh projection, but only deliberate zoom
      // events (including the linked pane's intent) change editing detail.
      viewport ? { ...viewport, revision: 0 } : null,
      typeof this.map.getZoom === 'function' ? cameraDetailZoom(this.map) : undefined,
    );
  }

  private visiblePositions(positions: Coordinate[]) {
    const viewport = this.getViewport();
    if (!viewport) return positions;
    return positions.filter(point => {
      const screen = this.map.project(point);
      return Number.isFinite(screen.x) && Number.isFinite(screen.y) &&
        screen.x >= -24 && screen.x <= viewport.width + 24 &&
        screen.y >= -24 && screen.y <= viewport.height + 24;
    });
  }

  private canPatchActiveNode(previous: TrackOverlay, next: TrackOverlay) {
    if (
      previous.visible !== next.visible ||
      !sameDraft(previous.draft, next.draft) ||
      previous.draftEdgeColors !== next.draftEdgeColors ||
      previous.style !== next.style ||
      previous.nodes !== next.nodes ||
      previous.selectedId !== next.selectedId ||
      previous.reversed !== next.reversed ||
      previous.drawing !== next.drawing ||
      previous.connecting !== next.connecting ||
      previous.editing !== next.editing ||
      previous.snapTargets !== next.snapTargets ||
      previous.movableTrackId !== next.movableTrackId ||
      previous.alternativeId !== next.alternativeId ||
      previous.analysisMarkers !== next.analysisMarkers ||
      previous.analysisParts !== next.analysisParts ||
      previous.linePoint !== next.linePoint ||
      previous.preview !== next.preview ||
      previous.saved.length !== next.saved.length
    ) return false;
    for (let i = 0; i < previous.saved.length; i++) {
      if (previous.saved[i] !== next.saved[i]) return false;
    }
    return !sameTrackNode(previous.activeNode, next.activeNode);
  }

  private canPatchSingleTrack(previous: TrackOverlay, next: TrackOverlay) {
    if (!previous.visible || !next.visible || previous.editing !== true || next.editing !== true ||
      previous.visible !== next.visible || previous.selectedId !== next.selectedId ||
      previous.reversed !== next.reversed || previous.drawing !== next.drawing || previous.connecting !== next.connecting ||
      previous.editing !== next.editing || previous.snapTargets !== next.snapTargets || previous.movableTrackId !== next.movableTrackId ||
      previous.alternativeId !== next.alternativeId || previous.analysisMarkers !== next.analysisMarkers ||
      previous.analysisParts !== next.analysisParts || previous.linePoint !== next.linePoint || previous.preview !== next.preview ||
      previous.saved.length !== next.saved.length || this.activePreview || this.map.isMoving?.()) return false;
    const emptyDraft = previous.draft.length === 0 && next.draft.length === 0;
    if (!sameDraft(previous.draft, next.draft)) return false;
    // For a saved-route edit, composeTrackOverlay creates a fresh empty draft
    // and mirrors the edited track's style/nodes at the overlay level. Those
    // fields render only the empty draft; the changed saved track carries its
    // own authoritative style and nodes into buildTrackFeatures.
    if (!emptyDraft && (previous.draftEdgeColors !== next.draftEdgeColors || previous.style !== next.style || previous.nodes !== next.nodes)) return false;
    let changed = -1;
    for (let i = 0; i < previous.saved.length; i++) {
      if (previous.saved[i]?.id !== next.saved[i]?.id) return false;
      if (previous.saved[i] !== next.saved[i]) {
        if (changed !== -1) return false;
        changed = i;
      }
    }
    if (changed < 0) return false;
    const id = String(next.saved[changed].id);
    if (previous.activeNode?.trackId !== undefined && previous.activeNode.trackId !== id) return false;
    if (next.activeNode?.trackId !== undefined && next.activeNode.trackId !== id) return false;
    return true;
  }

  /** Branch mode changes which node handles are visible, but never change route lines. */
  private canPatchHandleVisibility(previous: TrackOverlay, next: TrackOverlay) {
    if (!previous.visible || !next.visible || previous.editing === false || next.editing === false ||
      previous.visible !== next.visible || previous.editing !== next.editing ||
      previous.selectedId !== next.selectedId || previous.reversed !== next.reversed ||
      previous.drawing !== next.drawing || previous.alternativeId !== next.alternativeId ||
      previous.analysisMarkers !== next.analysisMarkers || previous.analysisParts !== next.analysisParts ||
      previous.linePoint !== next.linePoint || previous.preview !== next.preview ||
      previous.saved.length !== next.saved.length || !sameDraft(previous.draft, next.draft) ||
      previous.style !== next.style ||
      previous.nodes !== next.nodes) return false;
    let changedTrack: ManualTrack | null = null;
    for (let i = 0; i < previous.saved.length; i++) {
      if (previous.saved[i]?.id !== next.saved[i]?.id) return false;
      if (previous.saved[i] !== next.saved[i]) {
        if (changedTrack || !sameApartFromEmptyBranch(previous.saved[i], next.saved[i], previous.activeNode?.coordinate ?? next.activeNode?.coordinate)) return false;
        changedTrack = next.saved[i];
      }
    }
    if (previous.draftEdgeColors !== next.draftEdgeColors && (!changedTrack || previous.draft.length > 0 || next.draft.length > 0)) return false;
    return previous.connecting !== next.connecting || previous.snapTargets !== next.snapTargets ||
      previous.movableTrackId !== next.movableTrackId || !sameTrackNode(previous.activeNode, next.activeNode) ||
      previous.nodeSelection !== next.nodeSelection;
  }

  private patchHandleVisibility(source: GeoJSONSource, previous: TrackOverlay, next: TrackOverlay) {
    const candidates = [...next.saved.map(savedTrackRenderItem), draftTrackRenderItem(next)];
    const activeChangedIds = new Set<string>();
    if (!sameTrackNode(previous.activeNode, next.activeNode)) {
      if (previous.activeNode) activeChangedIds.add(previous.activeNode.trackId);
      if (next.activeNode) activeChangedIds.add(next.activeNode.trackId);
    }
    const changed = candidates.filter(({ track }) => {
      const before = track.id === DRAFT_ID ? draftTrackRenderItem(previous) : savedTrackRenderItem(previous.saved.find((item) => item.id === track.id)!);
      const wasRendered = trackRendersNodes(before, previous);
      const nowRendered = trackRendersNodes(track.id === DRAFT_ID ? draftTrackRenderItem(next) : savedTrackRenderItem(track), next);
      const wasExpanded = before.track.id === previous.selectedId || !!previous.connecting || (!!previous.snapTargets && before.track.id !== DRAFT_ID && !before.track.hidden && before.track.source !== 'recorded' && before.track.samples === undefined);
      const isExpanded = track.id === next.selectedId || !!next.connecting || (!!next.snapTargets && track.id !== DRAFT_ID && !track.hidden && track.source !== 'recorded' && track.samples === undefined);
      return wasRendered !== nowRendered || wasExpanded !== isExpanded || activeChangedIds.has(String(track.id));
    });
    const replacements = changed.map(({ track, draft }) => {
      const item = draft ? draftTrackRenderItem(next) : savedTrackRenderItem(track);
      const [start, end] = resolvedRouteTerminals(track);
      const positions = this.routeHandles(String(track.id), track.segments, track.nodes ?? EMPTY_NODE_COORDINATES,
        track.id === next.selectedId || !!next.connecting || (!!next.snapTargets && track.id !== DRAFT_ID && !track.hidden && track.source !== 'recorded' && track.samples === undefined));
      for (const terminal of [start, end]) if (terminal && !positions.some((point) => equalCoordinate(point, terminal))) positions.push(terminal);
      if (next.activeNode?.trackId === track.id && !positions.some((point) => equalCoordinate(point, next.activeNode!.coordinate)) && track.segments.some((segment) => segment.some((point) => equalCoordinate(point, next.activeNode!.coordinate)))) positions.push(next.activeNode.coordinate);
      return { id: String(track.id), features: trackRendersNodes(item, next) ? trackNodeFeatures(item, next, this.visiblePositions(positions)) : [] };
    });
    const remove: (string | number)[] = [];
    const add: FeatureCollection['features'][number][] = [];
    for (const { id, features } of replacements) {
      const oldIds = [...(this.trackFeatureIds.get(id) ?? [])].filter((featureId) => this.baselineFeatures.get(featureId)?.geometry.type === 'Point');
      remove.push(...oldIds);
      for (const featureId of oldIds) {
        const old = this.baselineFeatures.get(featureId);
        if (old) unindexFeature(old, this.nodeFeatures, this.lineFeatures);
        this.baselineFeatures.delete(featureId);
        this.trackFeatureIds.get(id)?.delete(featureId);
      }
      assignTrackFeatureIds(features);
      add.push(...features);
      for (const feature of features) indexFeature(feature, this.baselineFeatures, this.trackFeatureIds, this.nodeFeatures, this.lineFeatures);
    }
    if (remove.length || add.length) {
      invalidateOverlayData(this.map, 'manual-tracks');
      try {
        void source.updateData({ remove, add }).catch((error) => {
          if (this.map.getSource('manual-tracks') !== source) return;
          this.restoreCanonicalBaseline(source, 'Could not restore branch handle baseline');
          console.warn('Could not patch branch handles', error);
        });
      } catch {
        return false;
      }
    }
    this.state = next;
    syncSelectedEdges(this.map, next);
    const selectedEdges = selectedEdgeData(next);
    this.selectedEdgeBaseline = selectedEdges;
    this.selectedEdgeSource = this.map.getSource('manual-track-selection-edge') as GeoJSONSource | undefined ?? null;
    this.selectedEdgeTrackId = next.nodeSelection?.trackId ?? null;
    this.selectedEdgeGeometry = selectedEdges.features[0]?.geometry ?? null;
    return true;
  }

  private patchSingleTrack(source: GeoJSONSource, previous: TrackOverlay, next: TrackOverlay) {
    if (typeof source.updateData !== 'function') return false;
    const changedIndex = previous.saved.findIndex((track, index) => track !== next.saved[index]);
    if (changedIndex < 0) return false;
    const id = String(next.saved[changedIndex].id);
    const replacement = this.buildTrackFeatures(next.saved[changedIndex], next);
    const oldIds = [...(this.trackFeatureIds.get(id) ?? [])];
    const nextIds = new Set(replacement.map(feature => feature.id!));
    const remove = oldIds.filter(featureId => !nextIds.has(featureId));
    const add = replacement.filter(feature => {
      const old = this.baselineFeatures.get(feature.id!);
      if (old && sameTrackFeature(old, feature)) return false;
      if (old) remove.push(feature.id!);
      return true;
    });
    // Invalidate the complete-collection snapshot before mutating the live source.
    invalidateOverlayData(this.map, 'manual-tracks');
    try {
      if (remove.length || add.length) void source.updateData({ remove, add }).catch((error) => {
        if (this.map.getSource('manual-tracks') !== source) return;
        this.restoreCanonicalBaseline(source, 'Could not restore route edit baseline');
        console.warn('Could not patch edited route', error);
      });
    } catch {
      return false;
    }
    for (const featureId of remove) {
      const feature = this.baselineFeatures.get(featureId);
      if (feature) unindexFeature(feature, this.nodeFeatures, this.lineFeatures);
      this.baselineFeatures.delete(featureId);
      this.trackFeatureIds.get(id)?.delete(featureId);
    }
    for (const feature of add) indexFeature(feature, this.baselineFeatures, this.trackFeatureIds, this.nodeFeatures, this.lineFeatures);
    this.state = next;
    syncSelectedEdges(this.map, next);
    const selectedEdges = selectedEdgeData(next);
    this.selectedEdgeBaseline = selectedEdges;
    this.selectedEdgeSource = this.map.getSource('manual-track-selection-edge') as GeoJSONSource | undefined ?? null;
    this.selectedEdgeTrackId = next.nodeSelection?.trackId ?? null;
    this.selectedEdgeGeometry = selectedEdges.features[0]?.geometry ?? null;
    syncTrackNotes(this.map, next.saved);
    return true;
  }

  private buildTrackFeatures(track: ManualTrack, state: TrackOverlay) {
    const item = savedTrackRenderItem(track);
    const features = trackLineFeatures(item, state);
    if (trackRendersNodes(item, state)) {
      const [routeStart, routeEnd] = resolvedRouteTerminals(track);
      const positions = this.routeHandles(String(track.id), track.segments, track.nodes ?? EMPTY_NODE_COORDINATES,
        track.id === state.selectedId || !!state.connecting || (!!state.snapTargets && !track.hidden && track.source !== 'recorded' && track.samples === undefined));
      for (const terminal of [routeStart, routeEnd]) if (terminal && !positions.some((point) => equalCoordinate(point, terminal))) positions.push(terminal);
      if (state.activeNode?.trackId === track.id && !positions.some((point) => equalCoordinate(point, state.activeNode!.coordinate)) && track.segments.some((segment) => segment.some((point) => equalCoordinate(point, state.activeNode!.coordinate)))) positions.push(state.activeNode.coordinate);
      features.push(...trackNodeFeatures(item, state, this.visiblePositions(positions)));
    }
    assignTrackFeatureIds(features);
    return features;
  }

  private patchActiveNode(
    source: GeoJSONSource,
    previous: TrackOverlay['activeNode'],
    next: TrackOverlay['activeNode'],
  ) {
    const updates = new Map<string | number, boolean>();
    const mark = (node: TrackOverlay['activeNode'], active: boolean) => {
      if (!node) return;
      const ids = this.nodeFeatures.get(nodeKey(node.trackId, node.coordinate));
      if (!ids?.size) return;
      for (const id of ids) updates.set(id, active);
    };
    mark(previous, false);
    mark(next, true);
    // A missing new index means the full renderer may need to add a handle.
    if (next && !this.nodeFeatures.has(nodeKey(next.trackId, next.coordinate))) return false;
    if (!updates.size) return true;
    invalidateOverlayData(this.map, 'manual-tracks');
    const patch = [...updates].map(([id, active]) => {
      const feature = this.baselineFeatures.get(id);
      if (feature) feature.properties = { ...feature.properties, active };
      return { id, addOrUpdateProperties: [{ key: 'active', value: active }] };
    });
    void source.updateData({ update: patch }).catch((error) => {
      if (this.map.getSource('manual-tracks') !== source) return;
      this.restoreCanonicalBaseline(source, 'Could not restore active route node');
      console.warn('Could not patch active route node', error);
    });
    return true;
  }

  private restoreCanonicalBaseline(source: GeoJSONSource, warning: string) {
    invalidateOverlayData(this.map, 'manual-tracks');
    void source.setData({ type: 'FeatureCollection', features: [...this.baselineFeatures.values()] })
      .then(() => {
        if (this.map.getSource('manual-tracks') !== source) return;
        // setData replaces preview-mutated source data with canonical data.
        // Reapply whichever preview is current when the restore completes.
        const currentPreview = this.activePreview;
        if (currentPreview) this.preview(currentPreview, false);
      })
      .catch((error) => console.warn(warning, error));
  }

  /** Update only the currently dragged node's line and point features. */
  preview(preview: TrackOverlay['preview'], retryAfterRestore = true) {
    const revision = ++this.previewRevision;
    if (preview) this.ensureNodePreviewGeometryIndex();
    const source = this.map.getSource('manual-tracks') as GeoJSONSource | undefined;
    if (!source || source !== this.baselineSource || typeof source.updateData !== 'function') {
      this.activePreview = null;
      return;
    }
    const previous = this.activePreview;
    if (!previous && !preview) return;
    const currentMoves = this.previewMoves(preview);
    const previousMoves = this.previewMoves(previous);
    const affected = new Set<string | number>();
    for (const [item, pointMoves] of [[previous, previousMoves], [preview, currentMoves]] as const) {
      if (!item) continue;
      const keys = new Set([item.node.coordinate.join(','), ...pointMoves.keys()]);
      for (const key of keys) {
        const [lng, lat] = key.split(',').map(Number);
        const indexedKey = nodeKey(item.node.trackId, [lng, lat]);
        for (const id of this.lineFeatures.get(indexedKey) ?? []) affected.add(id);
        for (const id of this.nodeFeatures.get(indexedKey) ?? []) affected.add(id);
      }
    }
    const updates = new Map<string | number, {
      id: string | number;
      newGeometry?: FeatureCollection['features'][number]['geometry'];
      addOrUpdateProperties?: Array<{ key: string; value: unknown }>;
    }>();
    for (const id of affected) {
      const feature = this.baselineFeatures.get(id);
      if (!feature) continue;
      const current = preview?.node.trackId === String(feature.properties?.trackId) ? preview : null;
      if (feature.geometry.type === 'MultiLineString') {
        updates.set(id, { id, newGeometry: current
          ? moveGeometryCoordinates(feature.geometry, current.node.coordinate, current.coordinate, currentMoves)
          : feature.geometry });
      } else if (feature.geometry.type === 'Point') {
        const base = feature.geometry.coordinates as Coordinate;
        const point = current ? currentMoves.get(base.join(',')) ?? base : base;
        updates.set(id, {
          id, newGeometry: { type: 'Point', coordinates: point },
          addOrUpdateProperties: [{ key: 'lng', value: point[0] }, { key: 'lat', value: point[1] }],
        });
      }
    }
    this.activePreview = preview;
    if (updates.size) {
      void source.updateData({ update: [...updates.values()] }).catch(() => {
        if (this.map.getSource('manual-tracks') !== source) return;
        if (revision === this.previewRevision) this.activePreview = null;
        if (!retryAfterRestore) return;
        this.restoreCanonicalBaseline(source, 'Could not restore route preview baseline');
        const edgeSource = this.map.getSource('manual-track-selection-edge') as GeoJSONSource | undefined;
        if (edgeSource && edgeSource === this.selectedEdgeSource && this.selectedEdgeBaseline) {
          void edgeSource.setData(this.selectedEdgeBaseline)
            .catch((error) => console.warn('Could not restore selected-edge preview baseline', error));
        }
      });
    }
    this.previewSelectedEdge(preview, revision);
  }

  private previewMoves(preview: TrackOverlay['preview']): ReadonlyMap<string, Coordinate> {
    if (!preview) return new Map();
    if (preview.node.controlMove) return visibleNodeMoves(preview.node.controlMove, preview.coordinate);
    const track = this.state?.saved.find(item => String(item.id) === preview.node.trackId);
    const analysis = this.state?.analysisParts;
    if (track && analysis?.trackId === preview.node.trackId &&
      analysis.sourceSegments === track.segments && analysis.profileSegments) {
      const index = profilePreviewIndex(track.segments, analysis.profileSegments, analysis);
      if (index) return profilePreviewMoves(index, preview.node.coordinate, preview.coordinate);
    }
    return new Map([[preview.node.coordinate.join(','), preview.coordinate]]);
  }

  private ensureNodePreviewGeometryIndex() {
    if (this.nodePreviewGeometryIndexed) return;
    this.nodeFeatures.clear();
    this.lineFeatures.clear();
    for (const feature of this.baselineFeatures.values())
      indexNodePreviewGeometry(feature, this.nodeFeatures, this.lineFeatures);
    this.nodePreviewGeometryIndexed = true;
  }

  private previewSelectedEdge(preview: TrackOverlay['preview'], revision: number) {
    const trackId = this.selectedEdgeTrackId,
      source = this.map.getSource('manual-track-selection-edge') as GeoJSONSource | undefined;
    if (
      !trackId ||
      !source ||
      source !== this.selectedEdgeSource ||
      !this.selectedEdgeGeometry ||
      this.selectedEdgeGeometry.type !== 'MultiLineString' ||
      typeof source.updateData !== 'function'
    ) return;
    const node = preview?.node.trackId === trackId ? preview.node : null;
    const geometry = node
      ? moveGeometryCoordinates(this.selectedEdgeGeometry, node.coordinate, preview!.coordinate, this.previewMoves(preview))
      : this.selectedEdgeGeometry;
    void source.updateData({
      update: [{ id: 'manual-track-selected-edge', newGeometry: geometry }],
    }).catch(() => {
      if (revision !== this.previewRevision || this.map.getSource('manual-track-selection-edge') !== source) return;
      if (this.selectedEdgeBaseline) {
        void source.setData(this.selectedEdgeBaseline)
          .catch((error) => console.warn('Could not restore selected-edge preview baseline', error));
      }
    });
  }
}

function sameApartFromEmptyBranch(previous: ManualTrack, next: ManualTrack, selected?: Coordinate) {
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
  keys.delete('segments');
  keys.delete('edgeColors');
  keys.delete('edgeNotes');
  for (const key of keys) if (previous[key as keyof ManualTrack] !== next[key as keyof ManualTrack]) return false;
  const samePrefix = (a: Coordinate[][], b: Coordinate[][]) => a.length === b.length && a.every((line, i) => line === b[i]);
  const opened = next.segments.length === previous.segments.length + 1 &&
    samePrefix(previous.segments, next.segments.slice(0, -1)) && next.segments.at(-1)?.length === 1 &&
    !!selected && equalCoordinate(next.segments.at(-1)![0], selected);
  const closed = previous.segments.length === next.segments.length + 1 &&
    samePrefix(next.segments, previous.segments.slice(0, -1)) && previous.segments.at(-1)?.length === 1 &&
    !!selected && equalCoordinate(previous.segments.at(-1)![0], selected);
  if (!opened && !closed) return false;
  const alignedRows = (a: unknown[] | undefined, b: unknown[] | undefined) => {
    if (a === b) return true;
    if (a && b && b.length === a.length + 1 && a.every((row, i) => row === b[i])) {
      const last = b[b.length - 1];
      return Array.isArray(last) && last.length === 0;
    }
    if (a && b && a.length === b.length + 1 && b.every((row, i) => row === a[i])) {
      const last = a[a.length - 1];
      return Array.isArray(last) && last.length === 0;
    }
    return false;
  };
  return alignedRows(previous.edgeColors, next.edgeColors) && alignedRows(previous.edgeNotes, next.edgeNotes);
}

function nodeKey(trackId: string, coordinate: Coordinate) {
  return `${trackId}\u0000${coordinate[0]}\u0000${coordinate[1]}`;
}

function sameTrackNode(a: TrackOverlay['activeNode'], b: TrackOverlay['activeNode']) {
  return a === b || (!!a && !!b && a.trackId === b.trackId && equalCoordinate(a.coordinate, b.coordinate));
}

function sameDraft(a: Coordinate[][], b: Coordinate[][]) {
  return a === b || (a.length === 0 && b.length === 0);
}

function addIndexed(index: Map<string, Set<string | number>>, key: string, id: string | number) {
  let ids = index.get(key);
  if (!ids) index.set(key, (ids = new Set()));
  ids.add(id);
}

function removeIndexed(index: Map<string, Set<string | number>>, key: string, id: string | number) {
  const ids = index.get(key);
  if (!ids) return;
  ids.delete(id);
  if (!ids.size) index.delete(key);
}

function assignTrackFeatureIds(features: FeatureCollection['features']) {
  const ordinals = new Map<string, number>();
  for (const feature of features) {
    const trackId = String(feature.properties?.trackId ?? 'unknown');
    const kind = feature.geometry.type === 'Point' ? 'node' : 'line';
    const key = `${trackId}\u0000${kind}`;
    const ordinal = ordinals.get(key) ?? 0;
    ordinals.set(key, ordinal + 1);
    feature.id = `manual-track:${encodeURIComponent(trackId)}:${kind}:${ordinal}`;
  }
}

function indexFeature(
  feature: FeatureCollection['features'][number],
  baseline: Map<string | number, FeatureCollection['features'][number]>,
  tracks: Map<string, Set<string | number>>,
  nodes: Map<string, Set<string | number>>,
  lines: Map<string, Set<string | number>>,
  indexMembership = true,
) {
  const id = feature.id;
  const trackId = String(feature.properties?.trackId ?? 'unknown');
  if (id === undefined) return;
  baseline.set(id, feature);
  addIndexed(tracks, trackId, id);
  if (feature.geometry.type === 'Point') {
    if (!indexMembership) return;
    indexNodePreviewGeometry(feature, nodes, lines);
  } else if (feature.geometry.type === 'MultiLineString') {
    if (!indexMembership) return;
    indexNodePreviewGeometry(feature, nodes, lines);
  }
}

function indexNodePreviewGeometry(
  feature: FeatureCollection['features'][number],
  nodes: Map<string, Set<string | number>>,
  lines: Map<string, Set<string | number>>,
) {
  const id = feature.id;
  const trackId = String(feature.properties?.trackId ?? 'unknown');
  if (id === undefined) return;
  if (feature.geometry.type === 'Point') {
    const p = feature.properties ?? {};
    addIndexed(nodes, nodeKey(trackId, [Number(p.nodeLng ?? p.lng), Number(p.nodeLat ?? p.lat)]), id);
  } else if (feature.geometry.type === 'MultiLineString') {
    for (const line of feature.geometry.coordinates) for (const point of line) addIndexed(lines, nodeKey(trackId, point as Coordinate), id);
  }
}

function unindexFeature(
  feature: FeatureCollection['features'][number],
  nodes: Map<string, Set<string | number>>,
  lines: Map<string, Set<string | number>>,
) {
  const id = feature.id;
  const trackId = String(feature.properties?.trackId ?? 'unknown');
  if (id === undefined) return;
  if (feature.geometry.type === 'Point') {
    const p = feature.properties ?? {};
    removeIndexed(nodes, nodeKey(trackId, [Number(p.nodeLng ?? p.lng), Number(p.nodeLat ?? p.lat)]), id);
  } else if (feature.geometry.type === 'MultiLineString') {
    for (const line of feature.geometry.coordinates) for (const point of line) removeIndexed(lines, nodeKey(trackId, point as Coordinate), id);
  }
}

function moveCoordinate(from: Coordinate, source: Coordinate, target: Coordinate): Coordinate {
  return equalCoordinate(from, source)
    ? [target[0], target[1]]
    : from;
}

function moveGeometryCoordinate(
  geometry: Extract<FeatureCollection['features'][number]['geometry'], { type: 'MultiLineString' }>,
  source: Coordinate,
  target: Coordinate,
) {
  return {
    type: 'MultiLineString' as const,
    coordinates: geometry.coordinates.map((line) => line.map((point) => moveCoordinate(point as Coordinate, source, target))),
  };
}

function moveGeometryCoordinates(
  geometry: Extract<FeatureCollection['features'][number]['geometry'], { type: 'MultiLineString' }>,
  source: Coordinate,
  target: Coordinate,
  profileMoves?: ReadonlyMap<string, Coordinate>,
) {
  return {
    type: 'MultiLineString' as const,
    coordinates: geometry.coordinates.map(line => line.map(point =>
      profileMoves?.get((point as Coordinate).join(',')) ?? moveCoordinate(point as Coordinate, source, target))),
  };
}
