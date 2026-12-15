import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F4F6FA] dark:bg-[#0D1117] p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] p-6 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Arrow Puzzle 3D
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Đã xảy ra sự cố kết nối hoặc hiển thị. Bạn có thể tải lại trang để tiếp tục từ tiến độ đã lưu.
            </p>
            <p className="mt-3 rounded-lg bg-slate-100 dark:bg-slate-900 p-3 font-mono text-xs text-slate-700 dark:text-slate-300 break-all max-h-32 overflow-auto">
              {this.state.errorMessage}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
