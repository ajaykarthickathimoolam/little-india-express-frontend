"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  installNavigationLoading,
  isPageLoading,
  navigationStartedFrom,
  startNavigation,
  stopNavigation,
  subscribePageLoading,
} from "@/lib/page-loading";

function samePageLink(anchor: HTMLAnchorElement) {
  if (anchor.target && anchor.target !== "_self") {
    return true;
  }
  if (anchor.hasAttribute("download")) {
    return true;
  }
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
    return true;
  }
  const next = new URL(anchor.href, window.location.href);
  if (next.origin !== window.location.origin) {
    return true;
  }
  return next.pathname === window.location.pathname && next.search === window.location.search;
}

export function RouteLoadingBar() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);

  useEffect(() => {
    installNavigationLoading();
    const sync = () => setActive(isPageLoading());
    sync();
    return subscribePageLoading(sync);
  }, []);

  useEffect(() => {
    stopNavigation();
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest("a");
      if (!(anchor instanceof HTMLAnchorElement) || samePageLink(anchor)) {
        return;
      }
      startNavigation();
    }

    function onSubmit(event: SubmitEvent) {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || form.target === "_blank") {
        return;
      }
      startNavigation();
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  useEffect(() => {
    if (!active) {
      return;
    }
    const started = navigationStartedFrom();
    const timer = window.setInterval(() => {
      if (window.location.href !== started) {
        stopNavigation();
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [active]);

  return (
    <div
      className={`route-loading ${active ? "is-active" : ""}`}
      role="progressbar"
      aria-hidden={!active}
      aria-valuetext={active ? "Loading" : undefined}
      aria-label="Loading"
    />
  );
}
