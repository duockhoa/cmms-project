import React from 'react';
import { StatusBadge } from '../components/common/Badge';
import { Cpu } from 'lucide-react';
import { OverviewTab } from '../components/equipment/OverviewTab';
import { RepairHistoryTab } from '../components/equipment/RepairHistoryTab';
import { MaintenanceSchedulesTab } from '../components/equipment/MaintenanceSchedulesTab';
import { SparePartsTab } from '../components/equipment/SparePartsTab';
import { DocumentsTab } from '../components/equipment/DocumentsTab';
import { QRCodeTab } from '../components/equipment/QRCodeTab';
import { LogsTab } from '../components/equipment/LogsTab';
import { OperationParametersTab } from '../components/equipment/OperationParametersTab';
import { EquipmentOperationLogsTab } from '../components/equipment/EquipmentOperationLogsTab';
import { FunctionalUnitsTab } from '../components/equipment/FunctionalUnitsTab';
import { EquipmentSpecModal } from '../components/equipment/EquipmentSpecModal';
import { EquipmentPartModal } from '../components/equipment/EquipmentPartModal';
import { DocumentPreviewModal } from '../components/equipment/DocumentPreviewModal';
import { KpiCard, PageHeader, Tabs } from '../components/common';
import { useEquipmentDetail } from '../hooks/useEquipmentDetail';
import { Card, CardContent } from '@/components/ui/card';

interface EquipmentDetailPageProps {
  item: any;
  onBack?: () => void;
}

export const EquipmentDetailPage: React.FC<EquipmentDetailPageProps> = ({ item }) => {
  const {
    activeSubTab,
    setActiveSubTab,
    subTabs,
    data,
    workOrdersList,
    schedulesList,
    sparePartsList,
    attachmentsList,
    parsedSpecs,
    logsList,
    showSpecModal,
    setShowSpecModal,
    tempSpecs,
    setTempSpecs,
    openSpecsModal,
    handleAddSpec,
    showPartModal,
    setShowPartModal,
    selectedPartId,
    setSelectedPartId,
    partMinQty,
    setPartMinQty,
    handleLinkPart,
    previewFileUrl,
    setPreviewFileUrl,
    previewFileName,
    setPreviewFileName,
    handleFileUpload,
    fetchDetail,
    API_BASE,
  } = useEquipmentDetail(item?.id);

  return (
    <div className="space-y-4">
      <PageHeader
        title={data.name}
        subtitle={`Mã: ${data.code}${data.oldCode ? ` | Mã cũ: ${data.oldCode}` : ''}${data.accountingCode ? ` | KT: ${data.accountingCode}` : ''} | Serial: ${data.serialNumber || '---'}`}
        breadcrumb={[{ label: 'Thiết bị', path: '/equipment' }, { label: data.code }]}
        badge={(
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-primary" />
            <StatusBadge status={data.status} />
          </div>
        )}
      />

      {/* Quick Info Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Bộ phận quản lý', value: data.department || 'Chưa phân công' },
          { label: 'Ngày lắp đặt', value: data.purchaseDate ? new Date(data.purchaseDate).toLocaleDateString('vi-VN') : '---' },
          { label: 'Serial Number', value: data.serialNumber || '---' },
          { label: 'Vị trí', value: data.location || '---' },
          { label: 'Hạn bảo hành', value: data.warrantyPeriod || '---' },
        ].map((info) => (
          <KpiCard key={info.label} title={info.label} value={info.value} />
        ))}
      </div>

      {/* Tabs & Content */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-2">
          <Tabs
            items={subTabs.map((tab) => ({ key: tab, label: tab }))}
            activeKey={activeSubTab}
            onChange={setActiveSubTab}
          />

          {activeSubTab === 'Tổng quan' && (
            <OverviewTab parsedSpecs={parsedSpecs} openSpecsModal={openSpecsModal} />
          )}
          {activeSubTab === 'Cụm chức năng chính' && (
            <FunctionalUnitsTab
              equipmentId={data.id}
              equipmentCode={data.code}
              equipmentName={data.name}
              onUnitsUpdated={fetchDetail}
            />
          )}
          {activeSubTab === 'Lịch sử sửa chữa' && (
            <RepairHistoryTab
              workOrdersList={workOrdersList}
              maintenanceOrdersList={data.maintenanceOrders || []}
            />
          )}
          {activeSubTab === 'Lịch bảo trì' && (
            <MaintenanceSchedulesTab schedulesList={schedulesList} />
          )}
          {activeSubTab === 'Phụ tùng' && (
            <SparePartsTab
              sparePartsList={sparePartsList}
              setShowPartModal={setShowPartModal}
              equipmentCode={data?.code}
            />
          )}
          {activeSubTab === 'SOP & Tài liệu' && (
            <DocumentsTab
              attachmentsList={attachmentsList}
              handleFileUpload={handleFileUpload}
              setPreviewFileUrl={setPreviewFileUrl}
              setPreviewFileName={setPreviewFileName}
              API_BASE={API_BASE}
            />
          )}
          {activeSubTab === 'Mã QR' && <QRCodeTab data={data} />}
          {activeSubTab === 'Nhật ký' && <LogsTab logsList={logsList} />}
          {activeSubTab === 'Thông số vận hành' && <OperationParametersTab equipmentId={data.id} />}
          {activeSubTab === 'Sổ vận hành' && <EquipmentOperationLogsTab equipmentId={data.id} />}
        </CardContent>
      </Card>

      <EquipmentSpecModal
        show={showSpecModal}
        onClose={() => setShowSpecModal(false)}
        tempSpecs={tempSpecs}
        setTempSpecs={setTempSpecs}
        onSubmit={handleAddSpec}
      />

      <EquipmentPartModal
        show={showPartModal}
        onClose={() => setShowPartModal(false)}
        selectedPartId={selectedPartId}
        setSelectedPartId={setSelectedPartId}
        partMinQty={partMinQty}
        setPartMinQty={setPartMinQty}
        onSubmit={handleLinkPart}
      />

      <DocumentPreviewModal
        previewFileUrl={previewFileUrl}
        previewFileName={previewFileName}
        onClose={() => setPreviewFileUrl(null)}
      />
    </div>
  );
};
