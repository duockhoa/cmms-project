import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '../../ui/button';

export const FunctionalUnitDeleteModal: React.FC<any> = ({
  handleConfirmDelete, isDeleting, setUnitToDelete, unitToDelete,
}) => {
  if (!unitToDelete) return null;

  return (
    <Modal
      isOpen={Boolean(unitToDelete)}
      onClose={() => !isDeleting && setUnitToDelete(null)}
      title="Xác nhận xóa cụm chức năng"
      maxWidth="440px"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs leading-relaxed text-foreground">
          <AlertTriangle size={22} className="mt-0.5 shrink-0 text-destructive" />
          <div>
            Bạn có chắc chắn muốn xóa cụm chức năng <strong className="text-destructive">{unitToDelete.name}</strong> ({unitToDelete.code}) khỏi thiết bị này?
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" disabled={isDeleting} onClick={() => setUnitToDelete(null)}>
            Hủy bỏ
          </Button>
          <Button type="button" variant="destructive" disabled={isDeleting} onClick={handleConfirmDelete} className="gap-1.5">
            <Trash2 size={14} /> {isDeleting ? 'Đang xóa...' : 'Xóa cụm'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
