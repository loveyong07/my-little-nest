import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FaArrowRight } from "react-icons/fa6";
import { FiChevronLeft, FiChevronRight, FiCalendar, FiRefreshCw } from "react-icons/fi";
import { HiOutlineSparkles } from "react-icons/hi2";
import { PiPushPinFill } from "react-icons/pi";
import { PostCard } from "../components/PostCard.jsx";
import { PostsAgeGate } from "../components/PostsAgeGate.jsx";
import { XArticlesSection } from "../components/XArticlesSection.jsx";
import { XRepostsSection } from "../components/XRepostsSection.jsx";
import { PostsNavigator } from "../components/PostsNavigator.jsx";
import { ReadingLibrary } from "../components/ReadingLibrary.jsx";
import { SectionHeading } from "../components/SectionHeading.jsx";
import { LiquidGlassLens } from "../components/liquid-glass/LiquidGlassLens.jsx";
import { LiquidGlassSelect } from "../components/liquid-glass/LiquidGlassSelect.jsx";
import { useDesktopLayout } from "../hooks/useDesktopLayout.js";
import { useSectionEntrance } from "../hooks/useSectionEntrance.js";
import { useXFeed } from "../hooks/useXFeed.js";
import { formatPostDate } from "../utils/date.js";
import { readReadingPreferences, saveReadingPreferences } from "../utils/feed-reading.js";
import { postExcerpt, postMonthKey, postMonths } from "../utils/posts.js";
import { pageShortcutsBlocked } from "../utils/keyboard.js";
import { preferredScrollBehavior } from "../utils/motion.js";
import { canPrefetch } from "../utils/network.js";
import { sharedPostFromSearch } from "../utils/post-sharing.js";
import { hasAgeConfirmation, rememberAgeConfirmation } from "../utils/age-confirmation.js";
import { xProfileUrl } from "../constants/site.js";
import "../styles/posts-route.css";

const STREAM_BATCH_SIZE = 8;

function focusReadingTarget(target, behavior = preferredScrollBehavior()) {
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start", behavior });
}

