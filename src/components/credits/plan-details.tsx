import { formatCredits, editCreditCost, type SubscriptionPlan } from "@/lib/credits";

export function PlanDetails({ plan, price, period }: { plan: SubscriptionPlan; price: string; period: string }) {
  return <div className="min-w-0 flex-1 space-y-1">
    <p className="flex flex-wrap items-center gap-2 font-medium">{plan.label}{plan.badge && <span className="text-xs text-primary">{plan.badge}</span>}</p>
    <p className="font-display text-2xl text-foreground">{formatCredits(plan.credits)} <span className="font-sans text-sm text-muted-foreground">credits / {period}</span></p>
    <p className="text-sm font-medium">{price} / {period}</p>
    <p className="text-xs text-muted-foreground">Up to {Math.floor(plan.credits / editCreditCost(5))} edits of up to 5 seconds</p>
    {plan.id === "cineflow_weekly" && <p className="text-xs text-muted-foreground">Renews weekly · cancel in Apple Settings</p>}
  </div>;
}