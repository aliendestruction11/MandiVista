/**
 * Google Play subscriptions for the Android app.
 *
 * Google requires an app distributed through Play to charge for a subscription
 * through Play's own billing, so this is how Android traders buy Pro. Razorpay
 * stays for the web, and the Android app never mentions it.
 *
 * The billing library is native and exists only in a real Android build. It is
 * therefore loaded on demand, inside a try, so that the web app, the iOS build
 * and Expo Go all carry on with no billing rather than failing to start.
 */

import { Platform } from "react-native";

export type PlayOffer = {
  sku: string;
  /** Google's own localised price, e.g. "₹59.00". Shown instead of our own figure. */
  displayPrice: string;
  offerToken: string | null;
};

export type PlayPurchase = {
  purchaseToken: string;
  productId: string;
  /** The library's own object, handed back to finishTransaction untouched. */
  raw: unknown;
};

type IapModule = typeof import("expo-iap");

let cached: IapModule | null = null;
let loadFailed = false;

/** The billing library, or null where there is no Play billing to speak of. */
function iap(): IapModule | null {
  if (Platform.OS !== "android" || loadFailed) return null;
  if (cached) return cached;
  try {
    // Required rather than imported: an import would run on every platform.
    const module = require("expo-iap") as IapModule;

    // The library defers looking for its native half until a call is made, so
    // importing it proves nothing. Expo Go has no native half at all, and a buy
    // button that fails on being tapped is worse than no buy button, so the
    // native module is looked for here instead.
    const core = require("expo-modules-core") as typeof import("expo-modules-core");
    core.requireNativeModule("ExpoIap");

    cached = module;
    return cached;
  } catch {
    // Expo Go, or a build made without the module. Nothing is for sale, and
    // that is not a crash.
    loadFailed = true;
    return null;
  }
}

export function playBillingAvailable(): boolean {
  return iap() !== null;
}

let connected = false;

async function connect(module: IapModule): Promise<void> {
  if (connected) return;
  await module.initConnection();
  connected = true;
}

/** Google's recurrence mode for the phase that goes on charging, rather than a trial. */
const INFINITE_RECURRING = 1;

/**
 * The amount Google charges each period, as Google formats it, e.g. "₹59.00".
 *
 * This comes from the offer's own pricing phase rather than the offer's summary
 * line, because the summary may already read "₹59.00/month" and the screen adds
 * the period itself. Taking the phase's amount keeps that from being said twice.
 */
function recurringPrice(offer: any): string {
  const phases = (offer?.pricingPhasesAndroid?.pricingPhaseList ?? []) as any[];
  if (phases.length === 0) return "";
  const ongoing = phases.find((phase) => phase?.recurrenceMode === INFINITE_RECURRING);
  return (ongoing ?? phases[phases.length - 1])?.formattedPrice ?? "";
}

/**
 * What Google says these subscriptions cost, in the trader's own currency.
 *
 * Prices come from Play rather than from our own catalogue because Google is what
 * the trader is actually charged, and it is Google that applies local taxes.
 */
export async function fetchPlayOffers(skus: string[]): Promise<PlayOffer[]> {
  const module = iap();
  if (!module || skus.length === 0) return [];
  await connect(module);

  const products = (await module.fetchProducts({ skus, type: "subs" })) as any[];
  return (products ?? []).map((product) => {
    const offers = (product?.subscriptionOffers ?? []) as any[];
    // The cheapest offer is the one a trader would be shown.
    const best = offers.reduce<any>(
      (cheapest, offer) => (!cheapest || (offer?.price ?? Infinity) < (cheapest?.price ?? Infinity) ? offer : cheapest),
      null,
    );
    return {
      sku: product?.id ?? "",
      displayPrice: recurringPrice(best) || best?.displayPrice || product?.displayPrice || "",
      offerToken: best?.offerTokenAndroid ?? null,
    };
  });
}

