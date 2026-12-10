import { z } from "zod";

export const WORKSHOP_BOOKING_ENDPOINT =
  "https://nasjrfjmcfxartivenfw.supabase.co/functions/v1/get-public-booking-config";

export const WORKSHOP_BOOKING_SLUGS = {
  sgcarservices: "sg-car-services",
  "test-workshop-booking-demo": "test-workshop-booking-demo",
} as const;

export type WorkshopBookingSlug = keyof typeof WORKSHOP_BOOKING_SLUGS;

const EXPECTED_NAMES: Record<WorkshopBookingSlug, string> = {
  sgcarservices: "SG CAR SERVICES",
  "test-workshop-booking-demo": "TEST WORKSHOP",
};

export function isWorkshopBookingSlug(slug: string): slug is WorkshopBookingSlug {
  return slug in WORKSHOP_BOOKING_SLUGS;
}

export function isTestWorkshopSlug(slug: string): boolean {
  return slug === "test-workshop-booking-demo";
}

/** The previous customer-app request menu is explicit, never an API failure fallback. */
export function useExistingCustomerBooking(slug: string, source: unknown): boolean {
  return slug === "sgcarservices" && source === "local";
}

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const configSchema = z.object({
  ok: z.literal(true),
  booking_enabled: z.literal(true),
  workshop: z.object({
    display_name: z.string().min(1),
    address: z.string().nullable(),
    phone: z.string().nullable(),
  }),
  timezone: z.literal("Asia/Singapore"),
  booking_rules: z.object({ confirmation: z.literal("manual") }),
  services: z.array(
    z.object({
      service_id: z.string().min(1),
      name: z.string().min(1),
      description: z.string().nullable(),
      display_price: z.union([z.string(), z.number()]).nullable(),
      price_note: z.string().nullable(),
      duration_minutes: z.number().positive(),
    }),
  ),
  available_dates: z.array(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      times: z.array(time),
      slots: z.array(
        z.object({
          time,
          remaining: z.number().nonnegative(),
          full: z.boolean(),
        }),
      ),
    }),
  ),
});

export function verifyWorkshopConfig(input: unknown, slug: WorkshopBookingSlug) {
  const parsed = configSchema.safeParse(input);
  if (!parsed.success || parsed.data.workshop.display_name !== EXPECTED_NAMES[slug]) {
    throw new Error(
      `Workshop verification failed for ${slug}: the API did not return the expected enabled workshop, Singapore timezone and manual-confirmation configuration. No fallback data was loaded.`,
    );
  }
  return parsed.data;
}

export type WorkshopBookingConfig = ReturnType<typeof verifyWorkshopConfig>;
export type WorkshopBookingService = WorkshopBookingConfig["services"][number];

export function availableWorkshopDates(config: WorkshopBookingConfig) {
  return config.available_dates
    .map((day) => ({
      date: day.date,
      times: day.times.filter((value) =>
        day.slots.some((slot) => slot.time === value && !slot.full && slot.remaining > 0),
      ),
    }))
    .filter((day) => day.times.length > 0);
}

export function canReviewSelection(
  config: WorkshopBookingConfig,
  serviceId: string,
  date: string,
  timeValue: string,
) {
  return (
    config.services.some((service) => service.service_id === serviceId) &&
    availableWorkshopDates(config).some((day) => day.date === date && day.times.includes(timeValue))
  );
}

export function servicePrice(service: WorkshopBookingService) {
  if (service.display_price !== null) {
    return typeof service.display_price === "number"
      ? `S$${service.display_price.toFixed(2)}`
      : service.display_price;
  }
  return service.price_note ?? "Price not provided";
}

export function singaporeDate(date: string) {
  return new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00+08:00`));
}

export function singaporeTime(value: string) {
  return new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(`2000-01-01T${value}:00+08:00`));
}

/** Original Workshop public appointment endpoint (same host as the config endpoint). */
export const WORKSHOP_APPOINTMENT_ENDPOINT =
  "https://nasjrfjmcfxartivenfw.supabase.co/functions/v1/create-public-appointment";

/** Only the TEST WORKSHOP route may submit, and only from the editor preview or local dev. */
export const SUBMISSION_ENABLED_SLUGS: readonly WorkshopBookingSlug[] = ["test-workshop-booking-demo"];
const PREVIEW_HOST = "id-preview--16432a26-f03e-4d19-9d89-8089d3c5a9a2.lovable.app";

export function canSubmitWorkshopBooking(slug: string, origin: string | null | undefined): boolean {
  if (!SUBMISSION_ENABLED_SLUGS.includes(slug as WorkshopBookingSlug)) return false;
  if (!origin) return false;
  let host: string;
  try {
    host = new URL(origin.includes("://") ? origin : `https://${origin}`).hostname;
  } catch {
    return false;
  }
  return host === PREVIEW_HOST || host === "localhost" || host === "127.0.0.1";
}

export type AppointmentResult =
  | {
      kind: "received";
      reference: string;
      status: string;
      date: string | null;
      time: string | null;
      duplicate: boolean;
    }
  | { kind: "slot-full" | "invalid" | "rule" | "rate-limited" | "unavailable" | "failed"; message: string };

/** Maps the Workshop create-public-appointment response to a customer-safe result. */
export function interpretAppointmentResponse(status: number, body: unknown): AppointmentResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  const reference = text(b["booking_reference"]);
  if (b["ok"] === true && reference && (status === 200 || status === 201)) {
    return {
      kind: "received",
      reference,
      status: text(b["status"]) ?? "pending_confirmation",
      date: text(b["appointment_date"]),
      time: text(b["appointment_time"]),
      duplicate: b["duplicate"] === true,
    };
  }
  if (b["ok"] === true && status === 202) {
    return { kind: "failed", message: "Workshop accepted the request without a booking reference. Treat it as not saved." };
  }
  const message = text(b["error"]) ?? `The Workshop API returned HTTP ${status}.`;
  if (status === 409 && b["code"] === "SLOT_FULL") return { kind: "slot-full", message };
  if (status === 409) return { kind: "rule", message };
  if (status === 400) {
    const fields = b["fields"] && typeof b["fields"] === "object" ? Object.values(b["fields"] as object) : [];
    const detail = fields.filter((f): f is string => typeof f === "string").join(" · ");
    return { kind: "invalid", message: detail ? `${message}: ${detail}` : message };
  }
  if (status === 429) return { kind: "rate-limited", message };
  if (status === 403 || status === 404) return { kind: "unavailable", message };
  return { kind: "failed", message };
}
