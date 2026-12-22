import { useState } from "react";
import { RotateCcw, Sliders } from "lucide-react";

const DEFAULTS = {
  batchSize: 20,
  runCost: 240,
  aov: 175,
  commissionPct: 16,
  dropFee: 8,
  collectionOps: 5,
  supportReserve: 6.5,
  packaging: 3,
  paymentTech: 1.5,
};

export function UnitEconomicsCard() {
  const [batchSize, setBatchSize] = useState(DEFAULTS.batchSize);
  const [runCost, setRunCost] = useState(DEFAULTS.runCost);
  const [aov, setAov] = useState(DEFAULTS.aov);
  const [commissionPct, setCommissionPct] = useState(DEFAULTS.commissionPct);
  const [dropFee, setDropFee] = useState(DEFAULTS.dropFee);
  const [collectionOps, setCollectionOps] = useState(DEFAULTS.collectionOps);
  const [supportReserve, setSupportReserve] = useState(DEFAULTS.supportReserve);
  const [packaging, setPackaging] = useState(DEFAULTS.packaging);
  const [paymentTech, setPaymentTech] = useState(DEFAULTS.paymentTech);

  const commissionPerOrder = (aov * commissionPct) / 100;
  const platformRevenue = commissionPerOrder + dropFee;
  const pooledDelivery = runCost / Math.max(batchSize, 1);
  const totalCosts =
    pooledDelivery + collectionOps + supportReserve + packaging + paymentTech;
  const contribution = platformRevenue - totalCosts;

  const resetDefaults = () => {
    setBatchSize(DEFAULTS.batchSize);
    setRunCost(DEFAULTS.runCost);
    setAov(DEFAULTS.aov);
    setCommissionPct(DEFAULTS.commissionPct);
    setDropFee(DEFAULTS.dropFee);
    setCollectionOps(DEFAULTS.collectionOps);
    setSupportReserve(DEFAULTS.supportReserve);
    setPackaging(DEFAULTS.packaging);
    setPaymentTech(DEFAULTS.paymentTech);
  };

  return (
    <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-swiggy-orange">
            <Sliders className="h-3.5 w-3.5" />
            Editable Unit Economics Model
          </span>
          <h2 className="mt-1 text-xl font-extrabold text-ink-primary">
            Pooled Delivery Allocation & Contribution Simulator
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Illustrative scenario arithmetic only — not verified Swiggy rider economics.
          </p>
        </div>

        <button
          type="button"
          onClick={resetDefaults}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong px-3.5 py-2 text-xs font-bold text-ink-secondary hover:bg-surface-muted"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Assumptions
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Editable Controls */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl bg-surface-muted/60 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-ink-secondary">
              <label htmlFor="econ-batch-size">Batch Size (Fulfilled Orders)</label>
              <span className="text-sm font-extrabold text-swiggy-orange">
                {batchSize} orders
              </span>
            </div>
            <input
              id="econ-batch-size"
              type="range"
              min={5}
              max={25}
              step={1}
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="mt-2 w-full cursor-pointer accent-swiggy-orange"
            />
            <div className="mt-1 flex justify-between text-[11px] font-semibold text-ink-muted">
              <span>5 orders (Rs. {(runCost / 5).toFixed(0)}/ord)</span>
              <span>16 threshold (Rs. {(runCost / 16).toFixed(0)}/ord)</span>
              <span>25 orders (Rs. {(runCost / 25).toFixed(1)}/ord)</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Fixed Run Cost (Rs.)</span>
              <input
                type="number"
                min={50}
                max={1000}
                step={10}
                value={runCost}
                onChange={(e) => setRunCost(Math.max(1, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>

            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Avg Order Value (Rs.)</span>
              <input
                type="number"
                min={50}
                max={1000}
                step={5}
                value={aov}
                onChange={(e) => setAov(Math.max(1, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>

            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Restaurant Commission (%)</span>
              <input
                type="number"
                min={0}
                max={35}
                step={1}
                value={commissionPct}
                onChange={(e) => setCommissionPct(Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>

            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Student Drop Fee (Rs.)</span>
              <input
                type="number"
                min={0}
                max={50}
                step={1}
                value={dropFee}
                onChange={(e) => setDropFee(Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>

            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Collection Point Ops (Rs./ord)</span>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={collectionOps}
                onChange={(e) => setCollectionOps(Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>

            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Refunds & Support (Rs./ord)</span>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={supportReserve}
                onChange={(e) => setSupportReserve(Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>

            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Labels & Packaging (Rs./ord)</span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={packaging}
                onChange={(e) => setPackaging(Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>

            <label className="block rounded-xl border border-border-subtle p-3 text-xs">
              <span className="font-semibold text-ink-muted">Payment & Tech (Rs./ord)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={paymentTech}
                onChange={(e) => setPaymentTech(Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full text-sm font-extrabold text-ink-primary focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Live Per-Order P&L Breakdown */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface-dark p-5 text-white lg:col-span-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-swiggy-orange">
              Per-Order Scenario Output ({batchSize} Orders)
            </p>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-neutral-300">
                <span>Commission ({commissionPct}% of Rs. {aov})</span>
                <span className="font-bold text-white">Rs. {commissionPerOrder.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-neutral-300">
                <span>Student Campus Drop Fee</span>
                <span className="font-bold text-white">Rs. {dropFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-y border-neutral-700 py-2 font-extrabold text-status-mint">
                <span>Illustrative Platform Revenue</span>
                <span>Rs. {platformRevenue.toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-neutral-400">
                <span>Pooled Delivery (Rs. {runCost} / {batchSize})</span>
                <span>(Rs. {pooledDelivery.toFixed(2)})</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span>Collection Point Ops</span>
                <span>(Rs. {collectionOps.toFixed(2)})</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span>Refunds & Support Reserve</span>
                <span>(Rs. {supportReserve.toFixed(2)})</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span>Labels / Packaging</span>
                <span>(Rs. {packaging.toFixed(2)})</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span>Payment / Tech</span>
                <span>(Rs. {paymentTech.toFixed(2)})</span>
              </div>
            </div>
          </div>

          <div
            className={`mt-5 rounded-xl p-4 ${
              contribution >= 0
                ? "bg-status-green/20 text-status-mint"
                : "bg-red-500/20 text-red-200"
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wider">
              Illustrative Contribution / Order
            </p>
            <p className="mt-1 text-3xl font-extrabold">
              {contribution >= 0 ? "+" : "-"}Rs. {Math.abs(contribution).toFixed(2)}
            </p>
            <p className="mt-1 text-[11px] opacity-90">
              {contribution >= 0
                ? "Positive unit contribution at this batch density."
                : "Negative contribution — increase batch threshold or lower run cost."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}