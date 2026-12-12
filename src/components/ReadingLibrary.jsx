import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FiArrowUpRight, FiBookOpen, FiFeather, FiRepeat, FiSearch, FiX } from "react-icons/fi";
import { PiPushPinFill } from "react-icons/pi";
import { formatPostDate } from "../utils/date.js";
import { postExcerpt } from "../utils/posts.js";
import { pageShortcutsBlocked } from "../utils/keyboard.js";
import { normalizeReadingQuery, readingEntryDate, readingEntryText } from "../utils/reading-search.js";
import { LiquidGlassLens } from "./liquid-glass/LiquidGlassLens.jsx";
import { LiquidGlassSurface } from "./liquid-glass/LiquidGlassSurface.jsx";

const RESULT_BATCH_SIZE = 20;

// The library selects existing readers; it never creates a second feed or changes
// the independent daily-post and Article reading positions.
export function ReadingLibrary({ t, language, posts, articles, reposts = [], pinnedPost, onChoose }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(RESULT_BATCH_SIZE);
  const dialogRef = useRef(null);
  const searchRef = useRef(null);
  const entries = useMemo(() => {
    if (!open) return [];
    return [
      ...(pinnedPost ? [{ type: "pinned", item: pinnedPost, index: 0 }] : []),
      ...posts.map((item, index) => ({ type: "posts", item, index })),
      ...reposts.map((item, index) => ({ type: "reposts", item, index })),
      ...articles.map((item, index) => ({ type: "articles", item, index })),
    ].map((entry) => ({ ...entry, searchText: readingEntryText(entry.item, language) }));
  }, [open, posts, articles, reposts, pinnedPost, language]);

  const filterCounts = {
    all: entries.length,
    posts: (pinnedPost ? 1 : 0) + posts.length,
    articles: articles.length,
    reposts: reposts.length,
  };
  const results = useMemo(() => {
    const needle = normalizeReadingQuery(query);
    return entries.filter(({ type, searchText }) => {
      const group = type === "pinned" ? "posts" : type;
      return (filter === "all" || group === filter) && searchText.includes(needle);
    });
  }, [entries, filter, query]);

  function updateSearch(text, group = filter) {
    setLimit(RESULT_BATCH_SIZE);
    setQuery(text);
    setFilter(group);
  }

  function showMore() {
    setLimit(limit + RESULT_BATCH_SIZE);
    window.requestAnimationFrame(() => {
      dialogRef.current?.querySelectorAll(".library-result")[limit]?.focus();
    });
  }

  useEffect(() => {
    function handleShortcut(event) {
      if (open || event.key !== "/" || pageShortcutsBlocked(event)) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [open]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (open) {
      dialog.showModal();
      searchRef.current?.focus();
    } else if (dialog.open) dialog.close();
  }, [open]);

  function choose(entry) {
    // Close synchronously so native focus restoration happens before the reader
    // focuses its heading. This also keeps Escape and result activation distinct.
    dialogRef.current.close();
    setOpen(false);
    onChoose(entry.type, entry.index);
  }

  function keepFocusInDrawer(event) {
    if (event.key !== "Tab") return;
    const controls = Array.from(
      event.currentTarget.querySelectorAll("button:not(:disabled), input:not(:disabled)"),
    ).filter((element) => element.getClientRects().length > 0);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return (
    <>
      <button
        className="reading-library-trigger"
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-glass-host=""
      >
        <LiquidGlassSurface variant="button" material="tinted" />
        <FiSearch aria-hidden="true" />
        <span>{t.libraryOpen}</span>
        <kbd className="library-shortcut-kbd" aria-hidden="true">
          /
        </kbd>
        <FiArrowUpRight aria-hidden="true" />
      </button>
      <dialog
        className="reading-library"
        ref={dialogRef}
        aria-labelledby="reading-library-heading"
        data-glass-host=""
        onClose={() => {
          setOpen(false);
          setLimit(RESULT_BATCH_SIZE);
        }}
        onKeyDown={keepFocusInDrawer}
      >
        <LiquidGlassSurface variant="dialog" />
        <div className="reading-library-body">
          <div className="library-heading">
            <div>
              <span className="desk-eyebrow">THE STORY DRAWER</span>
              <h2 id="reading-library-heading">{t.libraryHeading}</h2>
            </div>
            <button
              type="button"
              className="library-close"
              aria-label={t.libraryClose}
              data-glass-host=""
              onClick={() => setOpen(false)}
            >
              <LiquidGlassSurface variant="button" material="clear" />
              <FiX aria-hidden="true" />
            </button>
          </div>
          <p className="library-intro">{t.libraryIntro}</p>
          <label className="library-search" data-glass-host="">
            <LiquidGlassSurface variant="input" droplet={query ? "apart" : "merged"} />
            <FiSearch aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => updateSearch(event.target.value)}
              placeholder={t.librarySearchHint}
              aria-label={t.librarySearch}
              aria-controls="library-results"
            />
            <button
              type="button"
              className="library-search-clear"
              data-glass-drop=""
              aria-label={t.libraryReset}
              tabIndex={query ? 0 : -1}
              aria-hidden={!query || undefined}
              onClick={(event) => {
                event.preventDefault();
                updateSearch("");
                searchRef.current?.focus();
              }}
            >
              <FiX aria-hidden="true" />
            </button>
          </label>
          <div className="library-filters" role="group" aria-label={t.libraryFilter} data-glass-host="">
            <LiquidGlassLens value={filter} />
            {["all", "posts", "reposts", "articles"].map((id, index) => (
              <button
                key={id}
                type="button"
                data-glass-option=""
                aria-pressed={filter === id}
                onClick={() => updateSearch(query, id)}
              >
                {filter === id && <span className="glass-lens-highlight" data-glass-highlight="" aria-hidden="true" />}
                <span className="glass-lens-label">
                  <span>{t.libraryFilters[index]}</span>
                  <small aria-hidden="true">{filterCounts[id]}</small>
                </span>
              </button>
            ))}
            <span role="status" aria-live="polite" data-glass-skip="">
              {t.libraryResults(results.length)}
            </span>
          </div>
          <div className="library-results" id="library-results">
            {!open ? null : results.length === 0 ? (
              <div className="library-empty">
                <FiBookOpen aria-hidden="true" />
                <p>{entries.length === 0 ? t.libraryUnavailable : t.libraryEmpty}</p>
                {(query || filter !== "all") && (
                  <button type="button" onClick={() => updateSearch("", "all")}>
                    {t.libraryReset}
                  </button>
                )}
              </div>
            ) : (
              <ul>
                {results.slice(0, limit).map((entry) => {
                  const { type, item } = entry;
                  const Icon =
                    type === "articles"
                      ? FiFeather
                      : type === "reposts"
                        ? FiRepeat
                        : type === "pinned"
                          ? PiPushPinFill
                          : FiBookOpen;
                  return (
                    <li key={`${type}-${item.repostId ?? item.id}`}>
                      <button type="button" className="library-result" onClick={() => choose(entry)}>
                        <span className={`library-result-icon library-result-${type}`}>
                          <Icon aria-hidden="true" />
                        </span>
                        <span className="library-result-copy">
                          <small>
                            {type === "pinned"
                              ? t.quickNavPinned
                              : type === "articles"
                                ? t.quickNavArticles
                                : type === "reposts"
                                  ? t.repostsHeading
                                  : t.quickNavDaily}
                          </small>
                          <strong>{item.title || postExcerpt(item, t)}</strong>
                          <time dateTime={readingEntryDate(type, item)}>
                            {formatPostDate(readingEntryDate(type, item), language)}
                          </time>
                        </span>
                        <FiArrowUpRight aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {results.length > limit && (
              <button type="button" className="library-more" onClick={showMore}>
                {t.libraryMore}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
