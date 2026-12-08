import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { Modal } from '../components/common/Modal';
import {
  Plus,
  Package,
  AlertTriangle,
  XCircle,
  WalletCards,
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  X,
  Edit2,
  Cpu,
  Save,
} from 'lucide-react';
import { useToast } from '../components/common/Toast';
import {
  EmptyState,
  PageHeader,
  FilterBar,
  SearchInput,
  ExportButton,
  KpiCard,
  SearchableSelect,
} from '../components/common';
import { TableSkeleton } from '../components/common/Skeleton';
import { Tabs } from '../components/common/Tabs';
import { ReceiptsTab } from '../components/inventory/ReceiptsTab';
import { IssuesTab } from '../components/inventory/IssuesTab';
import { StockReportTab } from '../components/inventory/StockReportTab';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const DEFAULT_CATEGORIES = [
  'Linh kiện tiêu hao',
  'Linh kiện điện',
  'Cơ khí',
  'Cảm biến',
  'Dầu mỡ & Hóa chất',
  'Khác',
];

const COMMON_UNITS = ['Cái', 'Bộ', 'Chiếc', 'Mét', 'Cuộn', 'Hộp', 'Bình', 'Lít', 'Kg'];
const COMMON_LOCATIONS = ['Kho Cơ điện', 'Kệ A1', 'Kệ A2', 'Kệ B1', 'Tủ linh kiện', 'Kho phụ tùng chung'];

