import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0F1A] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-rose-500/40 bg-[#111829] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-rose-300 font-bold text-base">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              Erro de Conexão ou Permissão
            </div>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              Algo interrompeu a sessão atual. Recarregue para voltar à arena.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar Runa Tática
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
