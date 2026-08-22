import { useEffect, useState } from "react";

const SESSION_KEY = "hello-markxu:visitor-number";
const LOCAL_PREVIEW_RESULT: ScanResult = { ordinal: 1, total: 1 };

type ScanResult = {
  ordinal: number;
  total: number;
};

let scanRequestStarted = false;

function isLocalDevelopment() {
  if (typeof window === "undefined") return false;

  return (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  );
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
  const [result, setResult] = useState<ScanResult | null>(() =>
    localDevelopment ? LOCAL_PREVIEW_RESULT : readStoredResult(),
  );
  const [loading, setLoading] = useState(!localDevelopment && !result);

  useEffect(() => {
    if (scanRequestStarted) return;

    if (localDevelopment) {
      return;
    }

    if (result) {
      setLoading(false);
      return;
    }

    scanRequestStarted = true;
    setLoading(true);

    fetch("/api/scan", { method: "POST" })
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
        scanRequestStarted = false;
      })
      .finally(() => {
        setLoading(false);
      });
  }, [localDevelopment, result]);

  if (!loading && !result) return null;

  return (
    <p className="hello-scan-counter" aria-live="polite">
      {loading ? (
        "正在记下这次相遇……"
      ) : (
        <>
          你是第 <strong>{result?.ordinal}</strong> 位来到这里的人
        </>
      )}
    </p>
  );
}
