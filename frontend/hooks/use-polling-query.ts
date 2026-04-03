"use client";

import { useEffect, useEffectEvent, useState } from "react";

export function usePollingQuery<T>(query: () => Promise<T>, fallback: T, interval = 15000) {
  const [data, setData] = useState<T>(fallback);
  const [isLoading, setIsLoading] = useState(true);
  const executeQuery = useEffectEvent(async () => {
    try {
      const next = await query();
      setData(next);
    } finally {
      setIsLoading(false);
    }
  });

  useEffect(() => {
    void executeQuery();
    const timer = window.setInterval(() => void executeQuery(), interval);

    return () => {
      window.clearInterval(timer);
    };
  }, [executeQuery, interval]);

  return {
    data,
    isLoading
  };
}
