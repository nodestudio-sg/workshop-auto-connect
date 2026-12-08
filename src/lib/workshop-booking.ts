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
