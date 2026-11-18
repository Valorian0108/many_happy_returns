// The counter's still life: an envelope with a note tucked in, a stock token
// leaning against it, and a stamp. It fills the empty right half of the card
// and rests its bottom edge on the teal counter strip.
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
        <b>NVDAc</b>
      </span>
    </div>
  );
}
