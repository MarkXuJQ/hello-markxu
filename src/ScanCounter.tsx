import { useEffect, useRef, useState } from "react";

const SESSION_KEY = "hello-markxu:visitor-number";
const VISITOR_ID_KEY = "hello-markxu:visitor-id";

function getShanghaiDay() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

const LOCAL_PREVIEW_RESULT: ScanResult = {
  ordinal: 1,
  total: 1,
  dailyOrdinal: 1,
  dailyTotal: 1,
  day: getShanghaiDay(),
};

type ScanResult = {
  ordinal: number;
  total: number;
  dailyOrdinal: number;
  dailyTotal: number;
  day: string;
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
      typeof result.total !== "number" ||
      typeof result.dailyOrdinal !== "number" ||
      typeof result.dailyTotal !== "number" ||
      result.day !== getShanghaiDay()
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
    if (
      localDevelopment ||
      result ||
      !visitorId ||
      requestStarted.current ||
      error
    ) {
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
          typeof payload.total !== "number" ||
          typeof payload.dailyOrdinal !== "number" ||
          typeof payload.dailyTotal !== "number" ||
          typeof payload.day !== "string"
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
  }, [localDevelopment, result, visitorId, error]);

  if (!loading && !result && !error) return null;

  return (
    <div className="hello-scan-counter" aria-live="polite">
      {loading ? (
        <p className="hello-scan-counter__status">正在记下这次相遇……</p>
      ) : error ? (
        <p className="hello-scan-counter__status">
          编号暂时走丢了，但这次相遇仍然算数。
          <button
            className="hello-scan-counter__retry"
            type="button"
            onClick={() => {
              setError(false);
              requestStarted.current = false;
            }}
          >
            再试一次
          </button>
        </p>
      ) : (
        <>
          <p className="hello-scan-counter__total">
            一共有 <strong>{result?.total}</strong> 位朋友来过这里
          </p>
          <p className="hello-scan-counter__today">
            你是今天第 <strong>{result?.dailyOrdinal}</strong> 位来到这里的人
          </p>
        </>
      )}
    </div>
  );
}
