"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { Popup as Words } from "@perfume/shared/site";
import { SiteLink } from "@/components/site-link";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const KEY = "sporshiya-popup";
const WAIT = 1500; // the page is there first
/** A customer who pays, or looks at an order or their account, is not disturbed. */
const QUIET = /^\/(checkout|account|order)(\/|$)/;
/** Something else is open, or the customer is typing. */
const busy = () => !!document.querySelector('[role="dialog"]') || !!document.activeElement?.matches("input, textarea, select");

/** The owner's popup. Each visitor sees it once: their own browser remembers it. */
export function Popup({ popup }: { popup: Words }) {
  const { title, text, button, link, picture, alt } = popup;
  const quiet = QUIET.test(usePathname());
  const [open, setOpen] = useState(false);
  const mark = `${title}|${picture}`; // another headline or picture is another popup

  useEffect(() => {
    if (quiet) return;
    const look = () => {
      if (busy()) return;
      clearInterval(timer);
      try {
        if (localStorage.getItem(KEY) === mark) return;
        localStorage.setItem(KEY, mark);
      } catch {
        return; // a browser that remembers nothing would show it on every page
      }
      setOpen(true);
    };
    const timer = setInterval(look, WAIT);
    return () => clearInterval(timer);
  }, [quiet, mark]);

  return (
    <Dialog open={open && !quiet} onOpenChange={setOpen}>
      <DialogContent
        closeClassName="top-3 right-3 z-10 size-11 border bg-background hover:bg-soft md:top-4 md:right-4"
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
        className={`flex max-h-[calc(100dvh-2rem)] gap-0 p-0 ${picture ? "sm:max-w-md md:max-w-[45rem]" : "sm:max-w-md"}`}
        {...(!text && { "aria-describedby": undefined })}
      >
        <div className={`min-w-0 flex-1 overflow-y-auto ${picture ? "md:grid md:min-h-[26.25rem] md:grid-cols-[4fr_5fr]" : ""}`}>
          {picture && (
            <div className="relative aspect-video max-h-[40dvh] w-full bg-soft md:aspect-auto md:max-h-none">
              {/* eslint-disable-next-line @next/next/no-img-element -- one size, and only loaded when it opens */}
              <img src={picture} alt={alt} className="absolute inset-0 size-full object-cover" />
            </div>
          )}
          <div className={`flex flex-col justify-center px-5 pb-6 md:px-8 ${picture ? "pt-5 md:py-16" : "pt-16 md:pb-8"}`}>
            <DialogTitle className="type-h2 break-words">{title}</DialogTitle>
            {text && <DialogDescription className="mt-3 break-words whitespace-pre-line">{text}</DialogDescription>}
            {link && <SiteLink href={link} onClick={() => setOpen(false)} className="btn btn-solid mt-5 w-full">{button}</SiteLink>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
