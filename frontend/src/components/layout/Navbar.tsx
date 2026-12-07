import React from 'react';
import { Menu, Sun, Moon } from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';
import { HeaderSearch } from './HeaderSearch';
import { NotificationDropdown } from './NotificationDropdown';
import { UserCard } from './UserCard';
import { Button } from '@/components/ui/button';

interface NavbarProps {
  theme: string;
  setTheme: (theme: string) => void;
  toggleSidebar: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ theme, setTheme, toggleSidebar }) => {
  const { user: currentUser } = usePermissions();

  return (
    <header className="top-navbar fixed inset-x-0 top-0 z-50 flex h-[60px] items-center justify-between border-b border-border bg-card/95 backdrop-blur-md px-3 sm:px-5">
      <div className="flex items-center gap-2.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          title="Thu gọn / Mở rộng Menu"
          className="h-9 w-9"
        >
          <Menu size={19} />
        </Button>

        <div className="flex items-center gap-3">
          <img
            src="/dkpharmalogo.png"
            alt="Logo"
            className="h-8 sm:h-9 w-auto object-contain block"
          />

          <div className="hidden md:block h-5 w-px bg-border" />

          <h1 className="hidden md:block text-[15.5px] font-bold tracking-wide text-foreground uppercase whitespace-nowrap m-0">
            QUẢN LÝ THIẾT BỊ
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="hidden sm:block">
          <HeaderSearch />
        </div>

        <NotificationDropdown currentUser={currentUser} />

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title="Chuyển chế độ Sáng / Tối"
          className="h-9 w-9"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </Button>

        <UserCard user={currentUser} />
      </div>
    </header>
  );
};
