import { queryOptions } from "@tanstack/react-query";
import { getWorkshopBookingConfig } from "./workshop-booking.functions";
import type { WorkshopBookingSlug } from "./workshop-booking";

export function workshopBookingConfigOptions(slug: WorkshopBookingSlug) {
  return queryOptions({
    queryKey: ["original-workshop", "public-booking-config", slug],
    queryFn: () => getWorkshopBookingConfig({ data: { slug } }),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
  });
}
