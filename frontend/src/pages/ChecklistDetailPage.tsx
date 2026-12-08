import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useToast, useConfirmDialog } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { Plus, Trash2, GripVertical, CheckSquare } from 'lucide-react';
import { EmptyState, PageHeader } from '../components/common';
import { DetailViewSkeleton } from '../components/common/Skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export const ChecklistDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const [template, setTemplate] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<any[]>([]);
  const [selectedLibraryIds, setSelectedLibraryIds] = useState<string[]>([]);

  const [isManualOpen, setIsManualOpen] = useState(false);
  const [manualItemText, setManualItemText] = useState('');

  useEffect(() => {
    if (id) loadData(id);
  }, [id]);

  const loadData = async (templateId: string) => {
    try {
      setLoading(true);
      const data = await api.getChecklistTemplate(templateId);
      setTemplate(data);
    } catch {
      toast.error('Lỗi', 'Không thể tải Checklist Template');
      navigate('/checklists');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenLibrary = async () => {
    try {
      const items = await api.getChecklistLibrary();
      setLibraryItems(items);
      setSelectedLibraryIds([]);
      setIsLibraryOpen(true);
    } catch (err: any) {
      toast.error('Lỗi tải thư viện', err.message);
    }
  };

  const handleAddFromLibrary = async () => {
    if (selectedLibraryIds.length === 0) return;
    try {
      const itemsToAdd = libraryItems
        .filter((item) => selectedLibraryIds.includes(item.id))
        .map((item) => ({ itemText: item.itemText }));

      const updatedTemplate = await api.addChecklistTemplateItems(template.id, itemsToAdd);
      setTemplate(updatedTemplate);
      setIsLibraryOpen(false);
      toast.success(`Đã thêm ${itemsToAdd.length} hạng mục`);
    } catch {
      toast.error('Lỗi', 'Không thể thêm hạng mục từ thư viện');
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualItemText.trim()) return;
    try {
      const updatedTemplate = await api.addChecklistTemplateItems(template.id, [{ itemText: manualItemText }]);
      setTemplate(updatedTemplate);
      setIsManualOpen(false);
      setManualItemText('');
      toast.success('Đã thêm hạng mục mới');
    } catch {
      toast.error('Lỗi', 'Không thể thêm hạng mục');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    const ok = await confirm('Xóa hạng mục', 'Bạn có chắc muốn xóa hạng mục này khỏi template?');
    if (ok) {
      try {
        const updatedTemplate = await api.deleteChecklistTemplateItem(template.id, itemId);
        setTemplate(updatedTemplate);
        toast.success('Đã xóa hạng mục');
      } catch (err: any) {
        toast.error('Lỗi xóa hạng mục', err.message);
      }
    }
  };

  if (loading) return <DetailViewSkeleton />;
  if (!template) return <div className="p-6 text-sm text-muted-foreground">Không tìm thấy template</div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title={template.name}
        subtitle={template.description}
        breadcrumb={[{ label: 'Checklist bảo trì', path: '/checklists' }, { label: template.name }]}
        badge={(
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">{template.code}</Badge>
            <Badge variant={template.isActive ? 'success' : 'secondary'}>
              {template.isActive ? 'Đang dùng' : 'Tạm dừng'}
            </Badge>
          </div>
        )}
      />

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
          <div>
            <CardTitle className="text-base font-semibold">Danh sách hạng mục kiểm tra</CardTitle>
            <CardDescription>Tổng cộng: {template.items?.length || 0} mục</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsManualOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Thêm thủ công
            </Button>
            <Button size="sm" onClick={handleOpenLibrary} className="gap-1.5">
              <CheckSquare className="h-4 w-4" /> Chọn từ thư viện
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {template.items?.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title="Chưa có hạng mục checklist"
              action={{ label: 'Mở thư viện', onClick: handleOpenLibrary, icon: Plus }}
            />
          ) : (
            <div className="space-y-2.5">
              {template.items?.map((item: any, index: number) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-3"
                >
                  <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground cursor-grab" />
                  <span className="w-6 shrink-0 text-sm font-semibold text-muted-foreground">
                    {index + 1}.
                  </span>
                  <div className="flex-1 text-sm font-medium text-foreground">{item.itemText}</div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => handleDeleteItem(item.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Thư viện */}
      <Modal isOpen={isLibraryOpen} onClose={() => setIsLibraryOpen(false)} title="Thêm hạng mục từ thư viện">
        <div className="space-y-4">
          <div className="max-h-96 overflow-y-auto space-y-2">
            {libraryItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">Thư viện đang trống.</p>
            ) : (
              libraryItems.map((item) => {
                const selected = selectedLibraryIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors',
                      selected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-card hover:bg-accent/50'
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4"
                      checked={selected}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedLibraryIds([...selectedLibraryIds, item.id]);
                        else setSelectedLibraryIds(selectedLibraryIds.filter((id) => id !== item.id));
                      }}
                    />
                    <div className="space-y-1">
                      <div className="text-sm font-medium text-foreground">{item.itemText}</div>
                      {item.category && <Badge variant="secondary" className="text-[10px]">{item.category}</Badge>}
                    </div>
                  </label>
                );
              })
            )}
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setIsLibraryOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleAddFromLibrary} disabled={selectedLibraryIds.length === 0}>
              Thêm ({selectedLibraryIds.length})
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Thêm thủ công */}
      <Modal isOpen={isManualOpen} onClose={() => setIsManualOpen(false)} title="Thêm hạng mục thủ công">
        <form onSubmit={handleAddManual} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nội dung hạng mục <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              required
              placeholder="VD: Kiểm tra mức dầu nhờn"
              value={manualItemText}
              onChange={(e) => setManualItemText(e.target.value)}
            />
          </div>
          <div className="modal-footer pt-2">
            <Button type="button" variant="outline" onClick={() => setIsManualOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Thêm</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
