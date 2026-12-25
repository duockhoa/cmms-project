import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[80vh] flex-col items-center justify-center bg-background p-6 text-center text-foreground">
          <Card className="max-w-lg p-10 shadow-lg">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mb-3 mt-0 text-xl font-extrabold text-foreground">
              Đã xảy ra sự cố ngoài ý muốn
            </h2>
            <p className="mb-6 mt-0 text-sm leading-relaxed text-muted-foreground">
              Ứng dụng CMMS đã gặp lỗi hệ thống ở phía giao diện. Vui lòng thử tải lại trang hoặc liên hệ quản trị viên nếu sự cố vẫn tiếp diễn.
            </p>
            {this.state.error && (
              <div className="mb-6 max-h-[120px] overflow-y-auto break-all rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-left font-mono text-xs text-destructive">
                {this.state.error.toString()}
              </div>
            )}
            <div className="flex justify-center gap-3">
              <Button type="button" onClick={this.handleReload}>
                Tải lại trang
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
