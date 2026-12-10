import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { submitTestWorkshopBooking } from "@/lib/workshop-booking-submit.functions";
import type { AppointmentResult } from "@/lib/workshop-booking";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useCustomer } from "@/hooks/use-customer";
import { fetchBookings, isUpcoming, type BookingSummary } from "@/lib/booking";
import { dayLabel } from "@/lib/format";
import {
  availableWorkshopDates,
  canReviewSelection,
  isTestWorkshopSlug,
  servicePrice,
  singaporeDate,
  singaporeTime,
  type WorkshopBookingConfig,
  type WorkshopBookingService,
  type WorkshopBookingSlug,
} from "@/lib/workshop-booking";
import { workshopBookingConfigOptions } from "@/lib/workshop-booking.query";
import type { Customer, Vehicle } from "@/lib/customer";
import {
  fetchTestWorkshopAccount,
  TEST_WORKSHOP_SLUG,
  type TestWorkshopAccount,
} from "@/lib/test-workshop-account";
import { TestWorkshopCustomerDetails } from "./test-workshop-customer-details";
import { BrandButton, Loading, Pill, TopBar, useWorkshop } from "./workshop-ui";
import { NumberPlate } from "./app-shell";
import { cn } from "@/lib/utils";
import { vehicleName } from "@/lib/vehicle-name";

export function WorkshopBookingFlow({ slug }: { slug: WorkshopBookingSlug }) {
  if (isTestWorkshopSlug(slug)) return <TestConnectedBookingFlow slug={slug} />;
  return <AuthenticatedConnectedBookingFlow slug={slug} />;
}

type TestFlowState = {
  account: TestWorkshopAccount;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string) => void;
};

function TestConnectedBookingFlow({ slug }: { slug: WorkshopBookingSlug }) {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const accountQuery = useQuery({
    queryKey: ["test-workshop-account", TEST_WORKSHOP_SLUG],
    queryFn: fetchTestWorkshopAccount,
    staleTime: 0,
    retry: false,
  });

  if (accountQuery.isLoading) return <Loading />;
  if (accountQuery.error) {
    return (
      <TestAccountMessage
        slug={slug}
        title="Your saved details couldn't load"
        body={
          accountQuery.error instanceof Error
            ? accountQuery.error.message
            : "Please check your connection and try again."
        }
        action="Try again"
        onAction={() => void accountQuery.refetch()}
      />
    );
  }
  const account = accountQuery.data;
  if (!account) {
    return (
      <TestAccountMessage
        slug={slug}
        title="Sign in to continue"
        body="Use your one-time email link before adding your details and reviewing a TEST WORKSHOP booking."
      />
    );
  }

  const vehicle =
    account.vehicles.find((item) => item.id === selectedVehicleId) ?? account.vehicles[0] ?? null;
  return (
    <ConnectedBookingFlow
      slug={slug}
      vehicle={vehicle}
      requiresCustomer
      testFlow={{ account, selectedVehicleId: vehicle?.id ?? null, onSelectVehicle: setSelectedVehicleId }}
    />
  );
}

