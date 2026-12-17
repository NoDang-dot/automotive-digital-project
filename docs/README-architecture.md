# Architecture and SSOT alignment

- `model/scenarios.json`: single versioned parameter source for the TV4 engine.
- `backend/src/services/tco-engine.mjs`: canonical JavaScript engine used by the API and output generator.
- `model/tco_engine.py`: independent Python implementation used only for verification.
- `backend/src/app.cjs`: Express REST API, JWT ownership isolation, MySQL access.
- `backend/sql/schema.sql`: seven SSOT tables, composite ownership foreign keys and checks.
- `frontend/src`: React screens for vehicles, trips/expenses, dashboard and TCO.
- `experimental_output.json`: generated output; do not edit by hand.
- `docs/charts`: 300-DPI charts generated from the JSON output.

## Data separation

1. Actual trip settlement: user-entered `expenses` aggregated into `settlements`; only FINAL records contribute to dashboard expense totals.
2. Model TCO: simulated assumptions from `model/scenarios.json`; never inserted into actual trip settlement totals.
3. TTW emissions: direct vehicle operation only. BEV grid-generation estimate is shown separately and uses a simulation factor, not a claimed official Vietnam grid factor.

## Resale scenarios

- Legacy TV4 reproduction keeps residual rates at 55% ICE and 45% BEV for 3-, 5- and 8-year comparisons.
- A separately labelled 10-year age curve is stored in `model/scenarios.json` and does not overwrite the legacy TV4 reproduction.
