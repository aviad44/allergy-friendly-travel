import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  OPEN_CONSENT_EVENT,
  hasGlobalPrivacyControl,
  readConsent,
  saveConsent,
} from "@/utils/consent";

// Cookie / tracking consent banner (2026-12-31). Nothing optional loads
// until the visitor picks: see index.html and src/utils/consent.ts.
//
// - "Accept all" and "Reject all" are the same size and style (no nudging).
// - "Choose" opens per-category switches, both off by default.
// - The footer's "Cookie settings" and "Do Not Sell or Share" links reopen it
//   at any time (OPEN_CONSENT_EVENT), so a choice can be withdrawn as easily
//   as it was given.
// - Global Privacy Control keeps advertising off and its switch disabled.
// - Not shown to the prerender bot (navigator.webdriver), so it never ends
//   up in the static HTML Google indexes.
export const ConsentBanner = () => {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);
  const gpc = hasGlobalPrivacyControl();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.webdriver === true) return;
    const stored = readConsent();
    if (!stored) setOpen(true);

    const reopen = () => {
      const current = readConsent();
      setAnalytics(current?.analytics ?? false);
      setAds(current?.ads ?? false);
      setDetails(true);
      setOpen(true);
      // Move focus to the panel so keyboard and screen-reader users land on it.
      setTimeout(() => headingRef.current?.focus(), 0);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  if (!open) return null;

  const choose = (a: boolean, d: boolean) => {
    saveConsent(a, d);
    setOpen(false);
    setDetails(false);
  };

  return (
    <div
      role="region"
      aria-labelledby="consent-banner-title"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-gray-200 bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.08)]"
    >
      <div className="container mx-auto max-w-4xl px-4 py-4">
        <h2
          id="consent-banner-title"
          ref={headingRef}
          tabIndex={-1}
          className="mb-1 text-base font-semibold text-gray-900 outline-none"
        >
          Your privacy choices
        </h2>
        <p className="text-sm text-gray-700">
          We'd like to use Google Analytics to see how the site is used, and the Meta Pixel to measure our
          Facebook and Instagram ads. Both are off unless you turn them on. Pages you visit here can relate to
          food allergies, so these tools could learn that you are interested in that topic. You can change
          your choice any time from "Cookie settings" at the bottom of every page.{" "}
          <Link to="/privacy/#cookies" className="text-blue-700 underline">
            Privacy Policy
          </Link>
        </p>
        {gpc && (
          <p className="mt-2 text-xs text-gray-600">
            Your browser sends a Global Privacy Control signal, so advertising tracking stays off.
          </p>
        )}

        {details && (
          <div className="mt-3 space-y-3 rounded-md border border-gray-200 p-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-gray-900" id="consent-necessary">Necessary</p>
                <p className="text-xs text-gray-600">
                  Remembers this choice and your stay dates on this device. Always on, never used for tracking.
                </p>
              </div>
              <Switch checked disabled aria-labelledby="consent-necessary" />
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-gray-900" id="consent-analytics">Analytics (Google Analytics 4)</p>
                <p className="text-xs text-gray-600">
                  Counts visits, pages viewed and clicks to booking sites, so we know which guides help.
                </p>
              </div>
              <Switch checked={analytics} onCheckedChange={setAnalytics} aria-labelledby="consent-analytics" />
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-gray-900" id="consent-ads">Advertising (Meta Pixel)</p>
                <p className="text-xs text-gray-600">
                  Tells Meta which pages and searches people reach from our Facebook and Instagram ads. Turning
                  this off is also your choice to opt out of the "sale" or "sharing" of personal information
                  under US state privacy laws.
                </p>
              </div>
              <Switch
                checked={ads && !gpc}
                onCheckedChange={setAds}
                disabled={gpc}
                aria-labelledby="consent-ads"
              />
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-w-[8rem]" onClick={() => choose(false, false)}>
            Reject all
          </Button>
          <Button type="button" variant="outline" className="min-w-[8rem]" onClick={() => choose(true, true)}>
            Accept all
          </Button>
          {details ? (
            <Button type="button" variant="outline" className="min-w-[8rem]" onClick={() => choose(analytics, ads)}>
              Save my choices
            </Button>
          ) : (
            <Button type="button" variant="ghost" className="min-w-[8rem]" onClick={() => setDetails(true)}>
              Choose
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
