import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  MailCheck,
  MapPin,
  Phone,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  cleanMobile,
  CodeError,
  NotACustomerError,
  requestCode,
  requestPasswordReset,
  signInWithEmail,
  signOut,
  verifyCode,
} from "@/lib/auth";
import {
  fetchTestWorkshopAccount,
  requestTestWorkshopEmailLink,
  TEST_WORKSHOP_SLUG,
} from "@/lib/test-workshop-account";
import { fetchCustomer } from "@/lib/customer";
import { isDemoSignInActive } from "@/lib/demo-mode";
import { isTestWorkshopSlug } from "@/lib/workshop-booking";
import { BrandButton, Pill, useWorkshop } from "@/components/app/workshop-ui";
import { InstallHint } from "@/components/app/install-hint";
import { phoneLinks, WorkshopLogo } from "@/components/app/app-shell";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/$slug/")({
  head: ({ params }) => {
    const testWorkshop = isTestWorkshopSlug(params.slug);
    const title = testWorkshop ? "TEST WORKSHOP · Customer booking" : "Sign in";
    const description = testWorkshop
      ? "Sign in with a one-time email link, save your details and review a TEST WORKSHOP booking without sending it."
      : `Sign in with your mobile number to see your car at ${params.slug}.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: SignInScreen,
});

const inputClass =
  "min-h-[52px] w-full rounded-2xl border border-input bg-card px-4 text-base outline-none transition-colors focus:border-brand-strong";

function SignInScreen() {
  const { slug } = Route.useParams();
  if (isTestWorkshopSlug(slug)) return <TestWorkshopEntry slug={slug} />;
  return <CustomerSignInScreen />;
}

function TestWorkshopEntry({ slug }: { slug: string }) {
  const workshop = useWorkshop();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const accountQuery = useQuery({
    queryKey: ["test-workshop-account", TEST_WORKSHOP_SLUG],
    queryFn: fetchTestWorkshopAccount,
    staleTime: 0,
    retry: false,
  });
  const account = accountQuery.data ?? null;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function sendLink() {
    setBusy(true);
    try {
      await requestTestWorkshopEmailLink(email);
      setSentTo(email.trim());
      toast.success("Your one-time sign-in link has been sent.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `We couldn't send the email link: ${error.message}`
          : "We couldn't send the email link. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function leaveAccount() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    toast.success("Signed out securely.");
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <div className="brand-hero px-5">
        <div className="mx-auto w-full max-w-[380px] pb-8 pt-12">
          <div className="flex items-center gap-4">
            <WorkshopLogo workshop={workshop} size={52} />
            <div className="min-w-0">
              <Pill tone="muted">Read-only test</Pill>
              <h1 className="mt-2 truncate text-xl">{workshop.name}</h1>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-brand-foreground/75">
                Secure customer booking
              </p>
            </div>
          </div>
        </div>
      </div>
      <main className="mx-auto w-full max-w-[380px] flex-1 px-0 pb-10 pt-8">
        {accountQuery.isLoading ? (
          <div className="app-card p-6 text-sm text-muted-foreground">Checking your sign-in…</div>
        ) : accountQuery.error ? (
          <div className="app-card p-6">
            <h2 className="text-lg">We couldn't check your account</h2>
            <p role="alert" className="mt-2 text-sm text-attention">
              {accountQuery.error instanceof Error
                ? accountQuery.error.message
                : "Please try again."}
            </p>
            <BrandButton className="mt-5" onClick={() => void accountQuery.refetch()}>
              Try again
            </BrandButton>
          </div>
        ) : account ? (
          <div className="space-y-4">
            <div className="app-card p-6">
              <div className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 text-success" />
                <Pill tone="success">Verified email</Pill>
              </div>
              <h2 className="mt-4 text-lg">
                {account.customer ? `Welcome back, ${account.customer.name}` : "You're signed in"}
              </h2>
              <p className="mt-2 break-all text-sm text-muted-foreground">{account.user.email}</p>
              {account.customer ? (
                <p className="mt-3 text-sm">
                  Your name, mobile and {account.vehicles.length === 1 ? "vehicle are" : "vehicles are"} ready
                  to prefill your next booking.
                </p>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  On your first booking, we'll ask for your name, Singapore mobile and vehicle plate.
                </p>
              )}
              <Link to="/$slug/book" params={{ slug }} className="mt-6 block">
                <BrandButton>
                  {account.customer ? "Start another booking" : "Start your first booking"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </BrandButton>
              </Link>
            </div>
            <button
              type="button"
              onClick={() => void leaveAccount()}
              className="app-card flex min-h-[52px] w-full items-center justify-center gap-2 text-sm font-semibold text-muted-foreground"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        ) : (
          <div className="app-card p-6">
            <MailCheck className="h-7 w-7 text-brand" />
            <h2 className="mt-4 text-lg">Sign in with a one-time email link</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              No password, n8n or WhatsApp code. Your verified email keeps your saved details private.
            </p>
            {sentTo ? (
              <div className="mt-6 rounded-2xl bg-success-soft p-4">
                <p className="text-sm font-semibold text-success">Check your inbox</p>
                <p className="mt-1 break-all text-sm">{sentTo}</p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Open the one-time link on this device, then return here to continue.
                </p>
              </div>
            ) : (
              <form
                className="mt-6"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (emailValid && !busy) void sendLink();
                }}
              >
                <label htmlFor="test-email-link" className="text-sm font-medium">
                  Email address
                </label>
                <input
                  id="test-email-link"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={cn(inputClass, "mt-2")}
                />
                <BrandButton type="submit" disabled={!emailValid || busy} className="mt-5">
                  {busy ? "Sending link…" : "Email me a sign-in link"}
                </BrandButton>
              </form>
            )}
            {sentTo ? (
              <button
                type="button"
                className="mt-4 min-h-[44px] w-full text-sm font-medium text-brand-strong"
                onClick={() => {
                  setSentTo("");
                  setEmail("");
                }}
              >
                Use a different email
              </button>
            ) : null}
          </div>
        )}
        <p className="mt-6 text-center text-sm font-semibold">Preview only · No booking sent.</p>
      </main>
    </div>
  );
}

