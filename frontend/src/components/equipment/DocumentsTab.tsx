import React from 'react';
import { FileText, Eye, Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface DocumentsTabProps {
  attachmentsList: any[];
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  setPreviewFileUrl: (url: string | null) => void;
  setPreviewFileName: (name: string) => void;
  API_BASE: string;
}

export const DocumentsTab: React.FC<DocumentsTabProps> = ({
  attachmentsList,
  handleFileUpload,
  setPreviewFileUrl,
  setPreviewFileName,
  API_BASE,
}) => {
  return (
    <div className="py-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select className="form-select w-44 h-8 text-xs">
          <option>Tất cả tài liệu</option>
        </select>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground shadow hover:bg-primary/90">
          <Upload className="h-3.5 w-3.5" /> Tải lên tài liệu
          <input type="file" className="hidden" onChange={handleFileUpload} />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {attachmentsList.length === 0 ? (
          <div className="col-span-full rounded-lg border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
            Chưa có tài liệu hoặc SOP nào được tải lên cho thiết bị này.
          </div>
        ) : (
          attachmentsList.map((doc: any, idx: number) => {
            const sizeStr =
              doc.fileSize > 1024 * 1024
                ? `${(doc.fileSize / (1024 * 1024)).toFixed(1)} MB`
                : `${(doc.fileSize / 1024).toFixed(0)} KB`;
            const downloadUrl = `${API_BASE}/api/v1/attachments/${doc.id}/download`;
            const viewUrl = `${API_BASE}/api/v1/attachments/${doc.id}/view`;

            return (
              <div
                key={doc.id || idx}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{doc.originalName}</div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px]">
                        {doc.description || 'SOP'}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">{sizeStr}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    title="Xem trực tiếp"
                    onClick={() => {
                      setPreviewFileUrl(viewUrl);
                      setPreviewFileName(doc.originalName);
                    }}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" title="Tải về" asChild>
                    <a href={downloadUrl} target="_blank" rel="noreferrer">
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
