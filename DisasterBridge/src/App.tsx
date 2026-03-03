import { useState, useEffect } from 'react';
import { insforge } from './lib/insforge';
import { CrisisReport, Resource } from './types';
import { CrisisMap } from './components/CrisisMap';
import { ReportForm } from './components/ReportForm';
import { ResponderLayer } from './components/ResponderLayer';
import { SocialFeedPanel } from './components/SocialFeedPanel';
import { AIAdvisor } from './components/AIAdvisor';
import { MOCK_RESOURCES, MOCK_SOCIAL_FEEDS } from './utils/crisis';
import { askGemini } from './lib/gemini';

// Pre-seeded demo reports for Chennai
const DEMO_REPORTS: Omit<CrisisReport, 'id' | 'created_at'>[] = [
  {
    type: 'Flood',
    people_count: 45,
    urgency: 9,
    external_risk: 8,
    report_density: 12,
    confidence_score: 90,
    details: 'Severe flooding near Marina Beach. 45 people stranded on rooftops. Multiple injured. Water level rising rapidly.',
    injury_detected: true,
    severity_score: 84,
    latitude: 13.0604,
    longitude: 80.2828,
    region: 'Marina Beach',
    status: 'Pending',
    assigned_resource: null,
  },
  {
    type: 'Earthquake',
    people_count: 30,
    urgency: 8,
    external_risk: 5,
    report_density: 8,
    confidence_score: 85,
    details: 'Building partially collapsed in Adyar. Trapped survivors heard calling for help inside rubble.',
    injury_detected: true,
    severity_score: 72,
    latitude: 13.0067,
    longitude: 80.2572,
    region: 'Adyar',
    status: 'Dispatched',
    assigned_resource: 'NDRF Helicopter: NDRF Helicopter | Ambulance Unit 2: Ambulance Unit 2',
  },
  {
    type: 'Tsunami',
    people_count: 120,
    urgency: 10,
    external_risk: 10,
    report_density: 15,
    confidence_score: 95,
    details: 'Tsunami warning issued! Massive waves approaching Thiruvanmiyur coastline. 120+ people on beach.',
    injury_detected: false,
    severity_score: 91,
    latitude: 12.9830,
    longitude: 80.2590,
    region: 'Thiruvanmiyur',
    status: 'Pending',
    assigned_resource: null,
  },
  {
    type: 'Flood',
    people_count: 18,
    urgency: 6,
    external_risk: 6,
    report_density: 5,
    confidence_score: 80,
    details: 'Velachery residential area flooded. 18 people including 3 elderly need evacuation.',
    injury_detected: false,
    severity_score: 52,
    latitude: 12.9784,
    longitude: 80.2209,
    region: 'Velachery',
    status: 'Pending',
    assigned_resource: null,
  },
];

type View = 'intelligence' | 'responder' | 'feed';