function CustomerSignInScreen() {
  const { slug } = Route.useParams();
  const workshop = useWorkshop();
  const navigate = useNavigate();
  const [method, setMethod] = useState<"mobile" | "email">("mobile");

  // Demo sign-in only when DEMO_MODE is on in code AND this workshop is
  // flagged in the database. Until that answers, the real OTP path is used.
  const { data: demo = false, isPending: demoPending } = useQuery({
    queryKey: ["demo-sign-in", workshop.id],
    queryFn: () => isDemoSignInActive(workshop.id),
    staleTime: Infinity,
  });

  // Skip sign-in only if the session already belongs to a customer of THIS
  // workshop. A session from another workshop's link must still sign in here,
  // or the home screen would bounce straight back.
  useEffect(() => {
    void supabase.auth.getSession().then(async ({ data }) => {
      if (data.session && (await fetchCustomer(slug))) {
        navigate({ to: "/$slug/home", params: { slug } });
      }
    });
  }, [navigate, slug]);

  const goHome = () => navigate({ to: "/$slug/home", params: { slug } });

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <div className="brand-hero px-5">
        <div className="mx-auto w-full max-w-[380px] pb-8 pt-12">
          <div className="flex items-center gap-4">
            <WorkshopLogo workshop={workshop} size={52} />
            <div className="min-w-0">
              <h1 className="truncate text-xl">{workshop.name}</h1>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-brand-foreground/75">
                Customer service portal
              </p>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-[380px] flex-1 px-5 pb-10 pt-8">
        <div className="app-card overflow-hidden">
          <div className="p-6">
            <h2 className="mb-5 text-lg">Sign in</h2>
            {demo ? (
              <div className="mb-4">
                <Pill>Demo sign-in</Pill>
              </div>
            ) : null}

            <div
              role="tablist"
              aria-label="Sign-in method"
              className="grid grid-cols-2 border-b border-border"
            >
              <MethodTab
                active={method === "mobile"}
                onClick={() => setMethod("mobile")}
                icon={Smartphone}
                label="Mobile"
              />
              <MethodTab
                active={method === "email"}
                onClick={() => setMethod("email")}
                icon={Mail}
                label="Email"
              />
            </div>

            <div className="mt-6">
              {method === "mobile" ? (
                <MobileSignIn slug={slug} demo={demo} demoPending={demoPending} onDone={goHome} />
              ) : (
                <EmailSignIn slug={slug} workshopName={workshop.name} onDone={goHome} />
              )}
            </div>
          </div>
        </div>

        <Link
          to="/$slug/sign-up"
          params={{ slug }}
          className="app-card mt-4 flex min-h-[64px] items-center justify-between gap-3 px-6 py-4"
        >
          <span>
            <span className="block text-sm font-semibold">New to {workshop.name}?</span>
            <span className="block text-xs text-muted-foreground">
              Create an account in a minute. Company fleets welcome.
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-brand-strong">Sign up</span>
        </Link>

        <div className="mt-6">
          <InstallHint slug={slug} workshopName={workshop.name} />
        </div>

        <div className="mt-8 space-y-1 border-t border-border pt-5 text-center text-xs text-muted-foreground">
          <p className="flex items-start justify-center gap-1.5 leading-relaxed">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {workshop.address}
          </p>
          <a
            href={phoneLinks(workshop.phone).tel}
            className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-brand-strong"
          >
            <Phone className="h-3.5 w-3.5" />
            {workshop.phone}
          </a>
        </div>
      </main>
    </div>
  );
}

