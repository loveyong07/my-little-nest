import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiCheck, FiChevronDown } from "react-icons/fi";
import { useLiquidGlassCore } from "./loader.js";

function computePopupPlacement(trigger) {
  const rect = trigger.getBoundingClientRect();
  const minWidth = Math.max(168, rect.width);
  const maxWidth = Math.max(168, window.innerWidth - 16);
  const width = Math.min(minWidth, maxWidth);
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  const openAbove = spaceBelow < 210 && spaceAbove > spaceBelow;
  return {
    left,
    top: openAbove ? rect.top - 10 : rect.bottom + 10,
    width,
    anchorHeight: rect.height || 40,
    side: openAbove ? "top" : "bottom",
    maxHeight: Math.max(140, Math.min(288, openAbove ? spaceAbove - 10 : spaceBelow - 10)),
  };
}

// Both renderers share a single focus owner, listbox and keyboard model.
// The optional WebGL module adds only the two decorative glass layers.
function WithGlass({ core, render }) {
  const popup = core.useGlassPopup({ matchWidth: false, tempo: "quick" });
  return render(<core.GlassPopupAnchor popup={popup} />, <core.GlassPopupSurface popup={popup} />);
}

export function LiquidGlassSelect({
  id = undefined,
  labelId = undefined,
  ariaLabel = undefined,
  options,
  value,
  onChange,
  className = "",
}) {
  const core = useLiquidGlassCore();
  const listId = useId();
  const triggerRef = useRef(null);
  const popupRef = useRef(null);
  const exitTimerRef = useRef(0);
  const [open, setOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((item) => item.key === value),
    ),
  );
  const [placement, setPlacement] = useState({
    left: 0,
    top: 0,
    width: 180,
    anchorHeight: 40,
    side: "bottom",
    maxHeight: 260,
  });

  const updatePlacement = useCallback(() => {
    if (!triggerRef.current) return;
    setPlacement(computePopupPlacement(triggerRef.current));
  }, []);

  const openMenu = useCallback(
    (initialIndex = null) => {
      window.clearTimeout(exitTimerRef.current);
      setEnding(false);
      updatePlacement();
      const idx =
        initialIndex !== null
          ? initialIndex
          : Math.max(
              0,
              options.findIndex((item) => item.key === value),
            );
      setHighlightedIndex(idx);
      triggerRef.current?.focus({ preventScroll: true });
      setOpen(true);
    },
    [options, updatePlacement, value],
  );

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      if (!open || ending) return;
      if (restoreFocus) triggerRef.current?.focus();
      setOpen(false);
      if (!core) {
        setEnding(false);
        return;
      }
      setEnding(true);
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = window.setTimeout(() => {
        setEnding(false);
      }, 280);
    },
    [open, ending, core],
  );

  useEffect(() => () => window.clearTimeout(exitTimerRef.current), []);

  useEffect(() => {
    if (!ending || !popupRef.current) return undefined;
    const node = popupRef.current;
    const handleDone = (event) => {
      if (event.target instanceof Element && event.target.hasAttribute("data-glass-hold")) {
        window.clearTimeout(exitTimerRef.current);
        setEnding(false);
      }
    };
    node.addEventListener("animationend", handleDone);
    node.addEventListener("animationcancel", handleDone);
    return () => {
      node.removeEventListener("animationend", handleDone);
      node.removeEventListener("animationcancel", handleDone);
    };
  }, [ending]);

  useLayoutEffect(() => {
    if (!open || ending) return undefined;
    updatePlacement();
    window.addEventListener("resize", updatePlacement, { passive: true });
    window.addEventListener("scroll", updatePlacement, { passive: true });
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement);
    };
  }, [open, ending, updatePlacement]);

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      closeMenu(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        closeMenu(true);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeMenu]);

  useLayoutEffect(() => {
    if (!open) return;
    const option = popupRef.current?.querySelector("[data-highlighted]");
    const list = option?.parentElement;
    if (list && list.scrollHeight > list.clientHeight) option.scrollIntoView({ block: "nearest" });
  }, [open, highlightedIndex]);

  function handleSelect(nextKey) {
    if (nextKey !== value) onChange(nextKey);
    closeMenu(true);
  }

  function handleTriggerKeyDown(event) {
    if (event.key === "Tab") {
      closeMenu(false);
      return;
    }
    if (!options.length) return;
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openMenu();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        openMenu(options.length - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        openMenu(0);
      } else if (event.key === "End") {
        event.preventDefault();
        openMenu(options.length - 1);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((current) => (current + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((current) => (current - 1 + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setHighlightedIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setHighlightedIndex(options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const chosen = options[highlightedIndex];
      if (chosen) handleSelect(chosen.key);
    }
  }

  const selected = options.find((item) => item.key === value) ?? options[0];
  const optionId = (index) => listId + "-option-" + index;

  function renderControls(anchor = null, surface = null) {
    return (
      <>
        <button
          id={id}
          ref={triggerRef}
          type="button"
          className="glass-select-trigger"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && options[highlightedIndex] ? optionId(highlightedIndex) : undefined}
          aria-labelledby={labelId}
          aria-label={labelId ? undefined : ariaLabel}
          data-glass-host={anchor ? "" : undefined}
          onClick={() => (open ? closeMenu(false) : openMenu())}
          onKeyDown={handleTriggerKeyDown}
          onBlur={() => closeMenu(false)}
        >
          {anchor}
          <span className="glass-select-value">{selected?.label ?? ""}</span>
          <FiChevronDown className="glass-select-chevron" aria-hidden="true" />
        </button>
        {(open || ending) &&
          createPortal(
            <div
              ref={popupRef}
              className="glass-select-popup"
              data-glass-popup=""
              data-glass-off={surface ? undefined : ""}
              data-glass-skip={surface ? "" : undefined}
              data-open={open ? "" : undefined}
              data-ending-style={ending ? "" : undefined}
              inert={ending}
              data-side={placement.side}
              onMouseDown={(event) => event.preventDefault()}
              style={{
                left: `${placement.left}px`,
                top: `${placement.top}px`,
                width: `${placement.width}px`,
                "--anchor-height": `${placement.anchorHeight}px`,
              }}
            >
              {surface}
              <div
                id={listId}
                className="glass-select-listbox"
                role="listbox"
                aria-labelledby={labelId}
                aria-label={labelId ? undefined : ariaLabel}
                style={{ maxHeight: `${placement.maxHeight}px` }}
              >
                {options.map((option, index) => {
                  const isSelected = option.key === value;
                  return (
                    <button
                      key={option.key}
                      id={optionId(index)}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      data-value={option.key}
                      aria-selected={isSelected}
                      data-highlighted={index === highlightedIndex ? "" : undefined}
                      data-selected={isSelected ? "" : undefined}
                      style={{ "--glass-i": index }}
                      className="glass-select-option"
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onClick={() => handleSelect(option.key)}
                    >
                      <span>{option.label}</span>
                      {isSelected && <FiCheck className="glass-select-check" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return (
    <div className={`glass-select-root ${className}`.trim()}>
      {core ? <WithGlass core={core} render={renderControls} /> : renderControls()}
    </div>
  );
}
