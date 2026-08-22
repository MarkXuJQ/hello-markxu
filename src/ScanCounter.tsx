import { useEffect, useRef, useState } from "react";

const SESSION_KEY = "hello-markxu:visitor-number";
const VISITOR_ID_KEY = "hello-markxu:visitor-id";
const LOCAL_PREVIEW_RESULT: ScanResult = { ordinal: 1, total: 1 };

type ScanResult = {
  ordinal: number;
  total: number;
};

function isLocalDevelopment() {
  if (typeof window === "undefined") return false;

  return (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  );
}

function readOrCreateVisitorId() {
  try {
    const stored = localStorage.getItem(VISITOR_ID_KEY);
    if (stored) return stored;

    const created =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

function readStoredResult(): ScanResult | null {
  try {
    const value = sessionStorage.getItem(SESSION_KEY);
    if (!value) return null;

    const result = JSON.parse(value) as Partial<ScanResult>;
    if (
      typeof result.ordinal !== "number" ||
      typeof result.total !== "number"
    ) {
      return null;
    }

    return result as ScanResult;
  } catch {
    return null;
  }
}

function storeResult(result: ScanResult) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(result));
  } catch {
    // Private browsing can disable sessionStorage; the counter still works.
  }
}

export function ScanCounter() {
  const localDevelopment = isLocalDevelopment();
  const requestStarted = useRef(false);
  const [visitorId] = useState<string | null>(() =>
    localDevelopment ? null : readOrCreateVisitorId(),
  );
  const [result, setResult] = useState<ScanResult | null>(() =>
    localDevelopment ? LOCAL_PREVIEW_RESULT : readStoredResult(),
  );
  const [loading, setLoading] = useState(!localDevelopment && !result);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (localDevelopment || result || !visitorId || requestStarted.current) {
      setLoading(false);
      return;
    }

    requestStarted.current = true;
    setLoading(true);

    fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as Partial<ScanResult>;
        if (
          !response.ok ||
          typeof payload.ordinal !== "number" ||
          typeof payload.total !== "number"
        ) {
          throw new Error("Unable to record scan");
        }

        const nextResult = payload as ScanResult;
        storeResult(nextResult);
        setResult(nextResult);
      })
      .catch(() => {
        requestStarted.current = false;
        setError(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [localDevelopment, result, visitorId]);

  if (!loading && !result && !error) return null;

  return (
    <p className="hello-scan-counter" aria-live="polite">
      {loading ? (
        "正在记下这次相遇……"
      ) : error ? (
        "编号暂时走丢了，但这次相遇仍然算数。"
      ) : (
        <>
          你是第 <strong>{result?.ordinal}</strong> 位来到这里的人
        </>
      )}
    </p>
  );
}
