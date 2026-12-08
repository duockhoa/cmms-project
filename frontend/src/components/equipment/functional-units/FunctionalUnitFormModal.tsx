import React from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '../../ui/button';
import { FunctionalUnitCustomForm } from './FunctionalUnitCustomForm';
import { FunctionalUnitLibraryPicker } from './FunctionalUnitLibraryPicker';

export const FunctionalUnitFormModal: React.FC<any> = ({
  allCategories, editingUnit, equipmentCode, filteredLibrary, formData,
  handleDeselectAllLibrary, handleSelectAllFilteredLibrary, handleSubmit,
  handleToggleLibraryItem, isModalOpen, libCategory, libSearch, libraryList, modalMode,
  selectedLibItems, setFormData, setIsModalOpen, setLibCategory, setLibSearch,
  setModalMode, setSelectedLibItems, submitting, units,
}) => {
  if (!isModalOpen) return null;

  return (
    <Modal
      isOpen={isModalOpen}
      onClose={() => !submitting && setIsModalOpen(false)}
      title={editingUnit ? `Chỉnh sửa cụm: ${editingUnit.name}` : 'Thêm cụm chức năng cho thiết bị'}
      maxWidth="640px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {!editingUnit && (
          <div className="flex gap-1 rounded-lg border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => {
                setModalMode('LIBRARY');
                setSelectedLibItems([]);
              }}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 px-3 py-2 text-xs font-semibold transition-colors ${
                modalMode === 'LIBRARY'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <BookOpen size={14} /> 1. Từ thư viện ({libraryList.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setModalMode('CUSTOM');
                setSelectedLibItems([]);
                const nextIndex = (units.length + 1).toString().padStart(2, '0');
                setFormData({
                  name: '',
                  code: equipmentCode ? `${equipmentCode}-CU${nextIndex}` : `CU-${nextIndex}`,
                  description: '',
                  status: 'OPERATIONAL',
                  category: 'Cơ khí',
                });
              }}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 px-3 py-2 text-xs font-semibold transition-colors ${
                modalMode === 'CUSTOM'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sparkles size={14} /> 2. Tạo cụm mới độc lập
            </button>
          </div>
        )}

        <FunctionalUnitLibraryPicker
          allCategories={allCategories}
          editingUnit={editingUnit}
          equipmentCode={equipmentCode}
          filteredLibrary={filteredLibrary}
          formData={formData}
          handleDeselectAllLibrary={handleDeselectAllLibrary}
          handleSelectAllFilteredLibrary={handleSelectAllFilteredLibrary}
          handleToggleLibraryItem={handleToggleLibraryItem}
          libCategory={libCategory}
          libSearch={libSearch}
          modalMode={modalMode}
          selectedLibItems={selectedLibItems}
          setFormData={setFormData}
          setLibCategory={setLibCategory}
          setLibSearch={setLibSearch}
          units={units}
        />

        <FunctionalUnitCustomForm
          allCategories={allCategories}
          editingUnit={editingUnit}
          formData={formData}
          modalMode={modalMode}
          setFormData={setFormData}
        />

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" disabled={submitting} onClick={() => setIsModalOpen(false)}>
            Hủy
          </Button>
          <Button
            type="submit"
            disabled={
              submitting ||
              (modalMode === 'LIBRARY' && !editingUnit ? selectedLibItems.length === 0 : !formData.name.trim())
            }
          >
            {submitting
              ? 'Đang xử lý...'
              : editingUnit
                ? 'Lưu thay đổi'
                : modalMode === 'LIBRARY'
                  ? selectedLibItems.length === 0
                    ? 'Chọn cụm để gán'
                    : `Gán (${selectedLibItems.length}) cụm`
                  : 'Tạo & gán'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
