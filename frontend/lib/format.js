// Display helpers. No user-facing string here names the machinery.

const ONE = 10n ** 18n;
const BASE = 10n ** 8n;

export function shortAddress(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function formatDate(unixSeconds) {
  if (!unixSeconds) return "";
  const d = new Date(Number(unixSeconds) * 1000);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Raw units are 8-decimals. The multiplier only changes the display, never the
// stored amount. Read it live per token; never assume 1e18. The one balance
// format everywhere (18 Nov ruling): round to two decimals, trim trailing
// zeros, so 2 shares reads 2 and 15.0065 reads 15.01. Rounding, not
// truncating: truncating showed a clean 2 shares as 1.99 whenever the live
// multiplier sat a hair off 1e18.
export function formatAmount(raw, multiplier) {
  if (raw == null) return "0";
  const mult = multiplier == null ? ONE : BigInt(multiplier);
  const adjusted = (BigInt(raw) * mult) / ONE;
  const rounded = ((adjusted + 500000n) / 1000000n) * 1000000n;
  // a held balance never reads as zero: dust that rounds away wears a floor
  // marker instead, so a shelf tile of 0 with a live send link never happens
  if (rounded === 0n) return BigInt(raw) > 0n ? "<0.01" : "0";
  const whole = rounded / BASE;
  const frac = rounded % BASE;
  const fracStr = frac.toString().padStart(8, "0").slice(0, 2).replace(/0+$/, "");
  return fracStr ? `${whole}.${fracStr}` : whole.toString();
}

export function hasBalance(raw) {
  return raw != null && BigInt(raw) > 0n;
}

// Contract status to display label and badge style. 0 Pending, 1 Claimed,
// 2 Refused, 3 Refunded, 4 Cancelled. Expired is derived from the date, never a
// contract status. Status 4 wears "taken back" (18 Nov ruling): the sender
// pulled the gift home, and "cancelled" read like the app had failed.
const STATUS = {
  0: { label: "wrapped", className: "badge-waiting" },
  1: { label: "unboxed", className: "badge-claimed" },
  2: { label: "refused", className: "badge-refused" },
  3: { label: "returned", className: "badge-returned" },
  4: { label: "taken back", className: "badge-muted" },
};

export function statusBadge(status, expiryDate, now) {
  const s = Number(status);
  if (s === 0 && expiryDate && now >= Number(expiryDate)) {
    return { label: "expired", className: "badge-muted" };
  }
  return STATUS[s] || { label: "unknown", className: "badge-muted" };
}

// The Claim table from the guide. One sentence per canClaim code. Code 5
// (AdminBlocked) needs to know whether this wallet itself is blocked.
export function claimSentence(code, gift, userBlocked) {
  switch (Number(code)) {
    case 1:
      return "This gift is no longer available.";
    case 2:
      return "It opens on the date it opens on.";
    case 3:
      return `This gift expired on ${formatDate(gift?.expiryDate)}.`;
    case 5:
      return userBlocked
        ? "This wallet can't receive gifts right now."
        : "This gift can't be claimed right now.";
    case 6:
      return "This gift can't be claimed right now.";
    case 7:
      return "This wallet isn't allowed to hold this stock.";
    case 8:
      return "This gift can't be claimed right now.";
    case 9:
      return "Transfers for this stock are paused. Try again later.";
    case 10:
      return "We couldn't check this wallet. Try again later.";
    default:
      return "This gift can't be claimed right now.";
  }
}

// The Send table from the guide. Gate codes on create: the user is the sender,
// the shop holds the stocks and executes the transfer, so codes 3 and 4 are
// shop-side problems and read as such. Code 1 needs the second read of
// blockedAddresses to name the user's wallet only when it is really theirs.
export function sendSentence(code, userBlocked) {
  switch (Number(code)) {
    case 1:
      return userBlocked
        ? "This wallet can't send gifts right now."
        : "This stock can't be sent right now.";
    case 2:
      return "You can't send this stock right now.";
    case 3:
    case 4:
      return "This stock can't be sent right now.";
    case 5:
      return "Transfers for this stock are paused. Try again later.";
    case 6:
      return "We couldn't check this wallet. Try again later.";
    default:
      return "This stock can't be sent right now.";
  }
}

// Shares typed by a person to raw token units. Accepts a plain positive
// decimal with at most 8 decimal places, then converts UI units to raw units
// with the live multiplier: raw = uiRaw * 1e18 / multiplier. Returns null for
// anything that is not a usable positive amount.
export function parseShares(input, multiplier) {
  const s = String(input ?? "").trim();
  if (!/^\d+(\.\d{1,8})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const uiRaw = BigInt(whole) * BASE + BigInt((frac + "00000000").slice(0, 8));
  if (uiRaw === 0n) return null;
  const mult = multiplier == null ? ONE : BigInt(multiplier);
  return (uiRaw * ONE) / mult;
}

// The exact share count a raw balance stands for, all 8 decimals, for the
// "all of it" shortcut. Never truncated, so sending everything really sends
// everything.
export function formatSharesExact(raw, multiplier) {
  const mult = multiplier == null ? ONE : BigInt(multiplier);
  const adjusted = (BigInt(raw) * mult) / ONE;
  const whole = adjusted / BASE;
  const frac = adjusted % BASE;
  const fracStr = frac.toString().padStart(8, "0").replace(/0+$/, "");
  return fracStr ? `${whole}.${fracStr}` : whole.toString();
}

// UTF-8 bytes, because the contract counts bytes and emoji are wider than
// they look.
export function byteLength(s) {
  return new TextEncoder().encode(s || "").length;
}
