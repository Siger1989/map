'use client';
import { NavigationTelemetry } from '@/modules/guidance/NavigationTelemetry';
import { SelectedRouteInfo } from '@/modules/routeDisplay/SelectedRouteInfo';
import { collectionLocatePlan, collectionPreviewPoints } from '@/modules/collections/previewBounds';
import type { CatalogEntry } from '@/modules/collections/catalog';
import { objectRecenterPlan } from '@/modules/map/objectCenter';
import { collectionHighlightData } from '@/modules/collections/selectionHighlight';
import { cachePackagePreview } from '@/modules/outdoor/cachePackagePreview';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MapSourceHealthResult } from '@/modules/mapSources/health';
import { drawingMapProjection } from '@/modules/mapComparison/drawingMapProjection';
import { PRODUCT_NAME } from '@/config/product';
import { TextSuggestions } from '@/modules/input/SmartText';
import { requestAppBack } from '@/modules/input/appBack';
import { CurrentMapContext } from '@/modules/routeShare/CurrentMapContext';
import { useMapSources } from '@/modules/mapSources/useMapSources';
import { settingsForBasemapSource, sourcePanelSettings } from '@/modules/mapSources/selection';
import { readRasterDatums } from '@/modules/mapSources/coordinates';
import { readContourInterval, saveContourInterval } from '@/modules/terrain/contourInterval';
import { useIncomingRoute } from '@/modules/dataTransfer/useIncomingRoute';
import { IncomingPlacePrompt } from '@/modules/incomingPlace/IncomingPlacePrompt';
import type { MapSourcesNavigation } from '@/modules/mapSources/MapSourcesPanel';
import { useTripPhotos } from '@/modules/photos/useTripPhotos';
import { saveGpsPhotoMarkers } from '@/modules/photos/saveGpsMarkers';
import { focusGpsPhotoMarkers } from '@/modules/photos/focusGpsMarkers';
import { useRecordingTracks } from '@/modules/outdoor/useRecordingTracks';
import { composeTrackOverlay } from '@/modules/workbench/trackOverlay';
import { useMapFocusLock, type CameraSnapshot } from '@/modules/controls/useMapFocusLock';
import { useScreenAwake } from '@/modules/position/useScreenAwake';
import { useRecording } from '@/modules/outdoor/useRecording';
import { OPEN_RECORDING_EVENT, recordingSystem } from '@/modules/outdoor/recordingSystem';
import { OfflineMapProgressPrompt } from '@/modules/outdoor/OfflineMapProgressPrompt';
import { OfflineModePrompt } from '@/modules/outdoor/OfflineModePrompt';
import { selectOfflineMapProgressTask } from '@/modules/outdoor/offlineTaskState';
import { useOffline } from '@/modules/outdoor/useOffline';
import { useOfflineMapMode } from '@/modules/outdoor/useOfflineMapMode';
import { RecordingQuickAction } from '@/modules/outdoor/RecordingQuickAction';
import { isDesktopShell } from '@/modules/platform/desktop';
import { TerrainMap, type MapHandle } from '@/modules/map/TerrainMap';
import { MapComparisonHost, type ComparisonSession } from '@/modules/mapComparison/MapComparisonHost';
import { TerrainPrintSelectionOverlay, useTerrainPrintSelection } from '@/modules/terrainPrint/selection';
import { TripMapOverlay } from '@/modules/trips/TripMapOverlay';
import { useTrips } from '@/modules/trips/useTrips';
import type { TripRecord } from '@/modules/trips/types';
import { saveTerrainPrintModel } from '@/modules/terrainPrint/modelStore';
import { selectPrintTracks, type PrintTrack } from '@/modules/terrainPrint/printTracks';
import { draftTrackRenderItem, savedTrackRenderItem, trackLineFeatures } from '@/modules/tracks/trackFeatures';
import { createComparisonExitGate } from '@/modules/mapComparison/comparisonExitGate';
import { comparisonChoices } from '@/modules/mapComparison/choices';
import { journeySourceChoices } from '@/modules/sky/journeySourceChoices';
import { FavoriteSourceSwitcher } from '@/modules/mapSources/FavoriteSourceSwitcher';
import { readLastView, saveLastView, shouldFocusStartupPosition } from '@/modules/map/lastView';
import { readLayerPreferences, saveLayerPreferences } from '@/modules/map/layerPreferences';
import { LayerWindow } from '@/modules/controls/LayerWindow';
import { PlaceSearch } from '@/modules/controls/PlaceSearch';
import { RouteNameInput } from '@/modules/navigation/RouteNameInput';
import { RouteStyleQuickControls } from '@/modules/navigation/RouteStyleQuickControls';
import { defaultRouteName } from '@/modules/navigation/routeName';
import { samePlannedRoute } from '@/modules/navigation/routeVisibility';
import { copyAndOpenPlaceNavigation } from '@/modules/placeShare/delivery';
import { annotationSharePlace } from '@/modules/annotations/share';
import { AnnotationCoordinateInfo } from '@/modules/annotations/AnnotationCoordinateInfo';
import { formatCoordinateQuery } from '@/modules/coordinates/coordinateQuery';
import { writeClipboard } from '@/modules/platform/macNative';
import { AnnotationQuickName } from '@/modules/annotations/AnnotationQuickName';
import { useAnnotationCoordinateElevation } from '@/modules/annotations/useAnnotationCoordinateElevation';
import { RasterLevelControl } from '@/modules/cartography/RasterLevelControl';
import { basemapConfiguration } from '@/modules/cartography/basemaps';
import { usesSentinel, usesTianditu, SENTINEL_MAXZOOM, SENTINEL_NAME } from '@/modules/cartography/sentinel';
import { tiandituBase, TIANDITU_LAYERS } from '@/modules/cartography/tianditu';
import { ControlDock, type ControlPanel } from '@/modules/controls/ControlDock';
import { SocialRailButton } from '@/modules/social/SocialRailButton';
import { chatNotifications, useHomeInbox } from '@/modules/social/useHomeInbox';
import { readSocialProfile, SOCIAL_IDENTITY_CHANGED } from '@/modules/social/client';
import { TeamMapIndicators } from '@/modules/social/TeamMapIndicators';
import { NetworkAccuracyOverlay } from '@/modules/position/NetworkAccuracyOverlay';
import { teamColors, TEAM_FIX_FRESH_MS } from '@/modules/social/teamMapLayout';
import { SOCIAL_ROUTE_ID, socialRouteChoice, socialRouteOverlay, type SocialRoute } from '@/modules/social/mapRoutes';
import '@/modules/social/home.css';
import { fixTime, TeamLocationControl, TeamPanel, useTeammates } from '@/modules/social/teammates';
import { INDUSTRY_TOOLS_ENABLED, mountIndustryToolsPanel, showIndustryToolsEntry } from '@/config/features';
import type { IndustryToolsState } from '@/modules/industry/IndustryTools';
import { MapActions } from '@/modules/controls/MapActions';
import { CameraGizmo } from '@/modules/controls/CameraGizmo';
import { RoutePanel } from '@/modules/navigation/RoutePanel';
import { plannedRouteSkyJourney, requestSkyJourney, savedTrackSkyJourney } from '@/modules/sky/journeyPlayback';
import { useNavigation } from '@/modules/navigation/useNavigation';
import { useSearchQuickNavigation } from '@/modules/navigation/useSearchQuickNavigation';
import { createSearchNavigationDraft } from '@/modules/navigation/searchNavigationDraft';
import { useGuidance } from '@/modules/guidance/useGuidance';
import { useFloatingNavigation } from '@/modules/guidance/useFloatingNavigation';
import { FloatingNavigationControls } from '@/modules/guidance/FloatingNavigationControls';
import { navigationStartPlace } from '@/modules/guidance/routeStart';
import { RouteDisconnectedError, RouteEndpointRequiredError, trackNavigation } from '@/modules/guidance/savedRoute';
import {
  shouldClearRouteDiagnostic,
  useGuidanceWorkflow,
} from '@/modules/workbench/useGuidanceWorkflow';
import type { DirectionMode, PositionFix } from '@/modules/position/types';
import { coordinate, type Endpoint, type RoutePlace } from '@/modules/navigation/types';
import { estimatedPlanningPosition, planningFix } from '@/modules/position/planningFix';
import { reliableGpsFix } from '@/modules/guidance/session';
import {
  sharePlanned,
  shareTrack,
  type ShareRoute,
} from '@/modules/routeShare/data';
import { CompassTape } from '@/modules/guidance/CompassTape';
import { GuidanceCard } from '@/modules/guidance/GuidanceCard';
import { GuidanceProgressRail } from '@/modules/guidance/GuidanceProgressRail';
import { navigationCloseZoom, OUTDOOR_CONTOUR_PITCH } from '@/modules/guidance/forwardCamera';
import type { NavigationCueInput } from '@/modules/guidance/navigationCueGeometry';
import { navigationReferenceJoinProgress } from '@/modules/guidance/navigationCueGeometry';
import { useRouteFavorites } from '@/modules/navigation/useRouteFavorites';
import { MapBoxSelect } from '@/modules/collections/MapBoxSelect';
import { catalogEntries } from '@/modules/collections/catalog';
import { CollectionsPanel } from '@/modules/collections/CollectionsPanel';
import { CenterMarkButton, CenterReticle } from '@/modules/map/CenterCursor';
import { FreeMapCredit } from '@/modules/mapSources/FreeMapLibrary';
import {
  RouteCard,
  RouteDetails,
  RouteEditToolbar,
  RouteMarkerTypes,
  RouteUnsavedDialog,
} from '@/modules/tracks/RouteViews';
import { useRouteEditor } from '@/modules/tracks/useRouteEditor';
import {
  appendEditBranchContinuous as appendEditBranch,
  selectEditNode,
  moveEditNode,
  insertEditNode,
  removeEditNode,
  removeEditNodes,
  toggleEditBranch,
  undoRouteEdit,
  styleRouteEdit,
  renameEditRoute,
  editSelectionDetails,
  addEditMarker,
  setEditEnd,
} from '@/modules/tracks/routeEdit';
import { trackAlternatives } from '@/modules/tracks/alternatives';
import { equalCoordinate } from '@/modules/tracks/editing';
import { moveSelectedPoints } from '@/modules/tracks/displayColors';
import { moves as visibleNodeMoves } from '@/modules/tracks/visibleNodeMove';
import type { ManualTrack } from '@/modules/tracks/drawing';
import { shareDraftTrack } from '@/modules/tracks/shareDraft';

import type { TrackLinePoint } from '@/modules/tracks/linePoint';
import { markerChainage } from '@/modules/tracks/linePoint';
import { usePosition } from '@/modules/position/usePosition';
import { reliableGpsCourse } from '@/modules/position/motionHeading';
import { useMotionHeading } from '@/modules/position/useMotionHeading';
import { canFollow, isPositionTracking, recordingPosition, positionZoom } from '@/modules/position/follow';
import { realignPoseOnMove, recordManualPose, type ManualCameraPose } from '@/modules/position/manualPose';
import { useFollowPosition } from '@/modules/position/useFollowPosition';
import { useRouteDisplay } from '@/modules/routeDisplay/useRouteDisplay';
import { RouteDisplaySettings } from '@/modules/routeDisplay/RouteDisplaySettings';
import {
  formatDistance,
  formatDuration,
  TRAVEL_MODES,
  type Coordinate,
} from '@/modules/navigation/types';
import { normalizeTrackStyle } from '@/modules/tracks/style';
import { emptyPreview, type Preview } from '@/modules/aiTrip/plan';
import { useGuideLibrary } from '@/modules/aiTrip/useGuideLibrary';
import type { Guide } from '@/modules/aiTrip/guides';
import { TripChat } from '@/modules/aiTrip/TripChat';
import { useManualTracks } from '@/modules/tracks/useManualTracks';
import { focusLockVisibility } from '@/modules/controls/focusLockVisibility';
import { keepsOriginalPoints } from '@/modules/tracks/provenance';
import { DRAFT_ID } from '@/modules/tracks/editing';
import type { FeatureMove } from '@/modules/map/FeatureDragBridge';
import { SectionProfile } from '@/modules/section/SectionProfile';
import { useSavedSection } from '@/modules/section/useSavedSection';
import { useSurveySection } from '@/modules/section/useSurveySection';
import { SurveySectionPanel } from '@/modules/section/SurveySectionPanel';
import { SurveyMapOverlay } from '@/modules/section/SurveyMapOverlay';
import { surveyCoordinate, surveyRange } from '@/modules/section/surveyLine';
import { SectionList } from '@/modules/section/SectionList';
import { EMPTY_SECTION } from '@/modules/section/savedSection';
import type {
  SectionProfileData,
  ProfilePoint,
} from '@/modules/section/contours';
import { ObjectGizmo } from '@/modules/objectTransform/ObjectGizmo';
import type { WatchProjection } from '@/modules/objectTransform/projection';
import {
  planePose,
  applyAnnotationPose,
  applyPlanePose,
} from '@/modules/objectTransform/math';
import { TERRAIN_SECTION_ENABLED } from '@/config/features';
import {
  INITIAL_SECTION_STATUS,
  type SectionSettings,
} from '@/modules/section/types';
import { changeGuidePin } from '@/modules/aiTrip/guidePinChange';
import { GuidePinEditor } from '@/modules/aiTrip/GuidePinEditor';
import { GuideDistanceOverlay } from '@/modules/aiTrip/GuideDistanceOverlay';
import { visibleGuideDistances } from '@/modules/aiTrip/guideDistances';
import { useAnnotations } from '@/modules/annotations/useAnnotations';
import { AnnotationPanel } from '@/modules/annotations/AnnotationPanel';
import { OpenMarkerSky, type SkyOrigin } from '@/modules/sky/markerView';
import {
  AnnotationWorkspace,
  type MarkerTab,
} from '@/modules/annotations/AnnotationWorkspace';
import { useMarkerCamera } from '@/modules/photos/useMarkerCamera';
import { useMeasurement } from '@/modules/measurement/useMeasurement';
import { Measurement } from '@/modules/measurement/Measurement';
import { SavedMeasurements } from '@/modules/measurement/SavedMeasurements';
import { TrackNodeBoxSelect } from '@/modules/tracks/TrackNodeBoxSelect';
import { photosForMarker, mapPhotos } from '@/modules/photos/association';
import { editorPose } from '@/modules/annotations/editorSession';
import { QuickAdd } from '@/modules/annotations/QuickAdd';
import type { MapHold } from '@/modules/map/MapLongPress';
import {
  ANNOTATION_CHOICES,
  newAnnotation,
  type Annotation,
} from '@/modules/annotations/data';
import { TrackPanel, TrackTools } from '@/modules/tracks/TrackPanel';
import { SpringPresence } from '@/modules/ui/SpringPresence';
import {
  TrackDrawing,
  type TrackDrawingHandle,
} from '@/modules/tracks/TrackDrawing';
import { ElevationLegend } from '@/modules/controls/ElevationLegend';
import { INITIAL_GEOLOGY } from '@/modules/geology/data';
import { GeologyPanel } from '@/modules/geology/GeologyPanel';
import { GeologyMapLegend } from '@/modules/geology/GeologyMapLegend';
import { useAreas } from '@/modules/areas/useAreas';
import { AreaTools } from '@/modules/areas/AreaTools';
import { useMapTools } from '@/modules/controls/useMapTools';
import type { SatelliteState } from '@/modules/satellite/satellite';
import {
  DEFAULT_LAYERS,
  applyLayerPatch,
  INITIAL_VIEW,
  type LayerSettings,
  type Point,
  type ViewState,
} from '@/modules/map/types';

const JourneyViewer = lazy(() => import('@/modules/sky/JourneyViewer').then(module => ({default:module.JourneyViewer})));
const SkyViewer = lazy(() => import('@/modules/sky/SkyViewer').then(module => ({ default: module.SkyViewer })));
const AboutPanel = lazy(() => import('@/modules/help/AboutPanel').then(m => ({ default: m.AboutPanel })));
const AppearanceSettings = lazy(() => import('@/modules/appearance/AppearanceSettings').then(m => ({ default: m.AppearanceSettings })));
const RouteImportDialog = lazy(() => import('@/modules/dataTransfer/RouteImportDialog').then(m => ({ default: m.RouteImportDialog })));
const MapSourcesPanel = lazy(() => import('@/modules/mapSources/MapSourcesPanel').then(m => ({ default: m.MapSourcesPanel })));
const PhotoPanel = lazy(() => import('@/modules/photos/PhotoPanel').then(m => ({ default: m.PhotoPanel })));
const GpsPhotoPanel = lazy(() => import('@/modules/photos/GpsPhotoPanel').then(m => ({ default: m.GpsPhotoPanel })));
const PhotoViewer = lazy(() => import('@/modules/photos/PhotoViewer').then(m => ({ default: m.PhotoViewer })));
const OutdoorPanel = lazy(() => import('@/modules/outdoor/OutdoorPanel').then(m => ({ default: m.OutdoorPanel })));
const RouteCachePanel = lazy(() => import('@/modules/outdoor/RouteCachePanel').then(m => ({ default: m.RouteCachePanel })));
const ReturnPanel = lazy(() => import('@/modules/returnHome/ReturnPanel').then(m => ({ default: m.ReturnPanel })));
const TerrainPrintPanel = lazy(() => import('@/modules/terrainPrint/TerrainPrintPanel').then(m => ({ default: m.TerrainPrintPanel })));
const PlaceShare = lazy(() => import('@/modules/placeShare/PlaceShare').then(m => ({ default: m.PlaceShare })));
const FriendsPanel = lazy(() => import('@/modules/social/FriendsPanel').then(m => ({ default: m.FriendsPanel })));
const IndustryTools = lazy(() => import('@/modules/industry/IndustryTools').then(m => ({ default: m.IndustryTools })));
const GuideShare = lazy(() => import('@/modules/aiTrip/GuideShare').then(m => ({ default: m.GuideShare })));
const RouteShare = lazy(() => import('@/modules/routeShare/RouteShare').then(m => ({ default: m.RouteShare })));
const RouteQrReader = lazy(() => import('@/modules/routeShare/RouteQrReader').then(m => ({ default: m.RouteQrReader })));
const TripsPanel = lazy(() => import('@/modules/trips/TripsPanel').then(m => ({ default: m.TripsPanel })));
const createIndustryToolsState = (): IndustryToolsState => ({ selectedKind: 'section', byKind: {} });

