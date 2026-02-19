#!/bin/bash

echo "🔒 Setting up SSL certificates with Let's Encrypt..."
echo ""

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "❌ ERROR: .env file not found. Please run ./start.sh first."
    exit 1
fi

# Load environment variables
source .env 2>/dev/null || true

# Check if domain is set
if [ -z "$DOMAIN" ] || [ "$DOMAIN" = "yourdomain.com" ]; then
    echo "❌ ERROR: DOMAIN not set in .env file"
    echo "   Please set DOMAIN=yourdomain.com in your .env file"
    exit 1
fi

# Check if email is set (optional but recommended)
if [ -z "$EMAIL" ] || [ "$EMAIL" = "your-email@example.com" ]; then
    echo "⚠️  WARNING: EMAIL not set in .env file"
    echo "   It's recommended to set EMAIL for certificate expiration notifications"
    read -p "Continue without email? (y/N) " decision
    if [ "$decision" != "Y" ] && [ "$decision" != "y" ]; then
        exit 1
    fi
    EMAIL=""
fi

echo "📋 Configuration:"
echo "   Domain: $DOMAIN"
if [ -n "$EMAIL" ]; then
    echo "   Email: $EMAIL"
fi
echo ""

# Create certbot directories
mkdir -p certbot/conf
mkdir -p certbot/www

# Ensure nginx starts with init config (HTTP only) for certificate challenge
if [ ! -f "certbot/conf/live/$DOMAIN/fullchain.pem" ]; then
    echo "📝 Setting up initial nginx configuration for certificate challenge..."
    cp nginx/nginx-init.conf nginx/nginx.conf
fi

# Check if certificates already exist
if [ -d "certbot/conf/live/$DOMAIN" ]; then
    echo "⚠️  Certificates already exist for $DOMAIN"
    read -p "Do you want to renew/recreate them? (y/N) " decision
    if [ "$decision" != "Y" ] && [ "$decision" != "y" ]; then
        echo "Using existing certificates..."
        # Create SSL-enabled nginx config from template
        cat > /tmp/nginx-ssl.conf << 'NGINX_EOF'
# HTTP server - redirects to HTTPS
server {
    listen 80;
    server_name _;
    
    # Allow Let's Encrypt challenges
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    
    # Redirect all other HTTP traffic to HTTPS
    location / {
        return 301 https://$host$request_uri;
    }
}

# HTTPS server
server {
    listen 443 ssl http2;
    server_name _;
    
    # SSL certificates
    ssl_certificate /etc/letsencrypt/live/DOMAIN_PLACEHOLDER/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/DOMAIN_PLACEHOLDER/privkey.pem;
    
    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    
    # Proxy settings
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    
    # Frontend
    location / {
        proxy_pass http://frontend:80;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_cache_bypass $http_upgrade;
    }
    
    # Backend API
    location /api {
        proxy_pass http://backend:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_cache_bypass $http_upgrade;
    }
}
NGINX_EOF
        sed "s/DOMAIN_PLACEHOLDER/$DOMAIN/g" /tmp/nginx-ssl.conf > nginx/nginx.conf
        rm -f /tmp/nginx-ssl.conf
        docker compose restart nginx
        echo "✅ SSL setup complete!"
        exit 0
    fi
fi

# Ensure nginx starts with init config (HTTP only) for certificate challenge
# The init config is already set up in docker-compose

echo "📦 Starting services for certificate generation..."
docker compose up -d nginx frontend backend

echo ""
echo "⏳ Waiting for services to be ready..."
sleep 10

# Verify nginx is serving the webroot
echo "🔍 Verifying nginx webroot setup..."
docker compose exec nginx mkdir -p /var/www/certbot
docker compose exec nginx chmod -R 755 /var/www/certbot

# Test webroot accessibility
test_file="test-$(date +%s).txt"
echo "test" | docker compose exec -T nginx tee /var/www/certbot/$test_file > /dev/null
if curl -s "http://$DOMAIN/.well-known/acme-challenge/$test_file" | grep -q "test"; then
    echo "✅ Webroot is accessible"
    docker compose exec nginx rm -f /var/www/certbot/$test_file
