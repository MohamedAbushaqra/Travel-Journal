import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [20, 0];
const DEFAULT_ZOOM = 2;
const PICKED_ZOOM = 8;
const PICKER_ICON = L.divIcon({
  className: '',
  html: '<span style="display:block;width:18px;height:18px;border-radius:50%;background:#2f74c0;border:2px solid #fff;box-shadow:0 0 0 2px rgba(47,116,192,.35)"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9]
});

export default function StopLocationPickerMap({ lat, lng, onPick }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return undefined;

    const map = L.map(mapElRef.current, {
      zoomControl: true,
      attributionControl: false
    }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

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
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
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

    const updateFromMarker = () => {
      if (!markerRef.current) return;
      const pos = markerRef.current.getLatLng();
      onPick?.(pos.lat, pos.lng);
    };

    const handleMapClick = (e) => {
      const clickedLng = e.latlng.lng;
      const clickedLat = e.latlng.lat;
      if (!markerRef.current) {
        markerRef.current = L.marker([clickedLat, clickedLng], {
          draggable: true,
          icon: PICKER_ICON
        }).addTo(map);
        markerRef.current.on('dragend', updateFromMarker);
      } else {
        markerRef.current.setLatLng([clickedLat, clickedLng]);
      }
      onPick?.(clickedLat, clickedLng);
      map.flyTo([clickedLat, clickedLng], Math.max(map.getZoom(), PICKED_ZOOM), { duration: 0.5 });
    };

    map.on('click', handleMapClick);
    return () => map.off('click', handleMapClick);
  }, [onPick]);

  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const latNum = Number(lat);
    const lngNum = Number(lng);
    const hasCoords = Number.isFinite(latNum) && Number.isFinite(lngNum);
    if (!hasCoords) return;

    if (!markerRef.current) {
      markerRef.current = L.marker([latNum, lngNum], {
        draggable: true,
        icon: PICKER_ICON
      }).addTo(map);
      markerRef.current.on('dragend', () => {
        if (!markerRef.current) return;
        const pos = markerRef.current.getLatLng();
        onPick?.(pos.lat, pos.lng);
      });
    } else {
      markerRef.current.setLatLng([latNum, lngNum]);
    }

    map.flyTo([latNum, lngNum], Math.max(map.getZoom(), PICKED_ZOOM), { duration: 0.5 });
  }, [lat, lng, onPick]);

  return <div ref={mapElRef} className="stop-picker-map" />;
}