function MethodTab({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Mail;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "flex min-h-[44px] items-center justify-center gap-2 border-b-2 text-sm font-semibold transition-colors",
        active ? "border-brand-strong text-foreground" : "border-transparent text-muted-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function MobileSignIn({
  slug,
  demo,
  demoPending,
  onDone,
}: {
  slug: string;
  demo: boolean;
  demoPending: boolean;
  onDone: () => void;
}) {
  const [step, setStep] = useState<"mobile" | "code">("mobile");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const mobileValid = cleanMobile(mobile).length === 8;
  const codeValid = code.length === 6;

  async function sendCode() {
    setBusy(true);
    try {
      await requestCode(slug, mobile, demo);
      setCode("");
      setStep("code");
    } catch (error) {
      toast.error(
        error instanceof CodeError
          ? error.message
          : "We couldn't send a code just now. Please try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitCode() {
    setBusy(true);
    try {
      await verifyCode(slug, mobile, code, demo);
      onDone();
    } catch (error) {
      toast.error(
        error instanceof CodeError
          ? error.message
          : "That code didn't work, or it has expired. Please try again.",
      );
      setBusy(false);
    }
  }

  if (step === "mobile") {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (mobileValid && !busy && !demoPending) void sendCode();
        }}
      >
        <label
          htmlFor="mobile"
          className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          Mobile number
        </label>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-input bg-card px-4 focus-within:border-brand-strong">
          <span className="text-base text-muted-foreground">+65</span>
          <input
            id="mobile"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="9123 4567"
            value={mobile}
            onChange={(event) => setMobile(event.target.value.replace(/[^\d ]/g, ""))}
            className="min-h-[52px] w-full bg-transparent text-base outline-none"
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {demo
            ? "Demo: no code is sent. Any 6-digit code signs you in."
            : "We'll send a 6-digit code to your WhatsApp."}
        </p>
        <BrandButton type="submit" disabled={!mobileValid || busy || demoPending} className="mt-5">
          {busy ? "Sending…" : "Send code"}
        </BrandButton>
      </form>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (codeValid && !busy) void submitCode();
      }}
    >
      <label htmlFor="code" className="text-sm font-medium">
        Enter the 6-digit code
      </label>
      <p className="mt-1 text-xs text-muted-foreground">
        {demo ? `Demo: any 6-digit code works for +65 ${mobile}` : `Sent on WhatsApp to +65 ${mobile}`}
      </p>
      <input
        id="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        value={code}
        maxLength={6}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
        className="mt-3 min-h-[56px] w-full rounded-2xl border border-input bg-card px-3 text-center text-2xl tracking-[0.4em] outline-none focus:border-brand"
      />
      <BrandButton type="submit" disabled={!codeValid || busy} className="mt-5">
        {busy ? "Signing in…" : "Sign in"}
      </BrandButton>
      <button
        type="button"
        onClick={() => {
          setCode("");
          setStep("mobile");
        }}
        className="mt-3 min-h-[44px] w-full text-sm text-muted-foreground"
      >
        Change number
      </button>
    </form>
  );
}

function EmailSignIn({
  slug,
  workshopName,
  onDone,
}: {
  slug: string;
  workshopName: string;
  onDone: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function submit() {
    setBusy(true);
    try {
      await signInWithEmail(slug, email, password);
      onDone();
    } catch (error) {
      toast.error(
        error instanceof NotACustomerError
          ? `This email isn't linked to ${workshopName} yet. Sign in with your mobile number first.`
          : "That email or password isn't right. Please try again.",
      );
      setBusy(false);
    }
  }

  async function forgot() {
    if (!emailValid) {
      toast.error("Enter your email address first.");
      return;
    }
    try {
      await requestPasswordReset(slug, email);
      toast.success("If that email has an account, we've sent a link to reset the password.");
    } catch {
      toast.error("We couldn't send the reset email just now. Please try again.");
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (emailValid && password && !busy) void submit();
      }}
      className="space-y-3"
    >
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={cn(inputClass, "mt-2")}
        />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-medium">
            Password
          </label>
          <button
            type="button"
            onClick={() => void forgot()}
            className="min-h-[36px] text-xs font-medium text-brand"
          >
            Forgot password?
          </button>
        </div>
        <div className="relative mt-1">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={cn(inputClass, "pr-12")}
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <BrandButton type="submit" disabled={!emailValid || !password || busy} className="!mt-5">
        {busy ? "Signing in…" : "Sign in"}
      </BrandButton>
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        First time? Sign in with your mobile number, then add an email and password in Account.
      </p>
    </form>
  );
}
