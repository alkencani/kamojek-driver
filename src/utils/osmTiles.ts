import L from 'leaflet';

export const OSM_PRIMARY_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_FALLBACK_TILE_URLS = [
  'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
  'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
];

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

/**
 * Attach a standard light OpenStreetMap tile layer (zero API key required).
 * Automatically falls back to free public OSM mirrors if the primary server fails repeatedly.
 */
export function attachOsmTileLayer(map: L.Map, maxZoom = 19): () => void {
  const candidates = [OSM_PRIMARY_TILE_URL, ...OSM_FALLBACK_TILE_URLS];
  let activeIndex = 0;
  let loadedCount = 0;
  let errorCount = 0;
  let activeLayer: L.TileLayer | null = null;
  let disposed = false;

  const mountLayer = (index: number) => {
    if (disposed || index >= candidates.length) return;
    if (activeLayer) {
      activeLayer.remove();
      activeLayer = null;
    }

    loadedCount = 0;
    errorCount = 0;
    activeIndex = index;

    const url = candidates[index];
    const hasSubdomain = url.includes('{s}');
    const layer = L.tileLayer(url, {
      attribution: OSM_ATTRIBUTION,
      maxZoom,
      ...(hasSubdomain ? { subdomains: 'abc' } : {}),
    });

    layer.on('tileload', () => {
      loadedCount += 1;
    });

    layer.on('tileerror', () => {
      errorCount += 1;
      if (loadedCount === 0 && errorCount >= 4 && activeIndex + 1 < candidates.length) {
        mountLayer(activeIndex + 1);
      }
    });

    layer.addTo(map);
    activeLayer = layer;
  };

  mountLayer(0);

  return () => {
    disposed = true;
    if (activeLayer) {
      activeLayer.remove();
      activeLayer = null;
    }
  };
}
