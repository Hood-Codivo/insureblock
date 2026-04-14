"use client";

import { useEffect, useEffectEvent, useState, type DependencyList } from "react";

export function usePollingQuery<T>(
  query: () => Promise<T>,
  fallback: T,
  interval = 15000,
  deps: DependencyList = []
) {
  const [data, setData] = useState<T>(fallback);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const executeQuery = useEffectEvent(async () => {
    setIsLoading(true);

    try {
      const next = await query();
      setData(next);
      setError(null);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError
          : new Error("Polling request failed.")
      );
    } finally {
      setIsLoading(false);
    }
  });

  useEffect(() => {
    setData(fallback);
    setError(null);
    setIsLoading(true);
    void executeQuery();
    const timer = window.setInterval(() => void executeQuery(), interval);

    return () => {
      window.clearInterval(timer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interval, ...deps]);

  return {
    data,
    isLoading,
    error,
    refetch: () => void executeQuery()
  };
}
