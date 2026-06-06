import { useCallback, useEffect, useRef, useState } from "react";

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): readonly [T, (value: T | ((current: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(initialValue);
  const [isHydrated, setIsHydrated] = useState(false);
  const initialValueRef = useRef(initialValue);

  useEffect(() => {
    let isActive = true;
    queueMicrotask(() => {
      if (!isActive) {
        return;
      }

      try {
        const storedValue = window.localStorage.getItem(key);
        if (storedValue !== null) {
          setValue(JSON.parse(storedValue) as T);
        }
      } catch {
        setValue(initialValueRef.current);
      } finally {
        setIsHydrated(true);
      }
    });

    return (): void => {
      isActive = false;
    };
  }, [key]);

  const updateValue = useCallback(
    (nextValue: T | ((current: T) => T)): void => {
      setValue((current) => {
        const resolvedValue =
          typeof nextValue === "function"
            ? (nextValue as (current: T) => T)(current)
            : nextValue;
        window.localStorage.setItem(key, JSON.stringify(resolvedValue));
        return resolvedValue;
      });
    },
    [key],
  );

  return [value, updateValue, isHydrated] as const;
}
