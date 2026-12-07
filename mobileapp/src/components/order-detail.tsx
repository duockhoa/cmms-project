import { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { isAxiosError } from 'axios';
import { api } from '../services/api';

type OrderDetails = { title: string; description?: string; status: string; version: number; handlingRoute?: string; equipment?: { name: string } };

export function OrderDetail({ id, kind }: { id: string; kind: 'repair' | 'maintenance' }) {
  const [data, setData] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [workDone, setWorkDone] = useState('');
  const maintenance = kind === 'maintenance';
  const loadOrder = maintenance ? api.getMaintenanceOrderDetails : api.getWorkOrderDetails;
  const needsHandover = !maintenance && data?.handlingRoute === 'TECHNICAL_MAINTENANCE_SUPPORT';

  useEffect(() => {
    let active = true;
    void loadOrder(id)
      .then(order => { if (active) setData(order); })
      .catch(() => { if (active) setData(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, loadOrder]);

  const handleAction = (action: 'start' | 'complete', confirmMessage: string) => {
    if (!data || actionLoading) return;
    const note = workDone.trim();
    if (action === 'complete' && !note) {
      Alert.alert('Thiếu nội dung', 'Vui lòng nhập công việc đã thực hiện.');
      return;
    }
    Alert.alert('Xác nhận', confirmMessage, [
      { text: 'Hủy', style: 'cancel' },
      { 
        text: 'Đồng ý', 
        onPress: async () => {
          try {
            setActionLoading(true);
            if (action === 'start') {
              const start = maintenance ? api.startMaintenanceOrder : api.startWorkOrder;
              await start(id, data.version);
            } else {
              const complete = maintenance ? api.completeMaintenanceOrder
                : needsHandover ? api.submitWorkOrderHandover : api.completeWorkOrder;
              await complete(id, { expectedVersion: data.version, workDone: note });
              setWorkDone('');
            }
            setData(await loadOrder(id).catch(() => null));
            Alert.alert('Thành công', 'Đã cập nhật tiến độ công việc.');
          } catch (error) {
            if (isAxiosError(error) && error.response?.status === 409) {
              const latest = await loadOrder(id).catch(() => null);
              if (latest) setData(latest);
            }
            const message = isAxiosError(error) ? error.response?.data?.message : undefined;
            Alert.alert('Lỗi', Array.isArray(message) ? message.join('\n') : message || 'Không thể thực hiện thao tác.');
          } finally {
            setActionLoading(false);
          }
        }
      }
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.center}>
        <Text>{maintenance ? 'Không tải được phiếu bảo trì.' : 'Không tải được phiếu sửa chữa.'}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.headerCard}>
        <Text style={styles.title}>{data.title}</Text>
        <Text style={styles.subtitle}>Thiết bị: {data.equipment?.name}</Text>
        <Text style={styles.subtitle}>Trạng thái hiện tại: {data.status}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Mô tả công việc</Text>
        <Text style={styles.description}>{data.description || 'Không có mô tả chi tiết.'}</Text>
      </View>

      <View style={styles.actionsContainer}>
        {data.status === 'ASSIGNED' && (
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#2563eb' }]}
            onPress={() => handleAction('start', 'Bạn đã đến hiện trường và bắt đầu xử lý?')}
            disabled={actionLoading}
          >
            <Text style={styles.actionButtonText}>Bắt đầu công việc</Text>
          </TouchableOpacity>
        )}

        {data.status === 'IN_PROGRESS' && (
          <>
            <Text style={styles.sectionTitle}>Công việc đã thực hiện</Text>
            <TextInput
              accessibilityLabel="Công việc đã thực hiện"
              style={styles.notes}
              value={workDone}
              onChangeText={setWorkDone}
              multiline
              editable={!actionLoading}
            />
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#047857' }]}
              onPress={() => handleAction('complete', 'Bạn xác nhận đã hoàn tất công việc này?')}
              disabled={actionLoading}
            >
              <Text style={styles.actionButtonText}>{needsHandover ? 'Gửi bàn giao' : 'Báo cáo hoàn tất'}</Text>
            </TouchableOpacity>
          </>
        )}

        {data.status === 'COMPLETED' && (
          <View style={styles.completedBox}>
            <Text style={styles.completedText}>Công việc này đã hoàn thành</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    padding: 16,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 4,
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#334155',
    marginBottom: 12,
  },
  description: {
    color: '#475569',
    lineHeight: 22,
  },
  actionsContainer: {
    marginBottom: 40,
  },
  notes: {
    minHeight: 96,
    padding: 12,
    marginBottom: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#fff',
    color: '#0f172a',
    textAlignVertical: 'top',
  },
  actionButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  completedBox: {
    backgroundColor: '#dcfce7',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  completedText: {
    color: '#16a34a',
    fontWeight: 'bold',
  }
});