/** Raised when the trader closed Google's payment sheet. Not an error worth shouting about. */
export const PLAY_CANCELLED = "play-cancelled";

/**
 * Open Google's payment sheet and wait for the purchase it produces.
 *
 * `accountId` is the meaningless-looking id the server gave us. Google stores it
 * with the purchase and hands it back, which is how the server knows a purchase
 * token belongs to the account trying to redeem it.
 */
export async function buyPlaySubscription(args: {
  sku: string;
  offerToken: string | null;
  accountId: string;
  /** The token of a plan being changed, for an upgrade or downgrade. */
  replacingToken?: string | null;
  timeoutMs?: number;
}): Promise<PlayPurchase> {
  const module = iap();
  if (!module) throw new Error("In-app purchases are not available in this build.");
  await connect(module);

  return new Promise<PlayPurchase>((resolve, reject) => {
    let settled = false;
    const done = (finish: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      bought.remove();
      failed.remove();
      finish();
    };

    const bought = module.purchaseUpdatedListener((purchase: any) => {
      const token = purchase?.purchaseToken;
      // Google may report a purchase of something else that was already in the
      // queue; only the one being bought here settles this call.
      if (!token || (purchase?.productId && purchase.productId !== args.sku)) return;
      done(() => resolve({ purchaseToken: token, productId: purchase?.productId ?? args.sku, raw: purchase }));
    });

    const failed = module.purchaseErrorListener((error: any) => {
      const code = String(error?.code ?? "");
      const cancelled = code.toLowerCase().includes("cancel");
      done(() => reject(new Error(cancelled ? PLAY_CANCELLED : error?.message || "Google could not take the payment.")));
    });

    const timer = setTimeout(
      () => done(() => reject(new Error("Google's payment screen did not finish. Check Google Play and try again."))),
      args.timeoutMs ?? 300000,
    );

    module
      .requestPurchase({
        type: "subs",
        request: {
          google: {
            skus: [args.sku],
            obfuscatedAccountId: args.accountId || null,
            ...(args.offerToken ? { subscriptionOffers: [{ sku: args.sku, offerToken: args.offerToken }] } : {}),
            ...(args.replacingToken ? { purchaseToken: args.replacingToken } : {}),
          },
        },
      })
      .catch((error: any) => {
        const code = String(error?.code ?? "");
        const cancelled = code.toLowerCase().includes("cancel");
        done(() => reject(new Error(cancelled ? PLAY_CANCELLED : error?.message || "Google could not start the payment.")));
      });
  });
}

/**
 * Clear a purchase from Google's queue once the server has honoured it.
 *
 * The server acknowledges the purchase itself, because that must happen within
 * three days whether or not the app is ever opened again. This call only tidies
 * the local queue, so a complaint from it is logged and ignored.
 */
export async function finishPlayPurchase(purchase: PlayPurchase): Promise<void> {
  const module = iap();
  if (!module) return;
  try {
    await module.finishTransaction({ purchase: purchase.raw as any, isConsumable: false });
  } catch {
    // Already acknowledged by the server, or the queue has moved on.
  }
}

/**
 * Every purchase Google still holds for this account: active subscriptions and
 * transactions that have not finished.
 *
 * This is what catches a payment the app never saw through. A UPI payment is
 * often reported as pending first and completes minutes later, and the app may
 * have been closed by then — and an unacknowledged purchase is refunded by Google
 * after three days. Asking Google on every visit to the Plans screen is what
 * makes sure such a payment is still honoured.
 */
export async function existingPlayPurchases(): Promise<PlayPurchase[]> {
  const module = iap();
  if (!module) return [];
  await connect(module);
  const purchases = (await module.getAvailablePurchases()) as any[];
  return (purchases ?? [])
    .filter((purchase) => purchase?.purchaseToken)
    .map((purchase) => ({
      purchaseToken: purchase.purchaseToken,
      productId: purchase?.productId ?? "",
      raw: purchase,
    }));
}
