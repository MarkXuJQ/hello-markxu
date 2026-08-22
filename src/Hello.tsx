import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  ScanLine,
  Sparkles,
} from "lucide-react";
import "./hello.css";

const CONTACT_EMAIL = "xujianqiao86@gmail.com";
const EMAIL_SUBJECT = encodeURIComponent("我在你的 T 恤上扫到了二维码");
const EMAIL_BODY = encodeURIComponent(
  "你好 Mark，我是在你的 T 恤上扫到这个二维码的。\n\n我在：",
);

const CONTACT_QQ = "2960278146";
const SOCIAL_LINKS = [
  { label: "个人博客", value: "markxu.icu", href: "https://markxu.icu/" },
  { label: "GitHub", value: "MarkXuJQ", href: "https://github.com/MarkXuJQ" },
  {
    label: "Bilibili",
    value: "351772037",
    href: "https://space.bilibili.com/351772037",
  },
  {
    label: "X / Twitter",
    value: "MXu269",
    href: "https://x.com/MXu269/articles",
  },
  {
    label: "知乎",
    value: "mark-81-75",
    href: "https://www.zhihu.com/people/mark-81-75",
  },
  {
    label: "小红书",
    value: "Mark Xu",
    href: "https://www.xiaohongshu.com/user/profile/62f4f889000000001e01e89e",
  },
  {
    label: "QQ",
    value: CONTACT_QQ,
    href: `https://wpa.qq.com/msgrd?v=3&uin=${CONTACT_QQ}&site=qq&menu=yes`,
  },
  {
    label: "邮箱",
    value: CONTACT_EMAIL,
    href: `mailto:${CONTACT_EMAIL}?subject=${EMAIL_SUBJECT}&body=${EMAIL_BODY}`,
  },
];

export function Hello() {
  const [isQqCopied, setIsQqCopied] = useState(false);

  const handleCopyQq = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_QQ);
      setIsQqCopied(true);
      window.setTimeout(() => setIsQqCopied(false), 1800);
    } catch {
      window.prompt("复制 QQ 号", CONTACT_QQ);
    }
  };

  return (
    <div className="hello-page">
      <div className="hello-page__noise" aria-hidden="true" />

      <div className="hello-shell">
        <main className="hello-main">
          <section className="hello-intro" aria-labelledby="hello-title">
            <div className="hello-eyebrow">
              <ScanLine size={16} strokeWidth={1.8} aria-hidden="true" />
              <span>T-SHIRT / QR NOTE</span>
              <span className="hello-eyebrow__number">001</span>
            </div>

            <h1 id="hello-title" className="hello-title">
              你扫到了
              <br />
              <em>这里。</em>
            </h1>

            <p className="hello-lede">
              那我们就算见过面了。
              <br />
              如果你愿意，交个朋友？
            </p>

            <div className="hello-sticker" aria-hidden="true">
              <span className="hello-sticker__orbit hello-sticker__orbit--outer" />
              <span className="hello-sticker__orbit hello-sticker__orbit--inner" />
              <span className="hello-sticker__top">NICE TO MEET YOU</span>
              <strong>HELLO</strong>
              <span className="hello-sticker__bottom">FROM A T-SHIRT</span>
              <Sparkles className="hello-sticker__sparkle" size={20} />
            </div>
          </section>

          <section className="hello-card" aria-labelledby="hello-profile-title">
            <div className="hello-card__topline">
              <span>ABOUT THE PERSON</span>
              <span>你好 / 你好</span>
            </div>

            <div className="hello-profile">
              <div className="hello-avatar-frame">
                <img
                  src="/avatar-384.webp"
                  alt="Mark Xu 的头像"
                  width="96"
                  height="96"
                />
                <span className="hello-avatar-frame__pin" aria-hidden="true" />
              </div>
              <div>
                <p className="hello-profile__kicker">Hi, I&apos;m</p>
                <h2 id="hello-profile-title">Mark Xu</h2>
                <p className="hello-profile__description">
                  写博客，做游戏，记录一些正在发生的事情。
                </p>
              </div>
            </div>

            <div className="hello-divider" />

            <p className="hello-note">
              我喜欢把遇见的人和事，变成一些小小的项目。
              <br />
              你是在哪里扫到这件 T 恤的？我有点好奇。
            </p>

            <div className="hello-actions">
              <a
                className="hello-action hello-action--primary"
                href={`mailto:${CONTACT_EMAIL}?subject=${EMAIL_SUBJECT}&body=${EMAIL_BODY}`}
              >
                <Mail size={18} strokeWidth={1.9} aria-hidden="true" />
                <span>写封邮件，打个招呼</span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
              <button
                className="hello-action hello-action--secondary"
                type="button"
                onClick={handleCopyQq}
              >
                {isQqCopied ? (
                  <Check size={18} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Copy size={18} strokeWidth={1.9} aria-hidden="true" />
                )}
                <span>
                  {isQqCopied ? "QQ 号已复制" : `复制 QQ：${CONTACT_QQ}`}
                </span>
              </button>
            </div>

            <div
              className="hello-links hello-social-links"
              aria-label="Mark 的社交账号"
            >
              {SOCIAL_LINKS.map((link) => (
                <a
                  className="hello-social-link"
                  key={link.label}
                  href={link.href}
                  target={
                    link.href.startsWith("mailto:") ? undefined : "_blank"
                  }
                  rel={
                    link.href.startsWith("mailto:")
                      ? undefined
                      : "noopener noreferrer"
                  }
                >
                  <span>
                    <span className="hello-social-label">{link.label}</span>
                    <small className="hello-social-value">{link.value}</small>
                  </span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
