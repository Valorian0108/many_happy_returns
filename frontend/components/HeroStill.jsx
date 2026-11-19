// The counter's still life: an envelope with a note tucked in, a stock coin
// leaning against it, and a stamp. It fills the empty right half of the card
// and rests its bottom edge on the teal counter strip. The leaning coin is
// the same drawn one every other surface wears (19 Nov ruling).
import CoinArt from "@/components/CoinArt";

export default function HeroStill() {
  return (
    <div className="hero-still" aria-hidden="true">
      <div className="hero-note">open it on the day.</div>
      <div className="hero-env">
        <svg viewBox="0 0 100 36" preserveAspectRatio="none">
          <path d="M0 0 H100 L50 32 Z" />
        </svg>
        <span className="hero-stamp">
          <i />
        </span>
      </div>
      <span className="hero-token">
        <CoinArt symbol="NVDAc" />
      </span>
    </div>
  );
}
