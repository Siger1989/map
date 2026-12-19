import { createRoot } from 'react-dom/client';
import { AppearanceProvider } from '../modules/appearance/AppearanceProvider';
import { installLayoutCompatibility } from './compatibility';
import { installUiTextSelectionGuard } from '../modules/input/preventUiTextSelect';
import Home from '../app/page';
import { LayoutCustomization } from '../modules/uiLayout/LayoutCustomization';
import { installNativeUIRegions } from './native-ui-regions';
import { installTrackArchiveStorage } from './track-archive-storage';
import 'maplibre-gl/dist/maplibre-gl.css';
import '../modules/photos/photos.css';
import '../app/globals.css';
import '../modules/controls/workspace.css';
import '../modules/controls/panels.css';
import '../modules/geology/legend.css';
import '../modules/navigation/navigation.css';
import '../modules/tracks/tracks.css';
import '../modules/journey/journey.css';
import '../modules/journey/route-rail.css';
import '../modules/position/position.css';
import '../modules/annotations/annotations.css';
import '../modules/section/section.css';
import '../modules/objectTransform/objectTransform.css';
import '../modules/controls/modern.css';
import './compatibility.css';
import '../modules/controls/compactDensity.css';
import '../modules/controls/homeMap.css';
import '../modules/controls/outdoorSurfaces.css';
import '../modules/controls/outdoorTheme.css';
import '../modules/appearance/roundedSpring.css';
import '../modules/appearance/neoTheme.css';
import '../modules/trips/trips.css';
import '../modules/controls/focusLockMotion.css';

// The APK owns its local HTTPS asset origin. No RSC server or development URL.
installLayoutCompatibility();
installUiTextSelectionGuard();
installNativeUIRegions();
installTrackArchiveStorage();
createRoot(document.getElementById('root')!).render(
  <AppearanceProvider>
    <Home />
    <LayoutCustomization />
  </AppearanceProvider>,
);
