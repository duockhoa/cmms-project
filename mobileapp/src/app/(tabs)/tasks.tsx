import { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '../../services/api';

export default function TasksScreen() {
  const [activeTab, setActiveTab] = useState<'REPAIR' | 'MAINTENANCE'>('REPAIR');
  const [result, setResult] = useState<{ tab: 'REPAIR' | 'MAINTENANCE'; tasks: any[]; failed?: boolean }>();
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);
  const router = useRouter();

  const fetchTasks = useCallback(async () => {
    const request = ++requestId.current;
    try {
      setLoading(true);
      const res = activeTab === 'MAINTENANCE'
        ? await api.getMaintenanceOrders()
        : await api.getWorkOrders();
      if (request === requestId.current) {
        setResult({ tab: activeTab, tasks: Array.isArray(res) ? res : (res?.data || []) });
      }
    } catch {
      if (request === requestId.current) setResult({ tab: activeTab, tasks: [], failed: true });
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [activeTab]);

  useFocusEffect(useCallback(() => {
    void fetchTasks();
    return () => { requestId.current++; };
  }, [fetchTasks]));

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return { bg: '#fef9c3', text: '#ca8a04' }; // yellow
      case 'IN_PROGRESS': return { bg: '#dbeafe', text: '#2563eb' }; // blue
      case 'COMPLETED': return { bg: '#dcfce7', text: '#16a34a' }; // green
      default: return { bg: '#f1f5f9', text: '#64748b' };
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    const colors = getStatusColor(item.status);
    return (
      <TouchableOpacity 
        style={styles.card}
        onPress={() => router.push(activeTab === 'MAINTENANCE'
          ? { pathname: '/maintenance-order/[id]', params: { id: item.id } }
          : { pathname: '/work-order/[id]', params: { id: item.id } })}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.title}>{item.title}</Text>
          <View style={[styles.statusBadge, { backgroundColor: colors.bg }]}>
            <Text style={[styles.statusText, { color: colors.text }]}>
              {item.status}
            </Text>
          </View>
        </View>
        <Text style={styles.details}>Thiết bị: {item.equipment?.name || '---'}</Text>
        <Text style={styles.details}>Mức độ: {item.priority}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={{ flexDirection: 'row', padding: 12, gap: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }}>
        <TouchableOpacity
          style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: activeTab === 'REPAIR' ? '#2563eb' : '#f1f5f9' }}
          onPress={() => setActiveTab('REPAIR')}
        >
          <Text style={{ fontWeight: '600', color: activeTab === 'REPAIR' ? '#fff' : '#475569' }}>Phiếu sửa chữa</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: activeTab === 'MAINTENANCE' ? '#0d9488' : '#f1f5f9' }}
          onPress={() => setActiveTab('MAINTENANCE')}
        >
          <Text style={{ fontWeight: '600', color: activeTab === 'MAINTENANCE' ? '#fff' : '#475569' }}>Phiếu bảo trì</Text>
        </TouchableOpacity>
      </View>
      {result?.tab !== activeTab ? (
        <ActivityIndicator style={{ marginTop: 20 }} size="large" color="#2563eb" />
      ) : (
        <FlatList 
          data={result.tasks}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {result.failed ? 'Không tải được danh sách. Kéo xuống để thử lại.'
                : activeTab === 'MAINTENANCE' ? 'Không có phiếu bảo trì nào được giao.' : 'Không có phiếu sửa chữa nào được giao.'}
            </Text>
          }
          refreshing={loading}
          onRefresh={fetchTasks}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#334155',
    marginRight: 8,
  },
  details: {
    color: '#64748b',
    fontSize: 13,
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748b',
    marginTop: 20,
  }
});
