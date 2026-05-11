"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useLang } from "@/i18n";

export type TourStep = {
  /** CSS selector for a single highlighted element. */
  selector?: string;
  /** Multiple selectors — the spotlight is the union of all matching rects. */
  selectors?: string[];
  /** Title shown in the tooltip. */
  title: string;
  /** Description text. */
  description: string;
  /** Which sidebar page this step lives on (auto-navigates). */
  page?: string;
  /**
   * Tooltip position relative to the highlighted element. Use "center" for
   * intro / outro steps that have no spotlight target.
   */
  position?: "top" | "bottom" | "left" | "right" | "center";
};

interface VipTourProps {
  steps: TourStep[];
  onEnd: () => void;
  onNavigate: (page: string) => void;
}

const STORAGE_KEY = "solyd_tour_completed";
const SPOTLIGHT_PADDING = 12;
const TOOLTIP_GAP = 16;
const TOOLTIP_WIDTH = 340;
const TOOLTIP_EST_HEIGHT = 220;

export function hasCompletedTour(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(STORAGE_KEY) === "1";
}

export function markTourCompleted(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, "1");
}

export function resetTour(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

type Box = { top: number; left: number; width: number; height: number };

function unionRects(rects: DOMRect[]): Box | null {
  if (rects.length === 0) return null;
  const top = Math.min(...rects.map((r) => r.top));
  const left = Math.min(...rects.map((r) => r.left));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  return { top, left, width: right - left, height: bottom - top };
}

export default function VipTour({ steps, onEnd, onNavigate }: VipTourProps) {
  const { t } = useLang();
  const [currentStep, setCurrentStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const [mounted, setMounted] = useState(false);
  const lastPageRef = useRef<string | undefined>(undefined);
  const cancelTokenRef = useRef(0);
  const step = steps[currentStep];

  const computeTooltipPos = useCallback(
    (b: Box | null, position: TourStep["position"]): React.CSSProperties => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tw = Math.min(TOOLTIP_WIDTH, vw - 32);

      if (!b || position === "center") {
        return {
          position: "fixed",
          top: Math.max(16, vh / 2 - TOOLTIP_EST_HEIGHT / 2),
          left: Math.max(16, vw / 2 - tw / 2),
          width: tw,
        };
      }

      const pos = position || "bottom";
      const style: React.CSSProperties = { position: "fixed", width: tw };

      if (pos === "bottom") {
        const top = b.top + b.height + TOOLTIP_GAP;
        if (top + TOOLTIP_EST_HEIGHT > vh - 16) {
          // Not enough space below — flip to top.
          style.top = Math.max(16, b.top - TOOLTIP_GAP - TOOLTIP_EST_HEIGHT);
        } else {
          style.top = top;
        }
        style.left = Math.max(16, Math.min(b.left, vw - tw - 16));
      } else if (pos === "top") {
        const bottom = b.top - TOOLTIP_GAP;
        if (bottom - TOOLTIP_EST_HEIGHT < 16) {
          style.top = Math.min(vh - TOOLTIP_EST_HEIGHT - 16, b.top + b.height + TOOLTIP_GAP);
        } else {
          style.top = bottom - TOOLTIP_EST_HEIGHT;
        }
        style.left = Math.max(16, Math.min(b.left, vw - tw - 16));
      } else if (pos === "right") {
        const left = b.left + b.width + TOOLTIP_GAP;
        if (left + tw > vw - 16) {
          style.left = Math.max(16, b.left - TOOLTIP_GAP - tw);
        } else {
          style.left = left;
        }
        style.top = Math.max(16, Math.min(b.top, vh - TOOLTIP_EST_HEIGHT - 16));
      } else if (pos === "left") {
        const right = b.left - TOOLTIP_GAP;
        if (right - tw < 16) {
          style.left = Math.min(vw - tw - 16, b.left + b.width + TOOLTIP_GAP);
        } else {
          style.left = right - tw;
        }
        style.top = Math.max(16, Math.min(b.top, vh - TOOLTIP_EST_HEIGHT - 16));
      }

      return style;
    },
    []
  );

  // Resolve the current step: navigate, find target, position spotlight + tooltip.
  useEffect(() => {
    if (!step) return;
    const token = ++cancelTokenRef.current;

    if (step.page && step.page !== lastPageRef.current) {
      onNavigate(step.page);
    }
    const pageChanged = step.page && step.page !== lastPageRef.current;
    lastPageRef.current = step.page ?? lastPageRef.current;

    const isCenter = step.position === "center" || (!step.selector && !step.selectors);

    const apply = () => {
      if (token !== cancelTokenRef.current) return;

      if (isCenter) {
        setBox(null);
        setTooltipStyle(computeTooltipPos(null, "center"));
        setMounted(true);
        return;
      }

      const sels = step.selectors ?? (step.selector ? [step.selector] : []);
      const els = sels
        .map((s) => document.querySelector(s))
        .filter((e): e is Element => !!e);

      if (els.length === 0) return; // wait for next retry

      const rects = els.map((e) => e.getBoundingClientRect());
      const u = unionRects(rects);
      if (!u) return;

      // Smooth scroll the union into view if it's not already.
      const vh = window.innerHeight;
      const margin = 100;
      const needsScroll = u.top < margin || u.top + u.height > vh - margin;

      if (needsScroll) {
        const targetCenter = u.top + u.height / 2;
        const delta = targetCenter - vh / 2;
        window.scrollBy({ top: delta, behavior: "smooth" });
        setTimeout(() => {
          if (token !== cancelTokenRef.current) return;
          const r2 = els.map((e) => e.getBoundingClientRect());
          const u2 = unionRects(r2);
          if (!u2) return;
          setBox(u2);
          setTooltipStyle(computeTooltipPos(u2, step.position));
          setMounted(true);
        }, 380);
      } else {
        setBox(u);
        setTooltipStyle(computeTooltipPos(u, step.position));
        setMounted(true);
      }
    };

    // Try a few times; targets may be lazily mounted.
    let attempt = 0;
    const initialDelay = pageChanged ? 250 : 80;
    const tick = () => {
      if (token !== cancelTokenRef.current) return;
      apply();
      attempt += 1;
      const sels = step.selectors ?? (step.selector ? [step.selector] : []);
      const found =
        isCenter ||
        sels.every((s) => !!document.querySelector(s));
      if (!found && attempt < 12) {
        setTimeout(tick, 120);
      }
    };
    const t = setTimeout(tick, initialDelay);
    return () => {
      clearTimeout(t);
    };
  }, [currentStep, step, onNavigate, computeTooltipPos]);

  // Reposition on resize / scroll without changing step.
  useEffect(() => {
    const reposition = () => {
      if (!step) return;
      const sels = step.selectors ?? (step.selector ? [step.selector] : []);
      if (sels.length === 0 || step.position === "center") {
        setTooltipStyle(computeTooltipPos(null, "center"));
        return;
      }
      const els = sels
        .map((s) => document.querySelector(s))
        .filter((e): e is Element => !!e);
      if (els.length === 0) return;
      const u = unionRects(els.map((e) => e.getBoundingClientRect()));
      if (!u) return;
      setBox(u);
      setTooltipStyle(computeTooltipPos(u, step.position));
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [step, computeTooltipPos]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleEnd();
      else if (e.key === "ArrowRight" || e.key === "Enter") handleNext();
      else if (e.key === "ArrowLeft") handlePrev();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      handleEnd();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) setCurrentStep((s) => s - 1);
  };

  const handleEnd = () => {
    markTourCompleted();
    onEnd();
  };

  if (!step) return null;

  const isLast = currentStep === steps.length - 1;
  const isCenter = !box;

  return (
    <>
      <style>{tourStyles}</style>

      {/* Backdrop (full screen) — clicking outside closes the tour */}
      <div className="tour-backdrop" onClick={handleEnd} />

      {/* Spotlight cutout (skip when centered intro/outro) */}
      {!isCenter && box && (
        <div
          className={`tour-spotlight${mounted ? " tour-spotlight-on" : ""}`}
          style={{
            top: box.top - SPOTLIGHT_PADDING,
            left: box.left - SPOTLIGHT_PADDING,
            width: box.width + SPOTLIGHT_PADDING * 2,
            height: box.height + SPOTLIGHT_PADDING * 2,
          }}
        />
      )}

      {/* Tooltip */}
      <div
        className={`tour-tooltip${mounted ? " tour-tooltip-on" : ""}${isCenter ? " tour-tooltip-center" : ""}`}
        style={tooltipStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tour-top-row">
          <span className="tour-counter">
            {currentStep + 1} / {steps.length}
          </span>
          <button className="tour-skip" onClick={handleEnd}>
            {t("tour.skip")}
          </button>
        </div>

        <h3 className="tour-title">{step.title}</h3>
        <p className="tour-desc">{step.description}</p>

        <div className="tour-nav">
          {currentStep > 0 ? (
            <button className="tour-btn-back" onClick={handlePrev}>
              {t("tour.back")}
            </button>
          ) : (
            <div />
          )}
          <button className="tour-btn-next" onClick={handleNext}>
            {isLast ? t("tour.finish") : t("tour.next")}
          </button>
        </div>

        <div className="tour-dots">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`tour-dot ${i === currentStep ? "tour-dot-active" : i < currentStep ? "tour-dot-done" : ""}`}
            />
          ))}
        </div>
      </div>
    </>
  );
}

