import { useEffect, useState } from 'react';

/**
 * Trì hoãn cập nhật giá trị (mặc định 350ms) để dùng cho Server-side Search,
 * giúp giảm spam request khi người dùng đang gõ liên tục.
 */
export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      window.clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}
