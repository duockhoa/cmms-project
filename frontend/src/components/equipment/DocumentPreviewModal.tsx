import React from 'react';
import { Modal } from '../common/Modal';

interface DocumentPreviewModalProps {
  previewFileUrl: string | null;
  previewFileName: string;
  onClose: () => void;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  previewFileUrl,
  previewFileName,
  onClose,
}) => {
  return (
    <Modal
      isOpen={Boolean(previewFileUrl)}
      onClose={onClose}
      title={`Xem tài liệu: ${previewFileName}`}
      maxWidth="960px"
    >
      <div className="h-[70vh] w-full overflow-hidden rounded-md border border-border bg-muted/40">
        {previewFileUrl && (
          <iframe
            src={previewFileUrl}
            className="h-full w-full border-0"
            title="SOP Preview Frame"
          />
        )}
      </div>
    </Modal>
  );
};
