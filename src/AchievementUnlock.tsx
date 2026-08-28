import { useEffect, useRef, useState } from "react";
import { Trophy } from "lucide-react";

const ACHIEVEMENT_KEY = "hello-markxu:achievement:curious-baby";

type AchievementRecord = {
  unlockedAt: string;
};

function getShanghaiDate() {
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

  return `${values.year}.${values.month}.${values.day}`;
}

function readAchievement(): AchievementRecord | null {
  try {
    const stored = localStorage.getItem(ACHIEVEMENT_KEY);
    if (!stored) return null;

    const achievement = JSON.parse(stored) as Partial<AchievementRecord>;
    return typeof achievement.unlockedAt === "string"
      ? { unlockedAt: achievement.unlockedAt }
      : null;
  } catch {
    return null;
  }
}

function storeAchievement(achievement: AchievementRecord) {
  try {
    localStorage.setItem(ACHIEVEMENT_KEY, JSON.stringify(achievement));
  } catch {
    // Private browsing can disable storage; the in-page unlock still works.
  }
}

export function AchievementUnlock() {
  const unlockAttempted = useRef(false);
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [achievement, setAchievement] = useState<AchievementRecord | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openAchievement = () => {
    const existingAchievement = achievement ?? readAchievement();
    if (existingAchievement) {
      setAchievement(existingAchievement);
      setIsOpen(true);
      return;
    }

    const unlockedAchievement = { unlockedAt: getShanghaiDate() };
    storeAchievement(unlockedAchievement);
    setAchievement(unlockedAchievement);
    setIsOpen(true);
  };

  useEffect(() => {
    // React Strict Mode re-runs effects in development. The ref keeps that from
    // turning one visit into two unlock attempts.
    if (unlockAttempted.current) return;
    unlockAttempted.current = true;

    const existingAchievement = readAchievement();
    if (existingAchievement) {
      setAchievement(existingAchievement);
      return;
    }

    openAchievement();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    closeButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      triggerButtonRef.current?.focus();
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={triggerButtonRef}
        className="hello-achievement-launcher"
        type="button"
        aria-label="打开成就奖杯"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={openAchievement}
      >
        <Trophy size={17} strokeWidth={2.2} aria-hidden="true" />
      </button>

      {isOpen && achievement ? (
        <div
          className="hello-achievement"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            className="hello-achievement__card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="achievement-title"
            aria-describedby="achievement-date"
          >
            <p className="hello-achievement__eyebrow">ACHIEVEMENT UNLOCKED</p>
            <img
              className="hello-achievement__trophy"
              src="/curious-baby-trophy.svg"
              alt="像素风金色奖杯"
              width="120"
              height="120"
            />
            <h2 id="achievement-title">好奇宝宝</h2>
            <p className="hello-achievement__message">
              好奇心会害死猫吗？
            </p>
            <p id="achievement-date" className="hello-achievement__date">
              <span>解锁日期</span>
              <strong>{achievement.unlockedAt}</strong>
            </p>
            <button
              ref={closeButtonRef}
              className="hello-achievement__dismiss"
              type="button"
              onClick={() => setIsOpen(false)}
            >
              收下啦
            </button>
          </section>
        </div>
      ) : null}
    </>
  );
}