function PostControls({ postIndex, total, onChange, t }) {
  return (
    <div className="post-controls" role="group" aria-label={t.postNavigation}>
      <button type="button" onClick={() => onChange((postIndex - 1 + total) % total)} aria-label={t.prevPost}>
        <FiChevronLeft aria-hidden="true" />
      </button>
      <span className="post-position" aria-live="polite">
        {t.postNumber(postIndex + 1, total)}
      </span>
      <button type="button" onClick={() => onChange((postIndex + 1) % total)} aria-label={t.nextPost}>
        <FiChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}

export default function PostsPage(props) {
  const [confirmed, setConfirmed] = useState(hasAgeConfirmation);

  function confirmAge() {
    rememberAgeConfirmation();
    setConfirmed(true);
    // The confirmation button is removed; give keyboard readers a stable focus target.
    window.requestAnimationFrame(() => document.getElementById("page-heading")?.focus({ preventScroll: true }));
  }

  // Switching between shared and plain URLs keeps the gate mounted, but each
  // reader must initialize from its own history entry before scroll restoration.
  return confirmed ? (
    <PostsContent key={props.routeSearch} {...props} />
  ) : (
    <PostsAgeGate t={props.t} onConfirm={confirmAge} />
  );
}

function PostsContent({
  language,
  t,
  profile,
  onFeedReady,
  routeSearch = undefined,
  historyReading = null,
  rememberReading = undefined,
}) {
  const activeSearch = routeSearch ?? window.location.search;
  const sharedPost = useMemo(
    () => (historyReading ? null : sharedPostFromSearch(activeSearch)),
    [historyReading, activeSearch],
  );
  const [openedSharedKey, setOpenedSharedKey] = useState(null);
  const sharedKey = sharedPost ? `${sharedPost.type}:${sharedPost.id}` : null;
  const sharedPostOpened = Boolean(sharedKey && openedSharedKey === sharedKey);
  const [largeText, setLargeText] = useState(() =>
    historyReading ? Boolean(historyReading.largeText) : readReadingPreferences().largeText,
  );
  const [viewMode, setViewMode] = useState(() =>
    historyReading
      ? historyReading.viewMode === "stream"
        ? "stream"
        : "card"
      : sharedPost?.type === "post"
        ? "card"
        : readReadingPreferences().viewMode,
  );
  const [streamLimit, setStreamLimit] = useState(() =>
    Number.isSafeInteger(historyReading?.streamLimit)
      ? Math.max(STREAM_BATCH_SIZE, historyReading.streamLimit)
      : STREAM_BATCH_SIZE,
  );
  const [pendingStreamPost, setPendingStreamPost] = useState(null);
  const desktop = useDesktopLayout();
  const monthLabelId = useId();
  const sectionRef = useRef(null);
  useSectionEntrance(sectionRef);
  useEffect(() => {
    // Decorative glyphs must not compete with post photos on constrained links.
    if (!canPrefetch()) return undefined;
    let timer;
    const schedule = () => {
      timer = setTimeout(() => {
        if (canPrefetch()) import("../styles/post-font.css").catch(() => {});
      }, 3000);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", schedule);
    };
  }, []);
  const {
    posts,
    feedSource,
    feedLoading,
    feedUpdatedAt,
    previewIssue,
    retryDisabled,
    pinnedPost,
    pinState,
    postIndex,
    setPostIndex,
    retryFeed,
    articles,
    articleIndex,
    setArticleIndex,
    articleState,
    reposts,
    repostIndex,
    setRepostIndex,
    repostState,
    selectedPostId,
    selectedRepostId,
    selectedArticleId,
  } = useXFeed(historyReading, sharedPost);
  const readingRef = useRef(null);
  const indexRef = useRef(null);
  const currentPost = posts[Math.min(postIndex, Math.max(0, posts.length - 1))];
  const visibleStreamCount = Math.min(posts.length, Math.max(streamLimit, postIndex + 1));
  const streamPosts = useMemo(() => posts.slice(0, visibleStreamCount), [posts, visibleStreamCount]);
  const sharedCardExists =
    sharedPost &&
    (!feedLoading || feedSource !== "snapshot") &&
    (sharedPost.type === "post"
      ? sharedPost.id === pinnedPost?.id ||
        (viewMode === "stream"
          ? streamPosts.some((post) => post.id === sharedPost.id)
          : sharedPost.id === currentPost?.id)
      : sharedPost.type === "article"
        ? sharedPost.id === articles[articleIndex]?.id
        : sharedPost.id === reposts[repostIndex]?.repostId);
  const months = useMemo(() => postMonths(posts, language), [posts, language]);
  useEffect(() => {
    if (!sharedPost || !sharedCardExists || sharedPostOpened) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const card = document.getElementById(`${sharedPost.type}-${sharedPost.id}`);
      if (!card) return;
      focusReadingTarget(card, "instant");
      setOpenedSharedKey(sharedKey);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sharedPost, sharedKey, sharedCardExists, sharedPostOpened]);
  useLayoutEffect(() => {
    if (viewMode !== "stream" || !pendingStreamPost) return undefined;
    const frame = window.requestAnimationFrame(() => {
      focusReadingTarget(document.getElementById(`post-${pendingStreamPost}`));
      setPendingStreamPost(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [viewMode, pendingStreamPost]);
  useLayoutEffect(() => {
    rememberReading?.({
      postId: selectedPostId,
      repostId: selectedRepostId,
      articleId: selectedArticleId,
      largeText,
      viewMode,
      streamLimit,
    });
  }, [rememberReading, selectedPostId, selectedRepostId, selectedArticleId, largeText, viewMode, streamLimit]);
  useEffect(() => {
    if (!feedLoading) onFeedReady(true);
  }, [feedLoading, onFeedReady]);
  useEffect(() => {
    const strip = indexRef.current;
    const selected = strip?.querySelector('[aria-current="true"]');
    if (!strip || !selected) return;
    const left = selected.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
    const right = left + selected.offsetWidth;
    if (left < strip.scrollLeft || right > strip.scrollLeft + strip.clientWidth) {
      strip.scrollTo({ left: Math.max(0, left - (strip.clientWidth - selected.offsetWidth) / 2), behavior: "instant" });
    }
  }, [postIndex, posts, language, viewMode]);

  useEffect(() => {
    if (!desktop || viewMode !== "card" || posts.length < 2) return undefined;
    function handleKeyNavigation(event) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.shiftKey || pageShortcutsBlocked(event)) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(
          "a, button, input, textarea, select, video, audio, [contenteditable], [role=slider], [role=tablist], dialog, .media-lightbox, .glass-select-popup, #x-articles, #x-reposts",
        )
      ) {
        return;
      }
      event.preventDefault();
      setPostIndex((current) =>
        event.key === "ArrowLeft" ? (current - 1 + posts.length) % posts.length : (current + 1) % posts.length,
      );
    }
    window.addEventListener("keydown", handleKeyNavigation);
    return () => window.removeEventListener("keydown", handleKeyNavigation);
  }, [desktop, viewMode, posts.length, setPostIndex]);

  function changeReadingPost(index) {
    setPostIndex(index);
    // Keep the start of a new card in reach when leaving a long post halfway down.
    readingRef.current?.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() });
  }

  function queueStreamPost(index) {
    const id = posts[index]?.id;
    if (!id) return;
    setStreamLimit((limit) => Math.max(limit, index + 1));
    setPendingStreamPost(id);
  }

  function changeViewMode(mode) {
    if (mode === viewMode) return;
    setViewMode(mode);
    saveReadingPreferences({ largeText, viewMode: mode });
    if (mode === "stream" && postIndex > 0) queueStreamPost(postIndex);
    if (mode === "card") setPendingStreamPost(null);
  }

  function toggleLargeText() {
    setLargeText((current) => {
      const next = !current;
      saveReadingPreferences({ largeText: next, viewMode });
      return next;
    });
  }

  function chooseFromLibrary(type, index) {
    if (type === "posts") {
      setPostIndex(index);
      if (viewMode === "stream") {
        queueStreamPost(index);
        return;
      }
    }
    if (type === "articles") setArticleIndex(index);
    if (type === "reposts") setRepostIndex(index);
    window.requestAnimationFrame(() => {
      const target = document.getElementById(
        type === "pinned"
          ? "pinned-posts-heading"
          : type === "articles"
            ? "x-articles"
            : type === "reposts"
              ? "x-reposts"
              : "daily-posts-heading",
      );
      (target?.matches("h2") ? target : target?.querySelector("h2"))?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() });
    });
  }

  const previewMessage =
    previewIssue === "x_credential_missing"
      ? t.previewXCredentialMissing
      : previewIssue === "x_upstream_unavailable"
        ? t.previewXUnavailable
        : previewIssue === "snapshot_store_unconfigured"
          ? t.previewSnapshotStoreMissing
          : previewIssue === "snapshot_unavailable"
            ? t.previewSnapshotUnavailable
            : null;
  const statusText = feedLoading
    ? feedSource === "snapshot"
      ? t.feedLoading
      : t.feedRefreshing
    : feedSource === "snapshot"
      ? (previewMessage ?? t.feedUnavailable)
      : feedSource === "stale"
        ? t.feedStale
        : pinState === "stale"
          ? t.pinnedStale
          : null;
  const showRecovery = !feedLoading && (feedSource === "snapshot" || feedSource === "stale" || pinState === "stale");
  const profileUrl = xProfileUrl(profile.username);

  return (
    <div className={`posts-section${largeText ? " is-reading-large" : ""}`} id="posts" ref={sectionRef}>
      <PostsNavigator
        t={t}
        pinnedCount={pinnedPost ? 1 : 0}
        postCount={posts.length}
        articleCount={articles.length}
        repostCount={reposts.length}
        largeText={largeText}
        onToggleText={toggleLargeText}
        library={
          <ReadingLibrary
            t={t}
            language={language}
            posts={posts}
            articles={articles}
            reposts={reposts}
            pinnedPost={pinnedPost}
            onChoose={chooseFromLibrary}
          />
        }
      />
      <div className="posts-flow">
        {sharedPost && !sharedPostOpened && !sharedCardExists && (
          <p className="feed-status" role="status">
            {feedLoading
              ? sharedPost.type === "article"
                ? t.sharedArticleLoading
                : t.sharedPostLoading
              : sharedPost.type === "article"
                ? t.sharedArticleUnavailable
                : t.sharedPostUnavailable}
          </p>
        )}
        {statusText && (
          <div className={`feed-status${feedLoading ? " is-loading" : ""}`} role="status">
            <FiRefreshCw aria-hidden="true" />
            <div className="feed-status-copy">
              <span>{statusText}</span>
              {feedSource === "stale" && feedUpdatedAt && (
                <small>
                  {t.lastFetched}
                  {formatPostDate(new Date(feedUpdatedAt).toISOString(), language)}
                </small>
              )}
            </div>
            {showRecovery && (
              <div className="feed-status-actions">
                <button type="button" onClick={retryFeed} disabled={retryDisabled || feedLoading}>
                  {t.retry}
                </button>
                <a href={profileUrl} target="_blank" rel="noopener noreferrer">
                  {t.visitX}
                  <FaArrowRight aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        )}
        <section className="posts-group" aria-labelledby="pinned-posts-heading">
          <SectionHeading icon={PiPushPinFill} number="01" kicker="A NOTE TO KEEP" id="pinned-posts-heading">
            {t.pinnedHeading}
          </SectionHeading>
          {pinnedPost ? (
            <PostCard
              key={pinnedPost.id}
              post={pinnedPost}
              feedSource={pinState}
              language={language}
              t={t}
              profile={profile}
              label={pinState === "stale" ? (feedLoading ? t.feedRefreshing : t.pinnedStale) : undefined}
              priorityMedia
            />
          ) : (
            <div
              className={`pinned-placeholder${pinState === "loading" ? " pinned-placeholder-loading" : ""}`}
              role="status"
            >
              <span>
                {pinState === "loading" ? t.pinnedLoading : pinState === "none" ? t.pinnedNone : t.pinnedUnavailable}
              </span>
              {pinState === "loading" && (
                <div className="post-skeleton" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <div />
                </div>
              )}
              {pinState === "unavailable" && feedSource !== "snapshot" && (
                <div className="feed-status-actions">
                  <button type="button" onClick={retryFeed} disabled={retryDisabled || feedLoading}>
                    {t.retry}
                  </button>
                  <a href={profileUrl} target="_blank" rel="noopener noreferrer">
                    {t.visitX}
                    <FaArrowRight aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          )}
        </section>
        <section className="posts-group" id="latest-posts" aria-labelledby="daily-posts-heading">
          <div className="posts-daily-heading">
            <SectionHeading icon={HiOutlineSparkles} number="02" kicker="EVERYDAY MOMENTS" id="daily-posts-heading">
              {t.postsHeading}
            </SectionHeading>
            {posts.length > 0 && (
              <div className="post-view-switch" role="group" aria-label={t.postsViewModeLabel} data-glass-host="">
                <LiquidGlassLens value={viewMode} />
                {[
                  ["card", t.postsViewCard],
                  ["stream", t.postsViewStream],
                ].map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    data-glass-option=""
                    aria-pressed={viewMode === mode}
                    onClick={() => changeViewMode(mode)}
                  >
                    {viewMode === mode && (
                      <span className="glass-lens-highlight" data-glass-highlight="" aria-hidden="true" />
                    )}
                    <span className="glass-lens-label">{label}</span>
                  </button>
                ))}
              </div>
            )}
            {months.length > 1 && (
              <div className="post-month-picker">
                <FiCalendar aria-hidden="true" />
                <span id={monthLabelId}>{t.choosePostMonth}</span>
                <LiquidGlassSelect
                  labelId={monthLabelId}
                  options={months}
                  value={postMonthKey(currentPost)}
                  onChange={(key) => {
                    const month = months.find((item) => item.key === key);
                    if (!month) return;
                    setPostIndex(month.index);
                    if (viewMode === "stream") queueStreamPost(month.index);
                  }}
                />
              </div>
            )}
          </div>
          {viewMode === "card" && posts.length > 1 && (
            <div className="post-index" ref={indexRef} role="group" aria-label={t.postsIndexLabel}>
              {posts.map((post, index) => (
                <button
                  key={post.id}
                  className={`post-index-button${index === postIndex ? " is-active" : ""}`}
                  type="button"
                  aria-current={index === postIndex ? "true" : undefined}
                  onClick={() => setPostIndex(index)}
                >
                  <span>{t.postNumber(index + 1, posts.length)}</span>
                  <time dateTime={post.created_at}>{formatPostDate(post.created_at, language)}</time>
                  <span className="post-index-excerpt">{postExcerpt(post, t)}</span>
                </button>
              ))}
            </div>
          )}
          <div className="post-reading" ref={readingRef}>
            {viewMode === "stream" && streamPosts.length > 0 ? (
              <div className="post-stream">
                {streamPosts.map((post, index) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    feedSource={feedSource}
                    label={feedLoading && feedSource === "stale" ? t.feedRefreshing : undefined}
                    language={language}
                    t={t}
                    profile={profile}
                    priorityMedia={!pinnedPost && index === 0}
                    deferVideo
                  />
                ))}
                {visibleStreamCount < posts.length && (
                  <button
                    className="post-stream-more"
                    type="button"
                    onClick={() => {
                      setStreamLimit(visibleStreamCount + STREAM_BATCH_SIZE);
                      setPendingStreamPost(posts[visibleStreamCount].id);
                    }}
                  >
                    {t.postsStreamMore(posts.length - visibleStreamCount)}
                  </button>
                )}
              </div>
            ) : currentPost ? (
              <PostCard
                key={currentPost.id}
                post={currentPost}
                feedSource={feedSource}
                label={feedLoading && feedSource === "stale" ? t.feedRefreshing : undefined}
                language={language}
                t={t}
                profile={profile}
                nextPost={posts.length > 1 ? posts[(postIndex + 1) % posts.length] : null}
                priorityMedia={!pinnedPost}
              />
            ) : (
              <div className="pinned-placeholder feed-empty" role="status">
                <span>{feedLoading ? t.feedRefreshing : t.feedEmpty}</span>
                {!feedLoading && (
                  <a href={profileUrl} target="_blank" rel="noopener noreferrer">
                    {t.visitX}
                    <FaArrowRight aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
            {viewMode === "card" && posts.length > 1 && (
              <PostControls postIndex={postIndex} total={posts.length} onChange={changeReadingPost} t={t} />
            )}
          </div>
        </section>
        <XRepostsSection
          reposts={reposts}
          repostIndex={repostIndex}
          setRepostIndex={setRepostIndex}
          repostState={repostState}
          feedLoading={feedLoading}
          retryDisabled={retryDisabled}
          retryFeed={retryFeed}
          language={language}
          t={t}
          profile={profile}
        />
        <XArticlesSection
          articles={articles}
          articleIndex={articleIndex}
          setArticleIndex={setArticleIndex}
          articleState={articleState}
          feedLoading={feedLoading}
          retryDisabled={retryDisabled}
          retryFeed={retryFeed}
          language={language}
          t={t}
          profile={profile}
        />
      </div>
    </div>
  );
}
