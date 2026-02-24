# 🎯 TIME SLOT ENGINE - PARTEA 1

[![PHP Version](https://img.shields.io/badge/PHP-8.1%2B-blue.svg)](https://php.net)
[![MySQL](https://img.shields.io/badge/MySQL-8.0%2B-orange.svg)](https://mysql.com)
[![Hostinger Compatible](https://img.shields.io/badge/Hostinger-Compatible-green.svg)](https://hostinger.com)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 🌟 Overview

Time Slot Engine este un sistem inteligent de gestionare a intervalelor de timp, construit cu algoritmi fizici gravitaționali pentru optimizarea automată a programărilor. PARTEA 1 implementează motorul de bază cu API REST complet.

### ✨ Key Features

- **🔮 Gravitational Physics Engine**: Algoritmi inspirați din fizică pentru optimizarea automată
- **⚡ High Performance**: Optimizat pentru shared hosting (Hostinger)
- **🛡️ Security First**: Protecții complete CORS, validare, rate limiting
- **📊 Real-time Analytics**: Metrici detaliate și monitoring
- **🎯 Client-Agnostic**: API universal pentru orice tip de business
- **🚫 No Cache**: Fresh data on every request - zero staleness bugs
- **📝 Comprehensive Logging**: Logging complet cu Monolog

## 🏗️ Architecture

```
partea1-engine/
├── public/
│   ├── index.php          # API Entry Point
│   └── .htaccess         # URL Rewriting & Security
├── src/
│   ├── Database/
│   │   └── DatabaseConnection.php
│   ├── Models/
│   │   └── TimeSlot.php
│   ├── Services/
│   │   ├── GravitationalEngine.php
│   │   └── SlotService.php
│   └── Controllers/
│       ├── HealthController.php
│       ├── SlotController.php
│       └── GravityController.php
├── database/
│   └── migrations/
│       └── 001_create_time_slots_schema.sql
├── storage/
│   └── logs/             # Application logs
├── docs/
│   ├── API-ENDPOINTS-COMPLETE.md  # Complete API documentation
│   ├── DEPLOYMENT.md
│   ├── DEPLOYMENT-FILE-MANAGER.md
│   ├── CACHE-ELIMINATION-CHANGELOG.md
│   ├── OPTIMISTIC_LOCKING.md
│   └── gravity_rules_v1.md
├── composer.json         # Dependencies
└── .env                  # Environment config
```

## 🚀 Quick Start

### Prerequisites

- PHP 8.1+ cu PDO MySQL
- MySQL 8.0+
- Composer
- Hostinger shared hosting (recomandat)

### Installation

1. **Clone Repository**

```bash
git clone <repository-url>
cd partea1-engine
```

2. **Install Dependencies**

```bash
composer install --optimize-autoloader
```

3. **Environment Setup**

```bash
cp .env.example .env
# Edit .env with your database credentials
```

4. **Database Migration**

```bash
# Import database/migrations/001_create_time_slots_schema.sql
# into your MySQL database
```

5. **Test Installation**

```bash
curl http://localhost/api/v1/health
```

## 📡 API Endpoints

### Health & Monitoring

```http
GET /v1/health                    # System health check
GET /v1/health/detailed           # Detailed system status
```

### Time Slots Management

```http
# Get slots for a provider/date
GET /v1/provider/{provider_id}/slots/{date}

# Create new slot
POST /v1/provider/{provider_id}/slots
{
    "slot_date": "2024-01-15",
    "start_time": "09:00",
    "duration_minutes": 60,
    "slot_type": "BOOKING",
    "priority": 3
}

# Update slot
PUT /v1/provider/{provider_id}/slots/{slot_id}

# Delete slot
DELETE /v1/provider/{provider_id}/slots/{slot_id}

# Batch operations
POST /v1/provider/{provider_id}/slots/batch
```

### Gravitational Optimization

```http
# Optimize timeline
POST /v1/provider/{provider_id}/gravitational-optimize
{
    "date": "2024-01-15"
}

# Get optimization metrics
GET /v1/provider/{provider_id}/gravity-metrics/{date}

# Calculate forces
POST /v1/gravity/calculate

# Get suggestions
POST /v1/gravity/suggest

# Validate timeline
POST /v1/gravity/validate
```

## 🔮 Gravitational Physics Engine

### Core Concepts

Sistemul utilizează principii din fizica gravitațională pentru a optimiza automat timeline-urile:

- **Masa Gravitațională**: Fiecare slot are o "masă" bazată pe prioritate și tip
- **Forțe de Atracție**: Slot-urile se atrag reciproc pentru a minimiza golurile
- **Echilibru Dinamic**: Algoritmul găsește configurația optimă prin iterații
- **Convergență**: Optimizarea se oprește când forțele sunt echilibrate

### Algorithm Flow

```php
1. Calculate gravitational forces between all slots
2. Apply forces to moveable slots
3. Check for overlaps and conflicts
4. Adjust positions and merge opportunities
5. Repeat until convergence or max iterations
6. Return optimized timeline
```

### Force Calculation

```
F = G * (m1 * m2) / r²
```

Unde:

- `G` = Constant gravitațională (configurabil)
- `m1, m2` = Masele slot-urilor
- `r` = Distanța temporală între slot-uri

## 🛡️ Security Features

- **CORS Protection**: Origini configurabile din `.env` (nu wildcard în producție)
- **Rate Limiting**: Per IP + provider_id pentru protecție multi-tenant
- **Input Validation**: Validare completă a datelor
- **SQL Injection Prevention**: Prepared statements
- **File Access Control**: .htaccess restrictions
- **Environment Protection**: .env security

### CORS Configuration

```bash
# .env
CORS_ALLOWED_ORIGINS=https://zamolxes.eu,https://site-prestator.ro
```

Backend-ul verifică originea fiecărei cereri și permite doar domeniile configurate.

### Rate Limiting

```bash
# .env
RATE_LIMIT_ENABLED=true
API_RATE_LIMIT=100  # cereri per oră
```

Rate limiting-ul este aplicat per combinație IP + provider_id, astfel încât fiecare prestator are propriul buget de cereri.

## 📊 Performance Optimizations

### Database Optimizations

- **Indexuri Composite**: Pentru query-uri complexe
- **Connection Pooling**: Gestionare eficienta a conexiunilor
- **Query Optimization**: Prepared statements cu caching
- **Lazy Loading**: Încărcare la cerere

### Shared Hosting Friendly

- **Memory Efficient**: < 64MB per request
- **Fast Execution**: < 500ms response times
- **Minimal Dependencies**: Doar librării esențiale
- **Direct DB Queries**: No caching layer - simple and reliable

## 📈 Monitoring & Analytics

### System Metrics

- Response times și throughput
- Database query performance
- Memory usage patterns
- Error rates și types

### Business Metrics

- Slot utilization rates
- Optimization effectiveness
- Timeline efficiency scores
- Provider activity patterns

### Health Checks

```json
{
  "status": "healthy",
  "database": "connected",
  "disk_space": "sufficient",
  "response_time": "127ms",
  "memory_usage": "45MB"
}
```

## 🔧 Configuration

### Environment Variables

```bash
# Database
DB_HOST=localhost
DB_NAME=timeslots_db
DB_USERNAME=username
DB_PASSWORD=password

# CORS - domenii permise (separate cu virgulă)
CORS_ALLOWED_ORIGINS=https://zamolxes.eu,https://site-prestator.ro

# Rate Limiting
RATE_LIMIT_ENABLED=true
API_RATE_LIMIT=100

# Gravitational Engine
GRAVITY_MAX_ITERATIONS=100
GRAVITY_CONVERGENCE_THRESHOLD=0.001

# Performance
PHP_MEMORY_LIMIT=128M
```

### Gravitational Parameters

```php
// Gravitational constant (affects optimization strength)
'gravitational_constant' => 1.0,

// Mass multipliers by slot type
'mass_multipliers' => [
    'FIXED' => 2.0,    // Heavy, hard to move
    'BOOKING' => 1.5,  // Normal weight
    'BUFFER' => 0.8,   // Light, flexible
    'PAUSE' => 0.5     // Very light
],

// Convergence settings
'max_iterations' => 100,
'convergence_threshold' => 0.001,
'force_dampening' => 0.9
```

## 🧪 Testing

### Health Check

```bash
curl http://localhost/api/v1/health
```

### Create Test Slot

```bash
curl -X POST http://localhost/api/v1/provider/test123/slots \
  -H "Content-Type: application/json" \
  -d '{
    "slot_date": "2024-01-15",
    "start_time": "09:00",
    "duration_minutes": 60,
    "slot_type": "BOOKING"
  }'
```

### Run Optimization

```bash
curl -X POST http://localhost/api/v1/provider/test123/gravitational-optimize \
  -H "Content-Type: application/json" \
  -d '{"date": "2024-01-15"}'
```

## 📚 Advanced Usage

### Custom Gravitational Forces

```php
// Adjust gravitational constant for different optimization styles
$engine->setGravitationalConstant(2.0);  // Stronger optimization
$engine->setGravitationalConstant(0.5);  // Gentler optimization
```

### Batch Processing

```php
// Process multiple days at once
$optimizedDays = $slotService->optimizeTimelineRange(
    'provider123',
    '2024-01-01',
    '2024-01-31'
);
```

### Custom Constraints

```php
// Add business rules to optimization
$engine->addConstraint('no_lunch_bookings', function($slot) {
    $lunchStart = '12:00';
    $lunchEnd = '13:00';
    return !$this->isTimeInRange($slot['start_time'], $lunchStart, $lunchEnd);
});
```

## 🐛 Troubleshooting

### Common Issues

**Database Connection Failed**

```bash
# Check credentials in .env
# Verify database exists
# Test connection manually
```

**Optimization Takes Too Long**

```bash
# Reduce GRAVITY_MAX_ITERATIONS
# Increase GRAVITY_CONVERGENCE_THRESHOLD
# Check for too many slots in one day
```

**Memory Limit Exceeded**

```bash
# Increase PHP_MEMORY_LIMIT
# Reduce batch sizes
# Enable garbage collection
```

## 🚢 Deployment

Urmărește instrucțiunile detaliate din [DEPLOYMENT.md](docs/DEPLOYMENT.md) pentru:

- Hostinger shared hosting setup
- SSL configuration
- Performance tuning
- Monitoring setup
- Backup strategies

## 📋 Roadmap

### PARTEA 2: Client Integration Hub

- Multi-tenant management
- Client dashboard
- Booking workflows
- Notification system

### PARTEA 3: Provider Dashboard

- Web interface
- Analytics & reports
- Business insights
- Advanced configuration

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- 📧 Email: support@timeslotengine.com
- 🐛 Issues: [GitHub Issues](https://github.com/username/repo/issues)
- 📖 Documentation: [API Docs](https://docs.timeslotengine.com)
- 💬 Community: [Discord Server](https://discord.gg/timeslotengine)

## 🙏 Acknowledgments

- Inspired by gravitational physics principles
- Built for the modern shared hosting era
- Designed with developer experience in mind
- Optimized for real-world business needs

---

**🎯 Ready to revolutionize your time management? Deploy Time Slot Engine today!**
