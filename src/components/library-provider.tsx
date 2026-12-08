"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError, type LibraryResponse } from "@/lib/client/api";

interface LibraryContextValue {
  data: LibraryResponse | null;
  loading: boolean;
  error: ApiClientError | null;
  reload: () => Promise<void>;
  setData: (data: LibraryResponse) => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [data, setData] = useState<LibraryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.getLibrary();
      if (!mounted.current) return;
      setData(response);
    } catch (caught) {
      if (!mounted.current) return;
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Could not load your library.", 0);
      setError(apiError);

      if (apiError.status === 401) {
        router.replace("/configure?reason=session");
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  return (
    <LibraryContext.Provider
      value={{ data, loading, error, reload: load, setData }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryContextValue {
  const context = useContext(LibraryContext);
  if (!context) throw new Error("useLibrary must be used inside LibraryProvider");
  return context;
}
