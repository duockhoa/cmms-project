import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Button, ActivityIndicator } from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';

export default function ScannerScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const locked = useRef(false);
  const router = useRouter();

  const requestPermission = useCallback(async () => {
    const permission = await Camera.requestCameraPermissionsAsync().catch(() => null);
    setHasPermission(permission?.granted === true);
  }, []);
  useEffect(() => { void requestPermission(); }, [requestPermission]);
  useFocusEffect(useCallback(() => {
    locked.current = false;
    setScanned(false);
  }, []));

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    const identifier = data.split('$', 1)[0].trim();
    if (locked.current || !identifier) return;
    locked.current = true;
    setScanned(true);
    router.push({ pathname: '/equipment/[id]', params: { id: identifier } });
  };

  if (hasPermission === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={{ marginTop: 16 }}>Đang yêu cầu quyền truy cập Camera...</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>App cần quyền truy cập Camera để quét mã QR thiết bị.</Text>
        <Button title="Cho phép Camera" onPress={requestPermission} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{
          barcodeTypes: ['qr', 'code128', 'code39', 'ean13', 'ean8', 'upc_e'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
      />
      <View style={styles.overlay}>
        <View style={styles.scanFrame} />
        <Text style={styles.hintText}>Di chuyển Camera quét mã QR thiết bị</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginBottom: 20,
    textAlign: 'center',
    color: '#334155',
    fontSize: 16,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: '#3b82f6',
    backgroundColor: 'transparent',
    borderRadius: 16,
  },
  hintText: {
    color: '#fff',
    marginTop: 20,
    fontSize: 16,
    fontWeight: '600',
  }
});
