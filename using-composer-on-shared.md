# 🎯 GHID COMPLET COMPOSER PENTRU ÎNCEPĂTORI

## 📋 **CE ESTE COMPOSER ȘI DE CE ÎL FOLOSIM?**

**Composer** este ca un "magazin de aplicații" pentru PHP. În loc să scrii tu tot codul de la zero, poți să "cumperi gratis" bucăți de cod gata făcute de alți programatori profesioniști.

### 🤔 **Analogie simplă:**

Să zicem că vrei să faci o tortă:

- **Fără Composer**: Faci singur făina, zahărul, oul, untul, etc. (FOARTE mult timp)
- **Cu Composer**: Cumperi ingrediente gata făcute din magazin (RAPID și sigur)

### ✨ **Ce probleme rezolvă Composer pentru noi:**

1. **📚 Librării Profesionale**:

   - Slim Framework = sistemul de "drumuri" pentru API-ul nostru
   - Monolog = sistemul de "jurnalizare" (să știm ce se întâmplă)
   - UUID = generarea de ID-uri unice pentru slot-uri

2. **🔒 Securitate**:

   - Librăriile sunt testate de mii de programatori
   - Primesc actualizări automate de securitate
   - Evităm bug-urile din codul scris de noi

3. **⚡ Viteză de Dezvoltare**:
   - În loc de 3 săptămâni să scriem totul → 3 zile cu Composer
   - Codul este standardizat și profesional
   - Alte echipe pot înțelege proiectul rapid

### 🏗️ **Cum funcționează în proiectul nostru:**

```
Proiectul nostru (Time Slot Engine)
├── Codul nostru propriu (src/)     ← Aici e logica gravitațională
└── Librării din Composer (vendor/) ← Aici sunt "ingredientele" externe
```

Acest ghid explică cum să instalezi și să folosești **Composer** pe **Hostinger shared hosting**, chiar dacă nu ai experiență anterioară cu el.

---

## 🏗️ **METODE DE INSTALARE COMPOSER (PENTRU ÎNCEPĂTORI)**

### **CE ÎNSEAMNĂ FIECARE METODĂ:**

**SSH** = poți scrie comenzi direct pe server (ca în filme cu hackerii) 🖥️
**File Manager** = interfață grafică ca Windows Explorer 📁  
**FTP** = program special pentru încărcarea fișierelor 📤

---

### **METODA 1: COMPOSER PE COMPUTERUL TĂU + ÎNCĂRCARE (RECOMANDATĂ)**

Aceasta este metoda **cea mai simplă** pentru începători:

**Pas 1: Instalează Composer pe computerul tău**

```bash
# Windows: Descarcă de pe https://getcomposer.org/Composer-Setup.exe
# Rulează installer-ul și urmează pașii

# Mac:
brew install composer

# Linux:
curl -sS https://getcomposer.org/installer | php
sudo mv composer.phar /usr/local/bin/composer
```

**Pas 2: Pregătește proiectul local**

```bash
# În folderul proiectului tău
cd partea1-engine/

# Instalează toate librăriile (ca în "magazin")
composer install --no-dev --optimize-autoloader

# Acest comando creează folderul "vendor/" cu toate librăriile
```

**Pas 3: Încarcă totul pe Hostinger**

- Folderul `vendor/` se va încărca împreună cu restul proiectului
- Nu mai ai nevoie de acces SSH pe server!

---

### **METODA 2: COMPOSER VIA SSH (DOAR PENTRU PLANURILE PREMIUM/BUSINESS)**

⚠️ **ATENȚIE**: Această metodă funcționează DOAR dacă ai SSH activat pe planul tău Hostinger!

```bash
# Conectează-te prin SSH (ca să "vorbești" direct cu serverul)
ssh username@yourdomain.com

# Verifică dacă Composer e deja instalat
composer --version

# Dacă nu e instalat, instalează-l:
cd ~
curl -sS https://getcomposer.org/installer | php
mv composer.phar composer

# Fă-l accesibil din orice folder
echo 'alias composer="php ~/composer"' >> ~/.bashrc
source ~/.bashrc
```

### **METODA 3: HOSTINGER COMPOSER INTEGRATION (DACĂ EXISTĂ)**

