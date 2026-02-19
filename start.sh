#!/bin/bash

set -e

show_usage() {
    echo "Usage: ./start.sh --local | --production"
    echo ""
    echo "  --local, -l        Start in local mode (no SSL setup)"
    echo "  --production, -p   Start in production mode and run setup-ssl.sh"
}

MODE=""
case "$1" in
    --local|-l)
        MODE="local"
        ;;
    --production|-p)
        MODE="production"
        ;;
    *)
        show_usage
        exit 1
        ;;
esac

echo "🚀 Starting Travel Journal Server..."
if [ "$MODE" = "local" ]; then
    echo "🏠 Local mode selected (no SSL setup)"
else
    echo "🌐 Production mode selected (SSL setup will run after containers start)"
fi
echo ""

# Preflight checks: Docker + Docker Compose + daemon
if ! command -v docker >/dev/null 2>&1; then
    echo "❌ ERROR: Docker is not installed or not in PATH."
    echo "Please install Docker Desktop (or Docker Engine) and try again."
    exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
    echo "❌ ERROR: Docker Compose plugin is not available."
    echo "Please install/enable Docker Compose v2 and try again."
    exit 1
fi

if ! docker info >/dev/null 2>&1; then
    echo "❌ ERROR: Docker daemon is not running."
    echo "Please start Docker and try again."
    exit 1
fi

# Check if .env exists in project root
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file with generated values..."
    cat > .env << EOF
JWT_SECRET=$(openssl rand -hex 32)
DOMAIN=yourdomain.com
EMAIL=your-email@example.com
EOF
    echo "✅ Created .env file"
    echo ""
    echo "ℹ️  Note: User will sign up via the web interface"
    if [ "$MODE" = "production" ]; then
        echo "⚠️  Please update DOMAIN and EMAIL in .env before SSL setup."
        echo ""
        read -p "Press Enter to continue after updating .env file..."
    fi
else
    echo "✅ Using existing .env file"
    echo ""
fi

# Load environment variables from .env
source .env 2>/dev/null || true

# JWT_SECRET is required only in production mode
if [ "$MODE" = "production" ] && [ -z "$JWT_SECRET" ]; then
    echo "❌ ERROR: Missing required environment variable in production:"
    echo "   - JWT_SECRET"
    echo ""
    echo "Please set JWT_SECRET in your .env file before starting in production mode."
    exit 1
fi

echo "🐳 Building and starting Docker containers..."
if [ "$MODE" = "local" ]; then
    docker compose -f docker-compose.local.yml up --build -d
else
    docker compose up --build -d
fi

echo ""
echo "✅ Travel Journal is starting up!"
echo ""

if [ "$MODE" = "local" ]; then
    echo "📍 Access your travel journal at:"
    echo "   - Signup/Login: http://localhost:2289"
    echo "   - Trips: http://localhost:2289/trips"
    echo ""
    echo "ℹ️  Create your account via the web interface"
    echo ""
    echo "📋 To view logs: docker compose -f docker-compose.local.yml logs -f"
    echo "🛑 To stop: docker compose -f docker-compose.local.yml down"
else
    if [ -n "$DOMAIN" ] && [ "$DOMAIN" != "yourdomain.com" ]; then
        echo "📍 Access your travel journal at:"
        echo "   - Signup/Login: https://$DOMAIN"
        echo "   - Trips: https://$DOMAIN/trips"
    else
        echo "📍 Access your travel journal at:"
        echo "   - Signup/Login: http://localhost:2289"
        echo "   - Trips: http://localhost:2289/trips"
    fi
    echo ""
    echo "ℹ️  Create your account via the web interface"
    echo "📋 To view logs: docker compose logs -f"
    echo "🛑 To stop: docker compose down"
    echo ""
    echo "🔒 Running SSL setup..."
    if ./setup-ssl.sh; then
        echo "✅ SSL setup finished."
    else
        echo "⚠️  setup-ssl.sh returned an error. Please review output above and run it again after fixing configuration."
    fi
fi
echo ""

