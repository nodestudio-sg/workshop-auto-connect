import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { fetchCustomer, fetchVehicles, type Customer, type Vehicle } from "@/lib/customer";

export const TEST_WORKSHOP_SLUG = "test-workshop-booking-demo" as const;

export type TestWorkshopAccount = {
  user: User;
  customer: Customer | null;
  vehicles: Vehicle[];
};

export type TestProfileErrorReason =
  | "not-authenticated"
  | "email-not-verified"
  | "invalid-name"
  | "invalid-mobile"
  | "invalid-plate"
  | "mobile-in-use"
  | "plate-in-use"
  | "too-many-vehicles"
  | "failed";

export class TestProfileError extends Error {
  constructor(readonly reason: TestProfileErrorReason) {
    super(reason);
  }
}

export function normaliseTestMobile(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 && digits.startsWith("65") ? digits.slice(2) : digits;
}

export function normaliseTestPlate(value: string): string {
  return value.toUpperCase().replace(/\s/g, "");
}

export function isValidTestMobile(value: string): boolean {
  return /^[89]\d{7}$/.test(normaliseTestMobile(value));
}

export function isValidTestPlate(value: string): boolean {
  return /^[A-Z]{1,3}[0-9]{1,4}[A-Z]$/.test(normaliseTestPlate(value));
}

export function isValidTestName(value: string): boolean {
  const clean = value.trim().replace(/\s+/g, " ");
  return clean.length >= 2 && clean.length <= 80;
}

/** Sends a Cloud Auth one-time email link. No n8n, WhatsApp or OTP function is called. */
export async function requestTestWorkshopEmailLink(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${window.location.origin}/${TEST_WORKSHOP_SLUG}`,
    },
  });
  if (error) throw error;
}

/** Revalidates the account with Cloud Auth, then reads only its own customer rows through RLS. */
export async function fetchTestWorkshopAccount(): Promise<TestWorkshopAccount | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) return null;
  if (!data.user.email || !data.user.email_confirmed_at) return null;

  const customer = await fetchCustomer(TEST_WORKSHOP_SLUG);
  const vehicles = customer ? await fetchVehicles(customer.id) : [];
  return { user: data.user, customer, vehicles };
}

/** Saves only the signed-in account's own TEST WORKSHOP profile and selected/new plate. */
export async function saveTestWorkshopProfile(input: {
  name: string;
  mobile: string;
  plate: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("save_test_workshop_profile", {
    _name: input.name.trim().replace(/\s+/g, " "),
    _mobile: normaliseTestMobile(input.mobile),
    _plate: normaliseTestPlate(input.plate),
  });
  if (!error && typeof data === "string") return data;

  const message = error?.message ?? "";
  if (message.includes("NOT_AUTHENTICATED")) throw new TestProfileError("not-authenticated");
  if (message.includes("EMAIL_NOT_VERIFIED")) throw new TestProfileError("email-not-verified");
  if (message.includes("INVALID_NAME")) throw new TestProfileError("invalid-name");
  if (message.includes("INVALID_MOBILE")) throw new TestProfileError("invalid-mobile");
  if (message.includes("INVALID_PLATE")) throw new TestProfileError("invalid-plate");
  if (message.includes("MOBILE_IN_USE")) throw new TestProfileError("mobile-in-use");
  if (message.includes("PLATE_IN_USE")) throw new TestProfileError("plate-in-use");
  if (message.includes("TOO_MANY_VEHICLES")) throw new TestProfileError("too-many-vehicles");
  throw new TestProfileError("failed");
}

export const TEST_PROFILE_ERRORS: Record<TestProfileErrorReason, string> = {
  "not-authenticated": "Your session has ended. Please sign in again with your email link.",
  "email-not-verified": "Please open your one-time email link before saving your details.",
  "invalid-name": "Please enter your full name.",
  "invalid-mobile": "Enter a Singapore mobile number starting with 8 or 9.",
  "invalid-plate": "Enter a Singapore plate, for example SKA1234B.",
  "mobile-in-use":
    "That mobile number is already saved to another TEST WORKSHOP account. It has not been linked to you.",
  "plate-in-use":
    "That plate is already saved to another TEST WORKSHOP account. It has not been linked to you.",
  "too-many-vehicles": "This test profile already has 50 vehicles.",
  failed: "We couldn't save your details. Please try again.",
};
