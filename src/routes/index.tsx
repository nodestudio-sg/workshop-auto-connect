import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, FlaskConical, Wrench } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Workshop customer app" },
      {
        name: "description",
        content:
          "Open the link your car workshop sent you to book servicing and follow your car's progress.",
      },
      { property: "og:title", content: "Workshop customer app" },
      {
        property: "og:description",
        content: "Open the link your car workshop sent you to view your car and book servicing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-[420px]">
        <div className="app-card px-6 py-8 text-center">
          <h1 className="text-xl font-semibold">Workshop customer app</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Open your workshop below to see its customer services and booking journey.
          </p>
        </div>
        <nav aria-label="Workshops" className="mt-5 space-y-3">
          <Link
            to="/$slug"
            params={{ slug: "sgcarservices" }}
            className="app-card flex min-h-[72px] items-center gap-4 p-4"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Wrench className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-sm font-semibold">SG Car Services</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Existing customer sign-in and services
              </span>
            </span>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
          <Link
            to="/$slug"
            params={{ slug: "test-workshop-booking-demo" }}
            className="app-card flex min-h-[72px] items-center gap-4 p-4"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <FlaskConical className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-sm font-semibold">TEST WORKSHOP</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Email sign-in, saved vehicles and read-only booking review
              </span>
            </span>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
        </nav>
      </div>
    </main>
  );
}
