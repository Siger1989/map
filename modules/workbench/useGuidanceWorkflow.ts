import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { useGuidance } from '../guidance/useGuidance';
import type { usePosition } from '../position/usePosition';
import type { useFollowPosition } from '../position/useFollowPosition';
import type { useRecording } from '../outdoor/useRecording';
import type { useNavigation } from '../navigation/useNavigation';
import type { useManualTracks } from '../tracks/useManualTracks';
import type { MapHandle } from '../map/TerrainMap';
import { validFavorite, type RouteFavorite } from '../navigation/favorites';
import { RouteDisconnectedError, RouteEndpointRequiredError, trackNavigation } from '../guidance/savedRoute';
import type { RouteGap } from '../tracks/routeInfo';
import { planningFix } from '../position/planningFix';
import type { PositionFix } from '../position/types';
import type { Coordinate } from '../navigation/types';
import { resolveTrackConnections } from '../guidance/trackConnections';
import { planRoute } from '../navigation/provider';

export type RouteDiagnosticTrack = {
  id: string;
  visible?: boolean;
  hidden?: boolean;
  updatedAt?: number;
  segments?: readonly (readonly Coordinate[])[];
  routeTerminals?: unknown;
};

export type RouteIssueState = {
  trackId: string | null;
  target: Coordinate;
  kind: 'fork' | 'candidate';
};

export type RouteGapState = {
  trackId: string | null;
  gap: RouteGap;
};

type DiagnosticSnapshot = {
  trackId: string;
  settled: boolean;
  updatedAt?: number;
  segments: unknown;
  routeTerminals: unknown;
  signature: string;
};

/** Returns true when a diagnostic bound to trackId should be cleared because the track is missing or hidden. */
export function shouldClearRouteDiagnostic(
  trackId: string | null | undefined,
  tracks: readonly { id: string; visible?: boolean; hidden?: boolean }[],
): boolean {
  if (!trackId) return false;
  const track = tracks.find((item) => item.id === trackId);
  if (!track) return true;
  return track.visible === false || track.hidden === true;
}

function trackDiagnosticSignature(track: RouteDiagnosticTrack): string {
  return JSON.stringify([
    track.updatedAt ?? null,
    track.segments ?? null,
    track.routeTerminals ?? null,
  ]);
}

