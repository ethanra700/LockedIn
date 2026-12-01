"use client";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/client-api";

export function useApiResource<T>(url: string) {
  const [version, setVersion] = useState(0);
  const key = `${url}:${version}`;
  const [state, setState] = useState<{ key: string; data: T | null; error: string }>({ key: "", data: null, error: "" });
  useEffect(() => {
    const controller = new AbortController();
    apiRequest<T>(url, { signal: controller.signal }).then(data => { if (!controller.signal.aborted) setState({ key, data, error: "" }); }).catch(error => { if (!controller.signal.aborted) setState({ key, data: null, error: error instanceof Error ? error.message : "Unable to load data." }); });
    return () => controller.abort();
  }, [url, key]);
  const reload = useCallback(() => setVersion(value => value + 1), []);
  return { data: state.key === key ? state.data : null, error: state.key === key ? state.error : "", loading: state.key !== key, reload };
}
