import React from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export const WorkOrderAcceptanceModals: React.FC<any> = ({
  actionLoading,
  cleanlinessResult,
  gmpImpactAssessment,
  handleQaRejectSubmit,
  handleQaVerifySubmit,
  handleRejectHandoverSubmit,
  handleWorkshopAcceptSubmit,
  isQaAcceptOpen,
  isQaRejectOpen,
  isRejectHandoverOpen,
  isWorkshopAcceptOpen,
  lineClearanceResult,
  qaComment,
  qaRejectReason,
  rejectHandoverReason,
  setCleanlinessResult,
  setGmpImpactAssessment,
  setIsQaAcceptOpen,
  setIsQaRejectOpen,
  setIsRejectHandoverOpen,
  setIsWorkshopAcceptOpen,
  setLineClearanceResult,
  setQaComment,
  setQaRejectReason,
  setRejectHandoverReason,
  setTestRunResult,
  setWorkshopComment,
  testRunResult,
  workshopComment,
}) => (
  <>
    {/* Từ chối nhận bàn giao */}
    {isRejectHandoverOpen && (
      <Modal
        isOpen={isRejectHandoverOpen}
        onClose={() => setIsRejectHandoverOpen(false)}
        title="Yêu cầu xử lý lại"
        maxWidth="480px"
      >
        <form onSubmit={handleRejectHandoverSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Lý do yêu cầu xử lý lại <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              required
              placeholder="Nhập lý do cần khắc phục lại..."
              value={rejectHandoverReason}
              onChange={(e) => setRejectHandoverReason(e.target.value)}
            />
          </div>

          <div className="modal-footer pt-2">
            <Button type="button" variant="outline" onClick={() => setIsRejectHandoverOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="destructive" disabled={actionLoading}>
              {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
            </Button>
          </div>
        </form>
      </Modal>
    )}

    {/* Nghiệm thu Phân xưởng */}
    {isWorkshopAcceptOpen && (
      <Modal
        isOpen={isWorkshopAcceptOpen}
        onClose={() => setIsWorkshopAcceptOpen(false)}
        title="Nghiệm thu bàn giao (Xưởng)"
        maxWidth="520px"
      >
        <form onSubmit={handleWorkshopAcceptSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Tình trạng chạy thử & vận hành <span className="text-destructive">*</span></Label>
            <select
              className="form-select"
              value={testRunResult}
              onChange={(e) => setTestRunResult(e.target.value)}
            >
              <option value="Đạt yêu cầu vận hành, máy hoạt động ổn định, đủ thông số kỹ thuật">
                Đạt yêu cầu, vận hành ổn định
              </option>
              <option value="Đạt mức cơ bản, cần tiếp tục theo dõi thêm trong ca sản xuất">
                Đạt cơ bản, cần theo dõi thêm
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Vệ sinh 5S khu vực máy <span className="text-destructive">*</span></Label>
            <select
              className="form-select"
              value={cleanlinessResult}
              onChange={(e) => setCleanlinessResult(e.target.value)}
            >
              <option value="Đạt tiêu chuẩn vệ sinh 5S / xưởng sạch sẽ, không rơi vãi đồ nghề">
                Đạt tiêu chuẩn vệ sinh 5S
              </option>
              <option value="Đã vệ sinh sơ bộ, đang tiếp tục lau dọn khử trùng">
                Đã vệ sinh sơ bộ, đang khử trùng
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Nhận xét của Phân xưởng <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              required
              placeholder="Nhập nhận xét nghiệm thu..."
              value={workshopComment}
              onChange={(e) => setWorkshopComment(e.target.value)}
            />
          </div>

          <div className="modal-footer pt-2">
            <Button type="button" variant="outline" onClick={() => setIsWorkshopAcceptOpen(false)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setIsWorkshopAcceptOpen(false);
                setIsRejectHandoverOpen(true);
              }}
            >
              Làm lại
            </Button>
            <Button
              type="submit"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={actionLoading}
            >
              {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
            </Button>
          </div>
        </form>
      </Modal>
    )}

    {/* QA Thẩm định & Nghiệm thu */}
    {isQaAcceptOpen && (
      <Modal
        isOpen={isQaAcceptOpen}
        onClose={() => setIsQaAcceptOpen(false)}
        title="Nghiệm thu GMP (QA)"
        maxWidth="520px"
      >
        <form onSubmit={handleQaVerifySubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Đánh giá tác động GMP <span className="text-destructive">*</span></Label>
            <select
              className="form-select"
              value={gmpImpactAssessment}
              onChange={(e) => setGmpImpactAssessment(e.target.value)}
            >
              <option value="Không ảnh hưởng đến chất lượng sản phẩm / Đạt tiêu chuẩn GMP">
                Đạt chuẩn GMP, không ảnh hưởng SP
              </option>
              <option value="Ảnh hưởng thấp, đã lấy mẫu kiểm nghiệm theo dõi lô tiếp theo">
                Ảnh hưởng thấp, theo dõi lô kế tiếp
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Giải phóng chuyền (Line Clearance) <span className="text-destructive">*</span></Label>
            <select
              className="form-select"
              value={lineClearanceResult}
              onChange={(e) => setLineClearanceResult(e.target.value)}
            >
              <option value="Đồng ý giải phóng chuyền, cho phép đưa thiết bị vào sản xuất trở lại">
                Đồng ý giải phóng chuyền sản xuất
              </option>
              <option value="Cho phép vận hành thử nghiệm có giám sát QA">
                Vận hành thử có giám sát QA
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Kết luận của QA <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              required
              placeholder="Nhập kết luận thẩm định QA..."
              value={qaComment}
              onChange={(e) => setQaComment(e.target.value)}
            />
          </div>

          <div className="modal-footer pt-2">
            <Button type="button" variant="outline" onClick={() => setIsQaAcceptOpen(false)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setIsQaAcceptOpen(false);
                setIsQaRejectOpen(true);
              }}
            >
              Làm lại
            </Button>
            <Button
              type="submit"
              className="bg-violet-600 text-white hover:bg-violet-700"
              disabled={actionLoading}
            >
              {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
            </Button>
          </div>
        </form>
      </Modal>
    )}

    {/* QA Yêu cầu xử lý lại */}
    {isQaRejectOpen && (
      <Modal
        isOpen={isQaRejectOpen}
        onClose={() => setIsQaRejectOpen(false)}
        title="QA yêu cầu xử lý lại"
        maxWidth="480px"
      >
        <form onSubmit={handleQaRejectSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Lý do yêu cầu xử lý lại <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              required
              placeholder="Nhập lý do cần khắc phục..."
              value={qaRejectReason}
              onChange={(e) => setQaRejectReason(e.target.value)}
            />
          </div>

          <div className="modal-footer pt-2">
            <Button type="button" variant="outline" onClick={() => setIsQaRejectOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="destructive" disabled={actionLoading}>
              {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
            </Button>
          </div>
        </form>
      </Modal>
    )}
  </>
);
