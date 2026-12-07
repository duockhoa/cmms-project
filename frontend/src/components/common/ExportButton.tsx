import React from 'react';
import { Download, Loader2 } from 'lucide-react';
import { useExportExcel, ExportCsvOptions } from '../../hooks/useExportExcel';
import { Button } from '@/components/ui/button';

export interface ExportButtonProps {
  onExport: () => Promise<ExportCsvOptions | Blob | string | void> | ExportCsvOptions | Blob | string | void;
  label?: string;
  filename?: string;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  className?: string;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
}

export const ExportButton: React.FC<ExportButtonProps> = ({
  onExport,
  label = 'Xuất Excel',
  filename,
  variant = 'secondary',
  disabled = false,
  className = '',
  icon,
  style,
}) => {
  const { isExporting, exportData } = useExportExcel();

  return (
    <Button
      type="button"
      variant={variant === 'primary' ? 'default' : 'outline'}
      className={className}
      onClick={() => exportData(onExport, filename)}
      disabled={disabled || isExporting}
      style={style}
      title={label}
    >
      {isExporting ? <Loader2 size={14} className="animate-spin" /> : icon || <Download size={14} />}
      <span>{isExporting ? 'Đang xuất...' : label}</span>
    </Button>
  );
};
