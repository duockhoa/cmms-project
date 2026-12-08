import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NotificationDropdown } from '../src/components/layout/NotificationDropdown';
import { SocketProvider, useSocket } from '../src/context/SocketContext';
import * as auth from '../src/utils/authStorage';

const user = { id: 'realtime-test-user', role: 'USER' };
auth.clearAuthTokens();
auth.saveAuthTokens(`e30.${btoa(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }))}.test`);

function Fixture() {
  const { isConnected } = useSocket();
  return <>
    <output id="socket-state">{isConnected ? 'connected' : 'disconnected'}</output>
    <NotificationDropdown currentUser={user} />
  </>;
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><SocketProvider><Fixture /></SocketProvider></MemoryRouter>
  </QueryClientProvider>,
);

async function waitFor(check: () => boolean, message: string) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (check()) return;
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  throw new Error(message);
}

async function publish(mode: string) {
  const response = await fetch(`/tests/notifications/${mode}`, { method: 'POST' });
  if (!response.ok) throw new Error(`Fixture could not publish ${mode}`);
}

const connected = () => document.getElementById('socket-state')?.textContent === 'connected';
const unread = () => document.querySelector('button[title="Thông báo"]')?.textContent;

async function run() {
  await waitFor(connected, 'Browser did not fall back to the available polling transport');
  await publish('online');
  await waitFor(() => unread() === '1', 'Live notice did not update the unread badge');

  await publish('disconnect');
  await waitFor(() => !connected(), 'Browser did not observe the server disconnect');
  await waitFor(() => connected() && unread() === '2', 'Browser did not reconnect and catch up on the missed notice');

  await publish('online');
  await waitFor(() => unread() === '3', 'Realtime notices stopped after the reconnect');
  return { passed: true, checks: ['transport fallback', 'live update', 'server disconnect recovery', 'catch-up', 'live update after reconnect'] };
}

(window as any).notificationsBrowserResult = run().catch(error => ({ passed: false, error: error.message }));
