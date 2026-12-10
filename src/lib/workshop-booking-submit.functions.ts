import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  WORKSHOP_APPOINTMENT_ENDPOINT,
  WORKSHOP_BOOKING_ENDPOINT,
  WORKSHOP_BOOKING_SLUGS,
  availableWorkshopDates,
  canSubmitWorkshopBooking,
  interpretAppointmentResponse,
  verifyWorkshopConfig,
  type AppointmentResult,
} from "./workshop-booking";

const TEST_WORKSHOP_ID = "77777777-7777-7777-7777-777777777777";

const inputSchema = z.object({
  slug: z.literal("test-workshop-booking-demo"),
  serviceId: z.string().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  vehicleId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
  privacyAcknowledged: z.literal(true),
});

/**
 * Sends one real TEST WORKSHOP appointment request to the original Workshop API.
 * Customer details come from the caller's own verified profile, never from the browser.
 */
export const submitTestWorkshopBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data, context }): Promise<AppointmentResult> => {
    const request = getRequest();
    const origin = request.headers.get("origin") ?? request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (!canSubmitWorkshopBooking(data.slug, origin)) {
      return { kind: "unavailable", message: "Booking submission is only enabled for TEST WORKSHOP in the editor preview." };
    }

    const { data: userData } = await context.supabase.auth.getUser();
    const email = userData.user?.email;
    if (!userData.user || !email || !userData.user.email_confirmed_at) {
      return { kind: "unavailable", message: "Sign in with your verified email first." };
    }
    const { data: customer } = await context.supabase
      .from("customers")
      .select("id, name, mobile")
      .eq("workshop_id", TEST_WORKSHOP_ID)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!customer) return { kind: "invalid", message: "Save your details before booking." };
    const { data: vehicle } = await context.supabase
      .from("vehicles")
      .select("id, plate, make, model")
      .eq("id", data.vehicleId)
      .eq("customer_id", customer.id)
      .maybeSingle();
    if (!vehicle) return { kind: "invalid", message: "Choose one of your saved vehicles." };

    const publicSlug = WORKSHOP_BOOKING_SLUGS[data.slug];
    // Re-check the selection against live Workshop availability.
    try {
      const res = await fetch(WORKSHOP_BOOKING_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ public_booking_slug: publicSlug }),
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) return { kind: "failed", message: `The Workshop API returned HTTP ${res.status}. Nothing was sent.` };
      const config = verifyWorkshopConfig(await res.json(), data.slug);
      if (!config.services.some((s) => s.service_id === data.serviceId)) {
        return { kind: "invalid", message: "That service is no longer offered. Nothing was sent." };
      }
      const day = availableWorkshopDates(config).find((d) => d.date === data.date);
      if (!day?.times.includes(data.time)) {
        return { kind: "slot-full", message: "That time is no longer available. Please choose another time." };
      }
    } catch (e) {
      return { kind: "failed", message: e instanceof Error ? e.message : "The Workshop API could not be reached. Nothing was sent." };
    }

    let response: Response;
    try {
      response = await fetch(WORKSHOP_APPOINTMENT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          public_booking_slug: publicSlug,
          customer_name: customer.name,
          whatsapp_number: customer.mobile,
          email,
          vehicle_registration_number: vehicle.plate,
          ...(vehicle.make ? { vehicle_make: vehicle.make } : {}),
          ...(vehicle.model ? { vehicle_model: vehicle.model } : {}),
          service_id: data.serviceId,
          preferred_date: data.date,
          preferred_time: data.time,
          privacy_acknowledged: true,
          idempotency_key: data.idempotencyKey,
        }),
        redirect: "manual",
        signal: AbortSignal.timeout(25_000),
      });
    } catch {
      return { kind: "failed", message: "The Workshop API could not be reached. Try again with the same request; it will not be duplicated." };
    }
    const body: unknown = await response.json().catch(() => null);
    const result = interpretAppointmentResponse(response.status, body);
    if (result.kind !== "received") console.error("[test-workshop booking]", response.status, result.message);
    return result;
  });
