import React from 'react';
import { PriorityBadge, StatusBadge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface WorkOrderSelectorModalProps {
  isOpen: boolean;
  workOrders: any[];
  onClose: () => void;
  onSelect: (workOrderId: string) => void;
}

export const WorkOrderSelectorModal: React.FC<WorkOrderSelectorModalProps> = ({
  isOpen,
  workOrders,
  onClose,
  onSelect,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Chọn phiếu sửa chữa">
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Thiết bị đang có nhiều phiếu sửa chữa được phân công. Chọn phiếu cần thao tác:
      </p>
      <div className="rounded-md border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Mã phiếu</TableHead>
              <TableHead>Mô tả</TableHead>
              <TableHead>Ưu tiên</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {workOrders.map((workOrder) => (
              <TableRow key={workOrder.id}>
                <TableCell className="font-mono text-xs font-semibold text-primary">
                  {workOrder.orderCode}
                </TableCell>
                <TableCell className="font-medium">{workOrder.title}</TableCell>
                <TableCell>
                  <PriorityBadge priority={workOrder.priority} />
                </TableCell>
                <TableCell>
                  <StatusBadge status={workOrder.status} />
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" className="h-7 px-3 text-xs" onClick={() => onSelect(workOrder.id)}>
                    Chọn
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  </Modal>
);
