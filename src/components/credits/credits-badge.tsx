import { useEffect, useState } from "react";
import { Film } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { onPaywall, useCredits } from "@/hooks/use-credits";
import { AppleSubscriptions } from "./apple-subscriptions";
import { supportsApplePurchases } from "@/lib/revenuecat";
import { useSubscription } from "@/hooks/use-subscription";
import { formatCredits, FREE_SIGNUP_CREDITS, editCreditCost } from "@/lib/credits";

export function CreditsBadge() {
  const { data } = useCredits();
  const balance = data?.balance;
  const [open, setOpen] = useState(false);
  const [apple, setApple] = useState(false);
  const subscription = useSubscription();
  useEffect(() => { setApple(supportsApplePurchases()); }, []);
  useEffect(() => onPaywall(() => setOpen(true)), []);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-auto gap-1.5 rounded-full border border-primary/40 px-2.5 py-1 text-xs text-primary hover:bg-primary/10"
        aria-label="Your credits"
      >
        <Film className="size-3.5" />
        {balance == null ? "–" : formatCredits(balance)} <span className="hidden sm:inline">credits</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Your credits</DialogTitle>
            <DialogDescription>
              You have {formatCredits(balance ?? 0)} credits. Edits up to 5 seconds cost {formatCredits(editCreditCost(5))} credits; over 5 and up to 10 seconds cost {formatCredits(editCreditCost(10))} credits. Minimum clip length is 3 seconds. Longer clips are charged per section. New accounts receive {formatCredits(FREE_SIGNUP_CREDITS)} trial credits once.
            </DialogDescription>
          </DialogHeader>
          {apple ? <AppleSubscriptions /> : subscription.data?.premium ? <p className="text-sm text-primary">CineFlow Premium active · clean exports</p> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
