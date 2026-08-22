import { useEffect, useRef, useState } from "react";

const TWIKOO_ENV_ID = "https://comments.markxu.icu/api/twikoo";
const TWIKOO_SCRIPT_ID = "twikoo-hello-script";
const TWIKOO_SCRIPT_SRC =
  "https://registry.npmmirror.com/twikoo/1.7.0/files/dist/twikoo.min.js";
const TWIKOO_CSS_ID = "twikoo-hello-css";
const TWIKOO_CSS_HREF =
  "https://registry.npmmirror.com/twikoo/1.7.0/files/dist/twikoo.css";

type TwikooApi = {
  init: (options: { envId: string; el: string; path: string }) => void;
};

declare global {
  interface Window {
    twikoo?: TwikooApi;
  }
}

function loadTwikooCss() {
  if (document.getElementById(TWIKOO_CSS_ID)) return;

  const link = document.createElement("link");
  link.id = TWIKOO_CSS_ID;
  link.rel = "stylesheet";
  link.href = TWIKOO_CSS_HREF;
  document.head.appendChild(link);
}

function loadTwikooScript() {
  if (window.twikoo?.init) return Promise.resolve(window.twikoo);

  return new Promise<TwikooApi>((resolve, reject) => {
    const existing = document.getElementById(
      TWIKOO_SCRIPT_ID,
    ) as HTMLScriptElement | null;

    const checkReady = () => {
      if (window.twikoo?.init) {
        resolve(window.twikoo);
        return;
      }
      reject(new Error("Twikoo is unavailable"));
    };

    if (existing) {
      existing.addEventListener("load", checkReady, { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Twikoo failed to load")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.id = TWIKOO_SCRIPT_ID;
    script.src = TWIKOO_SCRIPT_SRC;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.addEventListener("load", checkReady, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("Twikoo failed to load")),
      { once: true },
    );
    document.body.appendChild(script);
  });
}

export function TwikooComments() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  useEffect(() => {
    let cancelled = false;
    loadTwikooCss();

    const timer = window.setTimeout(() => {
      void loadTwikooScript()
        .then((twikoo) => {
          if (cancelled || !hostRef.current) return;

          hostRef.current.replaceChildren();
          const container = document.createElement("div");
          container.id = "twikoo-hello";
          hostRef.current.appendChild(container);
          twikoo.init({
            envId: TWIKOO_ENV_ID,
            el: "#twikoo-hello",
            path: "/hello",
          });
          setStatus("ready");
        })
        .catch(() => {
          if (!cancelled) setStatus("error");
        });
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      hostRef.current?.replaceChildren();
    };
  }, []);

  return (
    <div className="hello-twikoo" data-status={status}>
      {status === "loading" ? (
        <p className="hello-twikoo__status">评论区正在打开……</p>
      ) : null}
      {status === "error" ? (
        <p className="hello-twikoo__status">评论区暂时没有打开，请稍后再试。</p>
      ) : null}
      <div ref={hostRef} />
    </div>
  );
}
