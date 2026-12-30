import { z } from "zod";
import {
  MockPaymentAdapter,
  type CreateGatewayOrderInput,
  type GatewayOrderResult,
  type PaymentProviderAdapter,
} from "@/lib/adapters/interfaces";

const razorpayOrderResponseSchema = z.object({
  id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().min(3),
  status: z.string().min(1),
});

const razorpayRefundResponseSchema = z.object({
  id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().min(3),
  status: z.string().min(1),
});

export interface RefundRequestInput {
  providerPaymentId: string;
  amountPaise: number;
  reason: string;
  internalOrderId: string;
}

export interface RefundResult {
  provider: "mock" | "razorpay";
  providerRefundId: string;
  status: string;
  isTestMode: true;
}

export interface ExtendedPaymentAdapter extends PaymentProviderAdapter {
  createRefund(input: RefundRequestInput): Promise<RefundResult>;
}

/**
 * Honest local-development mock adapter (never charges real money).
 */
export class SafeMockPaymentAdapter extends MockPaymentAdapter implements ExtendedPaymentAdapter {
  async createRefund(input: RefundRequestInput): Promise<RefundResult> {
    return {
      provider: "mock",
      providerRefundId: `mock_rfnd_${input.internalOrderId}_${input.amountPaise}`,
      status: "PROCESSED_MOCK",
      isTestMode: true,
    };
  }
}

/**
 * Official Razorpay REST API adapter (TEST MODE ONLY in this stabilization phase).
 * Uses Basic Auth with server-only environment variables and validates response schemas.
 */
export class RazorpayPaymentAdapter implements ExtendedPaymentAdapter {
  private readonly keyId: string;
  private readonly keySecret: string;

  constructor(keyId: string, keySecret: string) {
    if (!keyId || !keySecret) {
      throw new Error("Razorpay credentials are missing.");
    }
    if (keyId.startsWith("rzp_live_")) {
      throw new Error("Live Razorpay keys are blocked during stabilization. Use rzp_test_ keys only.");
    }
    this.keyId = keyId;
    this.keySecret = keySecret;
  }

  private authHeader(): string {
    return `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64")}`;
  }

  async createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: this.authHeader(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: input.amountPaise,
          currency: input.currency,
          receipt: input.internalOrderId.slice(0, 40),
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Razorpay Orders API failed with HTTP ${res.status}.`);
      }

      const data = razorpayOrderResponseSchema.parse(await res.json());
      if (data.amount !== input.amountPaise || data.currency !== input.currency) {
        throw new Error("Razorpay returned mismatched order amount or currency.");
      }

      return {
        provider: "razorpay",
        providerOrderId: data.id,
        publicKeyId: this.keyId,
        isTestMode: true,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async createRefund(input: RefundRequestInput): Promise<RefundResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(input.providerPaymentId)}/refund`,
        {
          method: "POST",
          headers: {
            Authorization: this.authHeader(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: input.amountPaise,
            notes: {
              reason: input.reason.slice(0, 200),
              internalOrderId: input.internalOrderId,
            },
          }),
          signal: controller.signal,
        }
      );

      if (!res.ok) {
        throw new Error(`Razorpay Refunds API failed with HTTP ${res.status}.`);
      }

      const data = razorpayRefundResponseSchema.parse(await res.json());
      return {
        provider: "razorpay",
        providerRefundId: data.id,
        status: data.status,
        isTestMode: true,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export function getPaymentAdapter(): ExtendedPaymentAdapter {
  const provider = process.env.PAYMENT_PROVIDER ?? "mock";
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? "";

  if (provider === "razorpay" && keyId && keySecret) {
    return new RazorpayPaymentAdapter(keyId, keySecret);
  }
  return new SafeMockPaymentAdapter();
}
