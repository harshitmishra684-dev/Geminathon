import React from 'react';
import { SocialFeed } from '../types';
import { MOCK_SOCIAL_FEEDS } from '../utils/crisis';

export const SocialFeedPanel: React.FC = () => {
    const getTimeSince = (isoDate: string) => {
        const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
        if (diff < 60) return `${diff}s ago`;
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        return `${Math.floor(diff / 3600)}h ago`;
    };

    const urgencyColor = (u: number) => {
        if (u >= 9) return '#ef4444';
        if (u >= 7) return '#f97316';
        if (u >= 5) return '#eab308';
        return '#22c55e';
    };

    const platformStyle = (p: string) => p === 'X'
        ? { bg: '#000', icon: '𝕏', label: 'Twitter/X' }
        : { bg: '#1a73e8', icon: '📞', label: 'Emergency Line' };

    return (
        <div className="social-feed-panel">
            <div className="feed-header">
                <div className="feed-title">
                    <span className="live-dot"></span>
                    <h3>Live Intelligence Feed</h3>
                </div>
                <span className="feed-subtitle">Real-time data from X (Twitter) & Emergency Calls</span>
            </div>

            <div className="feed-list">
                {MOCK_SOCIAL_FEEDS.map((feed) => {
                    const ps = platformStyle(feed.platform);
                    return (
                        <div key={feed.id} className="feed-card">
                            <div className="feed-card-top">
                                <div className="platform-badge" style={{ background: ps.bg }}>
                                    <span>{ps.icon}</span>
                                    <span>{ps.label}</span>
                                </div>
                                <div className="feed-meta-right">
                                    <span
                                        className="urgency-chip"
                                        style={{ background: urgencyColor(feed.urgency) + '22', color: urgencyColor(feed.urgency), borderColor: urgencyColor(feed.urgency) + '44' }}
                                    >
                                        🚨 {feed.urgency}/10
                                    </span>
                                    <span className="feed-time">{getTimeSince(feed.timestamp)}</span>
                                </div>
                            </div>

                            <div className="feed-disaster-type">
                                {feed.type === 'Flood' && '🌊'}
                                {feed.type === 'Earthquake' && '🌍'}
                                {feed.type === 'Tsunami' && '🌊'}
                                {feed.type === 'Fire' && '🔥'}
                                <strong style={{ color: urgencyColor(feed.urgency) }}>{feed.type}</strong>
                            </div>

                            <p className="feed-content">{feed.content}</p>

                            {feed.lat && feed.lng && (
                                <div className="feed-location">
                                    <span>📍</span>
                                    <span>Lat {feed.lat.toFixed(4)}, Lng {feed.lng.toFixed(4)}</span>
                                    <span className="on-map-tag">• Shown on map</span>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
