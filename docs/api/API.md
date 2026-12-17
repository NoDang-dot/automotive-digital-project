# REST API Contract — SSOT v1.0

Base URL: `http://localhost:3000/api`  
JSON envelope: `{ "success": boolean, "message": string, "data": object|array|null }`  
Protected routes: `Authorization: Bearer <JWT>`  
The server derives `user_id` from JWT; clients must not submit it to select ownership.

## Authentication (TV1)

| Method | Path | Purpose | Request body |
|---|---|---|---|
| POST | `/auth/register` | Register | `{ "full_name":"Demo", "email":"demo@example.com", "password":"AtLeast8Chars" }` |
| POST | `/auth/login` | Login / issue JWT | `{ "email":"demo@example.com", "password":"AtLeast8Chars" }` |
| GET | `/auth/profile` | Read profile | — |
| PUT | `/auth/profile` | Update profile | `{ "full_name":"New name" }` |
| PUT | `/auth/change-password` | Change password | `{ "current_password":"...", "new_password":"..." }` |

## Vehicles (TV1)

| Method | Path | Purpose |
|---|---|---|
| GET | `/vehicles` | List current user's vehicles |
| POST | `/vehicles` | Create vehicle; `vehicle_type` is `Xăng` or `Điện` |
| GET | `/vehicles/:id` | Read one owned vehicle |
| PUT | `/vehicles/:id` | Update an owned vehicle |
| DELETE | `/vehicles/:id` | Delete if no dependent trips |

Example create ICE:
```json
{"vehicle_name":"Hyundai Accent 1.5 AT","vehicle_type":"Xăng","license_plate":"51A-12345","brand":"Hyundai","model":"Accent 1.5 AT","purchase_price":489000000,"fuel_consumption":5.8,"odometer":0}
```

Example create BEV:
```json
{"vehicle_name":"VinFast VF 5 Plus","vehicle_type":"Điện","license_plate":"51A-67890","brand":"VinFast","model":"VF 5 Plus","purchase_price":529000000,"electric_consumption":11.42,"battery_capacity":37.23,"odometer":0}
```

## Trips (TV2)

| Method | Path | Purpose |
|---|---|---|
| GET | `/trips?page=1&limit=20&vehicle_id=&from=&to=&search=` | List/filter trips |
| POST | `/trips` | Create trip |
| GET | `/trips/statistics?from=YYYY-MM-DD&to=YYYY-MM-DD&group=day\|month` | Distance aggregation |
| GET | `/trips/:tripId` | Read trip detail |
| PUT | `/trips/:tripId` | Update non-FINAL trip |
| DELETE | `/trips/:tripId` | Delete trip with no dependent settlement/expenses |

Example create trip:
```json
{"vehicle_id":1,"start_location":"Nhà","end_location":"Cơ quan","start_time":"2026-12-01 08:00:00","end_time":"2026-12-01 08:40:00","distance":18.5,"start_odometer":1000,"end_odometer":1018.5,"note":"Đi làm"}
```

## Expenses and settlement (TV3)

| Method | Path | Purpose |
|---|---|---|
| GET | `/trips/:tripId/expenses` | List expenses, groups, draft/final state and cost/km |
| POST | `/trips/:tripId/expenses` | Add expense |
| PUT | `/trips/:tripId/expenses/:id` | Update expense |
| DELETE | `/trips/:tripId/expenses/:id` | Delete expense |
| POST | `/trips/:tripId/settlement/finalize` | Recalculate and finalize atomically |
| POST | `/trips/:tripId/settlement/reopen` | Reopen FINAL to DRAFT |
| GET | `/trips/:tripId/settlement/history` | Read immutable finalize/reopen history |

Expense body:
```json
{"expense_type":"Cầu đường","amount":30000,"description":"Phí qua trạm"}
```
Allowed types: `Xăng`, `Sạc điện`, `Cầu đường`, `Gửi xe`, `Bảo dưỡng`, `Khác`. Amount is positive integer VND. The API rejects an ICE/BEV energy type mismatch.

## Economics and saved scenarios (TV4)

| Method | Path | Purpose |
|---|---|---|
| POST | `/economics/compare` | Calculate ICE vs BEV TCO, NPV and break-even |
| POST | `/economics/sensitivity` | Return approved one-way sensitivity ranking |
| GET | `/scenarios` | List user's scenarios |
| POST | `/scenarios` | Save a validated scenario and result snapshot |
| GET | `/scenarios/:id` | Read owned scenario |
| PUT | `/scenarios/:id` | Update inputs and recalculate |
| DELETE | `/scenarios/:id` | Delete owned scenario |

Compare accepts optional `ice_inputs`, `bev_inputs`, `usage_inputs`; omitted fields use `model/scenarios.json` base inputs.

## Dashboard (TV5)

| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard/vehicles` | Vehicles for dashboard filter |
| GET | `/dashboard/summary?vehicle_id=&from=&to=&group=day\|month` | Actual trip/FINAL settlement aggregation |
| GET | `/dashboard/model?scenario_id=` | Base model JSON or selected saved scenario |

DRAFT and unsettled trips never contribute to actual expense KPIs. FINAL trips with 0 km contribute to total finalized cost but not to the denominator or numerator of cost/km.

## System

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | API and MySQL health check |

## HTTP status conventions

| Status | Meaning |
|---:|---|
| 200 | Success |
| 201 | Created |
| 400 | Invalid request / malformed parameter |
| 401 | Missing or invalid JWT |
| 403 | Authenticated but action forbidden |
| 404 | Not found or not owned by current account |
| 409 | State conflict / FINAL lock / duplicate |
| 422 | Valid syntax but impossible business rule |
| 500 | Unexpected server error |

## Important transaction contract

All expense changes and finalize/reopen operations lock the corresponding `trips` row using `SELECT ... FOR UPDATE`, verify ownership and FINAL status, recalculate `SUM(expenses.amount)` on the server, update `settlements`, append `settlement_history`, then COMMIT. On any error the transaction is rolled back.
