import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../common/Badge';

interface RepairHistoryTabProps {
  workOrdersList: any[];
  maintenanceOrdersList?: any[];
}

export const RepairHistoryTab: React.FC<RepairHistoryTabProps> = ({
  workOrdersList,
  maintenanceOrdersList = [],
}) => {
  const timeline = useMemo(() => {
    const repairs = (workOrdersList || []).map((wo) => ({ ...wo, _domain: 'REPAIR' as const }));
    const maint = (maintenanceOrdersList || []).map((mo) => ({ ...mo, _domain: 'MAINTENANCE' as const }));
    return [...repairs, ...maint].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [workOrdersList, maintenanceOrdersList]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px 0' }}>
      <div className="card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 20px 0', color: 'var(--text-primary)' }}>
          Timeline sửa chữa & bảo trì
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', position: 'relative', paddingLeft: '20px' }}>
          <div style={{ position: 'absolute', left: '4px', top: '8px', bottom: '8px', width: '2px', backgroundColor: 'var(--border-color)' }}></div>
          {timeline.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', padding: '16px 0' }}>
              Không có lịch sử sửa chữa hoặc bảo trì nào
            </div>
          ) : timeline.map((item: any, idx: number) => {
            const isMaintenance = item._domain === 'MAINTENANCE';
            const linkTo = isMaintenance
              ? `/maintenance-orders?id=${item.id}`
              : `/work-orders?id=${item.id}`;
            return (
              <div key={`${item._domain}-${item.id || idx}`} style={{ position: 'relative' }}>
                <div style={{
                  position: 'absolute', left: '-20px', top: '4px',
                  width: '10px', height: '10px', borderRadius: '50%',
                  backgroundColor: isMaintenance ? '#0d9488' : '#d97706',
                  border: '2px solid #ffffff'
                }}></div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                  <span className={`badge ${isMaintenance ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '10px', padding: '2px 8px' }}>
                    {isMaintenance ? 'Bảo trì' : 'Sửa chữa'}
                  </span>
                  <Link to={linkTo} style={{ fontSize: '12px', fontWeight: 700, fontFamily: 'monospace', color: isMaintenance ? '#0f766e' : '#2563eb', textDecoration: 'none' }}>
                    {item.orderCode}
                  </Link>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
                <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
                  <Link to={linkTo} style={{ color: 'inherit', textDecoration: 'none' }}>{item.title}</Link>
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span>Người phụ trách: {item.technicianName || 'Chưa phân công'}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>Trạng thái: <StatusBadge status={item.status} /></span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
