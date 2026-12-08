import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { api } from '../services/api';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { Modal } from '../components/common/Modal';
import { ClipboardCheck, Eye, ListChecks, Plus, ShieldCheck } from 'lucide-react';
import { useToast } from '../components/common/Toast';
import { useNavigate } from 'react-router-dom';
import { EmptyState, FilterBar, KpiCard, PageHeader, SearchInput } from '../components/common';
import { TableSkeleton } from '../components/common/Skeleton';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export const ChecklistsPage: React.FC = () => {
  const [templates, setTemplates] = useState<any[]>([]);
  const [categoriesList, setCategoriesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const requestIdRef = useRef(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const toast = useToast();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    code: 'CL-001',
    category: '',
    description: '',
  });

  const loadTemplates = useCallback(() => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    api
      .getChecklistTemplates({
        search: debouncedSearch.trim() || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
      })
      .then((res) => {
        if (reqId === requestIdRef.current) setTemplates(Array.isArray(res) ? res : []);
      })
      .finally(() => {
        if (reqId === requestIdRef.current) setLoading(false);
      });
  }, [debouncedSearch, statusFilter, categoryFilter]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    api
      .getEquipmentCategories()
      .then((cats) => setCategoriesList(cats || []))
      .catch(() => []);
  }, []);

  useRealtimeSync(['CHECKLIST'], loadTemplates);

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const newTpl = await api.createChecklistTemplate(formData);
      toast.success('Tạo Checklist Template thành công');
      setIsAddOpen(false);
      navigate(`/checklists/${newTpl.id}`);
    } catch (err: any) {
      toast.error('Lỗi tạo template', err.message);
    }
  };

  const totalChecklists = templates.length;
  const activeCount = templates.filter((s: any) => s.isActive).length;
  const reviewCount = templates.filter((s: any) => !s.isActive).length;
  const filteredTemplates = useMemo(() => templates, [templates]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Checklist bảo trì"
        subtitle="Thư viện biểu mẫu kiểm tra định kỳ theo nhóm thiết bị"
        actions={(
          <Button onClick={() => setIsAddOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Tạo checklist
          </Button>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard title="Tổng mẫu Checklist" value={totalChecklists} icon={ListChecks} variant="primary" />
        <KpiCard title="Đang áp dụng" value={activeCount} icon={ShieldCheck} variant="success" />
        <KpiCard title="Cần rà soát" value={reviewCount} icon={ClipboardCheck} variant="warning" />
      </div>

      <FilterBar
        hasActiveFilters={Boolean(search || statusFilter || categoryFilter)}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setCategoryFilter('');
        }}
      >
        <div className="w-full sm:w-[260px]">
          <SearchInput value={search} onChange={setSearch} placeholder="Tìm theo tên, mã checklist..." />
        </div>
        <select
          className="form-select w-full sm:w-[165px]"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">Đang dùng</option>
          <option value="INACTIVE">Tạm dừng</option>
        </select>
        <select
          className="form-select w-full sm:w-[185px]"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
        >
          <option value="">Tất cả nhóm</option>
          {categoriesList.map((category) => (
            <option key={category.id} value={category.name}>{category.name}</option>
          ))}
        </select>
      </FilterBar>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[110px]">Mã</TableHead>
              <TableHead>Tên checklist (Template)</TableHead>
              <TableHead>Phân loại</TableHead>
              <TableHead>Mô tả</TableHead>
              <TableHead>Số hạng mục</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="w-[120px] text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton columns={7} rows={5} />
            ) : filteredTemplates.length === 0 ? (
              <EmptyState
                colSpan={7}
                compact
                minHeight={150}
                title={templates.length === 0 ? 'Chưa có mẫu checklist' : 'Không tìm thấy checklist phù hợp'}
              />
            ) : (
              filteredTemplates.map((tpl) => (
                <TableRow
                  key={tpl.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/checklists/${tpl.id}`)}
                >
                  <TableCell className="font-mono text-xs font-semibold text-primary">{tpl.code}</TableCell>
                  <TableCell className="font-medium text-foreground">{tpl.name}</TableCell>
                  <TableCell>{tpl.category || 'Chưa phân loại'}</TableCell>
                  <TableCell className="text-muted-foreground max-w-[260px] truncate">
                    {tpl.description || '—'}
                  </TableCell>
                  <TableCell className="font-medium">{tpl._count?.items || 0} mục</TableCell>
                  <TableCell>
                    <Badge variant={tpl.isActive ? 'success' : 'secondary'}>
                      {tpl.isActive ? 'Đang dùng' : 'Tạm dừng'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 px-2.5 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/checklists/${tpl.id}`);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" /> Chi tiết
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Tạo Checklist Template mới">
        <form onSubmit={handleCreateTemplate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Tên mẫu checklist <span className="text-destructive">*</span></Label>
              <Input
                type="text"
                required
                placeholder="VD: Mẫu kiểm tra an toàn"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mã (Code) <span className="text-destructive">*</span></Label>
              <Input
                type="text"
                required
                placeholder="VD: CL-001"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Phân loại thiết bị</Label>
            <select
              className="form-select"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              <option value="">-- Chọn phân loại thiết bị --</option>
              {categoriesList.map((cat: any) => (
                <option key={cat.id} value={cat.name}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Mô tả</Label>
            <Textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Mô tả mục đích áp dụng mẫu checklist..."
            />
          </div>

          <div className="modal-footer pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Tạo checklist</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
