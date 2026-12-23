/**
 * Self-contained MapLibre GL JS + OpenFreeMap vector map document.
 * Rendered inside an <iframe srcDoc> on web (and WebView on native).
 * Communicates with the host via postMessage using a per-instance channel id.
 *
 * 100% Free stack, zero API keys, GPU-accelerated vector tiles (no chunk-by-chunk raster loading):
 *  - MapLibre GL JS 4.7.1 (unpkg CDN with jsDelivr fallback)
 *  - OpenFreeMap Bright vector style (clean Airbnb-like pastel streets, parks & labels)
 *  - OSRM public routing API for driving routes + ETA
 */
export function buildLiveMapHtml(channel: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<meta name="referrer" content="no-referrer-when-downgrade" />
<link rel="preconnect" href="https://tiles.openfreemap.org" crossorigin />
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" crossorigin="" onerror="this.onerror=null;this.href='https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css';" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F7F7F5; overflow: hidden; }
  body { font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
  .maplibregl-ctrl-attrib { font-size: 9px !important; line-height: 12px !important; background: rgba(255,255,255,0.75) !important; border-radius: 6px 0 0 0 !important; }
  .maplibregl-ctrl-bottom-right, .maplibregl-ctrl-bottom-left { transition: bottom 0.15s ease; }
  .pin { display: flex; flex-direction: column; align-items: center; cursor: pointer; white-space: nowrap; user-select: none; }
  .pin .bub { padding: 6px 12px; background: #FFFFFF; border: 1px solid rgba(0,8,20,0.08); border-radius: 999px; box-shadow: 0 3px 10px rgba(0,8,20,0.16), 0 1px 2px rgba(0,8,20,0.08); font-size: 13px; line-height: 16px; letter-spacing: 0.1px; color: rgba(0,8,20,0.96); font-weight: 600; max-width: 160px; overflow: hidden; text-overflow: ellipsis; transition: transform 0.12s ease, background 0.12s ease; }
  .pin .tri { display: none; width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 5px solid rgba(255,255,255,0.96); margin-top: -1px; }
  .pin.sel .bub, .pin.salon .bub { background: rgba(0,8,20,0.96); border-color: rgba(0,8,20,0.96); color: #FFFFFF; font-weight: 600; transform: scale(1.06); }
  .pin.salon .tri { display: block; border-top-color: rgba(0,8,20,0.96); }
  .pin.salon .bub { font-weight: 600; padding: 6px 12px; }
  .pin.salon .dot { width: 14px; height: 14px; border-radius: 7px; background: rgba(0,8,20,0.96); border: 3px solid #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.3); margin-top: 3px; }
  .you { display: flex; flex-direction: column; align-items: center; pointer-events: none; }
  .you .lbl { width: 40px; height: 24px; border-radius: 8px; background: rgba(26,130,255,0.92); color: #FFFFFF; font-size: 11px; line-height: 24px; text-align: center; font-weight: 500; }
  .you .arr { width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 5px solid rgba(26,130,255,0.92); }
  .you .ring { width: 32px; height: 32px; border-radius: 16px; background: rgba(26,130,255,0.2); display: flex; align-items: center; justify-content: center; margin-top: 2px; animation: pulse 2s ease-out infinite; }
  .you .core { width: 14px; height: 14px; border-radius: 9px; background: #1A82FF; border: 2.5px solid #FFFFFF; box-shadow: 0 2px 4px rgba(26,130,255,0.4); }
  @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(26,130,255,0.35); } 100% { box-shadow: 0 0 0 14px rgba(26,130,255,0); } }
  .eta { background: #FFFFFF; border-radius: 8px; padding: 4px 10px; font-size: 13px; line-height: 18px; font-weight: 600; color: rgba(0,8,20,0.96); box-shadow: 0 4px 12px rgba(0,0,0,0.18); white-space: nowrap; pointer-events: none; }
  .eta small { font-weight: 400; color: rgba(96,96,102,0.96); font-size: 12px; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js" crossorigin=""></script>
<script>
if (!window.maplibregl) {
  document.write('<script src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js" crossorigin=""><\\/script>');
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
  if (!window.maplibregl) { post({ type: 'error', reason: 'maplibre' }); return; }

  // Abuja [lng, lat]
  var DEFAULT_CENTER = [7.3986, 9.0765];
  var map;
  try {
    map = new maplibregl.Map({
      container: 'map',
      style: 'https://tiles.openfreemap.org/styles/bright',
      center: DEFAULT_CENTER,
      zoom: 13.5,
      minZoom: 11,
      maxZoom: 19,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: true }
    });
  } catch (err) {
    post({ type: 'error', reason: 'webgl' });
    return;
  }

  var styleReady = false;
  var pendingRouteGeo = null;
  var styleErrors = 0;

  map.on('load', function () {
    styleReady = true;
    if (pendingRouteGeo) {
      drawRouteGeo(pendingRouteGeo);
      pendingRouteGeo = null;
    }
  });
  map.on('error', function () {
    styleErrors++;
    if (!styleReady && styleErrors > 6) {
      post({ type: 'error', reason: 'tiles' });
    }
  });

  var state = { pins: [], user: null, selectedId: null, routeToPinId: null, padTop: 0, padBottom: 0 };
  var pinMarkers = [];
  var userMarker = null;
  var etaMarker = null;
  var lastFitKey = '';
  var lastRouteKey = '';
  var routeCoords = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function valid(p) {
    return p && isFinite(p.lat) && isFinite(p.lng) && !(p.lat === 0 && p.lng === 0);
  }
  function paddingObj() {
    return {
      top: Math.max(24, state.padTop + 32),
      bottom: Math.max(24, state.padBottom + 32),
      left: 36,
      right: 48
    };
  }

  function fitAll(animate) {
    var dur = animate ? 450 : 0;
    var pts = [];
    state.pins.forEach(function (p) { if (valid(p)) pts.push([p.lng, p.lat]); });
    if (valid(state.user)) pts.push([state.user.lng, state.user.lat]);

    if (routeCoords && routeCoords.length > 1) {
      var rb = new maplibregl.LngLatBounds(routeCoords[0], routeCoords[0]);
      routeCoords.forEach(function (c) { rb.extend(c); });
      pts.forEach(function (c) { rb.extend(c); });
      map.fitBounds(rb, { padding: paddingObj(), maxZoom: 16, duration: dur });
      return;
    }
    if (pts.length === 0) {
      map.easeTo({ center: DEFAULT_CENTER, zoom: 13.5, padding: paddingObj(), duration: dur });
      return;
    }
    if (pts.length === 1) {
      map.easeTo({ center: pts[0], zoom: 14, padding: paddingObj(), duration: dur });
      return;
    }
    var bounds = new maplibregl.LngLatBounds(pts[0], pts[0]);
    pts.forEach(function (c) { bounds.extend(c); });
    var latSpan = Math.abs(bounds.getNorth() - bounds.getSouth());
    var lngSpan = Math.abs(bounds.getEast() - bounds.getWest());
    // Never zoom out to country/continent level when salons span multiple cities;
    // stay zoomed into the user's neighborhood (or first salon's neighborhood) like Airbnb.
    if (latSpan > 0.25 || lngSpan > 0.25) {
      var focus = valid(state.user) ? [state.user.lng, state.user.lat] : pts[0];
      map.easeTo({ center: focus, zoom: 13.5, padding: paddingObj(), duration: dur });
      return;
    }
    map.fitBounds(bounds, { padding: paddingObj(), maxZoom: 16, duration: dur });
    if (map.getZoom() < 13) {
      map.easeTo({ center: bounds.getCenter(), zoom: 13.5, padding: paddingObj(), duration: dur });
    }
  }

  var pinClickedAt = 0;
  function renderPins() {
    pinMarkers.forEach(function (m) { m.remove(); });
    pinMarkers = [];
    state.pins.forEach(function (p) {
      if (!valid(p)) return;
      var sel = p.id === state.selectedId;
      var isSalon = p.variant === 'salon';
      var el = document.createElement('div');
      el.className = 'pin' + (sel ? ' sel' : '') + (isSalon ? ' salon' : '');
      el.innerHTML =
        '<div class="bub">' + esc(p.label) + '</div>' +
        '<div class="tri"></div>' +
        (isSalon ? '<div class="dot"></div>' : '');
      el.style.zIndex = sel || isSalon ? '10' : '1';
      el.addEventListener('click', function (ev) {
        pinClickedAt = Date.now();
        if (ev && ev.stopPropagation) ev.stopPropagation();
        post({ type: 'pinPress', id: p.id });
      });
      var m = new maplibregl.Marker({ element: el, anchor: isSalon ? 'bottom' : 'center' })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      pinMarkers.push(m);
    });
  }

  map.on('click', function () {
    if (Date.now() - pinClickedAt < 250) return;
    post({ type: 'mapPress' });
  });

  function renderUser() {
    if (!valid(state.user)) {
      if (userMarker) { userMarker.remove(); userMarker = null; }
      return;
    }
    var ll = [state.user.lng, state.user.lat];
    if (!userMarker) {
      var el = document.createElement('div');
      el.className = 'you';
      el.innerHTML = '<div class="lbl">You</div><div class="arr"></div><div class="ring"><div class="core"></div></div>';
      userMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(ll).addTo(map);
    } else {
      userMarker.setLngLat(ll);
    }
  }

  function drawRouteGeo(geo) {
    if (!styleReady) { pendingRouteGeo = geo; return; }
    var src = map.getSource('trend-route');
    if (src) {
      src.setData(geo);
    } else {
      map.addSource('trend-route', { type: 'geojson', data: geo });
      map.addLayer({
        id: 'trend-route-casing',
        type: 'line',
        source: 'trend-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#0B5FCC', 'line-width': 9, 'line-opacity': 0.32 }
      });
      map.addLayer({
        id: 'trend-route-line',
        type: 'line',
        source: 'trend-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#1A82FF', 'line-width': 5.5, 'line-opacity': 1 }
      });
    }
  }

  function clearRoute() {
    pendingRouteGeo = null;
    routeCoords = null;
    if (etaMarker) { etaMarker.remove(); etaMarker = null; }
    if (styleReady && map.getSource('trend-route')) {
      map.getSource('trend-route').setData({ type: 'FeatureCollection', features: [] });
    }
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
      if (!route || !route.geometry || !route.geometry.coordinates) throw new Error('no route');
      clearRoute();
      routeCoords = route.geometry.coordinates;
      drawRouteGeo({ type: 'Feature', geometry: route.geometry, properties: {} });
      var mins = route.duration / 60, km = route.distance / 1000;
      var mid = routeCoords[Math.floor(routeCoords.length / 2)];
      var el = document.createElement('div');
      el.className = 'eta';
      el.innerHTML = fmtDuration(mins) + ' <small>&middot; ' + (km < 10 ? km.toFixed(1) : Math.round(km)) + ' km</small>';
      etaMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(mid).addTo(map);
      post({ type: 'route', info: { durationMin: Math.round(mins), distanceKm: Math.round(km * 10) / 10 } });
      fitAll(true);
    }).catch(function () {
      if (key !== lastRouteKey) return;
      clearRoute();
      routeCoords = [[state.user.lng, state.user.lat], [dest.lng, dest.lat]];
      drawRouteGeo({ type: 'Feature', geometry: { type: 'LineString', coordinates: routeCoords }, properties: {} });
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
    var attr = document.querySelector('.maplibregl-ctrl-bottom-right');
    if (attr) attr.style.bottom = state.padBottom + 'px';
    renderPins();
    renderUser();
    updateRoute();
    var fitKey = state.pins.map(function (p) { return p.id + '@' + p.lat + ',' + p.lng; }).join('|') + '#' + (valid(state.user) ? 'u' : '');
    if (fitKey !== lastFitKey) {
      var first = !lastFitKey;
      lastFitKey = fitKey;
      fitAll(!first);
    }
  }

  function onMessage(e) {
    var d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (err) { return; } }
    if (!d || d.channel !== CH) return;
    if (d.type === 'state') applyState(d);
    else if (d.type === 'zoomIn') map.zoomIn({ duration: 250 });
    else if (d.type === 'zoomOut') map.zoomOut({ duration: 250 });
    else if (d.type === 'recenter') {
      if (d.user && valid(d.user)) {
        state.user = d.user;
        renderUser();
      }
      if (valid(state.user)) {
        var z = Math.max(map.getZoom(), 15);
        map.flyTo({ center: [state.user.lng, state.user.lat], zoom: z, padding: paddingObj(), duration: 600 });
      } else {
        fitAll(true);
      }
    }
  }
  window.addEventListener('message', onMessage);
  document.addEventListener('message', onMessage);
  window.addEventListener('resize', function () { map.resize(); });
  post({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
