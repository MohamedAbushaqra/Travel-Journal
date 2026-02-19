import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const ROUTE_COLORS = ['#5a9a8e', '#f7b267', '#8e7dff', '#ff6b6b', '#4ecdc4', '#ffd166'];
const STOP_FOCUS_ZOOM = 8;

export default function TravelRouteMap({ stops, selectedStopId, onSelectStop, focusSelectedStop = false }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const polylinesRef = useRef([]);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return undefined;
    const map = L.map(mapElRef.current, {
      zoomControl: true,
      attributionControl: false
    }).setView([0, 0], 2);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
    }).addTo(map);

    const compactAttribution = L.control({ position: 'bottomright' });
    compactAttribution.onAdd = () => {
      const container = L.DomUtil.create('div', 'compact-attribution-control');
      container.innerHTML = `
        <button type="button" class="compact-attribution-toggle" aria-label="Map attribution">i</button>
        <div class="compact-attribution-panel">
          &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors
          &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>
        </div>
      `;

      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.disableScrollPropagation(container);

      const toggleBtn = container.querySelector('.compact-attribution-toggle');
      const panel = container.querySelector('.compact-attribution-panel');
      if (toggleBtn && panel) {
        L.DomEvent.on(toggleBtn, 'click', () => {
          panel.classList.toggle('open');
        });
      }

      return container;
    };
    compactAttribution.addTo(map);

    map.scrollWheelZoom.enable();
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      polylinesRef.current.forEach((line) => line.remove());
      markersRef.current = [];
      polylinesRef.current = [];
      if (mapRef.current) {
        compactAttribution.remove();
        map.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    markersRef.current.forEach((marker) => {
      try {
        marker.remove();
      } catch (err) {
        console.warn('Error removing marker:', err);
      }
    });
    markersRef.current = [];

    polylinesRef.current.forEach((line) => {
      try {
        line.remove();
      } catch (err) {
        console.warn('Error removing polyline:', err);
      }
    });
    polylinesRef.current = [];

    if (!stops?.length) return;

    const normalizedStops = stops
      .map((stop) => ({
        ...stop,
        lat: Number(stop.lat),
        lng: Number(stop.lng)
      }))
      .filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng));

    if (!normalizedStops.length) return;

    try {
      if (normalizedStops.length >= 2) {
        for (let idx = 0; idx < normalizedStops.length - 1; idx += 1) {
          const from = normalizedStops[idx];
          const to = normalizedStops[idx + 1];
          const line = L.polyline(
            [
              [from.lat, from.lng],
              [to.lat, to.lng]
            ],
            {
              color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
              weight: 5,
              opacity: 0.95,
              lineJoin: 'round'
            }
          ).addTo(map);
          polylinesRef.current.push(line);
        }
      }

      normalizedStops.forEach((stop, index) => {
        const isActive = String(stop.id) === String(selectedStopId);
        const color = ROUTE_COLORS[index % ROUTE_COLORS.length];

        const marker = L.marker([stop.lat, stop.lng], {
          icon: L.divIcon({
            className: '',
            html: `<span class="travel-stop-marker ${isActive ? 'active' : ''}" style="--marker-color:${color}">${index + 1}</span>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
          })
        })
          .addTo(map)
          .bindPopup(`<strong>${stop.title}</strong><br/>Stop ${index + 1}<br/>${stop.date || ''}`);

        marker.on('click', () => onSelectStop?.(stop.id));
        markersRef.current.push(marker);
      });

      const bounds = L.latLngBounds(normalizedStops.map((stop) => [stop.lat, stop.lng]));

      if (!focusSelectedStop) {
        map.fitBounds(bounds, { padding: [50, 50] });
      } else {
        const selected = normalizedStops.find((stop) => String(stop.id) === String(selectedStopId));
        if (selected) {
          map.flyTo([selected.lat, selected.lng], STOP_FOCUS_ZOOM, { duration: 0.6 });
        }
      }
    } catch (err) {
      console.error('Error rendering map:', err);
    }
  }, [stops, selectedStopId, onSelectStop, focusSelectedStop]);

  return <div ref={mapElRef} className="travel-map-canvas" />;
}

