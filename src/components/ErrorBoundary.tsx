import React from 'react';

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
      message: error.message || 'Terjadi gangguan tak terduga.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full bg-[#F4EFE6] text-[#5C4D3C] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#EAE0D2] border-2 border-[#D4C5B0] rounded-3xl p-6 text-center shadow-lg">
            <h2 className="font-cozy font-bold text-xl text-[#B84A42] mb-2">
              Ups! Terjadi Kendala
            </h2>
            <p className="text-xs text-[#6E5D4B] mb-4 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-cozy font-cozy font-bold text-sm px-5 py-2.5 rounded-2xl"
            >
              Muat Ulang Gim
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
