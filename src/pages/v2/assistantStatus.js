/**
 * What Erevna is doing, shared with anything that wants to show it.
 *
 * The companion in the hero and the terminal in the Ask section are far
 * apart in the tree and have no common owner but the page itself. Lifting
 * this into a context would re-render every section between them on each
 * token; this is three lines of subscription instead, and only the pieces
 * that actually care re-render.
 */

/** 'idle' | 'loading' (pulling the model) | 'thinking' (generating) */
let status = 'idle';
const listeners = new Set();

export function getAssistantStatus() {
  return status;
}

export function setAssistantStatus(next) {
  if (next === status) return;
  status = next;
  listeners.forEach((fn) => fn(status));
}

export function subscribeAssistantStatus(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
