import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCw } from "lucide-react";

type ErrorFallbackProps = {
  error?: Error & { digest?: string };
  retry: () => void;
};

export function ErrorFallback({ retry }: ErrorFallbackProps) {
  return (
    <section role="alert" className="grid min-h-[70svh] place-items-center px-6 py-20">
      <div className="w-full max-w-2xl rounded-2xl border border-border bg-background-2 p-7 sm:p-12">
        <p className="font-mono text-xs text-warning">
          Request interrupted // 500
        </p>
        <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          We hit a temporary problem.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
          The page couldn’t finish loading. Please try again or return to the home page.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-[#0E0F12] transition-colors hover:bg-burn cursor-pointer"
          >
            <RotateCw aria-hidden="true" className="h-4 w-4" />
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center rounded-xl bg-surface border border-border px-5 py-3 text-sm font-medium transition-colors hover:border-primary/50 hover:bg-surface-2"
          >
            Return home
          </a>
        </div>
      </div>
    </section>
  );
}

export function GlobalErrorFallback({ retry }: ErrorFallbackProps) {
  return (
    <main
      role="alert"
      className="grid min-h-screen place-items-center px-6 py-20 bg-[#0E0F12] text-[#F2EFE9] font-sans"
    >
      <section className="w-full max-w-2xl rounded-2xl border border-white/10 bg-white/[0.03] p-7 sm:p-12">
        <p className="font-mono text-xs text-[#FBBF24]">
          System interrupted // 500
        </p>
        <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Think to Type is having trouble.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#9196A1]">
          We couldn’t load this page. Try again in a moment or return to the home page.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-xl bg-[#F26430] px-5 py-3 text-sm font-semibold text-[#0E0F12] hover:opacity-90 cursor-pointer"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center rounded-xl border border-white/10 px-5 py-3 text-sm font-medium hover:border-[#F26430] hover:text-[#F26430]"
          >
            Return home
          </a>
        </div>
      </section>
    </main>
  );
}

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error?: Error }
> {
  state: { hasError: boolean; error?: Error } = { hasError: false };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI error boundary caught:", error.name, info.componentStack ? "[stack redacted]" : "");
  }

  render() {
    if (this.state.hasError) {
      return <GlobalErrorFallback error={this.state.error} retry={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}
