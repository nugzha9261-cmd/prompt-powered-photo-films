import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AppleSubscriptions } from "./apple-subscriptions";

const mocks = vi.hoisted(() => ({ userId: "account-a" as string | null, read: vi.fn(), load: vi.fn(), buy: vi.fn() }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: mocks.userId ? { user: { id: mocks.userId } } : null }) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a> }));
vi.mock("@/lib/subscriptions.functions", () => ({ getSubscriptionStatus: mocks.read, getPaymentDelivery: vi.fn() }));
vi.mock("@/lib/revenuecat", async (original) => ({
  ...await original<typeof import("@/lib/revenuecat")>(), loadApplePackages: mocks.load, purchaseApplePackage: mocks.buy,
}));

const catalog = [
  { product: { identifier: "cineflow_weekly", subscriptionPeriod: "P1W", priceString: "$4.99" } },
  { product: { identifier: "cineflow_monthly", subscriptionPeriod: "P1M", priceString: "$14.99" } },
  { product: { identifier: "cineflow_quarterly", subscriptionPeriod: "P3M", priceString: "$34.99" } },
];
let client: QueryClient;
async function show() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => { render(<QueryClientProvider client={client}><AppleSubscriptions /></QueryClientProvider>); });
}
async function tick(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
}
beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks(); mocks.userId = "account-a";
  mocks.read.mockResolvedValue({ premium: false, checkoutReady: true, productId: null });
  mocks.load.mockResolvedValue(catalog);
});
afterEach(() => { cleanup(); client?.clear(); vi.useRealTimers(); });

describe("subscription connection states", () => {
  it("offers sign-in, not an endless connection, when signed out", async () => {
    mocks.userId = null;
    await show();
    expect(screen.getAllByRole("link", { name: "Sign in to subscribe" })).toHaveLength(4);
    expect(screen.queryByText("Connecting to the App Store…")).not.toBeInTheDocument();
    expect(mocks.load).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Restore Purchases" })).toBeDisabled();
  });
  it("ends a stalled account check within 12 seconds and can retry without enabling an unverified purchase", async () => {
    mocks.read.mockImplementationOnce(() => new Promise(() => {}));
    await show(); await tick(1);
    expect(screen.getByRole("button", { name: "Start Weekly" })).toBeDisabled();
    await tick(12_000);
    expect(screen.getByRole("alert")).toHaveTextContent("Checking your CineFlow subscription timed out");
    expect(screen.getAllByRole("button", { name: /^Retry$/ })).toHaveLength(3);
    expect(screen.queryByText("Connecting to the App Store…")).not.toBeInTheDocument();
    expect(mocks.buy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Retry connection" }));
    await tick(1);
    expect(screen.getByRole("button", { name: "Start Weekly" })).toBeEnabled();
    expect(mocks.read).toHaveBeenCalledTimes(2);
  });
  it("shows the catalog error and retries catalog loading instead of purchasing from fallback prices", async () => {
    mocks.load.mockRejectedValueOnce(new Error("Connecting to the App Store timed out. Check your connection and tap Retry."));
    await show(); await tick(1);
    expect(screen.getAllByRole("button", { name: /^Retry$/ })).toHaveLength(3);
    expect(mocks.buy).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: /^Retry$/ })[0]!);
    await tick(1);
    expect(screen.getByRole("button", { name: "Start Weekly" })).toBeEnabled();
    expect(mocks.load).toHaveBeenCalledTimes(2);
  });
});