import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CarFront, Mail, Plus } from "lucide-react";
import { toast } from "sonner";
import { BrandButton } from "./workshop-ui";
import { NumberPlate } from "./app-shell";
import {
  isValidTestMobile,
  isValidTestName,
  isValidTestPlate,
  normaliseTestPlate,
  saveTestWorkshopProfile,
  TEST_PROFILE_ERRORS,
  TEST_WORKSHOP_SLUG,
  TestProfileError,
  type TestWorkshopAccount,
} from "@/lib/test-workshop-account";
import { cn } from "@/lib/utils";

const inputClass =
  "mt-2 min-h-[52px] w-full rounded-2xl border border-input bg-card px-4 text-base outline-none transition-colors focus:border-brand-strong";

export function TestWorkshopCustomerDetails({
  account,
  selectedVehicleId,
  onSelectVehicle,
  onContinue,
}: {
  account: TestWorkshopAccount;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string) => void;
  onContinue: (vehicleId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(account.customer?.name ?? "");
  const [mobile, setMobile] = useState(account.customer?.mobile ?? "");
  const [addingVehicle, setAddingVehicle] = useState(account.vehicles.length === 0);
  const [newPlate, setNewPlate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVehicle = account.vehicles.find((vehicle) => vehicle.id === selectedVehicleId);
  const plate = addingVehicle ? newPlate : (selectedVehicle?.plate ?? "");
  const valid =
    isValidTestName(name) &&
    isValidTestMobile(mobile) &&
    isValidTestPlate(plate) &&
    Boolean(account.user.email_confirmed_at);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const vehicleId = await saveTestWorkshopProfile({ name, mobile, plate });
      await queryClient.invalidateQueries({
        queryKey: ["test-workshop-account", TEST_WORKSHOP_SLUG],
      });
      onSelectVehicle(vehicleId);
      toast.success(account.customer ? "Your details are saved." : "Your profile and vehicle are saved.");
      onContinue(vehicleId);
    } catch (cause) {
      setError(
        TEST_PROFILE_ERRORS[cause instanceof TestProfileError ? cause.reason : "failed"],
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="test-customer-details-title">
      <h2 id="test-customer-details-title" className="text-lg font-semibold">
        Your booking details
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Saved privately to your signed-in TEST WORKSHOP profile.
      </p>

      <form
        className="app-card mt-5 space-y-5 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !busy) void save();
        }}
      >
        <div className="flex items-start gap-3 rounded-2xl bg-secondary p-4">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Verified email</p>
            <p className="mt-1 break-all text-sm font-semibold">{account.user.email}</p>
          </div>
          <BadgeCheck aria-label="Email verified" className="h-5 w-5 shrink-0 text-success" />
        </div>

        <div>
          <label htmlFor="test-profile-name" className="text-sm font-medium">
            Full name
          </label>
          <input
            id="test-profile-name"
            autoComplete="name"
            autoCapitalize="words"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="test-profile-mobile" className="text-sm font-medium">
            Mobile number
          </label>
          <div className="mt-2 flex items-center gap-2 rounded-2xl border border-input bg-card px-4 focus-within:border-brand-strong">
            <span className="text-base text-muted-foreground">+65</span>
            <input
              id="test-profile-mobile"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={14}
              value={mobile}
              onChange={(event) => setMobile(event.target.value.replace(/[^\d+ ]/g, ""))}
              className="min-h-[52px] w-full bg-transparent text-base outline-none"
            />
          </div>
          {mobile && !isValidTestMobile(mobile) ? (
            <p className="mt-2 text-xs text-attention">Use 8 digits, starting with 8 or 9.</p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center gap-2">
            <CarFront className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-semibold">Vehicle for this booking</h3>
          </div>
          {account.vehicles.length > 0 ? (
            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Saved vehicles">
              {account.vehicles.map((vehicle) => {
                const selected = !addingVehicle && vehicle.id === selectedVehicleId;
                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setAddingVehicle(false);
                      setNewPlate("");
                      onSelectVehicle(vehicle.id);
                    }}
                    className={cn(
                      "flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border px-4 text-left",
                      selected ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-border bg-card",
                    )}
                  >
                    <NumberPlate plate={vehicle.plate} className="text-base" />
                    <span className="text-xs font-medium text-muted-foreground">
                      {selected ? "Selected" : "Choose"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {account.vehicles.length > 0 ? (
            <button
              type="button"
              aria-pressed={addingVehicle}
              onClick={() => {
                setAddingVehicle(true);
                setNewPlate("");
              }}
              className="mt-3 flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-strong"
            >
              <Plus className="h-4 w-4" /> Add another vehicle
            </button>
          ) : null}

          {addingVehicle || account.vehicles.length === 0 ? (
            <div className="mt-3">
              <label htmlFor="test-profile-plate" className="text-sm font-medium">
                {account.vehicles.length > 0 ? "New vehicle plate" : "Vehicle plate"}
              </label>
              <input
                id="test-profile-plate"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={10}
                value={newPlate}
                onChange={(event) => setNewPlate(event.target.value.toUpperCase())}
                className={cn(inputClass, "font-mono tracking-wider")}
              />
              {newPlate && !isValidTestPlate(newPlate) ? (
                <p className="mt-2 text-xs text-attention">Letters, numbers, then a letter.</p>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">
              Booking for {normaliseTestPlate(plate)}. You can add another vehicle above.
            </p>
          )}
        </div>

        {error ? (
          <p role="alert" className="rounded-2xl bg-attention-soft p-3 text-sm text-attention">
            {error}
          </p>
        ) : null}

        <BrandButton type="submit" disabled={!valid || busy}>
          {busy ? "Saving securely…" : "Save details & choose time"}
        </BrandButton>
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Your mobile and plate never sign you into someone else's records.
        </p>
      </form>
    </section>
  );
}