/** Navigation workflow owns its UI session and location lifecycle; other tools close through one callback. */
export function useGuidanceWorkflow({
  guidance,
  position,
  follow,
  recorder,
  navigation,
  tracks,
  map,
  activeAlternative,
  onOpenRoute,
  onOpenRouteCard,
  onActivateUi,
  onInvalidRoute,
  initialFix,
  recordingEnabled = true,
}: {
  guidance: ReturnType<typeof useGuidance>;
  position: Pick<
    ReturnType<typeof usePosition>,
    'watching' | 'stopLocation' | 'free' | 'mode' | 'changeMode' | 'locate'
  >;
  follow: Pick<ReturnType<typeof useFollowPosition>, 'pause' | 'resume'>;
  recorder: Pick<
    ReturnType<typeof useRecording>,
    'record' | 'command' | 'sampling'
  >;
  navigation: Pick<
    ReturnType<typeof useNavigation>,
    'route' | 'start' | 'end' | 'restore' | 'adoptRoute'
  >;
  tracks: Pick<ReturnType<typeof useManualTracks>, 'saved' | 'selectedId'> & {
    tracks?: readonly RouteDiagnosticTrack[];
  };
  map: RefObject<MapHandle | null>;
  activeAlternative: string;
  onOpenRoute: (id: string) => void;
  onOpenRouteCard?: () => void;
  onActivateUi: () => void;
  onInvalidRoute: () => void;
  /** Last real fix known by the page; absent/stale fixes never become a user origin. */
  initialFix?: PositionFix | null;
  /** Whether starting navigation may start a new recording on this platform. */
  recordingEnabled?: boolean;
}) {
  const guidanceOwnsLocation = useRef(false),
    guidanceFocused = useRef(false);
  const trackList: readonly RouteDiagnosticTrack[] = tracks.tracks ?? tracks.saved;
  const [savedNavigationError, setSavedNavigationErrorState] = useState('');
  const [savedNavigationGap, setSavedNavigationGap] = useState<RouteGap | null>(null);
  const [routeIssue, setRouteIssue] = useState<RouteIssueState | null>(null);
  const [routeGap, setRouteGap] = useState<RouteGapState | null>(null);
  const diagnosticRef = useRef<DiagnosticSnapshot | null>(null);

  const recordDiagnosticTrack = useCallback(
    (trackId: string | null | undefined) => {
      if (!trackId) {
        diagnosticRef.current = null;
        return;
      }
      const track = trackList.find((item) => item.id === trackId);
      diagnosticRef.current = track
        ? {
            trackId,
            settled: true,
            updatedAt: track.updatedAt,
            segments: track.segments,
            routeTerminals: track.routeTerminals,
            signature: trackDiagnosticSignature(track),
          }
        : {
            trackId,
            settled: false,
            updatedAt: undefined,
            segments: undefined,
            routeTerminals: undefined,
            signature: '',
          };
    },
    [trackList],
  );

  const clearRouteIssue = useCallback(() => {
    setRouteIssue((prev) => (prev === null ? prev : null));
    map.current?.clearRouteIssue();
  }, [map]);

  const clearRouteGap = useCallback(() => {
    setRouteGap((prev) => (prev === null ? prev : null));
    setSavedNavigationGap((prev) => (prev === null ? prev : null));
    map.current?.clearRouteGap();
  }, [map]);

  const focusRouteIssue = useCallback(
    (point: Coordinate, kind: 'fork' | 'candidate', trackId?: string | null) => {
      const targetTrackId = trackId === undefined ? tracks.selectedId : trackId;
      recordDiagnosticTrack(targetTrackId);
      setRouteGap(null);
      setRouteIssue({ trackId: targetTrackId ?? null, target: point, kind });
      map.current?.focusRouteIssue(point, kind);
    },
    [map, recordDiagnosticTrack, tracks.selectedId],
  );

  const focusRouteGap = useCallback(
    (gap: RouteGap, trackId?: string | null) => {
      const targetTrackId = trackId === undefined ? tracks.selectedId : trackId;
      recordDiagnosticTrack(targetTrackId);
      setRouteIssue(null);
      setRouteGap({ trackId: targetTrackId ?? null, gap });
      map.current?.focusRouteGap(gap);
    },
    [map, recordDiagnosticTrack, tracks.selectedId],
  );

  const setSavedNavigationError = useCallback(
    (error: string, trackId?: string | null) => {
      setSavedNavigationErrorState(error);
      setSavedNavigationGap(null);
      setRouteGap(null);
      if (!error) {
        diagnosticRef.current = null;
        return;
      }
      const targetTrackId = trackId === undefined ? tracks.selectedId : trackId;
      recordDiagnosticTrack(targetTrackId);
    },
    [recordDiagnosticTrack, tracks.selectedId],
  );

  const setDisconnectedNavigationError = useCallback(
    (error: RouteDisconnectedError, trackId?: string | null) => {
      const targetTrackId = trackId === undefined ? tracks.selectedId : trackId;
      recordDiagnosticTrack(targetTrackId);
      setRouteIssue(null);
      setSavedNavigationErrorState(error.message);
      setSavedNavigationGap(error.gap);
      setRouteGap(error.gap ? { trackId: targetTrackId ?? null, gap: error.gap } : null);
    },
    [recordDiagnosticTrack, tracks.selectedId],
  );

  useEffect(() => {
    const diag = diagnosticRef.current;
    const trackedId =
      routeIssue?.trackId ??
      routeGap?.trackId ??
      diag?.trackId ??
      null;
    if (!trackedId) return;

    if (diag && !diag.settled && diag.trackId === trackedId) {
      const newlyCommitted = trackList.find((item) => item.id === trackedId);
      if (newlyCommitted) {
        diagnosticRef.current = {
          trackId: trackedId,
          settled: true,
          updatedAt: newlyCommitted.updatedAt,
          segments: newlyCommitted.segments,
          routeTerminals: newlyCommitted.routeTerminals,
          signature: trackDiagnosticSignature(newlyCommitted),
        };
      } else {
        return;
      }
    }

    let stale = shouldClearRouteDiagnostic(trackedId, trackList);
    const settledDiag = diagnosticRef.current;
    if (!stale && settledDiag && settledDiag.settled && settledDiag.trackId === trackedId) {
      const current = trackList.find((item) => item.id === trackedId);
      if (
        current &&
        (current.updatedAt !== settledDiag.updatedAt ||
          current.segments !== settledDiag.segments ||
          current.routeTerminals !== settledDiag.routeTerminals) &&
        trackDiagnosticSignature(current) !== settledDiag.signature
      ) {
        stale = true;
      }
    }
    if (!stale) return;

    diagnosticRef.current = null;
    setRouteIssue((prev) => (prev === null ? prev : null));
    setRouteGap((prev) => (prev === null ? prev : null));
    setSavedNavigationGap((prev) => (prev === null ? prev : null));
    setSavedNavigationErrorState((prev) => (prev === '' ? prev : ''));
    map.current?.clearRouteIssue();
    map.current?.clearRouteGap();
  }, [trackList, routeIssue, routeGap, savedNavigationGap, map]);

  const [navigationTarget, setNavigationTarget] =
    useState<RouteFavorite | null>(null);
  useEffect(() => {
    if (!guidance.active && guidanceOwnsLocation.current) {
      guidanceOwnsLocation.current = false;
      position.stopLocation();
      if (recorder.record.phase !== 'recording') follow.pause();
    }
    const s = guidance.session;
    if (s?.last && !s.quality && !guidanceFocused.current) {
      guidanceFocused.current = true;
      map.current?.focusCenter(s.last.coordinates);
      follow.resume();
    }
  }, [
    guidance.active,
    guidance.session?.last?.timestamp,
    guidance.session?.quality,
  ]);
  const activateGuidance = (route = navigation.route) => {
    if (!guidance.start(route)) {
      onInvalidRoute();
      return;
    }
    if (
      recordingEnabled &&
      recorder.sampling.policy.recordOnNavigation === true &&
      recorder.record.phase === 'idle'
    )
      recorder.command('start');
    guidanceOwnsLocation.current =
      guidanceOwnsLocation.current || !position.watching;
    guidanceFocused.current = false;
    const cameraTarget = planningFix(initialFix ?? null) && initialFix
      ? initialFix.coordinates
      : route?.coordinates[0];
    if (cameraTarget) map.current?.focusCenter(cameraTarget);
    onActivateUi();
    position.free();
    map.current?.previewRoute(null);
    clearRouteGap();
    clearRouteIssue();
    if (position.mode === 'network') position.changeMode('auto');
    else position.locate();
  };
  const startRequest = useRef<AbortController | null>(null);
  useEffect(() => () => startRequest.current?.abort(), []);
  const startGuidance = () => {
    const route = navigation.route;
    if (!route || !navigation.start || !navigation.end) {
      onInvalidRoute();
      return;
    }
    setSavedNavigationError('');
    if (route.geometryKind !== 'track') {
      activateGuidance(route);
      return;
    }
    startRequest.current?.abort();
    const abort = new AbortController();
    startRequest.current = abort;
    void resolveTrackConnections(route, planRoute, abort.signal)
      .then((resolved) => {
        if (abort.signal.aborted || startRequest.current !== abort) return;
        navigation.adoptRoute(resolved);
        activateGuidance(resolved);
      })
      .catch((error) => {
        if (!abort.signal.aborted && startRequest.current === abort)
          setSavedNavigationError(error instanceof Error ? error.message : '轨迹接入路线计算失败，请重试。', null);
      })
      .finally(() => {
        if (startRequest.current === abort) startRequest.current = null;
      });
  };
  const navigateFavorite = (favorite: RouteFavorite) => {
    setSavedNavigationError('');
    if (!validFavorite(favorite)) {
      setSavedNavigationError('收藏路线数据无效，无法导航。', null);
      return;
    }
    if (!navigation.restore(favorite)) return;
    setNavigationTarget(null);
    onActivateUi();
    onOpenRouteCard?.();
  };
  const beginFavorite = (favorite: RouteFavorite) => {
    navigateFavorite(favorite);
  };
  const onRouteApplied = (route: NonNullable<ReturnType<typeof useNavigation>['route']>) => {
    if (guidance.active) guidance.replaceRoute(route);
  };
  const navigateTrack = (id: string, reversed = false) => {
    clearRouteGap();
    clearRouteIssue();
    setSavedNavigationError('');
    try {
      const track = trackList.find((item) => item.id === id);
      if (!track) throw new Error('轨迹已不存在，请重新选择。');
      if (tracks.selectedId !== id) onOpenRoute(id);
      navigateFavorite(
        trackNavigation(
          track as Parameters<typeof trackNavigation>[0],
          Date.now(),
          (track as { navigationMode?: 'auto' | 'bicycle' | 'pedestrian' | 'motorcycle' }).navigationMode ?? 'pedestrian',
          trackList as Parameters<typeof trackNavigation>[3],
          activeAlternative,
          reversed,
          true,
        ),
      );
    } catch (error) {
      if (error instanceof RouteDisconnectedError) {
        setDisconnectedNavigationError(error, id);
        return;
      }
      if (error instanceof RouteEndpointRequiredError) {
        focusRouteIssue(error.target, error.targetKind, id);
        setSavedNavigationError(
          error.targetKind === 'fork'
            ? '已定位一处分叉点。请在线路编辑中选择目标终点并设为终点。'
            : '路线终点未指定，已定位末端候选节点。请进入线路编辑，点选节点并设为终点。',
          id,
        );
        return;
      }
      const hasTrack = trackList.some((item) => item.id === id);
      setSavedNavigationError(
        error instanceof Error ? error.message : '无法开始轨迹导航。',
        hasTrack ? id : null,
      );
    }
  };

  return {
    routeIssue,
    routeGap,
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
    beginFavorite,
    navigateFavorite,
    navigateTrack,
    onRouteApplied,
  };
}
