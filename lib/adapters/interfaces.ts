import { logEvent } from "@/lib/security/logger";

// ============================================================================
// PAYMENT ADAPTER (Test/Mock boundary; never hardcode gateway logic in orders)
// ============================================================================
export interface CreateGatewayOrderInput {
  internalOrderId: string;
  amountPaise: number;
  currency: string;
}

export interface GatewayOrderResult {
  provider: "mock" | "razorpay";
  providerOrderId: string;
  publicKeyId: string;
  isTestMode: true;
}

export interface PaymentProviderAdapter {
  createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult>;
}

export class MockPaymentAdapter implements PaymentProviderAdapter {
  async createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult> {
    return {
      provider: "mock",
      providerOrderId: `mock_order_${input.internalOrderId}`,
      publicKeyId: "mock_test_key_id",
      isTestMode: true,
    };
  }
}

// ============================================================================
// SHIPPING ADAPTER (Manual fulfilment & honest Mock; never fake live AWB)
// ============================================================================
export interface PincodeCheckResult {
  pincode: string;
  serviceable: boolean;
  codAllowed: boolean;
  estDaysMin: number;
  estDaysMax: number;
  isMockData: boolean;
}

export interface ShippingProviderAdapter {
  checkPincode(pincode: string): Promise<PincodeCheckResult>;
}

export class MockShippingAdapter implements ShippingProviderAdapter {
  async checkPincode(pincode: string): Promise<PincodeCheckResult> {
    return {
      pincode,
      serviceable: true,
      codAllowed: true,
      estDaysMin: 4,
      estDaysMax: 7,
      isMockData: true,
    };
  }
}

// ============================================================================
// EMAIL ADAPTER (Console/Mock in dev; no real sends without approval)
// ============================================================================
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export interface EmailProviderAdapter {
  send(msg: EmailMessage): Promise<{ queued: boolean; provider: string }>;
}

export class ConsoleEmailAdapter implements EmailProviderAdapter {
  async send(msg: EmailMessage): Promise<{ queued: boolean; provider: string }> {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Production startup/email error: ConsoleEmailAdapter cannot be used in production. Configure a real email provider."
      );
    }
    logEvent("info", "DEV_EMAIL_MOCK_DISPATCH", { subject: msg.subject });
    return { queued: true, provider: "console-mock" };
  }
}

// ============================================================================
// STORAGE ADAPTER (Private-by-default object storage interface)
// ============================================================================
export interface StorageProviderAdapter {
  putPrivateObject(key: string, data: Buffer, contentType: string): Promise<{ key: string }>;
  getPrivateObject(key: string): Promise<Buffer | null>;
  deleteObject(key: string): Promise<void>;
}

// ============================================================================
// CAPTCHA ADAPTER (Behind feature flag)
// ============================================================================
export interface CaptchaAdapter {
  verify(token: string, remoteIp?: string): Promise<boolean>;
}
