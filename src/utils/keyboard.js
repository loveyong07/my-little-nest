// The native search dialog and the portalled tip/media dialogs own the keyboard
// while open. A combobox with an expanded list owns it until dismissal too.
export function pageShortcutsBlocked(event) {
  return (
    event.defaultPrevented ||
    event.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    Boolean(
      document.querySelector(
        'dialog[open], [role="dialog"][aria-modal="true"], [role="combobox"][aria-expanded="true"]',
      ),
    )
  );
}
