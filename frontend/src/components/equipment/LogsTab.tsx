import React from 'react';

interface LogsTabProps {
  logsList: any[];
}

export const LogsTab: React.FC<LogsTabProps> = ({ logsList }) => {
  return (
    <div className="py-4 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Nhật ký hoạt động</h3>
      {logsList.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
          Chưa có nhật ký hoạt động nào.
        </div>
      ) : (
        <div className="relative ml-2 border-l border-border pl-5 space-y-3">
          {logsList.map((log: any, idx: number) => (
            <div key={idx} className="relative">
              <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
              <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-foreground">{log.title}</div>
                  <div className="text-muted-foreground">{log.desc}</div>
                </div>
                <span className="text-[11px] text-muted-foreground">{log.meta}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
