import { useEffect } from "react";

const UMAMI_SCRIPT_ID = "hello-markxu-umami";

export function UmamiAnalytics() {
  useEffect(() => {
    const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID;
    if (!websiteId || document.getElementById(UMAMI_SCRIPT_ID)) return;

    const script = document.createElement("script");
    script.id = UMAMI_SCRIPT_ID;
    script.defer = true;
    script.src =
      import.meta.env.VITE_UMAMI_SCRIPT_URL ||
      "https://cloud.umami.is/script.js";
    script.dataset.websiteId = websiteId;

    const domains = import.meta.env.VITE_UMAMI_DOMAINS;
    if (domains) script.dataset.domains = domains;

    document.head.appendChild(script);
  }, []);

  return null;
}
