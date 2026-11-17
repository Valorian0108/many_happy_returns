"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { STOCKS } from "@/lib/tokens";
import { tokenImage } from "@/lib/tokenImages";
import { formatAmount } from "@/lib/format";

// The shelf is one plank with exactly four slots. The pool is every stock the
// shop lists, and it can grow; the queue is a shuffled copy of the pool kept
// in storage, and each visit walks four places further along it, so the four
// on show are always different from each other and rotate through the whole
// pool instead of rerolling at random. A pool change rebuilds the queue, so a
// newly listed stock joins the rotation and its art shows up on the plank.
// Each slot carries its coin, its own short board and its label stack, so the
// phone can set the four slots two by two while the desktop plank stays one
// long board laid across the row.
const SLOTS = 4;
const KEY_QUEUE = "smx.shelf.queue";
const KEY_CURSOR = "smx.shelf.cursor";

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function takeFour(symbols) {
  let queue = null;
  try {
    const raw = localStorage.getItem(KEY_QUEUE);
    const saved = raw ? JSON.parse(raw) : null;
    if (
      Array.isArray(saved) &&
      saved.length === symbols.length &&
      symbols.every((s) => saved.includes(s))
    ) {
      queue = saved;
    }
  } catch {
    queue = null;
  }
  if (!queue) {
    queue = shuffled(symbols);
    try {
      localStorage.setItem(KEY_QUEUE, JSON.stringify(queue));
    } catch {
      /* private mode: the rotation just restarts each visit */
    }
  }
  let cursor = 0;
  try {
    cursor = Number(localStorage.getItem(KEY_CURSOR) || 0) || 0;
  } catch {
    cursor = 0;
  }
  if (cursor < 0 || cursor >= queue.length) cursor = 0;
  const step = Math.min(SLOTS, queue.length);
  const pick = [];
  for (let i = 0; i < step; i++) pick.push(queue[(cursor + i) % queue.length]);
  try {
    localStorage.setItem(KEY_CURSOR, String((cursor + step) % queue.length));
  } catch {
    /* same as above */
  }
  return pick;
}

export default function HomeShelf({ balances, connected }) {
  const symbols = STOCKS.map((s) => s.symbol);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    setPicked(takeFour(symbols));
    // one walk per visit, on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = picked || symbols.slice(0, SLOTS);

  return (
    <section className="home-shelf" aria-label="On the shelf today">
      <div className="home-coins">
        {shown.map((sym) => {
          const stock = STOCKS.find((s) => s.symbol === sym);
          const art = tokenImage(sym);
          const b = balances?.[sym];
          return (
            <div className="home-slot" key={sym}>
              <div className="home-coin">
                {art ? (
                  <img src={art} alt="" aria-hidden="true" />
                ) : (
                  <span className="home-letter">{stock?.letter}</span>
                )}
              </div>
              <div className="home-board" aria-hidden="true" />
              <div className="home-meta">
                <div className="home-sym">{sym}</div>
                {connected ? (
                  <div className="home-amt">{formatAmount(b?.raw, b?.multiplier)}</div>
                ) : null}
                <Link className="home-send" href={`/send?token=${sym}`}>
                  send
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      <div className="home-plank" aria-hidden="true">
        <i className="l" />
        <i className="m" />
        <i className="r" />
      </div>
    </section>
  );
}
