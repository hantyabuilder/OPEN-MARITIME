# Open Maritime Vessel & Port Congestion Tracker (`open-maritime-vessel-tracker`)

Open-source enterprise alternative to MarineTraffic Enterprise, Project44 Ocean Visibility, and FourKites for real-time maritime visibility, port congestion analytics, AIS telemetry ingestion, and predictive ETA calculations.

## Core Features
1. **Vessel & Shipping Line Registry:** Track container ships, bulk carriers, and tankers by IMO, MMSI, call sign, TEU capacity, carrier (`MSC`, `Maersk`, `CMA CGM`, `COSCO`, `ONE`), and live navigation status.
2. **Global Port & Terminal Congestion Engine:** Monitor major global seaports (UN/LOCODE) with anchorage wait times, berth utilization percentages, vessels at anchor, and congestion severity indices (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`).
3. **Sailing Schedule & Predictive ETA Calculator:** Voyage management comparing published schedules vs. congestion-adjusted predictive ETAs and demurrage risk exposure using `decimal.js`.
4. **Container & B/L Watchlist Subscriptions:** Instant alerts and schedule slippage tracking.
5. **AIS Webhook & Voyage Simulator:** Real-time AIS telemetry ingestion (`POST /api/ais/ingest`) and macro-economic congestion / weather simulation controls.
6. **RBAC & Immutable Audit Logs:** Role-based access control (`ADMIN`, `LOGISTICS_PLANNER`, `FINANCE`) with secure financial exposure valuation hiding for planners.
7. **PDF & CSV Exports:** One-click PDF advisory reports (`pdf-lib`) and CSV data exports.
8. **Public Shipper Portal:** `/vessel/:imoOrContainer` status portal for external consignees.

## Tech Stack
- **Backend:** Node.js, Express, Fastify/Express patterns, Drizzle ORM, SQLite/PostgreSQL 16, `decimal.js`, `pdf-lib`, `papaparse`.
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, Leaflet.

## License
Apache-2.0