const tourStyles = `
  .tour-backdrop {
    position: fixed;
    inset: 0;
    z-index: 10000;
    background: rgba(0,0,0,0.55);
    animation: tourBackdropIn 0.25s ease both;
  }
  @keyframes tourBackdropIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .tour-spotlight {
    position: fixed;
    border-radius: 10px;
    box-shadow: 0 0 0 9999px rgba(0,0,0,0.55);
    background: transparent;
    z-index: 10001;
    pointer-events: none;
    opacity: 0;
    transition:
      top 0.45s cubic-bezier(0.4, 0.0, 0.2, 1),
      left 0.45s cubic-bezier(0.4, 0.0, 0.2, 1),
      width 0.45s cubic-bezier(0.4, 0.0, 0.2, 1),
      height 0.45s cubic-bezier(0.4, 0.0, 0.2, 1),
      opacity 0.25s ease;
  }
  .tour-spotlight-on { opacity: 1; }

  .tour-tooltip {
    position: fixed;
    z-index: 10002;
    width: 340px;
    background: #fff;
    border-radius: 12px;
    padding: 20px;
    box-shadow: 0 12px 40px rgba(0,0,0,0.18), 0 2px 8px rgba(0,0,0,0.08);
    opacity: 0;
    transform: translateY(4px);
    transition:
      top 0.4s cubic-bezier(0.4, 0.0, 0.2, 1),
      left 0.4s cubic-bezier(0.4, 0.0, 0.2, 1),
      opacity 0.28s ease,
      transform 0.28s ease;
  }
  .tour-tooltip-on { opacity: 1; transform: translateY(0); }
  .tour-tooltip-center { box-shadow: 0 24px 60px rgba(0,0,0,0.25), 0 4px 12px rgba(0,0,0,0.1); }

  .tour-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .tour-counter {
    font-size: 11px;
    font-weight: 700;
    color: #999;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .tour-skip {
    padding: 0;
    border: none;
    background: none;
    color: #bbb;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: color 0.15s;
  }
  .tour-skip:hover { color: #888; }

  .tour-title {
    font-size: 17px;
    font-weight: 800;
    color: #111;
    margin: 0 0 6px;
    line-height: 1.3;
  }

  .tour-desc {
    font-size: 13.5px;
    line-height: 1.6;
    color: #666;
    margin: 0 0 18px;
  }

  .tour-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .tour-btn-next {
    padding: 10px 24px;
    border-radius: 8px;
    border: none;
    background: #111;
    color: #fff;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s, transform 0.15s ease;
  }
  .tour-btn-next:hover { background: #222; transform: translateY(-1px); }

  .tour-btn-back {
    padding: 10px 18px;
    border-radius: 8px;
    border: 1px solid #ddd;
    background: #fff;
    color: #888;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
  }
  .tour-btn-back:hover { border-color: #bbb; color: #555; }

  .tour-dots {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin-top: 14px;
  }

  .tour-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #E4E4E7;
    transition: all 0.25s;
  }
  .tour-dot-active {
    background: #111;
    width: 18px;
    border-radius: 3px;
  }
  .tour-dot-done {
    background: #999;
  }

  @media (max-width: 480px) {
    .tour-tooltip { width: calc(100vw - 32px); padding: 18px; }
  }
`;
