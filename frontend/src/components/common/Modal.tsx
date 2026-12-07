import React from 'react';
import { X } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, maxWidth }) => {
  const isDesktop = useMediaQuery('(min-width: 768px)');

  if (!isOpen) return null;

  if (isDesktop) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          style={maxWidth ? { maxWidth } : { maxWidth: '620px' }}
          className="p-0 gap-0 overflow-hidden"
          aria-describedby={undefined}
        >
          <DialogHeader className="px-5 py-4 border-b border-border pr-12">
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="modal-body max-h-[calc(90vh-64px)] overflow-y-auto px-5 py-4">
            {children}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader className="relative flex flex-row items-center justify-between px-4 pt-2 pb-3 border-b border-border">
          <DrawerTitle className="pr-8 text-[15.5px]">{title}</DrawerTitle>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer border-0 bg-transparent"
          >
            <X className="h-4 w-4" />
          </button>
        </DrawerHeader>
        <div
          data-vaul-no-drag
          className="modal-body overflow-y-auto px-4 pt-4 pb-6 max-h-[calc(92dvh-64px)]"
        >
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  );
};