function TestAccountMessage({
  slug,
  title,
  body,
  action,
  onAction,
}: {
  slug: WorkshopBookingSlug;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <>
      <TopBar backTo={{ to: "/$slug", params: { slug } }} />
      <main className="mx-auto flex min-h-[70dvh] w-full max-w-[420px] items-center px-5 py-10">
        <div className="app-card w-full p-6">
          <h1 className="text-xl">{title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
          {action && onAction ? (
            <BrandButton className="mt-5" onClick={onAction}>
              {action}
            </BrandButton>
          ) : (
            <Link to="/$slug" params={{ slug }} className="mt-5 block">
              <BrandButton>Open email sign-in</BrandButton>
            </Link>
          )}
        </div>
      </main>
    </>
  );
}

function AuthenticatedConnectedBookingFlow({ slug }: { slug: WorkshopBookingSlug }) {
  const workshop = useWorkshop();
  const { data, isLoading } = useCustomer(slug);
  const bookingsQuery = useQuery({
    queryKey: ["bookings", workshop.id],
    queryFn: () => fetchBookings(workshop.id),
    enabled: Boolean(data),
  });
  if (isLoading || !data) return <Loading />;

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore" }).format(new Date());
  const existing = (bookingsQuery.data ?? []).find(
    (booking) => booking.vehicleId === data.vehicle?.id && isUpcoming(booking, today),
  );
  return (
    <ConnectedBookingFlow
      slug={slug}
      vehicle={data.vehicle}
      existing={existing ?? null}
      requiresCustomer
    />
  );
}

function ConnectedBookingFlow({
  slug,
  vehicle = null,
  existing = null,
  requiresCustomer = false,
  testFlow,
}: {
  slug: WorkshopBookingSlug;
  vehicle?: Vehicle | null;
  existing?: BookingSummary | null;
  requiresCustomer?: boolean;
  testFlow?: TestFlowState;
}) {
  const workshop = useWorkshop();
  const {
    data: { config, fetchedAt },
  } = useSuspenseQuery(workshopBookingConfigOptions(slug));
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const testWorkshop = isTestWorkshopSlug(slug);
  const stepLabels = testWorkshop
    ? ["Service", "Your details", "Date & time", "Review"]
    : ["Service", "Date & time", "Review"];
  const dateStep = testWorkshop ? 2 : 1;
  const reviewStep = testWorkshop ? 3 : 2;
  const dates = availableWorkshopDates(config);
  const service = config.services.find((item) => item.service_id === serviceId);
  const selectedDate = date || dates[0]?.date || "";
  const times = dates.find((day) => day.date === selectedDate)?.times ?? [];
  const validSelection = canReviewSelection(config, serviceId, selectedDate, time);
  const canReview =
    validSelection &&
    (!requiresCustomer || Boolean(vehicle)) &&
    (!testWorkshop || Boolean(testFlow?.account.customer));
  const loadedAt = new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(fetchedAt));
  const goToStep = (next: number) => {
    setStep(next);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <TopBar
        backTo={{
          to: testWorkshop ? "/$slug" : "/$slug/home",
          params: { slug },
        }}
        showSignOut={testWorkshop}
      />
      <main className="mx-auto min-h-[calc(100dvh-64px)] w-full max-w-[420px] px-5 pb-10 pt-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <Pill tone="brand">Workshop live availability</Pill>
            {testWorkshop ? <Pill tone="muted">Read-only test</Pill> : null}
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">Book a service</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Choose a service and preferred Singapore time. {config.workshop.display_name} must
            confirm your appointment.
          </p>
        </div>

        <ol
          aria-label="Booking steps"
          className={cn("mb-7 grid gap-2", testWorkshop ? "grid-cols-4" : "grid-cols-3")}
        >
          {stepLabels.map((label, index) => (
            <li
              key={label}
              aria-current={index === step ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 text-xs font-medium",
                index === step ? "text-brand-strong" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                  index <= step
                    ? "bg-brand text-brand-foreground"
                    : "bg-secondary text-secondary-foreground",
                )}
              >
                {index < step ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>

        {existing ? <ExistingBooking slug={slug} booking={existing} /> : null}

        {step === 0 ? (
          <section aria-labelledby="workshop-services-title">
            <h2 id="workshop-services-title" className="text-lg font-semibold">
              Choose your service
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Live services from {config.workshop.display_name}
            </p>

            {requiresCustomer && !testWorkshop ? (
              <div className="my-4">
                {vehicle ? (
                  <div className="app-card flex items-center gap-3 p-4">
                    <NumberPlate plate={vehicle.plate} className="text-base" />
                    <p className="min-w-0 truncate text-sm font-medium">
                      {vehicleName(vehicle.make, vehicle.model)}
                    </p>
                  </div>
                ) : (
                  <Link
                    to="/$slug/add-car"
                    params={{ slug }}
                    className="app-card flex min-h-[56px] items-center justify-center border-dashed text-sm font-semibold text-brand"
                  >
                    + Add your car before continuing
                  </Link>
                )}
              </div>
            ) : null}

            <div className="mt-4 space-y-3">
              {config.services.map((item) => (
                <WorkshopServiceCard
                  key={item.service_id}
                  service={item}
                  selected={item.service_id === serviceId}
                  onSelect={() => setServiceId(item.service_id)}
                />
              ))}
            </div>
            {config.services.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                The Workshop API returned no available services.
              </p>
            ) : null}
            {!testWorkshop ? <ExistingMenuLink slug={slug} /> : null}
          </section>
        ) : null}

        {step === 1 && testWorkshop && testFlow ? (
          <TestWorkshopCustomerDetails
            key={testFlow.account.customer?.id ?? "new-profile"}
            account={testFlow.account}
            selectedVehicleId={testFlow.selectedVehicleId}
            onSelectVehicle={testFlow.onSelectVehicle}
            onContinue={() => goToStep(dateStep)}
          />
        ) : null}

        {step === dateStep ? (
          <section aria-labelledby="workshop-times-title">
            <h2 id="workshop-times-title" className="text-lg font-semibold">
              Choose a preferred time
            </h2>
            <p className="mb-5 mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Clock3 className="h-4 w-4" /> Singapore time · SGT (UTC+8)
            </p>
            <h3 className="mb-3 text-sm font-semibold">Preferred date</h3>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2">
              {dates.map((day) => {
                const label = dayLabel(day.date);
                return (
                  <button
                    key={day.date}
                    type="button"
                    aria-pressed={selectedDate === day.date}
                    onClick={() => {
                      setDate(day.date);
                      setTime("");
                    }}
                    className={cn(
                      "flex min-h-[76px] w-16 shrink-0 flex-col items-center justify-center rounded-2xl border text-sm transition-colors",
                      selectedDate === day.date
                        ? "border-brand bg-brand text-brand-foreground shadow-sm"
                        : "border-border bg-card",
                    )}
                  >
                    <span className="text-xs">{label.weekday}</span>
                    <span className="text-lg font-bold leading-tight">{label.day}</span>
                    <span className="text-xs">{label.month}</span>
                  </button>
                );
              })}
            </div>
            <h3 className="mb-3 mt-5 text-sm font-semibold">Available arrival times</h3>
            <div className="grid grid-cols-3 gap-2">
              {times.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === time}
                  onClick={() => setTime(value)}
                  className={cn(
                    "min-h-[48px] rounded-2xl border px-2 text-sm font-semibold transition-colors",
                    value === time
                      ? "border-brand bg-brand text-brand-foreground shadow-sm"
                      : "border-border bg-card",
                  )}
                >
                  {singaporeTime(value)}
                </button>
              ))}
            </div>
            {dates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                The Workshop API returned no available times right now.
              </p>
            ) : null}
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Availability is a live snapshot, not a reservation. Selecting a time does not confirm
              it.
            </p>
          </section>
        ) : null}

        {step === reviewStep && service && canReview ? (
          <ReviewSelection
            config={config}
            service={service}
            date={selectedDate}
            time={time}
            vehicle={vehicle}
            customer={testFlow?.account.customer ?? null}
            testWorkshop={testWorkshop}
            slug={slug}
          />
        ) : null}

        <div className="mt-5 flex items-start gap-3 rounded-2xl bg-secondary p-4 text-sm leading-relaxed">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <p>
            Workshop confirmation required. Selecting an available time does not reserve or confirm
            it.
          </p>
        </div>

        <div className="mt-6 flex gap-3">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => goToStep(step - 1)}
              className="flex min-h-[52px] items-center justify-center gap-1 rounded-2xl border border-border bg-card px-4 text-sm font-semibold"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          ) : null}
          {step === 0 ? (
            <BrandButton
              disabled={!service || (!testWorkshop && requiresCustomer && !vehicle)}
              onClick={() => goToStep(1)}
            >
              {!testWorkshop && requiresCustomer && !vehicle
                ? "Add your car first"
                : testWorkshop
                  ? "Continue to your details"
                  : "Choose date & time"}
            </BrandButton>
          ) : null}
          {step === dateStep ? (
            <BrandButton disabled={!canReview} onClick={() => goToStep(reviewStep)}>
              Review selection <ArrowRight className="ml-2 h-4 w-4" />
            </BrandButton>
          ) : null}
        </div>
        {step === reviewStep && testWorkshop && service && canReview && vehicle ? (
          <TestWorkshopSubmit
            selectionKey={`${serviceId}|${selectedDate}|${time}|${vehicle.id}`}
            input={{ serviceId, date: selectedDate, time, vehicleId: vehicle.id }}
            onSlotFull={() => {
              setTime("");
              goToStep(dateStep);
            }}
          />
        ) : null}

        <footer className="mt-7 text-center">
          <p className="text-xs text-muted-foreground">
            Original Workshop API · Loaded {loadedAt} SGT
          </p>
          {testWorkshop ? (
            <p className="mt-3 text-sm font-semibold">Editor preview only · TEST WORKSHOP</p>
          ) : null}
        </footer>
      </main>
    </>
  );
}