export default function Home() {
  const [skyJourney,setSkyJourney]=useState<import('@/modules/sky/journeyPlayback').SkyJourney|null>(null);
  useEffect(()=>{
    const open=(event:Event)=>{
      const journey=(event as CustomEvent<import('@/modules/sky/journeyPlayback').SkyJourney>).detail;
      if(journey?.segments?.length)setSkyJourney(journey);
    };
    window.addEventListener('shantu:sky-journey',open);
    return ()=>window.removeEventListener('shantu:sky-journey',open);
  },[]);
  const [skyOrigin, setSkyOrigin] = useState<SkyOrigin | null>(null);
  const skyStartedLocation = useRef(false);
  const desktopShell = isDesktopShell();
  useEffect(() => {
    const back = (event: Event) => {
      if (!event.defaultPrevented && requestAppBack(document)) event.preventDefault();
    };
    window.addEventListener('shantu-app-back', back);
    return () => window.removeEventListener('shantu-app-back', back);
  }, []);
  const map = useRef<MapHandle>(null);
  const terrainPrint = useTerrainPrintSelection(map);
  const focusTripOnMap = useCallback((trip: TripRecord) => {
    const pts = [trip.from.coordinates, ...(trip.waypoints?.map((w) => w.coordinates) ?? []), trip.to.coordinates];
    map.current?.fitRoute(pts);
  }, []);
  const trips = useTrips((imported) => {
    focusTripOnMap(imported);
  });
  const [initialTerrainModelId, setInitialTerrainModelId] = useState<string | null>(null);
  useEffect(() => {
    const focusCad = (event: Event) => {
      const points = (event as CustomEvent<Coordinate[]>).detail;
      if (Array.isArray(points) && points.length && points.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite)))
        map.current?.fitCollection(points);
    };
    window.addEventListener('shantu-cad-focus', focusCad);
    return () => window.removeEventListener('shantu-cad-focus', focusCad);
  }, []);
  const watchObjectProjection = useCallback<WatchProjection>(
    (listener) => map.current?.watchObjectProjection(listener) ?? (() => {}),
    [],
  );
  const drawing = useRef<TrackDrawingHandle>(null);
  const areaDrawing = useRef<TrackDrawingHandle>(null);
  const comparisonDrawings = [useRef<TrackDrawingHandle>(null), useRef<TrackDrawingHandle>(null)] as const;
  const areas = useAreas();
  const [areaEditing, setAreaEditing] = useState(false);
  const [modelTerrainStatus, setModelTerrainStatus] = useState('');
  const [layers, setLayers] = useState<LayerSettings>(() => {
    const fallback: LayerSettings = {
      ...DEFAULT_LAYERS,
      terrain: readLastView()?.terrain ?? DEFAULT_LAYERS.terrain,
      satellite: true,
      rasterDatums: readRasterDatums(),
      contourInterval: readContourInterval(),
    };
    const preferences = readLayerPreferences(fallback);
    return {
      ...preferences,
      terrain: readLastView()?.terrain ?? preferences.terrain,
      rasterDatums: fallback.rasterDatums,
      contourInterval: fallback.contourInterval,
    };
  });
  useEffect(() => { saveLayerPreferences(layers); }, [layers]);
  const [geology, setGeology] = useState(INITIAL_GEOLOGY);
  const [point, setPoint] = useState<Point>({
    lng: INITIAL_VIEW.center[0],
    lat: INITIAL_VIEW.center[1],
    elevation: null,
  });
  const [mapStatus, setMapStatus] = useState('正在加载真实地形…');
  const [lockedMarkerNotice, setLockedMarkerNotice] = useState('');
  const [tripChatOpen, setTripChatOpen] = useState(false);
  const [tripPinRequest,setTripPinRequest]=useState<{id:string}>();
  const [tripPreview, setTripPreview] = useState<Preview>(emptyPreview);
  const [panel, setPanelState] = useState<ControlPanel>(null);
  const [chatCompact, setChatCompact] = useState(false);
  const [friendsVisit, setFriendsVisit] = useState(0);
  const [requestedChat, setRequestedChat] = useState<{peer: string; name: string; nonce: number; scope?: 'private' | 'team'; teamId?: string}>();
  const [requestedView, setRequestedView] = useState<{view: 'friends' | 'team'; nonce: number}>();
  const [socialProfile, setSocialProfile] = useState<{id: string; name: string; avatar?: string}>();
  const [pointPicker, setPointPicker] = useState<{accept: (point: {lng: number; lat: number}) => void} | null>(null);
  const [sharedRoute, setSharedRoute] = useState<SocialRoute | null>(null);
  useEffect(() => {
    if (panel !== 'friends') setPointPicker(null);
    if (panel !== 'friends' && !chatCompact) {
      setSharedRoute(null);
      setRequestedChat(undefined);
      setRequestedView(undefined);
    }
  }, [panel, chatCompact]);
  const [sharedPoint, setSharedPoint] = useState<{name: string; lng: number; lat: number} | null>(null);
  const [sharedPointStatus, setSharedPointStatus] = useState('');
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  useEffect(() => { if (panel !== 'about') setAppearanceOpen(false); }, [panel]);
  const [geologyDetailsOpen, setGeologyDetailsOpen] = useState(false);
  const panelRef = useRef<ControlPanel>(panel);
  panelRef.current = panel;
  const panelTransitionGate = useRef<(next: ControlPanel) => boolean>(() => true);
  const socialRequest = useRef(0);
  const openSocialChat = useCallback((contact: {peer: string; name: string; scope?: 'private' | 'team'; teamId?: string}) => {
    if (panelRef.current !== 'friends' && !panelTransitionGate.current('friends')) return;
    setChatCompact(false);
    setPointPicker(null);
    setRequestedView(undefined);
    setRequestedChat({ ...contact, nonce: ++socialRequest.current });
    setPanelState('friends');
  }, []);
  const openSocialView = useCallback((view: 'friends' | 'team') => {
    if (panelRef.current !== 'friends' && !panelTransitionGate.current('friends')) return;
    setChatCompact(false);
    setRequestedChat(undefined);
    setRequestedView({ view, nonce: ++socialRequest.current });
    setPanelState('friends');
  }, []);
  const setPanelPrepared = (next: ControlPanel) => setPanelState(next);
  const setPanel = useCallback((next: ControlPanel) => {
    if (
      next !== null &&
      next !== panelRef.current &&
      !panelTransitionGate.current(next)
    )
      return;
    setPanelState(next);
  }, []);
  const [operationSwitchError, setOperationSwitchError] = useState('');
  const [industryToolsState, setIndustryToolsState] = useState<IndustryToolsState>(() => createIndustryToolsState());
  const previousPanel = useRef<ControlPanel>(panel);
  const favoritesCamera = useRef<ReturnType<MapHandle['cameraSnapshot']>>(null);
  const preserveFavoritesCamera = useRef(false);
  const favoritesRestoreGeneration = useRef(0);
  const preserveFavoritesFocus = () => {
    if (panel === 'favorites') preserveFavoritesCamera.current = true;
  };
  useEffect(() => {
    const previous = previousPanel.current;
    if (panel === 'favorites' && previous !== 'favorites') {
      favoritesRestoreGeneration.current++;
      favoritesCamera.current = map.current?.cameraSnapshot() ?? null;
      preserveFavoritesCamera.current = false;
    } else if (previous === 'favorites' && panel !== 'favorites') {
      const camera = favoritesCamera.current;
      favoritesCamera.current = null;
      if (!preserveFavoritesCamera.current && camera) {
        const generation = ++favoritesRestoreGeneration.current;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (generation === favoritesRestoreGeneration.current)
            map.current?.restoreCamera(camera);
        }));
      }
      preserveFavoritesCamera.current = false;
    }
    previousPanel.current = panel;
  }, [panel]);
  const [routeCacheTarget, setRouteCacheTarget] = useState<{ routeId?: string; routeIds?: string[]; areaId?: string; batch?: boolean; returnPanel?: 'route' | null; focusTripId?: string; tab: 'setup' | 'packages' }>({ tab: 'setup' });
  const [sourcesParent, setSourcesParent] = useState<'layers' | 'tools' | 'cache'>(
    'tools',
  );
  const [sourcesNavigation, setSourcesNavigation] =
    useState<MapSourcesNavigation | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [view, setView] = useState<ViewState>(INITIAL_VIEW);
  const [mapReadyEpoch, setMapReadyEpoch] = useState(0);
  const outdoorCameraApplied = useRef(false);
  const outdoorCameraRestore = useRef<{ pitch: number; bearing: number; mode: 'forward' | 'top'; direction: DirectionMode } | null>(null);
  const [navigationCameraMode, setNavigationCameraMode] = useState<'forward' | 'top'>('top');
  const [navigationViewNotice, setNavigationViewNotice] = useState('');
  const [routePreviewMode, setRoutePreviewMode] = useState<'forward' | 'top' | null>(null);
  const navigationCameraRestore = useRef<CameraSnapshot | null>(null);
  const routePreviewRestore = useRef<CameraSnapshot | null>(null);
  const routePreviewInitialCamera = useRef(false);
  const routePreviewId = useRef<number | null>(null);
  const [satellite, setSatellite] = useState<SatelliteState>({
    date: '',
    status: '正在获取卫星影像日期…',
    ready: false,
  });
  const navigation = useNavigation();
  const searchNavigationDraft = useMemo(() => createSearchNavigationDraft(), []);
  const favorites = useRouteFavorites();
  const position = usePosition();
  const tracks = useManualTracks();
  const annotationStore = useAnnotations();
  const [guideTarget, setGuideTarget] = useState<{id: string; pinId: string; fromShelf: boolean}>();
  // Snapshot pins have no entry in the ordinary annotation store. Treat a
  // successful switch (including clearing the map) as leaving their selection.
  const annotations = {
    ...annotationStore,
    select(id: string | null) {
      if (!annotationStore.select(id)) return false;
      setGuideTarget(undefined);
      return true;
    },
  };
  const library=useGuideLibrary(annotations.items,tracks.saved,areas.items);
  const {preview:guidePreview,hidden:hiddenLegacy,owners:guideOwners,shownLegacyLines,legacyLineStyles}=library.layers;
  const selectedGuide = library.guides.find(g => g.id === guideTarget?.id);
  const guidePin = selectedGuide?.preview.pins.find(pin => pin.id === guideTarget?.pinId);
  const snapshotPin = selectedGuide && !selectedGuide.id.startsWith('trip-') ? guidePin : undefined;
  const guideLegs = useMemo(() => {
    const guides = [...library.guides];
    const line = tripPreview.lines[0];
    if (line) guides.unshift({id:'preview', mode:line.name.startsWith('攻略示意线')?'line':'auto',
      preview:tripPreview, visible:true, title:'', body:'', createdAt:0, pending:[]});
    return {
      labels: visibleGuideDistances(guides),
      stops: guides.flatMap(g => g.visible ? g.preview.pins.filter(p => p.visible).map(p => p.coordinates) : []),
    };
  }, [library.guides, tripPreview]);
  const guideDrawings=useMemo(()=>({
    pins:[...guidePreview.pins,...tripPreview.pins],
    lines:[...guidePreview.lines,...tripPreview.lines],
    areas:[...(guidePreview.areas??[]),...(tripPreview.areas??[])],
  }),[guidePreview,tripPreview]);
  useEffect(()=>{if(panel!=='favorites')library.setInitial(undefined);},[panel]);
  const [pendingPinName, setPendingPinName] = useState('');
  useEffect(() => { if (annotations.picking !== 'pin') setPendingPinName(''); }, [annotations.picking]);
  const recorder = useRecording();
  const photos = useTripPhotos();
  const [gpsPhotoBusy, setGpsPhotoBusy] = useState(false);
  const [photoCollectionOpen, setPhotoCollectionOpen] = useState(false);
  useEffect(() => { if (panel !== 'favorites') setPhotoCollectionOpen(false); }, [panel]);
  const gpsPhotoPoints = useRef<Coordinate[]>([]);
  const markerCamera = useMarkerCamera(photos.save);
  const measurement = useMeasurement();
  const [routeNodeBox, setRouteNodeBox] = useState(false);
  const [routeNodeBoxMode, setRouteNodeBoxMode] = useState<'add' | 'subtract'>('add');
  const [routeNodeSelection, setRouteNodeSelection] = useState<Coordinate[]>([]);
  const mapSources = useMapSources();
  const offline = useOffline();
  const [comparison, setComparison] = useState<ComparisonSession | null>(null);
  useEffect(() => {
    if (panel !== null && panel !== 'annotations' && !comparison) setGuideTarget(undefined);
  }, [panel, comparison]);
  const [favoriteSourceOpen, setFavoriteSourceOpen] = useState(false);
  const domesticBasemap = usesTianditu(layers, basemapConfiguration().domestic);
  const rasterMaxLevel = mapSources.source ? mapSources.source.kind === 'image' ? 0 : mapSources.source.maxzoom
    : domesticBasemap ? TIANDITU_LAYERS[tiandituBase(layers)].maxzoom : layers.satellite ? SENTINEL_MAXZOOM : 0;
  const rasterName = mapSources.source?.name ?? (usesSentinel(layers) ? `${SENTINEL_NAME} · 约10米` : domesticBasemap ? `天地图${TIANDITU_LAYERS[tiandituBase(layers)].name}` : layers.satellite ? '地表影像' : '开源道路地形');
  const sourceChoices = useMemo(() => comparisonChoices(layers, mapSources.source, rasterName, mapSources.maps), [layers, mapSources.source, rasterName, mapSources.maps]);
  const journeyChoices = useMemo(() => skyJourney ? journeySourceChoices(layers, mapSources.source, mapSources.maps) : [],
    [skyJourney, layers, mapSources.source, mapSources.maps]);
  const terrainModelSources = useMemo(() => panel === 'favorites' ? journeySourceChoices(layers, mapSources.source, mapSources.maps)
    .flatMap(choice => choice.source ? [choice.source] : []) : [], [panel, layers, mapSources.source, mapSources.maps]);
  useEffect(() => { if (panel !== 'favorites') setInitialTerrainModelId(null); }, [panel]);
  const favoriteSourceId = mapSources.source
    ? sourceChoices.find(choice => choice.id !== 'current' && choice.source?.id === mapSources.source?.id)?.id ?? 'current'
    : domesticBasemap ? `tdt-${tiandituBase(layers)}` : layers.satellite ? 'sentinel' : 'terrain';
  const rasterSelectionSignature = useRef<string | null>(null);
  useEffect(() => {
    if (!mapSources.ready) return;
    const signature = JSON.stringify([mapSources.selected, layers.satellite, layers.satelliteProvider, layers.imageryMode, layers.offlineBasemap]);
    if (rasterSelectionSignature.current === null) rasterSelectionSignature.current = signature;
    else if (rasterSelectionSignature.current !== signature) {
      rasterSelectionSignature.current = signature;
      setLayers(value => value.rasterLevel == null ? value : { ...value, rasterLevel: null });
    }
  }, [mapSources.ready, mapSources.selected, layers.satellite, layers.satelliteProvider, layers.imageryMode, layers.offlineBasemap]);
  const guidance = useGuidance(
    navigation.route,
    position.fix,
    position.locationError,
  );
  const floatingSession = useMemo(() => {
    const session = guidance.session;
    const rejoin = guidance.rejoin;
    if (!session || !rejoin) return session;
    return { ...session, route: { ...session.route, coordinates: rejoin.route.coordinates, segments: rejoin.route.segments,
      stops: [{ name: '返回原路线', coordinates: rejoin.target.point }] } };
  }, [guidance.session, guidance.rejoin]);
  const floatingNavigation = useFloatingNavigation(floatingSession, { marks: annotations.items });
  useEffect(() => {
    if (!guidance.active) searchNavigationDraft.clear();
  }, [guidance.active, searchNavigationDraft]);
  const startupFix = position.startupFix;
  const [guideShare, setGuideShare] = useState<Guide | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareRoute | null>(null);
  const [placeShareTarget, setPlaceShareTarget] = useState<{ place: { name: string; coordinates: Coordinate; shareText?: string; shareSummary?: string }; markerId?: string } | null>(null);
  const [routeQr, setRouteQr] = useState<string | null>(null);
  const [routeImportOpen, setRouteImportOpen] = useState(false);
  const incomingRoute = useIncomingRoute();
  const [photoGroup, setPhotoGroup] = useState<string[]>([]);

  const { live: liveRecording, photos: photoTracks } = useRecordingTracks(
    recorder.record,
    tracks.saved,
  );
  const selectedPhoto = photos.items.find((p) => p.id === photos.selected);
  const editor = useRouteEditor();
  useEffect(() => {
    const keys = new Set(editor.session?.track.segments.flat().map(p => p.join(',')) ?? []);
    setRouteNodeSelection(old => {
      const kept = old.filter(p => keys.has(p.join(',')));
      return kept.length === old.length ? old : kept;
    });
  }, [editor.session?.track]);
  const [routeWindow, setRouteWindow] = useState<'card' | 'details' | 'marker' | 'display'>(
    'card',
  );
  const [navigationDisplayOpen, setNavigationDisplayOpen] = useState(false);
  const [unsavedExit, setUnsavedExit] = useState(false);
  const comparisonExitGate = useRef(createComparisonExitGate()).current;
  const [routeChild, setRouteChild] = useState(false);
  const routeReturnPoint = useRef<TrackLinePoint | null>(null);
  const [featureMove, setFeatureMove] = useState<FeatureMove | null>(null);
  const [activeTrackNode, setActiveTrackNode] = useState<
    import('@/modules/tracks/editing').TrackNode | null
  >(null);
  const [quickAdd, setQuickAdd] = useState<(MapHold & { fromCenter?: boolean }) | null>(null);
  const [connectingNode, setConnectingNode] = useState<
    import('@/modules/tracks/editing').TrackNode | null
  >(null);
  useEffect(() => {
    if (!activeTrackNode || panel !== null) setConnectingNode(null);
  }, [activeTrackNode, panel]);
  const [trackLinePoint, setTrackLinePoint] = useState<TrackLinePoint | null>(
    null,
  );
  const [collectionOutputKey, setCollectionOutputKey] = useState<string | null>(
    null,
  );
  const [boxSelecting, setBoxSelecting] = useState(false);
  const [boxSelectionAction, setBoxSelectionAction] = useState<'export' | 'share' | 'delete' | null>(null);
  const [boxSelectionResumeToken, setBoxSelectionResumeToken] = useState(0);
  const [collectionSelectedKeys, setCollectionSelectedKeys] = useState<
    string[]
  >([]);
  const [outdoorPhotos, setOutdoorPhotos] = useState(false);
  const [outdoorRecording, setOutdoorRecording] = useState(false);
  const [recordingTileRequest, setRecordingTileRequest] = useState(0);
  useEffect(() => {
    const showRecording = () => {
      if (!recordingSystem()?.takeOpenRecording()) return;
      setOutdoorPhotos(false);
      setOutdoorRecording(true);
      setRecordingTileRequest(value => value + 1);
      setPanel('outdoor');
    };
    window.addEventListener(OPEN_RECORDING_EVENT, showRecording);
    showRecording();
    return () => window.removeEventListener(OPEN_RECORDING_EVENT, showRecording);
  }, [setPanel]);
  useEffect(() => {
    if (panel !== 'favorites') {
      setCollectionOutputKey(null);
    }
    if (panel !== 'outdoor') { setOutdoorPhotos(false); setOutdoorRecording(false); }
  }, [panel]);
  const sections = useSavedSection();
  const survey = useSurveySection(sections, (id) => {
    annotations.select(id);
    setAnnotationTab('basic');
    setPanel('annotations');
  }, (point) => map.current?.groundElevation(point) ?? null);
  const startArea = (prepared = false) => {
    if (!prepared && !prepareFeatureSwitch(false)) return;
    setActiveTrackNode(null);
    annotations.select(null);
    navigation.setPicking(null);
    setProfileOpen(false);
    setSectionEditing(false);
    setPanelPrepared(null);
    setQuickAdd(null);
    map.current?.stop();
    areas.start();
    setAreaEditing(true);
  };
  const areaOverlay = useMemo(
    () => ({
      items: [...areas.items.filter(a=>!hiddenLegacy.has(a.id)),...guideDrawings.areas],
      selected: areas.selected,
      draft: areas.draft,
      preview:
        featureMove?.target.kind === 'area'
          ? {
              id: featureMove.target.id,
              index: featureMove.target.index,
              coordinate: featureMove.coordinate,
            }
          : null,
    }),
    [areas.items, areas.selected, areas.draft, featureMove, guideDrawings.areas,hiddenLegacy],
  );
  const [sectionListOpen, setSectionListOpen] = useState(false);
  const {
    settings: sectionDraft,
    set: setSection,
    error: sectionSaveError,
    ready: sectionReady,
  } = sections;
  const [sectionEditing, setSectionEditing] = useState(false);
  const [planePreview, setPlanePreview] = useState<SectionSettings | null>(
    null,
  );
  const [annotationPreview, setAnnotationPreview] = useState<Annotation | null>(
    null,
  );
  const [annotationTab, setAnnotationTab] = useState<MarkerTab>('basic');
  const [adjustingPinId, setAdjustingPinId] = useState<string | null>(null);
  const [confirmDeleteAnnotationId, setConfirmDeleteAnnotationId] = useState<string | null>(null);
  const [markerNavigationBusy, setMarkerNavigationBusy] = useState(false);
  const [markerNavigationStatus, setMarkerNavigationStatus] = useState('');
  const [sectionHistory, setSectionHistory] = useState<SectionSettings[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState<SectionProfileData | null>(
    null,
  );
  const [sectionCursor, setSectionCursor] = useState<ProfilePoint | null>(null);
  const suspendPanelForDialog = () => {
    preserveFavoritesFocus();
    setPanel(null);
    setSectionListOpen(false);
    setAdjustingPinId(null);
    setRouteChild(false);
  };
  const openRouteImportDialog = () => {
    suspendPanelForDialog();
    setRouteImportOpen(true);
  };
  const openRouteShareDialog = (target: ShareRoute, keepPanel = false) => {
    if (!keepPanel) suspendPanelForDialog();
    setShareTarget(target);
  };
  const openPlaceShareDialog = (target: NonNullable<typeof placeShareTarget>) => {
    suspendPanelForDialog();
    setPlaceShareTarget(target);
  };
  const shareTrackById = (id: string, exportTrack?: ManualTrack) => {
    if (id === DRAFT_ID) {
      const draft = shareDraftTrack({
        segments: tracks.draft,
        name: tracks.draftName,
        style: tracks.style,
        edgeColors: tracks.edgeColors,
        colorConditions: tracks.colorConditions,
      });
      if (!draft) {
        setSavedNavigationError('至少需要两个路线点才能分享。');
        return;
      }
      try {
        const matches = exportTrack?.id === id && JSON.stringify(exportTrack.segments) === JSON.stringify(tracks.draft);
        const shareable = matches && exportTrack?.samples ? { ...draft, samples: exportTrack.samples } : draft;
        openRouteShareDialog(shareTrack(shareable, annotations.items, tracks.saved));
      } catch (e) {
        setSavedNavigationError(e instanceof Error ? e.message : '无法分享轨迹');
      }
      return;
    }
    const track = tracks.saved.find((t) => t.id === id);
    if (track) {
      try {
        const matches = exportTrack?.id === id && JSON.stringify(exportTrack.segments) === JSON.stringify(track.segments);
        const shareable = matches && exportTrack?.samples ? { ...track, samples: exportTrack.samples } : track;
        openRouteShareDialog(shareTrack(shareable, annotations.items, tracks.saved));
      } catch (e) {
        setSavedNavigationError(
          e instanceof Error ? e.message : '无法分享轨迹',
        );
      }
    }
  };
  useEffect(() => {
    if (!incomingRoute.incoming) return;
    preserveFavoritesFocus();
    setPanel(null);
    setSectionListOpen(false);
    setAdjustingPinId(null);
  }, [incomingRoute.incoming]);
  useEffect(() => {
    if (!incomingRoute.mapSource) return;
    setRouteImportOpen(false);
    setComparison(null);
    setSourcesParent('tools');
    setPanel('sources');
  }, [incomingRoute.mapSource]);
  useEffect(() => {
    if (panel === null) return;
    setSectionListOpen(false);
    if (panel !== 'annotations') setAdjustingPinId(null);
  }, [panel]);
  const section = useMemo(
    () =>
      TERRAIN_SECTION_ENABLED
        ? (planePreview ?? sectionDraft)
        : { ...sectionDraft, enabled: false },
    [sectionDraft, planePreview],
  );
  const [sectionStatus, setSectionStatus] = useState(INITIAL_SECTION_STATUS);
  const recordingFix = useMemo(
    () => recordingPosition(recorder.record),
    [recorder.record],
  );
  const teamGps = position.fix;
  const team = useTeammates(panel === 'friends' || chatCompact, teamGps,
    () => { if (!position.watching && recorder.record.phase !== 'recording') position.locate(); });
  const inbox = useHomeInbox(socialProfile?.id ?? '', team.membership?.teamId, team.membership?.members);
  const onSocialReady = useCallback((profile: {id: string; name: string; avatar?: string}) => {
    setSocialProfile(profile);
    team.onReady(profile);
  }, [team.onReady]);
  useEffect(() => {
    const reset = () => {
      setSocialProfile(undefined);
      setSharedPoint(null);
      setSharedRoute(null);
      setRequestedChat(undefined);
      team.onReady();
    };
    window.addEventListener(SOCIAL_IDENTITY_CHANGED, reset);
    return () => window.removeEventListener(SOCIAL_IDENTITY_CHANGED, reset);
  }, [team.onReady]);
  useEffect(() => {
    if (!inbox.identityKey || socialProfile || panel === 'friends') return;
    let active = true;
    let loading = false;
    function recover() {
      if (loading || document.hidden) return;
      loading = true;
      void readSocialProfile()
        .then(profile => { if (active && profile) onSocialReady(profile); }).catch(() => {}).finally(() => { loading = false; });
    }
    recover();
    window.addEventListener('online', recover);
    document.addEventListener('visibilitychange', recover);
    return () => { active = false; window.removeEventListener('online', recover); document.removeEventListener('visibilitychange', recover); };
  }, [inbox.identityKey, socialProfile, panel, onSocialReady]);
  useEffect(() => {
    if (panel === 'friends' && socialProfile) chatNotifications()?.requestPermission();
  }, [panel, socialProfile?.id]);
  useEffect(() => {
    function openNotification() {
      if (document.hidden) return;
      const pending = chatNotifications()?.takeOpen();
      if (!pending) return;
      try {
        const contact = JSON.parse(pending);
        if (contact.scope === 'invite' || contact.scope === 'teamInvite' || contact.type === 'teamInvite') {
          openSocialView('team');
          return;
        }
        if (typeof contact.peer !== 'string' || !contact.peer || typeof contact.name !== 'string') return;
        if (contact.scope !== 'team' && !/^[A-F0-9]{12}$/.test(contact.peer)) return;
        openSocialChat({ peer: contact.peer, name: contact.name, scope: contact.scope === 'team' ? 'team' : 'private' });
      } catch { /* An interrupted host launch can leave no pending conversation. */ }
    }
    openNotification();
    const events = ['shantu:chat-notification', 'shantu:native-map-resume', 'focus'];
    for (const event of events) window.addEventListener(event, openNotification);
    document.addEventListener('visibilitychange', openNotification);
    return () => {
      for (const event of events) window.removeEventListener(event, openNotification);
      document.removeEventListener('visibilitychange', openNotification);
    };
  }, [openSocialChat, openSocialView]);
  const shareableMarkers = useMemo(() => annotations.items.map(item => ({
    id: item.id, name: item.name, lng: item.coordinates[0], lat: item.coordinates[1],
  })), [annotations.items]);
  const teammateColors = useMemo(() => teamColors(team.membership?.members.map(member => member.id) ?? []), [team.membership]);
  const chatWithTeammate = useCallback((person: {id: string; name: string}) => {
    if (person.id !== team.self) openSocialChat({ peer: person.id, name: person.name, teamId: team.membership?.teamId ?? undefined });
  }, [team.self, team.membership?.teamId, openSocialChat]);
  const teamPins = useMemo(() => team.snapshot.locations.map(point => ({
    ...newAnnotation('pin', [point.lng, point.lat], null, 'teammate-' + point.id),
    teamAvatar: point.avatar ?? '', teamName: point.name,
    name: point.name + ' · ' + (Date.now() - point.time > TEAM_FIX_FRESH_MS ? '最后位置 ' : '') + fixTime(point.time),
    color: teammateColors.get(point.id) ?? '#55caba',
  })), [team.snapshot.locations, teammateColors]);
  const sharedPin = useMemo(() => sharedPoint ? [{
    ...newAnnotation('pin', [sharedPoint.lng, sharedPoint.lat], null, 'social-received-point'),
    name: sharedPoint.name,
  }] : [], [sharedPoint]);
  const cameraFix = guidance.active
    ? guidance.session?.quality
      ? null
      : (guidance.session?.last ?? null)
    : recorder.record.phase === 'recording'
      ? recordingFix
      : position.fix;
  const displayedFix = guidance.active
    ? (guidance.session?.last ?? position.fix)
    : recorder.record.phase === 'recording'
      ? (recordingFix ?? position.fix)
      : recorder.record.phase !== 'idle' &&
          recordingFix &&
          (!position.fix || recordingFix.timestamp >= position.fix.timestamp)
        ? recordingFix
        : position.fix;
  const manualNavigationPose = useRef<ManualCameraPose | null>(null);
  const manualAngleGesture = useRef(false);
  // Recording also needs a travel arrow on a fixed or freely rotated map.
  // Only motion-up mode should let that course turn the camera.
  const recordingActive = recorder.record.phase === 'recording';
  const motionHeading = useMotionHeading(cameraFix, recordingActive || guidance.active || position.direction === 'motion' || layers.outdoorContours === true);
  const directionHeading = position.direction === 'motion' ? motionHeading.heading : position.heading;
  const gpsDirectionFix = cameraFix && canFollow(cameraFix) && cameraFix.source !== 'network' && cameraFix.provider !== 'ip';
  const gpsCourse = gpsDirectionFix ? reliableGpsCourse(cameraFix) : null;
  const actualMotionHeading = gpsDirectionFix ? motionHeading.heading : null;
  const markerHeading = guidance.active || layers.outdoorContours ? actualMotionHeading : position.direction === 'device' ? position.heading :
    position.direction === 'motion' ? actualMotionHeading : gpsCourse ?? (recordingActive ? actualMotionHeading : null);
  const navigationSession = guidance.session;
  const navigationPath = guidance.rejoin?.route.coordinates ??
    (navigationSession?.offRoute ? undefined : navigationSession?.departurePending
      ? navigationSession.departureRoute?.coordinates
      : navigationSession?.path.points);
  const navigationProgress = guidance.rejoin || navigationSession?.departurePending ? undefined
    : navigationSession?.offRoute ? undefined : navigationSession?.progress;
  const reliableMotionHeading = gpsDirectionFix && cameraFix.accuracy <= 30
    ? motionHeading.heading : null;
  const followGuidanceCamera = (coordinates: Coordinate, animate: boolean, mode = navigationCameraMode, close = false) => map.current?.followNavigation(coordinates, {
    forward: mode === 'forward',
    outdoorContours: layers.outdoorContours === true,
    heading: reliableMotionHeading,
    path: navigationPath,
    progress: navigationProgress,
    animate,
    close,
    travelMode: navigationSession?.route.mode,
    pose: manualNavigationPose.current,
  }) ?? false;
  const skipNextFollowKey = useRef('');
  const follow = useFollowPosition({
    fix: cameraFix,
    phase: recorder.record.phase,
    defer: () => manualAngleGesture.current || !!map.current?.isUserInteracting(),
    blocked:
      areas.drawing ||
      !!editor.session ||
      measurement.active ||
      survey.active ||
      tracks.drawing ||
      !!annotations.picking ||
      navigation.picking !== null ||
      !!featureMove ||
      !!quickAdd ||
      sectionEditing,
    onFollow: (coordinates, fix, initial) => {
      const key = `${fix.timestamp}/${fix.coordinates.join('/')}`;
      if (skipNextFollowKey.current === key) {
        skipNextFollowKey.current = '';
        return true;
      }
      const realigned = !initial && manualNavigationPose.current?.bearing !== undefined;
      if (realigned) {
        manualNavigationPose.current = realignPoseOnMove(manualNavigationPose.current);
      }
      if (guidance.active || layers.outdoorContours) {
        setNavigationViewNotice('');
        return followGuidanceCamera(coordinates, true, navigationCameraMode, initial);
      }
      const alignHeading =
        (position.direction === 'motion' || position.direction === 'device') &&
        manualNavigationPose.current?.bearing === undefined &&
        directionHeading !== null
          ? directionHeading
          : undefined;
      return map.current?.followPosition(
        coordinates,
        realigned && alignHeading !== undefined && position.direction === 'motion'
          ? true
          : position.direction !== 'device' && position.direction !== 'motion',
        alignHeading,
      ) ?? false;
    },
  });
  const focusLock = useMapFocusLock({ map: () => map.current, following:follow.following, guiding:guidance.active, direction:position.direction,
    fix:cameraFix?.coordinates ?? null, pause:follow.pause, resume:follow.resume, north:position.north, free:position.free, device:position.device, motion:position.motion });
  useEffect(() => {
    if (!lockedMarkerNotice) return;
    if (!focusLock.locked || recorder.record.phase !== 'recording') {
      setLockedMarkerNotice('');
      return;
    }
    const timer = window.setTimeout(() => setLockedMarkerNotice(''), 3000);
    return () => window.clearTimeout(timer);
  }, [lockedMarkerNotice, focusLock.locked, recorder.record.phase]);
  const pendingPositionFocus = useRef(false);
  const startupCameraStatus = useRef<'pending' | 'applied' | 'cancelled'>('pending');
  const startupSavedCamera = useRef<boolean | null>(null);
  const cancelStartupCamera = useCallback(() => {
    if (startupCameraStatus.current === 'pending')
      startupCameraStatus.current = 'cancelled';
  }, []);
  const userBrowse = useCallback(() => {
    cancelStartupCamera();
  }, [cancelStartupCamera]);
  const startupCameraBlocked =
    follow.blocked ||
    guidance.active ||
    navigation.picking !== null ||
    !!editor.session ||
    tracks.editing ||
    tracks.drawing ||
    areas.drawing ||
    measurement.active ||
    survey.active ||
    !!featureMove ||
    !!quickAdd ||
    sectionEditing;
  useEffect(() => {
    if (startupCameraStatus.current !== 'pending') return;
    if (startupSavedCamera.current === null)
      startupSavedCamera.current = !shouldFocusStartupPosition(readLastView());
    if (startupSavedCamera.current) {
      startupCameraStatus.current = 'cancelled';
      return;
    }
    if (startupCameraBlocked) {
      startupCameraStatus.current = 'cancelled';
      return;
    }
    if (!canFollow(startupFix)) return;
    const fix = startupFix;
    let disposed = false;
    let frame = 0;
    const deadline = performance.now() + 20000;
    const focus = () => {
      if (disposed || startupCameraStatus.current !== 'pending') return;
      if (
        map.current?.focusPosition(
          fix.coordinates,
          positionZoom(fix),
          layers.terrain ? 40 : 0,
        )
      ) {
        startupCameraStatus.current = 'applied';
        return;
      }
      if (performance.now() >= deadline) {
        startupCameraStatus.current = 'cancelled';
        return;
      }
      frame = requestAnimationFrame(focus);
    };
    focus();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
    };
  }, [
    startupFix?.timestamp,
    startupFix?.coordinates[0],
    startupFix?.coordinates[1],
    startupFix?.accuracy,
    startupFix?.source,
    startupCameraBlocked,
    layers.terrain,
  ]);
  const focusOnReliablePosition = (fix: NonNullable<typeof cameraFix>) => {
    cancelStartupCamera();
    pendingPositionFocus.current = false;
    if (layers.outdoorContours) {
      manualNavigationPose.current = null;
      position.motion();
      followGuidanceCamera(fix.coordinates, true, 'forward', false);
      follow.resume();
      return;
    }
    focusLock.adoptMode(true, 'north');
    position.north();
    const zoom = Math.max(16, map.current?.cameraSnapshot()?.zoom ?? view.zoom);
    const focused = map.current?.focusPosition(fix.coordinates, zoom, layers.terrain ? 40 : 0);
    skipNextFollowKey.current = focused ? `${fix.timestamp}/${fix.coordinates.join('/')}` : '';
    follow.resume();
  };
  const locateAndFocus = () => {
    cancelStartupCamera();
    if (follow.blocked) return;
    if (canFollow(cameraFix)) focusOnReliablePosition(cameraFix);
    else {
      pendingPositionFocus.current = true;
      position.locate();
    }
  };
  const changeMapDirection = (direction: DirectionMode) => {
    manualNavigationPose.current = null;
    cancelStartupCamera();
    focusLock.adoptMode(direction === 'motion' || follow.following, direction);
    if (direction === 'device') void position.device();
    else if (direction === 'motion') {
      position.motion(); follow.resume();
      if (recorder.record.phase !== 'recording') position.locate();
    } else if (direction === 'north') { position.north(); map.current?.north(); }
    else position.free();
  };
  const toggleMapFollowing = () => {
    cancelStartupCamera();
    if (follow.blocked) { if (recorder.record.phase !== 'recording') position.locate(); return; }
    const tracking = isPositionTracking(follow.following, follow.waiting, position.locationError, cameraFix);
    focusLock.adoptMode(!tracking, position.direction);
    if (tracking) { follow.pause(); map.current?.stop(); }
    else { map.current?.stop(); follow.resume(); if (recorder.record.phase !== 'recording') position.locate(); }
  };
  const resumeNavigation = () => {
    manualNavigationPose.current = null;
    cancelStartupCamera();
    map.current?.previewRoute(null);
    position.motion();
    follow.resume();
    if (!follow.blocked && guidance.active && canFollow(cameraFix)) {
      setNavigationViewNotice('');
      followGuidanceCamera(cameraFix.coordinates, true, navigationCameraMode, true);
    } else if (guidance.active) setNavigationViewNotice('等待准确定位，当前可手动查看路线。');
    if (!position.watching || position.locationError) position.locate();
  };
  const changeNavigationCameraMode = (mode: 'forward' | 'top') => {
    if (follow.blocked) { setNavigationViewNotice('请先退出当前选点或编辑任务。'); return; }
    manualNavigationPose.current = null;
    setNavigationCameraMode(mode);
    cancelStartupCamera();
    position.motion();
    follow.resume();
    if (guidance.active && canFollow(cameraFix)) {
      setNavigationViewNotice('');
      // Measure blockers after the new camera mode has rendered its controls.
      requestAnimationFrame(() => followGuidanceCamera(cameraFix.coordinates, true, mode, true));
    } else {
      const forwardPreviewPath = navigationPath?.length
        ? navigationPath
        : navigationSession?.path.points ?? navigationSession?.route.coordinates ?? navigation.route?.coordinates;
      if (mode === 'forward') {
        if (forwardPreviewPath && forwardPreviewPath.length >= 2) {
          map.current?.previewNavigation(
            forwardPreviewPath[0],
            forwardPreviewPath,
            true,
            navigationCloseZoom(guidance.session?.route.mode ?? navigation.route?.mode ?? 'auto'),
          );
        } else {
          map.current?.view(68, view.bearing, true);
        }
        setNavigationViewNotice('已切换前视视角 · 等待真实GPS定位后自动跟随');
      } else {
        map.current?.view(0, 0, true);
        setNavigationViewNotice('已切换俯视视角 · 等待真实GPS定位后自动跟随');
      }
      position.locate();
    }
  };
  useEffect(() => {
    // The style switch changes the view pose once, never the user's source, zoom or saved lines.
    if (typeof window.ShantuNativeMap?.postMessage !== 'function') return;
    const enabled = layers.outdoorContours === true;
    if (enabled === outdoorCameraApplied.current) return;
    const camera = map.current?.cameraSnapshot();
    if (!camera) return; // onReady retries persisted mode after the native map is created.
    outdoorCameraApplied.current = enabled;
    manualNavigationPose.current = null;
    if (enabled) {
      outdoorCameraRestore.current = { pitch: camera.pitch, bearing: camera.bearing, mode: navigationCameraMode, direction: position.direction };
      setNavigationCameraMode('forward');
      position.motion();
      map.current?.view(OUTDOOR_CONTOUR_PITCH, reliableMotionHeading ?? camera.bearing, false);
      if (!follow.blocked) {
        follow.resume();
        if (canFollow(cameraFix)) followGuidanceCamera(cameraFix.coordinates, false, 'forward', false);
        else position.locate();
      }
    } else {
      const saved = outdoorCameraRestore.current;
      outdoorCameraRestore.current = null;
      if (saved) {
        setNavigationCameraMode(saved.mode);
        if (position.direction === 'motion' && saved.direction !== 'motion') {
          if (saved.direction === 'device') void position.device();
          else if (saved.direction === 'north') position.north();
          else position.free();
        }
        map.current?.view(saved.pitch, saved.bearing, false);
      }
    }
  }, [layers.outdoorContours, mapReadyEpoch]);
  useEffect(() => {
    if (pendingPositionFocus.current && !follow.blocked && canFollow(cameraFix))
      focusOnReliablePosition(cameraFix);
  }, [cameraFix?.timestamp, cameraFix?.coordinates[0], cameraFix?.coordinates[1], cameraFix?.accuracy, follow.blocked]);
  useScreenAwake(guidance.active || recorder.record.phase === 'recording' || focusLock.locked);
  const guidanceOverlay = useMemo(
    () =>
      guidance.rejoin
        ? {
            coordinates: guidance.rejoin.route.coordinates,
            segments: guidance.rejoin.route.segments,
            target: guidance.rejoin.target.point,
          }
        : null,
    [guidance.rejoin],
  );
  const navigationCues = useMemo<NavigationCueInput | null>(() => {
    if (guidance.active) {
      if (navigationSession?.arrived) return null;
      const forwardFallbackPath = navigationPath?.length
        ? navigationPath
        : navigationSession?.path.points ?? navigationSession?.route.coordinates;
      if (!canFollow(cameraFix) || cameraFix.provider === 'ip' ||
          cameraFix.source === 'network' || cameraFix.accuracy > 50) {
        if (navigationCameraMode === 'forward' && forwardFallbackPath?.length) {
          return {
            coordinates: forwardFallbackPath,
            position: forwardFallbackPath[0],
            progress: navigationProgress || 0,
            cameraMode: 'forward',
            kind: guidance.rejoin ? 'rejoin' : 'route',
          };
        }
        return null;
      }
      if (!navigationPath?.length) return null;
      if (navigationCameraMode === 'forward' && (!follow.following || follow.waiting)) return null;
      return { coordinates: navigationPath, position: cameraFix.coordinates, progress: navigationProgress,
        accuracy: cameraFix.accuracy, referenceAllowed: navigationSession?.positionAssessment?.allowReference,
        cameraMode: navigationCameraMode, kind: guidance.rejoin ? 'rejoin' : 'route' };
    }
    const route = navigation.route;
    return routePreviewMode === 'forward' && panel === 'route' && route?.coordinates.length
      ? { coordinates: route.coordinates, position: route.coordinates[0], progress: 0, cameraMode: 'forward', kind: 'route' } : null;
  }, [guidance.active, guidance.rejoin, navigationCameraMode, follow.following, follow.waiting,
    navigationSession?.arrived, navigationSession?.positionAssessment, navigationSession?.path.points, navigationSession?.route.coordinates, cameraFix, navigationPath, navigationProgress, routePreviewMode, panel, navigation.route]);
  const navigationDisplayJoin = useMemo(() => navigationSession && !navigationSession.offRoute && !navigationSession.departurePending
    ? navigationReferenceJoinProgress(navigationCues, navigationSession.path) : undefined,
  [navigationCues, navigationSession]);
  // Position arrows use measured travel direction, never the planned route tangent.
  const navigationMarkerHeading = markerHeading;
  const focusSection = (value: SectionSettings) => {
    if (!value.plane) return;
    if (value.survey) {
      const range = surveyRange(value.survey);
      const points = [
        surveyCoordinate(value.survey, range.start),
        surveyCoordinate(value.survey, range.end),
      ];
      // Wait for the favorites split to close before fitting the full map.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          map.current?.fitCollection(points, {
            top: 140,
            right: 84,
            bottom: 120,
            left: 48,
          });
        }),
      );
      return;
    }
    map.current?.stop();
    map.current?.focusPoint(
      value.plane.center,
      Math.max(
        3,
        Math.min(
          20,
          Math.log2(
            40075016 / (Math.max(value.plane.width, value.plane.height) * 2),
          ),
        ),
      ),
    );
  };
  const prepareSectionEditing = () => {
    tracks.finish();
    tracks.select(null);
    annotations.select(null);
    navigation.setPicking(null);
    position.free();
    setPanel(null);
    setPlanePreview(null);
    setSectionHistory([]);
    setSectionListOpen(false);
    setSectionCursor(null);
    setSectionEditing(true);
  };
  const openSection = (id: string) => {
    const item = sections.items.find((s) => s.id === id);
    if (!item) return;
    if (item.settings.survey) {
      measurement.close();
      tracks.finish();
      tracks.select(null);
      annotations.select(null);
      annotations.setPicking(null);
      navigation.setPicking(null);
      position.free();
      setPanel(null);
      setProfileOpen(false);
      setSectionEditing(false);
      setSectionListOpen(false);
      survey.open(item);
      focusSection(item.settings);
      return;
    }
    survey.close();
    sections.select(id);
    if (
      !item.settings.enabled &&
      !setSection({ ...item.settings, enabled: true })
    )
      return;
    prepareSectionEditing();
    setProfileOpen(true);
    focusSection(item.settings);
  };
  const toggleSection = () => {
    if (!sectionReady) return;
    if (
      !sectionListOpen &&
      !survey.active &&
      !sectionEditing &&
      sections.items.length === 0
    ) {
      createSection();
      return;
    }
    if (!prepareFeatureSwitch(false)) return;
    survey.close();
    measurement.close();
    tracks.select(null);
    annotations.select(null);
    navigation.setPicking(null);
    position.free();
    setPanelPrepared(null);
    setProfileOpen(false);
    setPlanePreview(null);
    setSectionEditing(false);
    setSectionListOpen((open) => !open);
  };
  const createSection = () => {
    if (!prepareFeatureSwitch(false)) return;
    measurement.close();
    tracks.select(null);
    annotations.select(null);
    annotations.setPicking(null);
    navigation.setPicking(null);
    position.free();
    setPanelPrepared(null);
    setSectionListOpen(false);
    setSectionEditing(false);
    setProfileOpen(false);
    survey.start();
  };
  const annotationOverlay = useMemo(() => {
    const target = featureMove?.target;
    if (annotationPreview)
      return annotations.items.map((item) =>
        item.id === annotationPreview.id ? annotationPreview : item,
      );
    return target?.kind === 'annotation' && featureMove
      ? annotations.items.map((item) =>
          item.id === target.id
            ? { ...item, coordinates: featureMove.coordinate }
            : item,
        )
      : annotations.items;
  }, [annotations.items, featureMove, annotationPreview]);
  const linkedPhotos = useMemo(
    () => mapPhotos(photos.items, annotationOverlay),
    [photos.items, annotationOverlay],
  );
  const photoOverlay = useMemo(
    () => photos.visible && navigation.picking === null ? linkedPhotos : [],
    [photos.visible, navigation.picking, linkedPhotos],
  );
  const displayedAnnotations = useMemo(() => {
    const photoMarkerIds = new Set(photoOverlay.filter(p => p.kind === 'annotation').map(p => p.annotationId));
    return annotationOverlay.map(a => a.kind === 'pin' && a.visible !== false && photoMarkerIds.has(a.id)
      ? { ...a, visible: false, _hiddenByPhoto: true } : a);
  }, [annotationOverlay, photoOverlay]);
  const mapAnnotations = useMemo(
    () => [...displayedAnnotations.filter(p=>!hiddenLegacy.has(p.id)), ...(editor.session?.pendingMarkers ?? []), ...teamPins, ...sharedPin, ...guideDrawings.pins],
    [displayedAnnotations, editor.session?.pendingMarkers, teamPins, sharedPin, guideDrawings.pins,hiddenLegacy],
  );
  const mapSection = useMemo(() => section.survey ? { ...section, enabled: false } : section, [section]);
  const mapSections = useMemo(() => sections.items.filter(s => !s.settings.survey), [sections.items]);
  const selectedAnnotation = annotationOverlay.find(
    (item) => item.id === annotations.selected,
  );
  const quickAnnotation = snapshotPin ?? selectedAnnotation;
  useEffect(() => setConfirmDeleteAnnotationId(null), [panel, quickAnnotation?.id]);
  useEffect(() => setMarkerNavigationStatus(''), [selectedAnnotation?.id, snapshotPin?.id]);
  const activePin = snapshotPin ?? (selectedAnnotation?.kind === 'pin' ? selectedAnnotation : null);
  const activePinId = activePin?.id;
  useEffect(() => {
    const focusShelfCard = panel === null && guideTarget?.fromShelf && guideTarget.pinId === activePinId;
    if (!activePinId || (!focusShelfCard && panel !== 'annotations') || comparison || annotations.picking || focusLock.locked || follow.following) return;
    const point = activePin!.coordinates;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const current = map.current;
        if (!current || current.isUserInteracting?.() || !document.querySelector(focusShelfCard ? '.selection-tools.is-annotation' : '.pin-editor')) return;
        current.focusPoint(point, current.cameraSnapshot()?.zoom ?? view.zoom);
      });
    });
    return () => cancelAnimationFrame(frame);
    // Only focus on entry. Typing, elevation refresh and camera gestures must not restart it.
  }, [activePinId, panel, comparison, annotations.picking, guideTarget?.fromShelf]);
  const selectedCoordinatePreview = !!(featureMove?.target.kind === 'annotation' && featureMove.target.id === selectedAnnotation?.id);
  const selectedCoordinateSampler = useCallback((point: Coordinate) => map.current?.groundElevation(point) ?? null, []);
  const selectedCoordinateElevation = useAnnotationCoordinateElevation(
    quickAnnotation?.id, quickAnnotation?.coordinates, selectedCoordinatePreview, selectedCoordinateSampler,
  );
  useEffect(() => {
    if (adjustingPinId && selectedAnnotation?.id !== adjustingPinId)
      setAdjustingPinId(null);
  }, [adjustingPinId, selectedAnnotation?.id]);
  const selectedPose = selectedAnnotation
    ? editorPose(selectedAnnotation)
    : null;
  const annotationPositionEditing = !!(selectedAnnotation && selectedPose &&
    !selectedAnnotation.trackAnchor && !selectedAnnotation.sectionAnchor &&
    annotations.edit && annotationTab === 'position' &&
    (selectedAnnotation.kind !== 'pin' || adjustingPinId === selectedAnnotation.id));
  const clearObjectSelection = () => {
    // Actual editing retains its draft. An inactive retained edit must not make
    // ordinary browsing permanently stick to the previous object.
    if ((snapshotPin && panel === 'annotations') || (annotations.edit && (panel === 'annotations' || annotationPositionEditing))) return;
    if (!annotations.select(null)) return;
    setActiveTrackNode(null);
    setTrackLinePoint(null);
    tracks.select(null);
    if (panel === 'annotations') setPanel(null);
  };
  const changeSection = (next: SectionSettings) => {
    setSectionHistory((history) => [...history.slice(-19), sectionDraft]);
    setSection(next);
  };
  const selectedTrack = tracks.saved.find(
    (track) => track.id === tracks.selectedId,
  );
  useEffect(() => {
    if (panel !== 'favorites' || boxSelecting || collectionSelectedKeys.length) return;
    const frame = requestAnimationFrame(() => {
      position.free();
      follow.pause();
    });
    return () => cancelAnimationFrame(frame);
  }, [panel, boxSelecting, collectionSelectedKeys.length]);
  const selectedDraft =
    tracks.selectedId === DRAFT_ID && tracks.draft.length > 0;
  const railTrack =
    selectedTrack ??
    (selectedDraft
      ? {
          id: DRAFT_ID,
          name: tracks.draftName || '路线草稿',
          createdAt: 0,
          segments: tracks.draft,
          edgeColors: tracks.edgeColors,
          style: tracks.style,
          nodes: tracks.vertices,
        }
      : null);
  const [activeAlternative, setActiveAlternative] = useState('main');
  const [routeDirection, setRouteDirection] = useState<{ id:string; reversed:boolean } | null>(null);
  const routeReversed = routeDirection?.id === railTrack?.id && !!routeDirection?.reversed;
  const selectedAlternatives = useMemo(
    () =>
      selectedTrack
        ? trackAlternatives(selectedTrack.segments, selectedTrack.style?.color)
        : [],
    [selectedTrack?.segments, selectedTrack?.style?.color],
  );
  useEffect(
    () => setActiveAlternative('main'),
    [tracks.selectedId, selectedTrack?.segments, tracks.draft],
  );
  const linePoint =
    trackLinePoint?.trackId === tracks.selectedId &&
    !tracks.drawing &&
    !areas.drawing &&
    !annotations.picking &&
    !sectionEditing
      ? trackLinePoint
      : null;
  const routeProfilePoint = linePoint ?? (
    railTrack && selectedAnnotation?.trackAnchor?.trackId === railTrack.id
      ? { trackId: railTrack.id, coordinate: selectedAnnotation.coordinates, distance: selectedAnnotation.trackAnchor.distance }
      : null
  );
  useEffect(() => {
    setTrackLinePoint((point) =>
      point?.trackId === tracks.selectedId ? point : null,
    );
  }, [tracks.selectedId]);
  const openFavoriteRoute = (id: string) => {
    const favorite = favorites.items.find((item) => item.id === id.slice('favorite:'.length));
    if (!favorite || !navigation.restore(favorite)) return;
    survey.close();
    tracks.select(null);
    annotations.select(null);
    areas.select(null);
    setTrackLinePoint(null);
    setPanel('route');
  };
  const selectLinePoint = (point: TrackLinePoint) => {
    if (point.trackId.startsWith('favorite:')) {
      if (!editor.session) openFavoriteRoute(point.trackId);
      return;
    }
    if (point.trackId.startsWith('measurement:')) return;
    if (editor.session) {
      if (editor.session.branch !== null)
        editor.change((value) => appendEditBranch(value, point.coordinate));
      else if (point.trackId === editor.session.track.id) {
        setRouteNodeSelection([]);
        setTrackLinePoint(point);
        editor.change((value) => ({ ...value, selected: null }));
      }
      return;
    }
    setRouteWindow('card');
    setRouteChild(false);
    position.free();
    follow.pause();
    tracks.select(point.trackId);
    annotations.select(null);
    areas.select(null);
    setActiveTrackNode(null);
    setQuickAdd(null);
    setProfileOpen(false);
    setPanel(null);
    setTrackLinePoint(point);
  };
  const openRoute = (id: string) => {
    setSavedNavigationError('');
    clearRouteIssue();
    clearRouteGap();
    const track = tracks.saved.find((t) => t.id === id);
    if (!track) return;
    survey.close();
    if (track.hidden) tracks.showTrack(id);
    tracks.finish();
    tracks.setVisible(true);
    selectLinePoint({
      trackId: id,
      coordinate: track.segments[0][0],
      distance: 0,
    });
  };
  const plannedEdit = useRef<{ createdAt: number; selectedId: string | null } | null>(null);
  const closeEditor = () => {
    if (plannedEdit.current) {
      tracks.select(plannedEdit.current.selectedId);
      plannedEdit.current = null;
    }
    setRouteNodeBox(false);
    setRouteNodeSelection([]);
    editor.close();
    setUnsavedExit(false);
    setRouteWindow('card');
    setActiveTrackNode(null);
    setTrackLinePoint(routeReturnPoint.current);
  };
  const saveEditor = (asCopy = false, name?: string) => {
    if (name !== undefined) editor.change(value => renameEditRoute(value, name));
    const current = editor.currentSession();
    if (!current) return false;
    const copyId = asCopy ? crypto.randomUUID() : '';
    const result = tracks.commitEdit(asCopy ? {
      ...current,
      original: { ...current.original, id: copyId, name: `${current.track.name} · 副本`, createdAt: Date.now() },
      track: { ...current.track, id: copyId, name: `${current.track.name} · 副本` },
      sources: [],
    } : current);
    if (!result.track) {
      editor.setError(result.error);
      setUnsavedExit(false);
      return false;
    }
    if (result.removed) {
      closeEditor();
      setTrackLinePoint(null);
      return true;
    }
    if (plannedEdit.current) {
      if (navigation.route?.createdAt === plannedEdit.current.createdAt) navigation.clear();
      plannedEdit.current = null;
    }
    const previous =
      routeReturnPoint.current?.coordinate ?? result.track.segments[0][0];
    closeEditor();
    setTrackLinePoint({
      trackId: result.track.id,
      coordinate: previous,
      distance: 0,
    });
    return true;
  };
  const autoSaveEditorForSwitch = (keepEditorForReturn: boolean) => {
    const current = editor.currentSession();
    if (!current) return true;
    if (!current.history.length) {
      if (!keepEditorForReturn) closeEditor();
      return true;
    }
    const result = tracks.commitEdit(current);
    if (!result.track) {
      editor.setError(result.error);
      setUnsavedExit(false);
      return false;
    }
    if (result.removed) {
      closeEditor();
      return true;
    }
    if (plannedEdit.current) {
      if (navigation.route?.createdAt === plannedEdit.current.createdAt)
        navigation.clear();
      plannedEdit.current = null;
    }
    setRouteNodeBox(false);
    setRouteNodeSelection([]);
    setRouteWindow('card');
    setActiveTrackNode(null);
    setUnsavedExit(false);
    if (keepEditorForReturn) editor.start(result.track);
    else closeEditor();
    return true;
  };
  const prepareFeatureSwitch = (keepEditorForReturn: boolean, saveLineDraft = true) => {
    setOperationSwitchError('');
    if (editor.currentSession() && !autoSaveEditorForSwitch(keepEditorForReturn)) {
      setOperationSwitchError(editor.error || '路线草稿自动保存失败，草稿已保留。');
      return false;
    }
    if (saveLineDraft && (tracks.editing || tracks.draft.some((line) => line.length)) && !tracks.complete()) {
      setOperationSwitchError(tracks.error || '线稿自动保存失败，草稿已保留。');
      return false;
    }
    return true;
  };
  panelTransitionGate.current = (next) => prepareFeatureSwitch(next !== 'track', next !== 'track');
  const leaveComparison = () => {
    // A comparison selection belongs to its pane. Don't reopen the old toolbar on the main map.
    if (activePin && !annotations.select(null)) return;
    setGuideTarget(undefined);
    setComparison(null);
  };
  const requestComparisonExit = (exit: () => void = leaveComparison) => {
    const current = editor.currentSession();
    comparisonExitGate.request({
      editingRoute: !!current,
      dirtyRoute: !!current?.history.length,
      closeRouteEditor: closeEditor,
      confirmRouteExit: () => setUnsavedExit(true),
      exitComparison: exit,
    });
  };
  const backEditor = (name?: string) => {
    if (name !== undefined) editor.change(value => renameEditRoute(value, name));
    if (editor.currentSession()?.history.length) setUnsavedExit(true);
    else closeEditor();
  };
  const beginRouteEdit = (track: ManualTrack) => {
    setSavedNavigationError('');
    clearRouteGap();
    clearRouteIssue();
    routeReturnPoint.current = trackLinePoint;
    tracks.select(track.id);
    tracks.finish();
    setPanel(null);
    setRouteWindow('card');
    setRouteChild(false);
    annotations.select(null);
    editor.start(track);
    setRouteNodeBox(false);
    const entryNode = trackLinePoint?.trackId === track.id
      ? track.segments.flat().find(point => equalCoordinate(point, trackLinePoint.coordinate))
      : undefined;
    setRouteNodeSelection(entryNode ? [entryNode] : []);
    if (entryNode) {
      setTrackLinePoint(null);
      editor.change(value => selectEditNode(value, entryNode));
    } else if (trackLinePoint?.trackId !== track.id) setTrackLinePoint(null);
  };
  const editPlannedPoints = () => {
    const route = navigation.route;
    if (!route) return;
    plannedEdit.current = { createdAt: route.createdAt, selectedId: tracks.selectedId };
    guidance.stop();
    routeReturnPoint.current = trackLinePoint;
    setTrackLinePoint(null);
    setRouteNodeSelection([]);
    setRouteNodeBox(false);
    tracks.finish();
    setPanel(null);
    setRouteWindow('card');
    annotations.select(null);
    editor.start({ id: crypto.randomUUID(), name: route.name || defaultRouteName({ name: navigation.start?.name || '起点' }, { name: navigation.end?.name || '终点' }), createdAt: Date.now(), source: 'manual', navigationMode: route.mode,
      segments: [route.coordinates.map(p => [...p] as Coordinate)] }, true);
  };
  const addEditPoint = () => {
    const current = editor.session;
    if (!current) return;
    const syncAddedNode = (changed: boolean) => {
      if (!changed) return;
      const selected = editor.currentSession()?.selected;
      setRouteNodeSelection(selected ? [selected] : []);
      setTrackLinePoint(null);
    };
    if (current.selected) {
      const segment = current.track.segments.find((l) =>
        l.some((p) => equalCoordinate(p, current.selected!)),
      );
      const index =
        segment?.findIndex((p) => equalCoordinate(p, current.selected!)) ?? -1;
      const other = segment?.[index + 1] ?? segment?.[index - 1];
      if (other)
        syncAddedNode(editor.change((v) =>
          insertEditNode(v, [
            (current.selected![0] + other[0]) / 2,
            (current.selected![1] + other[1]) / 2,
          ]),
        ));
    } else if (trackLinePoint?.trackId === current.track.id)
      syncAddedNode(editor.change((v) =>
        insertEditNode(
          v,
          trackLinePoint.coordinate,
          trackLinePoint.sourceDistance ?? trackLinePoint.distance,
        ),
      ));
    else editor.setError('请先点选需要添加节点的线段。');
  };
  const routeVisible =
    !!railTrack &&
    !tracks.drawing &&
    !guidance.active &&
    !areas.drawing &&
    !(areas.selected && areaEditing) &&
    !sectionEditing &&
    !survey.active;
  const recenterCoordinates = (coordinates: readonly [number, number][], kind: 'marker' | 'route' | 'area' | 'other') => {
    const plan = objectRecenterPlan(coordinates, kind, map.current?.cameraSnapshot()?.zoom ?? 15);
    if (plan?.kind === 'fitCollection') map.current?.fitCollection(plan.coordinates);
    else if (plan?.kind === 'focusPoint') map.current?.focusPoint(plan.coordinate, plan.zoom);
  };
  const recenterCatalogEntry = (entry: CatalogEntry) => {
    if (entry.kind === 'pin' || entry.kind === 'model') recenterCoordinates([entry.annotation.coordinates], 'marker');
    else recenterCoordinates(collectionPreviewPoints(entry), entry.kind === 'route' || entry.kind === 'track' ? 'route' : entry.kind === 'area' ? 'area' : 'other');
  };
  const recenterObject = (target: { kind: 'annotation' | 'track' | 'area' | 'route'; id?: string }) => {
    if (target.kind === 'annotation') {
      const item = snapshotPin?.id === target.id ? snapshotPin : annotations.items.find(value => value.id === target.id);
      if (item) recenterCoordinates([item.coordinates], 'marker');
    } else if (target.kind === 'area') {
      const item = areas.items.find(value => value.id === target.id);
      if (item) recenterCoordinates(item.boundary, 'area');
    } else if (target.kind === 'track') {
      const item = tracks.saved.find(value => value.id === target.id);
      recenterCoordinates((item?.segments ?? (target.id === DRAFT_ID ? tracks.draft : [])).flat(), 'route');
    } else {
      recenterCoordinates(navigation.route?.coordinates ?? selectedTrack?.segments.flat() ?? [], 'route');
    }
  };
  useEffect(() => {
    if (
      !guidance.active && !layers.outdoorContours &&
      !manualAngleGesture.current &&
      manualNavigationPose.current?.bearing === undefined &&
      (position.direction === 'device' || (position.direction === 'motion' && follow.following)) &&
      directionHeading !== null &&
      !follow.blocked
    )
      map.current?.view(manualNavigationPose.current?.pitch ?? view.pitch, directionHeading, false);
  }, [guidance.active, layers.outdoorContours, position.direction, directionHeading, follow.following, follow.blocked]);
  const {
    savedNavigationError,
    savedNavigationGap,
    setSavedNavigationError,
    setDisconnectedNavigationError,
    clearRouteIssue,
    clearRouteGap,
    focusRouteIssue,
    focusRouteGap,
    navigationTarget,
    setNavigationTarget,
    startGuidance,
    navigateFavorite,
    navigateTrack,
    onRouteApplied,
  } = useGuidanceWorkflow({
    guidance,
    position,
    initialFix: position.fix,
    follow,
    recorder,
    navigation,
    tracks,
    map,
    activeAlternative,
    onOpenRoute: openRoute,
    onOpenRouteCard: () => {
      setNavigationDisplayOpen(false);
      setPanel('route');
    },
    onInvalidRoute: () => setPanel('route'),
    recordingEnabled: !desktopShell,
    onActivateUi: () => {
      setNavigationDisplayOpen(false);
      setBoxSelecting(false);
      setCollectionSelectedKeys([]);
      setCollectionOutputKey(null);
      setBoxSelectionAction(null);
      setSectionEditing(false);
      setProfileOpen(false);
      tracks.finish();
      tracks.select(null);
      annotations.select(null);
      navigation.setPicking(null);
      setQuickAdd(null);
      setPanel(null);
    },
  });
  const [routePositionStatus, setRoutePositionStatus] = useState<{ message: string; place: RoutePlace | null; forced?: boolean } | null>(null);
  const [routePositionNonce, setRoutePositionNonce] = useState(0);
  const quickSearchNavigation = useSearchQuickNavigation({
    navigation,
    fix: position.fix,
    locationError: position.locationError,
    active: guidance.active,
    panelOpen: panel === 'route',
    locate: () => position.locate(),
    onRouteApplied: (route) => {
      onRouteApplied(route);
      map.current?.fitCollection(route.coordinates, { top: 100, right: 64, bottom: 230, left: 24 });
    },
  });
  const beginGuidance = () => {
    if (!guidance.active) {
      navigationCameraRestore.current = routePreviewRestore.current ?? map.current?.cameraSnapshot() ?? null;
    }
    startGuidance();
  };
  const wasGuiding = useRef(false);
  useLayoutEffect(() => {
    if (guidance.active && !wasGuiding.current) {
      if (!navigationCameraRestore.current)
        navigationCameraRestore.current = routePreviewRestore.current ?? map.current?.cameraSnapshot() ?? null;
      routePreviewRestore.current = null;
      routePreviewInitialCamera.current = false;
      routePreviewId.current = null;
      setRoutePreviewMode(null);
      setNavigationCameraMode(layers.outdoorContours ? 'forward' : routePreviewMode ?? 'top');
    }
    if (wasGuiding.current && !guidance.active) {
      setNavigationViewNotice('');
      const camera = navigationCameraRestore.current;
      navigationCameraRestore.current = null;
      routePreviewRestore.current = null;
      routePreviewInitialCamera.current = false;
      routePreviewId.current = null;
      setRoutePreviewMode(null);
      setNavigationCameraMode(layers.outdoorContours ? 'forward' : 'top');
      if (camera && !layers.outdoorContours) {
        const current = map.current?.cameraSnapshot();
        map.current?.restoreCamera({
          ...camera,
          zoom: current?.zoom ?? camera.zoom,
          detailZoom: current?.detailZoom ?? camera.detailZoom,
        });
      }
    }
    wasGuiding.current = guidance.active;
  }, [guidance.active]);
  const showRoutePreview = (forward: boolean) => {
    const route = navigation.route;
    if (!route?.coordinates.length) return;
    if (routePreviewMode === null) {
      if (!routePreviewRestore.current)
        routePreviewRestore.current = map.current?.cameraSnapshot() ?? null;
      routePreviewInitialCamera.current = true;
      routePreviewId.current = route.createdAt;
    }
    const mode = forward ? 'forward' : 'top';
    setRoutePreviewMode(mode);
  };
  useLayoutEffect(() => {
    if (!routePreviewMode || panel !== 'route' || guidance.active) return;
    const route = navigation.route;
    if (!route?.coordinates.length) return;
    const initialZoom = routePreviewMode === 'forward' ? navigationCloseZoom(route.mode) : undefined;
    routePreviewInitialCamera.current = false;
    map.current?.previewNavigation(route.coordinates[0], route.coordinates, routePreviewMode === 'forward', initialZoom);
  }, [routePreviewMode]);
  const endRoutePreview = (restore = true) => {
    const camera = routePreviewRestore.current;
    routePreviewRestore.current = null;
    routePreviewInitialCamera.current = false;
    routePreviewId.current = null;
    setRoutePreviewMode(null);
    if (restore && camera) {
      const current = map.current?.cameraSnapshot();
      map.current?.restoreCamera({
        ...camera,
        zoom: current?.zoom ?? camera.zoom,
        detailZoom: current?.detailZoom ?? camera.detailZoom,
      });
    }
  };
  useEffect(() => {
    if (routePreviewMode && routePreviewId.current !== (navigation.route?.createdAt ?? null))
      endRoutePreview(false);
  }, [navigation.route?.createdAt, routePreviewMode]);
  useEffect(() => {
    if (routePreviewMode && panel !== 'route') endRoutePreview();
  }, [panel, routePreviewMode, guidance.active]);
  useEffect(() => {
    if (!trackLinePoint) return;
    if (trackLinePoint.trackId === DRAFT_ID) {
      if (!tracks.draft.some((line) => line.length > 0)) setTrackLinePoint(null);
      return;
    }
    if (editor.session?.track.id === trackLinePoint.trackId && editor.session.sources.length === 0) {
      return;
    }
    if (shouldClearRouteDiagnostic(trackLinePoint.trackId, tracks.saved)) {
      setTrackLinePoint(null);
    }
  }, [trackLinePoint, tracks.saved, tracks.draft, editor.session]);
  useEffect(() => {
    if (routeWindow !== 'card' && (!railTrack || railTrack.hidden)) {
      setRouteWindow('card');
    }
  }, [routeWindow, railTrack?.id, railTrack?.hidden]);
  useEffect(() => {
    const session = editor.session;
    if (!session || session.original.id === DRAFT_ID) return;
    if (!session.sources.some((source) => source.id === session.original.id)) return;
    if (!tracks.saved.some((track) => track.id === session.original.id)) {
      routeReturnPoint.current = null;
      closeEditor();
    }
  }, [editor.session, tracks.saved]);
  useEffect(() => {
    if (areas.drawing) return;
    const selectedArea = areas.selected
      ? areas.items.find((area) => area.id === areas.selected)
      : undefined;
    if (areaEditing && (!selectedArea || selectedArea.visible === false)) {
      setAreaEditing(false);
    }
    if (areas.selected && !selectedArea) {
      areas.select(null);
    }
  }, [areas.drawing, areas.selected, areas.items, areaEditing]);
  const hasPlannedStops = navigation.stops.some((stop) => !!stop.place);
  useEffect(() => {
    if (!hasPlannedStops && !navigation.route) {
      map.current?.previewRoute(null);
      if (routePreviewMode) endRoutePreview(false);
    }
  }, [hasPlannedStops, navigation.route, routePreviewMode]);
  const stopNavigation = () => {
    // A restored favorite is an independent map overlay. Hide the matching copy
    // as well as clearing the transient plan; its saved geometry remains intact.
    if (navigation.route && !favorites.hideRoute(navigation.route) && !guidance.active) return false;
    searchNavigationDraft.clear();
    endRoutePreview();
    setNavigationDisplayOpen(false);
    guidance.stop();
    navigation.clear();
    setNavigationTarget(null);
    tracks.select(null);
    setTrackLinePoint(null);
    map.current?.previewRoute(null);
    setPanel(null);
    return true;
  };
  const routeOverlay = useMemo(
    () => {
      const activeRoute = guidance.active ? guidance.session?.route : null;
      const start = activeRoute && guidance.session
        ? navigationStartPlace(guidance.session, navigation.start)
        : navigation.start;
      const end = activeRoute
        ? activeRoute.stops?.at(-1) ?? { name: '终点', coordinates: activeRoute.coordinates.at(-1)! }
        : navigation.end;
      return {
        start: navigation.visible ? start : null,
        end: navigation.visible ? end : null,
        route: navigation.visible ? activeRoute ?? navigation.route : null,
        via: navigation.visible ? activeRoute?.stops?.slice(1, -1) ?? navigation.via : [],
        navigationProgress: activeRoute ? navigationDisplayJoin ?? navigationSession?.progress : undefined,
        navigationClose: !!activeRoute && navigationCues?.kind === 'route' && navigationCues.cameraMode !== 'top',
      };
    },
    [
      navigation.start,
      navigation.end,
      navigation.route,
      navigation.via,
      navigation.visible,
      navigationDisplayJoin,
      guidance.active,
      guidance.session?.route,
      guidance.session?.originalRoute,
      navigationSession?.progress,
      navigationCues?.kind,
      navigationCues?.cameraMode,
    ],
  );
  const savedTrackOverlay = useMemo(() => [...tracks.overlaySaved,
          ...favorites.items.filter(f => f.visible && (navigation.visible || !samePlannedRoute(f.route, navigation.route))).map(f => ({ id:`favorite:${f.id}`, name:f.name, createdAt:f.savedAt, segments:f.route.segments?.map(s => s.coordinates) ?? [f.route.coordinates], style:{ color:'#337aaa', width:2 } })),
          ...measurement.saved.items.filter(m => m.visible).map(m => ({ id:`measurement:${m.id}`, name:m.name, createdAt:m.updatedAt, segments:[m.points.map(p => p.coordinates)], style:{ color:'#bc5d22', width:2 } })),
        ],
    [tracks.overlaySaved, favorites.items, measurement.saved.items, navigation.visible, navigation.route],
  );
  const visibleLinePoint = panel === null ? linePoint : null;
  const trackOverlay = useMemo(
    () =>
      composeTrackOverlay({
        saved: savedTrackOverlay,
        draft: tracks.draft,
        session: editor.session,
        nodeSelection: editor.session ? { trackId: editor.session.track.id, points: routeNodeSelection } : undefined,
        recording: liveRecording,
        visible: tracks.visible || recorder.record.phase !== 'idle',
        draftEdgeColors: tracks.edgeColors,
        style: tracks.style,
        nodes: tracks.vertices,
        drawing: tracks.drawing,
        selectedId: tracks.selectedId,
        reversed:routeReversed,
        snapTargets: tracks.snapping,
        alternativeId: activeAlternative,
        linePoint: visibleLinePoint,
      }),
    [
      liveRecording,
      editor.session,
      routeNodeSelection,
      activeAlternative,
      visibleLinePoint,
      recorder.record.phase,
      savedTrackOverlay,
      tracks.draft,
      tracks.edgeColors,
      tracks.visible,
      tracks.style,
      tracks.vertices,
      tracks.drawing,
      tracks.selectedId,
      routeReversed,
      tracks.snapping,
    ],
  );
  const routeDisplay = useRouteDisplay(
    trackOverlay,
    routeOverlay,
    railTrack?.id ?? null,
    follow.blocked || !!editor.session || measurement.active || survey.active,
  );
  const printTracks = useMemo(() => {
    const output: { paths: PrintTrack[]; colors: string[] } = { paths: [], colors: [] };
    const overlay = routeDisplay.tracks;
    const selection = terrainPrint.selection;
    if (!terrainPrint.open || terrainPrint.shape || !selection || !overlay.visible) return output;
    const items = overlay.saved
      .filter(track => !track.hidden && !track.id.startsWith('measurement:') && !track.id.startsWith('favorite:'))
      .map(savedTrackRenderItem);
    items.push(draftTrackRenderItem(overlay));
    for (const item of items) {
      for (const feature of trackLineFeatures(item, overlay)) {
        if (feature.geometry.type !== 'MultiLineString' || typeof feature.properties?.color !== 'string') continue;
        for (const line of feature.geometry.coordinates) {
          for (const path of selectPrintTracks(selection, [line.map(([lng, lat]) => [lng, lat])])) {
            output.paths.push(path);
            output.colors.push(feature.properties.color);
          }
        }
      }
    }
    return output;
  }, [terrainPrint.open, terrainPrint.shape, terrainPrint.selection, routeDisplay.tracks]);
  useEffect(() => {
    if (!guidance.active || panel || quickAdd || editor.session || measurement.active || sectionEditing)
      setNavigationDisplayOpen(false);
  }, [guidance.active, panel, quickAdd, editor.session, measurement.active, sectionEditing]);
  const update = (patch: Partial<LayerSettings>) => {
    if (patch.terrain === false && layers.outdoorContours) {
      patch = { ...patch, outdoorContours: false };
      if (outdoorCameraRestore.current) outdoorCameraRestore.current = { ...outdoorCameraRestore.current, pitch: 0 };
    }
    if (patch.contourInterval !== undefined) saveContourInterval(patch.contourInterval);
    if (patch.terrain !== undefined) map.current?.setTerrainMode(patch.terrain);
    setLayers((current) => applyLayerPatch(current, patch));
  };
  const selectBasemapSource = (settings: LayerSettings, sourceId: string) => {
    mapSources.select(sourceId);
    update(settingsForBasemapSource(settings, layers));
  };
  const openCachedMap = useOfflineMapMode(update, mapSources.select);
  const cacheRoutes = useMemo(() => [
    ...(navigation.route ? [{ id: 'planned', name: navigation.route.name || '当前规划路线', segments: [navigation.route.coordinates] }] : []),
    ...(tracks.draft.some(segment => segment.length >= 2) ? [{ id: 'draft', name: tracks.draftName || '当前画线草稿', segments: tracks.draft }] : []),
    ...tracks.saved.map(track => ({ id: track.id, name: track.name, segments: track.segments })),
    ...favorites.items.map(item => ({ id: `favorite:${item.id}`, name: item.name, segments: [item.route.coordinates] })),
  ].filter(route => route.segments.some(segment => segment.length >= 2)).map(route => ({ ...route, segments: route.segments.filter(segment => segment.length >= 2) })), [navigation.route, tracks.draft, tracks.draftName, tracks.saved, favorites.items]);
  const favoriteCacheRoutes = useMemo(() => cacheRoutes.filter(route => route.id !== 'planned' && route.id !== 'draft'), [cacheRoutes]);
  const socialRoutes = useMemo(() => (panel === 'friends' || chatCompact) ? cacheRoutes.map(socialRouteChoice) : [], [cacheRoutes, panel, chatCompact]);
  const mapTracks = useMemo(() => {
    const base = socialRouteOverlay(routeDisplay.tracks, sharedRoute);
    const lines = guideDrawings.lines;
    if (!lines.length && !hiddenLegacy.size && !shownLegacyLines.length && !legacyLineStyles.size) return base;
    if (!base.visible) return lines.length ? { ...base, visible:true, saved:lines, draft:[], nodes:[], linePoint:null, activeNode:null } : base;
    const saved = base.saved.filter(t => !hiddenLegacy.has(t.id)).map(track => {
      const style = legacyLineStyles.get(track.id);
      return style ? { ...track, style: { ...track.style, ...style } } : track;
    });
    const restored = shownLegacyLines.filter(line => line.id !== editor.session?.track.id && !saved.some(t => t.id === line.id));
    return { ...base, saved:[...saved, ...restored, ...lines] };
  }, [routeDisplay.tracks, sharedRoute, guideDrawings.lines, hiddenLegacy, shownLegacyLines, legacyLineStyles, editor.session?.track.id]);
  const mapTracksWithDistances = useMemo(() => mapTracks.visible && guideLegs.labels.length
    ? { ...mapTracks, guideDistances: guideLegs.labels } : mapTracks, [mapTracks, guideLegs.labels]);
  function openGuidePin(guide: Guide, pinId: string, origin: 'map' | 'shelf' | 'comparison' = 'shelf') {
    const pin = guide.preview.pins.find(p => p.id === pinId);
    if (!pin || focusLock.locked || editor.session || measurement.active || survey.active || !switchFromSection()) return false;
    if (!annotations.select(guide.id.startsWith('trip-') ? pin.id : null)) return false;
    preserveFavoritesFocus();
    setTrackLinePoint(null);
    setActiveTrackNode(null);
    areas.select(null);
    setProfileOpen(false);
    tracks.select(null);
    setAdjustingPinId(null);
    const repeat = origin === 'map' && panel === null && guideTarget?.id === guide.id && guideTarget.pinId === pinId;
    setGuideTarget({id:guide.id,pinId,fromShelf:origin === 'shelf'});
    if (origin !== 'comparison') {
      setPanel(repeat ? 'annotations' : null);
      userBrowse();
      position.free();
      follow.pause();
    }
    return true;
  }
  function openGuide(target:{id:string;pinId?:string}){
    if(focusLock.locked || editor.session || measurement.active || survey.active)return;
    const guide = library.guides.find(g => g.id === target.id);
    if (guide && target.pinId) { openGuidePin(guide, target.pinId, 'map'); return; }
    if (!annotations.select(null)) return;
    setGuideTarget(undefined);
    setCollectionSelectedKeys([]);setCollectionOutputKey(null);
    library.setInitial({...target});
    setPanel('favorites');
  }
  function guideMapPadding() {
    const panel = document.querySelector('#map-control-panel[data-panel-kind="favorites"]')?.getBoundingClientRect();
    const mapArea = document.querySelector('.observatory.home-map > .map-canvas')?.getBoundingClientRect();
    const toolbar = document.querySelector('.control-dock > .map-toolbar')?.getBoundingClientRect();
    const padding = {top:44,bottom:38,left:44,right:44};
    if (!panel || !mapArea) return padding;
    if (panel.width >= mapArea.width * 0.7) {
      padding.top = Math.max(padding.top, panel.bottom - mapArea.top + 36);
    } else if (panel.left <= mapArea.left + 24) {
      padding.left = Math.max(padding.left, panel.right - mapArea.left + 20);
    }
    if (toolbar?.height) padding.bottom = Math.max(padding.bottom, mapArea.bottom - toolbar.top + 12);
    return padding;
  }
  function locateGuide(guide:Guide,pinId?:string,withShelf=panel === 'favorites'){
    const pin=pinId?guide.preview.pins.find(p=>p.id===pinId):undefined;
    const points=pin?[pin.coordinates]:[
      ...guide.preview.pins.filter(p=>p.visible).map(p=>p.coordinates),
      ...guide.preview.lines.filter(l=>!l.hidden).flatMap(l=>l.segments.flat()),
      ...(guide.preview.areas??[]).flatMap(a=>a.boundary),
    ];
    if(!points.length){setMapStatus('暂无可显示的地点，请先显示标记。');return;}
    if(!guide.visible || pin?.visible===false){
      const updated=library.onUpdate(guide.id,g=>({...g,visible:true,preview:{...g.preview,
        pins:g.preview.pins.map(p=>p.id===pinId?{...p,visible:true}:p)}}));
      if(!updated)return;
    }
    preserveFavoritesFocus();
    if (!withShelf) setPanel(null);
    userBrowse();position.free();follow.pause();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(points.length===1)map.current?.focusPoint(points[0]!, map.current?.cameraSnapshot()?.zoom ?? view.zoom);
      else map.current?.fitCollection(points,withShelf
        ? guideMapPadding() : {top:115,bottom:120,left:50,right:85});
    }));
  }
  const previewCacheTrip = (trip: import('@/modules/outdoor/offline').TripPackage) => {
    const preview = cachePackagePreview(trip);
    if (preview.plannedBounds) {
      const [w, s, e, n] = preview.plannedBounds;
      map.current?.fitRoute([[w, s], [e, n]]);
    }
    map.current?.highlightOffline(trip);
    setMapStatus(`${trip.name} · ${preview.progress.done}/${preview.progress.total}项 · 规划范围${preview.areaGeometry === 'available' ? '与所选区域' : preview.routeGeometry === 'available' ? '与原路线' : '；旧包无原路线几何'}`);
  };
  const openAreaCache = (areaId: string) => {
    setAreaEditing(false);
    setRouteCacheTarget({ areaId, tab: 'setup', returnPanel: null });
    setPanel('cache');
  };
  useMapTools({
    read: () => ({
      layers,
      view,
      point,
      satellite,
      geology,
      map: map.current?.inspect(),
    }),
    configure: (patch, pitch, bearing) => {
      update(patch);
      if (pitch !== undefined || bearing !== undefined)
        map.current?.view(pitch ?? view.pitch, bearing ?? view.bearing, false);
    },
  });
  const branchEditing = !!editor.session && editor.session.branch !== null;
  const positionStatusText = position.locationError ||
    position.directionError ||
    (position.locating ? '正在获取当前位置…' : displayedFix?.provider === 'ip' ? `${position.fallbackReason || '定位不可用'} · IP估计，可能偏离${position.direction === 'motion' ? '；IP定位无运动朝向' : ''}` :
      displayedFix?.source === 'network' ? `系统网络定位 · 约 ±${Math.round(displayedFix.accuracy)} 米 · 仅本机显示` :
      position.direction === 'motion' ? motionHeading.status : '');
  const positionStatusWanted = !guidance.active && (
    !!position.directionError ||
    (position.direction === 'motion' && !!motionHeading.status) ||
    (position.showStatus && displayedFix?.source === 'network') ||
    !!position.locationError ||
    position.locating
  ) && !panel && !measurement.active && !selectedAnnotation && !tracks.drawing && !branchEditing && !!positionStatusText;
  const [autoHiddenPositionStatus, setAutoHiddenPositionStatus] = useState<string | null>(null);
  useEffect(() => {
    if (!positionStatusWanted || position.locating) {
      if (position.locating) setAutoHiddenPositionStatus(null);
      return;
    }
    setAutoHiddenPositionStatus(null);
    const timer = window.setTimeout(() => setAutoHiddenPositionStatus(positionStatusText), 4500);
    return () => window.clearTimeout(timer);
  }, [positionStatusWanted, positionStatusText, position.locating]);
  const showPositionStatus = positionStatusWanted && (position.locating || autoHiddenPositionStatus !== positionStatusText);
  const branchTip = branchEditing
    ? (editor.session!.track.segments[editor.session!.branch!].at(-1) ?? null)
    : null;
  const branchSavedCandidates = useMemo(() => branchEditing
    ? tracks.saved
          .filter(
            (t) =>
              !t.hidden && !editor.session!.sources.some((s) => s.id === t.id),
          )
          .flatMap((t) => t.segments.flat())
    : [], [branchEditing, editor.session?.sources, tracks.saved]);
  const branchCandidates = useMemo(() => branchEditing
    ? [...editor.session!.track.segments.flat(), ...branchSavedCandidates]
    : [], [branchEditing, editor.session?.track.segments, branchSavedCandidates]);
  const drawingToScreen = useCallback((point: Coordinate) => map.current?.toScreen(point) ?? null, []);
  const continueAtVisibleTrack = (point: Coordinate) => {
    if (tracks.draft.some((segment) => segment.length)) return false;
    const activeMap = map.current,
      screen = activeMap?.toScreen(point) ?? null;
    if (!activeMap || !screen) return false;
    const hit = activeMap.pickTrackContinuation(screen);
    if (!hit) return false;
    const saved = tracks.saved.find((track) => track.id === hit.track.id);
    if (!saved) return false;
    return tracks.continueTrack(saved.id, { coordinate: hit.coordinate, distance: hit.distance });
  };
  const drawingSnapViewport = useCallback(() => map.current?.getSnapViewport() ?? null, []);
  const drawBranchVertex = (point: Coordinate, section?: Coordinate[]) => {
    let committed: { track: ManualTrack; line: Coordinate[] } | undefined;
    editor.change((value) => {
      const next = appendEditBranch(
        value,
        point,
        tracks.saved.find(
          (t) =>
            !t.hidden &&
            t.id !== value.track.id &&
            !value.sources.some((s) => s.id === t.id) &&
            t.segments.some((line) =>
              line.some((p) => equalCoordinate(p, point)),
            ),
        ),
        section,
      );
      if (next !== value && value.branch !== null) {
        const before = value.track.segments[value.branch];
        committed = { track: next.track, line: next.track.segments[value.branch].slice(before.length - 1) };
      }
      return next;
    });
    if (committed) {
      const receipt = { trackId: committed.track.id, segments: committed.track.segments };
      const overlays = comparison ? comparisonDrawings : [drawing];
      overlays.forEach(overlay => overlay.current?.retainCommit(receipt, committed!.line));
    }
  };
  const suggestionValues = useMemo(
    () => ({
      name: [
        ...annotations.items.map((a) => a.name),
        ...tracks.saved.map((t) => t.name),
        ...photos.items.map((p) => p.title || p.name),
      ],
      note: [
        ...annotations.items.flatMap((a) => [
          a.note || '',
          ...(a.attributes ?? []).map((f) => f.value),
        ]),
        ...photos.items.map((p) => p.note || ''),
      ],
      attribute: annotations.items.flatMap((a) =>
        (a.attributes ?? []).map((f) => f.name),
      ),
    }),
    [annotations.items, tracks.saved, photos.items],
  );
  const previousRoutePanel = useRef(panel);
  useEffect(() => {
    if (previousRoutePanel.current === 'route' && panel !== 'route' &&
        !navigation.route && !guidance.active) navigation.clear();
    previousRoutePanel.current = panel;
  }, [panel]);
  // Opening a panel never changes the rail's geometry. Only an actual editing
  // task can temporarily disable the marker action; its slot remains mounted.
  const canAddCenterMarker = !savedNavigationError.includes('已定位约') && (focusLock.locked || (
    !areas.drawing &&
    !(areas.selected && areaEditing) &&
    !annotations.picking &&
    navigation.picking === null &&
    !sectionEditing &&
    !selectedPhoto &&
    !featureMove &&
    !measurement.active &&
    !boxSelecting));
  // follow.blocked also covers a paused drawing's retained editing state.
  // It controls camera following, not whether an on-screen task is open.
  const focusLockControl = focusLockVisibility(focusLock.locked, panel, {
    drawing: tracks.drawing,
    areaDrawing: areas.drawing,
    areaEditing: !!areas.selected && areaEditing,
    routeEditor: !!editor.session,
    measurement: measurement.active,
    survey: survey.active,
    markerPicking: !!annotations.picking,
    routePicking: navigation.picking !== null,
    movingFeature: !!featureMove,
    quickAdd: !!quickAdd,
    sectionEditing,
    navigation: guidance.active,
    comparison: !!comparison,
    boxSelection: boxSelecting || terrainPrint.open,
    sectionList: sectionListOpen,
    annotationDetails: panel === 'annotations' && !!selectedAnnotation,
    photoDetails: !!selectedPhoto,
    rally: false,
    routeCard: routeVisible && !routeChild,
    navigationTarget: !!navigationTarget,
    sharing: !!shareTarget,
    sourcePicker: favoriteSourceOpen,
  });
  const switchFromSection = () => {
    if (survey.picking || survey.dragging || survey.markerTarget) return false;
    if (survey.active) survey.close();
    if (sectionEditing) {
      setSectionEditing(false);
      setProfileOpen(false);
      setSectionCursor(null);
    }
    return true;
  };
  const navigateAnnotationTo = (id: string, slot: 'start' | 'end') => {
    if (!switchFromSection()) return;
    const item = snapshotPin?.id === id ? snapshotPin : annotations.items.find(annotation => annotation.id === id && annotation.visible);
    if (!item) return;
    navigation.place(slot, {
      name: item.name || '标记位置',
      coordinates: [...item.coordinates],
    });
    follow.pause();
    setPanel('route');
  };
  const placeSearch = (
    <PlaceSearch
      savedPins={annotations.items}
      onPickNamed={name => {
        tracks.pause();
        follow.pause();
        navigation.setPicking(null);
        setPendingPinName(name);
        annotations.setPicking('pin');
        map.current?.stop();
        setPanel(null);
      }}
      onShare={(place) => openPlaceShareDialog({ place: { name: place.name, coordinates: [...place.coordinates] } })}
      center={mapCenter}
      zoom={view.zoom}
      onOpen={() => {
        setPanel(null);
        photos.setSelected(null);
        tracks.pause();
      }}
      onSelect={(place) => {
        if (!annotations.savePlace(place)) return;
        setPanel(null);
        follow.pause();
        position.free();
        navigation.setPicking(null);
        annotations.setPicking(null);
        setQuickAdd(null);
        map.current?.focusPoint(place.coordinates, 14);
      }}
      onNavigate={(place) => {
        if (!switchFromSection()) return;
        if (!annotations.savePlace(place)) return;
        endRoutePreview(false);
        searchNavigationDraft.begin(guidance.active);
        follow.pause();
        position.free();
        navigation.setPicking(null);
        annotations.setPicking(null);
        setQuickAdd(null);
        if (!quickSearchNavigation.begin(place)) navigation.place('end', place);
        setPanel('route');
        requestAnimationFrame(() => map.current?.focusPoint(
          place.coordinates,
          map.current?.cameraSnapshot()?.zoom ?? view.zoom,
        ));
      }}
    />
  );
  const renderQuickAnnotation = (selectedAnnotation: Annotation) => (
    <div key={selectedAnnotation.id}
      className={`selection-tools glass is-annotation`}
      aria-label="选中对象编辑工具"
    >
      <div className="selection-tools-heading">
        <div role="status">
          <AnnotationQuickName key={selectedAnnotation.id} id={selectedAnnotation.id} name={selectedAnnotation.name} disabled={!!featureMove}
            onSave={name => snapshotPin && selectedGuide
              ? library.onUpdate(selectedGuide.id, saved => changeGuidePin(saved, snapshotPin, {...snapshotPin, name}))
              : annotations.update(selectedAnnotation.id, { name })} />
          <span>
            {featureMove
              ? '正在调整位置 · 松手确认，双指取消'
              : snapshotPin ? '攻略标记 · 可在详情中编辑坐标'
              : `长按${selectedAnnotation.kind === 'pin' ? '标记' : '模型'}后拖动 · 松手保存`}
          </span>
        </div>
        <button
          className="selection-tools-delete"
          type="button"
          aria-label="删除标记"
          title="删除标记"
          disabled={!!featureMove}
          onClick={() => setConfirmDeleteAnnotationId(selectedAnnotation.id)}
        >删除</button>
      </div>
      {confirmDeleteAnnotationId === selectedAnnotation.id && <div className="selection-tools-delete-confirm" role="alertdialog" aria-label="确认删除标记">
        <span>删除“{selectedAnnotation.name || '未命名标记'}”？</span>
        <button type="button" onClick={() => setConfirmDeleteAnnotationId(null)}>取消</button>
        <button type="button" className="is-danger" onClick={() => {
          if (snapshotPin && selectedGuide) {
            if (library.onUpdate(selectedGuide.id, saved => changeGuidePin(saved, snapshotPin, null))) clearObjectSelection();
          } else if (annotations.remove(selectedAnnotation.id)) setGuideTarget(undefined);
        }}>确认删除</button>
      </div>}
      <AnnotationCoordinateInfo
        annotationId={selectedAnnotation.id}
        coordinates={selectedAnnotation.coordinates}
        elevation={selectedCoordinateElevation.elevation}
        elevationStatus={selectedCoordinateElevation.status}
        preview={selectedCoordinatePreview}
      />
      {(snapshotPin ? library.error : annotations.error) && (
        <p role="alert">
          {snapshotPin ? library.error : annotations.error}
        </p>
      )}
      <div className="selection-tools-actions">
        <button type="button" disabled={!!featureMove} onClick={() => recenterObject({ kind: 'annotation', id: selectedAnnotation.id })}>
          回中
        </button>
        {guideTarget && <button type="button" disabled={!!featureMove} onClick={() => {
          if (!annotations.select(null)) return;
          setCollectionSelectedKeys([]); setCollectionOutputKey(null);
          library.setInitial({id:guideTarget.id, pinId:guideTarget.pinId});
          setPanel('favorites');
        }}>返回攻略</button>}
        <button type="button" disabled={!!featureMove} onClick={() => setPanel('annotations')}>详情 / 编辑</button>
      </div>
      <div className="selection-tools-route-actions" aria-label="设置导航起终点">
          {selectedAnnotation.kind === 'pin' && <button type="button" disabled={!!featureMove || markerNavigationBusy} onClick={() => {
            setMarkerNavigationBusy(true);
            setMarkerNavigationStatus('');
            void copyAndOpenPlaceNavigation(annotationSharePlace(selectedAnnotation))
              .then(setMarkerNavigationStatus)
              .catch(error => setMarkerNavigationStatus((error as Error)?.message || '复制地点导航失败'))
              .finally(() => setMarkerNavigationBusy(false));
          }}>{markerNavigationBusy ? '正在复制…' : '复制导航'}</button>}
          <button disabled={!!featureMove} onClick={() => navigateAnnotationTo(selectedAnnotation.id, 'start')}>
            设为起点
          </button>
          <button disabled={!!featureMove} onClick={() => navigateAnnotationTo(selectedAnnotation.id, 'end')}>
            设为终点
          </button>
      </div>
      {markerNavigationStatus && <p className="selection-tools-status" role="status" aria-live="polite">{markerNavigationStatus}</p>}
    </div>
  );
  const pinActions = (item: Annotation, independent = false) => {
    const navigate = (slot: 'start' | 'end') => {
      if (!switchFromSection()) return;
      navigation.place(slot, {name: item.name || '标记位置', coordinates: [...item.coordinates]});
      follow.pause();
      setPanel('route');
    };
    return <>
      <button disabled={!!featureMove} onClick={() => {
        position.free(); follow.pause(); recenterCoordinates([item.coordinates], 'marker');
      }}>回中</button>
      {!independent && !item.trackAnchor && !item.sectionAnchor && !comparison && <button onClick={() => {
        setAnnotationTab('position'); setAdjustingPinId(item.id); setPanel(null);
        position.free(); follow.pause();
        map.current?.focusPoint(item.coordinates, map.current?.cameraSnapshot()?.zoom ?? view.zoom);
      }}>移动</button>}
      <button disabled={markerNavigationBusy} onClick={() => {
        setMarkerNavigationBusy(true); setMarkerNavigationStatus('');
        void copyAndOpenPlaceNavigation(annotationSharePlace(item)).then(setMarkerNavigationStatus)
          .catch(e => setMarkerNavigationStatus((e as Error)?.message || '复制地点导航失败'))
          .finally(() => setMarkerNavigationBusy(false));
      }}>{markerNavigationBusy ? '复制中…' : '复制导航'}</button>
      <button disabled={markerNavigationBusy} onClick={() => {
        setMarkerNavigationBusy(true); setMarkerNavigationStatus('');
        void writeClipboard(formatCoordinateQuery(item.coordinates))
          .then(() => setMarkerNavigationStatus('坐标已复制，可粘贴到地图搜索'))
          .catch(() => setMarkerNavigationStatus('复制失败，请检查剪贴板权限'))
          .finally(() => setMarkerNavigationBusy(false));
      }}>复制坐标</button>
      <button onClick={() => navigate('start')}>设为起点</button>
      <button onClick={() => navigate('end')}>设为终点</button>
      {markerNavigationStatus && <p role="status">{markerNavigationStatus}</p>}
    </>;
  };
  const renderMarkerWorkspace = (onClose: () => void) => {
    const backToGuide = () => {
      if (!guideTarget) return;
      onClose();
      if (comparison) setComparison(null);
      setCollectionSelectedKeys([]); setCollectionOutputKey(null);
      library.setInitial({id:guideTarget.id, pinId:guideTarget.pinId});
      setPanel('favorites');
    };
    if (snapshotPin && selectedGuide) return <GuidePinEditor key={snapshotPin.id} guide={selectedGuide}
      pin={snapshotPin} onUpdate={library.onUpdate} actions={pinActions(snapshotPin, true)}
      onClose={() => { setGuideTarget(undefined); onClose(); }} onBack={backToGuide}
      onShare={item => openPlaceShareDialog({place:annotationSharePlace(item)})}/>;
    return selectedAnnotation && !annotations.picking ? (
    <AnnotationWorkspace
      key={`annotation-workspace:${selectedAnnotation.id}`}
      state={selectedAnnotation.id === guidePin?.id && selectedGuide ? {
        ...annotations,
        update: (id, patch) => patch.visible === undefined ? annotations.update(id, patch)
          : library.onUpdate(selectedGuide.id, g => ({...g,preview:{...g.preview,
              pins:g.preview.pins.map(p => p.id === id ? {...p,visible:patch.visible!} : p)}})),
        error: annotations.error || library.error,
      } : annotations}
      shownItem={selectedAnnotation.id === guidePin?.id ? {...selectedAnnotation, visible:guidePin.visible} : selectedAnnotation}
      pinActions={pinActions(selectedAnnotation)}
      guideTitle={selectedAnnotation.id === guidePin?.id ? selectedGuide?.title : undefined}
      onBackToGuide={backToGuide}
      tab={annotationTab}
      onTab={setAnnotationTab}
      onAddModel={(kind, coordinates) => annotations.addAndEdit(kind, coordinates)}
      dragging={!!featureMove || !!annotationPreview}
      terrainStatus={modelTerrainStatus}
      photos={photosForMarker(photos.items, selectedAnnotation.id)}
      pendingPhoto={markerCamera.pendingPreview?.markerId === selectedAnnotation.id ? { ...markerCamera.pendingPreview, status: markerCamera.busy ? '保存中' : '未保存，可重试' } : undefined}
      onCapture={markerCamera.capture}
      onImport={markerCamera.importPhoto}
      onAdjust={() => {
        setAnnotationTab('position');
        setAdjustingPinId(selectedAnnotation.id);
        setPanel(null);
        position.free();
        follow.pause();
        if (!comparison)
          map.current?.focusPoint(selectedAnnotation.coordinates, map.current?.cameraSnapshot()?.zoom ?? view.zoom);
      }}
      cameraBusy={markerCamera.busy}
      cameraStatus={markerCamera.markerId === selectedAnnotation.id ? markerCamera.status : ''}
      cameraRetry={markerCamera.markerId === selectedAnnotation.id && markerCamera.retry}
      onCameraRetry={markerCamera.onRetry}
      onPhoto={(id) => {
        setPhotoGroup(photosForMarker(photos.items, selectedAnnotation.id).map(p => p.id));
        photos.setSelected(id);
        setPanel(null);
      }}
      onClose={onClose}
      onShare={(item) => {
        if (item.kind === 'pin') {
          openPlaceShareDialog({ place: annotationSharePlace(item), markerId: item.id });
          return;
        }
        setCollectionOutputKey(`annotation:${item.id}`);
        setPanel('favorites');
      }}
      onNavigate={(item) => {
        navigation.clear();
        navigation.place('end', {
          name: item.name || '标记位置',
          coordinates: item.coordinates,
        });
        setPanel('route');
      }}
    />
  ) : null;
  };
  const routeEditorDialog = editor.session && unsavedExit ? <RouteUnsavedDialog
    onSave={() => { if (saveEditor()) comparisonExitGate.resolve(true); }}
    onDiscard={() => { closeEditor(); comparisonExitGate.resolve(true); }}
    onContinue={() => { comparisonExitGate.resolve(false); setUnsavedExit(false); }}
  /> : null;
  // Keep the in-memory edit session while another dock is active; unmounting
  // the editor overlay pauses its controls and its keyboard listeners.
  const routeEditorOverlay = editor.session && panel === null ? <>
    <RouteEditToolbar
      session={editor.session}
      linePointSelected={trackLinePoint?.trackId === editor.session.track.id && !editor.session.selected}
      snapName={featureMove?.snappedNode ? tracks.saved.find(t => t.id === featureMove.snappedNode!.trackId)?.name : undefined}
      snapHint={featureMove?.snapHint}
      snapping={tracks.snapping}
      roadSnapping={tracks.roadSnapping}
      riverSnapping={tracks.riverSnapping}
      onSnapping={() => tracks.setSnapping(!tracks.snapping)}
      onRoadSnapping={() => tracks.setRoadSnapping(!tracks.roadSnapping)}
      onRiverSnapping={() => tracks.setRiverSnapping(!tracks.riverSnapping)}
      error={editor.error}
      onName={name => editor.change(value => renameEditRoute(value, name))}
      onBack={backEditor}
      onSave={name => saveEditor(false, name)}
      onSaveCopy={name => saveEditor(true, name)}
      onAdd={addEditPoint}
      selectedPoints={routeNodeSelection}
      boxMode={routeNodeBox ? routeNodeBoxMode : null}
      onSelectionDetails={detail => { editor.change(session => editSelectionDetails(session, routeNodeSelection, detail)); routeDisplay.update({ mode: 'original' }); }}
      onPointMarker={input => routeNodeSelection.length === 1 && editor.change(session => addEditMarker(session, routeNodeSelection[0], input, crypto.randomUUID(), map.current?.groundElevation(routeNodeSelection[0]) ?? null))}
      onSetEnd={() => { if (routeNodeSelection.length === 1) editor.change(session => setEditEnd(session, routeNodeSelection[0])); }}
      onClearSelection={() => { setRouteNodeSelection([]); setTrackLinePoint(null); editor.change(session => ({ ...session, selected: null })); }}
      onRemove={() => {
        if (!routeNodeSelection.length) editor.change(removeEditNode);
        else if (editor.change(session => removeEditNodes(session, routeNodeSelection))) setRouteNodeSelection([]);
      }}
      onSelectionMode={mode => {
        map.current?.stop();
        if (mode) setRouteNodeBoxMode(mode);
        setRouteNodeBox(mode !== null);
      }}
      onBranch={() => editor.change(toggleEditBranch)}
      onUndo={() => {
        if (!editor.change(undoRouteEdit)) return;
        const selected = editor.currentSession()?.selected;
        setRouteNodeSelection(selected ? [selected] : []);
        setTrackLinePoint(null);
      }}
      onStyle={style => { editor.change(value => styleRouteEdit(value, style)); routeDisplay.update({ mode: 'original' }); }}
    />
    {!comparison && (routeNodeBox || !!routeNodeSelection.length) && <TrackNodeBoxSelect
      active={routeNodeBox}
      mode={routeNodeBoxMode}
      pointSize={normalizeTrackStyle(editor.session.track.style).pointSize ?? 8}
      points={editor.session.track.segments.flat()}
      selected={routeNodeSelection}
      project={point => map.current?.toScreen(featureMove?.target.kind === 'track' && equalCoordinate(point, featureMove.target.node.coordinate) ? featureMove.coordinate : point) ?? null}
      onTwoFingerMove={(previous, next) => map.current?.panZoomGesture(previous, next)}
      onTwoFingerEnd={() => map.current?.finishPanZoomGesture()}
      onChange={points => { setTrackLinePoint(null); setRouteNodeSelection(points); editor.change(session => ({ ...session, selected: points.length === 1 ? points[0] : null })); }}
      onExit={() => setRouteNodeBox(false)}
    />}
    {!comparison && routeEditorDialog}
  </> : null;

  const navForwardCockpit =
    guidance.active &&
    navigationCameraMode === 'forward' &&
    !panel &&
    !navigationDisplayOpen &&
    !quickAdd &&
    !tracks.editing &&
    !guidance.session?.arrived;
  const fixAltitude =
    position.fix?.mslAltitudeMeters ??
    (position.fix as { altitude?: number } | null)?.altitude;
  const viewWithElevation = view as { elevation?: number; renderedElevation?: number };
  const cockpitAltitudeMetres = Number.isFinite(fixAltitude)
    ? Math.round(fixAltitude!)
    : Number.isFinite(viewWithElevation.renderedElevation)
      ? Math.round(viewWithElevation.renderedElevation!)
      : Number.isFinite(viewWithElevation.elevation)
        ? Math.round(viewWithElevation.elevation!)
        : null;
  const cockpitSpeedKmh =
    Number.isFinite(position.fix?.speed) && (position.fix!.speed ?? 0) >= 0
      ? Math.round(position.fix!.speed! * 3.6)
      : null;
  const cockpitRemainingDurationSec =
    guidance.session?.route.duration && guidance.session.route.distance > 0
      ? Math.round(
          guidance.session.route.duration *
            Math.max(0, Math.min(1, guidance.remaining / guidance.session.route.distance)),
        )
      : null;

  return (
    <TextSuggestions.Provider value={suggestionValues}>
      <OpenMarkerSky.Provider value={setSkyOrigin}>
      <CurrentMapContext.Provider value={() => map.current?.shareMapStyle() ?? null}>
      <main
        className="observatory home-map"
        data-journey-open={!!skyJourney}
        data-sky-open={!!skyOrigin}
        data-comparing={comparison !== null}
        data-ui-style="outdoor"
        data-guiding={guidance.active}
        data-nav-cockpit={navForwardCockpit ? 'forward' : undefined}
        data-focus-locked={focusLock.locked}
        data-focus-lock-blockers={focusLockControl.reasons.join(' ')}
        data-measuring={measurement.active}
        data-panel={panel ?? 'map'}
        data-section={sectionEditing}
        data-survey={survey.active && panel === null}
        data-survey-expanded={
          !!survey.markerTarget ||
          (survey.pointMenu &&
            !!survey.object &&
            !['point', 'marker'].includes(survey.picking ?? ''))
        }
        data-route-notice={navigation.picking !== null}
        data-drawing={tracks.drawing && panel === null}
        data-route-window={
          routeVisible || !!editor.session || !!navigationTarget
        }
        data-route-edit={!!editor.session}
        data-editing-track={tracks.editing || !!editor.session}
        data-picking-route={navigation.picking !== null}
        data-route-rail={Boolean(navigation.route)}
        data-placing-annotation={Boolean(annotations.picking)}
        data-social-picking={!!pointPicker}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          if (pointPicker) { event.preventDefault(); setPointPicker(null); return; }
          if (sharedPoint) { event.preventDefault(); setSharedPoint(null); return; }
          if (terrainPrint.open) {
            event.preventDefault();
            if (terrainPrint.shape) terrainPrint.cancelPicking();
            else terrainPrint.close();
            return;
          }
          if (comparison) { event.preventDefault(); leaveComparison(); return; }
          if (navigation.picking !== null) {
            event.preventDefault();
            navigation.setPicking(null);
            setPanel('route');
            return;
          }
          if (quickAdd) { event.preventDefault(); setQuickAdd(null); return; }
          if (navigationDisplayOpen) { event.preventDefault(); setNavigationDisplayOpen(false); return; }
          if (panel !== null) {
            event.preventDefault();
            if (panel === 'annotations' && !annotations.select(null)) return;
            setPanel(null);
            return;
          }
          if (editor.session) {
            event.preventDefault();
            backEditor();
            return;
          }
          if (routeVisible && panel === null) {
            event.preventDefault();
            if (routeWindow !== 'card') setRouteWindow('card');
            else tracks.select(null);
            return;
          }
          if (
            guideShare || routeQr !== null ||
            shareTarget ||
            navigationTarget ||
            sectionListOpen
          ) {
            event.preventDefault();
            if (guideShare) setGuideShare(null);
            else if (routeQr !== null) setRouteQr(null);
            else if (shareTarget) setShareTarget(null);
            else if (navigationTarget) setNavigationTarget(null);
            else setSectionListOpen(false);
            return;
          }
          if (profileOpen) {
            event.preventDefault();
            setProfileOpen(false);
            return;
          }
          if (trackLinePoint) {
            event.preventDefault();
            setTrackLinePoint(null);
            return;
          }
          if (activeTrackNode) {
            event.preventDefault();
            setActiveTrackNode(null);
            return;
          }
          if (areas.drawing || areas.selected) {
            event.preventDefault();
            if (areas.drawing) areas.pause();
            else if (areaEditing) setAreaEditing(false);
            else areas.select(null);
            return;
          }
          if ((annotations.selected || snapshotPin) && !annotations.picking) {
            if (panel === 'annotations' || annotations.selectionRequest) return;
            event.preventDefault();
            annotations.select(null);
            setPanel(null);
            return;
          }
          if (sectionEditing) {
            event.preventDefault();
            setSectionEditing(false);
            return;
          }
          if (survey.active) { event.preventDefault(); survey.close(); return; }
          if (measurement.active) { event.preventDefault(); measurement.close(); return; }
          if (annotations.picking) {
            event.preventDefault();
            annotations.setPicking(null);
            setPanel('annotations');
          } else if (navigation.picking !== null) {
            event.preventDefault();
            navigation.setPicking(null);
            setPanel('route');
          } else if (tracks.drawing) {
            event.preventDefault();
            tracks.pause();
            setPanel(null);
          }
        }}
      >
        {focusLockControl.visible && (
          <button className="global-focus-lock" aria-label={focusLock.locked ? '解除界面隐藏锁定' : '隐藏界面并锁定视角'} aria-pressed={focusLock.locked}
            onClick={focusLock.toggle}>{focusLock.locked ? '解锁' : '锁定'}<small>{focusLock.locked && focusLock.browsing ? '10秒回位' : focusLock.locked ? '显示UI' : '隐藏UI'}</small></button>
        )}
        {focusLock.locked && guidance.session && !panel && !navForwardCockpit && (
          <section className="navigation-live-strip" aria-label="实时导航数据">
            <CompassTape bearing={view.bearing} compact />
            <NavigationTelemetry session={guidance.session} fix={position.fix} compact />
          </section>
        )}
        {focusLock.locked && !guidance.session && recorder.record.phase === 'recording' && <section className="focus-live-data" aria-label="锁定实时数据"><span>正在记录 · {cameraFix ? `${cameraFix.coordinates[1].toFixed(5)}, ${cameraFix.coordinates[0].toFixed(5)}` : '等待定位'}</span>{lockedMarkerNotice && <span role="status" aria-live="polite"> · {lockedMarkerNotice}</span>}</section>}
        <MapComparisonHost session={comparison} primary={map} view={view} search={comparison ? placeSearch : null}
          distanceOverlay={pane => typeof window !== 'undefined' && !window.ShantuNativeMap && mapTracks.visible && guideLegs.labels.length > 0 && <GuideDistanceOverlay map={pane}
            labels={guideLegs.labels} stops={guideLegs.stops} epoch={mapReadyEpoch}/>}
          editorOverlay={comparison ? routeEditorOverlay : null}
          plannedRoute={panel === 'route' && navigation.route && !editor.session ? {
            name: navigation.route.name || defaultRouteName({ name: navigation.start?.name || '起点' }, { name: navigation.end?.name || '终点' }),
            onRename: name => !!navigation.route && favorites.rename(navigation.route, name) && navigation.rename(name),
            visible: navigation.visible,
            onToggleVisible: () => navigation.setVisible(!navigation.visible),
            distance: navigation.route.distance,
            duration: navigation.route.duration,
            onRecenter: () => recenterObject({ kind: 'route' }),
            onEdit: editPlannedPoints,
            onShow: () => map.current?.fitCollection(navigation.route!.coordinates, { top: 80, right: 32, bottom: 150, left: 24 }),
            onDetails: () => setComparison(null),
            onPlayJourney: () => {
              if (!navigation.route) return;
              const title = defaultRouteName(navigation.start ?? { name: '起点' }, navigation.end ?? { name: '终点' });
              requestSkyJourney(plannedRouteSkyJourney(navigation.route, title));
            },
            onClose: () => setPanel(null),
            onDelete: stopNavigation,
          } : null}
          editorDialog={comparison ? routeEditorDialog : null}
          editorPaneOverlay={(_, paneMap) => panel === null && (routeNodeBox || !!routeNodeSelection.length) && editor.session && <div className="map-comparison-edit-overlay">
            <TrackNodeBoxSelect
              active={routeNodeBox}
              mode={routeNodeBoxMode}
              pointSize={normalizeTrackStyle(editor.session.track.style).pointSize ?? 8}
              points={editor.session.track.segments.flat()}
              selected={routeNodeSelection}
              project={point => paneMap.current?.toScreen(featureMove?.target.kind === 'track' && equalCoordinate(point, featureMove.target.node.coordinate) ? featureMove.coordinate : point) ?? null}
              onTwoFingerMove={(previous, next) => paneMap.current?.panZoomGesture(previous, next)}
              onTwoFingerEnd={() => paneMap.current?.finishPanZoomGesture()}
              onChange={points => { setTrackLinePoint(null); setRouteNodeSelection(points); editor.change(session => ({ ...session, selected: points.length === 1 ? points[0] : null })); }}
              onExit={() => setRouteNodeBox(false)}
            />
          </div>}
          onDrawingInput={(index, event) => comparisonDrawings[index].current?.input(event)}
          drawingOverlay={(index, mapRef) => (
            <div className="map-comparison-drawing">
              <TrackDrawing
                ref={comparisonDrawings[index]}
                committedSegments={editor.session?.track.segments}
                waitForCommit={(receipt, done) => mapRef.current?.waitForTrackRender(receipt, done) ?? (() => {})}
                enabled={branchEditing || tracks.drawing}
                distanceSegments={branchEditing ? [editor.session!.track.segments[editor.session!.branch!]] : tracks.draft}
                length={tracks.rodLength}
                style={branchEditing ? normalizeTrackStyle(editor.session!.track.style) : tracks.style}
                mode="points"
                anchor={branchEditing ? branchTip : tracks.anchor}
                candidates={branchEditing ? branchCandidates : tracks.candidates}
                snapping={tracks.snapping}
                roadSnapping={tracks.roadSnapping || tracks.riverSnapping}
                riverSnapping={tracks.riverSnapping}
                snapRoad={(point, previous, from, mode) =>
                  (tracks.riverSnapping
                    ? mapRef.current?.snapRiver(point, previous, from, mode)
                    : mapRef.current?.snapRoad(point, previous, from, mode)) ?? {
                    status: 'loading', match: null,
                  }
                }
                lastVertex={branchEditing ? branchTip : tracks.draft.at(-1)?.at(-1) ?? null}
                toScreen={drawingMapProjection(mapRef)}
                getSnapViewport={() => mapRef.current?.getSnapViewport() ?? null}
                magnify={(canvas, point) => mapRef.current?.magnify(canvas, point) ?? (() => {})}
                onAnchor={branchEditing ? () => {} : tracks.setAnchor}
                onVertex={branchEditing ? drawBranchVertex : tracks.addVertex}
                toCoordinate={(point) => mapRef.current?.toCoordinate(point) ?? null}
                onStroke={branchEditing ? () => {} : tracks.addStroke}
              />
            </div>
          )}
          onClose={() => requestComparisonExit()} onUse={choice => requestComparisonExit(() => {
          selectBasemapSource(choice.settings, choice.source?.id ?? '');
          leaveComparison();
        })} markerEditor={renderMarkerWorkspace} operations={{
          onMark: (coordinates, kind) => annotations.add(kind, coordinates),
          onOutline: () => {
            if (!prepareFeatureSwitch(false)) return;
            setComparison(null);
            startArea(true);
          },
          direction: position.direction,
          directionStatus: position.direction === 'motion' ? motionHeading.status : position.directionError,
          onDirectionChange: changeMapDirection,
          following: follow.following,
          tracking: isPositionTracking(follow.following, follow.waiting, position.locationError, cameraFix),
          locating: (follow.following && follow.waiting) || (recorder.record.phase !== 'recording' && position.locating),
          locationError: position.locationError,
          followBlocked: follow.blocked,
          onToggleFollowing: toggleMapFollowing,
          onDraw: () => { tracks.start(); setPanel(null); },
          onUndo: tracks.undo,
          onSave: () => tracks.save('', true),
          onPause: tracks.finish,
          onLocate: locateAndFocus,
          canUndo: tracks.canUndo,
          drawingEnabled: tracks.drawing,
          snapping: tracks.snapping,
          onSnappingChange: tracks.setSnapping,
          roadSnapping: tracks.roadSnapping,
          onRoadSnappingChange: tracks.setRoadSnapping,
          riverSnapping: tracks.riverSnapping,
          onRiverSnappingChange: tracks.setRiverSnapping,
          error: tracks.error || annotations.error,
          style: tracks.style,
          onStyle: tracks.setStyle,
          canSelectMarker: id => guideOwners.has(id) || annotations.items.some(pin => pin.id === id),
          onRecenterMarker: id => {
            const item = mapAnnotations.find(pin => pin.id === id);
            if (item && !focusLock.locked) recenterCoordinates([item.coordinates], 'marker');
          },
          onSelectMarker: id => {
            const owner = guideOwners.get(id);
            const guide = owner && library.guides.find(g => g.id === owner.id);
            if (guide) return openGuidePin(guide, id, 'comparison');
            setGuideTarget(undefined);
            return annotations.items.some(item => item.id === id) && annotations.select(id);
          },
          selectedTrack: !editor.session && selectedTrack ? { id: selectedTrack.id, name: selectedTrack.name } : null,
          onRecenterSelectedTrack: () => selectedTrack && recenterObject({ kind: 'track', id: selectedTrack.id }),
          onPlaySelectedTrack: selectedTrack?.segments.some(line => line.length > 0)
            ? () => requestSkyJourney(savedTrackSkyJourney(selectedTrack))
            : undefined,
          editingTrack: !!editor.session,
          onBackEditor: backEditor,
          onEditSelectedTrack: () => {
            const track = tracks.saved.find(item => item.id === tracks.selectedId);
            if (track) beginRouteEdit(track);
          },
          onDeleteSelectedTrack: () => {
            const track = tracks.saved.find(item => item.id === tracks.selectedId);
            if (!track || !tracks.remove(track.id)) return false;
            clearRouteIssue();
            clearRouteGap();
            setSavedNavigationError('');
            setTrackLinePoint(null);
            return true;
          },
        }}>
        <TerrainMap
          onReady={() => setMapReadyEpoch((epoch) => epoch + 1)}
          mapSource={mapSources.source}
          onSourceStatus={mapSources.setStatus}
          ref={map}
          section={mapSection}
          sectionItems={mapSections}
          selectedSectionId={sections.selectedId}
          sectionEditing={sectionEditing}
          onSectionStatus={setSectionStatus}
          onSectionChange={setSection}
          onSectionProfile={setProfileData}
          sectionCursor={sectionCursor}
          onSectionSelect={(id) => {
            const selected = id ?? sections.selectedId;
            if (selected) openSection(selected);
          }}
          settings={layers}
          onPoint={setPoint}
          onStatus={setMapStatus}
          onView={(value) => {
            setView(value);
          }}
          onCameraMoveStart={() => setQuickAdd(null)}
          onCenter={setMapCenter}
          onSatellite={setSatellite}
          onGeology={setGeology}
          routeOverlay={plannedEdit.current && editor.session ? { ...routeDisplay.route, route: null } : routeDisplay.route}
          guidanceOverlay={guidanceOverlay}
          navigationCues={navigationCues}
          trackOverlay={mapTracksWithDistances}
          areaOverlay={areaOverlay}
          onModelTerrainStatus={setModelTerrainStatus}
          onAreaSelect={(id) => {
            const guide=guideOwners.get(id);
            if(guide){openGuide(guide);return;}
            if (focusLock.locked) return;
            if (editor.session || !switchFromSection()) return;
            areas.select(id);
            annotations.select(null);
            tracks.select(null);
            tracks.pause();
            setProfileOpen(false);
            setAreaEditing(true);
            setPanel(null);
          }}
          onObjectDoubleClick={target => {
            if (focusLock.locked) return;
            recenterObject(target);
          }}
          drawingActive={
            (terrainPrint.shape !== null || branchEditing || tracks.drawing || areas.drawing) && panel === null
          }
          onDrawingInput={(event) => {
            if (terrainPrint.shape) terrainPrint.input(event);
            else if (areas.drawing) areaDrawing.current?.input(event);
            else drawing.current?.input(event);
          }}
          collectionPreviewActive={panel === 'favorites' && !boxSelecting && collectionSelectedKeys.length === 0}
          photos={pointPicker ? [] : photoOverlay}
          queryOnPick={!pointPicker}
          onPhotoSelect={(ids) => {
            if (survey.active && survey.picking) {
              const photo = linkedPhotos.find((p) => p.id === ids[0]);
              if (photo) survey.pick(photo.coordinates);
              return;
            }
            if (!switchFromSection()) return;
            if (measurement.active) {
              const photo = linkedPhotos.find((p) => p.id === ids[0]);
              if (photo && measurement.adding)
                measurement.add(
                  photo.coordinates,
                  map.current?.groundElevation(photo.coordinates) ?? null,
                );
              return;
            }
            if (editor.session) return;
            const photo = linkedPhotos.find((p) => p.id === ids[0]);
            if (photo?.kind === 'annotation' && photo.annotationId) {
              if (!annotations.select(photo.annotationId)) return;
              setPanel('annotations');
              follow.pause();
              return;
            }
            follow.pause();
            map.current?.stop();
            setPanel(null);
            setPhotoGroup(ids);
            photos.setSelected(ids[0]);
          }}
          position={displayedFix}
          positionHeading={navigationMarkerHeading}
          positionNavigating={guidance.active && !!cameraFix}
          onBrowse={userBrowse}
          onManualRotate={() => { if (!follow.following) position.free(); }}
          onManualView={pose => { manualNavigationPose.current = recordManualPose(manualNavigationPose.current, pose); }}
          annotations={mapAnnotations}
          roadSnapping={tracks.roadSnapping}
          nodeSnapping={tracks.snapping}
          riverSnapping={tracks.riverSnapping}
          annotationSelected={snapshotPin?.id ?? annotations.selected}
          annotationEditingId={annotations.edit?.draft.id}
          measurementPicking={measurement.active || !!survey.picking}
          annotationPicking={
            navigation.picking !== null ||
            measurement.active ||
            !!survey.picking
          }
          pickingActive={Boolean(
            pointPicker || annotations.picking ||
            navigation.picking !== null ||
            measurement.active ||
            survey.picking || survey.dragging || survey.markerTarget,
          )}
          onTrackSelect={(id) => {
            const guide=guideOwners.get(id);
            if(guide){openGuide(guide);return;}
            if (id === SOCIAL_ROUTE_ID) return;
            if (focusLock.locked || !switchFromSection()) return;
            if (id.startsWith('favorite:')) {
              if (!editor.session) openFavoriteRoute(id);
            } else if (!editor.session) openRoute(id);
          }}
          onRouteSelect={() => {
            if (!navigation.route || focusLock.locked || !switchFromSection()) return;
            requestComparisonExit(() => {
              tracks.select(null);
              annotations.select(null);
              areas.select(null);
              setTrackLinePoint(null);
              setPanel('route');
            });
          }}
          onTrackLineSelect={point => { const owner=guideOwners.get(point.trackId);if(owner){openGuide(owner);return;} if (point.trackId === SOCIAL_ROUTE_ID || (editor.session && panel !== null)) return; if (!focusLock.locked && switchFromSection()) selectLinePoint(point); }}
          onTrackNodeSelect={(node) => {
            const guide=guideOwners.get(node.trackId);
            if (guide) {
              const saved = library.guides.find(g => g.id === guide.id);
              const stop = saved?.preview.pins.find(p => p.visible && equalCoordinate(p.coordinates, node.coordinate));
              openGuide(stop ? {...guide, pinId:stop.id} : guide);
              return;
            }
            if (editor.session && panel !== null) return;
            if (!switchFromSection()) return;
            if (node.trackId === 'live-recording') return;
            if (editor.session) {
              if (editor.session.branch !== null)
                editor.change((value) =>
                  appendEditBranch(
                    value,
                    node.coordinate,
                    node.trackId === value.track.id
                      ? undefined
                      : tracks.saved.find((t) => t.id === node.trackId),
                  ),
                );
              else if (node.trackId === editor.session.track.id) {
                setRouteNodeBox(false);
                setTrackLinePoint(null);
                setRouteNodeSelection([node.coordinate]);
                editor.change((value) =>
                  selectEditNode(value, node.coordinate),
                );
              }
              return;
            }
            selectLinePoint({
              trackId: node.trackId,
              coordinate: node.coordinate,
              distance: markerChainage(
                node.trackId === DRAFT_ID
                  ? tracks.draft
                  : tracks.saved.find((t) => t.id === node.trackId)?.segments ?? [],
                node.coordinate,
              ).distance,
            });
          }}
          onDragBegin={(target) => {
            if (editor.session && panel !== null) return;
            if (!switchFromSection()) return;
            position.free();
            follow.pause();
            tracks.finish();
            if (target.kind === 'track') {
              tracks.select(target.node.trackId);
              annotations.select(null);
            } else if (target.kind === 'area') {
              areas.select(target.id);
              setAreaEditing(false);
              annotations.select(null);
              tracks.select(null);
            } else {
              if (!annotations.select(target.id)) return;
              if (annotations.edit && !annotations.saveEdit()) return;
              setAnnotationTab('basic');
              setAdjustingPinId(null);
              tracks.select(null);
            }
            setPanel(null);
          }}
          onDragPreview={setFeatureMove}
          onDragCommit={({ target, coordinate, snappedNode }) => {
            if (editor.session && panel !== null) { setFeatureMove(null); return; }
            if (target.kind === 'track' && editor.session) {
              const moved = editor.change((value) =>
                moveEditNode(
                  value,
                  target.node.coordinate,
                  coordinate,
                  snappedNode
                    ? tracks.saved.find((t) => t.id === snappedNode.trackId)
                    : undefined,
                  target.node.controlMove,
                ),
              );
              if (moved) setRouteNodeSelection(points => {
                if (!target.node.controlMove) return moveSelectedPoints(points, target.node.coordinate, coordinate);
                const movedPoints = visibleNodeMoves(target.node.controlMove, coordinate);
                return points.map(point => movedPoints.get(point.join(',')) ?? point);
              });
              setFeatureMove(null);
            } else if (target.kind === 'track') {
              if (tracks.moveNode(target.node, coordinate))
                setActiveTrackNode({ ...target.node, coordinate });
            } else if (target.kind === 'area')
              areas.move(target.id, target.index, coordinate);
            else {
              annotations.move(target.id, coordinate);
              setPanel(null);
            }
          }}
          onAnnotationSelect={(id) => {
            const guide=guideOwners.get(id);
            if (guide && navigation.picking !== null) {
              const pin = mapAnnotations.find(p => p.id === id);
              if (pin) {
                navigation.place(navigation.picking, {name:pin.name || '标记位置',coordinates:[...pin.coordinates]});
                setPanel('route');
              }
              return;
            }
            if(guide){openGuide(guide);return;}
            if (tripChatOpen && tripPreview.pins.some(pin=>pin.id===id)) {
              setTripPinRequest({id});
              return;
            }
            if (id.startsWith('teammate-')) {
              const person = team.membership?.members.find(member => id === 'teammate-' + member.id);
              if (person && !pointPicker && !focusLock.locked && !comparison && !measurement.active && !survey.active) chatWithTeammate(person);
              return;
            }
            if (id === 'social-received-point') return;
            if (!annotations.items.some(item => item.id === id && item.visible)) return;
            if (survey.active && survey.picking) {
              const item = annotations.items.find(
                (a) => a.id === id && a.visible,
              );
              if (item) survey.pick(item.coordinates);
              return;
            }
            if (!switchFromSection()) return;
            if (measurement.active) {
              const item = annotations.items.find(
                (a) => a.id === id && a.visible,
              );
              if (item && measurement.adding)
                measurement.add(
                  item.coordinates,
                  map.current?.groundElevation(item.coordinates) ?? null,
                );
              return;
            }
            if (editor.session) return;
            if (navigation.picking !== null) {
              const item = annotations.items.find(
                (a) => a.id === id && a.visible,
              );
              if (item) {
                navigation.place(navigation.picking, {
                  name: item.name || '未命名标记',
                  coordinates: [...item.coordinates],
                });
                setPanel('route');
              }
              return;
            }
            setTrackLinePoint(null);
            setActiveTrackNode(null);
            areas.select(null);
            setProfileOpen(false);
            if (annotations.selected === id && panel === null) {
              setAdjustingPinId(null);
              setPanel('annotations');
              return;
            }
            if (!annotations.select(id)) return;
            setGuideTarget(undefined);
            tracks.select(
              annotations.items.find((a) => a.id === id)?.trackAnchor
                ?.trackId ?? null,
            );
            tracks.finish();
            navigation.setPicking(null);
            setAdjustingPinId(null);
            setPanel(null);
          }}
          onAnnotationNavigate={(id, slot) => {
            navigateAnnotationTo(id, slot);
          }}
          onMapHold={(value) => {
            if (
              editor.session ||
              measurement.active ||
              survey.active ||
              panel !== null ||
              navigation.picking !== null
            )
              return;
            follow.pause();
            position.free();
            tracks.select(null);
            annotations.select(null);
            setPanel(null);
            setQuickAdd(value);
          }}
          onMapPick={(coordinates) => {
            if (pointPicker) {
              setPointPicker(null);
              pointPicker.accept({ lng: coordinates[0], lat: coordinates[1] });
              return;
            }
            if (terrainPrint.shape || survey.pick(coordinates)) return;
            if (measurement.active) {
              if (measurement.adding)
                measurement.add(
                  coordinates,
                  map.current?.groundElevation(coordinates) ?? null,
                );
              return;
            }
            if (editor.session) {
              if (panel === null && editor.session.branch !== null)
                editor.change((value) => appendEditBranch(value, coordinates));
              return;
            }
            if (annotations.picking) {
              // Placing a marker does not request a new camera or detail level.
              const placed = annotations.picking === 'pin' && pendingPinName
                ? annotations.savePlace({ name: pendingPinName, coordinates })
                : annotations.place(coordinates);
              if (!placed) annotations.setPicking(null);
              setPanel('annotations');
              return;
            }
            if (navigation.pick(coordinates)) setPanel('route');
            else {
              clearObjectSelection();
            }
          }}
          onSelectionClear={() => {
            if (survey.active || measurement.active || editor.session || annotations.picking ||
              navigation.picking !== null || tracks.drawing || areas.drawing || sectionEditing || featureMove) return;
            clearObjectSelection();
          }}
        />
        </MapComparisonHost>
        {trips.layerVisible && trips.visibleTrips.length > 0 && !comparison && (
          <TripMapOverlay
            map={map}
            trips={trips.visibleTrips}
            selectedId={trips.selectedId}
          />
        )}
        {terrainPrint.open && <>
          <TerrainPrintSelectionOverlay map={map} selection={terrainPrint.selection} anchor={terrainPrint.anchor}
            previewListener={terrainPrint.previewListener} editable={terrainPrint.shape === null} onAdjust={terrainPrint.setSelection} />
          <Suspense fallback={null}>
            <TerrainPrintPanel selection={terrainPrint.selection} picking={terrainPrint.shape !== null}
              tracks={printTracks.paths} trackColors={printTracks.colors}
              onPick={terrainPrint.pick} onCancelPick={terrainPrint.cancelPicking} onClose={terrainPrint.close}
              onFavorite={async model => {
                await saveTerrainPrintModel(model);
                terrainPrint.close();
                setInitialTerrainModelId(model.id);
                setPanelPrepared('favorites');
              }} />
          </Suspense>
        </>}
        {routeVisible &&
          railTrack &&
          panel === null &&
          !editor.session &&
          !routeChild &&
          !selectedPhoto &&
          !navigationTarget &&
          (!shareTarget || routeWindow === 'details') && (
            <>
              {(routeWindow === 'card' || routeWindow === 'display') && !guidance.active && !measurement.active && !sectionEditing && <SelectedRouteInfo track={routeWindow === 'display' ? routeDisplay.target ?? railTrack : railTrack} preferences={routeDisplay.preferences} reversed={routeReversed} point={routeProfilePoint} />}
              {(routeWindow === 'card' || routeWindow === 'details') && (
                <>
                <RouteCard
                  key={railTrack.id}
                  track={railTrack}
                  onRecenter={() => recenterObject({ kind: 'track', id: railTrack.id })}
                  onRename={(name) => tracks.rename(railTrack.id, name)}
                  point={linePoint}
                  alternative={activeAlternative}
                  error={savedNavigationError || tracks.error}
                  onLocateGap={savedNavigationGap ? () => {
                    userBrowse();
                    focusRouteGap(savedNavigationGap, railTrack.id);
                  } : undefined}
                  onClearError={() => {
                    setSavedNavigationError('');
                    clearRouteGap();
                    clearRouteIssue();
                  }}
                  onBack={() => {
                    clearRouteGap();
                    clearRouteIssue();
                    setSavedNavigationError('');
                    tracks.select(null);
                    setTrackLinePoint(null);
                  }}
                  onNavigate={() => {
                    if (railTrack.id !== DRAFT_ID) {
                      navigateTrack(railTrack.id, routeReversed);
                      return;
                    }
                    clearRouteIssue();
                    clearRouteGap();
                    const id = tracks.saveForMarker();
                    if (!id) return;
                    try {
                      navigateFavorite(
                        trackNavigation(
                          { ...railTrack, id },
                          Date.now(),
                          'pedestrian',
                          tracks.saved,
                          activeAlternative,
                          routeReversed,
                          true,
                        ),
                      );
                    } catch (e) {
                      if (e instanceof RouteEndpointRequiredError) {
                        focusRouteIssue(e.target, e.targetKind, id);
                        setSavedNavigationError(e.targetKind === 'fork'
                          ? '已定位一处分叉点。请在线路编辑中选择目标终点并设为终点。'
                          : '路线终点未指定，已定位末端候选节点。请进入线路编辑，点选节点并设为终点。', id);
                        return;
                      }
                      if (e instanceof RouteDisconnectedError) {
                        setDisconnectedNavigationError(e, id);
                        return;
                      }
                      setSavedNavigationError(
                        e instanceof Error ? e.message : '无法导航',
                        id,
                      );
                    }
                  }}
                  onMarker={() => setRouteWindow('marker')}
                  onEdit={() => beginRouteEdit(railTrack)}
                  onDetails={() => setRouteWindow('details')}
                  onSimulate={() => requestSkyJourney(savedTrackSkyJourney(railTrack))}
                  onShare={() => shareTrackById(railTrack.id)}
                  onCache={() => {
                    setRouteCacheTarget({ routeId: railTrack.id === DRAFT_ID ? 'draft' : railTrack.id, tab: 'setup', returnPanel: null });
                    setPanel('cache');
                  }}
                  onDisplay={() => { routeDisplay.choose(railTrack.id); setRouteWindow('display'); }}
                  onDelete={railTrack.id === DRAFT_ID ? undefined : () => {
                    if (!tracks.remove(railTrack.id)) return false;
                    clearRouteIssue();
                    clearRouteGap();
                    setSavedNavigationError('');
                    setTrackLinePoint(null);
                    return true;
                  }}
                />
                </>
              )}
              {routeWindow === 'display' && (
                <RouteDisplaySettings display={routeDisplay} onClose={() => setRouteWindow('card')} />
              )}
              {routeWindow === 'details' && (
                <RouteDetails
                  open={!shareTarget && !placeShareTarget}
                  onAppearance={(style) => {
                    let ok = true;
                    if (railTrack.id === DRAFT_ID) tracks.setStyle(style);
                    else ok = tracks.updateStyle(railTrack.id, style);
                    if (ok && (style.color !== railTrack.style?.color || style.colorMode !== railTrack.style?.colorMode)) routeDisplay.update({ mode: 'original' });
                    return ok;
                  }}
                  sourceName={tracks.saved.find(t => railTrack.sourceTrackIds?.includes(t.id) && t.source === 'recorded')?.name}
                  onSource={tracks.saved.some(t => railTrack.sourceTrackIds?.includes(t.id) && t.source === 'recorded') ? () => { const source = tracks.saved.find(t => railTrack.sourceTrackIds?.includes(t.id) && t.source === 'recorded'); if (source) openRoute(source.id); } : undefined}
                  key={railTrack.id}
                  track={railTrack}
                  onRename={(name) => tracks.rename(railTrack.id, name)}
                  onShowMetric={(mode) => { routeDisplay.choose(railTrack.id); routeDisplay.update({ mode, legend: true }); setRouteWindow('card'); }}
                  alternative={activeAlternative}
                  onCondition={(color, value) =>
                    tracks.setColorCondition(railTrack.id, color, value)
                  }
                  markers={annotations.items}
                  photos={photos.items}
                  onBack={() => setRouteWindow('card')}
                  onHide={() => {
                    const hiding = !railTrack.hidden;
                    if (tracks.showTrack(railTrack.id, !!railTrack.hidden) && hiding) {
                      clearRouteIssue();
                      clearRouteGap();
                      setSavedNavigationError('');
                    }
                  }}
                  onShare={(routeForShare) => shareTrackById(railTrack.id, routeForShare)}
                  onPointShare={(place) => openPlaceShareDialog({ place })}
                  deleteError={tracks.error}
                  onDelete={() => {
                    if (!tracks.remove(railTrack.id)) return false;
                    clearRouteIssue();
                    clearRouteGap();
                    setSavedNavigationError('');
                    setTrackLinePoint(null);
                    setRouteWindow('card');
                    return true;
                  }}
                  onMarker={(id) => {
                    annotations.select(id);
                    setRouteChild(true);
                    setPanel('annotations');
                  }}
                  onPhoto={(id) => {
                    photos.setSelected(id);
                    setPhotoGroup([id]);
                  }}
                />
              )}
              {routeWindow === 'marker' && (
                <RouteMarkerTypes
                  error={annotations.error || tracks.error}
                  onBack={() => setRouteWindow('card')}
                  onAdd={(kind) => {
                    if (!linePoint) return;
                    const id =
                      railTrack.id === DRAFT_ID
                        ? tracks.saveForMarker()
                        : railTrack.id;
                    if (!id) return;
                    if (
                      annotations.add(kind, linePoint.coordinate, {
                        trackId: id,
                        distance: markerChainage(
                          railTrack.segments,
                          linePoint.coordinate,
                        ).distance,
                      })
                    ) {
                      setRouteWindow('card');
                      setRouteChild(true);
                      setPanel('annotations');
                    }
                  }}
                />
              )}
            </>
          )}
        {!comparison && routeEditorOverlay}
        <FreeMapCredit id={mapSources.selected} />
        {quickAdd && (
          <QuickAdd
            onShare={() => { openPlaceShareDialog({ place: { name: '地图位置', coordinates: [...quickAdd.coordinate] } }); setQuickAdd(null); }}
            onArea={startArea}
            at={quickAdd}
            centered={quickAdd.fromCenter === true}
            error={annotations.error}
            onClose={() => setQuickAdd(null)}
            onAdd={(kind) => {
              if (annotations.add(kind, quickAdd.coordinate)) {
                areas.select(null);
                setQuickAdd(null);
                setProfileOpen(false);
                setPanel('annotations');
              }
            }}
          />
        )}
        <CenterReticle />
        <TrackDrawing
          ref={drawing}
          committedSegments={editor.session?.track.segments}
          waitForCommit={(receipt, done) => map.current?.waitForTrackRender(receipt, done) ?? (() => {})}
          distanceSegments={branchEditing ? [editor.session!.track.segments[editor.session!.branch!]] : tracks.draft}
          enabled={
            !comparison && (branchEditing || tracks.drawing) &&
            !areas.drawing &&
            panel === null
          }
          length={tracks.rodLength}
          style={
            branchEditing
              ? normalizeTrackStyle(editor.session!.track.style)
              : tracks.style
          }
          mode={branchEditing ? 'points' : tracks.mode}
          anchor={branchEditing ? branchTip : tracks.anchor}
          candidates={branchEditing ? branchCandidates : tracks.candidates}
          snapping={tracks.snapping}
          roadSnapping={tracks.roadSnapping || tracks.riverSnapping}
          riverSnapping={tracks.riverSnapping}
          snapRoad={(point, previous, from, mode) =>
            (tracks.riverSnapping
              ? map.current?.snapRiver(point, previous, from, mode)
              : map.current?.snapRoad(point, previous, from, mode)) ?? {
              status: 'loading',
              match: null,
            }
          }
          lastVertex={
            branchEditing ? branchTip : (tracks.draft.at(-1)?.at(-1) ?? null)
          }
          toScreen={drawingToScreen}
          getSnapViewport={drawingSnapViewport}
          magnify={(canvas, point) =>
            map.current?.magnify(canvas, point) ?? (() => {})
          }
          onAnchor={branchEditing ? () => {} : (point) => {
            if (!continueAtVisibleTrack(point)) tracks.setAnchor(point);
          }}
          onVertex={branchEditing ? drawBranchVertex : (point, section) => {
            if (section?.length || !continueAtVisibleTrack(point))
              tracks.addVertex(point, section);
          }}
          toCoordinate={(point) => map.current?.toCoordinate(point) ?? null}
          onStroke={tracks.addStroke}
        />
        <TrackDrawing
          ref={areaDrawing}
          enabled={areas.drawing && panel === null}
          length={tracks.rodLength}
          style={{ color: '#66cfa2', width: 3 }}
          mode="points"
          anchor={null}
          candidates={areas.draft}
          snapping={true}
          roadSnapping={areas.roadSnapping}
          // Keep cursor previews cheap: only snap to the nearest road. Build a
          // road-following section once the user confirms an actual vertex.
          snapRoad={(point, previous) =>
            map.current?.snapRoad(point, previous) ?? {
              status: 'loading',
              match: null,
            }
          }
          lastVertex={areas.draft.at(-1) ?? null}
          toScreen={(p) => map.current?.toScreen(p) ?? null}
          toCoordinate={(p) => map.current?.toCoordinate(p) ?? null}
          magnify={(canvas, point) =>
            map.current?.magnify(canvas, point) ?? (() => {})
          }
          onAnchor={() => {}}
          onVertex={(point) => {
            const previous = areas.draft.at(-1);
            const pixel = areas.roadSnapping && previous
              ? map.current?.toScreen(point)
              : null;
            const result = pixel && previous
              ? map.current?.snapRoad(pixel, null, previous)
              : null;
            if (result?.section?.length && result.match)
              areas.add(result.match.coordinate, result.section);
            else areas.add(point);
          }}
          onStroke={() => {}}
        />
        {(areas.drawing || (areas.selected && areaEditing)) &&
          panel === null && (
            <AreaTools
              key={areas.selected ?? 'draft-area'}
              state={areas}
              onHide={() => setAreaEditing(false)}
              onCache={areas.selected ? () => openAreaCache(areas.selected!) : undefined}
              onFinish={() => {
                const first = areas.draft[0],
                  last = areas.draft.at(-1),
                  pixel = first && map.current?.toScreen(first);
                const result =
                  areas.roadSnapping && pixel
                    ? map.current?.snapRoad(pixel, null, last)
                    : null;
                if (result?.section?.length)
                  areas.add(first, [...result.section.slice(0, -1), first]);
                else areas.finish();
              }}
            />
          )}
        {areas.selected && !areaEditing && !areas.drawing && panel === null && (
          <div className="area-selection glass">
            <button onClick={() => recenterObject({ kind: 'area', id: areas.selected! })}>回中</button>
            <button onClick={() => setAreaEditing(true)}>区域编辑</button>
            <button onClick={() => openAreaCache(areas.selected!)}>区域离线</button>
            <button disabled={!areas.canUndo} onClick={areas.undoMove}>
              撤销调点
            </button>
            <button onClick={() => areas.select(null)}>关闭</button>
            {areas.error && <p role="status">{areas.error}</p>}
          </div>
        )}
        <SpringPresence open={Boolean(tracks.editing && tracks.drawing && !areas.drawing && panel === null)}>
            <TrackTools
              tracks={tracks}
              display={routeDisplay}
              onLocate={(point) => map.current?.focusPoint(point)}
              onFinish={() => {
                if (tracks.complete()) setRouteWindow('card');
              }}
            />
        </SpringPresence>
        {tracks.drawing &&
          !areas.drawing &&
          panel === null &&
          !guidance.active &&
          !measurement.active &&
          !survey.active &&
          !sectionEditing &&
          routeDisplay.target?.id === DRAFT_ID &&
          routeDisplay.target.segments.some((line) => line.length >= 2) && (
            <SelectedRouteInfo
              track={routeDisplay.target}
              preferences={routeDisplay.preferences}
              reversed={false}
            />
          )}
        {quickAnnotation && !comparison && !linePoint && !annotationPositionEditing &&
          !tracks.drawing && !annotations.picking && navigation.picking === null &&
          panel === null && renderQuickAnnotation(quickAnnotation)}
        {markerCamera.input}
        {panel === null && !comparison && !tracks.drawing && !editor.session && !routeVisible && !measurement.active && !survey.active && !sectionEditing && (() => {
          const task = selectOfflineMapProgressTask(offline.packages, offline.current);
          return task ? <OfflineMapProgressPrompt trip={task} onOpenTask={trip => {
            setRouteCacheTarget({ tab: 'packages', focusTripId: trip.id, returnPanel: null });
            setPanel('cache');
          }} /> : null;
        })()}
        {panel === null && !comparison && !focusLock.locked && !editor.session && !tracks.drawing && <OfflineModePrompt bottom={routeVisible} />}
        <SurveyMapOverlay
          items={sections.items}
          state={survey}
          watch={watchObjectProjection}
          scale={layers.terrain ? layers.exaggeration : 0}
          projectGround={(p) => map.current?.toScreen(p) ?? null}
          toCoordinate={(p) => map.current?.toCoordinate(p) ?? null}
          onOpen={(object) => openSection(object.id)}
        />
        {survey.active && panel === null && (
          <SurveySectionPanel
            key={survey.object?.id ?? 'new-survey'}
            state={survey}
            markers={annotations.items.filter(
              (a) => a.sectionAnchor?.sectionId === survey.object?.id,
            )}
            onMarker={(id) => {
              annotations.select(id);
              setAnnotationTab('basic');
              setPanel('annotations');
            }}
            onLocate={(p) => map.current?.focusPoint(p)}
            onFavorites={() => {
              survey.close();
              setPanel('favorites');
            }}
          />
        )}
        {!!measurement.saved.items.length && (
          <SavedMeasurements
            items={measurement.saved.items.filter(
              (item) =>
                !measurement.active || item.id !== measurement.record?.id,
            )}
            onPick={
              measurement.active
                ? (p) => {
                    if (measurement.adding)
                      measurement.add(
                        p.coordinates,
                        map.current?.groundElevation(p.coordinates) ?? null,
                      );
                  }
                : undefined
            }
            watchProjection={watchObjectProjection}
            elevationScale={layers.terrain ? layers.exaggeration : 0}
            projectGround={(p) => map.current?.toScreen(p.coordinates) ?? null}
            onOpen={(item) => {
              if (editor.session || !annotations.select(null)) return;
              tracks.pause();
              navigation.setPicking(null);
              annotations.setPicking(null);
              photos.setSelected(null);
              setPanel(null);
              setQuickAdd(null);
              map.current?.stop();
              position.free();
              follow.pause();
              measurement.load(item);
            }}
          />
        )}
        {measurement.active && (
          <Measurement
            elevationScale={layers.terrain ? layers.exaggeration : 0}
            state={measurement}
            watchProjection={watchObjectProjection}
            projectGround={(p) => map.current?.toScreen(p.coordinates) ?? null}
            onBegin={() => {
              map.current?.stop();
              position.free();
              follow.pause();
            }}
            toCoordinate={(p) => map.current?.toCoordinate(p) ?? null}
            groundElevation={(p) => map.current?.groundElevation(p) ?? null}
          />
        )}
        {selectedPhoto && panel === null && (
          <Suspense fallback={null}>
            <PhotoViewer
              photo={selectedPhoto}
              group={photos.items.filter((p) => photoGroup.includes(p.id))}
              onSelect={photos.setSelected}
              onClose={() => {
                photos.setSelected(null);
                if (
                  selectedPhoto.kind === 'annotation' &&
                  selectedAnnotation?.id === selectedPhoto.annotationId
                )
                  setPanel('annotations');
              }}
              onRemove={photos.remove}
              onUpdate={photos.update}
              track={photoTracks.find((t) => t.id === selectedPhoto.trackId)}
            />
          </Suspense>
        )}
        <header className="home-topbar">
          <button
            className="brand"
            aria-label="关于山兔与使用教程"
            onClick={() => {
              if (annotations.edit && !annotations.select(null)) return;
              tracks.pause();
              setPanel('about');
            }}
          >
            <span className="brand-icon">
              <img src="/brand/shantu-logo.png" alt="" width={25} height={25} />
            </span>
            <h1>{PRODUCT_NAME}</h1>
          </button>
          {!comparison && placeSearch}
          <span className="map-load-status" role="status">
            {mapStatus}
          </span>
        </header>
        {annotations.picking ? (
          <div className="route-map-notice glass" role="status">
            点击地图
            {annotations.picking === 'move'
              ? '移动标记'
              : pendingPinName ? '标记「' + pendingPinName + '」' : `放置${ANNOTATION_CHOICES[annotations.picking]}`}
            <button
              onClick={() => {
                annotations.setPicking(null);
                setPanel('annotations');
              }}
            >
              取消
            </button>
          </div>
        ) : null}
        {guidance.active &&
          !comparison &&
          !panel &&
          !measurement.active &&
          !areas.drawing &&
          !(areas.selected && areaEditing) &&
          !survey.active &&
          !editor.session &&
          !sectionEditing &&
          !annotations.picking &&
          navigation.picking === null &&
          !quickAdd &&
          !tracks.editing && (
          <>
          {guidance.session && <GuidanceProgressRail session={guidance.session} />}
          <GuidanceCard
              bearing={view.bearing}
              altitudeMetres={cockpitAltitudeMetres}
              speedKmh={cockpitSpeedKmh}
              remainingDurationSec={cockpitRemainingDurationSec}
              positionAssessment={guidance.session?.positionAssessment}
              displayPanel={navigationDisplayOpen && !panel && !quickAdd && !measurement.active
                ? <RouteDisplaySettings display={routeDisplay} embedded navigating onClose={() => setNavigationDisplayOpen(false)} /> : undefined}
              onCloseDisplay={() => setNavigationDisplayOpen(false)}
              telemetry={guidance.session && <NavigationTelemetry session={guidance.session} fix={position.fix} />}
              compactTelemetry={guidance.session && <NavigationTelemetry session={guidance.session} fix={position.fix} compact />}
              motionNotice={position.locationError || position.directionError ||
                (position.locating ? '正在获取当前位置…' : displayedFix?.provider === 'ip'
                  ? '当前为IP估计位置，等待真实GPS定位'
                  : motionHeading.status)}
              onFirstPerson={() => changeNavigationCameraMode(navigationCameraMode === 'forward' ? 'top' : 'forward')}
              cameraWaiting={!!guidance.session?.quality || !canFollow(cameraFix)}
              viewNotice={navigationViewNotice}
              onDisplay={() => {
                setPanel(null);
                routeDisplay.choose('display-planned-route');
                setNavigationDisplayOpen(true);
              }}
              guidance={guidance}
              following={follow.following}
              cameraMode={navigationCameraMode}
              onStop={stopNavigation}
              onFollow={resumeNavigation}
              onShow={() => {
                if (guidance.rejoin) {
                  follow.pause();
                  map.current?.fitRoute(guidance.rejoin.route.coordinates);
                }
              }}
            />
          </>
          )}
        {!guidance.active &&
          routePreviewMode === 'forward' &&
          panel === 'route' &&
          !quickAdd &&
          !tracks.editing && (
            <CompassTape bearing={view.bearing} compact className="route-preview-compass-tape" />
          )}
        {guidance.session && !panel && !measurement.active && !sectionEditing && <NavigationTelemetry session={guidance.session} fix={displayedFix} elevation display={routeDisplay} />}
        {showPositionStatus && (
            <div className="position-status glass" role="status" data-error={!!position.locationError || !!position.directionError}>
              <span>{positionStatusText}</span>
              <button
                aria-label="收起定位提示"
                onClick={() => {
                  setAutoHiddenPositionStatus(positionStatusText);
                  if (position.locating) position.stopLocation();
                  else position.clearError();
                }}
              >
                ×
              </button>
            </div>
          )}
        {layers.geology && !panel && <GeologyMapLegend state={geology} source="world" />}
        <LayerWindow
          open={panel === 'layers'}
          detail={geologyDetailsOpen ? <GeologyPanel state={geology} /> : undefined}
          onDetailBack={() => setGeologyDetailsOpen(false)}
          onGeologyDetails={() => setGeologyDetailsOpen(true)}
          onOpen={(open) => {
            setGeologyDetailsOpen(false);
            if (open) {
              photos.setSelected(null);
              tracks.pause();
              navigation.setPicking(null);
              annotations.setPicking(null);
            }
            setPanel(open ? 'layers' : null);
          }}
          settings={layers}
          onChange={update}
          tripsLayer={{
            visible: trips.layerVisible,
            count: trips.visibleTrips.length,
            onToggle: (visible) => {
              trips.setLayerVisible(visible);
              if (visible && trips.trips.length === 0) setPanel('trips');
            },
            onManage: () => setPanel('trips'),
          }}
          customSource={mapSources.source?.name}
          onOpenSources={() => {
            setSourcesParent('layers');
            setSourcesNavigation(null);
            setPanel('sources');
          }}
          mapStatus={mapStatus}
        />
        {boxSelecting && (
          <MapBoxSelect
            entries={catalogEntries(
              favorites.items.filter(
                (f) => f.route.createdAt === routeOverlay.route?.createdAt,
              ),
              tracks.visible ? tracks.overlaySaved : [],
              annotations.items,
              sections.items,
              areas.items,
              measurement.saved.items,
            )}
            project={(p) => map.current?.toScreen(p) ?? null}
            onTwoFingerMove={(previous, next) => map.current?.panZoomGesture(previous, next)}
            onTwoFingerEnd={() => map.current?.finishPanZoomGesture()}
            onResultAction={(action, keys) => {
              setCollectionSelectedKeys(keys);
              setBoxSelectionAction(action);
              setPanel('favorites');
            }}
            resumeToken={boxSelectionResumeToken}
            selected={collectionSelectedKeys}
            onChange={keys => {
              setCollectionSelectedKeys(keys);
              if (keys.length) setPanel('favorites');
            }}
            onExit={() => {
              setBoxSelecting(false);
              setCollectionSelectedKeys([]);
              setCollectionOutputKey(null);
              setBoxSelectionAction(null);
              setPanel(null);
            }}
          />
        )}
        <MapActions
          boxSelecting={boxSelecting}
          socialControl={!comparison && !focusLock.locked && !terrainPrint.open && !pointPicker && !measurement.active && !survey.active && !tracks.drawing && !areas.drawing && !editor.session && !annotations.picking && navigation.picking === null ? (
            <SocialRailButton
              open={panel === 'friends'}
              unreadCount={inbox.unread.length}
              inTeam={!!team.membership?.teamId}
              onToggle={() => {
                if (panel === 'friends') setPanel(null);
                else openSocialView(team.membership?.teamId ? 'team' : 'friends');
              }}
            />
          ) : undefined}
          favoriteControl={!comparison && !focusLock.locked && !editor.session && !featureMove && !areas.drawing && !(areas.selected && areaEditing) && !measurement.active && !sectionEditing ? <FavoriteSourceSwitcher
            choices={sourceChoices} currentId={favoriteSourceId} onOpenChange={(open) => { setFavoriteSourceOpen(open); if (open) setPanel(null); }}
            onSelect={id => {
              const choice = sourceChoices.find(item => item.id === id);
              if (!choice) return;
              selectBasemapSource(choice.settings, choice.source?.id ?? '');
            }}
            onManage={() => { setSourcesParent('layers'); setPanel('sources'); }}
          /> : undefined}
          markControl={<CenterMarkButton disabled={!canAddCenterMarker} map={() => map.current} target={linePoint?.coordinate} onAdd={(coordinates) => {
            if (!prepareFeatureSwitch(true)) return;
            // A center mark during locked recording is a quick annotation. Keep the
            // live camera mode intact; the annotation editor remains available after
            // the user unlocks, without restoring a stale follow snapshot.
            const keepRecordingFollow = focusLock.locked && recorder.record.phase === 'recording';
            if (!keepRecordingFollow) {
              if (focusLock.locked) focusLock.toggle();
              map.current?.stop();
              position.free();
              follow.pause();
            }
            tracks.select(null);
            areas.select(null);
            setProfileOpen(false);
            if (annotations.add('pin', coordinates)) {
              if (keepRecordingFollow) {
                annotations.select(null);
                setLockedMarkerNotice('标记已保存；解锁后可编辑');
              } else {
                setAnnotationTab('basic');
                setPanelPrepared('annotations');
              }
            }
          }} />}
          elevationControl={layers.elevationColors && !layers.outdoorContours ? <ElevationLegend interval={layers.contourInterval ?? 30} palette={layers.elevationPalette ?? 'natural'} /> : undefined}
          layerControl={<RasterLevelControl name={rasterName} level={layers.rasterLevel ?? null} minLevel={Math.max(1, mapSources.source?.minzoom ?? 1)} maxLevel={rasterMaxLevel} availableLevel={Math.min(rasterMaxLevel, Math.round(view.zoom + Math.log2(512 / (mapSources.source?.tileSize ?? 256)) + ((layers.rasterQuality ?? 'high') === 'high' ? 1 : 0)))} onLevel={rasterLevel => update({ rasterLevel })} quality={layers.rasterQuality ?? 'high'} onQuality={rasterQuality => update({ rasterQuality })} onSources={() => { setSourcesParent('layers'); setPanel('sources'); }} opacity={layers.roadsOpacity ?? 1} onOpacity={roadsOpacity => update({ roadsOpacity })} onOpenChange={(open) => { if (open) setPanel(null); }} />}
          viewControl={
            <CameraGizmo
              view={view}
              onGestureView={(pitch, bearing, phase) => {
                manualAngleGesture.current = phase === 'move';
                if (phase !== 'cancel') {
                  const effectivePitch = layers.terrain ? pitch : 0;
                  const bearingChanged = Math.abs(((bearing - view.bearing + 540) % 360) - 180) > 0.2;
                  manualNavigationPose.current = recordManualPose(
                    manualNavigationPose.current,
                    bearingChanged ? { pitch: effectivePitch, bearing } : { pitch: effectivePitch },
                  );
                }
                map.current?.viewGesture(layers.terrain ? pitch : 0, bearing, phase);
              }}
              onView={(pitch, bearing) => {
                const effectivePitch = layers.terrain ? pitch : 0;
                const bearingChanged = Math.abs(((bearing - view.bearing + 540) % 360) - 180) > 0.2;
                manualNavigationPose.current = recordManualPose(
                  manualNavigationPose.current,
                  bearingChanged ? { pitch: effectivePitch, bearing } : { pitch: effectivePitch },
                );
                map.current?.view(effectivePitch, bearing, false);
              }}
            />
          }
          onOverview={railTrack ? () => {
            userBrowse();
            map.current?.fitRoute(railTrack.segments.flat());
          } : undefined}
          compact={panel === 'favorites'}
          onBoxSelect={() => {
            if (boxSelecting) {
              setBoxSelecting(false);
              setCollectionSelectedKeys([]);
              setCollectionOutputKey(null);
              setBoxSelectionAction(null);
              setPanel(null);
              return;
            }
            if (!prepareFeatureSwitch(false)) return;
            userBrowse();
            map.current?.stop();
            annotations.select(null);
            annotations.setPicking(null);
            navigation.setPicking(null);
            setSectionEditing(false);
            setAreaEditing(false);
            setProfileOpen(false);
            setQuickAdd(null);
            setTrackLinePoint(null);
            setPanelPrepared(null);
            setBoxSelecting(true);
          }}
          networkAvailable={
            position.networkAvailable &&
            recorder.record.phase !== 'recording' &&
            !guidance.active
          }
          networkMode={position.mode === 'network'}
          onNetwork={() => {
            cancelStartupCamera();
            follow.resume();
            position.changeMode(
              position.mode === 'network' ? 'auto' : 'network',
              (fix) => {
                map.current?.focusPoint(fix.coordinates, positionZoom(fix));
              },
            );
          }}
          sectionActive={sectionEditing || survey.active}
          terrain={layers.terrain || layers.outdoorContours === true}
          bearing={view.bearing}
          onZoom={(amount) => {
            cancelStartupCamera();
            map.current?.zoom(amount);
          }}
          onNorth={() => {
            manualNavigationPose.current = { pitch: view.pitch, bearing: 0 };
            cancelStartupCamera();
            position.north();
            map.current?.north();
          }}
          onLocate={toggleMapFollowing}
          onLocateAndFollow={locateAndFocus}
          directionStatus={position.direction === 'motion' ? motionHeading.status : position.directionError}
          onDirection={changeMapDirection}
          following={follow.following}
          tracking={isPositionTracking(follow.following, follow.waiting, position.locationError, cameraFix)}
          locationError={position.locationError}
          followBlocked={follow.blocked}
          locating={
            (follow.following && follow.waiting) ||
            (recorder.record.phase !== 'recording' && position.locating)
          }
          watching={position.watching}
          onStopLocation={() => {
            cancelStartupCamera();
            guidance.stop();
            follow.pause();
            position.stopLocation();
          }}
          direction={position.direction}
          onDimension={() => {
            const terrain = !(layers.terrain || layers.outdoorContours);
            manualNavigationPose.current = recordManualPose(manualNavigationPose.current, { pitch: terrain ? 62 : 0 });
            update({ terrain });
            const camera = map.current?.cameraSnapshot();
            if (camera) saveLastView({ ...camera, pitch: terrain ? 62 : 0, terrain });
            map.current?.view(terrain ? 62 : 0, view.bearing, false);
            map.current?.syncCameraHash();
          }}
        />
        {!desktopShell && panel === null &&
          !terrainPrint.open &&
          !survey.active &&
          !sectionEditing &&
          !tracks.drawing &&
          !editor.session &&
          !quickAdd &&
          !annotations.picking &&
          !areas.drawing &&
          !areas.selected &&
          !boxSelecting &&
          navigation.picking === null && (
            <RecordingQuickAction
              recorder={recorder}
              onDetails={() => { setOutdoorRecording(true); setPanel('outdoor'); }}
            />
          )}
        {(selectedAnnotation || snapshotPin) &&
          (panel === 'annotations' || annotations.selectionRequest) &&
          !annotations.picking && (
            renderMarkerWorkspace(() => {
                setAdjustingPinId(null);
                if (annotations.select(null)) {
                  setPanel(null);
                  tracks.select(null);
                  setActiveTrackNode(null);
                  setTrackLinePoint(null);
                }
              })
          )}
        {!comparison && displayedFix?.source === 'network' && displayedFix.provider !== 'ip' &&
          <NetworkAccuracyOverlay map={map} mapReady={mapReadyEpoch} fix={displayedFix} />}
        {!focusLock.locked && !comparison && !pointPicker && !terrainPrint.open && !measurement.active && !survey.active && !editor.session &&
          <TeamMapIndicators map={map} mapReady={mapReadyEpoch} points={team.snapshot.locations} colors={teammateColors} onChat={chatWithTeammate} />}
        {pointPicker && <div className="social-map-prompt" data-native-map-ui role="group" aria-label="聊天地图选点">
          <span>点地图选择标记位置</span><button type="button" onClick={() => setPointPicker(null)}>取消</button>
        </div>}
        {sharedPoint && !pointPicker && !focusLock.locked &&
          <div className="social-map-prompt social-marker-preview" data-native-map-ui data-app-back="48"
            role="group" aria-label="收到的标记预览">
            <span>{sharedPoint.name}</span>
            <button type="button" disabled={sharedPointStatus === '已保存'} onClick={() => {
              const name = sharedPoint.name.slice(0, 60).trim() || '收到的标记';
              if (annotations.add('pin', [sharedPoint.lng, sharedPoint.lat], undefined, { name, icon: undefined })) {
                setSharedPointStatus('已保存');
              } else setSharedPointStatus('保存失败，请检查收藏容量');
            }}>{sharedPointStatus === '已保存' ? '已保存' : '保存到收藏'}</button>
            <button type="button" onClick={() => setSharedPoint(null)}>关闭</button>
            {sharedPointStatus && <small role="status">{sharedPointStatus}</small>}
          </div>}
        {sharedRoute && !pointPicker && !focusLock.locked && (panel === 'friends' || chatCompact) &&
          <div className="social-map-prompt" data-native-map-ui><span>路线 · {sharedRoute.name}</span>
            <button type="button" onClick={() => setSharedRoute(null)}>收起路线</button></div>}
        {panel === null && !focusLock.locked && !comparison && !terrainPrint.open && !pointPicker && !sharedRoute && !sharedPoint && inbox.unread.length > 0 &&
          <button type="button" className="social-inbox-alert" data-native-map-ui onClick={() => {
            openSocialChat(inbox.unread[0]);
          }}><span>新消息 · {inbox.unread[0].name}</span>{inbox.unread.length > 1 && <small>{inbox.unread.length} 个会话</small>}</button>}
        <SpringPresence open={panel === 'friends' || chatCompact}>
          <Suspense fallback={null}>
          <FriendsPanel key={friendsVisit}
            onReady={onSocialReady} markers={shareableMarkers} routes={socialRoutes}
            requestedChat={requestedChat} requestedView={requestedView} onConversationRead={inbox.markRead}
            activeTeam={team.membership?.teamId ? {teamId: team.membership.teamId, name: '队伍聊天', members: team.membership.members} : undefined}
            recents={inbox.recents}
            onPickMapPoint={accept => { userBrowse(); setPointPicker({ accept }); }}
            onViewRoute={route => {
              setSharedPoint(null);
              setSharedRoute(route);
              userBrowse();
              map.current?.fitCollection(route.coordinates, { top: 100, right: 64, bottom: 240, left: 28 });
            }}
            onCompactChange={compact => { setChatCompact(compact); setPanel(compact ? null : 'friends'); }}
            onClose={() => { setChatCompact(false); setSharedPoint(null); setPanel(null); }}
            onViewPoint={point => {
              setSharedRoute(null);
              setSharedPointStatus('');
              setSharedPoint(point);
              userBrowse();
              follow.pause();
              recenterCoordinates([[point.lng, point.lat]], 'marker');
            }}
            teamPanel={friends => <TeamPanel friends={friends} team={team} colors={teammateColors}
              onChat={chatWithTeammate} onTeamChat={peer => openSocialChat({ peer, name: '队伍聊天', scope: 'team' })}
              onView={point => { userBrowse(); recenterCoordinates([[point.lng, point.lat]], 'marker'); }} />}
            locationControl={peer => <TeamLocationControl peer={peer} team={team} showError
              onView={point => { userBrowse(); recenterCoordinates([[point.lng, point.lat]], 'marker'); }} />} />
          </Suspense>
        </SpringPresence>
        {tripChatOpen && <div hidden={panel==='favorites'}><TripChat
          fix={displayedFix?.provider==='ip' ? null : displayedFix}
          locate={() => position.locate()}
          pinRequest={tripPinRequest}
          onPreview={(preview, focus, persisted) => {
            // The saved layer owns these pins now. Retain the geometry for camera fitting.
            setTripPreview(persisted ? emptyPreview : preview);
            if (!focus || !preview.pins.length) return;
            userBrowse();
            follow.pause();
            const points = [...preview.pins.map(p => p.coordinates), ...preview.lines.flatMap(line=>line.segments.flat())];
            if (points.length === 1) map.current?.focusPoint(points[0]!);
            else map.current?.fitCollection(points, {top:115, bottom:112, left:72, right:90});
          }}
          onOpenGuide={id=>openGuide({id})}
          onViewGuide={guide=>locateGuide(guide)}
          savedGuides={library.guides}
          onClose={() => { setTripPinRequest(undefined); setTripPreview(emptyPreview); setTripChatOpen(false); }}
        /></div>}
        <ControlDock
          onTripChat={() => {
            if (!prepareFeatureSwitch(false)) return;
            tracks.pause();
            annotations.setPicking(null);
            navigation.setPicking(null);
            setPanel(null);
            setTripChatOpen(true);
          }}
          floatingNavigation={floatingNavigation.supported || process.env.NEXT_PUBLIC_SHANTU_APK_PREVIEW === '1' ? <FloatingNavigationControls controls={floatingNavigation} preview={process.env.NEXT_PUBLIC_SHANTU_APK_PREVIEW === '1'} /> : undefined}
          industryEnabled={showIndustryToolsEntry(INDUSTRY_TOOLS_ENABLED)}
          showRecordingEntry={!desktopShell}
          onArea={TERRAIN_SECTION_ENABLED ? startArea : undefined}
          onTerrainPrint={() => {
            if (!prepareFeatureSwitch(false) || !annotations.select(null)) return;
            userBrowse();
            map.current?.stop();
            tracks.pause();
            areas.pause();
            areas.select(null);
            setAreaEditing(false);
            measurement.close();
            survey.close();
            setSectionEditing(false);
            setSectionListOpen(false);
            setBoxSelecting(false);
            navigation.setPicking(null);
            annotations.setPicking(null);
            clearObjectSelection();
            setPanelPrepared(null);
            terrainPrint.show();
          }}
          onCompare={() => {
            const camera = map.current?.cameraSnapshot();
            if (!camera) return;
            map.current?.stop();
            follow.pause();
            position.free();
            tracks.pause();
            setQuickAdd(null);
            setPanel(null);
            setComparison({ camera, choices: comparisonChoices(layers, mapSources.source, rasterName, mapSources.maps) });
          }}
          onMeasure={() => {
            if (editor.session) {
              backEditor();
              return;
            }
            if (!annotations.select(null)) return;
            tracks.pause();
            navigation.setPicking(null);
            annotations.setPicking(null);
            photos.setSelected(null);
            setPanel(null);
            setQuickAdd(null);
            position.free();
            follow.pause();
            survey.close();
            measurement.open();
          }}
          keepOpenOnMapInteraction={panel !== null}
          mapPicking={navigation.picking !== null || !!annotations.picking}
          onScanRoute={() => {
            setPanel(null);
            setRouteQr('');
          }}
          onSky={() => {
            const center = map.current?.centerCoordinate() ?? mapCenter ?? INITIAL_VIEW.center;
            setSkyOrigin({ coordinates: [center[0], center[1]] });
            setPanel(null);
            if (!position.watching) {
              skyStartedLocation.current = true;
              position.locate();
            }
          }}
          onPhotoMarkers={() => { gpsPhotoPoints.current = []; }}
          onTrips={() => {}}
          onSection={TERRAIN_SECTION_ENABLED ? toggleSection : undefined}
          sectionActive={sectionEditing || survey.active}
          sectionReady={sectionReady}
          active={
            panel === 'layers' ||
            panel === 'friends' ||
            (panel === 'annotations' && (selectedAnnotation || snapshotPin))
              ? null
              : panel
          }
          drawingActive={panel === null && tracks.drawing}
          title={panel === 'cache' ? (routeCacheTarget.tab === 'packages' ? `地图缓存 · ${offline.packages.filter(trip => trip.provider === 'imported').length}个包` : routeCacheTarget.batch ? '批量缓存地图' : '路线地图缓存') : panel === 'route' ? defaultRouteName({ name: navigation.start?.name || '起点' }, { name: navigation.end?.name || '终点' }) : panel === 'industry' ? '行业工具' : panel === 'about' && appearanceOpen ? '配色设置' : panel === 'sources' ? sourcesNavigation?.title : undefined}
          titleContent={panel === 'route' && navigation.route ? <RouteNameInput
            key={navigation.route.createdAt}
            name={navigation.route.name || defaultRouteName({ name: navigation.start?.name || '起点' }, { name: navigation.end?.name || '终点' })}
            onSave={name => !!navigation.route && favorites.rename(navigation.route, name) && navigation.rename(name)}
          /> : undefined}
          onHide={panel === 'route' && navigation.route ? () => navigation.setVisible(!navigation.visible) : undefined}
          hideLabel={navigation.visible ? '隐藏' : '显示'}
          back={
            panel === 'about' && appearanceOpen
              ? { label: '返回关于山兔', onClick: () => setAppearanceOpen(false) }
              : selectedAnnotation && panel === 'route'
              ? {
                  label: '返回标记',
                  onClick: () => {
                    navigation.setPicking(null);
                    setPanel('annotations');
                  },
                }
              : panel === 'cache'
                ? routeCacheTarget.returnPanel === null ? undefined : { label: routeCacheTarget.returnPanel === 'route' ? '返回路线' : '返回收藏', onClick: () => setPanel(routeCacheTarget.returnPanel === undefined ? 'favorites' : routeCacheTarget.returnPanel) }
              : panel === 'industry' || panel === 'photo-markers' || panel === 'trips'
                ? { label: '返回工具', onClick: () => setPanel('tools'), disabled: panel === 'photo-markers' && gpsPhotoBusy }
                : routeChild
                ? {
                    label: '返回路线',
                    onClick: () => {
                      setRouteChild(false);
                      annotations.select(null);
                      setPanel(null);
                    },
                  }
                : panel === 'sources'
                  ? (sourcesNavigation ?? {
                      label:
                        sourcesParent === 'layers' ? '返回图层' : sourcesParent === 'cache' ? '返回缓存' : '返回工具',
                      onClick: () => setPanel(sourcesParent),
                    })
                  : undefined
          }
          onActive={(next) => {
            if (gpsPhotoBusy && next !== panel) return;
            if (next === 'track' && panel === null && tracks.drawing) {
              tracks.pause();
              tracks.select(null);
              setTrackLinePoint(null);
              return;
            }
            if (next !== null && terrainPrint.open) terrainPrint.close();
            // Persist active route edits and line drafts before another feature
            // takes over. A failed write leaves the current operation open.
            if (next !== null && !prepareFeatureSwitch(next !== 'track', next !== 'track')) return;
            setSectionListOpen(false);
            if (next !== 'annotations') setAdjustingPinId(null);
            if (next !== panel) setCollectionSelectedKeys([]);
            measurement.close();
            if (
              annotations.edit &&
              next !== 'annotations' &&
              !annotations.select(null)
            )
              return;
            if (boxSelecting && next !== 'favorites') {
              setBoxSelecting(false);
              setCollectionSelectedKeys([]);
              setCollectionOutputKey(null);
              setBoxSelectionAction(null);
            }
            navigation.setPicking(null);
            if (!next && routeChild) {
              setRouteChild(false);
              annotations.select(null);
            }
            if (next === 'sources') {
              setSourcesParent('tools');
              setSourcesNavigation(null);
            }
            if (next) {
              photos.setSelected(null);
              if (next !== 'track') tracks.pause();
              navigation.setPicking(null);
              annotations.setPicking(null);
            }
            if (next === 'track') {
              if (routeChild) {
                setRouteChild(false);
                annotations.select(null);
              }
              tracks.start();
              setPanelPrepared(null);
              return;
            }
            if (next === 'friends' && chatCompact) {
              setChatCompact(false);
              setRequestedChat(undefined);
              setFriendsVisit(visit => visit + 1);
            }
            setPanelPrepared(next);
          }}
        >
          {mountIndustryToolsPanel(INDUSTRY_TOOLS_ENABLED, panel) && <Suspense fallback={null}><IndustryTools state={industryToolsState} onStateChange={setIndustryToolsState} /></Suspense>}
          {panel === 'cache' && <Suspense fallback={null}><RouteCachePanel routes={routeCacheTarget.batch ? favoriteCacheRoutes : cacheRoutes} sources={mapSources.maps} offline={offline}
            areas={areas.items} initialAreaId={routeCacheTarget.areaId}
            initialRouteId={routeCacheTarget.routeId} initialTab={routeCacheTarget.tab} focusTripId={routeCacheTarget.focusTripId}
            batch={routeCacheTarget.batch} initialRouteIds={routeCacheTarget.routeIds}
            onSources={() => { setSourcesParent('cache'); setSourcesNavigation(null); setPanel('sources'); }}
            onPreviewMap={trip => { setRouteCacheTarget(target => ({ ...target, focusTripId: trip.id })); previewCacheTrip(trip); }}
            onOpenMap={(trip, onlyCached = false) => {
              openCachedMap(trip, onlyCached);
              window.dispatchEvent(new Event('shantu:offline-map-mode'));
              userBrowse();
              map.current?.fitRoute([[trip.bounds[0], trip.bounds[1]], [trip.bounds[2], trip.bounds[3]]]);
              map.current?.highlightOffline(trip);
              setPanel(null);
            }} /></Suspense>}
          {panel === 'sources' && (
            <Suspense fallback={null}>
            <MapSourcesPanel
              onCaptureProbeView={() => map.current?.cameraSnapshot() ?? null}
              onProbeMapSource={(source, signal, snapshot) => map.current?.probeSourceAt(source, layers, signal, snapshot) ?? Promise.resolve<MapSourceHealthResult>({ status: 'unknown', message: '地图尚未准备好，请稍后测试', successes: 0, missing: 0, failures: 0, sampled: 0 })}
              incomingFile={incomingRoute.mapSource}
              onIncomingConsumed={incomingRoute.dismissMapSource}
              settings={layers}
              onSettings={patch=>{
                const result = sourcePanelSettings(patch, layers);
                if (result.sourceChanged) mapSources.select('');
                update(result.settings);
              }}
              onRouteQr={(text) => {
                setPanel(null);
                setRouteQr(text);
              }}
              onNavigation={setSourcesNavigation}
              sources={mapSources}
              builtin={layers.satellite ? 'detail' : 'terrain'}
              onBuiltin={(id) => {
                mapSources.select('');
                const target = applyLayerPatch(layers, {
                  offlineBasemap: false,
                  satellite: id !== 'terrain',
                  satelliteProvider: 'sentinel',
                });
                update(settingsForBasemapSource(target, layers));
              }}
              onFocus={(bounds) =>
                map.current?.fitRoute([
                  [bounds[0], bounds[1]],
                  [bounds[2], bounds[3]],
                ])
              }
            />
            </Suspense>
          )}
          {panel === 'photo-markers' && <Suspense fallback={null}><GpsPhotoPanel
            onBusyChange={setGpsPhotoBusy}
            onImport={async drafts => {
              const result = await saveGpsPhotoMarkers(drafts);
              gpsPhotoPoints.current = result.coordinates;
              photos.setVisible(true);
              if (result.coordinates.length) {
                userBrowse();
                focusGpsPhotoMarkers(map.current, result.coordinates);
              }
              return result;
            }}
            onShow={() => {
              userBrowse();
              focusGpsPhotoMarkers(map.current, gpsPhotoPoints.current, false);
              setPanel(null);
            }}
            onOpenFavorites={() => { setPhotoCollectionOpen(true); setPanel('favorites'); }}
          /></Suspense>}
          {panel === 'trips' && (
            <Suspense fallback={null}>
              <TripsPanel
                trips={trips.trips}
                layerVisible={trips.layerVisible}
                onLayerVisibleChange={(visible) => {
                  trips.setLayerVisible(visible);
                  if (visible && trips.visibleTrips.length) {
                    const target = trips.visibleTrips.find((t) => t.id === trips.selectedId) ?? trips.visibleTrips[0];
                    if (target) focusTripOnMap(target);
                  }
                }}
                filter={trips.filter}
                onFilterChange={trips.setFilter}
                selectedId={trips.selectedId}
                onSelectTrip={(trip) => {
                  if (!trip.visible) trips.toggleTripVisible(trip.id);
                  trips.setLayerVisible(true);
                  trips.setSelectedId(trip.id);
                  userBrowse();
                  focusTripOnMap(trip);
                }}
                onToggleTripVisible={trips.toggleTripVisible}
                onRemoveTrip={trips.removeTrip}
                onAdjustDelay={trips.adjustTripDelay}
                onMarkDepartedNow={trips.markTripDepartedNow}
                onResetDelay={trips.resetTripDelay}
                onImportText={(text) => {
                  const imported = trips.importFromText(text, 'paste');
                  if (imported) {
                    userBrowse();
                    focusTripOnMap(imported);
                  }
                  return imported;
                }}
                onSyncCalendar={trips.syncFromCalendar}
                onLoadDemo={() => {
                  trips.loadDemoTrips();
                  userBrowse();
                  map.current?.fitRoute([[87.4742, 43.9071], [104.4413, 30.3125], [116.5975, 40.0799]]);
                }}
                onClearDemo={trips.clearDemoTrips}
                statusMessage={trips.statusMessage}
                nativeSupported={trips.nativeSupported}
              />
            </Suspense>
          )}
          {panel === 'outdoor' && (
            <Suspense fallback={null}>
            <OutdoorPanel
              onImport={openRouteImportDialog}
              key={`${outdoorPhotos ? 'photos' : 'record'}-${recordingTileRequest}`}
              initialTab={desktopShell || outdoorPhotos ? 'photos' : 'record'}
              recordingEnabled={!desktopShell}
              locationError={!!position.locationError}
              locationStatus={position.locationError || (position.locating ? '正在定位…' : displayedFix && Date.now() - displayedFix.timestamp < 30000 ? `定位估计误差 ±${Math.round(displayedFix.accuracy)} 米` : '当前位置尚未定位，点标记可获取位置')}
              onMarkCurrent={() => {
                if (!displayedFix || Date.now() - displayedFix.timestamp >= 30000) {
                  position.locate();
                  return '正在获取当前位置，定位后再点标记。';
                }
                if (!annotations.add('pin', displayedFix.coordinates)) return '无法新增标记，请检查标记数量或存储空间。';
                tracks.pause();
                areas.select(null);
                setQuickAdd(null);
                setProfileOpen(false);
                setPanel('annotations');
                return '';
              }}
              tracks={tracks.saved}
              selectedId={tracks.selectedId}
              recorder={recorder}
              onSavedTrack={tracks.select}
              onTrackRemapped={photos.remapTrack}
              returnPanel={
                <ReturnPanel
                  tracks={tracks.saved}
                  record={recorder.record}
                  fix={position.fix}
                  center={mapCenter ?? [point.lng, point.lat]}
                  markers={annotations.items}
                  onRemember={(p, defaults) =>
                    annotations.add('pin', p, undefined, defaults)
                  }
                  onNavigate={navigateFavorite}
                  onShow={(points) => {
                    map.current?.fitRoute(points);
                    setPanel(null);
                  }}
                />
              }
              photos={
                <PhotoPanel
                  tracks={photoTracks}
                  preferred={recorder.record.phase !== 'idle' ? recorder.record.id : tracks.selectedId}
                  folderReady={recorder.record.phase === 'idle' || recorder.record.phase === 'finished'}
                  cameraPosition={displayedFix}
                  liveTrackId={recorder.record.phase !== 'idle' ? recorder.record.id : null}
                  onRequestLocation={position.locate}
                  photos={photos}
                  onOpen={(id) => {
                    const p = photos.items.find((p) => p.id === id);
                    if (!p) return;
                    setPhotoGroup([id]);
                    photos.setSelected(id);
                    map.current?.focusPoint(p.coordinates, view.zoom);
                    setPanel(null);
                  }}
                />
              }
              points={
                selectedTrack?.segments.flat() ??
                navigation.route?.coordinates ?? [[point.lng, point.lat]]
              }
              name={
                selectedTrack?.name ??
                (navigation.route ? '当前规划路线' : '地图选点周边')
              }
              onShow={(points) => {
                map.current?.fitRoute(points);
                setPanel(null);
              }}
            />
            </Suspense>
          )}
          {panel === 'annotations' && !selectedAnnotation && !snapshotPin && (
            <AnnotationPanel
              onShare={(id) => {
                setCollectionOutputKey(`annotation:${id}`);
                setPanel('favorites');
              }}
              terrainStatus={modelTerrainStatus}
              onArea={startArea}
              state={annotations}
              onPick={(kind) => {
                tracks.pause();
                navigation.setPicking(null);
                annotations.setPicking(kind);
                map.current?.stop();
                setPanel(null);
              }}
              onLocate={(coordinates) => {
                map.current?.focusPoint(coordinates);
                setPanel(null);
              }}
            />
          )}
          {panel === 'favorites' && (
            <CollectionsPanel
              guideShelf={{guides:library.guides,onShare:setGuideShare,onScan:()=>setRouteQr(''),initial:library.initial,error:library.error,
                onLocate:locateGuide,onOpenPin:openGuidePin,onUpdate:library.onUpdate}}
              initialTerrainModelId={initialTerrainModelId}
              terrainModelSources={terrainModelSources}
              initialFolderName={photoCollectionOpen ? '照片' : undefined}
              recording={recorder.record}
              onCacheRoutes={keys => {
                const routeIds = keys.map(key => key.startsWith('track:') ? key.slice(6) : key.startsWith('route:') ? `favorite:${key.slice(6)}` : '').filter(id => cacheRoutes.some(route => route.id === id));
                if (!routeIds.length) return;
                preserveFavoritesFocus();
                setRouteCacheTarget({ routeIds, batch: true, tab: 'setup' });
                setPanel('cache');
              }}
              cacheCount={offline.packages.filter(trip => trip.provider === 'imported').length}
              cachePackages={offline.packages.filter(trip => trip.provider === 'imported')}
              onCachePackage={id => {
                preserveFavoritesFocus();
                const trip = offline.packages.find(item => item.id === id);
                if (trip) previewCacheTrip(trip);
                setRouteCacheTarget({ tab: 'packages', focusTripId: id });
                setPanel('cache');
              }}
              onCacheRoute={key => {
                const routeId = key.startsWith('track:') ? key.slice(6) : key.startsWith('route:') ? `favorite:${key.slice(6)}` : '';
                if (!cacheRoutes.some(route => route.id === routeId)) return;
                preserveFavoritesFocus();
                setRouteCacheTarget({ routeId, tab: 'setup' });
                setPanel('cache');
              }}
              onCacheFolder={() => {
                preserveFavoritesFocus();
                setRouteCacheTarget({ tab: 'packages' });
                setPanel('cache');
              }}
              onImportedData={data => {
                follow.pause(); position.free();
                const track = data.tracks[0];
                if (track) {
                  tracks.pause(); tracks.select(track.id); tracks.setVisible(true);
                  setActiveTrackNode(null); annotations.select(null); areas.select(null);
                  map.current?.fitRoute(track.segments.flat());
                  setPanel(null);
                } else {
                  const points = data.favorites[0]?.route.coordinates ?? [...data.annotations.map(a=>a.coordinates), ...(data.areas??[]).flatMap(a=>a.boundary)];
                  if (points.length) map.current?.fitRoute(points);
                  setPanel('favorites');
                }
                setMapStatus(`已导入 ${data.tracks.length} 条轨迹、${data.annotations.length} 个标记、${data.areas?.length??0} 个区域；可在收藏查看`);
              }}
              mapCenter={map.current?.centerCoordinate() ?? mapCenter ?? INITIAL_VIEW.center}
              onLocate={(entry) => {
                preserveFavoritesFocus();
                map.current?.highlightCollection?.(collectionHighlightData(entry));
                position.free();
                follow.pause();
                const locatePlan = collectionLocatePlan(entry);
                if (entry.kind === 'route' && navigation.restore(entry.route)) {
                  tracks.select(null);
                  annotations.select(null);
                  areas.select(null);
                  setTrackLinePoint(null);
                  map.current?.fitCollection(collectionPreviewPoints(entry));
                  return;
                }
                if (entry.kind === 'track') tracks.select(entry.track.id);
                if (locatePlan.kind === 'point') map.current?.focusPoint(locatePlan.coordinate);
                else map.current?.fitCollection(locatePlan.coordinates);
              }}
              onRecenter={recenterCatalogEntry}
              onClose={() => {
                if (boxSelecting) {
                  setBoxSelecting(false);
                  setCollectionSelectedKeys([]);
                  setCollectionOutputKey(null);
                  setBoxSelectionAction(null);
                }
                setPanel(null);
              }}
              onReselect={keys => { setPanel(null); setCollectionSelectedKeys(keys); setBoxSelecting(true); setBoxSelectionResumeToken(token => token + 1); }}
              initialOutputKey={collectionOutputKey}
              initialSelectedKeys={collectionSelectedKeys}
              initialSelectionAction={boxSelectionAction}
              onSelectionActionHandled={() => setBoxSelectionAction(null)}
              photos={photos.items}
              areas={areas.items}
              measurements={measurement.saved.items}
              onMeasurement={(id) => {
                const item = measurement.saved.items.find((m) => m.id === id);
                if (!item) return;
                preserveFavoritesFocus();
                tracks.finish();
                tracks.select(null);
                annotations.select(null);
                navigation.setPicking(null);
                setPanel(null);
                setProfileOpen(false);
                setSectionEditing(false);
                position.free();
                measurement.load(item);
                map.current?.fitRoute(item.points.map((p) => p.coordinates));
              }}
              onArea={(id) => {
                const a = areas.items.find((a) => a.id === id);
                if (a) {
                  preserveFavoritesFocus();
                  areas.select(id);
                  annotations.select(null);
                  tracks.select(null);
                  map.current?.fitRoute(a.boundary);
                  setAreaEditing(true);
                  setPanel(null);
                }
              }}
              annotations={annotations.items}
              sections={sections.items}
              onAnnotation={(id) => {
                const item = annotations.items.find((a) => a.id === id);
                if (!item) return;
                preserveFavoritesFocus();
                annotations.select(id);
                tracks.select(null);
                setProfileOpen(false);
                map.current?.focusPoint(
                  item.coordinates,
                );
                setPanel('annotations');
              }}
              onSection={(id) => {
                preserveFavoritesFocus();
                setPanel(null);
                openSection(id);
              }}
              onShareRoute={(favorite) =>
                openRouteShareDialog(sharePlanned(favorite.route, favorite.name))
              }
              onShareTrack={shareTrackById}
              favorites={favorites}
              tracks={{
                ...tracks,
                remove: (id) => {
                  const removed = tracks.remove(id);
                  if (removed) {
                    clearRouteIssue();
                    clearRouteGap();
                    setSavedNavigationError('');
                  }
                  return removed;
                },
                showTrack: (id, show = true) => {
                  const updated = tracks.showTrack(id, show);
                  if (updated && !show) {
                    clearRouteIssue();
                    clearRouteGap();
                    setSavedNavigationError('');
                  }
                  return updated;
                },
              }}
              onNavigateRoute={navigateFavorite}
              onNavigateTrack={navigateTrack}
              navigationError={savedNavigationError}
              onRoute={(favorite) => {
                preserveFavoritesFocus();
                if (!navigation.restore(favorite)) return;
                map.current?.fitRoute(favorite.route.coordinates);
                setPanel('route');
              }}
              onTrack={(id) => {
                preserveFavoritesFocus();
                openRoute(id);
                const track = tracks.saved.find((t) => t.id === id);
                if (track) map.current?.fitRoute(track.segments.flat());
              }}
            />
          )}
          {panel === 'track' && (
            <TrackPanel
              onOpen={openRoute}
              photos={photos.items}
              onPhoto={(id) => {
                const p = photos.items.find((p) => p.id === id);
                if (!p) return;
                setPhotoGroup([id]);
                photos.setSelected(id);
                map.current?.focusPoint(p.coordinates, view.zoom);
                setPanel(null);
              }}
              onAddPhotos={(id) => {
                tracks.select(id);
                setOutdoorPhotos(true);
                setPanel('outdoor');
              }}
              onShare={shareTrackById}
              tracks={{
                ...tracks,
                remove: (id) => {
                  const removed = tracks.remove(id);
                  if (removed) {
                    clearRouteIssue();
                    clearRouteGap();
                    setSavedNavigationError('');
                  }
                  return removed;
                },
                showTrack: (id, show = true) => {
                  const updated = tracks.showTrack(id, show);
                  if (updated && !show) {
                    clearRouteIssue();
                    clearRouteGap();
                    setSavedNavigationError('');
                  }
                  return updated;
                },
              }}
              onNavigate={navigateTrack}
              navigationError={savedNavigationError}
              onEditNodes={(id) => {
                const track = tracks.saved.find((t) => t.id === id);
                if (track) beginRouteEdit(track);
              }}
              onDraw={(endpoint) => {
                map.current?.stop();
                setSectionEditing(false);
                setProfileOpen(false);
                setPlanePreview(null);
                navigation.setPicking(null);
                annotations.select(null);
                setPanel(null);
                if (endpoint) map.current?.focusPoint(endpoint);
              }}
              onShow={(points) => {
                map.current?.fitRoute(points);
                setPanel(null);
              }}
            />
          )}
          {panel === 'route' && (
            <RoutePanel
              detailsCovered={Boolean(shareTarget)}
              onCache={() => {
                setRouteCacheTarget({ routeId: 'planned', tab: 'setup', returnPanel: 'route' });
                setPanel('cache');
              }}
              quickRouteControls={<RouteStyleQuickControls style={navigation.route?.style} onChange={style => {
                if (navigation.route && favorites.updateStyle(navigation.route, style)) navigation.setRouteStyle(style);
              }} />}
              importInHeader
              onImport={openRouteImportDialog}
              onEditPoints={editPlannedPoints}
              onCancel={stopNavigation}
              onShare={(keepOverview) => {
                if (navigation.route)
                  openRouteShareDialog(sharePlanned(navigation.route), keepOverview);
              }}
              navigation={navigation}
              previewMode={routePreviewMode}
              onPreview={() => showRoutePreview(true)}
              onPreviewTopDown={() => showRoutePreview(routePreviewMode !== 'forward')}
              onExitPreview={() => endRoutePreview()}
              onRouteApplied={searchNavigationDraft.onRouteApplied(guidance.active, onRouteApplied)}
              onStartNavigation={() => {
                searchNavigationDraft.clear();
                beginGuidance();
              }}
              navigating={guidance.active}
              guidanceError={guidance.error}
              near={mapCenter ?? [point.lng, point.lat]}
              onSave={() => {
                if (navigation.start && navigation.end && navigation.route)
                  favorites.save(
                    navigation.start,
                    navigation.end,
                    navigation.route,
                  );
              }}
              saveMessage={
                favorites.messageRoute === navigation.route?.createdAt
                  ? favorites.message
                  : ''
              }
              locating={position.locating}
              waitingForPosition={quickSearchNavigation.waitingForPosition}
              planningPositionStatus={quickSearchNavigation.appliedPositionMessage || (quickSearchNavigation.waitingForPosition
                ? quickSearchNavigation.positionMessage
                : routePositionStatus && (routePositionStatus.forced || navigation.start === routePositionStatus.place)
                  ? routePositionStatus.message
                  : '')}
              planningPositionNonce={routePositionNonce}
              onCurrentPosition={(slot: Endpoint = 'start') => {
                const slotName = slot === 'end' ? '终点' : typeof slot === 'number' && slot > 0 ? '途经点' : '起点';
                const selectTarget = (fix: PositionFix) => {
                  if (!fix || !coordinate(fix.coordinates)) {
                    setRoutePositionNonce((n) => n + 1);
                    setRoutePositionStatus({
                      message: `尚无可用位置坐标，无法设为${slotName}；请等待定位或点右侧「选点」`,
                      place: navigation.start,
                      forced: true,
                    });
                    return;
                  }
                  const estimatedByIp = fix.provider === 'ip';
                  const place = {
                    name: planningFix(fix) ? '当前位置' : estimatedByIp ? '当前位置（IP估算）' : '当前位置（估算）',
                    coordinates: fix.coordinates,
                  };
                  setRoutePositionStatus(
                    reliableGpsFix(fix)
                      ? null
                      : {
                          message: estimatedByIp
                            ? '已使用 IP 估算位置（精度较低，可点右侧「选点」微调）'
                            : estimatedPlanningPosition(fix),
                          place,
                        },
                  );
                  navigation.place(slot, place);
                  map.current?.focusPoint(fix.coordinates);
                };
                if (position.fix && coordinate(position.fix.coordinates)) selectTarget(position.fix);
                else {
                  setRoutePositionNonce((n) => n + 1);
                  setRoutePositionStatus({
                    message: position.locationError || `尚无可用位置坐标，无法直接设为${slotName}；正在尝试获取定位，也可点右侧「选点」`,
                    place: navigation.start,
                    forced: true,
                  });
                  position.locate(selectTarget);
                }
              }}
              onPick={(slot) => {
                annotations.setPicking(null);
                navigation.setPicking(slot);
                setPanel('route');
              }}
              onPlace={(place) => requestAnimationFrame(() => map.current?.focusPoint(place.coordinates))}
              onShow={(route) => {
                endRoutePreview(false);
                map.current?.fitCollection(route.coordinates, { top: 100, right: 64, bottom: 230, left: 24 });
                setPanel('route');
              }}
            />
          )}
          {panel === 'about' && (
            <Suspense fallback={null}>
              {appearanceOpen
                ? <AppearanceSettings />
                : <AboutPanel onAppearance={() => setAppearanceOpen(true)} />}
            </Suspense>
          )}
        </ControlDock>
        {sectionSaveError && (
          <p className="section-save-error glass" role="alert">
            {sectionSaveError}
          </p>
        )}
        {operationSwitchError && (
          <p className="section-save-error glass" role="alert">
            {operationSwitchError}
          </p>
        )}
        {sectionListOpen && (
          <SectionList
            state={sections}
            onCreate={createSection}
            onSelect={openSection}
            onClose={() => setSectionListOpen(false)}
          />
        )}
        {section.enabled &&
          sectionEditing &&
          profileOpen &&
          panel === null &&
          !selectedAnnotation && (
            <SectionProfile
              key={sections.selectedId}
              name={
                sections.items.find((s) => s.id === sections.selectedId)?.name
              }
              data={profileData}
              settings={section}
              onCursor={setSectionCursor}
              onChange={changeSection}
              onRestore={(value) => {
                if (!sections.restore(value)) return;
                setSectionHistory([]);
                setPlanePreview(null);
                focusSection(value);
              }}
              onClose={() => setProfileOpen(false)}
              onHide={() => {
                setSection((s) => ({ ...s, enabled: false }));
                setPlanePreview(null);
                setProfileOpen(false);
                setSectionEditing(false);
              }}
              onDelete={() => {
                setSection(EMPTY_SECTION);
                setPlanePreview(null);
                setProfileOpen(false);
                setSectionEditing(false);
                setSectionHistory([]);
                setProfileData(null);
              }}
              onRetry={() => map.current?.refreshSection()}
            />
          )}
        {!tracks.editing &&
          !annotations.picking &&
          navigation.picking === null &&
          !selectedPhoto &&
          !featureMove &&
          (panel === null ||
            (panel === 'annotations' &&
              annotations.edit &&
              annotationTab === 'position')) &&
          (selectedAnnotation &&
          selectedPose &&
          annotationPositionEditing ? (
            <ObjectGizmo
              key={`annotation-gizmo:${selectedAnnotation.id}`}
              name={selectedAnnotation.name || '标记'}
              kind={selectedAnnotation.kind}
              pose={selectedPose}
              pinGroundElevation={(coordinates) => {
                const ground = map.current?.groundElevation(coordinates);
                return ground == null ? null : ground * layers.exaggeration;
              }}
              hideToolbar={panel === 'annotations'}
              watchProjection={watchObjectProjection}
              onLocate={() =>
                map.current?.focusPoint(
                  selectedAnnotation.coordinates,
                )
              }
              error={annotations.error}
              canUndo={annotations.moveUndoId === selectedAnnotation.id}
              onBegin={() => {
                map.current?.stop();
                position.free();
                follow.pause();
                // Keep the numeric editor; it hides only during the map gesture.
              }}
              onPreview={(pose) =>
                setAnnotationPreview(
                  pose ? applyAnnotationPose(selectedAnnotation, pose) : null,
                )
              }
              onCommit={(pose) => {
                annotations.transform(
                  applyAnnotationPose(selectedAnnotation, pose),
                );
              }}
              onUndo={annotations.undoMove}
              onDetails={() => setPanel('annotations')}
              onClose={() => { setAdjustingPinId(null); setPanel('annotations'); }}
              showPositionReadout
            />
          ) : section.enabled &&
            !section.survey &&
            sectionEditing &&
            section.plane &&
            panel === null ? (
            <ObjectGizmo
              key={`section-${sections.selectedId}`}
              name={
                sections.items.find((s) => s.id === sections.selectedId)
                  ?.name ?? '矩形剖面'
              }
              kind="plane"
              pose={planePose(section)}
              watchProjection={watchObjectProjection}
              canUndo={sectionHistory.length > 0}
              onLocate={() => focusSection(section)}
              onBegin={() => {
                map.current?.stop();
                position.free();
                follow.pause();
                setProfileOpen(false);
              }}
              onPreview={(pose) =>
                setPlanePreview(
                  pose ? applyPlanePose(sectionDraft, pose) : null,
                )
              }
              onCommit={(pose) =>
                changeSection(applyPlanePose(sectionDraft, pose))
              }
              onUndo={() => {
                const prior = sectionHistory.at(-1);
                if (prior) {
                  setSection(prior);
                  setSectionHistory((h) => h.slice(0, -1));
                }
              }}
              onDetails={() => setProfileOpen((open) => !open)}
              onClose={() => {
                setSectionEditing(false);
                setPlanePreview(null);
                setProfileOpen(false);
              }}
            />
          ) : null)}
        <IncomingPlacePrompt onAutoSave={place => {
          if (!annotations.savePlace(place)) return false;
          setPanel(null);
          follow.pause();
          position.free();
          navigation.setPicking(null);
          annotations.setPicking(null);
          setQuickAdd(null);
          map.current?.focusPoint(place.coordinates, 14);
          return true;
        }} onSave={place => {
          if (!annotations.savePlace(place)) return false;
          setPanel(null);
          map.current?.focusPoint(place.coordinates, view.zoom);
          return true;
        }} saveError={annotations.error} onNavigate={(place) => {
          if (!switchFromSection() || !annotations.savePlace(place)) return false;
          endRoutePreview(false);
          searchNavigationDraft.begin(guidance.active);
          follow.pause();
          position.free();
          navigation.setPicking(null);
          annotations.setPicking(null);
          setQuickAdd(null);
          if (!quickSearchNavigation.begin(place)) navigation.place('end', place);
          setPanel('route');
          requestAnimationFrame(() => map.current?.focusPoint(place.coordinates, map.current?.cameraSnapshot()?.zoom ?? view.zoom));
          return true;
        }} />
        <Suspense fallback={null}>
        {guideShare && <Suspense fallback={null}><GuideShare guide={guideShare} onClose={()=>setGuideShare(null)}/></Suspense>}
        {placeShareTarget && <PlaceShare place={placeShareTarget.place} onClose={() => setPlaceShareTarget(null)} onExport={placeShareTarget.markerId ? () => { setCollectionOutputKey(`annotation:${placeShareTarget.markerId}`); setPlaceShareTarget(null); setPanel('favorites'); } : undefined} />}
        {shareTarget && (
          <RouteShare
            data={shareTarget}
            photos={photos.items}
            onClose={() => setShareTarget(null)}
          />
        )}
        {(routeImportOpen || incomingRoute.incoming) && <RouteImportDialog
          files={incomingRoute.incoming?.files}
          error={incomingRoute.incoming?.error}
          status={incomingRoute.incoming?.status}
          onClose={() => { setRouteImportOpen(false); incomingRoute.dismiss(); }}
          onImported={data => {
            setRouteImportOpen(false); incomingRoute.dismiss();
            follow.pause(); position.free();
            const track = data.tracks[0];
            if (track) {
              tracks.pause(); tracks.select(track.id); tracks.setVisible(true);
              setActiveTrackNode(null); annotations.select(null); areas.select(null);
              map.current?.fitRoute(track.segments.flat());
              setPanel(null);
            } else {
              const points = data.favorites[0]?.route.coordinates ?? [...data.annotations.map(a=>a.coordinates), ...(data.areas??[]).flatMap(a=>a.boundary)];
              if (points.length) map.current?.fitRoute(points);
              setPanel('favorites');
            }
            setMapStatus(`已导入 ${data.tracks.length} 条轨迹、${data.annotations.length} 个标记、${data.areas?.length??0} 个区域；可在收藏查看`);
          }} />}
        {routeQr !== null && (
          <RouteQrReader
            initial={routeQr}
            guides={library.guides}
            onGuideLoaded={(guide) => {
              setRouteQr(null);
              openGuide({id:guide.id});
              const {pins, lines, areas} = guide.preview;
              if(pins.some(p=>p.visible) || lines.some(l=>!l.hidden) || areas?.some(a=>a.visible))
                locateGuide(guide, undefined, true);
            }}
            onClose={() => setRouteQr(null)}
            onLoaded={(track) => {
              setRouteQr(null);
              tracks.pause();
              tracks.select(track.id);
              tracks.setVisible(true);
              setActiveTrackNode(null);
              annotations.select(null);
              areas.select(null);
              map.current?.fitRoute(track.segments.flat());
              setPanel('track');
            }}
          />
        )}
        </Suspense>
        {skyJourney && <Suspense fallback={<div className="journey-viewer" role="status">正在打开行程模拟…</div>}>
          {mapSources.ready ? <JourneyViewer journey={skyJourney} sourceChoices={journeyChoices} onClose={()=>setSkyJourney(null)}/>
            : <div className="journey-viewer" role="status">正在读取当前图源…</div>}
        </Suspense>}
        {skyOrigin && <Suspense fallback={<div className="sky-viewer" role="status">正在打开日月观景…</div>}>
          <SkyViewer mapPoint={skyOrigin.coordinates} markerName={skyOrigin.markerName} fix={skyOrigin.markerName ? null : position.fix} locate={() => {
            if (!position.watching) skyStartedLocation.current = true;
            position.locate();
          }} onClose={() => {
            setSkyOrigin(null);
            if (skyOrigin.markerName) return;
            if (skyStartedLocation.current) { position.stopLocation(); skyStartedLocation.current = false; }
            setPanel('tools');
          }}/>
        </Suspense>}
      </main>
      </CurrentMapContext.Provider>
      </OpenMarkerSky.Provider>
    </TextSuggestions.Provider>
  );
}
