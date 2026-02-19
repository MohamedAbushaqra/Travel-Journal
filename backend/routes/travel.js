const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');

function parseNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function parsePublishedFlag(value) {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === 1 || value === '1') return 1;
  if (value === 0 || value === '0') return 0;
  return 1;
}

function mapTripRowsWithStops(trips, stops) {
  return trips.map((trip) => ({
    ...trip,
    is_published: Boolean(trip.is_published),
    stops: stops
      .filter((stop) => stop.trip_id === trip.id)
      .map((stop) => ({
        ...stop,
        id: String(stop.id),
        trip_id: String(stop.trip_id)
      })),
    id: String(trip.id)
  }));
}

// Public: get all trips with their stops
router.get('/trips', (req, res) => {
  db.all('SELECT * FROM travel_trips WHERE is_published = 1 ORDER BY created_at DESC', (tripErr, trips) => {
    if (tripErr) return res.status(500).json({ error: 'Database error' });
    db.all('SELECT * FROM travel_stops ORDER BY position ASC, date ASC, id ASC', (stopErr, stops) => {
      if (stopErr) return res.status(500).json({ error: 'Database error' });
      res.json(mapTripRowsWithStops(trips, stops));
    });
  });
});

// Admin: get all trips including drafts
router.get('/trips/admin', authenticateToken, (req, res) => {
  db.all('SELECT * FROM travel_trips ORDER BY created_at DESC', (tripErr, trips) => {
    if (tripErr) return res.status(500).json({ error: 'Database error' });
    db.all('SELECT * FROM travel_stops ORDER BY position ASC, date ASC, id ASC', (stopErr, stops) => {
      if (stopErr) return res.status(500).json({ error: 'Database error' });
      res.json(mapTripRowsWithStops(trips, stops));
    });
  });
});

// Admin: create trip
router.post('/trips', authenticateToken, (req, res) => {
  const { title, period, summary, intro, is_published } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Trip title is required' });
  const publishedFlag = parsePublishedFlag(is_published);

  db.run(
    'INSERT INTO travel_trips (title, period, summary, intro, is_published) VALUES (?, ?, ?, ?, ?)',
    [title.trim(), period ?? '', summary ?? '', intro ?? '', publishedFlag],
    function(err) {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.status(201).json({ id: String(this.lastID) });
    }
  );
});

// Admin: update trip
router.put('/trips/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { title, period, summary, intro, is_published } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Trip title is required' });
  const publishedFlag = parsePublishedFlag(is_published);

  db.run(
    'UPDATE travel_trips SET title = ?, period = ?, summary = ?, intro = ?, is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [title.trim(), period ?? '', summary ?? '', intro ?? '', publishedFlag, id],
    function(err) {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (this.changes === 0) return res.status(404).json({ error: 'Trip not found' });
      res.json({ success: true });
    }
  );
});

// Admin: delete trip + stops
router.delete('/trips/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM travel_stops WHERE trip_id = ?', [id], (stopErr) => {
    if (stopErr) return res.status(500).json({ error: 'Database error' });
    db.run('DELETE FROM travel_trips WHERE id = ?', [id], function(err) {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (this.changes === 0) return res.status(404).json({ error: 'Trip not found' });
      res.json({ success: true });
    });
  });
});

// Admin: add stop to trip
router.post('/trips/:tripId/stops', authenticateToken, (req, res) => {
  const { tripId } = req.params;
  const { title, date, lat, lng, note, details, position } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Stop title is required' });
  const latNum = parseNumber(lat);
  const lngNum = parseNumber(lng);
  if (latNum === null || lngNum === null) return res.status(400).json({ error: 'Valid latitude and longitude are required' });
  const posNum = parseNumber(position);

  db.get('SELECT id FROM travel_trips WHERE id = ?', [tripId], (tripErr, trip) => {
    if (tripErr) return res.status(500).json({ error: 'Database error' });
    if (!trip) return res.status(404).json({ error: 'Trip not found' });

    const runInsert = (resolvedPosition) => {
      db.run(
        `INSERT INTO travel_stops (trip_id, title, date, lat, lng, note, details, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [tripId, title.trim(), date ?? '', latNum, lngNum, note ?? '', details ?? '', resolvedPosition],
        function(err) {
          if (err) return res.status(500).json({ error: 'Database error' });
          res.status(201).json({ id: String(this.lastID) });
        }
      );
    };

    if (posNum !== null) {
      runInsert(posNum);
      return;
    }

    db.get('SELECT COALESCE(MAX(position), -1) AS maxPos FROM travel_stops WHERE trip_id = ?', [tripId], (posErr, row) => {
      if (posErr) return res.status(500).json({ error: 'Database error' });
      runInsert((row?.maxPos ?? -1) + 1);
    });
  });
});

// Admin: update stop
router.put('/stops/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { title, date, lat, lng, note, details, position } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Stop title is required' });
  const latNum = parseNumber(lat);
  const lngNum = parseNumber(lng);
  const posNum = parseNumber(position);
  if (latNum === null || lngNum === null) return res.status(400).json({ error: 'Valid latitude and longitude are required' });
  if (posNum === null) return res.status(400).json({ error: 'Position is required' });

  db.run(
    `UPDATE travel_stops
     SET title = ?, date = ?, lat = ?, lng = ?, note = ?, details = ?, position = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [title.trim(), date ?? '', latNum, lngNum, note ?? '', details ?? '', posNum, id],
    function(err) {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (this.changes === 0) return res.status(404).json({ error: 'Stop not found' });
      res.json({ success: true });
    }
  );
});

// Admin: delete stop
router.delete('/stops/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM travel_stops WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (this.changes === 0) return res.status(404).json({ error: 'Stop not found' });
    res.json({ success: true });
  });
});

module.exports = router;