function WorkshopServiceCard({
  service,
  selected,
  onSelect,
}: {
  service: WorkshopBookingService;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "app-card flex min-h-[104px] w-full items-start gap-3 p-4 text-left transition-colors",
        selected && "border-brand bg-brand-soft ring-1 ring-brand",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
          selected ? "border-brand bg-brand text-brand-foreground" : "border-border bg-card",
        )}
      >
        {selected ? <Check className="h-4 w-4" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{service.name}</span>
        {service.description ? (
          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
            {service.description}
          </span>
        ) : null}
        <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="text-sm font-semibold text-brand-strong">{servicePrice(service)}</span>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" /> {service.duration_minutes} minutes
          </span>
        </span>
      </span>
    </button>
  );
}

function ReviewSelection({
  config,
  service,
  date,
  time,
  vehicle,
  customer,
  testWorkshop,
  slug,
}: {
  config: WorkshopBookingConfig;
  service: WorkshopBookingService;
  date: string;
  time: string;
  vehicle: Vehicle | null;
  customer: Customer | null;
  testWorkshop: boolean;
  slug: WorkshopBookingSlug;
}) {
  return (
    <section aria-labelledby="workshop-review-title">
      <div className="flex items-center gap-2">
        <h2 id="workshop-review-title" className="text-lg font-semibold">
          Review your selection
        </h2>
        <Pill>Not confirmed</Pill>
      </div>
      <p className="mb-5 mt-2 text-sm text-muted-foreground">Preferred visit · {testWorkshop ? "Not sent yet" : "Nothing sent"}</p>
      <div className="app-card divide-y divide-border px-5">
        <div className="py-5">
          <p className="text-xs text-muted-foreground">Service</p>
          <p className="mt-1 font-semibold">{service.name}</p>
          <p className="mt-2 text-sm text-brand-strong">
            {servicePrice(service)} · {service.duration_minutes} minutes
          </p>
        </div>
        <div className="flex items-start gap-3 py-5">
          <CalendarDays className="mt-1 h-5 w-5 shrink-0 text-brand" />
          <div>
            <p className="font-semibold">{singaporeDate(date)}</p>
            <p className="mt-1 text-sm">{singaporeTime(time)} · Singapore time</p>
            <p className="mt-1 text-xs text-muted-foreground">SGT (UTC+8)</p>
          </div>
        </div>
        {customer ? (
          <div className="py-5">
            <p className="text-xs text-muted-foreground">Customer</p>
            <p className="mt-1 font-semibold">{customer.name}</p>
            <p className="mt-1 break-all text-sm text-muted-foreground">{customer.email}</p>
            <p className="mt-1 text-sm">+65 {customer.mobile}</p>
          </div>
        ) : null}
        {vehicle ? (
          <div className="py-5">
            <p className="mb-3 text-xs text-muted-foreground">Your car</p>
            <div className="flex items-center gap-3">
              <NumberPlate plate={vehicle.plate} className="text-sm" />
              {vehicleName(vehicle.make, vehicle.model) ? (
                <p className="truncate text-sm font-medium">
                  {vehicleName(vehicle.make, vehicle.model)}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="py-5">
          <p className="text-xs text-muted-foreground">Workshop</p>
          <p className="mt-1 font-semibold">{config.workshop.display_name}</p>
          <p className="mt-1 text-xs text-muted-foreground">Workshop confirmation required</p>
        </div>
      </div>
      {!testWorkshop ? (
        <div className="mt-4 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Workshop appointments are not submitted in this step. To send an existing customer-app
            request, use the previous SG Car Services menu.
          </p>
          <ExistingMenuLink slug={slug} />
        </div>
      ) : null}
    </section>
  );
}

function ExistingMenuLink({ slug }: { slug: string }) {
  return (
    <Link
      to="/$slug/book"
      params={{ slug }}
      search={{ source: "local" }}
      className="mt-4 flex min-h-[48px] items-center justify-center rounded-2xl border border-border bg-card px-4 text-center text-sm font-semibold text-brand-strong"
    >
      Use existing customer-app request menu
    </Link>
  );
}

function ExistingBooking({ slug, booking }: { slug: string; booking: BookingSummary }) {
  return (
    <Link
      to="/$slug/requested"
      params={{ slug }}
      search={{ id: booking.id }}
      className="app-card mb-5 block border-attention bg-attention-soft p-4 text-sm"
    >
      <span className="font-semibold">This car already has an upcoming request.</span>{" "}
      <span className="text-muted-foreground">Tap to view it before choosing another time.</span>
    </Link>
  );
}

function TestWorkshopSubmit({
  selectionKey,
  input,
  onSlotFull,
}: {
  selectionKey: string;
  input: { serviceId: string; date: string; time: string; vehicleId: string };
  onSlotFull: () => void;
}) {
  const queryClient = useQueryClient();
  const submit = useServerFn(submitTestWorkshopBooking);
  const [privacy, setPrivacy] = useState(false);
  // One idempotency key per selection, so retries return the same reference.
  const keys = useRef(new Map<string, string>());
  const [result, setResult] = useState<{ key: string; value: AppointmentResult } | null>(null);
  const mutation = useMutation({
    mutationFn: (idempotencyKey: string) =>
      submit({
        data: {
          slug: "test-workshop-booking-demo",
          ...input,
          idempotencyKey,
          privacyAcknowledged: true,
        },
      }),
    onSuccess: (value) => {
      setResult({ key: selectionKey, value });
      void queryClient.invalidateQueries({ queryKey: workshopBookingConfigOptions("test-workshop-booking-demo").queryKey });
    },
    onError: (e) =>
      setResult({
        key: selectionKey,
        value: { kind: "failed", message: e instanceof Error ? e.message : "Something went wrong." },
      }),
  });
  const current = result?.key === selectionKey ? result.value : null;

  if (current?.kind === "received") {
    return (
      <section className="app-card mt-5 p-5" aria-live="polite">
        <div className="flex items-center gap-2">
          <Check className="h-5 w-5 text-brand" />
          <h2 className="text-lg font-semibold">Request received</h2>
          <Pill>Not confirmed</Pill>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Booking reference</p>
        <p className="font-mono text-lg font-semibold">{current.reference}</p>
        <p className="mt-3 text-sm leading-relaxed">
          The workshop will confirm your visit. Your requested time is not confirmed yet.
        </p>
      </section>
    );
  }

  const send = () => {
    let key = keys.current.get(selectionKey);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(selectionKey, key);
    }
    mutation.mutate(key);
  };

  return (
    <div className="mt-5 space-y-4">
      <label className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]"
          checked={privacy}
          onChange={(e) => setPrivacy(e.target.checked)}
        />
        <span>I agree that the workshop may use my details to handle this booking request.</span>
      </label>
      {current ? (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <p className="font-semibold">Request not sent</p>
          <p className="mt-1">{current.message}</p>
          {current.kind === "slot-full" ? (
            <button type="button" className="mt-3 font-semibold text-brand-strong underline" onClick={onSlotFull}>
              Choose another time
            </button>
          ) : null}
        </div>
      ) : null}
      <BrandButton disabled={!privacy || mutation.isPending} onClick={send}>
        {mutation.isPending ? "Sending request…" : current ? "Try again" : "Send booking request"}
      </BrandButton>
    </div>
  );
}
