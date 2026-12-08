import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import { Modal } from '../common/Modal';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

export function UserMergeModal({ users, initialSourceId = '', onClose, onMerged }: {
  users: any[]; initialSourceId?: string; onClose: () => void; onMerged: (result: any) => void;
}) {
  const [sourceId, setSourceId] = useState(initialSourceId);
  const [targetId, setTargetId] = useState('');
  const [search, setSearch] = useState('');
  const [review, setReview] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, []);
  const invalidate = () => { generation.current++; setReview(null); setConfirmed(false); setError(''); };
  const options = users.filter(user => !user.mergedIntoId && (
    user.id === sourceId || user.id === targetId ||
    `${user.name} ${user.email} ${user.hrmId || ''} ${user.id}`.toLowerCase().includes(search.toLowerCase())
  ));
  const preview = async () => {
    const current = ++generation.current;
    setBusy(true); setError(''); setReview(null); setConfirmed(false);
    try {
      const result = await api.previewUserMerge(sourceId, targetId);
      if (current === generation.current) setReview(result);
    } catch (failure: any) { if (current === generation.current) setError(failure.message); }
    finally { if (current === generation.current) setBusy(false); }
  };
  const merge = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!review?.previewId || !confirmed || busy) return;
    setBusy(true); setError('');
    try { onMerged(await api.confirmUserMerge({ previewId: review.previewId, reason, evidence, confirmed })); }
    catch (failure: any) { setError(failure.message); setReview(null); setConfirmed(false); }
    finally { setBusy(false); }
  };
  return <Modal isOpen onClose={() => { if (!busy) onClose(); }} title="Gộp tài khoản thủ công" maxWidth="900px">
    <form onSubmit={merge} className="grid gap-4 text-sm text-foreground">
      <p className="m-0 text-muted-foreground">Chỉ gộp khi đã xác minh hai tài khoản thuộc cùng một người. Tài khoản nguồn sẽ bị khóa; tài khoản đích giữ nguyên quyền và ID HRM.</p>
      <fieldset disabled={busy} className="m-0 grid gap-3 border-0 p-0">
        <label className="grid gap-1.5 text-sm font-medium">Tìm nhân sự theo tên, email, ID HRM hoặc ID nội bộ
          <Input value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">Tài khoản nguồn — ngừng sử dụng
            <select className={selectClassName} value={sourceId} onChange={event => { invalidate(); setSourceId(event.target.value); }}>
              <option value="">Chọn tài khoản nguồn</option>
              {options.map(user => <option key={user.id} value={user.id}>{user.name} — {user.email} — HRM: {user.hrmId || 'chưa liên kết'} — ID: {user.id}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">Tài khoản đích — tiếp tục sử dụng
            <select className={selectClassName} value={targetId} onChange={event => { invalidate(); setTargetId(event.target.value); }}>
              <option value="">Chọn tài khoản đích</option>
              {options.filter(user => user.id !== sourceId && user.isActive !== false).map(user => <option key={user.id} value={user.id}>{user.name} — {user.email} — HRM: {user.hrmId || 'chưa liên kết'} — ID: {user.id}</option>)}
            </select>
          </label>
        </div>
        <div>
          <Button type="button" variant="outline" disabled={!sourceId || !targetId || sourceId === targetId} onClick={preview}>
            {busy ? 'Đang xử lý...' : 'Xem trước tác động'}
          </Button>
        </div>
      </fieldset>
      {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
      {review && <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[['Nguồn', review.source], ['Đích', review.target]].map(([label, user]: any) => <Card className="space-y-1 p-3 text-xs" key={label}>
            <strong className="text-sm text-foreground">{label}: {user.name}</strong>
            <div className="text-muted-foreground">{user.email}</div>
            <div className="text-muted-foreground">ID: {user.id}</div>
            <div className="text-muted-foreground">HRM: {user.hrmId || 'chưa liên kết'}</div>
            <div className="text-muted-foreground">Bộ phận: {user.department || 'chưa có'} · Vai trò: {user.role}</div>
            <div className="text-muted-foreground">Quyền riêng: {user.customPermissions || 'không có'}</div>
          </Card>)}
        </div>
        {review.blockers.length > 0 ? <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <strong>Chưa thể gộp</strong>
          <ul className="mb-0 mt-1 list-disc pl-5">{review.blockers.map((message: string) => <li key={message}>{message}</li>)}</ul>
        </div> : <>
          <p className="m-0">Ảnh hưởng <strong>{review.totalRecords} bản ghi / {review.totalReferences} liên kết</strong>. Bản xem trước hết hạn lúc {new Date(review.expiresAt).toLocaleTimeString('vi-VN')}.</p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Nhóm dữ liệu</TableHead>
                  <TableHead>Liên kết</TableHead>
                  <TableHead>Số lượng</TableHead>
                  <TableHead>ID mẫu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {review.impact.map((item: any) => (
                  <TableRow key={`${item.model}.${item.field}`}>
                    <TableCell className="font-medium">{item.model}</TableCell>
                    <TableCell>{item.field}</TableCell>
                    <TableCell>{item.count}</TableCell>
                    <TableCell className="break-all text-xs text-muted-foreground">{item.sampleIds.join(', ')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="m-0 text-xs text-muted-foreground">{review.policy}</p>
          <p className="m-0 text-xs text-muted-foreground">Email nguồn được lưu trong hồ sơ gộp, rồi đổi thành <strong className="text-foreground">{review.archivedEmail}</strong> để giải phóng email cũ. Họ tên snapshot trong lịch sử giữ nguyên; ID liên kết được chuyển sang đích và từng thay đổi có dấu vết.</p>
          <label className="grid gap-1.5 text-sm font-medium">Lý do gộp (ít nhất 10 ký tự)
            <Textarea value={reason} required minLength={10} maxLength={2000} disabled={busy} onChange={event => setReason(event.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">Bằng chứng xác nhận cùng người (mã nhân viên, hồ sơ hoặc mã phiếu đối soát)
            <Textarea value={evidence} required minLength={10} maxLength={2000} disabled={busy} onChange={event => setEvidence(event.target.value)} />
          </label>
          <label className="flex cursor-pointer items-start gap-2 rounded-md border border-border bg-muted/30 p-3 text-xs leading-relaxed">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />
            Tôi đã đối soát cùng một người và đồng ý chuyển các liên kết trên sang {review.target.name} ({review.target.email}). Quyền nguồn không được cộng sang đích.
          </label>
        </>}
      </>}
      <div className="flex justify-end gap-2 border-t border-border pt-3">
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Đóng</Button>
        <Button type="submit" disabled={busy || !review?.previewId || !confirmed || reason.trim().length < 10 || evidence.trim().length < 10}>
          {busy ? 'Đang xử lý...' : 'Xác nhận gộp tài khoản'}
        </Button>
      </div>
    </form>
  </Modal>;
}

export function UserMergeHistoryModal({ user, onClose }: { user: any; onClose: () => void }) {
  const [history, setHistory] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api.getUserMergeHistory(user.id).then(result => { if (active) setHistory(result); }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [user.id]);
  return <Modal isOpen onClose={onClose} title={`Lịch sử gộp: ${user.name}`} maxWidth="850px">
    <div className="space-y-3 text-sm">
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {!history && !error && <p className="text-muted-foreground">Đang tải lịch sử...</p>}
      {history?.length === 0 && <p className="text-muted-foreground">Chưa có lần gộp nào.</p>}
      {history?.map(audit => <Card className="space-y-1.5 p-3.5 text-xs" key={audit.id}>
        <strong className="text-sm text-foreground">{audit.sourceSnapshot.name} ({audit.sourceUserId}) → {audit.targetSnapshot.name} ({audit.targetUserId})</strong>
        <p className="m-0 text-muted-foreground">Thời điểm: {new Date(audit.createdAt).toLocaleString('vi-VN')} · Người thực hiện: {audit.actorUserId}</p>
        <p className="m-0">Lý do: {audit.reason}</p>
        <p className="m-0">Bằng chứng: {audit.evidence}</p>
        <p className="m-0 text-muted-foreground">Email nguồn trước gộp: {audit.sourceSnapshot.email} · Mã thao tác: {audit.id}</p>
        <MergeAuditChanges auditId={audit.id} />
      </Card>)}
    </div>
  </Modal>;
}

function MergeAuditChanges({ auditId }: { auditId: string }) {
  const [changes, setChanges] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setBusy(true); setError('');
    try { setChanges((await api.getUserMergeAudit(auditId)).changes); }
    catch (failure: any) { setError(failure.message); }
    finally { setBusy(false); }
  };
  return <div className="pt-1">
    {!changes && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={load}>{busy ? 'Đang tải...' : 'Xem các liên kết đã chuyển'}</Button>}
    {error && <p role="alert" className="mt-1 text-destructive">{error}</p>}
    {changes && <details open className="mt-1"><summary className="cursor-pointer font-medium">{changes.length} liên kết</summary>
      <pre className="mt-1.5 max-h-[300px] overflow-auto whitespace-pre-wrap break-all rounded-md border border-border bg-muted/40 p-2.5 text-xs">{JSON.stringify(changes, null, 2)}</pre>
    </details>}
  </div>;
}
