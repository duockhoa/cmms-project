import React from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '../../common/Modal';

export const WorkOrderAcceptanceModals: React.FC<any> = ({
  actionLoading, cleanlinessResult, gmpImpactAssessment, handleQaRejectSubmit,
  handleQaVerifySubmit, handleRejectHandoverSubmit, handleWorkshopAcceptSubmit,
  isQaAcceptOpen, isQaRejectOpen, isRejectHandoverOpen, isWorkshopAcceptOpen,
  lineClearanceResult, qaComment, qaRejectReason, rejectHandoverReason,
  setCleanlinessResult, setGmpImpactAssessment, setIsQaAcceptOpen,
  setIsQaRejectOpen, setIsRejectHandoverOpen, setIsWorkshopAcceptOpen,
  setLineClearanceResult, setQaComment, setQaRejectReason,
  setRejectHandoverReason, setTestRunResult, setWorkshopComment,
  testRunResult, workshopComment,
}) => (
  <>
    {/* 7. Modal Từ chối nhận bàn giao */}
    {isRejectHandoverOpen && (
      <Modal isOpen={isRejectHandoverOpen} onClose={() => setIsRejectHandoverOpen(false)} title="Yêu cầu xử lý lại" maxWidth="480px">
        <form onSubmit={handleRejectHandoverSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Lý do yêu cầu xử lý lại *</label>
            <textarea
              className="form-input"
              rows={3}
              required
              placeholder="Nhập lý do cần khắc phục lại..."
              value={rejectHandoverReason}
              onChange={(e) => setRejectHandoverReason(e.target.value)}
            />
          </div>

          <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setIsRejectHandoverOpen(false)}>
              Hủy
            </button>
            <button type="submit" className="btn btn-danger" disabled={actionLoading}>
              {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
            </button>
          </div>
        </form>
      </Modal>
    )}

    {/* 8. Modal Nghiệm thu Phân xưởng */}
    {isWorkshopAcceptOpen && (
      <Modal isOpen={isWorkshopAcceptOpen} onClose={() => setIsWorkshopAcceptOpen(false)} title="Nghiệm thu bàn giao (Xưởng)" maxWidth="520px">
        <form onSubmit={handleWorkshopAcceptSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Tình trạng chạy thử & vận hành *</label>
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

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Vệ sinh 5S khu vực máy *</label>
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

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Nhận xét của Phân xưởng *</label>
            <textarea
              className="form-input"
              rows={3}
              required
              placeholder="Nhập nhận xét nghiệm thu..."
              value={workshopComment}
              onChange={(e) => setWorkshopComment(e.target.value)}
            />
          </div>

          <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setIsWorkshopAcceptOpen(false)}>
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setIsWorkshopAcceptOpen(false);
                setIsRejectHandoverOpen(true);
              }}
            >
              Làm lại
            </button>
            <button type="submit" className="btn btn-success" disabled={actionLoading}>
              {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
            </button>
          </div>
        </form>
      </Modal>
    )}

    {/* 9. Modal QA Thẩm định & Nghiệm thu */}
    {isQaAcceptOpen && (
      <Modal isOpen={isQaAcceptOpen} onClose={() => setIsQaAcceptOpen(false)} title="Nghiệm thu GMP (QA)" maxWidth="520px">
        <form onSubmit={handleQaVerifySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Đánh giá tác động GMP *</label>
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

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Giải phóng chuyền (Line Clearance) *</label>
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

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Kết luận của QA *</label>
            <textarea
              className="form-input"
              rows={3}
              required
              placeholder="Nhập kết luận thẩm định QA..."
              value={qaComment}
              onChange={(e) => setQaComment(e.target.value)}
            />
          </div>

          <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setIsQaAcceptOpen(false)}>
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setIsQaAcceptOpen(false);
                setIsQaRejectOpen(true);
              }}
            >
              Làm lại
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
              disabled={actionLoading}
            >
              {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
            </button>
          </div>
        </form>
      </Modal>
    )}

    {/* 10. Modal QA Yêu cầu xử lý lại */}
    {isQaRejectOpen && (
      <Modal isOpen={isQaRejectOpen} onClose={() => setIsQaRejectOpen(false)} title="QA yêu cầu xử lý lại" maxWidth="480px">
        <form onSubmit={handleQaRejectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Lý do yêu cầu xử lý lại *</label>
            <textarea
              className="form-input"
              rows={3}
              required
              placeholder="Nhập lý do cần khắc phục..."
              value={qaRejectReason}
              onChange={(e) => setQaRejectReason(e.target.value)}
            />
          </div>

          <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setIsQaRejectOpen(false)}>
              Hủy
            </button>
            <button type="submit" className="btn btn-danger" disabled={actionLoading}>
              {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
            </button>
          </div>
        </form>
      </Modal>
    )}
  </>
);
