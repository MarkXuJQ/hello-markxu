import { useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Github,
  Mail,
  ScanLine,
  Sparkles,
} from 'lucide-react'
import './hello.css'

const CONTACT_EMAIL = 'xujianqiao86@gmail.com'
const EMAIL_SUBJECT = encodeURIComponent('我在你的 T 恤上扫到了二维码')
const EMAIL_BODY = encodeURIComponent(
  '你好 Mark，我是在你的 T 恤上扫到这个二维码的。\n\n我在：'
)

export function Hello() {
  const [isEmailCopied, setIsEmailCopied] = useState(false)

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
      setIsEmailCopied(true)
      window.setTimeout(() => setIsEmailCopied(false), 1800)
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`
    }
  }

  return (
    <div className="hello-page">
      <div className="hello-page__noise" aria-hidden="true" />

      <div className="hello-shell">
        <header className="hello-topbar">
          <a
            className="hello-brand"
            href="https://markxu.icu/"
            aria-label="回到 Mark 的首页"
          >
            <span className="hello-brand__mark">M</span>
            <span>markxu.icu</span>
          </a>
          <div className="hello-topbar__label">
            <span className="hello-live-dot" aria-hidden="true" />
            <span>二维码见面页</span>
          </div>
        </header>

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
                onClick={handleCopyEmail}
              >
                {isEmailCopied ? (
                  <Check size={18} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Copy size={18} strokeWidth={1.9} aria-hidden="true" />
                )}
                <span>{isEmailCopied ? '邮箱已复制' : '复制邮箱'}</span>
              </button>
            </div>

            <div className="hello-links" aria-label="其他入口">
              <a href="https://markxu.icu/blog">
                <BookOpen size={16} aria-hidden="true" />
                <span>看看我的博客</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
              <a
                href="https://github.com/MarkXuJQ"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github size={16} aria-hidden="true" />
                <span>在 GitHub 找到我</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          </section>
        </main>

        <footer className="hello-footer">
          <div className="hello-footer__line" aria-hidden="true" />
          <p>
            <span>PS.</span> 如果你愿意，也可以只发来一句「我扫到了」。
          </p>
          <a href="https://markxu.icu/" aria-label="回到 markxu.icu">
            markxu.icu <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </footer>
      </div>
    </div>
  )
}