Unele planuri Hostinger au Composer integrat în cPanel:

1. **cPanel → Software → PHP Composer** (dacă există)
2. **Add Repository** → introduci URL-ul repository-ului GitHub
3. **Install** → rulează automat `composer install`

⚠️ **NOTĂ**: Nu toate planurile au această opțiune!

---

## ⚙️ **COMPOSER.JSON EXPLICAT PENTRU ÎNCEPĂTORI**

### **Ce este composer.json?**

Este ca o "listă de cumpărături" pentru proiectul nostru. Îi spune lui Composer ce librării să descarce.

```json
{
  "name": "time-slot-engine/api",           ← Numele proiectului nostru
  "description": "Time Slot Engine API",   ← Descrierea scurtă
  "require": {                             ← Lista de "ingrediente" necesare
    "php": ">=8.1",                       ← Versiunea PHP minimă
    "slim/slim": "^4.12",                 ← Framework-ul pentru API
    "monolog/monolog": "^3.4",            ← Sistemul de logging
    "ramsey/uuid": "^4.7"                 ← Generator de ID-uri unice
  }
}
```

### **Ce înseamnă simbolurile:**

- `^4.12` = "Versiunea 4.12 sau mai nouă din seria 4.x"
- `>=8.1` = "Minim PHP 8.1"
- `~2.0` = "Versiunea 2.0.x (dar nu 2.1)"

### **Configurare optimizată pentru shared hosting:**

```json
{
  "config": {
    "optimize-autoloader": true,           ← Încărcare rapidă a claselor
    "classmap-authoritative": true,        ← Doar clasele din map
    "apcu-autoloader": true,               ← Cache în memorie (dacă e disponibil)
    "platform": {
      "php": "8.1"                        ← Forțează compatibilitatea
    }
  },
  "scripts": {
    "post-install-cmd": [                  ← Ce să facă după instalare
      "composer dump-autoload --optimize"
    ]
  }
}
```

## 🔧 **COMENZI COMPOSER PENTRU ÎNCEPĂTORI**

### **Comenzi de bază pe computerul tău:**

```bash
# 1. INSTALARE (prima dată)
composer install
# ↳ Descarcă toate librăriile din composer.json

# 2. INSTALARE PENTRU PRODUCȚIE (fără tool-uri de dezvoltare)
composer install --no-dev --optimize-autoloader
# ↳ Doar librăriile necesare + optimizare pentru viteză

# 3. ACTUALIZARE LIBRĂRII
composer update
# ↳ Actualizează la versiuni mai noi (ATENȚIE: poate strica ceva!)

# 4. ADAUGĂ O LIBRĂRIE NOUĂ
composer require numele/librariei
# ↳ Instalează o librărie nouă și o adaugă în composer.json

# 5. OPTIMIZARE PENTRU VITEZA
composer dump-autoload --optimize --classmap-authoritative
# ↳ Face încărcarea claselor mult mai rapidă
```

### **Ce se întâmplă când rulezi aceste comenzi:**

1. **`composer install`**:

   - Citește `composer.json`
   - Descarcă librăriile în folderul `vendor/`
   - Creează `composer.lock` (lista exactă a versiunilor)
   - Creează `vendor/autoload.php` (fișierul magic care încarcă totul)

2. **Folderul `vendor/`** conține:

   ```
   vendor/
   ├── slim/slim/          ← Framework-ul Slim
   ├── monolog/monolog/    ← Sistemul de logging
   ├── ramsey/uuid/        ← Generator UUID
   └── autoload.php        ← Fișierul care încarcă toate clasele
   ```

3. **De ce `--optimize-autoloader`?**
   - Fără: PHP caută clasele prin toate folderele (lent)
   - Cu: PHP are o "hartă" exactă unde e fiecare clasă (rapid)

### **⚠️ Reguli importante:**

1. **NICIODATĂ nu edita manual** folderul `vendor/`
2. **ÎNTOTDEAUNA adaugă** `vendor/` în `.gitignore` dacă folosești Git
3. **PE SERVER** rulezi doar `composer install --no-dev`
4. **Păstrează `composer.lock`** pentru versiuni consistente

---

## 🔒 **SECURITATE ȘI STRUCTURA FIȘIERELOR**

