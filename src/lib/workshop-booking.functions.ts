import { createServerFn } from "@tanstack/react-start";
import {
  WORKSHOP_BOOKING_ENDPOINT,
  WORKSHOP_BOOKING_SLUGS,
  isWorkshopBookingSlug,
  verifyWorkshopConfig,
  type WorkshopBookingSlug,
} from "./workshop-booking";

/** The only external Workshop call in this step: public configuration retrieval. */
export const getWorkshopBookingConfig = createServerFn({ method: "GET" })
  .inputValidator((data: { slug: string }) => {
    if (!isWorkshopBookingSlug(data.slug)) {
      throw new Error("This customer app route is not connected to the Workshop booking API.");
    }
    return { slug: data.slug as WorkshopBookingSlug };
  })
  .handler(async ({ data }) => {
    let response: Response;
    try {
      response = await fetch(WORKSHOP_BOOKING_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ public_booking_slug: WORKSHOP_BOOKING_SLUGS[data.slug] }),
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new Error("The Workshop API could not be reached. Loading stopped; no fallback was used.");
    }
    if (!response.ok) {
      throw new Error(
        `The Workshop API returned HTTP ${response.status}. Loading stopped; no fallback was used.`,
      );
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error("The Workshop API returned an unreadable response. No fallback was used.");
    }
    return { config: verifyWorkshopConfig(payload, data.slug), fetchedAt: new Date().toISOString() };
  });
