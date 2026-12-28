import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { eq, desc } from 'drizzle-orm';
import Decimal from 'decimal.js';

const sqlite = new Database('maritime.db');
export const db = drizzle(sqlite);

// Define schema
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').notNull(), // ADMIN, LOGISTICS_PLANNER, FINANCE
});

export const vessels = sqliteTable('vessels', {
  id: text('id').primaryKey(),
  imo: text('imo').notNull().unique(),
  mmsi: text('mmsi').notNull(),
  name: text('name').notNull(),
  callSign: text('call_sign').notNull(),
  vesselType: text('vessel_type').notNull(), // CONTAINER_SHIP, BULK_CARRIER, TANKER
  teuCapacity: integer('teu_capacity').notNull(),
  carrier: text('carrier').notNull(), // MSC, Maersk, CMA CGM, COSCO, ONE, etc.
  alliance: text('alliance').notNull(), // 2M, Ocean Alliance, THE Alliance, Independent
  currentLat: real('current_lat').notNull(),
  currentLng: real('current_lng').notNull(),
  speedKnots: real('speed_knots').notNull(),
  heading: integer('heading').notNull(),
  draftMeters: real('draft_meters').notNull(),
  navStatus: text('nav_status').notNull(), // UNDERWAY, AT_ANCHOR, MOORED, DELAYED
  updatedAt: text('updated_at').notNull(),
});

export const ports = sqliteTable('ports', {
  id: text('id').primaryKey(),
  unlocode: text('unlocode').notNull().unique(),
  name: text('name').notNull(),
  country: text('country').notNull(),
  lat: real('lat').notNull(),
  lng: real('lng').notNull(),
  anchorageWaitHours: real('anchorage_wait_hours').notNull(),
  berthUtilizationPercent: real('berth_utilization_percent').notNull(),
  vesselsAtAnchorCount: integer('vessels_at_anchor_count').notNull(),
  congestionSeverity: text('congestion_severity').notNull(), // LOW, MODERATE, HIGH, CRITICAL
  avgDwellHours: real('avg_dwell_hours').notNull(),
});

export const voyages = sqliteTable('voyages', {
  id: text('id').primaryKey(),
  voyageNumber: text('voyage_number').notNull(),
  vesselId: text('vessel_id').notNull(),
  polUnlocode: text('pol_unlocode').notNull(), // Port of Loading
  podUnlocode: text('pod_unlocode').notNull(), // Port of Discharge
  publishedEta: text('published_eta').notNull(),
  predictiveEta: text('predictive_eta').notNull(),
  status: text('status').notNull(), // SCHEDULED, IN_TRANSIT, AT_ANCHOR, BERTHED, COMPLETED, DELAYED
  containerCount: integer('container_count').notNull(),
  demurrageRiskUsd: real('demurrage_risk_usd').notNull(),
});

export const watchlists = sqliteTable('watchlists', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  targetType: text('target_type').notNull(), // VESSEL, CONTAINER, BL
  targetValue: text('target_value').notNull(),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  details: text('details').notNull(),
  timestamp: text('timestamp').notNull(),
});

