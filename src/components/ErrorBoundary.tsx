import { Component, type ReactNode } from 'react';

/** Last line of defence: an unexpected render error shows a readable message, never a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[ui] Unhandled render error', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="font-display text-display-lg-mobile text-light-on-surface">Something went wrong</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">Please reload the page. If it keeps happening, try again in a moment.</p>
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className="min-h-control px-6 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
        >
          Back to home
        </button>
      </div>
    );
  }
}
