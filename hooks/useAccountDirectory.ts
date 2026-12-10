"use client";

import { useCallback, useEffect, useState } from "react";
import { getAccountDirectoryData } from "@/lib/account-directory-data";

type DirectoryData = Awaited<ReturnType<typeof getAccountDirectoryData>>;
export function useAccountDirectory() {
  const [data, setData] = useState<DirectoryData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setRevision(current => current + 1);
  }, []);
  useEffect(() => {
    let active = true;
    getAccountDirectoryData()
      .then(result => { if (active) setData(result); })
      .catch(() => { if (active) setError("We couldn’t load your accounts. Please try again."); })
      .finally(() => { if (active) setLoading(false); });
    const refresh = () => { void reload(); };
    window.addEventListener("transaction-added", refresh);
    return () => { active = false; window.removeEventListener("transaction-added", refresh); };
  }, [revision, reload]);
  return { data, error, loading, reload };
}