// Initialize tables and seed data if empty
export function initDatabase() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vessels (
      id TEXT PRIMARY KEY,
      imo TEXT NOT NULL UNIQUE,
      mmsi TEXT NOT NULL,
      name TEXT NOT NULL,
      call_sign TEXT NOT NULL,
      vessel_type TEXT NOT NULL,
      teu_capacity INTEGER NOT NULL,
      carrier TEXT NOT NULL,
      alliance TEXT NOT NULL,
      current_lat REAL NOT NULL,
      current_lng REAL NOT NULL,
      speed_knots REAL NOT NULL,
      heading INTEGER NOT NULL,
      draft_meters REAL NOT NULL,
      nav_status TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ports (
      id TEXT PRIMARY KEY,
      unlocode TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      anchorage_wait_hours REAL NOT NULL,
      berth_utilization_percent REAL NOT NULL,
      vessels_at_anchor_count INTEGER NOT NULL,
      congestion_severity TEXT NOT NULL,
      avg_dwell_hours REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS voyages (
      id TEXT PRIMARY KEY,
      voyage_number TEXT NOT NULL,
      vessel_id TEXT NOT NULL,
      pol_unlocode TEXT NOT NULL,
      pod_unlocode TEXT NOT NULL,
      published_eta TEXT NOT NULL,
      predictive_eta TEXT NOT NULL,
      status TEXT NOT NULL,
      container_count INTEGER NOT NULL,
      demurrage_risk_usd REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watchlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_value TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );
  `);

  // Check if seeded
  const userCount = db.select().from(users).all().length;
  if (userCount === 0) {
    console.log('Seeding database with maritime data...');

    // Users
    db.insert(users).values([
      { id: 'usr_1', email: 'admin@example.com', name: 'Commander Alex Vance (Admin)', role: 'ADMIN' },
      { id: 'usr_2', email: 'planner@example.com', name: 'Sarah Chen (Logistics Planner)', role: 'LOGISTICS_PLANNER' },
      { id: 'usr_3', email: 'finance@example.com', name: 'Marcus Brody (Finance Lead)', role: 'FINANCE' },
    ]).run();

    // Ports (25 major ports)
    const portData = [
      { id: 'prt_1', unlocode: 'SGSIN', name: 'Port of Singapore', country: 'Singapore', lat: 1.2902, lng: 103.8519, anchorageWaitHours: 14.5, berthUtilizationPercent: 89.2, vesselsAtAnchorCount: 42, congestionSeverity: 'HIGH', avgDwellHours: 28.5 },
      { id: 'prt_2', unlocode: 'CNSHA', name: 'Port of Shanghai', country: 'China', lat: 31.2304, lng: 121.4737, anchorageWaitHours: 22.0, berthUtilizationPercent: 94.5, vesselsAtAnchorCount: 68, congestionSeverity: 'CRITICAL', avgDwellHours: 36.0 },
      { id: 'prt_3', unlocode: 'NLRTM', name: 'Port of Rotterdam', country: 'Netherlands', lat: 51.9244, lng: 4.4777, anchorageWaitHours: 8.0, berthUtilizationPercent: 76.0, vesselsAtAnchorCount: 18, congestionSeverity: 'MODERATE', avgDwellHours: 24.0 },
      { id: 'prt_4', unlocode: 'USLAX', name: 'Port of Los Angeles', country: 'United States', lat: 33.7420, lng: -118.2753, anchorageWaitHours: 18.5, berthUtilizationPercent: 88.0, vesselsAtAnchorCount: 31, congestionSeverity: 'HIGH', avgDwellHours: 42.0 },
      { id: 'prt_5', unlocode: 'IDTPP', name: 'Port of Tanjung Priok (Jakarta)', country: 'Indonesia', lat: -6.1048, lng: 106.8858, anchorageWaitHours: 25.5, berthUtilizationPercent: 92.1, vesselsAtAnchorCount: 38, congestionSeverity: 'CRITICAL', avgDwellHours: 48.0 },
      { id: 'prt_6', unlocode: 'IDSUB', name: 'Port of Tanjung Perak (Surabaya)', country: 'Indonesia', lat: -7.2000, lng: 112.7333, anchorageWaitHours: 12.0, berthUtilizationPercent: 78.5, vesselsAtAnchorCount: 15, congestionSeverity: 'MODERATE', avgDwellHours: 30.0 },
      { id: 'prt_7', unlocode: 'AEDXB', name: 'Port of Jebel Ali (Dubai)', country: 'United Arab Emirates', lat: 25.0112, lng: 55.0614, anchorageWaitHours: 6.5, berthUtilizationPercent: 70.2, vesselsAtAnchorCount: 12, congestionSeverity: 'LOW', avgDwellHours: 20.0 },
      { id: 'prt_8', unlocode: 'CNHKG', name: 'Port of Hong Kong', country: 'Hong Kong', lat: 22.3193, lng: 114.1694, anchorageWaitHours: 9.0, berthUtilizationPercent: 81.0, vesselsAtAnchorCount: 22, congestionSeverity: 'MODERATE', avgDwellHours: 26.0 },
      { id: 'prt_9', unlocode: 'KRPUS', name: 'Port of Busan', country: 'South Korea', lat: 35.1796, lng: 129.0756, anchorageWaitHours: 5.0, berthUtilizationPercent: 72.4, vesselsAtAnchorCount: 14, congestionSeverity: 'LOW', avgDwellHours: 19.0 },
      { id: 'prt_10', unlocode: 'JPTKO', name: 'Port of Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503, anchorageWaitHours: 4.5, berthUtilizationPercent: 68.9, vesselsAtAnchorCount: 10, congestionSeverity: 'LOW', avgDwellHours: 18.0 },
      { id: 'prt_11', unlocode: 'USNYC', name: 'Port of New York & New Jersey', country: 'United States', lat: 40.7128, lng: -74.0060, anchorageWaitHours: 11.2, berthUtilizationPercent: 82.0, vesselsAtAnchorCount: 19, congestionSeverity: 'MODERATE', avgDwellHours: 32.0 },
      { id: 'prt_12', unlocode: 'DEHAM', name: 'Port of Hamburg', country: 'Germany', lat: 53.5511, lng: 9.9937, anchorageWaitHours: 10.5, berthUtilizationPercent: 80.5, vesselsAtAnchorCount: 17, congestionSeverity: 'MODERATE', avgDwellHours: 29.0 },
      { id: 'prt_13', unlocode: 'BEANR', name: 'Port of Antwerp-Bruges', country: 'Belgium', lat: 51.2194, lng: 4.4025, anchorageWaitHours: 13.0, berthUtilizationPercent: 84.6, vesselsAtAnchorCount: 24, congestionSeverity: 'HIGH', avgDwellHours: 31.0 },
      { id: 'prt_14', unlocode: 'MYPKG', name: 'Port Klang', country: 'Malaysia', lat: 3.0014, lng: 101.3992, anchorageWaitHours: 16.0, berthUtilizationPercent: 86.5, vesselsAtAnchorCount: 27, congestionSeverity: 'HIGH', avgDwellHours: 34.0 },
      { id: 'prt_15', unlocode: 'VTHPH', name: 'Port of Hai Phong', country: 'Vietnam', lat: 20.8449, lng: 106.6881, anchorageWaitHours: 19.0, berthUtilizationPercent: 89.0, vesselsAtAnchorCount: 21, congestionSeverity: 'HIGH', avgDwellHours: 39.0 },
      { id: 'prt_16', unlocode: 'THLCH', name: 'Port of Laem Chabang', country: 'Thailand', lat: 13.0843, lng: 100.8837, anchorageWaitHours: 8.5, berthUtilizationPercent: 75.0, vesselsAtAnchorCount: 16, congestionSeverity: 'MODERATE', avgDwellHours: 25.0 },
      { id: 'prt_17', unlocode: 'INMUN', name: 'Port of Mundra', country: 'India', lat: 22.8427, lng: 69.7042, anchorageWaitHours: 7.0, berthUtilizationPercent: 73.0, vesselsAtAnchorCount: 13, congestionSeverity: 'LOW', avgDwellHours: 22.0 },
      { id: 'prt_18', unlocode: 'BRSSZ', name: 'Port of Santos', country: 'Brazil', lat: -23.9608, lng: -46.3339, anchorageWaitHours: 24.0, berthUtilizationPercent: 91.0, vesselsAtAnchorCount: 35, congestionSeverity: 'CRITICAL', avgDwellHours: 50.0 },
      { id: 'prt_19', unlocode: 'ZADUR', name: 'Port of Durban', country: 'South Africa', lat: -29.8587, lng: 31.0218, anchorageWaitHours: 28.0, berthUtilizationPercent: 95.0, vesselsAtAnchorCount: 40, congestionSeverity: 'CRITICAL', avgDwellHours: 55.0 },
      { id: 'prt_20', unlocode: 'Ausu SYD', name: 'Port of Sydney', country: 'Australia', lat: -33.8688, lng: 151.2093, anchorageWaitHours: 4.0, berthUtilizationPercent: 65.0, vesselsAtAnchorCount: 8, congestionSeverity: 'LOW', avgDwellHours: 16.0 },
      { id: 'prt_21', unlocode: 'GBSOU', name: 'Port of Southampton', country: 'United Kingdom', lat: 50.9097, lng: -1.4044, anchorageWaitHours: 5.5, berthUtilizationPercent: 71.0, vesselsAtAnchorCount: 9, congestionSeverity: 'LOW', avgDwellHours: 21.0 },
      { id: 'prt_22', unlocode: 'ESVLC', name: 'Port of Valencia', country: 'Spain', lat: 39.4699, lng: -0.3763, anchorageWaitHours: 9.5, berthUtilizationPercent: 79.0, vesselsAtAnchorCount: 14, congestionSeverity: 'MODERATE', avgDwellHours: 27.0 },
      { id: 'prt_23', unlocode: 'ITGOA', name: 'Port of Genoa', country: 'Italy', lat: 44.4056, lng: 8.9463, anchorageWaitHours: 11.0, berthUtilizationPercent: 83.0, vesselsAtAnchorCount: 18, congestionSeverity: 'MODERATE', avgDwellHours: 33.0 },
      { id: 'prt_24', unlocode: 'CAPHK', name: 'Port of Cape Town', country: 'South Africa', lat: -33.9249, lng: 18.4241, anchorageWaitHours: 21.5, berthUtilizationPercent: 89.5, vesselsAtAnchorCount: 29, congestionSeverity: 'HIGH', avgDwellHours: 45.0 },
      { id: 'prt_25', unlocode: 'CAVAN', name: 'Port of Vancouver', country: 'Canada', lat: 49.2827, lng: -123.1207, anchorageWaitHours: 12.5, berthUtilizationPercent: 80.0, vesselsAtAnchorCount: 20, congestionSeverity: 'MODERATE', avgDwellHours: 30.0 },
    ];
    db.insert(ports).values(portData).run();

    // Vessels (15 major vessels)
    const vesselData = [
      { id: 'vsl_1', imo: '9839270', mmsi: '477283900', name: 'MSC ISABELLA', callSign: 'VRXY4', vesselType: 'CONTAINER_SHIP', teuCapacity: 23656, carrier: 'MSC', alliance: 'Independent', currentLat: 1.2500, currentLng: 103.8000, speedKnots: 18.4, heading: 140, draftMeters: 16.2, navStatus: 'UNDERWAY', updatedAt: new Date().toISOString() },
      { id: 'vsl_2', imo: '9778819', mmsi: '219024000', name: 'MADRID MAERSK', callSign: 'OWJW2', vesselType: 'CONTAINER_SHIP', teuCapacity: 20568, carrier: 'Maersk', alliance: '2M', currentLat: 31.1500, currentLng: 121.5000, speedKnots: 0.0, heading: 0, draftMeters: 15.8, navStatus: 'AT_ANCHOR', updatedAt: new Date().toISOString() },
      { id: 'vsl_3', imo: '9722692', mmsi: '228358000', name: 'CMA CGM JACQUES SAADE', callSign: 'FLQX', vesselType: 'CONTAINER_SHIP', teuCapacity: 23112, carrier: 'CMA CGM', alliance: 'Ocean Alliance', currentLat: 51.9000, currentLng: 4.4500, speedKnots: 12.1, heading: 275, draftMeters: 16.0, navStatus: 'MOORED', updatedAt: new Date().toISOString() },
      { id: 'vsl_4', imo: '9757188', mmsi: '477749000', name: 'COSCO SHIPPING UNIVERSE', callSign: 'VRON7', vesselType: 'CONTAINER_SHIP', teuCapacity: 21237, carrier: 'COSCO', alliance: 'Ocean Alliance', currentLat: 33.7200, currentLng: -118.2500, speedKnots: 0.5, heading: 45, draftMeters: 16.5, navStatus: 'AT_ANCHOR', updatedAt: new Date().toISOString() },
      { id: 'vsl_5', imo: '9860148', mmsi: '357413000', name: 'ONE TRADITION', callSign: '3FZH8', vesselType: 'CONTAINER_SHIP', teuCapacity: 20150, carrier: 'ONE', alliance: 'THE Alliance', currentLat: -6.0800, currentLng: 106.8500, speedKnots: 2.3, heading: 110, draftMeters: 15.2, navStatus: 'DELAYED', updatedAt: new Date().toISOString() },
      { id: 'vsl_6', imo: '9321483', mmsi: '563812000', name: 'EVER GIVEN', callSign: 'H3RC', vesselType: 'CONTAINER_SHIP', teuCapacity: 20124, carrier: 'Evergreen', alliance: 'THE Alliance', currentLat: 35.1500, currentLng: 129.0500, speedKnots: 19.8, heading: 210, draftMeters: 15.5, navStatus: 'UNDERWAY', updatedAt: new Date().toISOString() },
      { id: 'vsl_7', imo: '9458073', mmsi: '636017382', name: 'HMM ALGECIRAS', callSign: 'D5ZU4', vesselType: 'CONTAINER_SHIP', teuCapacity: 23964, carrier: 'HMM', alliance: 'THE Alliance', currentLat: 25.0000, currentLng: 55.0500, speedKnots: 15.0, heading: 90, draftMeters: 16.3, navStatus: 'MOORED', updatedAt: new Date().toISOString() },
      { id: 'vsl_8', imo: '9632064', mmsi: '353136000', name: 'PACIFIC BRAVE', callSign: '3EMA5', vesselType: 'BULK_CARRIER', teuCapacity: 0, carrier: 'Pacific Basin', alliance: 'Independent', currentLat: -7.1800, currentLng: 112.7000, speedKnots: 11.2, heading: 180, draftMeters: 14.1, navStatus: 'UNDERWAY', updatedAt: new Date().toISOString() },
      { id: 'vsl_9', imo: '9512301', mmsi: '538005820', name: 'GLOBAL SPIRIT', callSign: 'V7LC3', vesselType: 'TANKER', teuCapacity: 0, carrier: 'Teekay', alliance: 'Independent', currentLat: 22.8000, currentLng: 69.6800, speedKnots: 0.0, heading: 0, draftMeters: 18.2, navStatus: 'AT_ANCHOR', updatedAt: new Date().toISOString() },
      { id: 'vsl_10', imo: '9811001', mmsi: '219022500', name: 'MARSTERS MÆRSK', callSign: 'OWKJ', vesselType: 'CONTAINER_SHIP', teuCapacity: 15282, carrier: 'Maersk', alliance: '2M', currentLat: 40.7000, currentLng: -74.0000, speedKnots: 8.5, heading: 315, draftMeters: 14.8, navStatus: 'UNDERWAY', updatedAt: new Date().toISOString() },
      { id: 'vsl_11', imo: '9783458', mmsi: '228391000', name: 'CMA CGM ANTOINE DE SAINT EXUPERY', callSign: 'FMRA', vesselType: 'CONTAINER_SHIP', teuCapacity: 20600, carrier: 'CMA CGM', alliance: 'Ocean Alliance', currentLat: 53.5000, currentLng: 9.9500, speedKnots: 14.0, heading: 40, draftMeters: 15.9, navStatus: 'MOORED', updatedAt: new Date().toISOString() },
      { id: 'vsl_12', imo: '9820063', mmsi: '477723900', name: 'MSC GULSUN', callSign: 'VRWS8', vesselType: 'CONTAINER_SHIP', teuCapacity: 23756, carrier: 'MSC', alliance: 'Independent', currentLat: 22.3000, currentLng: 114.1500, speedKnots: 19.2, heading: 220, draftMeters: 16.4, navStatus: 'UNDERWAY', updatedAt: new Date().toISOString() },
      { id: 'vsl_13', imo: '9312145', mmsi: '371847000', name: 'OCEAN TITAN', callSign: '3FNY2', vesselType: 'BULK_CARRIER', teuCapacity: 0, carrier: 'Star Bulk', alliance: 'Independent', currentLat: -23.9500, currentLng: -46.3000, speedKnots: 4.1, heading: 120, draftMeters: 13.9, navStatus: 'DELAYED', updatedAt: new Date().toISOString() },
      { id: 'vsl_14', imo: '9650012', mmsi: '538007410', name: 'SOUTHERN PRIDE', callSign: 'V7MC9', vesselType: 'TANKER', teuCapacity: 0, carrier: 'Mitsui OSK', alliance: 'Independent', currentLat: -29.8000, currentLng: 31.0000, speedKnots: 0.0, heading: 0, draftMeters: 19.0, navStatus: 'AT_ANCHOR', updatedAt: new Date().toISOString() },
      { id: 'vsl_15', imo: '9703418', mmsi: '431008200', name: 'ONE APUS', callSign: '7KZX', vesselType: 'CONTAINER_SHIP', teuCapacity: 14000, carrier: 'ONE', alliance: 'THE Alliance', currentLat: 35.6500, currentLng: 139.6000, speedKnots: 16.5, heading: 85, draftMeters: 14.5, navStatus: 'UNDERWAY', updatedAt: new Date().toISOString() },
    ];
    db.insert(vessels).values(vesselData).run();

    // Voyages
    const voyageData = [
      { id: 'voy_1', voyageNumber: 'MSC-ASIA-EU-084', vesselId: 'vsl_1', polUnlocode: 'SGSIN', podUnlocode: 'NLRTM', publishedEta: '2026-04-15T08:00:00Z', predictiveEta: '2026-04-17T14:30:00Z', status: 'IN_TRANSIT', containerCount: 4250, demurrageRiskUsd: 142500 },
      { id: 'voy_2', voyageNumber: 'MAEU-TP-109', vesselId: 'vsl_2', polUnlocode: 'CNSHA', podUnlocode: 'USLAX', publishedEta: '2026-04-10T12:00:00Z', predictiveEta: '2026-04-13T18:00:00Z', status: 'AT_ANCHOR', containerCount: 3800, demurrageRiskUsd: 198000 },
      { id: 'voy_3', voyageNumber: 'CMA-MED-ASIA-210', vesselId: 'vsl_3', polUnlocode: 'NLRTM', podUnlocode: 'SGSIN', publishedEta: '2026-04-20T06:00:00Z', predictiveEta: '2026-04-20T08:00:00Z', status: 'MOORED', containerCount: 5100, demurrageRiskUsd: 24500 },
      { id: 'voy_4', voyageNumber: 'COS-TRANSPAC-55', vesselId: 'vsl_4', polUnlocode: 'CNSHA', podUnlocode: 'USLAX', publishedEta: '2026-04-12T10:00:00Z', predictiveEta: '2026-04-16T22:00:00Z', status: 'AT_ANCHOR', containerCount: 4600, demurrageRiskUsd: 215000 },
      { id: 'voy_5', voyageNumber: 'ONE-INTRA-ASIA-12', vesselId: 'vsl_5', polUnlocode: 'SGSIN', podUnlocode: 'IDTPP', publishedEta: '2026-04-08T14:00:00Z', predictiveEta: '2026-04-11T19:00:00Z', status: 'DELAYED', containerCount: 2900, demurrageRiskUsd: 128000 },
      { id: 'voy_6', voyageNumber: 'EVG-ASIA-EUR-88', vesselId: 'vsl_6', polUnlocode: 'KRPUS', podUnlocode: 'DEHAM', publishedEta: '2026-04-25T09:00:00Z', predictiveEta: '2026-04-26T11:00:00Z', status: 'IN_TRANSIT', containerCount: 4800, demurrageRiskUsd: 45000 },
      { id: 'voy_7', voyageNumber: 'HMM-ME-ASIA-03', vesselId: 'vsl_7', polUnlocode: 'AEDXB', podUnlocode: 'CNSHA', publishedEta: '2026-04-14T16:00:00Z', predictiveEta: '2026-04-14T18:00:00Z', status: 'MOORED', containerCount: 3100, demurrageRiskUsd: 12000 },
      { id: 'voy_8', voyageNumber: 'STB-BULK-901', vesselId: 'vsl_8', polUnlocode: 'IDSUB', podUnlocode: 'AU SYD', publishedEta: '2026-04-18T08:00:00Z', predictiveEta: '2026-04-19T10:00:00Z', status: 'IN_TRANSIT', containerCount: 0, demurrageRiskUsd: 85000 },
    ];
    db.insert(voyages).values(voyageData).run();

    // Watchlists
    const watchlistData = [
      { id: 'wt_1', userId: 'usr_2', targetType: 'VESSEL', targetValue: '9839270', notes: 'Urgent electronics shipment on board (MSCU4892019)', createdAt: new Date().toISOString() },
      { id: 'wt_2', userId: 'usr_2', targetType: 'CONTAINER', targetValue: 'MSCU4892019', notes: 'High value server racks', createdAt: new Date().toISOString() },
      { id: 'wt_3', userId: 'usr_3', targetType: 'BL', targetValue: 'MEDU982738190', notes: 'Demurrage risk watch Jakarta port', createdAt: new Date().toISOString() },
    ];
    db.insert(watchlists).values(watchlistData).run();

    // Audit Logs
    const auditData = [
      { id: 'adt_1', userId: 'usr_1', action: 'SYSTEM_INIT', entityType: 'SYSTEM', entityId: 'GLOBAL', details: 'Initialized Open Maritime Vessel & Port Congestion Tracker v1.0', timestamp: new Date().toISOString() },
      { id: 'adt_2', userId: 'usr_2', action: 'CREATE_WATCHLIST', entityType: 'WATCHLIST', entityId: 'wt_1', details: 'Added vessel IMO 9839270 to watchlist', timestamp: new Date().toISOString() },
    ];
    db.insert(auditLogs).values(auditData).run();

    console.log('Database seeding completed successfully.');
  }
}
