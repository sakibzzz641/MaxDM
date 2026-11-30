import { h, Component } from 'preact';

interface ErrorBoundaryProps {
  children: any;
  fallback?: (error: Error) => any;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    const { error } = this.state;
    const { children, fallback } = this.props;

    if (error) {
      if (fallback) {
        return fallback(error);
      }
      return (
        <div class="error-boundary">
          <h3>Something went wrong</h3>
          <pre>{error.message}</pre>
          <button class="btn btn-primary" onClick={() => this.setState({ error: null })}>
            Try Again
          </button>
        </div>
      );
    }

    return children;
  }
}