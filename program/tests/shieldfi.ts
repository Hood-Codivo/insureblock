import * as anchor from "@coral-xyz/anchor";

describe("shieldfi", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  it("boots the workspace", async () => {
    const provider = anchor.getProvider();
    if (!("wallet" in provider) || !provider.wallet.publicKey) {
      throw new Error("Anchor provider wallet is not configured.");
    }
  });
});
