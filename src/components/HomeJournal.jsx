import { useEffect, useState } from "react";
import { FiCheck, FiCopy, FiRefreshCw } from "react-icons/fi";
import { PiFlowerLight } from "react-icons/pi";
import { GiStrawberry } from "react-icons/gi";
import zhFantasy from "../constants/fantasy/zh.js";
import { useClipboard } from "../hooks/useClipboard.js";
import { CopyFallback } from "./ContactTile.jsx";
import { LiquidGlassLens } from "./liquid-glass/LiquidGlassLens.jsx";
import { LiquidGlassSurface } from "./liquid-glass/LiquidGlassSurface.jsx";

export function HomeJournal({ f = zhFantasy, t }) {
  const [notice, setNotice] = useState(() => Math.floor(Math.random() * f.notices.length));
  const [quote, setQuote] = useState(() => Math.floor(Math.random() * f.quotes.length));
  const [spinning, setSpinning] = useState(false);
  const [noticeSpinning, setNoticeSpinning] = useState(false);
  const [activeNote, setActiveNote] = useState("about");
  const { copiedId, copyFailedId, manualCopyRef, copyId } = useClipboard();

  function moveTab(event) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === "Home" ? "about" : event.key === "End" ? "quote" : activeNote === "about" ? "quote" : "about";
    setActiveNote(next);
    event.currentTarget.parentElement.querySelector(`#journal-tab-${next}`)?.focus();
  }

  useEffect(() => {
    if (!spinning) return undefined;
    const timer = window.setTimeout(() => setSpinning(false), 320);
    return () => window.clearTimeout(timer);
  }, [spinning]);

  useEffect(() => {
    if (!noticeSpinning) return undefined;
    const timer = window.setTimeout(() => setNoticeSpinning(false), 320);
    return () => window.clearTimeout(timer);
  }, [noticeSpinning]);

  function shuffleNotice() {
    if (f.notices.length < 2) return;
    const next = Math.floor(Math.random() * (f.notices.length - 1));
    setNotice(next >= notice ? next + 1 : next);
    setNoticeSpinning(true);
  }

  function shuffleQuote() {
    if (f.quotes.length < 2) return;
    const next = Math.floor(Math.random() * (f.quotes.length - 1));
    setQuote(next >= quote ? next + 1 : next);
    setSpinning(true);
  }

  return (
    <section className="home-journal" aria-label={f.journal}>
      <div className="journal-tabs-row">
        <span className="journal-label">
          <PiFlowerLight aria-hidden="true" />
          {f.journal}
        </span>
        <div className="journal-tabs" role="tablist" aria-label={f.journal} data-glass-host="">
          <LiquidGlassLens value={activeNote} />
          {["about", "quote"].map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`journal-tab-${id}`}
              aria-controls={`journal-panel-${id}`}
              aria-selected={activeNote === id}
              tabIndex={activeNote === id ? 0 : -1}
              onClick={() => setActiveNote(id)}
              onKeyDown={moveTab}
            >
              {activeNote === id && (
                <span className="glass-lens-highlight" data-glass-highlight="" aria-hidden="true" />
              )}
              <span className="glass-lens-label">{id === "about" ? t.homeJournalAbout : t.homeJournalQuote}</span>
            </button>
          ))}
        </div>
      </div>
      <article
        className={`journal-note journal-notice${noticeSpinning ? " is-shuffling" : ""}`}
        id="journal-panel-about"
        role="tabpanel"
        aria-labelledby="journal-tab-about"
        hidden={activeNote !== "about"}
        tabIndex={0}
      >
        <GiStrawberry className="journal-sticker" aria-hidden="true" />
        <h2>{t.homeAboutHeading}</h2>
        <p>{t.homeAboutText}</p>
        <p className="journal-welcome" aria-live="polite">
          {f.notices[notice]}
        </p>
        <div className="journal-welcome-toolbar">
          <span className="journal-welcome-badge">
            <PiFlowerLight aria-hidden="true" />
            {t.welcomeBadge} · {String(notice + 1).padStart(2, "0")} / {f.notices.length}
          </span>
          <button
            type="button"
            className={`journal-notice-shuffle${noticeSpinning ? " is-spinning" : ""}`}
            onClick={shuffleNotice}
            aria-label={t.shuffleNotice}
            title={t.shuffleNotice}
            data-glass-host=""
          >
            <LiquidGlassSurface variant="button" material="tinted" pull={false} />
            <FiRefreshCw aria-hidden="true" />
            <span>{t.shuffleNotice}</span>
          </button>
        </div>
      </article>
      <article
        className={`journal-note journal-quote${spinning ? " is-shuffling" : ""}`}
        id="journal-panel-quote"
        role="tabpanel"
        aria-labelledby="journal-tab-quote"
        hidden={activeNote !== "quote"}
        tabIndex={0}
      >
        <h2>
          <PiFlowerLight aria-hidden="true" />
          {f.quote}
        </h2>
        <p aria-live="polite">{f.quotes[quote]}</p>
        <span className="journal-page-count" aria-hidden="true">
          {String(quote + 1).padStart(2, "0")} / {f.quotes.length}
        </span>
        <button
          type="button"
          className={`journal-copy${copiedId === f.quotes[quote] ? " is-copied" : ""}`}
          aria-label={copiedId === f.quotes[quote] ? t.copied : t.copyQuote}
          title={copiedId === f.quotes[quote] ? t.copied : t.copyQuote}
          onClick={() => copyId(f.quotes[quote])}
          data-glass-host=""
        >
          <LiquidGlassSurface variant="button" material="tinted" pull={false} />
          {copiedId === f.quotes[quote] ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
          <span>{copiedId === f.quotes[quote] ? t.copied : t.copyQuote}</span>
        </button>
        <button
          type="button"
          className={`journal-shuffle${spinning ? " is-spinning" : ""}`}
          onClick={shuffleQuote}
          aria-label={f.shuffle}
          title={f.shuffle}
          data-glass-host=""
        >
          <LiquidGlassSurface variant="button" material="clear" pull={false} />
          <FiRefreshCw aria-hidden="true" />
        </button>
        {copiedId === f.quotes[quote] && (
          <span className="sr-only" role="status">
            {t.copied}
          </span>
        )}
        {copyFailedId === f.quotes[quote] && (
          <CopyFallback value={copyFailedId} message={t.copyFailed} label={t.copyQuote} inputRef={manualCopyRef} />
        )}
      </article>
    </section>
  );
}