else
    echo "⚠️  Warning: Webroot might not be accessible from internet"
    echo "   This might still work if DNS is properly configured"
    docker compose exec nginx rm -f /var/www/certbot/$test_file
fi

echo ""
echo "🔐 Requesting SSL certificate from Let's Encrypt..."
echo ""

# Remove any existing renewal configs for this domain to force new certificate
if [ -f "certbot/conf/renewal/$DOMAIN.conf" ]; then
    echo "🗑️  Removing existing renewal configuration..."
    rm -f "certbot/conf/renewal/$DOMAIN.conf"
fi

# Prepare domain args
domain_args="-d $DOMAIN"

# Prepare email arg
if [ -n "$EMAIL" ]; then
    email_arg="--email $EMAIL"
else
    email_arg="--register-unsafely-without-email"
fi

# Request certificate - use certonly with webroot method
# Override the default entrypoint to run certonly directly
echo "Running certbot command..."
certbot_output=$(docker compose run --rm --entrypoint "" certbot sh -c "\
    certbot certonly \
    --webroot \
    --webroot-path=/var/www/certbot \
    $email_arg \
    $domain_args \
    --rsa-key-size 4096 \
    --agree-tos \
    --non-interactive \
    --force-renewal" 2>&1)

certbot_exit_code=$?

# Display certbot output
echo "$certbot_output"

if [ $certbot_exit_code -eq 0 ]; then
    echo ""
    echo "✅ Certificate obtained successfully!"
    
    # Create SSL-enabled nginx config
    cat > /tmp/nginx-ssl.conf << 'NGINX_EOF'
# HTTP server - redirects to HTTPS
server {
    listen 80;
    server_name _;
    
    # Allow Let's Encrypt challenges
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    
    # Redirect all other HTTP traffic to HTTPS
    location / {
        return 301 https://$host$request_uri;
    }
}

# HTTPS server
server {
    listen 443 ssl http2;
    server_name _;
    
    # SSL certificates
    ssl_certificate /etc/letsencrypt/live/DOMAIN_PLACEHOLDER/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/DOMAIN_PLACEHOLDER/privkey.pem;
    
    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    
    # Proxy settings
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    
    # Frontend
    location / {
        proxy_pass http://frontend:80;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_cache_bypass $http_upgrade;
    }
    
    # Backend API
    location /api {
        proxy_pass http://backend:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_cache_bypass $http_upgrade;
    }
}
NGINX_EOF
    sed "s/DOMAIN_PLACEHOLDER/$DOMAIN/g" /tmp/nginx-ssl.conf > nginx/nginx.conf
    rm -f /tmp/nginx-ssl.conf
    
    # Reload nginx
    echo "🔄 Reloading nginx with SSL configuration..."
    docker compose restart nginx
    
    echo ""
    echo "✅ SSL setup complete!"
    echo ""
    echo "📍 Your journal is now available at:"
    echo "   - https://$DOMAIN"
    echo "   - https://$DOMAIN/admin/login"
    echo ""
    echo "🔒 Certificates will auto-renew every 12 hours"
else
    echo ""
    echo "❌ Failed to obtain certificate."
    echo ""
    echo "Common issues and solutions:"
    echo ""
    echo "1. DNS not pointing to your server:"
    echo "   Check: dig $DOMAIN"
    echo "   The A record should point to your server's public IP"
    echo ""
    echo "2. Port 80 not accessible from internet:"
    echo "   Check: curl -I http://$DOMAIN/.well-known/acme-challenge/test"
    echo "   Ensure port 80 is forwarded on your router"
    echo ""
    echo "3. Firewall blocking ports:"
    echo "   Check: sudo ufw status"
    echo "   Ensure ports 80 and 443 are open"
    echo ""
    echo "4. Nginx not serving webroot:"
    echo "   Check: docker compose logs nginx"
    echo "   Verify nginx is running and configured correctly"
    echo ""
    echo "5. Rate limiting (if you've tried multiple times):"
    echo "   Let's Encrypt has rate limits. Wait a few hours or use --staging for testing"
    echo ""
    echo "For more details, check the certbot output above."
    exit 1
fi

