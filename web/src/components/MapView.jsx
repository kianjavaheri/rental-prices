import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { useEffect, useMemo } from 'react';
import L from 'leaflet';

const CENTER = [36.87, -121.90];

// A fingertip covers ~44px; a 5px dot is a near-impossible target. The canvas
// renderer hit-tests exactly (tolerance 0 by default), so on touch we both
// enlarge the dot and let taps land near it rather than on it.
const COARSE = window.matchMedia('(pointer: coarse)').matches;
const RADIUS = COARSE ? 8 : 5;
const RADIUS_SELECTED = COARSE ? 11 : 9;

// Rounded-square pins. Leaflet's canvas renderer draws every CircleMarker through
// _updateCircle; swapping the arc for a rounded rect keeps all of CircleMarker's
// behaviour (hit-testing is still radius + tolerance, which covers the square
// minus its corners -- fine for a tap target).
const SquareCanvas = L.Canvas.extend({
  _updateCircle(layer) {
    if (!this._drawing || layer._empty()) return;
    const p = layer._point;
    const r = Math.max(Math.round(layer._radius), 1);
    const ctx = this._ctx;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(p.x - r, p.y - r, r * 2, r * 2, Math.max(2, r * 0.4));
    else ctx.rect(p.x - r, p.y - r, r * 2, r * 2);             // pre-2023 browsers
    this._fillStroke(ctx, layer);
  },
});
const RENDERER = new SquareCanvas({ tolerance: COARSE ? 14 : 4 });

const GREEN = '#1b8537';
const GREEN_HI = '#6fd38c';

function clusterIcon(cluster) {
  const n = cluster.getChildCount();
  const size = n < 10 ? 30 : n < 100 ? 36 : 44;
  return L.divIcon({ html: String(n), className: 'cluster', iconSize: [size, size] });
}

function Recenter({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.lat, target.lon], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [target, map]);
  return null;
}

export default function MapView({ blocks, selected, onSelect, year }) {
  // A block shows on the map if it has a listing in ANY year. When a year is
  // chosen we dim the ones with no listing that year rather than hiding them,
  // so the map does not appear to lose half its pins.
  const markers = useMemo(() => blocks.map((p) => ({
    ...p,
    inYear: year === 'all' || p.listings.some((l) => l.d.startsWith(String(year))),
  })), [blocks, year]);

  return (
    <div className="mapwrap">
    <MapContainer center={CENTER} zoom={10} className="map" preferCanvas renderer={RENDERER}>
      <TileLayer
        attribution='&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png"
        maxZoom={20}
      />
      <Recenter target={selected} />
      <MarkerClusterGroup chunkedLoading maxClusterRadius={45} disableClusteringAtZoom={16}
                          iconCreateFunction={clusterIcon} showCoverageOnHover={false}>
        {markers.map((p) => (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lon]}
            radius={selected?.id === p.id ? RADIUS_SELECTED : RADIUS}
            pathOptions={selected?.id === p.id
              ? { color: GREEN, fillColor: '#ffffff', fillOpacity: 1, weight: 3 }
              : p.inYear
                ? { color: GREEN_HI, fillColor: GREEN, fillOpacity: 1, weight: 1 }
                : { color: '#000', fillColor: '#4a4a4a', fillOpacity: 0.85, weight: 1 }}
            eventHandlers={{ click: () => onSelect(p) }}
          >
            <Tooltip>
              <strong>{p.addr}</strong><br />
              {p.beds === 0 ? 'studio' : '1 bedroom'}
              {p.sqft ? ` · ~${p.sqft.toLocaleString()} sqft` : ''}
              {p.units > 1 ? ` · ${p.units} units` : ''}<br />
              {p.listings.length} listing{p.listings.length > 1 ? 's' : ''}
              {' '}({p.listings[0].d.slice(0, 4)}
              {p.listings.length > 1 ? `–${p.listings.at(-1).d.slice(0, 4)}` : ''})
            </Tooltip>
          </CircleMarker>
        ))}
      </MarkerClusterGroup>
    </MapContainer>
    <div className="legend" aria-hidden="true">
      <span><i className="k-listed" />{year === 'all' ? 'Listed block' : `Listed ${year}`}</span>
      {year !== 'all' && <span><i className="k-dim" />Other years</span>}
      <span><i className="k-cl" />Cluster</span>
      <span><i className="k-sel" />Selected</span>
    </div>
    </div>
  );
}
