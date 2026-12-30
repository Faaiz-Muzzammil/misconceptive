"use client";

import { useEffect, useSyncExternalStore } from "react";

/** The part of the browser's Navigation API we read. It only counts pages of this site. */
interface NavigationLike extends EventTarget {
  canGoBack: boolean;
  canGoForward: boolean;
}

const navigationApi = () => (window as unknown as { navigation?: NavigationLike }).navigation;

function subscribeHistory(cb: () => void) {
  const nav = navigationApi();
  // Next changes the address inside an insertion effect, and this event fires
  // at that moment. React allows no updates there, so wait until it is done.
  const later = () => queueMicrotask(cb);
  nav?.addEventListener("currententrychange", later);
  window.addEventListener("pageshow", cb);
  return () => {
    nav?.removeEventListener("currententrychange", later);
    window.removeEventListener("pageshow", cb);
  };
}

/** Whether this site has an earlier or a later page to go to. Both false on browsers that cannot say. */
export function usePageHistory() {
  const back = useSyncExternalStore(subscribeHistory, () => navigationApi()?.canGoBack ?? false, () => false);
  const forward = useSyncExternalStore(subscribeHistory, () => navigationApi()?.canGoForward ?? false, () => false);
  return { back, forward };
}

/** A step inside one page. A function takes the step, null turns the button off, undefined uses the page history. */
export type Step = (() => void) | null | undefined;
interface Steps {
  back?: Step;
  forward?: Step;
}

const NONE: Steps = {};
let steps: Steps = NONE;
const listeners = new Set<() => void>();

function publish(next: Steps) {
  steps = next;
  listeners.forEach((l) => l());
}

/**
 * Screens that live on one address (the case room, joining, the case builder)
 * hand their own steps to the Back and Forward buttons, so Back leaves a
 * conversation before it leaves the case.
 */
export function useStepNav({ back, forward }: Steps) {
  useEffect(() => {
    publish({ back, forward });
  });
  useEffect(() => () => publish(NONE), []);
}

export function useSteps(): Steps {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => steps,
    () => NONE,
  );
}
