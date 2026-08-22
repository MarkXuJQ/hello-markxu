import { useState } from "react";
import { ArrowUpRight, Check, Copy, Mail, ScanLine } from "lucide-react";
import "./hello.css";

const CONTACT_EMAIL = "xujianqiao86@gmail.com";
const CONTACT_QQ = "2960278146";
const EMAIL_SUBJECT = encodeURIComponent("我在你的 T 恤上扫到了二维码");
const EMAIL_BODY = encodeURIComponent(
  "你好 Mark，我是在你的 T 恤上扫到这个二维码的。\n\n我在：",
);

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
      <main className="hello-shell">
        <section className="hello-intro" aria-labelledby="hello-title">
          <p className="hello-eyebrow">
            <ScanLine size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>扫码认识一下</span>
          </p>
          <h1 id="hello-title" className="hello-title">
            你好，
            <br />
            陌生人。
          </h1>
          <p className="hello-lede">
            这件衣服上有一个二维码。
            <br />
            你扫到这里，我们就算见过面了。
          </p>
        </section>

        <section className="hello-card" aria-labelledby="hello-profile-title">
          <div className="hello-profile">
            <img
              className="hello-avatar"
              src="/avatar-384.webp"
              alt="Mark Xu 的头像"
              width="96"
              height="96"
            />
            <div>
              <p className="hello-profile__kicker">Hi, I&apos;m</p>
              <h2 id="hello-profile-title">Mark Xu</h2>
              <p className="hello-profile__description">
                写博客，做游戏，也记录一些正在发生的事情。
              </p>
            </div>
          </div>

          <p className="hello-note">
            如果你愿意，可以给我发一封邮件，或者在下面任意一个地方找到我。
            <br />
            顺便告诉我：你是在哪里扫到这件 T 恤的？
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

          <div className="hello-socials" aria-label="Mark 的社交账号">
            <p className="hello-socials__title">也可以在这些地方找到我</p>
            <ul>
              {SOCIAL_LINKS.map((link) => (
                <li key={link.label}>
                  <a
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
                    <span className="hello-social__label">{link.label}</span>
                    <span className="hello-social__value">{link.value}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
