import { useState } from "react";
import { ArrowDown, ArrowUpRight, Copy, Sparkles } from "lucide-react";
import type { IconType } from "react-icons";
import {
  RiBilibiliLine,
  RiQqLine,
  RiTwitterXFill,
  RiZhihuLine,
} from "react-icons/ri";
import { SiXiaohongshu } from "react-icons/si";
import { RatingBar } from "./ReactionBar";
import { ScanCounter } from "./ScanCounter";
import { TwikooComments } from "./TwikooComments";
import { UmamiAnalytics } from "./UmamiAnalytics";
import { AchievementUnlock } from "./AchievementUnlock";
import "./hello.css";

const CONTACT_QQ = "2960278146";

type SocialLink = {
  label: string;
  value: string;
  href: string;
  tone: "bilibili" | "x" | "zhihu" | "xiaohongshu" | "qq";
  Icon: IconType;
};

const SOCIAL_LINKS: SocialLink[] = [
  {
    label: "Bilibili",
    value: "351772037",
    href: "https://space.bilibili.com/351772037",
    tone: "bilibili",
    Icon: RiBilibiliLine,
  },
  {
    label: "X / Twitter",
    value: "MXu269",
    href: "https://x.com/MXu269",
    tone: "x",
    Icon: RiTwitterXFill,
  },
  {
    label: "知乎",
    value: "mark-81-75",
    href: "https://www.zhihu.com/people/mark-81-75",
    tone: "zhihu",
    Icon: RiZhihuLine,
  },
  {
    label: "小红书",
    value: "Mark Xu",
    href: "https://www.xiaohongshu.com/user/profile/62f4f889000000001e01e89e",
    tone: "xiaohongshu",
    Icon: SiXiaohongshu,
  },
  {
    label: "QQ",
    value: CONTACT_QQ,
    href: `https://wpa.qq.com/msgrd?v=3&uin=${CONTACT_QQ}&site=qq&menu=yes`,
    tone: "qq",
    Icon: RiQqLine,
  },
];

async function copyText(value: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to the selection-based fallback used by older browsers.
    }
  }

  const input = document.createElement("textarea");
  input.value = value;
  input.setAttribute("readonly", "true");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  return copied;
}

export function Hello() {
  const [qqCopied, setQqCopied] = useState(false);

  const copyQq = () => {
    void copyText(CONTACT_QQ).then((copied) => {
      if (copied) setQqCopied(true);
    });
  };

  return (
    <div className="hello-page">
      <div className="hello-page__noise" aria-hidden="true" />
      <UmamiAnalytics />

      <main className="hello-shell">
        <section className="hello-hero" aria-labelledby="hello-title">
          <AchievementUnlock />

          <div className="hello-greeting">
            <h1 id="hello-title" className="hello-title">
              <em>唉？</em>
              <br />
              <span>
                居然被你
                <br/>
                <em>发现了</em>！
              </span>
            </h1>
          </div>

          <div className="hello-hero__copy">
            <p className="hello-hero__subtitle">那么，你好啊，陌生人。</p>
            <p className="hello-lede">
              既然你来到这里，我们就算见过面了，
              <br />
              不介意的话，交个朋友吧！🥳
              <br />
              也可以过来和我打个招呼哦。
            </p>
          </div>

          <div className="hello-sticker" aria-hidden="true">
            <span className="hello-sticker__orbit hello-sticker__orbit--outer" />
            <span className="hello-sticker__orbit hello-sticker__orbit--inner" />
            <span className="hello-sticker__top">NICE TO MEET YOU</span>
            <strong>HELLO</strong>
            <span className="hello-sticker__bottom">FROM A T-SHIRT</span>
            <Sparkles className="hello-sticker__sparkle" size={20} />
          </div>

          <ScanCounter />

          <a className="hello-scroll-cue" href="#profile">
            <span>往下看看</span>
            <ArrowDown size={15} aria-hidden="true" />
          </a>
        </section>

        <section
          id="profile"
          className="hello-blog-section"
          aria-labelledby="profile-title"
        >
          <div className="hello-profile-intro">
            <div className="hello-avatar-frame">
              <img
                src="/avatar-384.webp"
                alt="Mark的头像"
                width="160"
                height="160"
              />
              <span className="hello-avatar-frame__pin" aria-hidden="true" />
            </div>
            <div className="hello-profile-intro__copy">
              <p className="hello-profile-intro__kicker">ABOUT ME</p>
              <h2 id="profile-title">Mark</h2>
              <p className="hello-profile-intro__facts">
                INFP（也许？），想要学习各种东西。还能说什么啊？
              </p>
              <p>喜欢记录生活，也想记录一些正在发生的事情。</p>
            </div>
          </div>

          <div className="hello-blog-invite">
            <p>我的个人网站</p>
            <span>也许你会在那里发现一些共同爱好呢？</span>
          </div>

          <a
            className="hello-site-preview"
            aria-label="打开 Mark Xu 的个人网站"
            href="https://markxu.icu/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <picture>
              <source srcSet="/mark-blog-preview.avif" type="image/avif" />
              <img
                src="/mark-blog-preview.png"
                alt="Mark Xu 个人网站的网页截图"
                width="1440"
                height="900"
                loading="lazy"
              />
            </picture>
            <span className="hello-site-preview__caption">
              <span>进入我的个人网站</span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </span>
          </a>
        </section>

        <section
          className="hello-social-section"
          aria-labelledby="social-title"
        >
          <div className="hello-social-heading">
            <h2 id="social-title">常用的社交媒体</h2>
            <p>你可以在这些地方找到我。</p>
          </div>

          <div className="hello-social-list">
            {SOCIAL_LINKS.map(({ Icon, ...link }) => (
              <a
                className={`hello-social-link hello-social-link--${link.tone}`}
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={link.tone === "qq" ? copyQq : undefined}
              >
                <span className="hello-social-icon" aria-hidden="true">
                  <Icon size={24} />
                </span>
                <span className="hello-social-text">
                  <strong>{link.label}</strong>
                  <small>
                    {link.tone === "qq" && qqCopied
                      ? "已复制，请在 QQ 中搜索添加"
                      : link.value}
                  </small>
                </span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            ))}
          </div>

          <button className="hello-qq-copy" type="button" onClick={copyQq}>
            <Copy size={15} aria-hidden="true" />
            {qqCopied
              ? "QQ 号已复制，请在 QQ 中搜索添加"
              : "无法直接跳转？复制 QQ 号"}
          </button>
        </section>

        <RatingBar />

        <section
          className="hello-comments-section"
          aria-labelledby="comments-title"
        >
          <h2 id="comments-title">敬请留言吧！</h2>
          <p className="hello-comments-subtitle">
            可以说说你在哪里扫到的，
            <br />
            如果想要的话，也可以留下你的联系方式。大家互相认识嘛！
          </p>
          <TwikooComments />
        </section>
      </main>
    </div>
  );
}
