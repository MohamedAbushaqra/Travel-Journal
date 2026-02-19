const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// Use a data directory for the database
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'Travel_Journal.db');
const db = new sqlite3.Database(dbPath);

// Initialize database
db.serialize(() => {
  // Travel trips for itinerary section
  db.run(`CREATE TABLE IF NOT EXISTS travel_trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    period TEXT,
    summary TEXT,
    intro TEXT,
    is_published INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Travel stops linked to trips
  db.run(`CREATE TABLE IF NOT EXISTS travel_stops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    date TEXT,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    note TEXT,
    details TEXT,
    position INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(trip_id) REFERENCES travel_trips(id) ON DELETE CASCADE
  )`);

  // Create admin table (supports 1 user)
  db.run(`CREATE TABLE IF NOT EXISTS admin (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Add publish flag to existing travel_trips tables (for migrations)
  db.run(`ALTER TABLE travel_trips ADD COLUMN is_published INTEGER DEFAULT 1`, () => {});
  
  // Add created_at column to admin table if it doesn't exist (for migrations)
  db.run(`ALTER TABLE admin ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP`, () => {});
  
  console.log('Database initialized. User can sign up via the web interface.');
});

module.exports = db;

