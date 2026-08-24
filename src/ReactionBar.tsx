import { useCallback, useEffect, useRef, useState } from "react";

type RatingsData = {
  ratings: Record<string, number>;
  voted: string | null;
};

type ServiceState = "loading" | "ready" | "unavailable";

const RATING_LABELS: Record<number, string> = {
  1: "不支持",
  2: "不感兴趣",
  3: "还行",
  4: "有点意思",
  5: "支持！",
};

const EMPTY_RATINGS: RatingsData = {
  ratings: {},
  voted: null,
};

const LOCAL_PREVIEW: RatingsData = {
  ratings: { "1": 2, "2": 3, "3": 12, "4": 8, "5": 5 },
  voted: null,
};

function isLocalDevelopment() {
  if (typeof window === "undefined") return false;
  return (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  );
}

function isRatingsData(value: unknown): value is RatingsData {
  if (!value || typeof value !== "object") return false;

  const data = value as Partial<RatingsData>;
  return (
    !!data.ratings &&
    typeof data.ratings === "object" &&
    (data.voted === null || typeof data.voted === "string")
  );
}

function getErrorMessage(status: number, payload: unknown) {
  const code =
    payload && typeof payload === "object" && "error" in payload
      ? (payload as { error?: unknown }).error
      : undefined;

  if (code === "consent_required") return "需要你的确认后，才能提交评分。";
  if (code === "rate_limited") return "操作有点频繁，稍等一分钟再试试吧。";
  if (code === "rating_identity_missing") {
    return "匿名评分凭证已失效，请刷新页面后再修改评分。";
  }
  if (code === "rating_not_configured") {
    return "评分服务还在准备中，请过一会儿再来。";
  }
  if (code === "ratings_unavailable") {
    return "暂时无法读取评分，请稍后再试。";
  }
  if (code === "rating_failed") {
    return "评分没能保存成功，请稍后再试。";
  }
  if (status === 204) {
    return "评分服务没有返回结果，请刷新页面后再试。";
  }
  if (status === 404) return "评分服务还在准备中，请过一会儿再来。";
  return "评分暂时走丢了，但你的感受同样重要。";
}

async function readJsonResponse(response: Response): Promise<unknown | null> {
  if (response.status === 204) return null;

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) return null;

  try {
    return await response.json();
  } catch {
    return null;
  }
}

function Star({ filled, size }: { filled: boolean; size: "lg" | "sm" }) {
  return (
    <span
      className={`hello-rating__star${filled ? " hello-rating__star--filled" : ""} hello-rating__star--${size}`}
      aria-hidden="true"
    >
      ★
    </span>
  );
}

function renderStars(rating: number, size: "lg" | "sm" = "lg") {
  return [1, 2, 3, 4, 5].map((n) => (
    <Star key={n} filled={n <= rating} size={size} />
  ));
}

