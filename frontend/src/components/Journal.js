import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MarkdownContent from './MarkdownContent';
import TravelRouteMap from './TravelRouteMap';
import './Journal.css';

const API_URL = process.env.REACT_APP_API_URL || '/api';

const Journal = ({ theme, onToggleTheme }) => {
  const [travelTrips, setTravelTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [selectedTravelStopId, setSelectedTravelStopId] = useState(null);
  const [shouldFocusSelectedStop, setShouldFocusSelectedStop] = useState(false);
  const [expandedStopImage, setExpandedStopImage] = useState(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [stopImages, setStopImages] = useState([]);

  useEffect(() => {
    fetchTravelTrips();
  }, []);

  const fetchTravelTrips = async () => {
    try {
      const response = await axios.get(`${API_URL}/travel/trips`);
      const trips = response.data || [];
      setTravelTrips(trips);
      if (trips.length > 0) {
        const firstTrip = trips[0];
        setSelectedTripId(String(firstTrip.id));
        setSelectedTravelStopId(firstTrip.stops?.[0]?.id ? String(firstTrip.stops[0].id) : null);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching travel trips:', error);
      setTravelTrips([]);
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const selectedTrip = travelTrips.find((trip) => String(trip.id) === String(selectedTripId)) || travelTrips[0];
  const selectedTripStops = selectedTrip?.stops || [];
  const selectedTravelStop = selectedTripStops.find((stop) => String(stop.id) === String(selectedTravelStopId)) || selectedTripStops[0];
  const selectedStopMapUrl = selectedTravelStop
    ? `https://www.openstreetmap.org/?mlat=${selectedTravelStop.lat}&mlon=${selectedTravelStop.lng}#map=6/${selectedTravelStop.lat}/${selectedTravelStop.lng}`
    : 'https://www.openstreetmap.org';

  useEffect(() => {
    if (!selectedTrip?.stops?.length) return;
    setSelectedTravelStopId(String(selectedTrip.stops[0].id));
    setShouldFocusSelectedStop(false);
  }, [selectedTripId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleStopDetailsImageClick = (e) => {
    const target = e.target;
    if (target && target.tagName === 'IMG' && target.src) {
      // Find all images within the markdown content
      const container = e.currentTarget;
      const images = Array.from(container.querySelectorAll('img')).map(img => img.src);
      
      setStopImages(images);
      setCurrentImageIndex(images.indexOf(target.src));
      setExpandedStopImage(target.src);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!expandedStopImage || stopImages.length === 0) return;
      
      if (e.key === 'ArrowRight') {
        const nextIndex = (currentImageIndex + 1) % stopImages.length;
        setCurrentImageIndex(nextIndex);
        setExpandedStopImage(stopImages[nextIndex]);
      } else if (e.key === 'ArrowLeft') {
        const prevIndex = (currentImageIndex - 1 + stopImages.length) % stopImages.length;
        setCurrentImageIndex(prevIndex);
        setExpandedStopImage(stopImages[prevIndex]);
      } else if (e.key === 'Escape') {
        setExpandedStopImage(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedStopImage, currentImageIndex, stopImages]);

  if (loading) {
    return (
      <div className="journal">
        <div className="loading">Loading...</div>
      </div>
    );
  }

  return (
    <div className="journal">
      <header className="journal-header">
        <nav className="journal-nav">
          <div className="journal-brand">
            <span className="journal-logo">Travel Journal</span>
            <span className="journal-tagline">Your travel adventures</span>
          </div>
          <div className="nav-tabs">
            <button type="button" className="nav-tab nav-tab-theme" onClick={onToggleTheme}>
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
            <a href="/admin" className="nav-tab nav-tab-link">Admin Panel</a>
          </div>
        </nav>
      </header>

      <main className="journal-main">
        <div className="journal-container">
          <div className="entries-section">
            <h2 className="section-title">Trips &amp; Itineraries</h2>

            <div className="hobbies-columns">
              <section className="hobbies-trips-column card-mod">
                <p className="trips-intro-text">
                  Explore your travel adventures. Pick a trip, then explore stops, route, and notes.
                </p>
                <p className="travel-map-intro">Pick a trip, then explore stops, route, and notes.</p>

                <div className="trip-list">
                  {travelTrips.length === 0 ? (
                    <div className="empty-state">
                      <h3>No trips yet</h3>
                      <p>Create your first trip from the admin panel!</p>
                    </div>
                  ) : (
                    travelTrips.map((trip) => (
                      <button
                        key={trip.id}
                        type="button"
                        className={`trip-list-item ${String(selectedTripId) === String(trip.id) ? 'active' : ''}`}
                        onClick={() => setSelectedTripId(String(trip.id))}
                      >
                        <span className="trip-list-title">{trip.title}</span>
                        <span className="trip-list-period">{trip.period}</span>
                        <span className="trip-list-summary">{trip.summary}</span>
                      </button>
                    ))
                  )}
                </div>

                <div className="selected-trip-panel">
                  <h3 className="selected-trip-title">{selectedTrip?.title || 'No trip selected'}</h3>
                  <p className="selected-trip-summary">{selectedTrip?.intro || 'Add trips from the Admin panel to show them here.'}</p>

                  <div className="travel-map-layout">
                    <div className="travel-map-sticky-container">
                      <div className="travel-map-frame-wrap">
                        {selectedTripStops.length > 0 ? (
                          <TravelRouteMap
                            stops={selectedTripStops}
                            selectedStopId={selectedTravelStopId}
                            onSelectStop={(id) => {
                              setShouldFocusSelectedStop(true);
                              setSelectedTravelStopId(String(id));
                            }}
                            focusSelectedStop={shouldFocusSelectedStop}
                          />
                        ) : (
                          <div className="travel-map-empty">No stops defined for this trip yet.</div>
                        )}
                      </div>
                      {selectedTravelStop && (
                        <div className="travel-map-link-container">
                          <a className="travel-open-map-link" href={selectedStopMapUrl} target="_blank" rel="noopener noreferrer">
                            Open selected stop in OpenStreetMap
                          </a>
                        </div>
                      )}
                    </div>
                    <div className="travel-itinerary-list">
                      {selectedTripStops.map((stop, index) => (
                        <React.Fragment key={stop.id}>
                          <button
                            type="button"
                            className={`travel-stop-item ${String(selectedTravelStopId) === String(stop.id) ? 'active' : ''}`}
                            onClick={() => {
                              setShouldFocusSelectedStop(true);
                              setSelectedTravelStopId(String(stop.id));
                            }}
                          >
                            <span className="travel-stop-day">Stop {index + 1}</span>
                            <span className="travel-stop-title">{stop.title}</span>
                            <span className="travel-stop-date">{formatDate(stop.date)}</span>
                            <span className="travel-stop-note">{stop.note}</span>
                          </button>
                          {String(selectedTravelStopId) === String(stop.id) && stop.details && (
                            <div className="selected-stop-details card-mod inline-details">
                              <h4>About {stop.title}</h4>
                              <div className="entry-content stop-details-content" onClick={handleStopDetailsImageClick}>
                                <MarkdownContent content={stop.details} />
                              </div>
                            </div>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>


                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      {expandedStopImage && (
        <div className="image-lightbox" role="dialog" aria-modal="true" onClick={() => setExpandedStopImage(null)}>
          <button
            type="button"
            className="image-lightbox-close"
            onClick={(e) => {
              e.stopPropagation();
              setExpandedStopImage(null);
            }}
            aria-label="Close image preview"
          >
            ×
          </button>
          
          {stopImages.length > 1 && (
            <button
              type="button"
              className="image-lightbox-nav prev"
              onClick={(e) => {
                e.stopPropagation();
                const prevIndex = (currentImageIndex - 1 + stopImages.length) % stopImages.length;
                setCurrentImageIndex(prevIndex);
                setExpandedStopImage(stopImages[prevIndex]);
              }}
              aria-label="Previous image"
            >
              ‹
            </button>
          )}

          <img
            src={expandedStopImage}
            alt="Stop full preview"
            className="image-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />

          {stopImages.length > 1 && (
            <button
              type="button"
              className="image-lightbox-nav next"
              onClick={(e) => {
                e.stopPropagation();
                const nextIndex = (currentImageIndex + 1) % stopImages.length;
                setCurrentImageIndex(nextIndex);
                setExpandedStopImage(stopImages[nextIndex]);
              }}
              aria-label="Next image"
            >
              ›
            </button>
          )}
          
          {stopImages.length > 1 && (
            <div className="image-lightbox-counter" onClick={(e) => e.stopPropagation()}>
              {currentImageIndex + 1} / {stopImages.length}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Journal;
