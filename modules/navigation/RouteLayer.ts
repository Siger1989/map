import type { Map } from 'maplibre-gl';
import { syncOverlayData } from '../map/overlayData.ts';
import { routeLineOpacityExpression, routeLineWidthExpression } from '../map/zoomLineWidth.ts';
import { createNavigationCueChevronImage } from '../guidance/navigationCueImage.ts';
import { metresBetween, type Coordinate, type RouteOverlay } from './types.ts';
import { createRouteFeatures } from './routeFeatures.ts';
import type { ScreenPoint } from '../tracks/drawing';

/** Draped GeoJSON route and endpoints, independent of roads/terrain providers. */
export class RouteLayer {
  private map: Map;
  private hasRoute = false;
  private state: RouteOverlay | null = null;
  private navigationPosition: Coordinate | null = null;
  private startHidden = false;
  constructor(map: Map) { this.map = map; }
  /** Omit the redundant start badge only while it overlaps the navigator. */
  setNavigationPosition(position: Coordinate | null) {
    this.navigationPosition = position;
    if (this.state && this.shouldHideStart(this.state) !== this.startHidden) this.sync(this.state);
  }
  private shouldHideStart(state: RouteOverlay) {
    return !!state.start && (
      (!!this.navigationPosition && metresBetween(state.start.coordinates, this.navigationPosition) < 40) ||
      (state.navigationClose === true && (state.navigationProgress ?? 0) < 40)
    );
  }
  pick(point: ScreenPoint): boolean {
    if (!this.hasRoute) return false;
    const layers = ['route-path', 'route-access', 'route-points'].filter((id) => this.map.getLayer(id));
    if (!layers.length) return false;
    return this.map.queryRenderedFeatures(
      [[point.x - 12, point.y - 12], [point.x + 12, point.y + 12]],
      { layers },
    ).length > 0;
  }
  sync(state: RouteOverlay) {
    this.state = state;
    this.startHidden = this.shouldHideStart(state);
    const m = this.map;
    this.hasRoute = Boolean(state.route);
    if (!m.getSource('planned-route'))
      m.addSource('planned-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        attribution:
          'Routes: <a href="https://valhalla.openstreetmap.de/" target="_blank">FOSSGIS / Valhalla</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
      });
    if (!m.getLayer('route-glow')) {
      m.addLayer({
        id: 'route-glow',
        type: 'line',
        source: 'planned-route',
        filter: [
          'all',
          ['==', '$type', 'LineString'],
          ['!=', 'kind', 'access'],
          ['!=', ['get', 'navigationState'], 'traveled'],
        ],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'navigationState'], 'future'], '#f5b83d',
            ['coalesce', ['get', 'color'], ['get', 'routeColor'], '#f3b63a'],
          ],
          'line-width': routeLineWidthExpression(['+', ['coalesce', ['get', 'routeWidth'], 4], 14]),
          'line-blur': 14,
          'line-opacity': routeLineOpacityExpression([
            '*',
            ['coalesce', ['get', 'opacity'], 1],
            ['case', ['==', ['get', 'navigationState'], 'future'], 0.48, 0.24],
          ]),
        },
      });
    }
    if (!m.getLayer('route-outline')) {
      m.addLayer({
        id: 'route-outline',
        type: 'line',
        source: 'planned-route',
        filter: [
          'all',
          ['==', '$type', 'LineString'],
          ['!=', 'kind', 'access'],
        ],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['case', ['==', ['get', 'navigationState'], 'traveled'], '#2c353a', ['==', ['get', 'navigationClose'], true], 'rgba(245, 184, 61, 0.46)', '#08161f'],
          'line-width': routeLineWidthExpression(['+', ['coalesce', ['get', 'routeWidth'], 4], 4]),
          'line-opacity': routeLineOpacityExpression(['coalesce', ['get', 'opacity'], 1]),
        },
      });
      m.addLayer({
        id: 'route-path',
        type: 'line',
        source: 'planned-route',
        filter: [
          'all',
          ['==', '$type', 'LineString'],
          ['!=', 'kind', 'access'],
        ],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['case',
            ['==', ['get', 'navigationState'], 'future'], '#f5b83d',
            ['==', ['get', 'navigationState'], 'traveled'], '#7c8b95',
            ['coalesce', ['get', 'color'], ['get', 'routeColor'], '#f3b63a'],
          ],
          'line-width': routeLineWidthExpression(['coalesce', ['get', 'routeWidth'], 4]),
          'line-opacity': routeLineOpacityExpression(['coalesce', ['get', 'opacity'], 1]),
        },
      });
      if (m.hasImage && m.addImage) {
        if (!m.hasImage('route-flow-chevron')) {
          const chevron = createNavigationCueChevronImage('#ffffff');
          if (chevron) m.addImage('route-flow-chevron', chevron, { pixelRatio: 2, sdf: false });
        }
        m.addLayer({
          id: 'route-chevrons',
          type: 'symbol',
          source: 'planned-route',
          filter: [
            'all',
            ['==', '$type', 'LineString'],
            ['!=', 'kind', 'access'],
            ['!=', ['get', 'navigationState'], 'traveled'],
            ['!=', ['get', 'navigationClose'], true],
          ],
          layout: {
            'symbol-placement': 'line',
            'symbol-spacing': 64,
            'icon-image': 'route-flow-chevron',
            'icon-size': 0.68,
            'icon-rotation-alignment': 'map',
            'icon-pitch-alignment': 'map',
            'icon-allow-overlap': false,
            'icon-ignore-placement': true,
          },
          paint: {
            'icon-opacity': routeLineOpacityExpression(['*', ['coalesce', ['get', 'opacity'], 1], 0.96]),
          },
        });
      }
      m.addLayer({
        id: 'route-access',
        type: 'line',
        source: 'planned-route',
        filter: ['==', 'kind', 'access'],
        paint: {
          'line-color': ['case', ['==', ['get', 'navigationState'], 'traveled'], '#7c8b95', '#ffd166'],
          'line-width': routeLineWidthExpression(4),
          'line-dasharray': [2.2, 1.8],
          'line-opacity': routeLineOpacityExpression(['coalesce', ['get', 'opacity'], 1]),
        },
      });
      m.addLayer({
        id: 'route-points',
        type: 'circle',
        source: 'planned-route',
        filter: ['==', '$type', 'Point'],
        paint: {
          'circle-color': [
            'match',
            ['get', 'slot'],
            'start',
            '#22b573',
            'via',
            '#7cc4fa',
            '#ef5347',
          ],
          'circle-radius': 10.5,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      });
      m.addLayer({
        id: 'route-point-labels',
        type: 'symbol',
        source: 'planned-route',
        filter: ['==', '$type', 'Point'],
        layout: {
          'text-field': ['concat', ['get', 'label'], ' · ', ['get', 'name']],
          'text-size': 12,
          'text-font': ['Noto Sans Regular'],
          'text-anchor': 'top',
          'text-offset': [0, 1.7],
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        },
        paint: {
          'text-color': '#ffffff',
          'text-halo-color': ['match', ['get', 'slot'], 'start', '#0e4a31', 'end', '#751c1c', '#0f1821'],
          'text-halo-width': 2.4,
        },
      });
    }
    const data = createRouteFeatures(state, this.navigationPosition);
    syncOverlayData(m, 'planned-route', data);
  }
}
