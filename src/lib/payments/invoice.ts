import crypto from "crypto";

export interface InvoiceItem {
  invoiceNumber: string;
  leadId: string;
  customerName: string;
  totalAmount: number;
  dpAmount: number;
  repaymentAmount: number;
  paymentType: "dp" | "pelunasan" | "full";
  amountDue: number;
  status: "menunggu_pembayaran" | "lunas" | "kedaluwarsa";
  paymentChannel: "qris" | "bca_va" | "mandiri_va" | "bni_va";
  vaNumber?: string;
  qrisQrString?: string;
  dueDate: string;
  paidAt?: string;
}

function getPaymentWebhookSecret(): string {
  const envSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (envSecret && envSecret.trim().length >= 16) return envSecret.trim();
  if (process.env.NODE_ENV === "production") {
    throw new Error("PAYMENT_WEBHOOK_SECRET wajib dikonfigurasi pada produksi.");
  }
  return "nusatrip_dev_only_payment_webhook_secret";
}

/**
 * Membuat nomor invoice formal enterprise
 */
export function generateInvoiceNumber(leadId: string): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `INV/NT/${dateStr}/${leadId.replace(/[^a-zA-Z0-9]/g, "")}-${randomSuffix}`;
}

/**
 * Menghitung rincian Down Payment (40%) dan Pelunasan (60%)
 */
export function calculatePaymentSplits(totalBudget: number) {
  const dpAmount = Math.round(totalBudget * 0.4);
  const repaymentAmount = totalBudget - dpAmount;
  return { dpAmount, repaymentAmount };
}

/**
 * Memverifikasi keabsahan signature payload dari webhook Payment Gateway
 */
export function verifyPaymentWebhookSignature(
  payloadString: string,
  incomingSignature: string | null
): boolean {
  if (!incomingSignature) return false;

  try {
    const expectedSignature = crypto
      .createHmac("sha256", getPaymentWebhookSecret())
      .update(payloadString)
      .digest("hex");

    const sigBuf = Buffer.from(incomingSignature);
    const expBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}
