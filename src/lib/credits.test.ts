import { describe, expect, it } from "vitest";
import { CREDITS_PER_EDIT, CREDITS_PER_VIDEO, FREE_SIGNUP_CREDITS, canAfford, SUBSCRIPTION_PLANS, videoCreditCost, editCreditCost, displayCredits } from "./credits";

describe("credits", () => {
  it("denominates weekly allowance as 512 credits", () => expect(displayCredits(SUBSCRIPTION_PLANS[0]?.credits ?? 0)).toBe(512));
  it("denominates the $14.99 monthly allowance as 1600 credits", () => expect(displayCredits(SUBSCRIPTION_PLANS.find(p => p.price === "$14.99")?.credits ?? 0)).toBe(1600));
  it("denominates quarterly allowance as 3840 credits", () => expect(displayCredits(SUBSCRIPTION_PLANS[2]?.credits ?? 0)).toBe(3840));
  it("displays a short edit charge of 128 credits", () => expect(displayCredits(editCreditCost(5))).toBe(128));
  it("displays a long edit charge of 256 credits", () => expect(displayCredits(editCreditCost(10))).toBe(256));
  it("preserves existing balance purchasing power", () => expect(displayCredits(462) / displayCredits(editCreditCost(5))).toBe(231));
  it("preserves one free short trial", () => expect(displayCredits(FREE_SIGNUP_CREDITS)).toBe(128));
  it("new accounts get exactly one 5-second trial video", () => {
    expect(FREE_SIGNUP_CREDITS).toBe(2);
    expect(FREE_SIGNUP_CREDITS / CREDITS_PER_VIDEO).toBe(1);
  });
  it("blocks generation at zero credits", () => {
    expect(canAfford(0, CREDITS_PER_VIDEO)).toBe(false);
    expect(canAfford(null, CREDITS_PER_VIDEO)).toBe(false);
  });
  it("allows generation with enough credits", () => {
    expect(canAfford(2, CREDITS_PER_EDIT)).toBe(true);
  });
  it("offers weekly, monthly and 3-month plans", () => {
    expect(SUBSCRIPTION_PLANS.map((p) => [p.price, p.credits])).toEqual([
      ["$4.99", 8],
      ["$14.99", 25],
      ["$34.99", 60],
    ]);
  });
});

describe("video transformation charges", () => {
  it("charges 2 credits for a 5-second edit", () => expect(editCreditCost(5)).toBe(2));
  it("charges 4 credits for a 10-second edit", () => expect(editCreditCost(10)).toBe(4));
  it("charges 4 credits above the 5-second boundary", () => expect(editCreditCost(5.1)).toBe(4));
  it("charges 12 credits for three 10-second sections", () => expect(editCreditCost(30)).toBe(12));
  it("charges the actual balanced sections of a 10.1-second edit", () => expect(editCreditCost(10.1)).toBe(6));
  it("signup trial buys exactly one short transformation", () => expect(FREE_SIGNUP_CREDITS / editCreditCost(5)).toBe(1));
  it("blocks transformations with 1 credit", () => expect(canAfford(1, editCreditCost(5))).toBe(false));
  it("keeps package short-edit allowances at 4, 12 and 30", () => expect(SUBSCRIPTION_PLANS.map(p => Math.floor(p.credits / editCreditCost(5)))).toEqual([4, 12, 30]));
});

describe("duration-based video charges", () => {
  it("charges 2 credits for 5 seconds", () => expect(videoCreditCost(5)).toBe(2));
  it("charges double for 10 seconds", () => expect(videoCreditCost(10)).toBe(4));
  it("blocks a 10-second video with only 3 credits", () => expect(canAfford(3, videoCreditCost(10))).toBe(false));
});
