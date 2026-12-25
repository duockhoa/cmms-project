import React, { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useToast } from '../components/common/Toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

import {
  extractAndSaveTokensFromUrl,
  getAccessToken,
  markCookieSession,
  saveAuthTokens,
  getSessionError,
  isLocallyLoggedOut,
} from '../utils/authStorage';
import {
  API_HOST,
  api,
  invalidateMeCache,
  restoreBrowserSession,
  setupSilentRefresh,
  withAuthSessionLock,
} from '../services/api';
import { invalidatePermissionsCache } from '../hooks/usePermissions';

const HRM_API_URL = import.meta.env.VITE_HRM_ROOT_URL || 'https://hrmserver.dkpharma.io.vn';

function performRedirect(targetUrl: string, token?: string | null) {
  let destination: URL;
  try {
    destination = new URL(targetUrl, window.location.origin);
  } catch {
    window.location.href = '/';
    return;
  }
  if (destination.origin !== window.location.origin) {
    window.location.href = '/';
    return;
  }
  if (token && destination.pathname === '/api/v1/mcp/oauth/callback') {
    destination.searchParams.set('token', token);
    window.location.href = destination.href;
    return;
  }
  window.location.href = destination.href;
}

export function LoginPage() {
  const toast = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const submitting = useRef(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('logout') === 'unconfirmed') {
      setErrorMessage('Đã xóa thông tin đăng nhập trên trình duyệt. Chưa xác nhận được việc kết thúc phiên tại máy chủ QLTB.');
      return;
    }
    extractAndSaveTokensFromUrl();
    if (isLocallyLoggedOut()) {
      const hrm = new URLSearchParams(window.location.search).get('hrm');
      if (hrm === 'pending') setErrorMessage('Đã kết thúc phiên QLTB. Việc thu hồi phiên HRM riêng của ứng dụng đang được thử lại.');
      if (hrm === 'unknown') setErrorMessage('Đã kết thúc phiên QLTB. Chưa xác nhận được trạng thái thu hồi phiên HRM.');
      return;
    }
    if (getSessionError()) setErrorMessage('Các phiên đăng nhập đang mâu thuẫn. Vui lòng đăng nhập lại để xác nhận đúng tài khoản.');
    const token = getAccessToken();
    if (token) {
      invalidateMeCache();
      invalidatePermissionsCache(true);
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get('redirect') || '/';
      setIsLoading(true);
      api
        .getMe()
        .then(() => performRedirect(redirectTo, getAccessToken()))
        .catch(() => {
          setErrorMessage('Chưa xác minh được phiên đăng nhập. Vui lòng đăng nhập lại.');
        })
        .finally(() => setIsLoading(false));
      return;
    }

    if (!getSessionError()) {
      setIsLoading(true);
      restoreBrowserSession()
        .then((newToken) => {
          setIsLoading(false);
          if (newToken) {
            invalidateMeCache();
            invalidatePermissionsCache(true);
            setupSilentRefresh();
            const params = new URLSearchParams(window.location.search);
            const redirectTo = params.get('redirect') || '/';
            performRedirect(redirectTo, newToken);
          }
        })
        .catch(() => {
          setIsLoading(false);
        });
    }
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    setErrorMessage('');

    if (!username.trim() || !password.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập đầy đủ Username và Password.');
      return;
    }

    try {
      submitting.current = true;
      setIsLoading(true);

      await withAuthSessionLock(async () => {
        const response = await fetch(`${API_HOST}/api/v1/auth/login`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Auth-Operation': crypto.randomUUID() },
          body: JSON.stringify({ username, password }),
        });

        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.message || 'Sai tên đăng nhập hoặc mật khẩu.');
        }

        const data = await response.json();
        const accessToken = data.accessToken || data.access_token || data.token;

        if (!accessToken) {
          throw new Error('Không nhận được mã xác thực từ máy chủ.');
        }

        saveAuthTokens(accessToken, null, data.hrmId);
        markCookieSession(data.hrmId);
        setupSilentRefresh();
        invalidateMeCache();
        invalidatePermissionsCache(true);

        toast.success('Thành công', 'Đăng nhập thành công!');

        const params = new URLSearchParams(window.location.search);
        const redirectTo = params.get('redirect') || '/';
        performRedirect(redirectTo, accessToken);
      });
    } catch (error: any) {
      const msg = error.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.';
      setErrorMessage(msg);
      toast.error('Đăng nhập thất bại', msg);
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 overflow-y-auto">
      <Card className="w-full max-w-[400px] shadow-xl border-border">
        <CardHeader className="items-center text-center space-y-2 pb-4">
          <img src="/dkpharmalogo.png" alt="DKPharma Logo" className="h-12 w-auto object-contain mb-1" />
          <CardTitle className="text-lg font-bold tracking-tight uppercase">Đăng nhập hệ thống</CardTitle>
          <CardDescription>Hệ thống Quản lý Thiết bị & Bảo trì CMMS</CardDescription>
        </CardHeader>

        <CardContent>
          {errorMessage && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
              {errorMessage}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="username">Tài khoản</Label>
              <Input
                id="username"
                type="text"
                placeholder="Nhập username..."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                disabled={isLoading}
                required
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Mật khẩu</Label>
                <a
                  href={`${HRM_API_URL}/forgot-password`}
                  className="text-xs font-medium text-blue-600 hover:underline no-underline"
                >
                  Quên mật khẩu?
                </a>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Nhập mật khẩu..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={isLoading}
                  required
                  className="h-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer border-0 bg-transparent p-1 flex items-center justify-center"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-10 font-bold"
              disabled={isLoading || !username || !password}
            >
              {isLoading && <Loader2 size={16} className="animate-spin" />}
              Đăng nhập
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex flex-col gap-2 border-t border-border pt-4 text-center">
          <p className="text-xs text-muted-foreground m-0">
            Chưa có tài khoản?{' '}
            <a href={`${HRM_API_URL}/register`} className="font-semibold text-blue-600 hover:underline no-underline">
              Đăng ký tại HRM
            </a>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
