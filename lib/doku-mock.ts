// MVP: Semua pembayaran pura-pura sukses.
// Nanti tinggal ganti file ini ke API DOKU asli (checkout, payout, recurring).
// Jangan panggil API DOKU asli di MVP.

export async function dokuCheckout(amount: number) {
  await new Promise((r) => setTimeout(r, 1000));
  return { success: true, transactionId: "MOCK-" + Date.now() };
}

export async function dokuPayout(amount: number, bankAccount: string) {
  await new Promise((r) => setTimeout(r, 1000));
  return { success: true, payoutId: "MOCK-PAYOUT-" + Date.now() };
}

export async function dokuRecurring(amount: number) {
  return { success: true, recurringId: "MOCK-RECUR-" + Date.now() };
}
