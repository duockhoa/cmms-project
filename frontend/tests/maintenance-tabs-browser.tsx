import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MaintenancePage } from '../src/pages/MaintenancePage';
import { MaintenanceOrderDetailView } from '../src/components/maintenance-orders/MaintenanceOrderDetailView';
import { ToastProvider } from '../src/components/common/Toast';
import * as auth from '../src/utils/authStorage';
import '../src/index.css';

const order = {
  id: 'fixture-order', orderCode: 'MO-FIXTURE', title: 'Phiếu bảo trì thử nghiệm', description: 'Mô tả thử nghiệm',
  status: 'PENDING', priority: 'MEDIUM', maintenanceType: 'PREVENTIVE',
  equipment: { code: 'EQ-FIXTURE', name: 'Thiết bị thử nghiệm' },
  items: [], executionLogs: [], checklistExecutions: [], workSessions: [], workflowHistory: [],
};
window.fetch = async input => {
  const pathname = new URL(String(input), window.location.href).pathname;
  if (pathname.endsWith('/auth/me')) {
    return Response.json({ authenticated: true, user: { id: 'fixture-user', role: 'USER' }, permissions: [] });
  }
  if (pathname.endsWith('/maintenance-orders/fixture-order')) return Response.json(order);
  if (pathname.endsWith('/sessions/active')) return Response.json(null);
  return Response.json([]);
};

auth.clearAuthTokens();
const token = `e30.${btoa(JSON.stringify({ sub: 'fixture-user', exp: Math.floor(Date.now() / 1000) + 3600 }))}.test`;
auth.saveAuthTokens(token);
auth.markSessionVerified(token);
createRoot(document.getElementById('root')!).render(
  <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <ToastProvider>
      <section id="maintenance-schedule"><MaintenancePage /></section>
      <section id="maintenance-order">
        <MaintenanceOrderDetailView orderId={order.id} technicians={[]} onBack={() => {}} onRefreshList={() => {}} />
      </section>
    </ToastProvider>
  </MemoryRouter>,
);

async function waitFor(condition: () => boolean, description: string) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  throw new Error(description);
}

async function checkTab(sectionId: string, label: string, content: string) {
  const section = document.getElementById(sectionId)!;
  const findTab = () => Array.from(section.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    .find(tab => tab.textContent?.includes(label));
  await waitFor(() => Boolean(findTab()), `Missing tab: ${label}`);
  const tab = findTab()!;
  tab.click();
  await waitFor(() => tab.getAttribute('aria-selected') === 'true' && Boolean(section.textContent?.includes(content)), `Missing tab content: ${label}`);
}

async function run() {
  await waitFor(() => Boolean(document.querySelector('#maintenance-order [role="tab"]')), 'Order did not load');
  await checkTab('maintenance-schedule', 'Lịch sử thực hiện', 'Tổng chi phí bảo trì');
  await checkTab('maintenance-schedule', 'Lịch bảo trì trong tháng', 'Tổng việc tháng');
  await checkTab('maintenance-order', 'Checklist', 'Chưa có phiếu kiểm tra Checklist');
  await checkTab('maintenance-order', 'Nhật ký', 'Chưa có nhật ký thực hiện');
  await checkTab('maintenance-order', 'Ca làm việc', 'Chưa có phiên làm việc');
  await checkTab('maintenance-order', 'Vật tư', 'Chưa có vật tư sử dụng');
  await checkTab('maintenance-order', 'Lịch sử GMP', 'Chưa có lịch sử GMP');
  await checkTab('maintenance-order', 'Thông tin chung', order.description);
  return { passed: true, width: window.innerWidth, scheduleTabs: 2, orderTabs: 6 };
}

(window as any).maintenanceTabsResult = run().catch(error => ({ passed: false, error: error.message }));
