import React, { Component, ReactNode } from 'react';

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
    state: State = { hasError: false, error: null };

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('[DisasterBridge Error]', error.message, info.componentStack);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    minHeight: '100vh',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#030712',
                    color: '#f1f5f9',
                    flexDirection: 'column',
                    gap: '16px',
                    padding: '32px',
                    fontFamily: 'Inter, sans-serif',
                }}>
                    <div style={{ fontSize: '4rem' }}>⚠️</div>
                    <h1 style={{ fontSize: '1.5rem', color: '#ef4444' }}>DisasterBridge Error</h1>
                    <p style={{ color: '#94a3b8', maxWidth: '500px', textAlign: 'center' }}>
                        {this.state.error?.message || 'An unexpected error occurred'}
                    </p>
                    <pre style={{
                        background: '#0d1526',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '8px',
                        padding: '16px',
                        fontSize: '11px',
                        color: '#60a5fa',
                        maxWidth: '600px',
                        overflow: 'auto',
                        maxHeight: '200px',
                    }}>
                        {this.state.error?.stack}
                    </pre>
                    <button
                        onClick={() => this.setState({ hasError: false, error: null })}
                        style={{
                            padding: '10px 24px',
                            background: 'rgba(59, 130, 246, 0.2)',
                            border: '1px solid rgba(59, 130, 246, 0.4)',
                            borderRadius: '8px',
                            color: '#60a5fa',
                            cursor: 'pointer',
                        }}
                    >
                        Retry
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}
