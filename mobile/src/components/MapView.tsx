import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { WebView } from "react-native-webview";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  color?: string;
  label?: string;
  kind?: "pin" | "car" | "user";
}

export interface MapViewHandle {
  fitToMarkers: () => void;
}

interface Props {
  centerLat: number;
  centerLng: number;
  zoom?: number;
  markers?: MapMarker[];
  route?: { lat: number; lng: number }[];
  style?: ViewStyle;
}

// Leaflet + OpenStreetMap tiles inside a WebView — no native map module and
// no API key required, so this works in plain Expo Go. Markers/route are
// pushed into the page after load via injectJavaScript rather than
// re-rendering the whole HTML document, so live location updates don't cause
// a visible reload/flicker.
const buildHtml = (centerLat: number, centerLng: number, zoom: number) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; background: #e5e3df; }
    .marker-label {
      background: white; border-radius: 6px; padding: 2px 6px; font-size: 11px;
      font-family: -apple-system, sans-serif; box-shadow: 0 1px 3px rgba(0,0,0,0.3);
      white-space: nowrap;
    }
    .dot-pin { width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 1px 4px rgba(0,0,0,0.4); }
    .car-pin { font-size: 22px; text-align: center; line-height: 1; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.5)); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${centerLat}, ${centerLng}], ${zoom});
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

    const layers = {};

    function iconFor(kind, color) {
      if (kind === 'car') {
        return L.divIcon({ className: '', html: '<div class="car-pin">🚗</div>', iconSize: [24, 24], iconAnchor: [12, 12] });
      }
      if (kind === 'user') {
        return L.divIcon({ className: '', html: '<div class="dot-pin" style="background:#4285F4"></div>', iconSize: [16,16], iconAnchor: [8,8] });
      }
      return L.divIcon({ className: '', html: '<div class="dot-pin" style="background:' + (color || '#111') + '"></div>', iconSize: [16,16], iconAnchor: [8,8] });
    }

    window.updateMarkers = function(markers) {
      const seen = {};
      markers.forEach(function(m) {
        seen[m.id] = true;
        if (layers[m.id]) {
          layers[m.id].setLatLng([m.lat, m.lng]);
        } else {
          const marker = L.marker([m.lat, m.lng], { icon: iconFor(m.kind, m.color) }).addTo(map);
          if (m.label) marker.bindTooltip(m.label, { permanent: false, className: 'marker-label' });
          layers[m.id] = marker;
        }
      });
      Object.keys(layers).forEach(function(id) {
        if (!seen[id]) { map.removeLayer(layers[id]); delete layers[id]; }
      });
    };

    let routeLine = null;
    window.setRoute = function(points) {
      if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
      if (points && points.length > 1) {
        routeLine = L.polyline(points.map(function(p){ return [p.lat, p.lng]; }), { color: '#111', weight: 3, dashArray: '6 6', opacity: 0.7 }).addTo(map);
      }
    };

    window.fitToMarkers = function() {
      const latlngs = Object.values(layers).map(function(l){ return l.getLatLng(); });
      if (latlngs.length > 1) map.fitBounds(L.latLngBounds(latlngs), { padding: [40, 40] });
    };

    window.recenter = function(lat, lng, z) {
      map.setView([lat, lng], z || map.getZoom());
    };

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
  </script>
</body>
</html>
`;

export const RideMapView = forwardRef<MapViewHandle, Props>(function RideMapView(
  { centerLat, centerLng, zoom = 14, markers = [], route, style },
  ref,
) {
  const webviewRef = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const html = useRef(buildHtml(centerLat, centerLng, zoom)).current;

  useImperativeHandle(ref, () => ({
    fitToMarkers: () => webviewRef.current?.injectJavaScript("window.fitToMarkers(); true;"),
  }));

  useEffect(() => {
    if (!ready) return;
    webviewRef.current?.injectJavaScript(`window.updateMarkers(${JSON.stringify(markers)}); true;`);
  }, [ready, markers]);

  useEffect(() => {
    if (!ready) return;
    webviewRef.current?.injectJavaScript(`window.setRoute(${JSON.stringify(route ?? [])}); true;`);
  }, [ready, route]);

  return (
    <View style={[styles.container, style]}>
      <WebView
        ref={webviewRef}
        originWhitelist={["*"]}
        source={{ html }}
        style={styles.webview}
        onMessage={(event) => {
          try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === "ready") setReady(true);
          } catch {
            // ignore malformed bridge messages
          }
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden" },
  webview: { flex: 1, backgroundColor: "transparent" },
});
