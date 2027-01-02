"use client";

import { useEffect } from "react";

const question = "You have changes that are not saved. Leave without saving?";

/** While there are unsaved changes, asks before the page is left: by a link, a button, Back, a reload or closing the tab. */
export function useUnsaved(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;

    const close = (e: BeforeUnloadEvent) => e.preventDefault(); // the browser asks in its own words
    const click = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey || window.confirm(question)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Log out is a form of its own.
    const submit = (e: SubmitEvent) => {
      if ((e.target as Element).closest("main, dialog") || window.confirm(question)) return;
      e.preventDefault();
      e.stopPropagation();
    };

    // A second entry of this page in the history: Back first lands on the page itself, where we can ask.
    let leaving = false;
    window.history.pushState(window.history.state, "", window.location.href);
    const back = (e: PopStateEvent) => {
      if (leaving) return;
      e.stopImmediatePropagation(); // Next.js does not need to know: the page is the same
      if (window.confirm(question)) {
        leaving = true;
        window.removeEventListener("beforeunload", close); // one question is enough
        window.history.back();
      } else window.history.pushState(window.history.state, "", window.location.href);
    };

    window.addEventListener("beforeunload", close);
    window.addEventListener("popstate", back, true);
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    return () => {
      window.removeEventListener("beforeunload", close);
      window.removeEventListener("popstate", back, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
    };
  }, [unsaved]);
}
