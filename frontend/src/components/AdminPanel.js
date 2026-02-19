import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import MarkdownEditor from './MarkdownEditor';
import StopLocationPickerMap from './StopLocationPickerMap';
import './AdminPanel.css';

const API_URL = process.env.REACT_APP_API_URL || '/api';

const AdminPanel = ({ theme, onToggleTheme }) => {
  const [travelTrips, setTravelTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showTripModal, setShowTripModal] = useState(false);
  const [showStopModal, setShowStopModal] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);
  const [editingStop, setEditingStop] = useState(null);
  const [selectedTripForStop, setSelectedTripForStop] = useState(null);
  const [tripForm, setTripForm] = useState({ title: '', period: '', summary: '', intro: '', is_published: true });
  const [stopForm, setStopForm] = useState({
    trip_id: '',
    title: '',
    date: '',
    lat: '',
    lng: '',
    note: '',
    details: '',
    position: 0
  });
  const [contentImageUploading, setContentImageUploading] = useState(false);
  const [stopSearchQuery, setStopSearchQuery] = useState('');
  const [stopSearchResults, setStopSearchResults] = useState([]);
  const [stopSearchLoading, setStopSearchLoading] = useState(false);
  const [stopSearchError, setStopSearchError] = useState('');
  const [draggingStopId, setDraggingStopId] = useState(null);
  const [dragOverStopId, setDragOverStopId] = useState(null);
  const [reorderingTripId, setReorderingTripId] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const validateToken = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        handleLogout();
        return;
      }
      try {
        const response = await axios.get(`${API_URL}/auth/validate`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.data.valid) {
          fetchTravelTrips();
        } else {
          handleLogout();
        }
      } catch (err) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          handleLogout();
        } else {
          handleLogout();
        }
      }
    };
    validateToken();
  }, [navigate, location.pathname]);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return { Authorization: `Bearer ${token}` };
  };

  const fetchTravelTrips = async () => {
    try {
      const response = await axios.get(`${API_URL}/travel/trips/admin`, { headers: getAuthHeaders() });
      setTravelTrips(response.data || []);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching travel trips:', err);
      if (err.response?.status === 401) handleLogout();
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    navigate('/admin/login');
  };

  const handleCreateTrip = () => {
    setEditingTrip(null);
    setTripForm({ title: '', period: '', summary: '', intro: '', is_published: false });
    setShowTripModal(true);
  };

  const handleEditTrip = (trip) => {
    setEditingTrip(trip);
    setTripForm({
      title: trip.title || '',
      period: trip.period || '',
      summary: trip.summary || '',
      intro: trip.intro || '',
      is_published: Boolean(trip.is_published)
    });
    setShowTripModal(true);
  };

  const handleSaveTrip = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (editingTrip) {
        await axios.put(`${API_URL}/travel/trips/${editingTrip.id}`, tripForm, { headers: getAuthHeaders() });
        setSuccess('Trip updated successfully!');
      } else {
        await axios.post(`${API_URL}/travel/trips`, tripForm, { headers: getAuthHeaders() });
        setSuccess('Trip created successfully!');
      }
      setShowTripModal(false);
      fetchTravelTrips();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save trip');
      if (err.response?.status === 401) handleLogout();
    }
  };

  const handleDeleteTrip = async (id) => {
    if (!window.confirm('Delete this trip and all its stops?')) return;
    try {
      await axios.delete(`${API_URL}/travel/trips/${id}`, { headers: getAuthHeaders() });
      setSuccess('Trip deleted successfully!');
      fetchTravelTrips();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete trip');
      if (err.response?.status === 401) handleLogout();
    }
  };

  const handleCreateStop = (trip) => {
    setSelectedTripForStop(trip);
    setEditingStop(null);
    setStopForm({
      trip_id: String(trip.id),
      title: '',
      date: '',
      lat: '',
      lng: '',
      note: '',
      details: '',
      position: trip.stops?.length || 0
    });
    setStopSearchQuery('');
    setStopSearchResults([]);
    setStopSearchError('');
    setShowStopModal(true);
  };

  const handleEditStop = (trip, stop) => {
    setSelectedTripForStop(trip);
    setEditingStop(stop);
    setStopForm({
      trip_id: String(trip.id),
      title: stop.title || '',
      date: stop.date || '',
      lat: stop.lat ?? '',
      lng: stop.lng ?? '',
      note: stop.note || '',
      details: stop.details || '',
      position: Number.isFinite(Number(stop.position)) ? Number(stop.position) : 0
    });
    setStopSearchQuery(stop.title || '');
    setStopSearchResults([]);
    setStopSearchError('');
    setShowStopModal(true);
  };

  const searchStopLocations = async (query) => {
    const q = query.trim();
    if (!q || q.length < 2) {
      setStopSearchResults([]);
      setStopSearchError('');
      setStopSearchLoading(false);
      return;
    }

    setStopSearchLoading(true);
    setStopSearchError('');
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&q=${encodeURIComponent(q)}`
      );
      if (!response.ok) {
        throw new Error(`Lookup failed (${response.status})`);
      }
      const data = await response.json();
      const results = Array.isArray(data) ? data : [];
      setStopSearchResults(results);
      if (results.length === 0) {
        setStopSearchError('No matching places found.');
      }
    } catch (err) {
      console.error('Stop search error:', err);
      setStopSearchResults([]);
      setStopSearchError('Could not search places right now. Please try again.');
    } finally {
      setStopSearchLoading(false);
    }
  };

  const handleSearchStopLocation = async () => {
    const q = stopSearchQuery.trim();
    if (!q) {
      setStopSearchResults([]);
      setStopSearchError('');
      return;
    }
    await searchStopLocations(q);
  };

  const handlePickSearchResult = (result) => {
    const latNum = Number(result.lat);
    const lngNum = Number(result.lon);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return;

    setStopForm((prev) => ({
      ...prev,
      lat: latNum.toFixed(6),
      lng: lngNum.toFixed(6),
      title: prev.title?.trim() ? prev.title : (result.display_name?.split(',')[0] || prev.title)
    }));
    setStopSearchResults([]);
    setStopSearchError('');
  };

  useEffect(() => {
    if (!showStopModal) return undefined;
    const query = stopSearchQuery.trim();

    if (!query || query.length < 2) {
      setStopSearchResults([]);
      setStopSearchError('');
      setStopSearchLoading(false);
      return undefined;
    }

    const timeoutId = setTimeout(() => {
      searchStopLocations(query);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [stopSearchQuery, showStopModal]);

  const handleSaveStop = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const normalizedTitleFromQuery = stopSearchQuery.trim().split(',')[0]?.trim() || '';
    const resolvedStopTitle = (
      stopForm.title?.trim() ||
      normalizedTitleFromQuery ||
      (editingStop?.title || '').trim() ||
      'Selected location'
    );
    const payloadBase = {
      title: resolvedStopTitle,
      date: stopForm.date,
      lat: Number(stopForm.lat),
      lng: Number(stopForm.lng),
      note: stopForm.note,
      details: stopForm.details
    };
    try {
      if (editingStop) {
        const payload = {
          ...payloadBase,
          position: Number.isFinite(Number(editingStop.position)) ? Number(editingStop.position) : Number(stopForm.position)
        };
        await axios.put(`${API_URL}/travel/stops/${editingStop.id}`, payload, { headers: getAuthHeaders() });
        setSuccess('Stop updated successfully!');
      } else {
        await axios.post(`${API_URL}/travel/trips/${stopForm.trip_id}/stops`, payloadBase, { headers: getAuthHeaders() });
        setSuccess('Stop created successfully!');
      }
      setShowStopModal(false);
      fetchTravelTrips();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save stop');
      if (err.response?.status === 401) handleLogout();
    }
  };

  const handleDeleteStop = async (id) => {
    if (!window.confirm('Delete this stop?')) return;
    try {
      await axios.delete(`${API_URL}/travel/stops/${id}`, { headers: getAuthHeaders() });
      setSuccess('Stop deleted successfully!');
      fetchTravelTrips();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete stop');
      if (err.response?.status === 401) handleLogout();
    }
  };

  const getSortedStops = (trip) => {
    const stops = Array.isArray(trip?.stops) ? [...trip.stops] : [];
    return stops.sort((a, b) => Number(a.position) - Number(b.position));
  };

  const handleReorderStops = async (trip, draggedStopId, targetStopId) => {
    if (!draggedStopId || !targetStopId || String(draggedStopId) === String(targetStopId)) return;

    const orderedStops = getSortedStops(trip);
    const fromIndex = orderedStops.findIndex((stop) => String(stop.id) === String(draggedStopId));
    const toIndex = orderedStops.findIndex((stop) => String(stop.id) === String(targetStopId));
    if (fromIndex < 0 || toIndex < 0) return;

    const reordered = [...orderedStops];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    setError('');
    setSuccess('');
    setReorderingTripId(String(trip.id));
    try {
      await Promise.all(
        reordered.map((stop, index) =>
          axios.put(
            `${API_URL}/travel/stops/${stop.id}`,
            {
              title: stop.title ?? '',
              date: stop.date ?? '',
              lat: Number(stop.lat),
              lng: Number(stop.lng),
              note: stop.note ?? '',
              details: stop.details ?? '',
              position: index
            },
            { headers: getAuthHeaders() }
          )
        )
      );
      setSuccess('Stops reordered successfully!');
      await fetchTravelTrips();
      setTimeout(() => setSuccess(''), 2500);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reorder stops');
    } finally {
      setReorderingTripId(null);
      setDraggingStopId(null);
      setDragOverStopId(null);
    }
  };

  const handleUploadContentImage = async (fileOrBlob) => {
    setContentImageUploading(true);
    const formData = new FormData();
    const name = fileOrBlob instanceof File ? fileOrBlob.name : 'image.jpg';
    formData.append('image', fileOrBlob, name);
    try {
      const response = await axios.post(`${API_URL}/uploads/content`, formData, {
        headers: getAuthHeaders()
      });
      return response.data.url;
    } finally {
      setContentImageUploading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const previewLat = Number(stopForm.lat);
  const previewLng = Number(stopForm.lng);
  const hasValidStopCoordinates =
    Number.isFinite(previewLat) &&
    Number.isFinite(previewLng) &&
    previewLat >= -90 &&
    previewLat <= 90 &&
    previewLng >= -180 &&
    previewLng <= 180;

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  const username = localStorage.getItem('username');

  return (
    <div className="admin-panel">
      <div className="header">
        <div className="admin-header">
          <div>
            <h2>Admin Panel</h2>
            <p className="admin-welcome">Welcome, {username}!</p>
          </div>
          <div className="admin-header-actions">
            <button onClick={onToggleTheme} className="btn btn-secondary">
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
            <a href="/trips" className="btn btn-secondary">View Trips</a>
            <button onClick={handleLogout} className="btn btn-secondary">Logout</button>
          </div>
        </div>
      </div>

      <div className="container">
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}

        <div className="admin-actions">
          <button onClick={handleCreateTrip} className="btn btn-primary">+ New Trip</button>
        </div>

        <h3 className="admin-section-title">Trips &amp; Itineraries</h3>
        <div className="entries-list">
          {travelTrips.length === 0 ? (
            <div className="empty-state card">
              <h3>No trips yet</h3>
              <p>Create your first trip and start adding stops.</p>
            </div>
          ) : (
            travelTrips.map((trip) => (
              <div key={trip.id} className="card entry-card">
                <div className="entry-header">
                  <div>
                    <h3 className="entry-title">{trip.title}</h3>
                    <div className="entry-date">{trip.period || 'No period set'}</div>
                    <div className={`trip-status-pill ${trip.is_published ? 'published' : 'draft'}`}>
                      {trip.is_published ? 'Published' : 'Draft'}
                    </div>
                  </div>
                  <div className="entry-actions">
                    <button onClick={() => handleCreateStop(trip)} className="btn btn-primary btn-sm">+ Stop</button>
                    <button onClick={() => handleEditTrip(trip)} className="btn btn-secondary btn-sm">Edit</button>
                    <button onClick={() => handleDeleteTrip(trip.id)} className="btn btn-danger btn-sm">Delete</button>
                  </div>
                </div>
                {trip.summary && <p className="trip-admin-summary">{trip.summary}</p>}
                {trip.intro && <p className="trip-admin-intro">{trip.intro}</p>}
                <div className="trip-stop-list">
                  {(trip.stops || []).length === 0 ? (
                    <p className="trip-no-stops">No stops yet.</p>
                  ) : (
                    getSortedStops(trip).map((stop) => (
                      <div
                        key={stop.id}
                        className={`trip-stop-row ${String(draggingStopId) === String(stop.id) ? 'dragging' : ''} ${String(dragOverStopId) === String(stop.id) ? 'drag-over' : ''}`}
                        draggable={reorderingTripId !== String(trip.id)}
                        onDragStart={(e) => {
                          setDraggingStopId(String(stop.id));
                          e.dataTransfer.setData('text/plain', String(stop.id));
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverStopId(String(stop.id));
                          e.dataTransfer.dropEffect = 'move';
                        }}
                        onDragLeave={() => {
                          if (String(dragOverStopId) === String(stop.id)) setDragOverStopId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const draggedId = e.dataTransfer.getData('text/plain');
                          handleReorderStops(trip, draggedId, stop.id);
                        }}
                        onDragEnd={() => {
                          setDraggingStopId(null);
                          setDragOverStopId(null);
                        }}
                      >
                        <div>
                          <strong>{Number(stop.position) + 1}. {stop.title}</strong>
                          <div className="entry-date">{stop.date || 'No date'} - ({stop.lat}, {stop.lng})</div>
                          <div className="entry-date">Drag to reorder</div>
                        </div>
                        <div className="entry-actions">
                          <button onClick={() => handleEditStop(trip, stop)} className="btn btn-secondary btn-sm">Edit Stop</button>
                          <button onClick={() => handleDeleteStop(stop.id)} className="btn btn-danger btn-sm">Delete Stop</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {showTripModal && (
        <div className="modal" onClick={() => setShowTripModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingTrip ? 'Edit Trip' : 'New Trip'}</h3>
              <button type="button" className="close-btn" onClick={() => setShowTripModal(false)}>×</button>
            </div>
            <form onSubmit={handleSaveTrip}>
              <div className="input-group">
                <label>Trip Title</label>
                <input type="text" value={tripForm.title} onChange={(e) => setTripForm({ ...tripForm, title: e.target.value })} required />
              </div>
              <div className="input-group">
                <label>Period</label>
                <input type="text" value={tripForm.period} onChange={(e) => setTripForm({ ...tripForm, period: e.target.value })} placeholder="e.g. Summer 2024" />
              </div>
              <div className="input-group">
                <label>Summary</label>
                <input type="text" value={tripForm.summary} onChange={(e) => setTripForm({ ...tripForm, summary: e.target.value })} placeholder="Short one-line summary" />
              </div>
              <div className="input-group">
                <label>Trip Introduction</label>
                <textarea
                  value={tripForm.intro}
                  onChange={(e) => setTripForm({ ...tripForm, intro: e.target.value })}
                  rows={8}
                  placeholder="Write a simple trip description..."
                />
              </div>
              <div className="input-group">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={tripForm.is_published}
                    onChange={(e) => setTripForm({ ...tripForm, is_published: e.target.checked })}
                  />
                  Publish this trip (show on public page)
                </label>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowTripModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingTrip ? 'Update Trip' : 'Create Trip'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showStopModal && (
        <div className="modal" onClick={() => setShowStopModal(false)}>
          <div className="modal-content modal-content-editor" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingStop ? 'Edit Stop' : 'New Stop'} {selectedTripForStop ? `- ${selectedTripForStop.title}` : ''}</h3>
              <button type="button" className="close-btn" onClick={() => setShowStopModal(false)}>×</button>
            </div>
            <form onSubmit={handleSaveStop}>
              <div className="input-group">
                <label>Date</label>
                <input type="date" value={stopForm.date} onChange={(e) => setStopForm({ ...stopForm, date: e.target.value })} />
              </div>
              <div className="input-group">
                <label>Search city/place</label>
                <div className="stop-search-row">
                  <input
                    type="text"
                    value={stopSearchQuery}
                    onChange={(e) => setStopSearchQuery(e.target.value)}
                    placeholder="e.g. Florence, Italy"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={stopSearchLoading}
                    onClick={handleSearchStopLocation}
                  >
                    {stopSearchLoading ? 'Searching...' : 'Search'}
                  </button>
                </div>
                {stopSearchError && <p className="stop-search-error">{stopSearchError}</p>}
                {stopSearchLoading && !stopSearchError && (
                  <p className="stop-search-info">Searching places...</p>
                )}
                {stopSearchResults.length > 0 && (
                  <div className="stop-search-results">
                    {stopSearchResults.map((result) => (
                      <button
                        type="button"
                        key={`${result.place_id}-${result.osm_id}`}
                        className="stop-search-result-item"
                        onClick={() => handlePickSearchResult(result)}
                      >
                        <strong>{result.display_name?.split(',')[0] || 'Selected place'}</strong>
                        <span>{result.display_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="stop-preview-box">
                <div className="stop-preview-heading">Pin picker (click map or drag pin)</div>
                <StopLocationPickerMap
                  lat={hasValidStopCoordinates ? previewLat : null}
                  lng={hasValidStopCoordinates ? previewLng : null}
                  onPick={(latValue, lngValue) =>
                    setStopForm((prev) => ({
                      ...prev,
                      lat: latValue.toFixed(6),
                      lng: lngValue.toFixed(6)
                    }))
                  }
                />
                {hasValidStopCoordinates ? (
                  <p className="stop-preview-coords">Lat: {previewLat.toFixed(6)} | Lng: {previewLng.toFixed(6)}</p>
                ) : (
                  <p className="stop-preview-help">Click the map to place a pin and auto-fill coordinates.</p>
                )}
              </div>
              <div className="input-group">
                <label>Short Note</label>
                <input type="text" value={stopForm.note} onChange={(e) => setStopForm({ ...stopForm, note: e.target.value })} placeholder="e.g. Best sunset point in city" />
              </div>
              <div className="input-group">
                <label>Details (what to see/eat/tips)</label>
                <MarkdownEditor
                  value={stopForm.details}
                  onChange={(v) => setStopForm({ ...stopForm, details: v })}
                  minHeight={280}
                  onUploadImage={handleUploadContentImage}
                  uploadDisabled={contentImageUploading}
                />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowStopModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingStop ? 'Update Stop' : 'Create Stop'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
