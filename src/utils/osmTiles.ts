import L from 'leaflet';

export const CARTO_PRIMARY_TILE_URL =
  'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

export const CARTO_FALLBACK_TILE_URLS = [
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
];

export const CARTO_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>';

// Subtle neutral canvas fallback tile so offline/blocked tiles never show broken image icons
const NEUTRAL_ERROR_TILE_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">` +
  `<rect width="256" height="256" fill="#e9edf0"/>` +
  `<path d="M0 64H256M0 128H256M0 192H256M64 0V256M128 0V256M192 0V256" stroke="#dde3e9" stroke-width="1"/>` +
  `</svg>`;

export const NEUTRAL_ERROR_TILE_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  NEUTRAL_ERROR_TILE_SVG
)}`;

export type MapTileStatus = 'loading' | 'ready' | 'fallback' | 'error';

export interface MapTileController {
  cleanup: () => void;
  retry: () => void;
}

/**
 * Attach policy-compliant CARTO basemap tiles (no API key required, subdomains abcd).
 * Automatically falls back to CARTO Voyager and a neutral grid fallback tile if loading fails.
 */
export function attachMapTileController(
  map: L.Map,
  maxZoom = 20,
  onStatusChange?: (status: MapTileStatus) => void
): MapTileController {
  const candidates = [CARTO_PRIMARY_TILE_URL, ...CARTO_FALLBACK_TILE_URLS];
  let activeIndex = 0;
  let loadedCount = 0;
  let errorCount = 0;
  let activeLayer: L.TileLayer | null = null;
  let disposed = false;

  const notify = (status: MapTileStatus) => {
    if (!disposed) {
      onStatusChange?.(status);
    }
  };

  const mountLayer = (index: number) => {
    if (disposed || index >= candidates.length) return;
    if (activeLayer) {
      activeLayer.remove();
      activeLayer = null;
    }

    loadedCount = 0;
    errorCount = 0;
    activeIndex = index;
    notify(index === 0 ? 'loading' : 'fallback');

    const url = candidates[index];
    const layer = L.tileLayer(url, {
      attribution: CARTO_ATTRIBUTION,
      subdomains: 'abcd',
      maxZoom,
      detectRetina: false,
      crossOrigin: true,
      errorTileUrl: NEUTRAL_ERROR_TILE_URL,
    });

    layer.on('tileload', () => {
      loadedCount += 1;
      if (loadedCount === 1) {
        notify('ready');
      }
    });

    layer.on('tileerror', () => {
      errorCount += 1;
      if (loadedCount === 0 && errorCount >= 4) {
        if (activeIndex + 1 < candidates.length) {
          mountLayer(activeIndex + 1);
        } else {
          notify('error');
        }
      }
    });

    layer.addTo(map);
    activeLayer = layer;
  };

  mountLayer(0);

  return {
    cleanup: () => {
      disposed = true;
      if (activeLayer) {
        activeLayer.remove();
        activeLayer = null;
      }
    },
    retry: () => {
      if (!disposed) {
        mountLayer(0);
      }
    },
  };
}

export function attachOsmTileLayer(
  map: L.Map,
  maxZoom = 20,
  onStatusChange?: (status: MapTileStatus) => void
): () => void {
  return attachMapTileController(map, maxZoom, onStatusChange).cleanup;
}