export function RatingBar() {
  const localDevelopment = isLocalDevelopment();
  const consentConfirmRef = useRef<HTMLButtonElement>(null);
  const [data, setData] = useState<RatingsData>(EMPTY_RATINGS);
  const [serviceState, setServiceState] = useState<ServiceState>(
    localDevelopment ? "ready" : "loading",
  );
  const [hoverRating, setHoverRating] = useState(0);
  const [pendingRating, setPendingRating] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRatings = useCallback(async () => {
    setServiceState("loading");
    setError(null);

    try {
      const response = await fetch("/api/reactions", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = await readJsonResponse(response);
      if (!response.ok || !isRatingsData(payload)) {
        setServiceState("unavailable");
        setError(getErrorMessage(response.status, payload));
        return;
      }

      setData(payload);
      setServiceState("ready");
    } catch {
      setServiceState("unavailable");
      setError("评分暂时走丢了，但你的感受同样重要。");
    }
  }, []);

  useEffect(() => {
    if (localDevelopment) {
      setData(LOCAL_PREVIEW);
      return;
    }

    void fetchRatings();
  }, [fetchRatings, localDevelopment]);

  useEffect(() => {
    if (pendingRating === null) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !voting) setPendingRating(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    const focusTimer = window.setTimeout(
      () => consentConfirmRef.current?.focus(),
      0,
    );

    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.clearTimeout(focusTimer);
    };
  }, [pendingRating, voting]);

  const closeConsentDialog = () => {
    if (voting) return;
    setPendingRating(null);
  };

  const beginVote = (rating: number) => {
    if (
      voting ||
      serviceState !== "ready" ||
      (data.voted && !isEditing)
    ) {
      return;
    }
    setError(null);
    setPendingRating(rating);
  };

  const startEditing = () => {
    if (voting || !data.voted) return;
    setError(null);
    setHoverRating(Number(data.voted));
    setIsEditing(true);
  };

  const cancelEditing = () => {
    if (voting) return;
    setHoverRating(0);
    setIsEditing(false);
  };

  const submitVote = async () => {
    if (
      pendingRating === null ||
      voting ||
      (data.voted && !isEditing)
    ) {
      return;
    }

    const rating = pendingRating;
    setPendingRating(null);

    if (localDevelopment) {
      const key = String(rating);
      setData((previous) => ({
        ...previous,
        voted: key,
        ratings: {
          ...previous.ratings,
          ...(previous.voted && previous.voted !== key
            ? { [previous.voted]: Math.max((previous.ratings[previous.voted] || 0) - 1, 0) }
            : {}),
          [key]: (previous.ratings[key] || 0) +
            (previous.voted === key ? 0 : 1),
        },
      }));
      setHoverRating(0);
      setIsEditing(false);
      return;
    }

    setVoting(true);
    setError(null);

    try {
      const response = await fetch("/api/reactions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          privacyConsent: true,
          update: Boolean(data.voted),
        }),
      });
      const payload = await readJsonResponse(response);

      if (!response.ok || !isRatingsData(payload)) {
        setError(getErrorMessage(response.status, payload));
        if (response.status === 404 || response.status >= 500) {
          setServiceState("unavailable");
        }
        return;
      }

      setData(payload);
      setHoverRating(0);
      setIsEditing(false);
      setServiceState("ready");
    } catch {
      setServiceState("unavailable");
      setError("评分暂时走丢了，但你的感受同样重要。");
    } finally {
      setVoting(false);
    }
  };

  const totalVotes = Object.values(data.ratings).reduce(
    (sum, count) => sum + count,
    0,
  );
  const average =
    totalVotes > 0
      ? Object.entries(data.ratings).reduce(
          (sum, [rating, count]) => sum + Number(rating) * count,
          0,
        ) / totalVotes
      : 0;
  const votedRating = data.voted ? Number(data.voted) : 0;
  const maxCount = Math.max(...Object.values(data.ratings), 1);
  const activeRating = votedRating && !isEditing ? votedRating : hoverRating;
  const activeLabel = activeRating
    ? `${activeRating} 星 · ${RATING_LABELS[activeRating]}`
    : "请选择星星";
  const canVote =
    serviceState === "ready" && !voting && (!votedRating || isEditing);

  const starsRow = (
    <div className="hello-rating__selection">
      <div className="hello-rating__stars" aria-label="选择评分">
        {[1, 2, 3, 4, 5].map((rating) => {
          const filled = rating <= activeRating;
          return (
            <button
              key={rating}
              className={`hello-rating__star-btn${filled ? " hello-rating__star-btn--filled" : ""}${votedRating ? " hello-rating__star-btn--voted" : ""}`}
              type="button"
              disabled={!canVote}
              aria-label={`${rating} 星：${RATING_LABELS[rating]}`}
              onClick={() => beginVote(rating)}
              onFocus={() => setHoverRating(rating)}
              onMouseEnter={() => setHoverRating(rating)}
              onMouseLeave={() => setHoverRating(isEditing ? votedRating : 0)}
            >
              ★
            </button>
          );
        })}
      </div>
      <span
        className={`hello-rating__label${activeRating ? " hello-rating__label--active" : ""}`}
        aria-live="polite"
      >
        {activeLabel}
      </span>
    </div>
  );

  return (
    <section className="hello-rating" aria-labelledby="rating-title">
      <h2 id="rating-title" className="hello-rating__heading">
        这次相遇，让你感觉如何？
      </h2>

      {votedRating && !isEditing ? (
        <div className="hello-rating__result">
          <p className="hello-rating__your-rating">
            你的评分：{renderStars(votedRating)}
            <span className="hello-rating__your-rating-label">
              {RATING_LABELS[votedRating]}
            </span>
          </p>
          <button
            className="hello-rating__edit"
            type="button"
            onClick={startEditing}
          >
            修改评分
          </button>
        </div>
      ) : (
        <div className="hello-rating__prompt">
          {starsRow}
          <p className="hello-rating__hint">
            {serviceState === "loading"
              ? "正在看看大家留下的感受……"
              : serviceState === "unavailable"
                ? "评分暂时不可用，请稍后再试。"
              : isEditing
                ? `目前是 ${RATING_LABELS[votedRating]}，选择新的感受吧。`
              : totalVotes > 0
                ? `已经有 ${totalVotes} 人留下感受。`
                : "还没有人评分，来留下第一颗星吧。"}
          </p>
          {isEditing && (
            <button
              className="hello-rating__cancel-edit"
              type="button"
              onClick={cancelEditing}
            >
              取消修改
            </button>
          )}
        </div>
      )}

      {totalVotes > 0 && (
        <div className="hello-rating__summary">
          <p className="hello-rating__average">
            平均评分{" "}
            <strong className="hello-rating__average-num">
              {average.toFixed(1)}
            </strong>
            <span className="hello-rating__average-count">
              {" "}· {totalVotes} 人评分
            </span>
          </p>
          <div className="hello-rating__distribution">
            {[5, 4, 3, 2, 1].map((rating) => {
              const count = data.ratings[String(rating)] || 0;
              const percentage = Math.round((count / totalVotes) * 100);
              const barWidth = (count / maxCount) * 100;
              return (
                <div key={rating} className="hello-rating__bar">
                  <span className="hello-rating__bar-stars">
                    {renderStars(rating, "sm")}
                  </span>
                  <span className="hello-rating__bar-track">
                    <span
                      className="hello-rating__bar-fill"
                      style={{ width: `${barWidth}%` }}
                    />
                  </span>
                  <span className="hello-rating__bar-count">
                    {count}
                    <span className="hello-rating__bar-pct">
                      {" "}({percentage}%)
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <p className="hello-rating__error" role="status">
          {error}
          {serviceState === "unavailable" && (
            <button
              className="hello-rating__retry"
              type="button"
              onClick={() => void fetchRatings()}
            >
              再试一次
            </button>
          )}
        </p>
      )}

      {pendingRating !== null && (
        <div
          className="hello-rating__consent-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeConsentDialog();
          }}
        >
          <section
            className="hello-rating__consent-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rating-consent-title"
          >
            <div className="hello-rating__consent-content">
              <p className="hello-rating__consent-kicker">提交前说一声</p>
              <div
                className="hello-rating__consent-selection"
                aria-label={`已选择 ${pendingRating} 星，${RATING_LABELS[pendingRating]}`}
              >
                <span className="hello-rating__consent-stars">
                  {renderStars(pendingRating)}
                </span>
                <span className="hello-rating__consent-selection-copy">
                  <strong>你选择了 {pendingRating} 颗星</strong>
                  <span>{RATING_LABELS[pendingRating]}</span>
                </span>
              </div>
              <h3 id="rating-consent-title">
                {data.voted
                  ? `要改为 ${pendingRating} 星吗？`
                  : `要留下 ${pendingRating} 星感受吗？`}
              </h3>
              {data.voted ? (
                <p>
                  这会替换你之前的评分，不会重复增加评分人数。匿名 Cookie
                  不会新增，也不会因此保存更多个人信息。
                </p>
              ) : (
                <p>
                  为防止同一浏览器重复评分，确认后会保存一枚随机匿名 Cookie。
                  它不包含姓名、账号、浏览记录等个人资料，网页脚本也无法读取它。
                </p>
              )}
              <p>
                这枚 Cookie 约占 100～200 字节（不到 0.001 MB），不会下载文件，也不会持续占用相应的运行内存。你的星级会和这枚随机编号一起在服务端保存最多一年；为防刷，来源 IP 的带密钥哈希摘要只保留 60 秒。
              </p>
              <div className="hello-rating__consent-actions">
                <button
                  className="hello-rating__consent-cancel"
                  type="button"
                  onClick={closeConsentDialog}
                  disabled={voting}
                >
                  先不评分
                </button>
                <button
                  ref={consentConfirmRef}
                  className="hello-rating__consent-confirm"
                  type="button"
                  onClick={() => void submitVote()}
                  disabled={voting}
                >
                  同意并提交
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
