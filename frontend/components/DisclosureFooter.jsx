// The locked disclosure line stays verbatim and first: it is the trust anchor.
// The second line is the user's own (decision 45): flat truth, and true.
export default function DisclosureFooter() {
  return (
    <footer className="mt-16 pb-8 text-center text-[13px] font-bold text-[var(--ink-soft)]">
      <p>Demo stocks. Not real shares.</p>
      <p className="mt-1">
        These are demo stocks. They have never been worth anything and never
        will be.
      </p>
    </footer>
  );
}
