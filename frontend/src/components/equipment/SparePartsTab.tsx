import React, { useState, useMemo } from 'react';
import { Package, CheckCircle, AlertTriangle, Cpu, Plus, ShoppingCart } from 'lucide-react';
import { buildDkRequestNewPrUrl } from '../procurement/procurement.constants';
import { KpiCard, SearchInput } from '../common';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface SparePartsTabProps {
  sparePartsList: any[];
  setShowPartModal?: (show: boolean) => void;
  equipmentCode?: string;
}

export const SparePartsTab: React.FC<SparePartsTabProps> = ({
  sparePartsList,
  setShowPartModal,
  equipmentCode,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const normalizedList = useMemo(() => {
    return (sparePartsList || []).map((p: any) => {
      const part = p.sparePart || p;
      return {
        id: p.id,
        linkId: p.id,
        sparePartId: p.sparePartId || p.id,
        name: part.name || '---',
        itemCode: part.itemCode || '---',
        specs: part.specs || '',
        category: part.category || 'Linh kiện tiêu hao',
        quantity: typeof part.quantity === 'number' ? part.quantity : 0,
        minQuantity: typeof part.minQuantity === 'number' ? part.minQuantity : 1,
        unit: part.unit || 'Cái',
        location: part.location || 'Kho Cơ điện',
        role: p.role || '---',
        quantityPerEquipment: p.quantityPerEquipment || 1,
        notes: p.notes || '',
      };
    });
  }, [sparePartsList]);

  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return normalizedList;
    const q = searchTerm.toLowerCase().trim();
    return normalizedList.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.itemCode.toLowerCase().includes(q) ||
        item.specs.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [normalizedList, searchTerm]);

  const stats = useMemo(() => {
    const total = normalizedList.length;
    const inStock = normalizedList.filter((item) => item.quantity > 0).length;
    const outOfStock = normalizedList.filter((item) => item.quantity === 0).length;
    return { total, inStock, outOfStock };
  }, [normalizedList]);

  return (
    <div className="py-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KpiCard title="Tổng linh kiện máy" value={stats.total} icon={Cpu} variant="primary" />
        <KpiCard title="Sẵn sàng trong kho" value={stats.inStock} icon={CheckCircle} variant="success" />
        <KpiCard title="Cần bổ sung / Hết tồn" value={stats.outOfStock} icon={AlertTriangle} variant="danger" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">
            Danh mục Phụ tùng & Linh kiện (BOM)
          </h3>
          <span className="text-xs text-muted-foreground">
            ({filteredList.length} / {stats.total})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-60">
            <SearchInput
              placeholder="Tìm linh kiện, model, vai trò..."
              value={searchTerm}
              onChange={setSearchTerm}
            />
          </div>
          {setShowPartModal && (
            <Button size="sm" onClick={() => setShowPartModal(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Gắn phụ tùng
            </Button>
          )}
          <Button size="sm" variant="outline" asChild className="gap-1.5">
            <a
              href={buildDkRequestNewPrUrl('http://localhost:3002', {
                purchaseCategory: 'SPARE_PART',
                equipmentCode,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="no-underline"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> Đề nghị mua phụ tùng (DK Request)
            </a>
          </Button>
        </div>
      </div>

      <div className="rounded-md border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[45px] text-center">STT</TableHead>
              <TableHead>Tên linh kiện</TableHead>
              <TableHead>Thông số / Model</TableHead>
              <TableHead>Vai trò / Vị trí trên máy</TableHead>
              <TableHead className="text-center">Định mức</TableHead>
              <TableHead className="text-center">Tồn kho</TableHead>
              <TableHead>Vị trí kho</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredList.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                  {searchTerm ? 'Không tìm thấy linh kiện phù hợp' : 'Chưa có linh kiện liên kết với thiết bị này'}
                </TableCell>
              </TableRow>
            ) : (
              filteredList.map((item, idx) => {
                const isAvailable = item.quantity > 0;
                return (
                  <TableRow key={item.id || idx}>
                    <TableCell className="text-center text-xs text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{item.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {item.itemCode}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground">{item.category}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-pre-line">
                      {item.specs || '---'}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-medium text-foreground">{item.role}</div>
                      {item.notes && <div className="italic text-muted-foreground">{item.notes}</div>}
                    </TableCell>
                    <TableCell className="text-center text-xs font-semibold">
                      {item.quantityPerEquipment} <span className="font-normal text-muted-foreground">{item.unit}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      {isAvailable ? (
                        <Badge variant="success">Còn: {item.quantity} {item.unit}</Badge>
                      ) : (
                        <Badge variant="destructive">Hết hàng (Min: {item.minQuantity})</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{item.location}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