export const SparePartsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [inventory, setInventory] = useState<any[]>([]);
  const [equipments, setEquipments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const debouncedSearch = useDebouncedValue(search, 350);
  const requestIdRef = useRef(0);
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<'inventory' | 'receipts' | 'issues' | 'report'>('inventory');

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);

  const initialForm = {
    name: '',
    itemCode: '',
    specs: '',
    category: 'Linh kiện tiêu hao',
    customCategory: '',
    quantity: 0,
    unit: 'Cái',
    minQuantity: 1,
    unitPrice: 0,
    location: 'Kho Cơ điện',
    equipmentIds: [] as string[],
  };

  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const [selectedCategory, setSelectedCategory] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'low' | 'out' | 'warning'>('all');
  const [isWarningBannerDismissed, setIsWarningBannerDismissed] = useState(false);

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    try {
      setLoading(true);
      const res = await api.getInventory({ search: debouncedSearch.trim() || undefined });
      if (reqId !== requestIdRef.current) return;
      setInventory(res || []);
    } catch {
      // handled silently
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeSync(['INVENTORY'], loadData);

  useEffect(() => {
    api
      .getEquipment()
      .then((data) => setEquipments(data || []))
      .catch(() => {});
  }, []);

  const openAddModal = () => {
    setFormData(initialForm);
    setIsAddOpen(true);
  };

  const openEditModal = (item: any) => {
    setEditingItem(item);
    const existingEqIds = (item.equipmentSpareParts || [])
      .map((es: any) => es.equipmentId || es.equipment?.id)
      .filter(Boolean);

    setFormData({
      name: item.name || '',
      itemCode: item.itemCode || '',
      specs: item.specs || '',
      category: item.category || 'Linh kiện tiêu hao',
      customCategory: '',
      quantity: Number(item.quantity) || 0,
      unit: item.unit || 'Cái',
      minQuantity: Number(item.minQuantity) || 1,
      unitPrice: Number(item.unitPrice) || 0,
      location: item.location || 'Kho Cơ điện',
      equipmentIds: existingEqIds,
    });
    setIsEditOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập tên phụ tùng.');
      return;
    }

    try {
      const payload: any = {
        name: formData.name.trim(),
        itemCode: formData.itemCode.trim() || undefined,
        specs: formData.specs.trim() || undefined,
        category: formData.customCategory.trim() || formData.category,
        quantity: Number(formData.quantity) || 0,
        unit: formData.unit.trim() || 'Cái',
        minQuantity: Number(formData.minQuantity) || 1,
        unitPrice: Number(formData.unitPrice) || 0,
        location: formData.location.trim() || 'Kho Cơ điện',
        equipmentIds: formData.equipmentIds,
      };

      await api.createInventory(payload);
      setIsAddOpen(false);
      toast.success('Thành công', 'Đã thêm phụ tùng mới.');
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Lỗi thêm phụ tùng!');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formData.name.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập tên phụ tùng.');
      return;
    }

    try {
      const payload: any = {
        name: formData.name.trim(),
        itemCode: formData.itemCode.trim() || undefined,
        specs: formData.specs.trim() || undefined,
        category: formData.customCategory.trim() || formData.category,
        quantity: Number(formData.quantity) || 0,
        unit: formData.unit.trim() || 'Cái',
        minQuantity: Number(formData.minQuantity) || 1,
        unitPrice: Number(formData.unitPrice) || 0,
        location: formData.location.trim() || 'Kho Cơ điện',
        equipmentIds: formData.equipmentIds,
        expectedVersion: editingItem.version,
      };

      await api.updateInventory(editingItem.id, payload);
      setIsEditOpen(false);
      setEditingItem(null);
      toast.success('Thành công', 'Đã cập nhật phụ tùng.');
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Lỗi cập nhật phụ tùng!');
    }
  };

  const toggleEquipmentSelection = (eqId: string) => {
    setFormData((prev) => {
      const exists = prev.equipmentIds.includes(eqId);
      return {
        ...prev,
        equipmentIds: exists
          ? prev.equipmentIds.filter((id) => id !== eqId)
          : [...prev.equipmentIds, eqId],
      };
    });
  };

  const { totalItems, lowStockItems, outOfStockItems, totalValue, bannerWarnings } = useMemo(() => {
    const lowStock: any[] = [];
    const outOfStock: any[] = [];
    const warnings: any[] = [];
    let sumValue = 0;

    for (const item of inventory || []) {
      const minQty = item.minQuantity || 1;
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      sumValue += qty * price;

      if (qty === 0) {
        outOfStock.push(item);
        warnings.push(item);
      } else if (qty <= minQty) {
        lowStock.push(item);
        warnings.push(item);
      }
    }

    return {
      totalItems: inventory.length,
      lowStockItems: lowStock,
      outOfStockItems: outOfStock,
      totalValue: sumValue,
      bannerWarnings: warnings,
    };
  }, [inventory]);

  const uniqueCategories = useMemo(() => {
    const fromInv = (inventory || []).map((i: any) => i.category).filter(Boolean);
    return Array.from(new Set([...DEFAULT_CATEGORIES, ...fromInv]));
  }, [inventory]);

  const filteredInventory = useMemo(() => {
    return (inventory || []).filter((item: any) => {
      if (selectedCategory && item.category !== selectedCategory) return false;
      const qty = Number(item.quantity) || 0;
      const minQty = Number(item.minQuantity) || 1;
      if (stockFilter === 'out' && qty !== 0) return false;
      if (stockFilter === 'low' && (qty === 0 || qty > minQty)) return false;
      if (stockFilter === 'in' && qty <= 0) return false;
      if (stockFilter === 'warning' && qty > minQty) return false;
      return true;
    });
  }, [inventory, selectedCategory, stockFilter]);

  const handleExportInventory = () => ({
    filename: `Kho_phu_tung_${new Date().toISOString().slice(0, 10)}.csv`,
    headers: [
      { key: 'itemCode', label: 'Mã phụ tùng' },
      { key: 'name', label: 'Tên phụ tùng' },
      { key: 'specs', label: 'Quy cách & Model' },
      { key: 'category', label: 'Nhóm vật tư' },
      { key: 'location', label: 'Vị trí kho' },
      { key: 'quantity', label: 'Tồn kho' },
      { key: 'unit', label: 'Đơn vị' },
      { key: 'unitPrice', label: 'Đơn giá (VNĐ)' },
    ],
    data: inventory,
  });

  const renderFormContent = (isEdit: boolean) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 space-y-1.5">
          <Label>Tên phụ tùng / Vật tư <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            placeholder="VD: Vòng bi, Dây đai, Đồng hồ nhiệt, Sensor..."
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Mã phụ tùng</Label>
          <Input
            type="text"
            placeholder={isEdit ? 'Mã phụ tùng' : 'Tự động (VT-xxxx)'}
            value={formData.itemCode}
            onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Quy cách / Model / Thông số</Label>
          <Input
            type="text"
            placeholder="VD: 220V, SKF 6205, M8x30..."
            value={formData.specs}
            onChange={(e) => setFormData({ ...formData, specs: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Nhóm phụ tùng <span className="text-destructive">*</span></Label>
          <select
            className="form-select"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          >
            {uniqueCategories.map((c: string) => (
              <option key={c} value={c}>{c}</option>
            ))}
            <option value="CUSTOM">+ Nhập nhóm khác...</option>
          </select>
          {formData.category === 'CUSTOM' && (
            <Input
              type="text"
              className="mt-1.5"
              placeholder="Nhập tên nhóm mới..."
              value={formData.customCategory}
              onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
            />
          )}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="flex items-center gap-1.5">
            <Cpu className="h-4 w-4 text-primary" /> Thiết bị sử dụng (BOM)
          </Label>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              Đã gán: <strong className="text-primary">{formData.equipmentIds.length}</strong>
            </span>
            {formData.equipmentIds.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => setFormData({ ...formData, equipmentIds: [] })}
              >
                Bỏ chọn
              </Button>
            )}
          </div>
        </div>

        <div className="flex min-h-[36px] flex-wrap items-center gap-1.5 rounded-md border border-border bg-card p-2">
          {formData.equipmentIds.length === 0 ? (
            <span className="text-xs italic text-muted-foreground">
              Dùng chung toàn nhà máy / Chưa gán máy cố định
            </span>
          ) : (
            formData.equipmentIds.map((eqId) => {
              const eq = equipments.find((e) => e.id === eqId);
              return (
                <Badge key={eqId} variant="info" className="gap-1 pr-1">
                  {eq ? `${eq.code}: ${eq.name}` : eqId}
                  <button
                    type="button"
                    onClick={() => toggleEquipmentSelection(eqId)}
                    className="rounded-sm hover:bg-primary/20 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              );
            })
          )}
        </div>

        <SearchableSelect
          options={equipments
            .filter((eq) => !formData.equipmentIds.includes(eq.id))
            .map((eq) => ({
              value: eq.id,
              label: `[${eq.code}] ${eq.name}`,
              subLabel: `Vị trí: ${eq.location || 'Sản xuất'}${eq.department ? ` • ${eq.department}` : ''}`,
              tag: eq.category || undefined,
            }))}
          value=""
          onChange={(val) => {
            if (val) toggleEquipmentSelection(val);
          }}
          placeholder="Nhập mã máy hoặc tên máy để gán..."
          searchPlaceholder="Gõ mã máy (EQ-...), tên máy..."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Vị trí lưu kho</Label>
          <Input
            type="text"
            list="location-suggestions"
            placeholder="VD: Kho Cơ điện, Kệ A1..."
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
          />
          <datalist id="location-suggestions">
            {COMMON_LOCATIONS.map((loc) => (
              <option key={loc} value={loc} />
            ))}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label>Đơn vị tính</Label>
          <Input
            type="text"
            list="unit-suggestions"
            placeholder="VD: Cái, Bộ, Mét..."
            value={formData.unit}
            onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
          />
          <datalist id="unit-suggestions">
            {COMMON_UNITS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label>Tồn kho thực tế</Label>
          <Input
            type="number"
            min="0"
            value={formData.quantity}
            onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Định mức an toàn</Label>
          <Input
            type="number"
            min="0"
            value={formData.minQuantity}
            onChange={(e) => setFormData({ ...formData, minQuantity: Number(e.target.value) })}
          />
          <p className="text-[11px] text-amber-600 dark:text-amber-400">
            Cảnh báo khi tồn ≤ mức này
          </p>
        </div>
        <div className="space-y-1.5">
          <Label>Đơn giá ước tính (VNĐ)</Label>
          <Input
            type="number"
            min="0"
            step="1000"
            value={formData.unitPrice}
            onChange={(e) => setFormData({ ...formData, unitPrice: Number(e.target.value) })}
          />
          <p className="text-[11px] text-muted-foreground">
            {formData.unitPrice > 0 ? `${Number(formData.unitPrice).toLocaleString('vi-VN')} đ` : '0 đ'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Kho phụ tùng"
        actions={(
          activeTab === 'inventory' && (
            <div className="flex items-center gap-2">
              <ExportButton onExport={handleExportInventory} label="Xuất danh sách" />
              <Button onClick={openAddModal} className="gap-1.5">
                <Plus className="h-4 w-4" /> Thêm phụ tùng
              </Button>
            </div>
          )
        )}
      />

      <Tabs
        variant="segmented"
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as any)}
        items={[
          { key: 'inventory', label: 'Danh mục & Tồn kho', icon: Package, count: totalItems },
          { key: 'receipts', label: 'Nhập kho', icon: ArrowDownLeft },
          { key: 'issues', label: 'Xuất kho', icon: ArrowUpRight },
          { key: 'report', label: 'Báo cáo Nhập-Xuất-Tồn', icon: FileText },
        ]}
      />

      {activeTab === 'inventory' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
            <KpiCard title="Tổng phụ tùng" value={totalItems} icon={Package} variant="primary" onClick={() => setStockFilter('all')} />
            <KpiCard title="Sắp hết hàng" value={lowStockItems.length} icon={AlertTriangle} variant="warning" onClick={() => setStockFilter(stockFilter === 'low' ? 'all' : 'low')} />
            <KpiCard title="Hết hàng" value={outOfStockItems.length} icon={XCircle} variant="danger" onClick={() => setStockFilter(stockFilter === 'out' ? 'all' : 'out')} />
            <KpiCard title="Giá trị tồn kho" value={`${totalValue.toLocaleString('vi-VN')} ₫`} icon={WalletCards} variant="success" />
            <KpiCard title="Đã xuất tháng này" value={0} icon={ArrowUpRight} variant="info" />
          </div>

          {bannerWarnings.length > 0 && !isWarningBannerDismissed && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <strong>Cảnh báo tồn kho:</strong> Có{' '}
                  <strong className="text-destructive">{outOfStockItems.length}</strong> hết hàng và{' '}
                  <strong>{lowStockItems.length}</strong> dưới định mức an toàn.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs border-amber-500/40"
                  onClick={() => setStockFilter(stockFilter === 'warning' ? 'all' : 'warning')}
                >
                  {stockFilter === 'warning' ? 'Xem toàn bộ' : 'Lọc cần nhập'}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-amber-800 dark:text-amber-300"
                  onClick={() => setIsWarningBannerDismissed(true)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          <FilterBar
            hasActiveFilters={Boolean(search || selectedCategory || stockFilter !== 'all')}
            onReset={() => {
              setSearch('');
              setSelectedCategory('');
              setStockFilter('all');
            }}
          >
            <div className="w-full sm:w-[280px]">
              <SearchInput
                placeholder="Tìm mã, tên phụ tùng, model, thiết bị..."
                value={search}
                onChange={setSearch}
              />
            </div>
            <select
              className="form-select w-full sm:w-[190px]"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">Tất cả nhóm ({uniqueCategories.length})</option>
              {uniqueCategories.map((cat: any) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <select
              className="form-select w-full sm:w-[190px]"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as any)}
            >
              <option value="all">Tất cả trạng thái tồn</option>
              <option value="in">Còn hàng</option>
              <option value="low">Sắp hết</option>
              <option value="out">Hết hàng (0)</option>
              <option value="warning">Cần nhập hàng</option>
            </select>
          </FilterBar>

          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[105px]">Mã VT</TableHead>
                  <TableHead>Tên phụ tùng & Model</TableHead>
                  <TableHead>Nhóm</TableHead>
                  <TableHead>Thiết bị sử dụng</TableHead>
                  <TableHead className="text-center">Tồn kho</TableHead>
                  <TableHead>Vị trí</TableHead>
                  <TableHead className="w-[85px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableSkeleton columns={7} rows={6} />
                ) : filteredInventory.length === 0 ? (
                  <EmptyState colSpan={7} compact minHeight={150} title="Không có phụ tùng phù hợp" />
                ) : (
                  filteredInventory.map((item) => {
                    const eqList = (item.equipmentSpareParts || []).map((es: any) => es.equipment).filter(Boolean);
                    const isOutOfStock = (item.quantity || 0) === 0;
                    const isLowStock = !isOutOfStock && (item.quantity || 0) <= (item.minQuantity || 1);

                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs font-semibold text-primary">
                          {item.itemCode}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-foreground">{item.name}</div>
                          {item.specs && (
                            <div className="text-xs text-muted-foreground whitespace-pre-line">{item.specs}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{item.category}</Badge>
                        </TableCell>
                        <TableCell>
                          {eqList.length === 0 ? (
                            <span className="text-xs italic text-muted-foreground">Chưa gán máy</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {eqList.slice(0, 2).map((eq: any) => (
                                <Badge key={eq.id} variant="outline" className="text-[11px] font-normal">
                                  {eq.code}: {eq.name}
                                </Badge>
                              ))}
                              {eqList.length > 2 && (
                                <Badge variant="info" className="text-[11px]">
                                  +{eqList.length - 2} máy
                                </Badge>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={isOutOfStock ? 'destructive' : isLowStock ? 'warning' : 'success'}>
                            {item.quantity} {item.unit}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.location || 'Kho Cơ điện'}
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-xs"
                            onClick={() => openEditModal(item)}
                          >
                            <Edit2 className="h-3 w-3" /> Sửa
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {activeTab === 'receipts' && <ReceiptsTab inventoryItems={inventory} onRefreshInventory={loadData} />}
      {activeTab === 'issues' && <IssuesTab inventoryItems={inventory} onRefreshInventory={loadData} />}
      {activeTab === 'report' && <StockReportTab categories={uniqueCategories} />}

      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Thêm phụ tùng mới" maxWidth="720px">
        <form onSubmit={handleCreate} className="space-y-4">
          {renderFormContent(false)}
          <div className="modal-footer pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" className="gap-1.5">
              <Plus className="h-4 w-4" /> Thêm phụ tùng
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false);
          setEditingItem(null);
        }}
        title={`Cập nhật phụ tùng [${editingItem?.itemCode || ''}]`}
        maxWidth="720px"
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          {renderFormContent(true)}
          <div className="modal-footer pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsEditOpen(false);
                setEditingItem(null);
              }}
            >
              Đóng
            </Button>
            <Button type="submit" className="gap-1.5">
              <Save className="h-4 w-4" /> Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