### **STRUCTURA RECOMANDATĂ**

```
public_html/                 # Document Root (doar fișiere publice)
├── index.php              # Entry point
├── .htaccess              # URL rewriting
└── assets/                # CSS, JS, images

private/                    # OUTSIDE document root (securitate)
├── vendor/                # Composer packages
├── src/                   # Your source code
├── config/                # Configuration files
├── cache/                 # Temporary files
├── logs/                  # Log files
└── .env                   # Environment variables
```

### **CONFIGURARE .HTACCESS**

```apache
# public_html/.htaccess
RewriteEngine On

# Redirect all requests to index.php
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.php [QSA,L]

# Security headers
Header always set X-Content-Type-Options nosniff
Header always set X-Frame-Options DENY
Header always set X-XSS-Protection "1; mode=block"

# Block access to sensitive files
<FilesMatch "^\.">
    Require all denied
</FilesMatch>

# Block access to composer files
<FilesMatch "(composer\.(json|lock)|\.env)">
    Require all denied
</FilesMatch>
```

### **BOOTSTRAP SCRIPT**

```php
<?php
// public_html/index.php

// Define paths (outside document root pentru securitate)
define('APP_ROOT', dirname(__DIR__) . '/private');
define('VENDOR_PATH', APP_ROOT . '/vendor');

// Composer autoloader
require VENDOR_PATH . '/autoload.php';

// Load environment variables
$dotenv = \Dotenv\Dotenv::createImmutable(APP_ROOT);
$dotenv->load();

// Initialize application
$app = require APP_ROOT . '/src/bootstrap.php';
$app->run();
```

---

## 🚀 **DEPLOYMENT WORKFLOWS**

### **WORKFLOW 1: DEVELOPMENT → STAGING → PRODUCTION**

```bash
# Local development
composer install            # Include dev dependencies
composer test               # Run tests
composer cs                 # Check code style

# Prepare for production
composer install --no-dev --optimize-autoloader
composer optimize-production

# Deploy to server (example script)
rsync -avz --exclude-from='.deployignore' ./ user@server:/path/to/app/
```

### **WORKFLOW 2: AUTOMATED DEPLOYMENT WITH GITHUB**

**Fișier .deployignore:**

```
.git/
.github/
tests/
*.md
composer.lock
.env.example
.phpunit.xml
```

**GitHub Action (dacă Hostinger suportă):**

```yaml
name: Deploy to Hostinger
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup PHP
        uses: shivammathur/setup-php@v2
        with:
          php-version: 8.1
      - name: Install dependencies
        run: composer install --no-dev --optimize-autoloader
      - name: Deploy to server
        uses: easingthemes/ssh-deploy@main
        env:
          SSH_PRIVATE_KEY: ${{ secrets.SSH_PRIVATE_KEY }}
          REMOTE_HOST: ${{ secrets.REMOTE_HOST }}
          REMOTE_USER: ${{ secrets.REMOTE_USER }}
          SOURCE: "./"
          TARGET: "/public_html/"
```

---

## ⚡ **OPTIMIZAREA PERFORMANȚEI**

### **1. COMPOSER OPTIMIZATIONS**

```bash
# Classmaps pentru încărcare rapidă
composer dump-autoload --classmap-authoritative

# APCu caching (dacă e disponibil pe server)
composer dump-autoload --apcu

# Optimize pentru producție
composer install --no-dev --optimize-autoloader --classmap-authoritative
```

### **2. PHP OPTIMIZATIONS PENTRU SHARED HOSTING**

**Fișier .user.ini (sau php.ini dacă e permis):**

```ini
; Memory și execution time
memory_limit = 256M
max_execution_time = 60

; OPcache (dacă e disponibil)
opcache.enable = 1
opcache.memory_consumption = 128
opcache.max_accelerated_files = 10000

; APCu cache
apc.enabled = 1
apc.shm_size = 64M
```

### **3. CACHING STRATEGIES**