export default function App() {
  const [view, setView] = useState<View>('intelligence');
  const [reports, setReports] = useState<CrisisReport[]>([]);
  const [resources, setResources] = useState<Resource[]>(MOCK_RESOURCES);
  const [showSocialFeeds, setShowSocialFeeds] = useState(true);
  const [selectedReport, setSelectedReport] = useState<CrisisReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAI, setShowAI] = useState(false);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    setLoading(true);

    // Load existing active reports from DB
    const { data, error } = await insforge.database
      .from('crisis_reports')
      .select()
      .order('severity_score', { ascending: false });

    const base: CrisisReport[] = (!error && Array.isArray(data) && data.length > 0)
      ? (data as CrisisReport[]).filter(r => r.status !== 'Rescued' && r.status !== 'Closed')
      : DEMO_REPORTS.map((r, i) => ({
        ...r,
        id: `demo-${i}`,
        created_at: new Date(Date.now() - i * 5 * 60000).toISOString(),
      }));

    // ── Gemini AI: generate a fresh crisis on every load ──
    try {
      const prompt = `Generate a single realistic emergency crisis report for Chennai, India right now (${new Date().toLocaleTimeString()}). Return ONLY valid JSON with these exact fields, no explanation:
{"type":"Flood","region":"Adyar","latitude":13.0067,"longitude":80.2572,"details":"🚨 Building collapse in Adyar. 30 residents trapped.","people_count":30,"urgency":8,"external_risk":4,"report_density":7,"confidence_score":90}

Generate a DIFFERENT real Chennai locality, disaster type, and incident. Vary the coordinates within 13.0-13.2 lat and 80.1-80.3 lng. Return ONLY the JSON object.`;

      const raw = await askGemini(prompt, 300);
      // Strip markdown code fences if Gemini wraps with them
      const clean = raw.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(clean);

      const w1 = 0.30, w2 = 0.25, w3 = 0.15, w4 = 0.15, w5 = 0.15;
      const severity_score = Math.round((
        w1 * Math.min((parsed.urgency || 5) / 10, 1) +
        w2 * Math.min((parsed.people_count || 20) / 100, 1) +
        w3 * Math.min((parsed.external_risk || 5) / 10, 1) +
        w4 * Math.min((parsed.report_density || 5) / 20, 1) +
        w5 * Math.min((parsed.confidence_score || 80) / 100, 1)
      ) * 100);

      const injuryKeywords = ['injur', 'wound', 'blood', 'medic', 'hospital', 'ambulance', 'hurt', 'broken', 'pain', 'dead', 'casualt'];
      const injury_detected = injuryKeywords.some(k => (parsed.details || '').toLowerCase().includes(k));

      const aiReport: CrisisReport = {
        id: `ai-${Date.now()}`,
        created_at: new Date().toISOString(),
        type: parsed.type || 'Other',
        region: parsed.region || 'Chennai',
        latitude: parseFloat(parsed.latitude) || 13.0827,
        longitude: parseFloat(parsed.longitude) || 80.2707,
        details: `[AI] ${parsed.details || 'Gemini-generated crisis report'}`,
        people_count: parseInt(parsed.people_count) || 20,
        urgency: parseInt(parsed.urgency) || 5,
        external_risk: parseInt(parsed.external_risk) || 5,
        report_density: parseInt(parsed.report_density) || 5,
        confidence_score: parseInt(parsed.confidence_score) || 80,
        injury_detected,
        severity_score,
        status: 'Pending',
        assigned_resource: null,
      };

      setReports([aiReport, ...base].sort((a, b) => b.severity_score - a.severity_score));
    } catch (err) {
      console.error('[Gemini crisis gen failed]', err);
      // AI failed — fall back to base reports
      setReports(base.sort((a, b) => b.severity_score - a.severity_score));
    }

    setLoading(false);
  };

  const handleReportSubmitted = (report: CrisisReport) => {
    setReports(prev => [report, ...prev].sort((a, b) => b.severity_score - a.severity_score));
  };

  const handleReportUpdate = (updated: CrisisReport) => {
    setReports(prev => prev.map(r => r.id === updated.id ? updated : r));
  };

  const handleNewCrisis = (newReport: CrisisReport) => {
    setReports(prev => [newReport, ...prev].sort((a, b) => b.severity_score - a.severity_score));
    // Auto-switch to CrisisMap so user sees the new pin appear
    setView('intelligence');
  };

  const handleReportRemoved = (id: string) => {
    setReports(prev => prev.filter(r => r.id !== id));
  };

  const stats = {
    total: reports.length,
    critical: reports.filter(r => r.severity_score >= 75).length,
    dispatched: reports.filter(r => r.status === 'Dispatched').length,
    rescued: reports.filter(r => r.status === 'Rescued').length,
  };

  const navItems: { id: View; label: string; icon: string; desc: string }[] = [
    { id: 'intelligence', label: 'CrisisMap', icon: '🗺️', desc: 'Intelligence Layer' },
    { id: 'responder', label: 'ReliefRoute', icon: '🚑', desc: 'Responder Layer' },
    { id: 'feed', label: 'Live Feed', icon: '📡', desc: 'Social Intelligence' },
  ];

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-content">
          <div className="loading-logo">🌉</div>
          <h1>DisasterBridge</h1>
          <p>Initializing AI Coordination System...</p>
          <div className="loading-bar">
            <div className="loading-fill"></div>
          </div>
          <div className="loading-status">Connecting to Intel Layer...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Top Navigation */}
      <header className="top-header">
        <div className="header-left">
          <div className="logo">
            <span className="logo-icon">🌉</span>
            <div>
              <span className="logo-title">DisasterBridge</span>
              <span className="logo-subtitle">3-Layer AI Coordination System</span>
            </div>
          </div>
          <div className="system-badge">
            <span className="live-dot pulse"></span>
            <span>LIVE — Chennai, India</span>
          </div>
        </div>

        <nav className="nav-tabs">
          {navItems.map(item => (
            <button
              key={item.id}
              className={`nav-tab ${view === item.id ? 'active' : ''}`}
              onClick={() => setView(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <div>
                <div className="nav-label">{item.label}</div>
                <div className="nav-desc">{item.desc}</div>
              </div>
            </button>
          ))}
        </nav>

        <div className="header-right">
          <button className="ai-toggle-btn" onClick={() => setShowAI(!showAI)}>
            <span style={{ fontSize: '12px' }}>✦</span> Gemini Advisor
          </button>
          <div className="stats-header">
            <div className="stat-chip critical">{stats.critical} Critical</div>
            <div className="stat-chip dispatched">{stats.dispatched} Active</div>
            <div className="stat-chip rescued">{stats.rescued} Rescued</div>
          </div>
        </div>
      </header>

      <div className="main-layout">
        {/* Intelligence Layer: CrisisMap */}
        {view === 'intelligence' && (
          <div className="intelligence-view">
            <div className="map-container">
              <div className="map-toolbar">
                <div className="toolbar-left">
                  <h2>🗺️ CrisisMap — Chennai Live</h2>
                  <span className="report-count">{reports.length} active incidents</span>
                </div>
                <div className="toolbar-right">
                  <label className="toggle-label">
                    <input
                      type="checkbox"
                      checked={showSocialFeeds}
                      onChange={e => setShowSocialFeeds(e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                    <span>Social Feeds on Map</span>
                  </label>
                  <button className="refresh-btn" onClick={loadReports}>
                    🔄 Refresh
                  </button>
                </div>
              </div>
              <div className="map-area">
                <CrisisMap
                  reports={reports}
                  showSocialFeeds={showSocialFeeds}
                  onReportClick={(r) => { setSelectedReport(r); setShowAI(true); }}
                />
              </div>
            </div>

            <div className="side-panel">
              <ReportForm onReportSubmitted={handleReportSubmitted} />

              <div className="mini-stats">
                <h3>📊 System Overview</h3>
                <div className="mini-stats-grid">
                  <div className="mini-stat">
                    <span className="ms-value" style={{ color: '#ef4444' }}>{stats.total}</span>
                    <span className="ms-label">Total Reports</span>
                  </div>
                  <div className="mini-stat">
                    <span className="ms-value" style={{ color: '#ff1f1f' }}>{stats.critical}</span>
                    <span className="ms-label">Critical</span>
                  </div>
                  <div className="mini-stat">
                    <span className="ms-value" style={{ color: '#f97316' }}>{stats.dispatched}</span>
                    <span className="ms-label">Dispatched</span>
                  </div>
                  <div className="mini-stat">
                    <span className="ms-value" style={{ color: '#22c55e' }}>{stats.rescued}</span>
                    <span className="ms-label">Rescued</span>
                  </div>
                </div>

                <div className="severity-formula">
                  <h4>⚡ Severity Formula</h4>
                  <div className="formula-text">
                    Score = W₁×Urgency + W₂×People + W₃×Weather + W₄×Density + W₅×Confidence
                  </div>
                  <div className="formula-weights">
                    <span>W₁=0.30</span>
                    <span>W₂=0.25</span>
                    <span>W₃=0.15</span>
                    <span>W₄=0.15</span>
                    <span>W₅=0.15</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Responder Layer: ReliefRoute */}
        {view === 'responder' && (
          <div className="responder-view">
            <div className="view-header">
              <h2>🚑 ReliefRoute — Responder Coordination</h2>
              <p>Dispatch resources, track rescues, manage the response chain</p>
            </div>
            <ResponderLayer
              reports={reports}
              resources={resources}
              onUpdate={handleReportUpdate}
              onResourceUpdate={setResources}
              onNewCrisis={handleNewCrisis}
              onReportRemoved={handleReportRemoved}
            />
          </div>
        )}

        {/* Social Intelligence Feed */}
        {view === 'feed' && (
          <div className="feed-view">
            <div className="view-header">
              <h2>📡 Live Intelligence Feed</h2>
              <p>Real-time data collected from X (Twitter) and Emergency Call Lines</p>
            </div>
            <SocialFeedPanel />
          </div>
        )}
      </div>

      {/* Floating AI Advisor */}
      {showAI && (
        <div className="ai-panel-floating">
          <div className="ai-panel-header">
            <span>✦ Gemini AI Coordinator</span>
            <button onClick={() => setShowAI(false)}>✕</button>
          </div>
          <AIAdvisor selectedReport={selectedReport} stats={stats} />
        </div>
      )}

      {/* Alert ticker at bottom */}
      <div className="alert-ticker">
        <div className="ticker-label">🔴 LIVE</div>
        <div className="ticker-track">
          <div className="ticker-content">
            {MOCK_SOCIAL_FEEDS.map(f => (
              <span key={f.id} className="ticker-item">
                [{f.platform}] {f.type} — Urgency {f.urgency}/10 — {f.content.substring(0, 60)}...&nbsp;&nbsp;&nbsp;
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
