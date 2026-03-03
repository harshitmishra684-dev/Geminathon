import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CrisisReport } from '../types';
import { getSeverityColor, getSeverityLabel, DISASTER_ICONS, MOCK_SOCIAL_FEEDS } from '../utils/crisis';

// Fix default marker icons for Leaflet + Vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

function createCrisisIcon(severity: number, type: string, isAI = false, isXSource = false) {
    const color = getSeverityColor(severity);
    const icon = DISASTER_ICONS[type as keyof typeof DISASTER_ICONS] || '⚠️';
    const isCritical = severity >= 75;
    const badge = isAI
        ? `<div class="marker-badge ai-badge">✦AI</div>`
        : isXSource
            ? `<div class="marker-badge x-badge">𝕏</div>`
            : '';

    return L.divIcon({
        className: '',
        html: `
      <div class="crisis-marker ${isCritical ? 'critical-pulse' : ''}" style="--marker-color: ${color};">
        ${badge}
        ${isCritical ? '<div class="skull-warning">💀</div>' : ''}
        <div class="marker-inner">
          <span class="marker-icon">${icon}</span>
          <span class="marker-score">${severity}</span>
        </div>
        <div class="marker-ring"></div>
      </div>
    `,
        iconSize: [56, 56],
        iconAnchor: [28, 28],
        popupAnchor: [0, -32],
    });
}

function createSocialIcon(platform: string) {
    return L.divIcon({
        className: '',
        html: `
      <div class="social-marker">
        <span>${platform === 'X' ? '𝕏' : '📞'}</span>
      </div>
    `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -18],
    });
}

interface CrisisMapProps {
    reports: CrisisReport[];
    showSocialFeeds: boolean;
    onReportClick: (report: CrisisReport) => void;
}

// Chennai center
const CHENNAI_CENTER: [number, number] = [13.0827, 80.2707];

const getStatusColor = (status: string) => {
    switch (status) {
        case 'Pending': return '#ef4444';
        case 'Dispatched': return '#f97316';
        case 'Rescued': return '#22c55e';
        case 'Closed': return '#64748b';
        default: return '#ef4444';
    }
};

export const CrisisMap: React.FC<CrisisMapProps> = ({ reports, showSocialFeeds, onReportClick }) => {
    // Only show active (non-resolved) reports on the map
    const activeReports = reports.filter(r => r.status !== 'Rescued' && r.status !== 'Closed');

    return (
        <div className="crisis-map-wrapper">
            <MapContainer
                center={CHENNAI_CENTER}
                zoom={12}
                style={{ width: '100%', height: '100%', borderRadius: '16px' }}
            >
                <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                    attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                />

                {/* Crisis report markers — only active ones */}
                {activeReports.map(report => (
                    <React.Fragment key={report.id}>
                        <Circle
                            center={[report.latitude, report.longitude]}
                            radius={500}
                            pathOptions={{
                                color: getSeverityColor(report.severity_score),
                                fillColor: getSeverityColor(report.severity_score),
                                fillOpacity: 0.12,
                                weight: 2,
                                dashArray: report.severity_score >= 75 ? '0' : '6',
                            }}
                        />
                        <Marker
                            position={[report.latitude, report.longitude]}
                            icon={createCrisisIcon(
                                report.severity_score,
                                report.type,
                                report.id?.startsWith('ai-') || report.details?.startsWith('[AI]'),
                                report.details?.includes('[X Report]') || report.id?.startsWith('x-auto-'),
                            )}
                            eventHandlers={{ click: () => onReportClick(report) }}
                        >
                            <Popup className="crisis-popup" maxWidth={320}>
                                <div className="popup-content">
                                    <div className="popup-header" style={{ borderLeftColor: getSeverityColor(report.severity_score) }}>
                                        <span className="popup-disaster-icon">{DISASTER_ICONS[report.type as keyof typeof DISASTER_ICONS] || '⚠️'}</span>
                                        <div>
                                            <strong>{report.type} — {report.region}</strong>
                                            <div className="popup-severity" style={{ color: getSeverityColor(report.severity_score) }}>
                                                💀 SEVERITY: {report.severity_score}/100 — {getSeverityLabel(report.severity_score)}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="popup-stats">
                                        <div className="popup-stat">
                                            <span className="stat-icon">📋</span>
                                            <span>12 reports within 500m</span>
                                        </div>
                                        <div className="popup-stat">
                                            <span className="stat-icon">👥</span>
                                            <span>{report.people_count} people affected</span>
                                        </div>
                                        <div className="popup-stat">
                                            <span className="stat-icon">🚨</span>
                                            <span>Urgency: {report.urgency}/10</span>
                                        </div>
                                        <div className="popup-stat">
                                            <span className="stat-icon">🌧️</span>
                                            <span>Weather Alert: {report.external_risk >= 7 ? 'Active ⚡' : 'None'}</span>
                                        </div>
                                        <div className="popup-stat">
                                            <span className="stat-icon">🔴</span>
                                            <span>3 high-urgency submissions</span>
                                        </div>
                                        {report.injury_detected && (
                                            <div className="popup-stat injury">
                                                <span className="stat-icon">🏥</span>
                                                <span>Injury keywords detected</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="popup-details">{report.details}</div>

                                    <div className="popup-status" style={{ background: getStatusColor(report.status) + '22', borderColor: getStatusColor(report.status) }}>
                                        Status: <strong style={{ color: getStatusColor(report.status) }}>{report.status}</strong>
                                        {report.assigned_resource && (
                                            <div style={{ fontSize: '11px', marginTop: '4px', color: '#94a3b8' }}>
                                                Assigned: {report.assigned_resource}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </Popup>
                        </Marker>
                    </React.Fragment>
                ))}

                {/* Social feed markers */}
                {showSocialFeeds && MOCK_SOCIAL_FEEDS.filter(f => f.lat && f.lng).map(feed => (
                    <Marker
                        key={feed.id}
                        position={[feed.lat!, feed.lng!]}
                        icon={createSocialIcon(feed.platform)}
                    >
                        <Popup className="social-popup" maxWidth={280}>
                            <div className="social-popup-content">
                                <div className="social-source">
                                    {feed.platform === 'X' ? '𝕏 Twitter/X' : '📞 Emergency Line'}
                                    <span className="social-time">{new Date(feed.timestamp).toLocaleTimeString()}</span>
                                </div>
                                <p>{feed.content}</p>
                                <div className="social-urgency">Urgency: {feed.urgency}/10</div>
                            </div>
                        </Popup>
                    </Marker>
                ))}
            </MapContainer>

            <div className="map-legend">
                <div className="legend-title">Legend</div>
                {[
                    { color: '#ff1f1f', label: 'Critical (75–100)' },
                    { color: '#ff6b00', label: 'High (50–74)' },
                    { color: '#ffd600', label: 'Medium (25–49)' },
                    { color: '#00c853', label: 'Low (0–24)' },
                ].map(l => (
                    <div key={l.label} className="legend-item">
                        <span className="legend-dot" style={{ background: l.color }}></span>
                        <span>{l.label}</span>
                    </div>
                ))}
                <div className="legend-item">
                    <span style={{ fontSize: '14px' }}>💀</span>
                    <span>Danger Zone</span>
                </div>
            </div>
        </div>
    );
};
