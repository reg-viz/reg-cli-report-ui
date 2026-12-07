/**
 * Focusable Elements - Browser Compatibility Table https://allyjs.io/data-tables/focusable.html
 *
 * Elements with `tabindex="-1"` are left out, as Tab leaves them out: the filter results are
 * options of the filter box, which keeps focus, so the sidebar's arrow keys must skip them too.
 */
const FOCUSABLE_SELECTOR = [
  ...['button', 'keygen', 'select', 'textarea'].map(
    (s) => `${s}:not(:disabled)`,
  ),
  'input:not(:disabled):not([type="hidden"]):not([type="file"])',
  'details > summary',
  'a[href]:not([rel="ignore"])',
  'area[href]',
  '[tabindex]:not([disabled]):not([tabindex=""])',
  '[contenteditable]',
  'iframe',
  'audio',
  'video',
]
  .map((s) => `${s}:not([tabindex="-1"])`)
  .join(',');

export const findFocusable = (element: HTMLElement): HTMLElement[] => {
  const { childNodes } = element;
  let nodes: HTMLElement[] = [];

  for (let i = 0; i < childNodes.length; i += 1) {
    const node = childNodes[i];

    if (!(node instanceof HTMLElement) || node.hidden) {
      continue;
    }

    if (node.matches(FOCUSABLE_SELECTOR)) {
      nodes.push(node);
    } else {
      nodes = [...nodes, ...findFocusable(node)];
    }
  }

  return nodes;
};

export const findFirstFocusable = (
  element: HTMLElement,
): HTMLElement | null => {
  const { childNodes } = element;

  for (let i = 0; i < childNodes.length; i += 1) {
    const node = childNodes[i];

    if (!(node instanceof HTMLElement) || node.hidden) {
      continue;
    }

    if (node.matches(FOCUSABLE_SELECTOR)) {
      return node;
    }

    const found = findFirstFocusable(node);
    if (found != null) {
      return found;
    }
  }

  return null;
};

export const findLastFocusable = (element: HTMLElement): HTMLElement | null => {
  const { childNodes } = element;

  for (let i = childNodes.length - 1; i >= 0; i -= 1) {
    const node = childNodes[i];

    if (!(node instanceof HTMLElement) || node.hidden) {
      continue;
    }

    if (node.matches(FOCUSABLE_SELECTOR)) {
      return node;
    }

    const found = findLastFocusable(node);
    if (found != null) {
      return found;
    }
  }

  return null;
};
