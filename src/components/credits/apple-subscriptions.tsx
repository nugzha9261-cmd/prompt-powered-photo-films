import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { Check, CreditCard, ExternalLink, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { creditsKey } from "@/hooks/use-credits";
import { subscriptionKey, useSubscription } from "@/hooks/use-subscription";
import { SUBSCRIPTION_PLANS, formatCredits, editCreditCost } from "@/lib/credits";
import { cn } from "@/lib/utils";
import { PlanDetails } from "./plan-details";
import { getPaymentDelivery } from "@/lib/subscriptions.functions";
import { loadApplePackages, manageAppleSubscription, purchaseApplePackage, purchaseWasCancelled, restoreApplePurchases } from "@/lib/revenuecat";

const PERIODS: Record<string, string> = { P1W: "week", P1M: "month", P3M: "3 months" };

export function AppleSubscriptions() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const subscription = useSubscription();
  const queryClient = useQueryClient();
  const delivery = useServerFn(getPaymentDelivery);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const mounted = useRef(true);
  const requestVersion = useRef(0);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const load = async () => {
    const version = ++requestVersion.current;
    if (!userId) { setLoading(false); setPackages([]); setError(null); return; }
    setLoading(true); setError(null); setPackages([]);
    try {
      const next = await loadApplePackages(userId);
      if (mounted.current && version === requestVersion.current) setPackages(next);
    } catch (e) {
      if (mounted.current && version === requestVersion.current) setError(e instanceof Error ? e.message : "Subscriptions couldn't load.");
    } finally { if (mounted.current && version === requestVersion.current) setLoading(false); }
  };
  useEffect(() => { void load(); }, [userId]);

  const retry = () => {
    void load();
    if (!subscription.data || subscription.isError) void subscription.refetch();
  };

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: creditsKey }),
      queryClient.invalidateQueries({ queryKey: subscriptionKey }),
    ]);
  };

  useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    const check = async () => {
      try {
        const result = await delivery({ data: { transactionId: pending } });
        if (!cancelled && result.delivered) {
          await refresh();
          if (!cancelled) { setPending(null); toast.success(`${formatCredits(result.credits)} credits added to your account.`); }
        }
      } catch { /* Keep pending; don't invite a second charge when verification is delayed. */ }
    };
    void check();
    const timer = setInterval(() => void check(), 3_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [pending, delivery, queryClient]);

  const buy = async (pack: PurchasesPackage) => {
    if (!userId || busy || pending || !subscription.data?.checkoutReady) return;
    setBusy(pack.product.identifier); setError(null);
    try {
      const result = await purchaseApplePackage(userId, pack);
      if (!mounted.current) return;
      setPending(result.transaction.transactionIdentifier);
      await refresh();
    } catch (e) {
      if (!mounted.current || purchaseWasCancelled(e)) return;
      setError("Purchase couldn't finish. If Apple charged you, use Restore Purchases or contact Support before trying again.");
    } finally { if (mounted.current) setBusy(null); }
  };

  const restore = async () => {
    if (!userId || busy) return;
    setBusy("restore"); setError(null);
    try {
      await restoreApplePurchases(userId);
      await refresh();
      const verified = await subscription.refetch();
      toast.info(verified.data?.premium ? "Your subscription is restored. Restoring does not add credits again." : "Restore completed. No active subscription is confirmed for this CineFlow account yet.");
    } catch {
      if (mounted.current) setError("Couldn't restore purchases. Check your Apple account and try again.");
    } finally { if (mounted.current) setBusy(null); }
  };

  const manage = async () => {
    if (!userId || busy) return;
    setBusy("manage");
    try { await manageAppleSubscription(userId); }
    catch { setError("Couldn't open Apple subscriptions. You can manage them in your iPhone Settings."); }
    finally { if (mounted.current) setBusy(null); }
  };

  return <section className="space-y-4 border-t border-border pt-4" aria-label="Apple subscriptions">
    <h2 className="font-display text-xl">CineFlow Premium</h2>
    <p className="text-sm text-muted-foreground">Up to 5 seconds · {formatCredits(editCreditCost(5))} credits<br />Over 5 and up to 10 seconds · {formatCredits(editCreditCost(10))} credits</p>
    {!userId && <p className="text-sm text-muted-foreground">Sign in to choose a plan. <Button asChild variant="link" size="sm"><Link to="/auth">Sign in to subscribe</Link></Button></p>}
    {subscription.data?.premium && <p className="flex items-center gap-2 text-sm text-primary"><Check className="size-4" />Premium active · clean exports</p>}
    {pending && <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground"><Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" />Apple purchase completed. Your credits are awaiting confirmation; don’t purchase again.</p>}
    {userId && subscription.isError && <p role="alert" className="text-sm text-destructive">{subscription.error instanceof Error ? subscription.error.message : "Couldn't check your subscription."} <Button variant="link" size="sm" onClick={retry}>Retry connection</Button></p>}
    {userId && !subscription.data?.checkoutReady && !subscription.isPending && !subscription.isError && <p className="text-sm text-muted-foreground">New subscriptions are currently unavailable.</p>}
    {(!subscription.data || subscription.data.checkoutReady) && <div className="space-y-2">
      {SUBSCRIPTION_PLANS.map((plan) => {
        const pack = packages.find((item) => item.product.identifier === plan.id);
        const period = pack?.product.subscriptionPeriod ? PERIODS[pack.product.subscriptionPeriod] : undefined;
        const ready = pack && period ? pack : null;
        const active = subscription.data?.premium && subscription.data.productId === plan.id;
        const weekly = plan.id === "cineflow_weekly";
        return <div key={plan.id} className={cn("flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-4", weekly ? "border-primary bg-primary/5" : "border-border")}>
          <PlanDetails plan={plan} price={ready ? ready.product.priceString : plan.price} period={period ?? plan.period} />
          {!userId ? <Button asChild size="sm" variant={weekly ? "default" : "outline"}><Link to="/auth">Sign in to subscribe</Link></Button>
            : subscription.isError ? <Button size="sm" variant={weekly ? "default" : "outline"} disabled={Boolean(busy || pending)} onClick={retry}><RefreshCw />Retry</Button>
            : ready ? <Button size="sm" variant={weekly ? "default" : "outline"} disabled={Boolean(busy || pending || active || !subscription.data?.checkoutReady)} onClick={() => void buy(ready)}>
            {busy === plan.id ? <Loader2 className="animate-spin" /> : active ? <Check /> : <CreditCard />}{active ? "Current plan" : weekly ? "Start Weekly" : "Subscribe"}
          </Button> : loading || subscription.isPending ? <Button size="sm" variant={weekly ? "default" : "outline"} disabled><Loader2 className="animate-spin" />Connecting…</Button>
            : <Button size="sm" variant={weekly ? "default" : "outline"} disabled={Boolean(busy || pending)} onClick={retry}><RefreshCw />Retry</Button>}
        </div>;
      })}
      {userId && !subscription.isError && (loading || subscription.isPending) && <p role="status" className="text-xs text-muted-foreground">Connecting to the App Store…</p>}
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={Boolean(!userId || busy || pending)} onClick={() => void restore()}>{busy === "restore" ? <Loader2 className="animate-spin" /> : <RotateCcw />}Restore Purchases</Button>
      <Button size="sm" variant="ghost" disabled={Boolean(!userId || busy)} onClick={() => void manage()}><ExternalLink />Manage Subscription</Button>
    </div>
    <p className="text-xs leading-5 text-muted-foreground">Payment is charged to your Apple account. Subscriptions renew automatically unless canceled at least 24 hours before the current period ends. Your account is charged for renewal within 24 hours before that period ends. Manage or cancel in Apple account settings. Credits are granted for each paid period, carry over, and remain after refunds. Longer clips are charged per section. Restoring does not grant credits again.</p>
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground"><Link className="underline" to="/privacy">Privacy policy</Link><Link className="underline" to="/terms">Terms of use</Link><Link className="underline" to="/support">Support</Link></div>
  </section>;
}