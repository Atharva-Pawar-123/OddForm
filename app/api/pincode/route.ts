import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { FEATURES } from "@/config/features";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { MockShippingAdapter } from "@/lib/adapters/interfaces";
import { validateIndianPincode } from "@/lib/modules/usps/fit-bundles-pincode-reviews";

const shippingAdapter = new MockShippingAdapter();

export async function GET(request: NextRequest) {
  if (!FEATURES.usp9PincodeCheck) {
    return NextResponse.json({ error: "Pincode checker is disabled." }, { status: 404 });
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = await getRateLimiter().consume(`pincode:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many pincode lookups." }, { status: 429 });
  }

  const pincode = request.nextUrl.searchParams.get("code") ?? "";
  if (!validateIndianPincode(pincode)) {
    return NextResponse.json({ error: "Enter a valid 6-digit Indian pincode." }, { status: 400 });
  }

  const result = await shippingAdapter.checkPincode(pincode);
  return NextResponse.json({
    ...result,
    note: "MOCK ESTIMATE — Configure a real courier adapter before making delivery estimates public.",
  });
}
