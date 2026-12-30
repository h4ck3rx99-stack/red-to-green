"use client";
// The signature moment: ribbon, paper, FAIL, the fix, PASS. About four seconds.

import { Fragment, useEffect, useRef, useState } from "react";
import type { RunView } from "@/lib/view";
import { Diff } from "./code";
import { greenLines, redLines } from "./text";

const WRAPPED = 0;
const UNTIED = 1;
const OPEN = 2;
const RED = 3;
const FIX = 4;
const GREEN = 5;

/** When each stage starts, in milliseconds after the click. */
const TIMES: [stage: number, at: number][] = [[UNTIED, 60], [OPEN, 750], [RED, 1450], [FIX, 2500], [GREEN, 3600]];

/** The torn seam: the same zigzag cut into both halves, so they meet exactly. */
const TEAR = [0, 5, -3, 4, -5, 2, -2, 6, -4, 3, -6, 4, -1, 5, -4, 2, -5, 3, 0];
const seam = (shift: number) => TEAR.map((x, i) => `calc(50% + ${x + shift}px) ${((i / (TEAR.length - 1)) * 100).toFixed(1)}%`);
const LEFT = (shift: number) => `polygon(0 0, ${seam(shift).join(", ")}, 0 100%)`;
const RIGHT = (shift: number) => `polygon(100% 0, ${seam(-shift).join(", ")}, 100% 100%)`;

export function Unwrap({
  run,
  openLabel,
  tag,
  intro,
  after,
  onOpened,
}: {
  run: RunView;
  openLabel: string;
  /** Written on the gift tag. */
  tag: string;
  /** Sits above the button. */
  intro: React.ReactNode;
  /** Sits under the parcel. */
  after?: React.ReactNode;
  onOpened?: () => void;
}) {
  const [stage, setStage] = useState(WRAPPED);
  const [round, setRound] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startedAt = useRef(0);
  const endedAt = useRef(0);
  const controls = useRef<HTMLDivElement>(null);

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => stop, []);

  const finish = () => {
    stop();
    endedAt.current = Date.now();
    setStage(GREEN);
    onOpened?.();
  };

  const play = () => {
    stop();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // On a phone the parcel starts below the fold, so bring it up with the button still in view.
    if (matchMedia("(max-width: 899px)").matches) {
      controls.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    }
    if (still) return finish();
    startedAt.current = Date.now();
    setRound((n) => n + 1);
    setStage(WRAPPED);
    timers.current = TIMES.map(([next, at]) => setTimeout(() => (next === GREEN ? finish() : setStage(next)), at));
  };

  const playing = stage > WRAPPED && stage < GREEN;
  const press = () => {
    // One button for all three jobs keeps keyboard focus in place. A double click mustn't skip.
    if (timers.current.length > 0 && stage < GREEN) {
      if (Date.now() - startedAt.current > 450) finish();
    } else if (Date.now() - endedAt.current > 500) play(); // A late click on Skip mustn't start it over.
  };

  const result = run.result;
  const name = result?.testName ?? result?.testPath ?? "The new test";
  const passed = stage === GREEN;
  const red = result?.redOutput ? redLines(result.redOutput) : [];
  const green = result?.greenOutput ? greenLines(result.greenOutput) : [];

  return (
    <div className="unwrap">
      <div className="unwrap-intro">
        {intro}
        <div className="unwrap-controls" ref={controls}>
          <button type="button" className={passed ? "button button-quiet" : "button"} onClick={press}>
            {playing ? "Skip to the end" : passed ? "Play it again" : openLabel}
          </button>
        </div>
        <p className="sr-only" role="status">
          {stage === RED && `FAIL: ${name}, before the fix.`}
          {stage === FIX && "The fix goes in."}
          {passed && `PASS: ${name}, after the fix. It failed before.`}
        </p>
      </div>

      <div className="unwrap-parcel">
        <div className="parcel" key={round} data-stage={stage}>
          <div className="sheet" inert={stage < RED}>
            <div className="verdict" data-result={passed ? "PASS" : "FAIL"}>
              <div className="verdict-line">
                <code>{name.split("_").map((part, i) => <Fragment key={i}>{i > 0 && <>_<wbr /></>}{part}</Fragment>)}</code>
                <span className="flip">
                  <strong className="flip-fail" aria-hidden={passed}>FAIL</strong>
                  <strong className="flip-pass" aria-hidden={!passed}>PASS</strong>
                </span>
              </div>
              <div className="verdict-output">
                <pre aria-hidden={passed}>{red.join("\n")}</pre>
                <pre aria-hidden={!passed}>{green.join("\n")}</pre>
              </div>
            </div>
            <div className="sheet-fix" inert={stage < FIX}>
              {result?.explanation && (
                <>
                  <p className="sheet-title">What was wrong, and what changed</p>
                  <p className="sheet-explanation">{result.explanation}</p>
                </>
              )}
              <p className="sheet-title">The fix</p>
              {result?.diff ? <Diff diff={result.diff} label="The fix, inside the parcel" /> : <p>No diff was saved for this run.</p>}
            </div>
          </div>

          <div className="wrapping" aria-hidden="true">
            <div className="half half-left">
              <div className="pulp" style={{ clipPath: LEFT(3) }} />
              <div className="kraft" style={{ clipPath: LEFT(0) }} />
            </div>
            <div className="half half-right">
              <div className="pulp" style={{ clipPath: RIGHT(3) }} />
              <div className="kraft" style={{ clipPath: RIGHT(0) }} />
            </div>
            <div className="ribbon ribbon-across" />
            <div className="ribbon ribbon-down" />
            <svg className="bow" viewBox="0 0 200 130">
              <path className="bow-tail bow-tail-left" d="M96 48 C84 74 70 92 52 116 L70 112 L76 128 C92 104 102 78 106 52 Z" />
              <path className="bow-tail bow-tail-right" d="M104 48 C116 74 130 92 148 116 L130 112 L124 128 C108 104 98 78 94 52 Z" />
              <g className="bow-loop bow-loop-left">
                <path d="M98 44 C70 4 14 -2 10 30 C6 62 66 66 98 50 Z" />
                <path className="bow-inside" d="M90 45 C66 20 30 16 28 31 C27 47 62 54 90 48 Z" />
              </g>
              <g className="bow-loop bow-loop-right">
                <path d="M102 44 C130 4 186 -2 190 30 C194 62 134 66 102 50 Z" />
                <path className="bow-inside" d="M110 45 C134 20 170 16 172 31 C173 47 138 54 110 48 Z" />
              </g>
              <rect className="bow-knot" x="88" y="34" width="24" height="26" rx="6" />
            </svg>
            <div className="tag">
              <p>{tag}</p>
            </div>
          </div>
        </div>
        {after}
      </div>
    </div>
  );
}
