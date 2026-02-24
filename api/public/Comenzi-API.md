# Time Slot Engine - Comenzi API

Documentația completă a tuturor endpoint-urilor API implementate și funcționale.

## Health Check și Informații

- GET /health
- GET /
- GET /v1/health
- GET /v1/test-availability

## Gestionare Slots Provider

- GET /v1/provider/{provider_id}/slots/date/{date}
- POST /v1/provider/{provider_id}/slots
- GET /v1/provider/{provider_id}/slots/{slot_id}
- PUT /v1/provider/{provider_id}/slots/{slot_id}
- DELETE /v1/provider/{provider_id}/slots/{slot_id}

## Operații Avansate Slots

- POST /v1/provider/{provider_id}/slots/{slot_id}/move
- POST /v1/provider/{provider_id}/slots/{slot_id}/split
- POST /v1/provider/{provider_id}/slots/merge
- POST /v1/provider/{provider_id}/batch-operations

## Optimizare Gravitațională

- POST /v1/provider/{provider_id}/gravitational-optimize
- GET /v1/provider/{provider_id}/gravity-metrics/{date}

## Verificare Disponibilitate în Timp Real

- GET /v1/provider/{provider_id}/availability/now
- GET /v1/provider/{provider_id}/availability/next
- GET /v1/provider/{provider_id}/availability/window
- GET /v1/provider/{provider_id}/availability/countdown
- GET /v1/provider/{provider_id}/availability/suggest

## Operații Gravitaționale Generale

- POST /v1/gravity/calculate
- POST /v1/gravity/suggest
- POST /v1/gravity/validate

## CORS Support

- OPTIONS /{routes:.\*}
