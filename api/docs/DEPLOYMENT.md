# 🎯 TIME SLOT ENGINE - Deployment Guide for Hostinger Shared Hosting

## Quick Deployment Steps

### 1. Prepare Your Local Environment

```bash
# Clone or download the project
cd /path/to/your/project

# Install dependencies
composer install --no-dev --optimize-autoloader

# Generate optimized autoloader
composer dump-autoload --optimize --classmap-authoritative

# Create production environment file
cp .env.example .env
```

### 2. Configure Environment Variables (.env)

```bash
# Update these values with your Hostinger details:
DB_HOST=localhost
DB_NAME=u123456789_timeslots          # Your Hostinger database name
DB_USERNAME=u123456789_user           # Your Hostinger database user
DB_PASSWORD=your_secure_password      # Your database password

# Update with your domain
CORS_ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

### 3. Database Setup on Hostinger

#### A. Access Hostinger Control Panel

1. Login to your Hostinger account
2. Go to **Hosting** → **Manage**
3. Click on **Databases** in the sidebar

#### B. Create Database

1. Click **Create Database**
2. Database name: `timeslots` (will become `u123456789_timeslots`)
3. Username: `timeslot_user` (will become `u123456789_user`)
4. Generate a strong password
5. Click **Create**

#### C. Import Schema

1. Click **Enter phpMyAdmin** next to your database
2. Select your database from the left sidebar
3. Click **Import** tab
4. Choose file: `database/migrations/001_create_time_slots_schema.sql`
5. Click **Go** to execute

### 4. File Upload to Hostinger

#### A. Using File Manager (Recommended for beginners)

1. In Hostinger control panel, go to **File Manager**
2. Navigate to `public_html` (or your domain folder)
3. Create a new folder: `api` (your API will be at yourdomain.com/api/)
4. Upload all files EXCEPT:
   - `.git/` folder
   - `vendor/` folder (we'll regenerate this)
   - `composer.lock`
   - Local `.env` file

#### B. Using FTP/SFTP (Recommended for developers)

```bash
# Using FileZilla or similar FTP client
Host: ftp.yourdomain.com
Username: your_ftp_username
Password: your_ftp_password
Port: 21 (FTP) or 22 (SFTP)

# Upload structure:
public_html/
├── api/                          # Your API folder
│   ├── public/                   # Web-accessible files
│   │   ├── index.php            # Entry point
│   │   └── .htaccess            # URL rewriting
│   ├── src/                     # Source code
│   ├── storage/                 # Cache & logs
│   ├── database/                # Migration files
│   ├── composer.json            # Dependencies
│   └── .env                     # Environment config
```

### 5. Install Composer Dependencies on Hostinger

#### A. Using SSH (if available on your plan)

```bash
# Connect via SSH
ssh u123456789@yourdomain.com

# Navigate to your API folder
cd public_html/api

# Install Composer (one-time setup)
curl -sS https://getcomposer.org/installer | php
alias composer='php composer.phar'

# Install dependencies
composer install --no-dev --optimize-autoloader
composer dump-autoload --optimize --classmap-authoritative
```

#### B. Alternative: Upload Pre-Built Vendor Folder

If SSH is not available:

```bash
# On your local machine:
composer install --no-dev --optimize-autoloader
composer dump-autoload --optimize --classmap-authoritative

# Then upload the entire 'vendor/' folder via FTP
# Note: This may take a while due to many small files
```

### 6. Set Up Directory Permissions

```bash
# Via SSH or through File Manager permissions:
chmod 755 public/
chmod 755 storage/
chmod 777 storage/cache/
chmod 777 storage/logs/
chmod 644 .env
chmod 644 composer.json
```

### 7. Configure URL Rewriting (.htaccess)

Ensure `public/.htaccess` contains:

```apache
RewriteEngine On

# Handle CORS preflight requests
RewriteCond %{REQUEST_METHOD} OPTIONS
RewriteRule ^(.*)$ $1 [R=200,L]

# Route all requests to index.php
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.php [QSA,L]

# Security headers
<IfModule mod_headers.c>
    Header always set X-Content-Type-Options nosniff
    Header always set X-Frame-Options DENY
    Header always set X-XSS-Protection "1; mode=block"
    Header always set Referrer-Policy "strict-origin-when-cross-origin"
    Header always set Content-Security-Policy "default-src 'self'"
</IfModule>

# Deny access to sensitive files
<Files ~ "^(\.env|composer\.json|composer\.lock)$">
    Order allow,deny
    Deny from all
</Files>

# Prevent access to vendor and src directories
RedirectMatch 403 ^.*/vendor/.*$
RedirectMatch 403 ^.*/src/.*$
RedirectMatch 403 ^.*/storage/(?!cache|logs).*$
```

### 8. Test Your Deployment

#### A. Health Check

Visit: `https://yourdomain.com/api/v1/health`
Expected response:

```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-01T12:00:00+00:00",
    "database": "connected",
    "cache": "operational"
  }
}
```

#### B. API Endpoints Test

```bash
# Test slot creation
curl -X POST https://yourdomain.com/api/v1/provider/test123/slots \
  -H "Content-Type: application/json" \
  -d '{
    "slot_date": "2024-01-15",
    "start_time": "09:00",
    "duration_minutes": 60,
    "slot_type": "BOOKING"
  }'

# Test slot retrieval
curl https://yourdomain.com/api/v1/provider/test123/slots/2024-01-15
```

### 9. Production Optimizations

#### A. PHP Configuration (php.ini or .htaccess)

```ini
# Add to .htaccess if allowed:
php_value memory_limit 128M
php_value max_execution_time 30
php_value max_input_time 30
php_value post_max_size 8M
php_value upload_max_filesize 2M

# Enable OPcache if available
php_value opcache.enable 1
php_value opcache.memory_consumption 64
php_value opcache.max_accelerated_files 2000
```

#### B. Caching Setup

```bash
# Ensure cache directories exist and are writable
mkdir -p storage/cache/gravitational
mkdir -p storage/cache/slots
mkdir -p storage/cache/optimization
chmod 777 storage/cache -R
```

#### C. Log Rotation Setup

```bash
# Create log rotation script (optional)
cat > rotate_logs.php << 'EOF'
<?php
// Simple log rotation for shared hosting
$logDir = __DIR__ . '/storage/logs';
$maxSize = 10 * 1024 * 1024; // 10MB
$maxFiles = 5;

$files = glob($logDir . '/*.log');
foreach ($files as $file) {
    if (filesize($file) > $maxSize) {
        // Rotate logs
        for ($i = $maxFiles - 1; $i > 0; $i--) {
            $old = $file . '.' . $i;
            $new = $file . '.' . ($i + 1);
            if (file_exists($old)) rename($old, $new);
        }
        rename($file, $file . '.1');
        touch($file);
    }
}
EOF
```

### 10. Security Checklist

- [ ] `.env` file is protected from web access
- [ ] Database credentials are secure and unique
- [ ] CORS origins are properly configured
- [ ] File permissions are restrictive (755/644)
- [ ] Sensitive directories are blocked via .htaccess
- [ ] SSL certificate is active
- [ ] Error reporting is disabled in production
- [ ] Debug mode is disabled

### 11. Monitoring Setup

#### A. Basic Health Monitoring

Add this to your cron jobs (if available):

```bash
# Check every 5 minutes
*/5 * * * * curl -s https://yourdomain.com/api/v1/health > /dev/null
```

#### B. Log Monitoring

```bash
# Check for errors daily
0 6 * * * tail -100 /path/to/storage/logs/app.log | grep ERROR | mail -s "API Errors" your@email.com
```

### 12. Backup Strategy

#### A. Database Backup

```bash
# Add to daily cron (if SSH available)
0 2 * * * mysqldump -u username -ppassword database_name > backup_$(date +%Y%m%d).sql
```

#### B. File Backup

```bash
# Weekly file backup
0 3 * * 0 tar -czf api_backup_$(date +%Y%m%d).tar.gz /path/to/api/
```

### 13. Troubleshooting Common Issues

#### A. "Composer not found" Error

```bash
# Install Composer manually
curl -sS https://getcomposer.org/installer | php
mv composer.phar /usr/local/bin/composer
```

#### B. "Permission denied" Errors

```bash
# Fix permissions
find . -type f -exec chmod 644 {} \;
find . -type d -exec chmod 755 {} \;
chmod 777 storage/cache storage/logs
```

#### C. "Database connection failed"

- Verify database credentials in .env
- Check if database exists in Hostinger panel
- Ensure database user has proper permissions

#### D. "404 Not Found" for API endpoints

- Check .htaccess file exists in public/
- Verify RewriteEngine is enabled
- Ensure mod_rewrite is available

### 14. Performance Monitoring

Monitor these metrics:

- Response times (should be < 500ms)
- Database query count (< 10 per request)
- Memory usage (< 64MB per request)
- Cache hit ratio (> 80%)

### 🎯 Deployment Complete!

Your Time Slot Engine API should now be running at:
`https://yourdomain.com/api/v1/`

## Next Steps

1. Test all endpoints thoroughly
2. Set up monitoring and alerts
3. Configure automated backups
4. Plan for scaling if needed
5. Document your API for clients

## Support

- Check logs in `storage/logs/`
- Monitor health endpoint regularly
- Review Hostinger documentation for platform-specific issues
