import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, initDatabase, users, vessels, ports, voyages, watchlists, auditLogs } from './server/db.ts';
import { eq, desc, or, like } from 'drizzle-orm';
import Decimal from 'decimal.js';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import Papa from 'papaparse';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  // Initialize SQLite database and seed
  initDatabase();

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // API Routes
  
  // 1. Auth & Users
  app.get('/api/users', (req, res) => {
    try {
      const allUsers = db.select().from(users).all();
      res.json(allUsers);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email } = req.body;
      const user = db.select().from(users).where(eq(users.email, email)).get();
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json(user);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 2. Vessels Registry
  app.get('/api/vessels', (req, res) => {
    try {
      const { search, carrier, alliance, status } = req.query;
      let query = db.select().from(vessels);
      const allVessels = query.all();

      let filtered = allVessels;
      if (search) {
        const s = String(search).toLowerCase();
        filtered = filtered.filter(v => 
          v.name.toLowerCase().includes(s) || 
          v.imo.includes(s) || 
          v.mmsi.includes(s) ||
          v.callSign.toLowerCase().includes(s)
        );
      }
      if (carrier && carrier !== 'ALL') {
        filtered = filtered.filter(v => v.carrier === carrier);
      }
      if (alliance && alliance !== 'ALL') {
        filtered = filtered.filter(v => v.alliance === alliance);
      }
      if (status && status !== 'ALL') {
        filtered = filtered.filter(v => v.navStatus === status);
      }

      res.json(filtered);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/vessels/:imoOrId', (req, res) => {
    try {
      const { imoOrId } = req.params;
      const vessel = db.select().from(vessels).where(
        or(eq(vessels.id, imoOrId), eq(vessels.imo, imoOrId), eq(vessels.mmsi, imoOrId))
      ).get();

      if (!vessel) {
        return res.status(404).json({ error: 'Vessel not found' });
      }

      // Find active voyage for vessel
      const activeVoyage = db.select().from(voyages).where(eq(voyages.vesselId, vessel.id)).get();
      res.json({ vessel, activeVoyage });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 3. Ports & Congestion Engine
  app.get('/api/ports', (req, res) => {
    try {
      const allPorts = db.select().from(ports).all();
      res.json(allPorts);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 4. Voyages & Predictive ETA Calculator
  app.get('/api/voyages', (req, res) => {
    try {
      const allVoyages = db.select().from(voyages).all();
      // Enrich with vessel and port details
      const enriched = allVoyages.map(voy => {
        const vessel = db.select().from(vessels).where(eq(vessels.id, voy.vesselId)).get();
        const pol = db.select().from(ports).where(eq(ports.unlocode, voy.polUnlocode)).get();
        const pod = db.select().from(ports).where(eq(ports.unlocode, voy.podUnlocode)).get();
        return {
          ...voy,
          vessel,
          pol,
          pod
        };
      });
      res.json(enriched);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 5. AIS Webhook Telemetry Ingestion
  app.post('/api/ais/ingest', (req, res) => {
    try {
      const { imo, lat, lng, speedKnots, heading, draftMeters, navStatus, userId } = req.body;
      if (!imo || lat === undefined || lng === undefined) {
        return res.status(400).json({ error: 'Missing required AIS telemetry fields (imo, lat, lng)' });
      }

      const existingVessel = db.select().from(vessels).where(eq(vessels.imo, imo)).get();
      if (!existingVessel) {
        return res.status(404).json({ error: `Vessel with IMO ${imo} not found in registry` });
      }

      const updatedAt = new Date().toISOString();
      db.update(vessels)
        .set({
          currentLat: Number(lat),
          currentLng: Number(lng),
          speedKnots: speedKnots !== undefined ? Number(speedKnots) : existingVessel.speedKnots,
          heading: heading !== undefined ? Number(heading) : existingVessel.heading,
          draftMeters: draftMeters !== undefined ? Number(draftMeters) : existingVessel.draftMeters,
          navStatus: navStatus || existingVessel.navStatus,
          updatedAt
        })
        .where(eq(vessels.imo, imo))
        .run();

      // Log audit
      if (userId) {
        db.insert(auditLogs).values({
          id: `adt_${Date.now()}`,
          userId,
          action: 'AIS_TELEMETRY_INGEST',
          entityType: 'VESSEL',
          entityId: existingVessel.id,
          details: `Ingested AIS position lat:${lat}, lng:${lng}, speed:${speedKnots}kn`,
          timestamp: updatedAt
        }).run();
      }

      const updated = db.select().from(vessels).where(eq(vessels.imo, imo)).get();
      res.json({ success: true, vessel: updated });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 6. Live Voyage & Port Delay Simulator
  app.post('/api/simulator/run', (req, res) => {
    try {
      const { scenario, userId } = req.body; // 'CONGESTION_SURGE', 'TYPHOON_DELAY', 'NORMAL'
      
      const allPorts = db.select().from(ports).all();
      const allVessels = db.select().from(vessels).all();
      const allVoyages = db.select().from(voyages).all();

      let logMsg = '';
      if (scenario === 'CONGESTION_SURGE') {
        // Increase wait hours and berth utilization for major ports
        for (const p of allPorts) {
          const newWait = new Decimal(p.anchorageWaitHours).mul(1.35).toNumber();
          const newUtil = Math.min(99.5, new Decimal(p.berthUtilizationPercent).mul(1.1).toNumber());
          const newAnchor = p.vesselsAtAnchorCount + Math.floor(Math.random() * 8) + 2;
          const severity = newWait > 24 ? 'CRITICAL' : newWait > 15 ? 'HIGH' : 'MODERATE';

          db.update(ports).set({
            anchorageWaitHours: Number(newWait.toFixed(1)),
            berthUtilizationPercent: Number(newUtil.toFixed(1)),
            vesselsAtAnchorCount: newAnchor,
            congestionSeverity: severity
          }).where(eq(ports.id, p.id)).run();
        }

        // Recalculate predictive ETAs & Demurrage using decimal.js
        for (const voy of allVoyages) {
          const pod = allPorts.find(p => p.unlocode === voy.podUnlocode);
          const waitHours = pod ? pod.anchorageWaitHours : 12;
          const baseRisk = new Decimal(voy.containerCount).mul(45).mul(waitHours / 24); // $45/TEU/day demurrage
          
          db.update(voyages).set({
            status: 'DELAYED',
            demurrageRiskUsd: Number(baseRisk.toFixed(2))
          }).where(eq(voyages.id, voy.id)).run();
        }
        logMsg = 'Executed Congestion Surge Simulation across global ports. Demurrage exposure recalculated.';
      } else if (scenario === 'TYPHOON_DELAY') {
        // Slow down vessels in Asia
        for (const v of allVessels) {
          if (v.currentLng > 100 && v.currentLng < 140) {
            db.update(vessels).set({
              speedKnots: 4.5,
              navStatus: 'DELAYED',
              updatedAt: new Date().toISOString()
            }).where(eq(vessels.id, v.id)).run();
          }
        }
        logMsg = 'Simulated Typhoon Warning in East/Southeast Asia sea-lanes. Vessel speeds reduced to 4.5 knots.';
      } else {
        logMsg = 'Reset simulation parameters to normal operations.';
      }

      if (userId) {
        db.insert(auditLogs).values({
          id: `adt_${Date.now()}`,
          userId,
          action: 'SIMULATOR_RUN',
          entityType: 'SYSTEM',
          entityId: 'SIMULATOR',
          details: logMsg,
          timestamp: new Date().toISOString()
        }).run();
      }

      res.json({ success: true, message: logMsg });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 7. Watchlists
  app.get('/api/watchlists/:userId', (req, res) => {
    try {
      const { userId } = req.params;
      const userWatchlists = db.select().from(watchlists).where(eq(watchlists.userId, userId)).all();
      res.json(userWatchlists);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/watchlists', (req, res) => {
    try {
      const { userId, targetType, targetValue, notes } = req.body;
      const id = `wt_${Date.now()}`;
      const createdAt = new Date().toISOString();
      db.insert(watchlists).values({
        id, userId, targetType, targetValue, notes, createdAt
      }).run();

      db.insert(auditLogs).values({
        id: `adt_${Date.now()}`,
        userId,
        action: 'CREATE_WATCHLIST',
        entityType: targetType,
        entityId: targetValue,
        details: `Added ${targetType} ${targetValue} to watchlist`,
        timestamp: createdAt
      }).run();

      res.json({ success: true, id });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/watchlists/:id', (req, res) => {
    try {
      const { id } = req.params;
      db.delete(watchlists).where(eq(watchlists.id, id)).run();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 8. Audit Logs
  app.get('/api/audit-logs', (req, res) => {
    try {
      const logs = db.select().from(auditLogs).orderBy(desc(auditLogs.timestamp)).limit(50).all();
      // Attach user name
      const enriched = logs.map(l => {
        const u = db.select().from(users).where(eq(users.id, l.userId)).get();
        return { ...l, userName: u ? u.name : 'Unknown User' };
      });
      res.json(enriched);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 9. Exports (PDF & CSV)
  app.get('/api/export/pdf', async (req, res) => {
    try {
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([600, 800]);
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

      page.drawText('OPEN MARITIME - SAILING SCHEDULE & PORT CONGESTION ADVISORY', {
        x: 40, y: 740, size: 14, font, color: rgb(0.05, 0.2, 0.4)
      });

      page.drawText(`Generated: ${new Date().toUTCString()}`, {
        x: 40, y: 715, size: 10, font: regularFont, color: rgb(0.4, 0.4, 0.4)
      });

      const allPorts = db.select().from(ports).all();
      let y = 670;
      page.drawText('Top Port Congestion Metrics:', { x: 40, y, size: 12, font, color: rgb(0.1, 0.1, 0.1) });
      y -= 25;

      for (const p of allPorts.slice(0, 10)) {
        if (y < 100) break;
        page.drawText(`• [${p.unlocode}] ${p.name} (${p.country}) - Wait: ${p.anchorageWaitHours}h | Severity: ${p.congestionSeverity}`, {
          x: 50, y, size: 9, font: regularFont, color: rgb(0.2, 0.2, 0.2)
        });
        y -= 20;
      }

      const pdfBytes = await pdfDoc.save();
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename=maritime_advisory_report.pdf');
      res.send(Buffer.from(pdfBytes));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/export/csv', (req, res) => {
    try {
      const allVoyages = db.select().from(voyages).all();
      const csvData = allVoyages.map(v => {
        const vessel = db.select().from(vessels).where(eq(vessels.id, v.vesselId)).get();
        return {
          VoyageNumber: v.voyageNumber,
          VesselName: vessel ? vessel.name : 'Unknown',
          IMO: vessel ? vessel.imo : '',
          POL: v.polUnlocode,
          POD: v.podUnlocode,
          PublishedETA: v.publishedEta,
          PredictiveETA: v.predictiveEta,
          Status: v.status,
          ContainerCount: v.containerCount,
          DemurrageRiskUSD: v.demurrageRiskUsd
        };
      });

      const csv = Papa.unparse(csvData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=vessel_voyages_export.csv');
      res.send(csv);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware integration for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Open Maritime Vessel Tracker running on http://localhost:${PORT}`);
  });
}

startServer();
