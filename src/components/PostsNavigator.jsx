import { useEffect, useRef, useState } from "react";
import { FiFeather, FiType, FiBookOpen, FiRepeat, FiChevronDown } from "react-icons/fi";
import { HiOutlineSparkles } from "react-icons/hi2";
import { PiPushPinFill } from "react-icons/pi";
import { useDesktopLayout } from "../hooks/useDesktopLayout.js";
import { preferredScrollBehavior } from "../utils/motion.js";
import { LiquidGlassSurface } from "./liquid-glass/LiquidGlassSurface.jsx";
import { LiquidGlassSwitch } from "./liquid-glass/LiquidGlassSwitch.jsx";

const targets = ["pinned-posts-heading", "latest-posts", "x-reposts", "x-articles"];

export function PostsNavigator({
  t,
  pinnedCount,
  postCount,
  articleCount,
  repostCount,
  largeText,
  onToggleText,
  library,
}) {
  const [activeSection, setActiveSection] = useState(targets[0]);
  const [directoryAway, setDirectoryAway] = useState(false);
  const navRef = useRef(null);
  const desktop = useDesktopLayout();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = targets[0];
      for (const id of targets) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= window.innerHeight * 0.35) current = id;
      }
      // The final heading cannot reach the upper third once scrolling is clamped.
      if (
        window.scrollY > 0 &&
        Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight
      ) {
        current = targets.at(-1);
      }
      setActiveSection(current);
      setDirectoryAway((navRef.current?.getBoundingClientRect().bottom ?? 0) < 0);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    const content = navRef.current?.parentElement;
    if (content) observer.observe(content);
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  function jumpToSection(id) {
    const target = document.getElementById(id);
    if (!target) return;
    const heading = target.matches("h2") ? target : target.querySelector("h2");
    heading?.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() });
  }

  const sections = [
    { label: t.quickNavPinned, icon: PiPushPinFill, tone: "pin", count: pinnedCount },
    { label: t.quickNavDaily, icon: HiOutlineSparkles, tone: "daily", count: postCount },
    { label: t.repostsHeading, icon: FiRepeat, tone: "reposts", count: repostCount },
    { label: t.quickNavArticles, icon: FiFeather, tone: "articles", count: articleCount },
  ];

  const contents = (
    <>
      <div className="reading-directory-links">
        {sections.map(({ label, icon: Icon, tone, count }, index) => (
          <button
            type="button"
            className={`quick-nav-pill quick-nav-${tone}${activeSection === targets[index] ? " is-active" : ""}`}
            key={tone}
            aria-current={activeSection === targets[index] ? "location" : undefined}
            onClick={() => jumpToSection(targets[index])}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
            {count > 0 && <em className="quick-nav-badge">{count}</em>}
          </button>
        ))}
      </div>
      <div className="reading-tools">
        <span>{t.readingSettings}</span>
        <button type="button" className="reading-text-toggle" aria-pressed={largeText} onClick={onToggleText}>
          <FiType aria-hidden="true" />
          <span>{t.largeReadingText}</span>
          <LiquidGlassSwitch checked={largeText} onToggle={onToggleText} />
        </button>
        {desktop && <span className="reading-shortcut-note">{t.keyboardNavHint}</span>}
      </div>
    </>
  );

  return (
    <nav className="posts-quick-nav" id="posts-reading-directory" ref={navRef} aria-label={t.postsQuickNavLabel}>
      {desktop ? (
        <>
          <div className="reading-directory-heading">
            <h2 tabIndex={-1}>{t.readingDirectory}</h2>
          </div>
          {library}
          {contents}
        </>
      ) : (
        <>
          <details className="reading-directory-disclosure">
            <summary>
              <FiBookOpen aria-hidden="true" />
              {t.readingDirectoryControl}
              <FiChevronDown aria-hidden="true" />
            </summary>
            {contents}
          </details>
          {library}
        </>
      )}
      {!desktop && directoryAway && (
        <button
          type="button"
          className="reading-directory-return"
          aria-controls="posts-reading-directory"
          data-glass-host=""
          onClick={() => {
            navRef.current?.querySelector("summary")?.focus({ preventScroll: true });
            navRef.current?.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() });
          }}
        >
          <LiquidGlassSurface variant="button" material="tinted" />
          <FiBookOpen aria-hidden="true" />
          {t.returnToDirectory}
        </button>
      )}
    </nav>
  );
}
