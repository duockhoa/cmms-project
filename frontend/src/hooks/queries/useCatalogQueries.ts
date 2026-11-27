import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';

export const QUERY_KEYS = {
  notifications: (userId?: string) => ['NOTIFICATION', userId] as const,
  equipmentLookup: () => ['EQUIPMENT', 'lookup'] as const,
  locations: () => ['LOCATION', 'all'] as const,
  users: () => ['USER', 'all'] as const,
};

export function useEquipmentLookupQuery(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.equipmentLookup(),
    queryFn: () => api.getEquipmentLookup(),
    enabled,
    staleTime: 2 * 60 * 1000,
  });
}

export function useLocationsQuery(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.locations(),
    queryFn: () => api.getLocations(),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUsersQuery(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.users(),
    queryFn: () => api.getUsers(),
    enabled,
    staleTime: 2 * 60 * 1000,
  });
}
