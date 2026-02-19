require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const isProduction = process.env.NODE_ENV === 'production';

// Validate required environment variables in production only
if (isProduction && !process.env.JWT_SECRET) {
  console.error('ERROR: Missing required environment variable in production: JWT_SECRET');
  console.error('Please set JWT_SECRET in your .env file or docker compose configuration');
  process.exit(1);
}

// ADMIN_USERNAME and ADMIN_PASSWORD are optional - users can sign up via web interface
if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
  console.log('Note: ADMIN_USERNAME and ADMIN_PASSWORD not set. Users can sign up via the web interface.');
}

const path = require('path');
const db = require('./database');
const authRoutes = require('./routes/auth');
const travelRoutes = require('./routes/travel');
const uploadsRoutes = require('./routes/uploads');

const app = express();
const PORT = process.env.PORT || 3001;
app.set('trust proxy', true);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const localOriginRegex = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const authLimitPerWindow = Number.parseInt(process.env.AUTH_RATE_LIMIT_MAX || '12', 10);
const apiLimitPerWindow = Number.parseInt(process.env.API_RATE_LIMIT_MAX || '400', 10);

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser tools (curl, health checks) with no Origin header
    if (!origin) return callback(null, true);
    
    // In production, if CORS_ORIGIN is not set, allow all origins (since frontend/backend are served through nginx reverse proxy)
    // This is safe because nginx handles routing and the backend is not directly exposed
    if (isProduction && allowedOrigins.length === 0) {
      return callback(null, true);
    }
    
    // In development, allow localhost
    if (!isProduction && allowedOrigins.length === 0) return callback(null, true);
    if (allowedOrigins.length === 0 && localOriginRegex.test(origin)) return callback(null, true);
    
    // If CORS_ORIGIN is explicitly set, use it
    if (allowedOrigins.length > 0) {
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    }
    
    // Default: allow (for reverse proxy setups)
    return callback(null, true);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type'],
  credentials: false
};

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number.isFinite(authLimitPerWindow) ? authLimitPerWindow : 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number.isFinite(apiLimitPerWindow) ? apiLimitPerWindow : 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' }
});

app.disable('x-powered-by');

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' } // allow serving uploaded images
}));
app.use(cors(corsOptions));
app.use(express.json({ limit: '750kb' }));
app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// Uploads: route first (POST /api/uploads/content), then static (GET /api/uploads/...)
app.use('/api/uploads', uploadsRoutes);
app.use('/api/uploads', express.static(path.join(__dirname, 'data', 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/travel', travelRoutes);

app.use((err, req, res, next) => {
  if (err && err.message && err.message.includes('CORS')) {
    return res.status(403).json({ error: 'CORS blocked request origin' });
  }
  return next(err);
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  if (isProduction && allowedOrigins.length === 0) {
    console.warn('Warning: CORS_ORIGIN is not set. Browser requests will be blocked by CORS policy.');
  }
});

// Graceful shutdown
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error(err.message);
    }
    console.log('Database connection closed.');
    process.exit(0);
  });
});

