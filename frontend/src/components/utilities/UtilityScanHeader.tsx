import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera } from 'lucide-react';
import { Button } from '../ui/button';

interface UtilityScanHeaderProps {
  hasSelectedPoint: boolean;
  onScanOther: () => void;
}

export const UtilityScanHeader: React.FC<UtilityScanHeaderProps> = ({
  hasSelectedPoint,
  onScanOther,
}) => {
  const navigate = useNavigate();

  return (
    <div className="utility-scan-header flex items-center justify-between gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => navigate('/utilities')} className="gap-1.5">
        <ArrowLeft size={16} />
        <span>Quay lại</span>
      </Button>

      {hasSelectedPoint && (
        <Button type="button" size="sm" onClick={onScanOther} className="gap-1.5">
          <Camera size={15} />
          <span>Quét mã khác</span>
        </Button>
      )}
    </div>
  );
};
