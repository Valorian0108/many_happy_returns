Admin wallet address

0xd2D0Fc283785270D3273166Be7B2c6372d3800f1

This address controls:
- The additive blocklist in EligibilityGate. It can refuse a transfer that the token policy would allow. It can never allow one the token policy refuses.
- Nothing on GiftEscrow. There is no rescue function, no upgrade function and no owner function there.

The private key stays in .env and never enters the repo. This is the public address only.
