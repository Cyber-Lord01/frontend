/**
 * Self-contained Leaflet + OpenStreetMap (CARTO Voyager tiles) map document.
 * Rendered inside an <iframe srcDoc> on web (and later a WebView on native).
 * Communicates with the host via postMessage using a per-instance channel id.
 *
 * Free stack, no API keys:
 *  - Leaflet 1.9.4 (unpkg CDN)
 *  - CARTO Voyager raster tiles (© OpenStreetMap contributors © CARTO)
 *  - OSRM public routing API for driving routes + ETA
 */
export function buildLiveMapHtml(channel: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<meta name="referrer" content="no-referrer-when-downgrade" />
<link rel="preconnect" href="https://server.arcgisonline.com" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" onerror="this.onerror=null;this.href='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F7F6F2; }
  body { font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
  .leaflet-container { background: #F7F6F2; font-family: inherit; }
  .leaflet-tile-pane { filter: saturate(0.65) brightness(1.04) contrast(0.95); }
  .leaflet-control-attribution { font-size: 9px; line-height: 12px; background: rgba(255,255,255,0.75) !important; border-radius: 6px 0 0 0; }
  .tp { background: transparent; border: 0; }
  .pin { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; cursor: pointer; white-space: nowrap; }
  .pin .bub { padding: 6px 12px; background: #FFFFFF; border: 1px solid rgba(0,8,20,0.08); border-radius: 999px; box-shadow: 0 3px 10px rgba(0,8,20,0.16), 0 1px 2px rgba(0,8,20,0.08); font-size: 13px; line-height: 16px; letter-spacing: 0.1px; color: rgba(0,8,20,0.96); font-weight: 600; max-width: 160px; overflow: hidden; text-overflow: ellipsis; transition: transform 0.12s ease; }
  .pin .tri { display: none; width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 5px solid rgba(255,255,255,0.96); margin-top: -1px; }
  .pin.sel .bub, .pin.salon .bub { background: rgba(0,8,20,0.96); border-color: rgba(0,8,20,0.96); color: #FFFFFF; font-weight: 600; transform: scale(1.06); }
  .pin.sel { z-index: 10; }
  .pin.salon { transform: translate(-50%, -100%); }
  .pin.salon .tri { display: block; border-top-color: rgba(0,8,20,0.96); }
  .pin.salon .bub { font-weight: 600; padding: 6px 12px; }
  .pin.salon .dot { width: 14px; height: 14px; border-radius: 7px; background: rgba(0,8,20,0.96); border: 3px solid #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.3); margin-top: 3px; }
  .you { position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center; pointer-events: none; }
  .you .lbl { width: 40px; height: 25px; border-radius: 8px; background: rgba(26,130,255,0.9); color: #FFFFFF; font-size: 11px; line-height: 25px; text-align: center; font-weight: 500; }
  .you .arr { width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 5px solid rgba(26,130,255,0.9); }
  .you .ring { width: 32px; height: 32px; border-radius: 16px; background: rgba(26,130,255,0.2); display: flex; align-items: center; justify-content: center; margin-top: 2px; animation: pulse 2s ease-out infinite; }
  .you .core { width: 15px; height: 15px; border-radius: 10px; background: #1A82FF; border: 2.5px solid #FFFFFF; box-shadow: 0 2px 4px rgba(26,130,255,0.4); }
  @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(26,130,255,0.35); } 100% { box-shadow: 0 0 0 14px rgba(26,130,255,0); } }
  .eta { position: absolute; left: 0; top: 0; transform: translate(-50%, -120%); background: #FFFFFF; border-radius: 8px; padding: 4px 10px; font-size: 13px; line-height: 18px; font-weight: 600; color: rgba(0,8,20,0.96); box-shadow: 0 4px 12px rgba(0,0,0,0.18); white-space: nowrap; pointer-events: none; }
  .eta small { font-weight: 400; color: rgba(96,96,102,0.96); font-size: 12px; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
<script>
if (!window.L) {
  document.write('<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js" crossorigin=""><\\/script>');
}
</script>
<script>
(function () {
  var CH = ${JSON.stringify(channel)};
  function post(msg) {
    msg.channel = CH;
    try {
      if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }
      else if (window.parent) { window.parent.postMessage(msg, '*'); }
    } catch (e) {}
  }
  if (!window.L) { post({ type: 'error', reason: 'leaflet' }); return; }

  var DEFAULT_CENTER = [9.0765, 7.3986]; // Abuja
  var map = L.map('map', { zoomControl: false, attributionControl: true, zoomSnap: 0.25, minZoom: 11, maxZoom: 19, tap: true }).setView(DEFAULT_CENTER, 13.5);
  map.attributionControl.setPrefix(false);

  // Multi-provider free tile stack with automatic failover (no API keys, no crossOrigin CORS blocks)
  var TILE_PROVIDERS = [
    {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      opts: { maxZoom: 19, attribution: '&copy; Esri &copy; OpenStreetMap' }
    },
    {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      opts: { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }
    },
    {
      url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
      opts: { subdomains: 'abc', maxZoom: 19, attribution: '&copy; OpenStreetMap France' }
    }
  ];
  var providerIdx = 0;
  var tiles = null;
  function mountTiles(idx) {
    if (tiles) { try { map.removeLayer(tiles); } catch (e) {} }
    var p = TILE_PROVIDERS[idx];
    var tileOk = false, tileErrors = 0;
    tiles = L.tileLayer(p.url, p.opts).addTo(map);
    tiles.on('tileload', function () { tileOk = true; });
    tiles.on('tileerror', function () {
      tileErrors++;
      if (!tileOk && tileErrors >= 3) {
        if (providerIdx + 1 < TILE_PROVIDERS.length) {
          providerIdx++;
          mountTiles(providerIdx);
        } else if (tileErrors > 10) {
          post({ type: 'error', reason: 'tiles' });
        }
      }
    });
  }
  mountTiles(0);

  var state = { pins: [], user: null, selectedId: null, routeToPinId: null, padTop: 0, padBottom: 0 };
  var pinLayer = L.layerGroup().addTo(map);
  var userMarker = null, routeLayer = null, etaMarker = null;
  var lastFitKey = '', lastRouteKey = '', routeBounds = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function icon(html) { return L.divIcon({ className: 'tp', html: html, iconSize: [0, 0], iconAnchor: [0, 0] }); }
  function valid(p) { return p && isFinite(p.lat) && isFinite(p.lng) && !(p.lat === 0 && p.lng === 0); }

  function pad() {
    return { paddingTopLeft: [48, state.padTop + 48], paddingBottomRight: [64, state.padBottom + 40], maxZoom: 16 };
  }
  // Center a point inside the visible window (between header and bottom sheet)
  function visibleCenter(latlng, zoom) {
    var pt = map.project(latlng, zoom).add([0, (state.padBottom - state.padTop) / 2]);
    return map.unproject(pt, zoom);
  }
  function fitAll(animate) {
    var pts = [];
    state.pins.forEach(function (p) { if (valid(p)) pts.push([p.lat, p.lng]); });
    if (valid(state.user)) pts.push([state.user.lat, state.user.lng]);
    if (routeBounds) {
      pts.push(routeBounds.getNorthEast());
      pts.push(routeBounds.getSouthWest());
      var rOpts = pad(); rOpts.animate = !!animate;
      map.fitBounds(L.latLngBounds(pts), rOpts);
      return;
    }
    if (pts.length === 0) {
      map.setView(visibleCenter(L.latLng(DEFAULT_CENTER), 13.5), 13.5, { animate: !!animate });
      return;
    }
    if (pts.length === 1) {
      map.setView(visibleCenter(L.latLng(pts[0]), 14), 14, { animate: !!animate });
      return;
    }
    var bounds = L.latLngBounds(pts);
    var latSpan = Math.abs(bounds.getNorth() - bounds.getSouth());
    var lngSpan = Math.abs(bounds.getEast() - bounds.getWest());
    // Never zoom out to country/continent level when salons span multiple cities;
    // stay zoomed into the user's neighborhood (or first salon's neighborhood) like Airbnb.
    if (latSpan > 0.25 || lngSpan > 0.25) {
      var focus = valid(state.user) ? L.latLng(state.user.lat, state.user.lng) : L.latLng(pts[0]);
      map.setView(visibleCenter(focus, 13.5), 13.5, { animate: !!animate });
      return;
    }
    var opts = pad(); opts.animate = !!animate;
    map.fitBounds(bounds, opts);
    if (map.getZoom() < 13) {
      map.setView(visibleCenter(bounds.getCenter(), 13.5), 13.5, { animate: !!animate });
    }
  }

  var pinClickedAt = 0;
  function renderPins() {
    pinLayer.clearLayers();
    state.pins.forEach(function (p) {
      if (!valid(p)) return;
      var sel = p.id === state.selectedId;
      var cls = 'pin' + (sel ? ' sel' : '') + (p.variant === 'salon' ? ' salon' : '');
      var html = '<div class="' + cls + '"><div class="bub">' + esc(p.label) + '</div><div class="tri"></div>' + (p.variant === 'salon' ? '<div class="dot"></div>' : '') + '</div>';
      var m = L.marker([p.lat, p.lng], { icon: icon(html), zIndexOffset: sel || p.variant === 'salon' ? 1000 : 0, keyboard: false });
      m.on('click', function (ev) {
        pinClickedAt = Date.now();
        if (ev && ev.originalEvent && ev.originalEvent.stopPropagation) ev.originalEvent.stopPropagation();
        post({ type: 'pinPress', id: p.id });
      });
      pinLayer.addLayer(m);
    });
  }
  map.on('click', function () {
    if (Date.now() - pinClickedAt < 250) return;
    post({ type: 'mapPress' });
  });

  function renderUser() {
    if (!valid(state.user)) { if (userMarker) { map.removeLayer(userMarker); userMarker = null; } return; }
    var ll = [state.user.lat, state.user.lng];
    if (!userMarker) {
      userMarker = L.marker(ll, { icon: icon('<div class="you"><div class="lbl">You</div><div class="arr"></div><div class="ring"><div class="core"></div></div></div>'), interactive: false, zIndexOffset: 500 }).addTo(map);
    } else { userMarker.setLatLng(ll); }
  }

  function clearRoute() {
    if (routeLayer) { map.removeLayer(routeLayer); routeLayer = null; }
    if (etaMarker) { map.removeLayer(etaMarker); etaMarker = null; }
    routeBounds = null;
  }

  function fmtDuration(min) {
    if (min < 60) return Math.max(1, Math.round(min)) + ' min';
    var h = Math.floor(min / 60), m = Math.round(min % 60);
    return h + ' hr' + (m ? ' ' + m + ' min' : '');
  }

  function updateRoute() {
    var dest = null;
    if (state.routeToPinId) state.pins.forEach(function (p) { if (p.id === state.routeToPinId) dest = p; });
    if (!dest || !valid(dest) || !valid(state.user)) {
      if (lastRouteKey) { clearRoute(); lastRouteKey = ''; post({ type: 'route', info: null }); }
      return;
    }
    var key = [state.user.lat.toFixed(4), state.user.lng.toFixed(4), dest.lat.toFixed(5), dest.lng.toFixed(5)].join(',');
    if (key === lastRouteKey) return;
    lastRouteKey = key;
    var url = 'https://router.project-osrm.org/route/v1/driving/' + state.user.lng + ',' + state.user.lat + ';' + dest.lng + ',' + dest.lat + '?overview=full&geometries=geojson';
    fetch(url).then(function (r) { return r.json(); }).then(function (data) {
      if (key !== lastRouteKey) return;
      var route = data && data.routes && data.routes[0];
      if (!route || !route.geometry) throw new Error('no route');
      clearRoute();
      var latlngs = route.geometry.coordinates.map(function (c) { return [c[1], c[0]]; });
      routeLayer = L.layerGroup([
        L.polyline(latlngs, { color: '#0B5FCC', weight: 9, opacity: 0.35, lineCap: 'round', lineJoin: 'round', interactive: false }),
        L.polyline(latlngs, { color: '#1A82FF', weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false })
      ]).addTo(map);
      routeBounds = L.latLngBounds(latlngs);
      var mins = route.duration / 60, km = route.distance / 1000;
      var mid = latlngs[Math.floor(latlngs.length / 2)];
      etaMarker = L.marker(mid, { icon: icon('<div class="eta">' + fmtDuration(mins) + ' <small>&middot; ' + (km < 10 ? km.toFixed(1) : Math.round(km)) + ' km</small></div>'), interactive: false, zIndexOffset: 800 }).addTo(map);
      post({ type: 'route', info: { durationMin: Math.round(mins), distanceKm: Math.round(km * 10) / 10 } });
      fitAll(true);
    }).catch(function () {
      if (key !== lastRouteKey) return;
      // Routing unavailable: fall back to a straight dashed line so the user still sees the relation
      clearRoute();
      routeLayer = L.polyline([[state.user.lat, state.user.lng], [dest.lat, dest.lng]], { color: '#1A82FF', weight: 4, dashArray: '8 8', interactive: false }).addTo(map);
      routeBounds = routeLayer.getBounds();
      post({ type: 'route', info: null });
      fitAll(true);
    });
  }

  function applyState(next) {
    state.pins = Array.isArray(next.pins) ? next.pins : [];
    state.user = next.user || null;
    state.selectedId = next.selectedId || null;
    state.routeToPinId = next.routeToPinId || null;
    state.padTop = +next.padTop || 0;
    state.padBottom = +next.padBottom || 0;
    var attr = document.querySelector('.leaflet-bottom');
    if (attr) attr.style.bottom = state.padBottom + 'px';
    renderPins();
    renderUser();
    updateRoute();
    var fitKey = state.pins.map(function (p) { return p.id + '@' + p.lat + ',' + p.lng; }).join('|') + '#' + (valid(state.user) ? 'u' : '');
    if (fitKey !== lastFitKey) { var first = !lastFitKey; lastFitKey = fitKey; fitAll(!first); }
  }

  function onMessage(e) {
    var d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (err) { return; } }
    if (!d || d.channel !== CH) return;
    if (d.type === 'state') applyState(d);
    else if (d.type === 'zoomIn') map.zoomIn(1);
    else if (d.type === 'zoomOut') map.zoomOut(1);
    else if (d.type === 'recenter') {
      if (d.user && valid(d.user)) {
        state.user = d.user;
        renderUser();
      }
      if (valid(state.user)) {
        var z = Math.max(map.getZoom(), 15);
        map.flyTo(visibleCenter(L.latLng(state.user.lat, state.user.lng), z), z, { duration: 0.7 });
      } else { fitAll(true); }
    }
  }
  window.addEventListener('message', onMessage);
  document.addEventListener('message', onMessage);
  window.addEventListener('resize', function () { map.invalidateSize(); });
  post({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
