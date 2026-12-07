import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, RefreshCw, Gauge, Sliders } from 'lucide-react';
import { useOperationLogForm } from '../hooks/useOperationLogForm';
import { OperationLogQrScanner } from '../components/operation-logs/OperationLogQrScanner';
import { OperationLogInputForm } from '../components/operation-logs/OperationLogInputForm';
import { OeeShiftInputForm } from '../components/operation-logs/OeeShiftInputForm';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export function OperationLogFormPage() {
  const [searchParams] = useSearchParams();
  const modeParam = searchParams.get('mode');
  const {
    navigate,
    isVerified,
    verifiedTime,
    scanError,
    equipment,
    parameters,
    loading,
    submitting,
    formData,
    notes,
    setNotes,
    outlierCount,
    handleInputChange,
    onFinish,
    canReorder,
    isReorderMode,
    setIsReorderMode,
    savingOrder,
    moveParamUp,
    moveParamDown,
    saveParamOrder,
    cancelReorder,
  } = useOperationLogForm();

  const [activeFormTab, setActiveFormTab] = useState<'PARAMS' | 'OEE'>(
    modeParam === 'oee' ? 'OEE' : 'PARAMS',
  );

  useEffect(() => {
    if (modeParam === 'oee') {
      setActiveFormTab('OEE');
    } else if (equipment?.isCritical && parameters.length === 0) {
      setActiveFormTab('OEE');
    }
  }, [modeParam, equipment?.isCritical, parameters.length]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
        <RefreshCw className="h-7 w-7 animate-spin text-primary" />
        <span className="text-sm">Đang nạp thông số thiết bị...</span>
      </div>
    );
  }

  if (!equipment) {
    return (
      <div className="mx-auto my-10 max-w-xl px-4">
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <AlertTriangle className="mx-auto h-9 w-9 text-destructive" />
            <h3 className="text-base font-bold text-foreground">Không tìm thấy thiết bị</h3>
            <p className="text-xs text-muted-foreground">
              Mã QR hoặc đường dẫn thiết bị không tồn tại trong hệ thống.
            </p>
            <Button variant="outline" onClick={() => navigate('/operation-logs')} className="gap-1.5">
              <ArrowLeft className="h-4 w-4" /> Quay lại Sổ vận hành
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto my-6 max-w-2xl px-4 space-y-4">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => navigate(-1)}
        className="gap-1.5 px-2 text-muted-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Quay lại
      </Button>

      {!isVerified && modeParam !== 'oee' ? (
        <OperationLogQrScanner equipment={equipment} scanError={scanError} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setActiveFormTab('OEE')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs sm:text-sm font-semibold transition-all',
                activeFormTab === 'OEE'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Gauge className="h-4 w-4" />
              <span>Ghi nhận OEE ca</span>
              {equipment.isCritical && (
                <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                  Trọng yếu
                </Badge>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveFormTab('PARAMS')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs sm:text-sm font-semibold transition-all',
                activeFormTab === 'PARAMS'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Sliders className="h-4 w-4" />
              <span>Thông số ({parameters.length})</span>
            </button>
          </div>

          {activeFormTab === 'OEE' ? (
            <OeeShiftInputForm
              equipment={equipment}
              verifiedTime={verifiedTime}
              recordedVia={isVerified ? 'QR_APP' : 'WEB_APP'}
              onSuccess={() => navigate('/operation-logs?tab=oee')}
              onCancel={() => navigate('/operation-logs?tab=oee')}
            />
          ) : (
            <OperationLogInputForm
              equipment={equipment}
              parameters={parameters}
              verifiedTime={verifiedTime}
              formData={formData}
              notes={notes}
              setNotes={setNotes}
              outlierCount={outlierCount}
              submitting={submitting}
              handleInputChange={handleInputChange}
              onFinish={onFinish}
              onCancel={() => navigate('/operation-logs')}
              canReorder={canReorder}
              isReorderMode={isReorderMode}
              setIsReorderMode={setIsReorderMode}
              savingOrder={savingOrder}
              moveParamUp={moveParamUp}
              moveParamDown={moveParamDown}
              saveParamOrder={saveParamOrder}
              cancelReorder={cancelReorder}
            />
          )}
        </div>
      )}
    </div>
  );
}
export default OperationLogFormPage;
