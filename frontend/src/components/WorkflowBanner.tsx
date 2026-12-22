import { CheckCircle2, PackageCheck, ShieldCheck, Store } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Order Solo",
    description: "Pick your meal and 9:30 PM drop window. No shared cart or group chasing.",
    icon: CheckCircle2,
  },
  {
    step: "02",
    title: "Auto-Batch",
    description: "Backend locks orders matching campus, kitchen, and window until threshold hits.",
    icon: Store,
  },
  {
    step: "03",
    title: "Single Dispatch",
    description: "Kitchen preps one manifest; one simulated rider drops at the approved gate.",
    icon: PackageCheck,
  },
  {
    step: "04",
    title: "One-Time PIN",
    description: "Collect your sealed package with a hashed, expiring single-use pickup code.",
    icon: ShieldCheck,
  },
];

export function WorkflowBanner() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="overflow-hidden rounded-3xl bg-surface-dark px-6 py-10 text-white sm:px-10 sm:py-12">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BrandLogo variant="on-dark" />
            <h2 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-white">
              Pool the logistics, not the people.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-400">
              Every student pays and tracks independently while Campus Drops consolidates kitchen
              prep and last-mile delivery into one scheduled campus run.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold text-neutral-300">
              <span className="rounded-lg border border-neutral-700 px-3 py-1.5">
                Student View
              </span>
              <span className="rounded-lg border border-neutral-700 px-3 py-1.5">
                Restaurant Manifest
              </span>
              <span className="rounded-lg border border-neutral-700 px-3 py-1.5">
                Ops Dispatch Gate
              </span>
              <span className="rounded-lg border border-neutral-700 px-3 py-1.5">
                Attendant PIN
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-neutral-800 bg-white/5 p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold tracking-wider text-swiggy-orange">
                      STEP {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-swiggy-orange" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}