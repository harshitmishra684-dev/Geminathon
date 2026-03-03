import React, { useState } from 'react';
import { insforge } from '../lib/insforge';
import { DisasterType, CHENNAI_LOCATIONS } from '../types';
import { calculateSeverityScore, detectInjury } from '../utils/crisis';

interface ReportFormProps {
    onReportSubmitted: (report: any) => void;
}

export const ReportForm: React.FC<ReportFormProps> = ({ onReportSubmitted }) => {
    const [form, setForm] = useState({
        type: 'Flood' as DisasterType,
        people_count: 10,
        urgency: 5,
        external_risk: 5,
        report_density: 3,
        confidence_score: 85,
        details: '',
        region: 'Marina Beach',
        latitude: 13.0604,
        longitude: 80.2828,
    });
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState('');

    const handleLocationChange = (locationName: string) => {
        const loc = CHENNAI_LOCATIONS.find(l => l.name === locationName);
        if (loc) {
            setForm(f => ({ ...f, region: loc.name, latitude: loc.lat, longitude: loc.lng }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.details.trim()) {
            setError('Please describe the situation.');
            return;
        }
        setSubmitting(true);
        setError('');

        const severity_score = calculateSeverityScore(
            form.urgency,
            form.people_count,
            form.external_risk,
            form.report_density,
            form.confidence_score
        );
        const injury_detected = detectInjury(form.details);

        const { data, error: dbErr } = await insforge.database
            .from('crisis_reports')
            .insert({
                type: form.type,
                people_count: form.people_count,
                urgency: form.urgency,
                external_risk: form.external_risk,
                report_density: form.report_density,
                confidence_score: form.confidence_score,
                details: form.details,
                injury_detected,
                severity_score,
                latitude: form.latitude,
                longitude: form.longitude,
                region: form.region,
                status: 'Pending',
                assigned_resource: null,
            })
            .select();

        if (dbErr) {
            setError('Failed to submit report. Please try again.');
        } else if (data && data[0]) {
            onReportSubmitted(data[0]);
            setSubmitted(true);
            setForm({
                type: 'Flood',
                people_count: 10,
                urgency: 5,
                external_risk: 5,
                report_density: 3,
                confidence_score: 85,
                details: '',
                region: 'Marina Beach',
                latitude: 13.0604,
                longitude: 80.2828,
            });
            setTimeout(() => setSubmitted(false), 4000);
        }
        setSubmitting(false);
    };

    const disasterTypes: DisasterType[] = ['Earthquake', 'Flood', 'Tsunami', 'Fire', 'Other'];
    const icons: Record<DisasterType, string> = { Earthquake: '🌍', Flood: '🌊', Tsunami: '🌊', Fire: '🔥', Other: '⚠️' };

    return (
        <div className="report-form">
            <div className="form-header">
                <div className="form-icon">🆘</div>
                <div>
                    <h2>Report an Emergency</h2>
                    <p>Your report helps save lives. All submissions are monitored 24/7.</p>
                </div>
            </div>

            {submitted && (
                <div className="success-banner">
                    <span>✅</span>
                    <span>Report submitted successfully! Emergency responders have been notified.</span>
                </div>
            )}
            {error && (
                <div className="error-banner">
                    <span>❌</span>
                    <span>{error}</span>
                </div>
            )}

            <form onSubmit={handleSubmit} className="form-grid">
                <div className="form-group full-width">
                    <label>Disaster Type</label>
                    <div className="disaster-type-grid">
                        {disasterTypes.map(t => (
                            <button
                                key={t}
                                type="button"
                                className={`type-btn ${form.type === t ? 'active' : ''}`}
                                onClick={() => setForm(f => ({ ...f, type: t }))}
                            >
                                <span className="type-icon">{icons[t]}</span>
                                <span>{t}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="form-group">
                    <label>📍 Location</label>
                    <select
                        value={form.region}
                        onChange={e => handleLocationChange(e.target.value)}
                    >
                        {CHENNAI_LOCATIONS.map(l => (
                            <option key={l.name} value={l.name}>{l.name}</option>
                        ))}
                    </select>
                    <small style={{ color: '#94a3b8', marginTop: '4px', display: 'block' }}>
                        Lat: {form.latitude.toFixed(4)}, Lng: {form.longitude.toFixed(4)}
                    </small>
                </div>

                <div className="form-group">
                    <label>👥 People Affected: <strong style={{ color: '#f97316' }}>{form.people_count}</strong></label>
                    <input
                        type="range"
                        min={1}
                        max={200}
                        value={form.people_count}
                        onChange={e => setForm(f => ({ ...f, people_count: +e.target.value }))}
                    />
                    <div className="range-labels"><span>1</span><span>100</span><span>200</span></div>
                </div>

                <div className="form-group">
                    <label>🚨 Urgency Level: <strong style={{ color: form.urgency >= 8 ? '#ef4444' : form.urgency >= 5 ? '#f97316' : '#eab308' }}>{form.urgency}/10</strong></label>
                    <input
                        type="range"
                        min={1}
                        max={10}
                        value={form.urgency}
                        onChange={e => setForm(f => ({ ...f, urgency: +e.target.value }))}
                    />
                    <div className="range-labels"><span>Low</span><span>Medium</span><span>Critical</span></div>
                </div>

                <div className="form-group">
                    <label>🌧️ Weather/External Risk: <strong style={{ color: '#60a5fa' }}>{form.external_risk}/10</strong></label>
                    <input
                        type="range"
                        min={0}
                        max={10}
                        value={form.external_risk}
                        onChange={e => setForm(f => ({ ...f, external_risk: +e.target.value }))}
                    />
                    <div className="range-labels"><span>Clear</span><span>Alert</span><span>Severe</span></div>
                </div>

                <div className="form-group full-width">
                    <label>📝 Situation Description <span style={{ color: '#94a3b8' }}>(keywords like "injured", "blood" auto-detect medical need)</span></label>
                    <textarea
                        rows={4}
                        placeholder="Describe what you see... e.g. 'Water is 3 feet high, 15 people trapped on roof, one person is injured and needs medical help'"
                        value={form.details}
                        onChange={e => setForm(f => ({ ...f, details: e.target.value }))}
                        required
                    />
                    {form.details && detectInjury(form.details) && (
                        <div className="injury-detected">
                            🏥 Medical keywords detected — ambulance will be auto-assigned
                        </div>
                    )}
                </div>

                <div className="severity-preview full-width">
                    <span>Estimated Severity Score:</span>
                    <div className="severity-score-badge" style={{
                        background: `conic-gradient(
              ${form.urgency >= 8 ? '#ef4444' : form.urgency >= 5 ? '#f97316' : '#eab308'} 
              ${calculateSeverityScore(form.urgency, form.people_count, form.external_risk, form.report_density, form.confidence_score) * 3.6}deg,
              rgba(255,255,255,0.05) 0deg
            )`
                    }}>
                        <span>{calculateSeverityScore(form.urgency, form.people_count, form.external_risk, form.report_density, form.confidence_score)}</span>
                    </div>
                </div>

                <button type="submit" disabled={submitting} className="submit-btn full-width">
                    {submitting ? (
                        <><span className="spinner"></span> Submitting...</>
                    ) : (
                        <><span>🚀</span> Submit Emergency Report</>
                    )}
                </button>
            </form>
        </div>
    );
};
