// Contract addresses come from the environment. For local development the
// seed script fills them in. Phase 4 fills the Sepolia values instead.
export const escrowAddress = process.env.NEXT_PUBLIC_GIFT_ESCROW_ADDRESS || "";
export const gateAddress = process.env.NEXT_PUBLIC_ELIGIBILITY_GATE_ADDRESS || "";
export const faucetAddress = process.env.NEXT_PUBLIC_FAUCET_ADDRESS || "";

export const isConfigured = Boolean(escrowAddress && gateAddress);
