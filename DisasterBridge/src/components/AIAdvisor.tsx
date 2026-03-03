import React, { useState, useRef, useEffect } from 'react';
import { CrisisReport } from '../types';
import { callGemini } from '../lib/gemini';

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

interface AIAdvisorProps {
    selectedReport: CrisisReport | null;
    stats: { total: number; critical: number; dispatched: number; rescued: number };
}

const QUICK_ACTIONS = [
    'What resources should I dispatch first?',
    'Summarize the current crisis situation',
    'Which area needs immediate evacuation?',
    'Auto-assign resources to critical alerts',
];

export const AIAdvisor: React.FC<AIAdvisorProps> = ({ selectedReport, stats }) => {
    const [messages, setMessages] = useState<Message[]>([
        {
            role: 'assistant',
            content: `✦ DisasterBridge Gemini AI online. Monitoring all active crises in Chennai.\n\nCurrently tracking:\n• ${stats.total} active reports\n• ${stats.critical} critical situations\n• ${stats.dispatched} units dispatched\n\nHow can I assist with crisis coordination?`,
        },
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [suggestion, setSuggestion] = useState(() => QUICK_ACTIONS[Math.floor(Math.random() * QUICK_ACTIONS.length)]);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const buildSystemContext = () => {
        let ctx = `You are Gemini AI, a crisis coordination assistant for DisasterBridge, deployed in Chennai, India. Always refer to yourself as "Gemini AI".
Current system status:
- Active reports: ${stats.total}
- Critical (≥75 severity): ${stats.critical}
- Dispatched units: ${stats.dispatched}
- Rescued: ${stats.rescued}`;

        if (selectedReport) {
            ctx += `\n\nCurrently selected incident:
- Type: ${selectedReport.type} at ${selectedReport.region}
- Severity: ${selectedReport.severity_score}/100
- People affected: ${selectedReport.people_count}
- Urgency: ${selectedReport.urgency}/10
- Injury detected: ${selectedReport.injury_detected ? 'YES' : 'No'}
- Status: ${selectedReport.status}
- Details: ${selectedReport.details}`;
        }

        ctx += `\n\nProvide concise, actionable advice. Focus on life safety, resource allocation, and coordination. Keep responses under 150 words.`;
        return ctx;
    };

    const sendMessage = async (userText: string) => {
        if (!userText.trim() || loading) return;

        const newMsg: Message = { role: 'user', content: userText };
        const updated = [...messages, newMsg];
        setMessages(updated);
        setInput('');
        setLoading(true);
        // Pick a new random suggestion for next time
        setSuggestion(QUICK_ACTIONS[Math.floor(Math.random() * QUICK_ACTIONS.length)]);

        try {
            // Build conversation history for Gemini
            const geminiHistory = updated.map(m => ({
                role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
                parts: [{ text: m.content }],
            }));

            const response = await callGemini(geminiHistory, {
                maxOutputTokens: 300,
                temperature: 0.7,
                systemPrompt: buildSystemContext()
            });

            setMessages(prev => [...prev, { role: 'assistant', content: response }]);
        } catch (err) {
            console.error('[AIAdvisor Gemini error]', err);
            setMessages(prev => [
                ...prev,
                {
                    role: 'assistant',
                    content: '⚠️ Edge function error. Please check your backend logs or try again in a moment.',
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage(input);
        }
    };

    return (
        <div className="ai-advisor">
            <div className="ai-header">
                <div
                    className="ai-avatar"
                    style={{
                        background: 'linear-gradient(135deg, rgba(66,133,244,0.2), rgba(234,67,53,0.2), rgba(251,188,5,0.2), rgba(52,168,83,0.2))',
                    }}
                >
                    <span
                        style={{
                            fontSize: '1.1rem',
                            background: 'linear-gradient(135deg, #4285f4, #ea4335, #fbbc05, #34a853)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                        }}
                    >✦</span>
                    <div className="ai-status-dot"></div>
                </div>
                <div>
                    <h3>AI Advisor — Gemini</h3>
                    <div className="ai-model">Powered by Gemini AI | Crisis coordination</div>
                </div>
            </div>

            <div className="ai-messages">
                {messages.map((msg, i) => (
                    <div key={i} className={`ai-message ${msg.role}`}>
                        {msg.role === 'assistant' && (
                            <div
                                className="msg-avatar"
                                style={{
                                    background: 'linear-gradient(135deg, #4285f4, #ea4335, #fbbc05, #34a853)',
                                    WebkitBackgroundClip: 'text',
                                    WebkitTextFillColor: 'transparent',
                                }}
                            >✦</div>
                        )}
                        <div className="msg-bubble">
                            {msg.content.split('\n').map((line, j) => (
                                <span key={j}>{line}<br /></span>
                            ))}
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="ai-message assistant">
                        <div
                            className="msg-avatar"
                            style={{
                                background: 'linear-gradient(135deg, #4285f4, #ea4335, #fbbc05, #34a853)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >✦</div>
                        <div className="msg-bubble typing">
                            <span></span><span></span><span></span>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            <div className="ai-quick-actions">
                <button className="quick-action-btn" onClick={() => sendMessage(suggestion)}>
                    💡 {suggestion}
                </button>
            </div>

            <div className="ai-input-row">
                <textarea
                    className="ai-input"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask Gemini anything about this crisis…"
                    rows={2}
                    disabled={loading}
                />
                <button
                    className="ai-send-btn"
                    onClick={() => sendMessage(input)}
                    disabled={loading || !input.trim()}
                >
                    {loading ? <span className="spinner"></span> : '↑'}
                </button>
            </div>
        </div>
    );
};
