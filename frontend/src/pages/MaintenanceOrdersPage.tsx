import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, ClipboardCheck, RefreshCw, Calendar, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import { usePermissions } from '../hooks/usePermissions';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { PageHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/Badge';
import { useToast } from '../components/common/Toast';
import { CreateMaintenanceOrderModal } from '../components/maintenance-orders/CreateMaintenanceOrderModal';
import { MaintenanceOrderDetailView } from '../components/maintenance-orders/MaintenanceOrderDetailView';

const MAINTENANCE_TYPE_LABELS: Record<string, string> = {
  PREVENTIVE: 'Định kỳ',
  INSPECTION: 'Kiểm tra',
  CALIBRATION: 'Hiệu chuẩn',
  ADHOC: 'Đột xuất',
};

export const MaintenanceOrdersPage: React.FC = () => {
  const { can } = usePermissions();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchText, setSearchText] = useState(() => searchParams.get('search') || '');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() => searchParams.get('id'));
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [equipmentList, setEquipmentList] = useState<any[]>([]);
  const [technicians, setTechnicians] = useState<any[]>([]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMaintenanceOrders({
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        maintenanceType: typeFilter !== 'ALL' ? typeFilter : undefined,
        priority: priorityFilter !== 'ALL' ? priorityFilter : undefined,
        search: searchText.trim() || undefined,
      });
      const list = Array.isArray(res) ? res : res?.data || [];
      setOrders(list);

      // If URL param ?id= contains an orderCode (e.g. PM-0001 / WO-MS-0004), resolve to real UUID
      const paramId = searchParams.get('id');
      if (paramId && !list.some((o: any) => o.id === paramId)) {
        const matched = list.find((o: any) => o.orderCode?.toUpperCase() === paramId.toUpperCase());
        if (matched) setSelectedOrderId(matched.id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách phiếu bảo trì.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, priorityFilter, searchText, searchParams, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId) {
      const matched = orders.find((o) => o.id === paramId || o.orderCode?.toUpperCase() === paramId.toUpperCase());
      setSelectedOrderId(matched ? matched.id : paramId);
    }
  }, [searchParams, orders]);

  useEffect(() => {
    Promise.all([
      api.getEquipment().catch(() => []),
      api.getAssignees().catch(() => []),
    ]).then(([eqRes, techRes]) => {
      setEquipmentList(Array.isArray(eqRes) ? eqRes : eqRes?.data || []);
      setTechnicians(Array.isArray(techRes) ? techRes : techRes?.data || []);
    });
  }, []);

  useRealtimeSync(['MAINTENANCE_ORDER', 'MAINTENANCE_SCHEDULE'], loadOrders);

  const stats = useMemo(() => {
    const active = orders.filter((o) => ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(o.status)).length;
    const waitingVerify = orders.filter((o) => ['COMPLETED', 'INSPECTION'].includes(o.status)).length;
    const done = orders.filter((o) => ['VERIFIED', 'CLOSED'].includes(o.status)).length;
    const overdue = orders.filter(
      (o) =>
        o.scheduledDueDate &&
        new Date(o.scheduledDueDate).getTime() < Date.now() &&
        !['COMPLETED', 'INSPECTION', 'VERIFIED', 'CLOSED', 'CANCELLED'].includes(o.status),
    ).length;
    return { total: orders.length, active, waitingVerify, done, overdue };
  }, [orders]);

  const handleOpenDetail = (id: string) => {
    setSelectedOrderId(id);
    const next = new URLSearchParams(searchParams);
    next.set('id', id);
    setSearchParams(next);
  };

  const handleCloseDetail = () => {
    setSelectedOrderId(null);
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSearchParams(next);
  };

  if (selectedOrderId) {
    return (
      <MaintenanceOrderDetailView
        orderId={selectedOrderId}
        technicians={technicians}
        onBack={handleCloseDetail}
        onRefreshList={loadOrders}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <PageHeader
        title="Phiếu bảo trì (Maintenance Orders)"
        subtitle="Quản lý độc lập các phiếu bảo trì định kỳ, kiểm tra, hiệu chuẩn và bảo dưỡng thiết bị"
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn btn-secondary" onClick={loadOrders} disabled={loading}>
              <RefreshCw size={15} /> Làm mới
            </button>
            {can('maintenance_orders:create') && (
              <button className="btn btn-primary" onClick={() => setIsCreateOpen(true)}>
                <Plus size={15} /> Tạo phiếu bảo trì
              </button>
            )}
          </div>
        }
      />

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ClipboardCheck size={14} color="#0d9488" /> Tổng phiếu bảo trì
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '4px' }}>{stats.total}</div>
        </div>
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Clock size={14} color="#2563eb" /> Đang thực hiện / Chờ
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '4px', color: '#2563eb' }}>{stats.active}</div>
        </div>
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Calendar size={14} color="#d97706" /> Chờ nghiệm thu / QA
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '4px', color: '#d97706' }}>{stats.waitingVerify}</div>
        </div>
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={14} color="#16a34a" /> Hoàn tất / Đã đóng
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '4px', color: '#16a34a' }}>{stats.done}</div>
        </div>
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertTriangle size={14} color="#dc2626" /> Quá hạn định kỳ
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '4px', color: stats.overdue > 0 ? '#dc2626' : 'var(--text-primary)' }}>
            {stats.overdue}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '14px 16px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '32px' }}
            placeholder="Tìm theo mã phiếu (PM-...), tên thiết bị, tiêu đề..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <select className="form-input" style={{ width: '185px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ xử lý</option>
          <option value="ASSIGNED">Đã phân công</option>
          <option value="IN_PROGRESS">Đang thực hiện</option>
          <option value="ON_HOLD">Tạm dừng</option>
          <option value="COMPLETED">Chờ xưởng nghiệm thu</option>
          <option value="INSPECTION">Chờ QA duyệt GMP</option>
          <option value="VERIFIED">Đã nghiệm thu (QA)</option>
          <option value="CLOSED">Đã đóng</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>
        <select className="form-input" style={{ width: '170px' }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="ALL">Tất cả loại bảo trì</option>
          <option value="PREVENTIVE">Bảo trì định kỳ</option>
          <option value="INSPECTION">Kiểm tra định kỳ</option>
          <option value="CALIBRATION">Hiệu chuẩn</option>
          <option value="ADHOC">Đột xuất</option>
        </select>
        <select className="form-input" style={{ width: '150px' }} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="ALL">Mọi ưu tiên</option>
          <option value="URGENT">Khẩn cấp</option>
          <option value="HIGH">Cao</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="LOW">Thấp</option>
        </select>
      </div>

      {/* Table */}
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Mã phiếu</th>
              <th>Tiêu đề & Kế hoạch</th>
              <th>Loại</th>
              <th>Thiết bị</th>
              <th>Hạn bảo trì</th>
              <th>Trạng thái</th>
              <th>Ưu tiên</th>
              <th>Phụ trách</th>
              <th>Checklist</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                  Đang tải danh sách phiếu bảo trì...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                  Chưa có phiếu bảo trì nào phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const isOverdue =
                  order.scheduledDueDate &&
                  new Date(order.scheduledDueDate).getTime() < Date.now() &&
                  !['COMPLETED', 'INSPECTION', 'VERIFIED', 'CLOSED', 'CANCELLED'].includes(order.status);
                const latestCl = order.checklistExecutions?.[0];

                return (
                  <tr
                    key={order.id}
                    onClick={() => handleOpenDetail(order.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f766e' }}>
                        {order.orderCode}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.title}</div>
                      {order.schedule && (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Lịch: {order.schedule.scheduleCode}
                        </div>
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '999px', background: '#f0fdfa', color: '#0f766e', border: '1px solid #99f6e4' }}>
                        {MAINTENANCE_TYPE_LABELS[order.maintenanceType] || order.maintenanceType}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{order.equipment?.name || '—'}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{order.equipment?.code}</div>
                    </td>
                    <td>
                      {order.scheduledDueDate ? (
                        <span style={{ color: isOverdue ? '#dc2626' : 'inherit', fontWeight: isOverdue ? 700 : 400 }}>
                          {new Date(order.scheduledDueDate).toLocaleDateString('vi-VN')}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td><StatusBadge status={order.status} /></td>
                    <td><StatusBadge status={order.priority} /></td>
                    <td>{order.technicianName || <span style={{ color: 'var(--text-muted)' }}>Chưa gán</span>}</td>
                    <td>
                      {latestCl ? (
                        <StatusBadge status={latestCl.status} />
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Chưa có</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <CreateMaintenanceOrderModal
        isOpen={isCreateOpen}
        equipmentList={equipmentList}
        technicians={technicians}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(created) => {
          setIsCreateOpen(false);
          toast.success(`Đã tạo phiếu bảo trì ${created.orderCode}.`);
          loadOrders();
          if (created?.id) handleOpenDetail(created.id);
        }}
      />
    </div>
  );
};
