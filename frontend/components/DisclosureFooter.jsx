// The locked disclosure line stays verbatim and first: it is the trust anchor.
// The second line is the approved honest joke (decision 44): it bends no fact.
export default function DisclosureFooter() {
  return (
    <footer className="mt-16 pb-8 text-center text-[13px] font-bold text-[var(--ink-soft)]">
      <p>Demo stocks. Not real shares.</p>
      <p className="mt-1">Not financial advice. Not even real advice.</p>
    </footer>
  );
}
