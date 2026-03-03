import React, { useState, useRef } from 'react';
import { CrisisReport, Resource } from '../types';
import { getSeverityColor, getSeverityLabel, autoAssignResource, DISASTER_ICONS, generateXCrisis } from '../utils/crisis';
import { insforge } from '../lib/insforge';

interface ResponderLayerProps {
    reports: CrisisReport[];
    resources: Resource[];
    onUpdate: (updatedReport: CrisisReport) => void;
    onResourceUpdate: (resources: Resource[]) => void;
    onNewCrisis: (crisis: CrisisReport) => void;
    onReportRemoved: (id: string) => void;
}

type PopupKind = 'dispatched' | 'rescued' | 'new_crisis' | 'solved';

interface ActivePopup {
    kind: PopupKind;
    report: CrisisReport;
    assignment?: string;
    newCrisis?: CrisisReport;
    countdown: number;
}

/** Detects X-sourced or auto-generated reports */
function isXSourced(report: CrisisReport): boolean {
    return (
        report.details?.includes('[X Report]') ||
        report.id?.startsWith('x-auto-') ||
        false
    );
}

export const ResponderLayer: React.FC<ResponderLayerProps> = ({
    reports,
    resources,
    onUpdate,
    onResourceUpdate,
    onNewCrisis,
    onReportRemoved,
}) => {
    const [assigningId, setAssigningId] = useState<string | null>(null);
    const [localResources, setLocalResources] = useState<Resource[]>(resources);
    const [popup, setPopup] = useState<ActivePopup | null>(null);
    const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const sortedReports = [...reports].sort((a, b) => b.severity_score - a.severity_score);

    const clearPopup = () => {
        if (countdownRef.current) clearInterval(countdownRef.current);
        setPopup(null);
    };

    const startCountdown = (
        total: number,
        onTick: (remaining: number) => void,
        onDone: () => void,
    ) => {
        let remaining = total;
        if (countdownRef.current) clearInterval(countdownRef.current);
        countdownRef.current = setInterval(() => {
            remaining -= 1;
            onTick(remaining);
            if (remaining <= 0) {
                if (countdownRef.current) clearInterval(countdownRef.current);
                onDone();
            }
        }, 1000);
    };

    const handleAssign = async (report: CrisisReport) => {
        setAssigningId(report.id);
        const assignment = autoAssignResource(report, localResources);

        // Update DB
        const { data, error } = await insforge.database
            .from('crisis_reports')
            .update({ status: 'Dispatched', assigned_resource: assignment })
            .eq('id', report.id)
            .select();

        const dispatched: CrisisReport = (!error && Array.isArray(data) && data[0])
            ? data[0] as CrisisReport
            : { ...report, status: 'Dispatched', assigned_resource: assignment };

        onUpdate(dispatched);

        // Mark resources unavailable
        const usedResources = localResources.map(r =>
            assignment.includes(r.name) ? { ...r, available: false } : r,
        );
        setLocalResources(usedResources);
        onResourceUpdate(usedResources);
        setAssigningId(null);

        // Show Dispatched popup → 10s countdown → auto-rescue
        setPopup({ kind: 'dispatched', report: dispatched, assignment, countdown: 10 });
        startCountdown(
            10,
            (remaining) => setPopup(p => p ? { ...p, countdown: remaining } : null),
            () => handleAutoRescue(dispatched, assignment, usedResources),
        );
    };

    const handleAutoRescue = async (
        report: CrisisReport,
        assignment: string,
        currentResources: Resource[],
    ) => {
        // Mark rescued in DB
        const { data, error } = await insforge.database
            .from('crisis_reports')
            .update({ status: 'Rescued' })
            .eq('id', report.id)
            .select();

        const rescued: CrisisReport = (!error && Array.isArray(data) && data[0])
            ? data[0] as CrisisReport
            : { ...report, status: 'Rescued' };

        onUpdate(rescued);

        // Free resources
        const freedResources = currentResources.map(r =>
            assignment.includes(r.name) ? { ...r, available: true } : r,
        );
        setLocalResources(freedResources);
        onResourceUpdate(freedResources);

        if (isXSourced(report)) {
            // ── X-SOURCED FLOW ──
            // Show "Rescued" popup (15s) → then auto-generate new X crisis
            setPopup({ kind: 'rescued', report: rescued, assignment, countdown: 15 });
            startCountdown(
                15,
                (remaining) => setPopup(p => p ? { ...p, countdown: remaining } : null),
                () => handleGenerateXCrisis(rescued),
            );
        } else {
            // ── USER-SUBMITTED / DEMO FLOW ──
            // Show "Crisis Solved" popup (5s) → then remove from map
            setPopup({ kind: 'solved', report: rescued, assignment, countdown: 5 });
            startCountdown(
                5,
                (remaining) => setPopup(p => p ? { ...p, countdown: remaining } : null),
                () => {
                    setPopup(null);
                    onReportRemoved(rescued.id);
                },
            );
        }
    };

    const handleGenerateXCrisis = async (rescuedReport: CrisisReport) => {
        const newCrisisData = generateXCrisis();

        // Save new X crisis to DB
        const { data, error } = await insforge.database
            .from('crisis_reports')
            .insert({
                type: newCrisisData.type,
                people_count: newCrisisData.people_count,
                urgency: newCrisisData.urgency,
                external_risk: newCrisisData.external_risk,
                report_density: newCrisisData.report_density,
                confidence_score: newCrisisData.confidence_score,
                details: newCrisisData.details,
                injury_detected: newCrisisData.injury_detected,
                severity_score: newCrisisData.severity_score,
                latitude: newCrisisData.latitude,
                longitude: newCrisisData.longitude,
                region: newCrisisData.region,
                status: 'Pending',
                assigned_resource: null,
            })
            .select();

        const newCrisis: CrisisReport = (!error && Array.isArray(data) && data[0])
            ? data[0] as CrisisReport
            : {
                ...newCrisisData,
                id: `x-auto-${Date.now()}`,
                created_at: new Date().toISOString(),
            };

        onNewCrisis(newCrisis);

        // Show "New X Crisis" popup for 5s then close
        setPopup({ kind: 'new_crisis', report: rescuedReport, newCrisis, countdown: 5 });
        startCountdown(
            5,
            (remaining) => setPopup(p => p ? { ...p, countdown: remaining } : null),
            clearPopup,
        );
    };

    // Manual "Mark as Rescued" button — same branching logic
    const handleManualRescue = (report: CrisisReport) => {
        const assignment = report.assigned_resource || 'Response Team';
        handleAutoRescue(report, assignment, localResources);
    };

    const getResourceIcon = (type: string) => {
        switch (type) {
            case 'boat': return '🚤';
            case 'ambulance': return '🚑';
            case 'helicopter': return '🚁';
            case 'shelter': return '🏠';
            default: return '🔧';
        }
    };

    const getStatusBadge = (status: string) => {
        const styles: Record<string, { bg: string; text: string }> = {
            Pending: { bg: '#ef444422', text: '#ef4444' },
            Dispatched: { bg: '#f9731622', text: '#f97316' },
            Rescued: { bg: '#22c55e22', text: '#22c55e' },
            Closed: { bg: '#64748b22', text: '#94a3b8' },
        };
        const s = styles[status] || styles.Pending;
        return (
            <span className="status-badge" style={{ background: s.bg, color: s.text }}>
                {status}
            </span>
        );
    };

    const getUnitLabel = (assignment: string) => {
        if (assignment.toLowerCase().includes('boat')) return '🚤 Rescue Boat';
        if (assignment.toLowerCase().includes('ambulance')) return '🚑 Ambulance';
        if (assignment.toLowerCase().includes('helicopter')) return '🚁 Helicopter';
        return '🚒 Response Unit';
    };

    return (
        <div className="responder-layer">

            {/* ── Popup Overlay ── */}
            {popup && (
                <div className="rescue-popup-overlay" onClick={clearPopup}>
                    <div
                        className={`rescue-popup popup-${popup.kind}`}
                        onClick={e => e.stopPropagation()}
                    >
                        {/* DISPATCHED */}
                        {popup.kind === 'dispatched' && (
                            <>
                                <div className="rescue-animation">🚑💨</div>
                                <h3>UNIT DISPATCHED!</h3>
                                <p>
                                    <strong>{getUnitLabel(popup.assignment || '')}</strong> is en route to{' '}
                                    <strong>{popup.report.region}</strong>
                                    {popup.report.people_count > 0 && ` for ${popup.report.people_count} people`}.
                                </p>
                                <div className="popup-assignment-tag">
                                    <span>📡 Assignment:</span> {popup.assignment}
                                </div>
                                <div className="countdown-ring">
                                    <svg viewBox="0 0 80 80">
                                        <circle cx="40" cy="40" r="34" className="ring-bg" />
                                        <circle
                                            cx="40" cy="40" r="34"
                                            className="ring-fill"
                                            style={{
                                                strokeDasharray: `${2 * Math.PI * 34}`,
                                                strokeDashoffset: `${2 * Math.PI * 34 * (1 - popup.countdown / 10)}`,
                                                stroke: '#f97316',
                                            }}
                                        />
                                    </svg>
                                    <span className="ring-label">{popup.countdown}s</span>
                                </div>
                                <p className="popup-hint">Auto-completing rescue in {popup.countdown}s…</p>
                            </>
                        )}

                        {/* RESCUED (X-sourced) */}
                        {popup.kind === 'rescued' && (
                            <>
                                <div className="rescue-animation" style={{ fontSize: '3.5rem' }}>✅🚑</div>
                                <h3 style={{ color: '#22c55e' }}>RESCUE COMPLETE!</h3>
                                <p>
                                    <strong>{popup.report.people_count} people</strong> rescued from{' '}
                                    <strong>{popup.report.region}</strong>.
                                </p>
                                <div className="popup-return-tag">
                                    <span>🔄 {getUnitLabel(popup.assignment || '')} returning to base</span>
                                </div>
                                <div className="countdown-ring">
                                    <svg viewBox="0 0 80 80">
                                        <circle cx="40" cy="40" r="34" className="ring-bg" />
                                        <circle
                                            cx="40" cy="40" r="34"
                                            className="ring-fill"
                                            style={{
                                                strokeDasharray: `${2 * Math.PI * 34}`,
                                                strokeDashoffset: `${2 * Math.PI * 34 * (1 - popup.countdown / 15)}`,
                                                stroke: '#22c55e',
                                            }}
                                        />
                                    </svg>
                                    <span className="ring-label">{popup.countdown}s</span>
                                </div>
                                <p className="popup-hint">New X-sourced crisis incoming in {popup.countdown}s…</p>
                            </>
                        )}

                        {/* SOLVED (user-submitted) */}
                        {popup.kind === 'solved' && (
                            <>
                                <div className="rescue-animation" style={{ fontSize: '3.5rem' }}>🏁✅</div>
                                <h3 style={{ color: '#22c55e' }}>CRISIS RESOLVED!</h3>
                                <p>
                                    The <strong>{popup.report.type}</strong> crisis at{' '}
                                    <strong>{popup.report.region}</strong> has been successfully resolved.
                                    <br />
                                    <strong style={{ color: '#22c55e' }}>{popup.report.people_count} people</strong> are safe.
                                </p>
                                <div className="popup-solved-tag">
                                    <span>📍 Removing from map in {popup.countdown}s…</span>
                                </div>
                                <div className="countdown-ring">
                                    <svg viewBox="0 0 80 80">
                                        <circle cx="40" cy="40" r="34" className="ring-bg" />
                                        <circle
                                            cx="40" cy="40" r="34"
                                            className="ring-fill"
                                            style={{
                                                strokeDasharray: `${2 * Math.PI * 34}`,
                                                strokeDashoffset: `${2 * Math.PI * 34 * (1 - popup.countdown / 5)}`,
                                                stroke: '#22c55e',
                                            }}
                                        />
                                    </svg>
                                    <span className="ring-label">{popup.countdown}s</span>
                                </div>
                                <p className="popup-hint">Report cleared from the intelligence layer</p>
                            </>
                        )}

                        {/* NEW X CRISIS */}
                        {popup.kind === 'new_crisis' && popup.newCrisis && (
                            <>
                                <div className="rescue-animation" style={{ fontSize: '2.5rem' }}>𝕏 🚨</div>
                                <h3 style={{ color: '#ef4444' }}>NEW CRISIS DETECTED FROM X!</h3>
                                <div className="new-crisis-card">
                                    <div className="new-crisis-type">
                                        {DISASTER_ICONS[popup.newCrisis.type] || '⚠️'}
                                        <strong>{popup.newCrisis.type}</strong>
                                        <span> — {popup.newCrisis.region}</span>
                                    </div>
                                    <div className="new-crisis-severity" style={{ color: getSeverityColor(popup.newCrisis.severity_score) }}>
                                        Severity: {popup.newCrisis.severity_score}/100 — {getSeverityLabel(popup.newCrisis.severity_score)}
                                    </div>
                                    <p className="new-crisis-details">{popup.newCrisis.details}</p>
                                    <div className="new-crisis-meta">
                                        <span>👥 {popup.newCrisis.people_count} people</span>
                                        <span>🚨 Urgency {popup.newCrisis.urgency}/10</span>
                                    </div>
                                </div>
                                <p className="popup-hint" style={{ marginTop: '8px' }}>
                                    Added to alert list &amp; map — closing in {popup.countdown}s
                                </p>
                            </>
                        )}

                        <button className="popup-close-btn" onClick={clearPopup}>✕ Close</button>
                    </div>
                </div>
            )}

            {/* ── Main Layout ── */}
            <div className="responder-layout">

                {/* Alert List */}
                <div className="alert-list-panel">
                    <div className="panel-header">
                        <h3>🚨 Active Alerts <span className="count-badge">{sortedReports.length}</span></h3>
                        <span className="panel-subtitle">Sorted High → Low Severity</span>
                    </div>

                    <div className="alert-list">
                        {sortedReports.length === 0 ? (
                            <div className="empty-state">
                                <span style={{ fontSize: '3rem' }}>✅</span>
                                <p>No active emergencies</p>
                            </div>
                        ) : (
                            sortedReports.map((report, idx) => (
                                <div
                                    key={report.id}
                                    className="alert-card"
                                    style={{ '--severity-color': getSeverityColor(report.severity_score) } as React.CSSProperties}
                                >
                                    <div className="alert-rank">#{idx + 1}</div>
                                    <div className="alert-content">
                                        <div className="alert-title">
                                            <span>{DISASTER_ICONS[report.type] || '⚠️'}</span>
                                            <strong>{report.type}</strong>
                                            <span className="alert-location">📍 {report.region}</span>
                                            {getStatusBadge(report.status)}
                                            {isXSourced(report) && (
                                                <span className="x-source-tag">𝕏 X-sourced</span>
                                            )}
                                        </div>

                                        <div className="alert-severity-bar">
                                            <div
                                                className="severity-fill"
                                                style={{
                                                    width: `${report.severity_score}%`,
                                                    background: getSeverityColor(report.severity_score),
                                                }}
                                            />
                                            <span className="severity-label">
                                                {getSeverityLabel(report.severity_score)} — {report.severity_score}/100
                                            </span>
                                        </div>

                                        <div className="alert-meta">
                                            <span>👥 {report.people_count} people</span>
                                            <span>🚨 Urgency {report.urgency}/10</span>
                                            {report.injury_detected && <span className="injury-tag">🏥 Injury</span>}
                                            <span>🕐 {new Date(report.created_at).toLocaleTimeString()}</span>
                                        </div>

                                        {report.details && (
                                            <div className="alert-details">{report.details.substring(0, 110)}…</div>
                                        )}

                                        {report.assigned_resource && (
                                            <div className="assigned-resource">
                                                <span>🔗 Assigned:</span> {report.assigned_resource}
                                            </div>
                                        )}

                                        {/* Source-aware note */}
                                        <div className="alert-source-note">
                                            {isXSourced(report)
                                                ? <span className="note-x">𝕏 Rescue → new X crisis auto-generated</span>
                                                : <span className="note-user">📋 User report → removed from map on rescue</span>
                                            }
                                        </div>

                                        <div className="alert-actions">
                                            {report.status === 'Pending' && (
                                                <button
                                                    className="dispatch-btn"
                                                    onClick={() => handleAssign(report)}
                                                    disabled={assigningId === report.id}
                                                >
                                                    {assigningId === report.id ? (
                                                        <><span className="spinner"></span> Dispatching…</>
                                                    ) : (
                                                        '🚀 Dispatch Relief'
                                                    )}
                                                </button>
                                            )}
                                            {report.status === 'Dispatched' && (
                                                <button
                                                    className="rescued-btn"
                                                    onClick={() => handleManualRescue(report)}
                                                >
                                                    ✅ Mark as Rescued
                                                </button>
                                            )}
                                            {report.status === 'Rescued' && (
                                                <div className="rescued-label">✅ Successfully Rescued</div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Resources Panel */}
                <div className="resources-panel">
                    <div className="panel-header">
                        <h3>🛠️ Available Resources</h3>
                        <span className="panel-subtitle">
                            {localResources.filter(r => r.available).length}/{localResources.length} available
                        </span>
                    </div>

                    <div className="resources-grid">
                        {localResources.map(resource => (
                            <div
                                key={resource.id}
                                className={`resource-card ${resource.available ? 'available' : 'unavailable'}`}
                            >
                                <div className="resource-icon">{getResourceIcon(resource.type)}</div>
                                <div className="resource-info">
                                    <strong>{resource.name}</strong>
                                    <span className="resource-location">📍 {resource.location}</span>
                                    {resource.type === 'shelter' && (
                                        <div className="capacity-bar">
                                            <div
                                                className="capacity-fill"
                                                style={{
                                                    width: `${(resource.currentCapacity / resource.capacity) * 100}%`,
                                                    background: resource.currentCapacity >= resource.capacity ? '#ef4444' : '#22c55e',
                                                }}
                                            />
                                            <span>{resource.currentCapacity}/{resource.capacity} capacity</span>
                                        </div>
                                    )}
                                </div>
                                <div className={`resource-status-dot ${resource.available ? 'green' : 'red'}`}></div>
                            </div>
                        ))}
                    </div>

                    {/* Auto-Assignment Logic */}
                    <div className="logic-card">
                        <h4>🤖 Auto-Assignment Rules</h4>
                        <div className="logic-rules">
                            <div className="logic-rule">
                                <span>🌊 + 👥 &gt;20 people</span>
                                <span>→ Rescue Boat</span>
                            </div>
                            <div className="logic-rule">
                                <span>🏥 Injury detected</span>
                                <span>→ Ambulance</span>
                            </div>
                            <div className="logic-rule">
                                <span>🏠 Shelter full</span>
                                <span>→ Redirect nearest</span>
                            </div>
                            <div className="logic-rule">
                                <span>🌊🌍 Tsunami/Quake</span>
                                <span>→ Helicopter</span>
                            </div>
                        </div>

                        <div className="dispatch-timeline">
                            <h4 style={{ marginTop: '12px', marginBottom: '8px' }}>⏱️ Auto Cycle</h4>
                            <div className="timeline-step">
                                <span className="tl-icon">🚀</span><span>Dispatch</span>
                                <span className="tl-arrow">→</span><span className="tl-time">10s</span>
                            </div>
                            <div className="timeline-step">
                                <span className="tl-icon">✅</span><span>Rescued</span>
                                <span className="tl-arrow">→</span><span className="tl-time">15s / 5s</span>
                            </div>
                            <div className="timeline-step x-row">
                                <span className="tl-icon">𝕏</span><span>X-crisis → new alert</span>
                            </div>
                            <div className="timeline-step user-row">
                                <span className="tl-icon">📋</span><span>User report → removed</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
