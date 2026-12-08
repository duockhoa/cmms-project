import React from 'react';
import { Search } from 'lucide-react';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Textarea } from '../../ui/textarea';
import { Badge } from '../../ui/badge';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const FunctionalUnitLibraryPicker: React.FC<any> = ({
  allCategories, editingUnit, filteredLibrary, formData,
  handleDeselectAllLibrary, handleSelectAllFilteredLibrary,
  handleToggleLibraryItem, libCategory, libSearch, modalMode,
  selectedLibItems, setFormData, setLibCategory, setLibSearch, units,
}) => {
  if (editingUnit || modalMode !== 'LIBRARY') return null;

  return (
    <div className="flex flex-col gap-3">
      {/* Thanh tìm kiếm & lọc nhóm */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            className="h-9 pl-9 text-xs"
            placeholder="Tìm cụm trong thư viện..."
            value={libSearch}
            onChange={(e) => setLibSearch(e.target.value)}
          />
        </div>

        <select
          className={`${selectClassName} w-44 text-xs`}
          value={libCategory}
          onChange={(e) => setLibCategory(e.target.value)}
        >
          {allCategories.map((cat: string) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {/* Thanh thao tác chọn nhanh */}
      <div className="flex items-center justify-between px-0.5 text-xs">
        <span className="text-muted-foreground">
          {filteredLibrary.length} cụm trong danh mục
          {selectedLibItems.length > 0 && (
            <strong className="ml-1.5 text-primary">
              (Đã chọn {selectedLibItems.length})
            </strong>
          )}
        </span>
        <div className="flex gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={handleSelectAllFilteredLibrary}
          >
            Chọn tất cả ({filteredLibrary.filter((item: any) => !units.some((u: any) => u.name.toLowerCase().trim() === item.name.toLowerCase().trim())).length})
          </Button>
          {selectedLibItems.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px] text-muted-foreground"
              onClick={handleDeselectAllLibrary}
            >
              Bỏ chọn
            </Button>
          )}
        </div>
      </div>

      {/* Danh sách thẻ cụm trong thư viện */}
      <div className="flex max-h-[220px] flex-col gap-1.5 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2">
        {filteredLibrary.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            Không tìm thấy cụm chức năng nào phù hợp. Hãy chuyển sang tab <strong>&quot;Tạo cụm mới độc lập&quot;</strong> để nhập cụm đặc thù.
          </div>
        ) : (
          filteredLibrary.map((item: any) => {
            const isAlreadyOnMachine = units.some((u: any) => u.name.toLowerCase().trim() === item.name.toLowerCase().trim());
            const isSelected = selectedLibItems.some((i: any) => i.id === item.id);

            return (
              <div
                key={item.id}
                onClick={() => {
                  if (!isAlreadyOnMachine) handleToggleLibraryItem(item);
                }}
                className={`flex items-center justify-between rounded-md border px-3 py-2 transition-colors ${
                  isAlreadyOnMachine
                    ? 'cursor-not-allowed border-border bg-muted/50 opacity-60'
                    : isSelected
                      ? 'cursor-pointer border-primary bg-primary/10'
                      : 'cursor-pointer border-border bg-card hover:bg-muted/40'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isAlreadyOnMachine}
                    onChange={() => handleToggleLibraryItem(item)}
                    onClick={(e) => e.stopPropagation()}
                    className="h-4 w-4 accent-primary"
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs font-semibold ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                      {item.name}
                    </div>
                    {item.description && (
                      <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {item.description}
                      </div>
                    )}
                  </div>
                </div>
                <div className="ml-3 shrink-0">
                  {isAlreadyOnMachine ? (
                    <Badge variant="secondary" className="text-[11px]">✓ Đã có trên máy</Badge>
                  ) : (
                    <Badge variant="outline" className="text-[11px]">{item.category || 'Cơ khí'}</Badge>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Danh sách nhãn các cụm đã chọn */}
      {selectedLibItems.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-xs font-semibold text-muted-foreground">
            Đã chọn ({selectedLibItems.length} cụm):
          </div>
          <div className="flex max-h-[90px] flex-wrap gap-1.5 overflow-y-auto">
            {selectedLibItems.map((item: any) => (
              <Badge
                key={item.id}
                variant="outline"
                className="gap-1.5 border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              >
                {item.name}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleLibraryItem(item);
                  }}
                  className="cursor-pointer border-0 bg-transparent p-0 text-sm font-bold leading-none text-primary hover:opacity-75"
                  title="Bỏ chọn"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Tùy biến khi chọn 1 cụm vs nhiều cụm */}
      {selectedLibItems.length === 1 && (
        <div className="mt-1 flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Mã cụm trên máy (Tùy chọn)</Label>
              <Input
                type="text"
                placeholder="Để trống tự sinh (VD: CU-01)"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Phân nhóm kỹ thuật</Label>
              <Input
                type="text"
                list="fu-tab-categories-datalist"
                placeholder="Chọn gợi ý hoặc gõ nhóm mới..."
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Trạng thái hoạt động</Label>
            <select
              className={selectClassName}
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            >
              <option value="OPERATIONAL">🟢 Hoạt động tốt</option>
              <option value="WARNING">🟡 Cần theo dõi / bảo dưỡng</option>
              <option value="INCIDENT">🔴 Đang có sự cố hỏng</option>
              <option value="INACTIVE">⚪ Ngừng hoạt động</option>
            </select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Mô tả nhiệm vụ / Thông số cụm này trên máy</Label>
            <Textarea
              rows={2}
              placeholder="VD: Buồng gia nhiệt, màng lọc HEPA và quạt thổi khí..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>
        </div>
      )}

      {selectedLibItems.length > 1 && (
        <div className="mt-1 space-y-1">
          <Label className="text-xs font-semibold">
            Trạng thái hoạt động chung cho {selectedLibItems.length} cụm
          </Label>
          <select
            className={selectClassName}
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
          >
            <option value="OPERATIONAL">🟢 Hoạt động tốt</option>
            <option value="WARNING">🟡 Cần theo dõi / bảo dưỡng</option>
            <option value="INCIDENT">🔴 Đang có sự cố hỏng</option>
            <option value="INACTIVE">⚪ Ngừng hoạt động</option>
          </select>
        </div>
      )}

      {selectedLibItems.length === 0 && (
        <div className="rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
          Chưa chọn cụm chức năng nào từ danh sách phía trên
        </div>
      )}
    </div>
  );
};
