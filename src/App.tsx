import React, { useState, useEffect, useRef } from 'react';
import { 
  Anchor, Navigation, Globe, Ship, MapPin, AlertTriangle, Clock, 
  ShieldAlert, FileText, Download, Search, RefreshCw, Layers, 
  User, DollarSign, Activity, Bell, CheckCircle2, XCircle, ChevronRight, BarChart2
} from 'lucide-react';
import L from 'leaflet';

export default function App() {
  // Navigation & Role State
  const [activeTab, setActiveTab] = useState<'map' | 'vessels' | 'ports' | 'schedules' | 'watchlists' | 'simulator' | 'audit' | 'public'>('map');
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; email: string; role: string }>({
    id: 'usr_1',
    name: 'Commander Alex Vance',
    email: 'admin@example.com',
    role: 'ADMIN'
  });
  const [usersList, setUsersList] = useState<any[]>([]);

  // Core Data State
  const [vessels, setVessels] = useState<any[]>([]);
  const [ports, setPorts] = useState<any[]>([]);
  const [voyages, setVoyages] = useState<any[]>([]);
  const [watchlists, setWatchlists] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVessel, setSelectedVessel] = useState<any | null>(null);
  const [selectedPort, setSelectedPort] = useState<any | null>(null);
  const [publicSearchQuery, setPublicSearchQuery] = useState('');
  const [publicResult, setPublicResult] = useState<any | null>(null);
  
  // Filters
  const [vesselFilterCarrier, setVesselFilterCarrier] = useState('ALL');
  const [vesselFilterStatus, setVesselFilterStatus] = useState('ALL');
  const [vesselSearchTerm, setVesselSearchTerm] = useState('');

  // Map reference
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMapInstance = useRef<L.Map | null>(null);

  // Fetch initial data
  const fetchData = async () => {
    try {
      const [uRes, vRes, pRes, voyRes, wRes, aRes] = await Promise.all([
        fetch('/api/users').then(r => r.json()),
        fetch('/api/vessels').then(r => r.json()),
        fetch('/api/ports').then(r => r.json()),
        fetch('/api/voyages').then(r => r.json()),
        fetch(`/api/watchlists/${currentUser.id}`).then(r => r.json()),
        fetch('/api/audit-logs').then(r => r.json()),
      ]);
      setUsersList(uRes);
      setVessels(vRes);
      setPorts(pRes);
      setVoyages(voyRes);
      setWatchlists(wRes);
      setAuditLogs(aRes);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load maritime data', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentUser]);

  // Handle Role Switch
  const handleUserSwitch = (user: any) => {
    setCurrentUser(user);
  };

  // Run Simulator
  const runSimulator = async (scenario: string) => {
    try {
      const res = await fetch('/api/simulator/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario, userId: currentUser.id })
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        fetchData();
      }
    } catch (err) {
      console.error('Simulator error', err);
    }
  };

  // Ingest AIS Webhook
  const handleAisIngest = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      imo: formData.get('imo'),
      lat: Number(formData.get('lat')),
      lng: Number(formData.get('lng')),
      speedKnots: Number(formData.get('speedKnots')),
      heading: Number(formData.get('heading')),
      draftMeters: Number(formData.get('draftMeters')),
      navStatus: formData.get('navStatus'),
      userId: currentUser.id
    };

    try {
      const res = await fetch('/api/ais/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        alert('AIS Telemetry successfully ingested and vessel position updated.');
        fetchData();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      console.error('AIS ingestion error', err);
    }
  };

  // Add Watchlist
  const addWatchlist = async (targetType: string, targetValue: string, notes: string) => {
    try {
      const res = await fetch('/api/watchlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id, targetType, targetValue, notes })
      });
      const data = await res.json();
      if (data.success) {
        fetchData();
        alert('Added to watchlist successfully.');
      }
    } catch (err) {
      console.error('Watchlist error', err);
    }
  };

  // Delete Watchlist
  const deleteWatchlist = async (id: string) => {
    try {
      await fetch(`/api/watchlists/${id}`, { method: 'DELETE' });
      fetchData();
    } catch (err) {
      console.error('Delete watchlist error', err);
    }
  };

  // Initialize Leaflet Map
  useEffect(() => {
    if (activeTab === 'map' && mapRef.current && !leafletMapInstance.current) {
      const map = L.map(mapRef.current, {
        center: [15, 100],
        zoom: 3,
        worldCopyJump: true,
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors & CARTO',
        maxZoom: 18,
      }).addTo(map);

      leafletMapInstance.current = map;
    }

    if (activeTab === 'map' && leafletMapInstance.current) {
      const map = leafletMapInstance.current;
      // Clear existing markers or add custom layer group if needed
      // For simplicity, let's update markers
    }

    return () => {
      if (leafletMapInstance.current && activeTab !== 'map') {
        leafletMapInstance.current.remove();
        leafletMapInstance.current = null;
      }
    };
  }, [activeTab, vessels, ports]);

  // Filtered vessels
  const filteredVessels = vessels.filter(v => {
    const matchesSearch = vesselSearchTerm === '' || 
      v.name.toLowerCase().includes(vesselSearchTerm.toLowerCase()) ||
      v.imo.includes(vesselSearchTerm) ||
      v.mmsi.includes(vesselSearchTerm);
    const matchesCarrier = vesselFilterCarrier === 'ALL' || v.carrier === vesselFilterCarrier;
    const matchesStatus = vesselFilterStatus === 'ALL' || v.navStatus === vesselFilterStatus;
    return matchesSearch && matchesCarrier && matchesStatus;
  });

  // Public search handler
  const handlePublicSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/vessels/${publicSearchQuery}`);
      const data = await res.json();
      if (res.ok) {
        setPublicResult(data);
      } else {
        setPublicResult({ error: 'Vessel or container not found in public registry.' });
      }
    } catch (err) {
      setPublicResult({ error: 'Lookup failed.' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b1329] flex flex-col items-center justify-center text-cyan-400">
        <Anchor className="w-12 h-12 animate-bounce mb-4" />
        <h2 className="text-xl font-bold tracking-wider">LOADING OPEN MARITIME TELEMETRY...</h2>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0b1329] text-slate-100">
      
      {/* TOP HEADER */}
      <header className="bg-[#111e38] border-b border-slate-800 px-6 py-3 flex items-center justify-between shadow-lg z-20">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-gradient-to-br from-cyan-500 to-blue-700 rounded-lg text-white shadow-md">
            <Anchor className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="font-extrabold text-lg tracking-wider text-cyan-400 flex items-center gap-2">
              OPEN MARITIME <span className="text-xs px-2 py-0.5 bg-cyan-950 text-cyan-300 rounded border border-cyan-800 font-mono">v1.0 ENTERPRISE</span>
            </h1>
            <p className="text-xs text-slate-400">Global Vessel Tracking, Port Congestion & AIS Telemetry Intelligence</p>
          </div>
        </div>

        {/* ROLE SWITCHER & USER INFO */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 bg-[#1b2a4a] px-3 py-1.5 rounded-lg border border-slate-700">
            <User className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-medium text-slate-300">Role:</span>
            <select 
              value={currentUser.id} 
              onChange={(e) => {
                const u = usersList.find(item => item.id === e.target.value);
                if (u) handleUserSwitch(u);
              }}
              className="bg-[#0b1329] text-cyan-300 text-xs font-bold rounded px-2 py-1 border border-slate-600 focus:outline-none"
            >
              {usersList.map(u => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <a 
              href="/api/export/pdf" 
              target="_blank" 
              rel="noreferrer"
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-medium transition shadow"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF Advisory</span>
            </a>
            <a 
              href="/api/export/csv" 
              target="_blank" 
              rel="noreferrer"
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-medium transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>CSV Export</span>
            </a>
          </div>
        </div>
      </header>

      {/* NAVIGATION TABS */}
      <nav className="bg-[#0f1a36] border-b border-slate-800 px-6 flex space-x-1 overflow-x-auto">
        {[
          { id: 'map', label: 'Sea-Lane & Port Map', icon: Globe },
          { id: 'vessels', label: 'Vessel Registry', icon: Ship },
          { id: 'ports', label: 'Port Congestion Engine', icon: MapPin },
          { id: 'schedules', label: 'Schedules & Predictive ETA', icon: Clock },
          { id: 'watchlists', label: 'Watchlists & Alerts', icon: Bell },
          { id: 'simulator', label: 'AIS & Voyage Simulator', icon: Activity },
          { id: 'audit', label: 'Immutable Audit Log', icon: ShieldAlert },
          { id: 'public', label: 'Public Shipper Portal', icon: Search },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center space-x-2 px-4 py-3 text-xs font-semibold border-b-2 transition whitespace-nowrap ${
                isActive 
                  ? 'border-cyan-400 text-cyan-400 bg-[#162548]' 
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#13203f]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-6 overflow-y-auto">

        {/* TAB 1: MAP & GLOBE */}
        {activeTab === 'map' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-[#111e38] border border-slate-800 p-4 rounded-xl flex items-center justify-between shadow">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Tracked Vessels</p>
                  <h3 className="text-2xl font-bold text-cyan-400">{vessels.length}</h3>
                </div>
                <Ship className="w-8 h-8 text-cyan-500 opacity-80" />
              </div>
              <div className="bg-[#111e38] border border-slate-800 p-4 rounded-xl flex items-center justify-between shadow">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Global Ports Monitored</p>
                  <h3 className="text-2xl font-bold text-emerald-400">{ports.length}</h3>
                </div>
                <MapPin className="w-8 h-8 text-emerald-500 opacity-80" />
              </div>
              <div className="bg-[#111e38] border border-slate-800 p-4 rounded-xl flex items-center justify-between shadow">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Critical Congestion Ports</p>
                  <h3 className="text-2xl font-bold text-rose-400">
                    {ports.filter(p => p.congestionSeverity === 'CRITICAL' || p.congestionSeverity === 'HIGH').length}
                  </h3>
                </div>
                <AlertTriangle className="w-8 h-8 text-rose-500 opacity-80" />
              </div>
              <div className="bg-[#111e38] border border-slate-800 p-4 rounded-xl flex items-center justify-between shadow">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Active Voyages</p>
                  <h3 className="text-2xl font-bold text-amber-400">{voyages.length}</h3>
                </div>
                <Clock className="w-8 h-8 text-amber-500 opacity-80" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* LEAFLET MAP */}
              <div className="lg:col-span-2 bg-[#111e38] border border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col h-[600px]">
                <div className="px-4 py-3 bg-[#162548] border-b border-slate-800 flex justify-between items-center">
                  <span className="text-xs font-bold tracking-wider text-slate-300 uppercase flex items-center gap-2">
                    <Globe className="w-4 h-4 text-cyan-400" /> Live AIS Sea-Lane & Port Congestion Map
                  </span>
                  <div className="flex items-center space-x-3 text-xs">
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span> Normal</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span> Moderate</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Critical</span>
                  </div>
                </div>
                <div ref={mapRef} className="flex-1 w-full relative z-10" />
              </div>

              {/* QUICK PORTS & VESSELS TELEMETRY SIDEBAR */}
              <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-4 flex flex-col h-[600px] overflow-hidden shadow-xl">
                <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center justify-between">
                  <span>Port Congestion Watchlist</span>
                  <span className="text-xs text-cyan-400 font-normal">UN/LOCODE</span>
                </h3>
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                  {ports.map(port => {
                    const severityColor = 
                      port.congestionSeverity === 'CRITICAL' ? 'bg-rose-950 text-rose-300 border-rose-800' :
                      port.congestionSeverity === 'HIGH' ? 'bg-amber-950 text-amber-300 border-amber-800' :
                      port.congestionSeverity === 'MODERATE' ? 'bg-yellow-950 text-yellow-300 border-yellow-800' :
                      'bg-emerald-950 text-emerald-300 border-emerald-800';

                    return (
                      <div 
                        key={port.id} 
                        onClick={() => setSelectedPort(port)}
                        className="bg-[#162548] hover:bg-[#1c305c] p-3 rounded-xl border border-slate-700/60 cursor-pointer transition"
                      >
                        <div className="flex justify-between items-start mb-1">
                          <div>
                            <span className="font-mono font-bold text-cyan-400 text-xs">{port.unlocode}</span>
                            <h4 className="font-semibold text-sm text-slate-100">{port.name}</h4>
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${severityColor}`}>
                            {port.congestionSeverity}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mt-2">
                          <div>Wait: <span className="text-slate-200 font-semibold">{port.anchorageWaitHours}h</span></div>
                          <div>Berth Util: <span className="text-slate-200 font-semibold">{port.berthUtilizationPercent}%</span></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: VESSEL REGISTRY */}
        {activeTab === 'vessels' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-[#111e38] p-4 rounded-2xl border border-slate-800">
              <div className="flex items-center space-x-3 w-full md:w-auto flex-1">
                <div className="relative flex-1 md:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input 
                    type="text" 
                    placeholder="Search by vessel name, IMO, MMSI..."
                    value={vesselSearchTerm}
                    onChange={(e) => setVesselSearchTerm(e.target.value)}
                    className="w-full bg-[#0b1329] border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <select 
                  value={vesselFilterCarrier}
                  onChange={(e) => setVesselFilterCarrier(e.target.value)}
                  className="bg-[#0b1329] text-xs text-slate-300 border border-slate-700 rounded-xl px-3 py-2 focus:outline-none"
                >
                  <option value="ALL">All Carriers</option>
                  <option value="MSC">MSC</option>
                  <option value="Maersk">Maersk</option>
                  <option value="CMA CGM">CMA CGM</option>
                  <option value="COSCO">COSCO</option>
                  <option value="ONE">ONE</option>
                </select>
                <select 
                  value={vesselFilterStatus}
                  onChange={(e) => setVesselFilterStatus(e.target.value)}
                  className="bg-[#0b1329] text-xs text-slate-300 border border-slate-700 rounded-xl px-3 py-2 focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="UNDERWAY">Underway</option>
                  <option value="AT_ANCHOR">At Anchor</option>
                  <option value="MOORED">Moored</option>
                  <option value="DELAYED">Delayed</option>
                </select>
              </div>
              <div className="text-xs text-slate-400 font-mono">
                Showing {filteredVessels.length} of {vessels.length} vessels
              </div>
            </div>

            <div className="bg-[#111e38] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#162548] text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                      <th className="p-4">Vessel / IMO</th>
                      <th className="p-4">Carrier & Alliance</th>
                      <th className="p-4">Type & TEU</th>
                      <th className="p-4">Position / Speed</th>
                      <th className="p-4">Nav Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-xs">
                    {filteredVessels.map(v => (
                      <tr key={v.id} className="hover:bg-[#162548]/50 transition">
                        <td className="p-4">
                          <div className="font-bold text-slate-100 flex items-center gap-2">
                            <Ship className="w-4 h-4 text-cyan-400" /> {v.name}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">IMO: {v.imo} | MMSI: {v.mmsi}</div>
                        </td>
                        <td className="p-4">
                          <div className="font-semibold text-slate-200">{v.carrier}</div>
                          <div className="text-[11px] text-slate-400">{v.alliance}</div>
                        </td>
                        <td className="p-4">
                          <div className="text-slate-200">{v.vesselType.replace('_', ' ')}</div>
                          <div className="text-[11px] text-cyan-400 font-mono">{v.teuCapacity ? `${v.teuCapacity.toLocaleString()} TEU` : 'N/A'}</div>
                        </td>
                        <td className="p-4 font-mono text-slate-300">
                          <div>{v.currentLat.toFixed(2)}°, {v.currentLng.toFixed(2)}°</div>
                          <div className="text-[11px] text-slate-400">{v.speedKnots} kts | {v.heading}°</div>
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded text-[10px] font-bold ${
                            v.navStatus === 'UNDERWAY' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                            v.navStatus === 'AT_ANCHOR' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                            v.navStatus === 'MOORED' ? 'bg-blue-950 text-blue-300 border border-blue-800' :
                            'bg-rose-950 text-rose-300 border border-rose-800'
                          }`}>
                            {v.navStatus}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <button 
                            onClick={() => addWatchlist('VESSEL', v.imo, `Tracked from registry: ${v.name}`)}
                            className="px-3 py-1.5 bg-[#1b2a4a] hover:bg-cyan-700 text-cyan-300 hover:text-white rounded-lg transition font-medium text-xs border border-slate-700"
                          >
                            + Watch
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PORT CONGESTION ENGINE */}
        {activeTab === 'ports' && (
          <div className="space-y-6">
            <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-100">Global Port & Terminal Congestion Engine</h3>
                  <p className="text-xs text-slate-400">Monitoring UN/LOCODE seaport dwell times, anchorage waits, and terminal utilization</p>
                </div>
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={() => runSimulator('CONGESTION_SURGE')}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition shadow"
                  >
                    Simulate Congestion Surge ⚡
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ports.map(port => {
                  const severityColor = 
                    port.congestionSeverity === 'CRITICAL' ? 'bg-rose-950 text-rose-300 border-rose-800' :
                    port.congestionSeverity === 'HIGH' ? 'bg-amber-950 text-amber-300 border-amber-800' :
                    port.congestionSeverity === 'MODERATE' ? 'bg-yellow-950 text-yellow-300 border-yellow-800' :
                    'bg-emerald-950 text-emerald-300 border-emerald-800';

                  return (
                    <div key={port.id} className="bg-[#162548] border border-slate-700/70 p-4 rounded-xl flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <span className="text-xs font-mono font-bold text-cyan-400">{port.unlocode}</span>
                            <h4 className="font-bold text-slate-100 text-sm">{port.name}</h4>
                            <p className="text-[11px] text-slate-400">{port.country}</p>
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${severityColor}`}>
                            {port.congestionSeverity}
                          </span>
                        </div>

                        <div className="space-y-2 mt-4 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Anchorage Wait:</span>
                            <span className="font-bold text-slate-100 font-mono">{port.anchorageWaitHours} hours</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Berth Utilization:</span>
                            <span className="font-bold text-slate-100 font-mono">{port.berthUtilizationPercent}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Vessels at Anchor:</span>
                            <span className="font-bold text-slate-100 font-mono">{port.vesselsAtAnchorCount}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Avg Cargo Dwell:</span>
                            <span className="font-bold text-slate-100 font-mono">{port.avgDwellHours} hours</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-700/60 flex justify-end">
                        <button 
                          onClick={() => addWatchlist('PORT', port.unlocode, `Port Congestion Watch: ${port.name}`)}
                          className="text-xs text-cyan-400 hover:text-cyan-300 font-medium flex items-center gap-1"
                        >
                          + Track Port
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SCHEDULES & PREDICTIVE ETA */}
        {activeTab === 'schedules' && (
          <div className="space-y-6">
            <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-100">Sailing Schedules & Predictive ETA Calculator</h3>
                  <p className="text-xs text-slate-400">Comparing published schedules vs. AIS congestion-adjusted predictive ETAs and demurrage financial exposure</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#162548] text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                      <th className="p-4">Voyage # & Vessel</th>
                      <th className="p-4">Route (POL &rarr; POD)</th>
                      <th className="p-4">Published ETA</th>
                      <th className="p-4">Predictive ETA</th>
                      <th className="p-4">Status</th>
                      {currentUser.role !== 'LOGISTICS_PLANNER' && (
                        <th className="p-4 text-right">Demurrage Risk Exposure</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-xs">
                    {voyages.map(voy => {
                      const vessel = vessels.find(v => v.id === voy.vesselId);
                      return (
                        <tr key={voy.id} className="hover:bg-[#162548]/50 transition">
                          <td className="p-4">
                            <div className="font-bold text-cyan-400 font-mono">{voy.voyageNumber}</div>
                            <div className="text-slate-300 text-[11px]">{vessel ? vessel.name : 'Unknown'}</div>
                          </td>
                          <td className="p-4 font-mono text-slate-300">
                            <span className="text-cyan-300 font-bold">{voy.polUnlocode}</span>
                            <span className="text-slate-500 mx-2">→</span>
                            <span className="text-cyan-300 font-bold">{voy.podUnlocode}</span>
                          </td>
                          <td className="p-4 text-slate-400 font-mono">
                            {new Date(voy.publishedEta).toLocaleDateString()}
                          </td>
                          <td className="p-4 text-amber-400 font-bold font-mono">
                            {new Date(voy.predictiveEta).toLocaleDateString()}
                          </td>
                          <td className="p-4">
                            <span className="px-2 py-1 rounded bg-blue-950 text-blue-300 border border-blue-800 text-[10px] font-bold">
                              {voy.status}
                            </span>
                          </td>
                          {currentUser.role !== 'LOGISTICS_PLANNER' && (
                            <td className="p-4 text-right font-mono font-bold text-rose-400">
                              ${voy.demurrageRiskUsd.toLocaleString()} USD
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: WATCHLISTS & ALERTS */}
        {activeTab === 'watchlists' && (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <h3 className="text-lg font-bold text-slate-100 mb-2">Container & Vessel Watchlist Subscriptions</h3>
              <p className="text-xs text-slate-400 mb-6">Automated delay alerts and schedule slippage tracking for your high-priority shipments.</p>

              <div className="space-y-3">
                {watchlists.map(item => (
                  <div key={item.id} className="bg-[#162548] p-4 rounded-xl border border-slate-700/70 flex justify-between items-center">
                    <div>
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                          {item.targetType}
                        </span>
                        <span className="font-bold text-slate-100 text-sm font-mono">{item.targetValue}</span>
                      </div>
                      <p className="text-xs text-slate-300">{item.notes}</p>
                      <span className="text-[10px] text-slate-500 font-mono mt-1 block">Added: {new Date(item.createdAt).toLocaleString()}</span>
                    </div>
                    <button 
                      onClick={() => deleteWatchlist(item.id)}
                      className="px-3 py-1.5 bg-rose-950 hover:bg-rose-900 text-rose-300 rounded-lg text-xs font-medium border border-rose-800 transition"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                {watchlists.length === 0 && (
                  <div className="text-center py-12 text-slate-500 text-xs">
                    No active watchlists found. Add vessels or containers from the registry.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: AIS & VOYAGE SIMULATOR */}
        {activeTab === 'simulator' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* AIS WEBHOOK SIMULATOR */}
            <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <h3 className="text-base font-bold text-slate-100 mb-2">AIS Webhook Telemetry Ingestion</h3>
              <p className="text-xs text-slate-400 mb-4">Simulate incoming AIS transponder data broadcasts (`POST /api/ais/ingest`).</p>

              <form onSubmit={handleAisIngest} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Vessel IMO Number</label>
                  <input 
                    type="text" 
                    name="imo" 
                    defaultValue="9839270" 
                    required
                    className="w-full bg-[#0b1329] border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500 font-mono" 
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Latitude</label>
                    <input 
                      type="number" 
                      step="any" 
                      name="lat" 
                      defaultValue="1.3500" 
                      required
                      className="w-full bg-[#0b1329] border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500 font-mono" 
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Longitude</label>
                    <input 
                      type="number" 
                      step="any" 
                      name="lng" 
                      defaultValue="103.9000" 
                      required
                      className="w-full bg-[#0b1329] border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500 font-mono" 
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Speed (Knots)</label>
                    <input 
                      type="number" 
                      step="any" 
                      name="speedKnots" 
                      defaultValue="19.5" 
                      className="w-full bg-[#0b1329] border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500 font-mono" 
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Heading (°)</label>
                    <input 
                      type="number" 
                      name="heading" 
                      defaultValue="145" 
                      className="w-full bg-[#0b1329] border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500 font-mono" 
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Draft (M)</label>
                    <input 
                      type="number" 
                      step="any" 
                      name="draftMeters" 
                      defaultValue="16.2" 
                      className="w-full bg-[#0b1329] border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500 font-mono" 
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Navigation Status</label>
                  <select 
                    name="navStatus" 
                    className="w-full bg-[#0b1329] border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none"
                  >
                    <option value="UNDERWAY">Underway using Engine</option>
                    <option value="AT_ANCHOR">At Anchor</option>
                    <option value="MOORED">Moored</option>
                    <option value="DELAYED">Delayed</option>
                  </select>
                </div>
                <button 
                  type="submit"
                  className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold transition shadow"
                >
                  Send AIS Telemetry Payload
                </button>
              </form>
            </div>

            {/* SCENARIO SIMULATOR */}
            <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100 mb-2">Port Congestion & Weather Disruptions</h3>
                <p className="text-xs text-slate-400 mb-6">Test macro-economic congestion surges and extreme weather delay models instantly.</p>

                <div className="space-y-4">
                  <div className="bg-[#162548] p-4 rounded-xl border border-slate-700/60">
                    <h4 className="font-bold text-slate-200 text-sm mb-1">Global Port Congestion Surge</h4>
                    <p className="text-xs text-slate-400 mb-3">Increases anchorage wait times by 35%, berth utilization, and recalculates demurrage risk exposure.</p>
                    <button 
                      onClick={() => runSimulator('CONGESTION_SURGE')}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition"
                    >
                      Trigger Congestion Surge 📈
                    </button>
                  </div>

                  <div className="bg-[#162548] p-4 rounded-xl border border-slate-700/60">
                    <h4 className="font-bold text-slate-200 text-sm mb-1">Typhoon Warning (East Asia Sea-Lanes)</h4>
                    <p className="text-xs text-slate-400 mb-3">Reduces vessel speeds in Asian sea lanes to 4.5 knots and flags weather delays.</p>
                    <button 
                      onClick={() => runSimulator('TYPHOON_DELAY')}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition"
                    >
                      Trigger Typhoon Warning 🌀
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 text-center">
                <button 
                  onClick={() => runSimulator('NORMAL')}
                  className="text-xs text-slate-400 hover:text-slate-200 underline"
                >
                  Reset Simulation to Default Normal State
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="space-y-6 max-w-5xl mx-auto">
            <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <h3 className="text-lg font-bold text-slate-100 mb-1">Immutable Audit Trail & RBAC Security Log</h3>
              <p className="text-xs text-slate-400 mb-6">Tracking all vessel schedule adjustments, AIS ingestions, and simulation triggers across user roles.</p>

              <div className="space-y-2.5">
                {auditLogs.map(log => (
                  <div key={log.id} className="bg-[#162548] p-3.5 rounded-xl border border-slate-700/60 flex justify-between items-center text-xs">
                    <div>
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono">
                          {log.action}
                        </span>
                        <span className="font-bold text-slate-200">{log.userName}</span>
                        <span className="text-slate-500">•</span>
                        <span className="text-slate-400 font-mono">{log.entityType}: {log.entityId}</span>
                      </div>
                      <p className="text-slate-300 text-xs">{log.details}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 8: PUBLIC SHIPPER PORTAL */}
        {activeTab === 'public' && (
          <div className="space-y-6 max-w-3xl mx-auto">
            <div className="bg-[#111e38] border border-slate-800 rounded-2xl p-8 shadow-xl text-center">
              <h3 className="text-xl font-bold text-cyan-400 mb-2">Public Vessel & Port Status Portal</h3>
              <p className="text-xs text-slate-400 mb-6">Shippers and consignees can track live vessel position, port congestion status, and updated ETA without login.</p>

              <form onSubmit={handlePublicSearch} className="flex gap-2 max-w-lg mx-auto mb-8">
                <input 
                  type="text" 
                  placeholder="Enter Vessel IMO Number (e.g. 9839270)..."
                  value={publicSearchQuery}
                  onChange={(e) => setPublicSearchQuery(e.target.value)}
                  className="flex-1 bg-[#0b1329] border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 font-mono"
                />
                <button 
                  type="submit"
                  className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold transition shadow"
                >
                  Track Vessel
                </button>
              </form>

              {publicResult && (
                <div className="bg-[#162548] p-6 rounded-2xl border border-slate-700 text-left">
                  {publicResult.error ? (
                    <div className="text-rose-400 text-xs font-bold text-center py-4">{publicResult.error}</div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex justify-between items-start border-b border-slate-700 pb-4">
                        <div>
                          <span className="text-xs font-mono text-cyan-400 font-bold">IMO: {publicResult.vessel.imo}</span>
                          <h4 className="text-lg font-bold text-slate-100">{publicResult.vessel.name}</h4>
                          <p className="text-xs text-slate-400">Carrier: {publicResult.vessel.carrier} ({publicResult.vessel.alliance})</p>
                        </div>
                        <span className="px-3 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-xs font-bold">
                          {publicResult.vessel.navStatus}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
                        <div className="bg-[#0b1329] p-3 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px]">LAT / LNG</span>
                          <span className="text-slate-200">{publicResult.vessel.currentLat.toFixed(2)}°, {publicResult.vessel.currentLng.toFixed(2)}°</span>
                        </div>
                        <div className="bg-[#0b1329] p-3 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px]">SPEED</span>
                          <span className="text-slate-200">{publicResult.vessel.speedKnots} Knots</span>
                        </div>
                        <div className="bg-[#0b1329] p-3 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px]">HEADING</span>
                          <span className="text-slate-200">{publicResult.vessel.heading}°</span>
                        </div>
                        <div className="bg-[#0b1329] p-3 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px]">TEU CAPACITY</span>
                          <span className="text-slate-200">{publicResult.vessel.teuCapacity.toLocaleString()}</span>
                        </div>
                      </div>

                      {publicResult.activeVoyage && (
                        <div className="mt-4 pt-4 border-t border-slate-700 text-xs space-y-2">
                          <div className="font-bold text-slate-300">Active Voyage: {publicResult.activeVoyage.voyageNumber}</div>
                          <div className="flex justify-between text-slate-400">
                            <span>Route: {publicResult.activeVoyage.polUnlocode} → {publicResult.activeVoyage.podUnlocode}</span>
                            <span>Predictive ETA: <strong className="text-cyan-400">{new Date(publicResult.activeVoyage.predictiveEta).toLocaleDateString()}</strong></span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer className="bg-[#111e38] border-t border-slate-800 px-6 py-3 text-center text-xs text-slate-500">
        Open Maritime Vessel & Port Congestion Tracker v1.0 • Apache-2.0 Open Source Repository • Enterprise AIS Telemetry Engine
      </footer>

    </div>
  );
}