```php
// src/Cache/FileCache.php
class FileCache {
    private string $cacheDir;

    public function __construct(string $cacheDir = '../cache') {
        $this->cacheDir = $cacheDir;
        if (!is_dir($this->cacheDir)) {
            mkdir($this->cacheDir, 0755, true);
        }
    }

    public function get(string $key): mixed {
        $file = $this->cacheDir . '/' . md5($key) . '.cache';
        if (file_exists($file) && (time() - filemtime($file) < 3600)) {
            return unserialize(file_get_contents($file));
        }
        return null;
    }

    public function set(string $key, mixed $value): void {
        $file = $this->cacheDir . '/' . md5($key) . '.cache';
        file_put_contents($file, serialize($value));
    }
}
```

---

## 🔧 **TROUBLESHOOTING COMÚN**

### **PROBLEME FRECVENTE ȘI SOLUȚII**

**1. "composer: command not found"**

```bash
# Solution: Use full path
php /path/to/composer.phar install

# Or create alias
alias composer="php ~/composer.phar"
```

**2. "Memory limit exceeded"**

```bash
# Temporary increase
php -d memory_limit=512M /path/to/composer.phar install

# Or in .user.ini
memory_limit = 512M
```

**3. "Lock file outdated"**

```bash
# Update composer.lock
composer update --lock

# Or delete and reinstall
rm composer.lock
composer install
```

**4. "Autoloader not found"**

```php
// Verify path
if (!file_exists('vendor/autoload.php')) {
    die('Run: composer install');
}
require 'vendor/autoload.php';
```

**5. "Permission denied"**

```bash
# Fix permissions
find . -type f -exec chmod 644 {} \;
find . -type d -exec chmod 755 {} \;
chmod +x composer.phar
```

---

## 📊 **MONITORING ȘI MAINTENANCE**

### **CRON JOBS PENTRU MAINTENANCE**

```bash
# Hostinger cPanel → Cron Jobs

# Daily cleanup (00:30 AM)
30 0 * * * cd /home/user/private && php maintenance/cleanup.php

# Weekly composer update (Sunday 02:00 AM)
0 2 * * 0 cd /home/user/private && composer update --no-dev --optimize-autoloader

# Monthly security check
0 1 1 * * cd /home/user/private && composer audit
```

### **MONITORING SCRIPT**

```php
// maintenance/health-check.php
<?php
require '../vendor/autoload.php';

$checks = [
    'composer' => file_exists('../vendor/autoload.php'),
    'logs' => is_writable('../logs'),
    'cache' => is_writable('../cache'),
    'env' => file_exists('../.env')
];

foreach ($checks as $service => $status) {
    echo sprintf("%s: %s\n",
        $service,
        $status ? 'OK' : 'FAILED'
    );
}
```

---

## ✅ **CHECKLIST DEPLOYMENT**

### **PRE-DEPLOYMENT:**

- [ ] `composer install --no-dev --optimize-autoloader`
- [ ] `composer audit` (security check)
- [ ] Tests pass locally
- [ ] .env file configured pentru producție
- [ ] Database backup făcut

### **DEPLOYMENT:**

- [ ] Upload files la server
- [ ] Verify autoloader functionality
- [ ] Check file permissions (644 files, 755 directories)
- [ ] Test API endpoints
- [ ] Monitor error logs

### **POST-DEPLOYMENT:**

- [ ] Setup cron jobs pentru maintenance
- [ ] Configure monitoring
- [ ] Test all critical functionality
- [ ] Document any changes

---

## 🎯 **HOSTINGER SPECIFIC TIPS**

### **1. HOSTINGER HPANEL FEATURES**

- **File Manager:** Upload și extract ZIP files
- **PHP Selector:** Choose PHP version (8.1+ recommended)
- **Cron Jobs:** Automate maintenance tasks
- **Error Logs:** Monitor application errors

### **2. HOSTINGER PATHS**

```bash
# Typical Hostinger structure
/home/u123456789/
├── domains/
│   └── yourdomain.com/
│       └── public_html/     # Web root
├── private/                 # Your app here (secure)
└── logs/                   # Error logs
```

### **3. HOSTINGER SPECIFIC CONFIG**

```php
// Hostinger database connection
$host = 'localhost';
$dbname = 'u123456789_database';
$username = 'u123456789_user';
$password = 'your_password';
```

---

**🚀 Cu această configurație, poți rula eficient aplicații PHP cu Composer pe Hostinger shared hosting!**
