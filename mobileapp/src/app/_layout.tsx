import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { View, ActivityIndicator } from 'react-native';

export default function RootLayout() {
  const segments = useSegments();
  const router = useRouter();
  const group = segments[0];
  const [auth, setAuth] = useState<{ group: string | undefined; authenticated: boolean }>();

  useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync('userToken')
      .catch(() => null)
      .then(token => { if (active) setAuth({ group, authenticated: Boolean(token) }); });
    return () => { active = false; };
  }, [group]);

  useEffect(() => {
    if (!auth || auth.group !== group) return;

    const inAuthGroup = group === '(auth)';

    if (!auth.authenticated && !inAuthGroup) {
      // Bắt buộc đăng nhập
      router.replace('/(auth)/login');
    } else if (auth.authenticated && inAuthGroup) {
      // Đã đăng nhập thì vào trang chủ
      router.replace('/(tabs)/home');
    }
  }, [auth, group, router]);

  if (!auth) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
      <Stack.Screen name="equipment/[id]" options={{ headerShown: true, presentation: 'modal', title: 'Chi tiết thiết bị' }} />
      <Stack.Screen name="work-order/[id]" options={{ headerShown: true, presentation: 'card', title: 'Phiếu sửa chữa' }} />
      <Stack.Screen name="maintenance-order/[id]" options={{ headerShown: true, presentation: 'card', title: 'Phiếu bảo trì' }} />
    </Stack>
  );
}
