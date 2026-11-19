"use client";

import { useEffect, useRef, useState } from "react";

// A drawn dropdown, 18 Nov ruling. The closed box was ours but the open list
// was still the browser's own white popup with a blue highlight, so the field
// only matched the shop half the time. This one opens into a shop panel:
// square corners, ink border, hard shadow, amber on the chosen row. Options
// are real buttons, so tab, focus and screen readers work without ceremony,
// and arrows walk the list while it is open.
export default function ShopSelect({ id, value, options, onChange, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // opening lands on the chosen row, so the list reads from where you are
  useEffect(() => {
    if (!open || !listRef.current) return;
    const sel =
      listRef.current.querySelector('[aria-selected="true"]') ||
      listRef.current.querySelector("button");
    if (sel) sel.focus();
  }, [open]);

  function onListKey(e) {
    if (!listRef.current) return;
    const items = [...listRef.current.querySelectorAll("button")];
    const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[Math.min(i + 1, items.length - 1)]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[Math.max(i - 1, 0)]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
    }
  }

  const current = options.find((o) => o.value === value);

  return (
    <span className="shop-select" ref={rootRef}>
      <button
        ref={btnRef}
        type="button"
        id={id}
        className="shop-select-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="shop-select-val">{current ? current.label : ""}</span>
        <span
          className={`date-caret${open ? " is-up" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <span
          ref={listRef}
          className="shop-select-list"
          role="listbox"
          aria-label={ariaLabel}
          onKeyDown={onListKey}
        >
          {options.map((o) => (
            <button
              type="button"
              key={o.value === "" ? "none" : o.value}
              role="option"
              aria-selected={o.value === value}
              className={
                o.value === value ? "shop-select-opt is-on" : "shop-select-opt"
              }
              onClick={() => {
                onChange(o.value);
                setOpen(false);
                btnRef.current?.focus();
              }}
            >
              {o.label}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}
