import Cart, { MAX_CART_LINES, MAX_CART_LINE_QTY } from "../models/cart.js";
import Product from "../models/product.js";
import { calculateDeliveryFee, roundMoney } from "./deliveryFee.js";
import { HttpError } from "../utils/httpError.js";

const PRODUCT_CART_PROJECTION = "productId name price labelPrice images stock isAvailable";

async function ensureCart(userId) {
  try {
    await Cart.updateOne(
      { user: userId },
      { $setOnInsert: { user: userId, items: [] } },
      { upsert: true }
    );
  } catch (err) {
    // Concurrent upsert race on the unique `user` index is safe to ignore.
    if (err?.code !== 11000) throw err;
  }
}

export async function buildCartView(userId) {
  const cart = await Cart.findOne({ user: userId }).lean();
  const storedItems = cart?.items ?? [];

  if (storedItems.length === 0) {
    return {
      items: [],
      summary: {
        lineCount: 0,
        totalQuantity: 0,
        subtotal: 0,
        deliveryFee: 0,
        total: 0,
        hasIssues: false,
      },
    };
  }

  const productIds = storedItems.map((i) => i.productId);
  const products = await Product.find({ productId: { $in: productIds } })
    .select(PRODUCT_CART_PROJECTION)
    .lean();
  const productMap = new Map(products.map((p) => [p.productId, p]));

  const items = storedItems.map(({ productId, quantity }) => {
    const product = productMap.get(productId);
    if (!product) {
      return {
        productId,
        name: "Unavailable product",
        price: 0,
        labelPrice: 0,
        image: "",
        quantity,
        stock: 0,
        inStock: false,
        isAvailable: false,
        maxQuantity: 0,
        lineTotal: 0,
        issue: "removed",
      };
    }

    let issue = null;
    if (!product.isAvailable) {
      issue = "unavailable";
    } else if (product.stock <= 0) {
      issue = "out_of_stock";
    } else if (quantity > product.stock) {
      issue = "insufficient_stock";
    }

    const stock = Math.max(0, product.stock);
    const maxQuantity = Math.min(stock, MAX_CART_LINE_QTY);
    const lineTotal = roundMoney(product.price * quantity);

    return {
      productId: product.productId,
      name: product.name,
      price: roundMoney(product.price),
      labelPrice: roundMoney(product.labelPrice),
      image: product.images?.[0] ?? "",
      quantity,
      stock,
      inStock: stock > 0,
      isAvailable: Boolean(product.isAvailable),
      maxQuantity,
      lineTotal,
      issue,
    };
  });

  const payableLines = items.filter((i) => i.issue === null);
  const subtotal = roundMoney(payableLines.reduce((sum, i) => sum + i.lineTotal, 0));
  const { amount: deliveryFee } = calculateDeliveryFee({
    subtotal,
    itemCount: payableLines.length,
  });
  const total = roundMoney(subtotal + deliveryFee);

  return {
    items,
    summary: {
      lineCount: items.length,
      totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal,
      deliveryFee,
      total,
      hasIssues: items.some((i) => i.issue !== null),
    },
  };
}

function assertProductPurchasable(product) {
  if (!product) {
    throw new HttpError(404, "product not found");
  }
  if (!product.isAvailable) {
    throw new HttpError(400, "product is not available");
  }
  if (product.stock <= 0) {
    throw new HttpError(409, "product is out of stock");
  }
}

export async function addCartItem(userId, productId, delta) {
  const product = await Product.findOne({ productId })
    .select("productId stock isAvailable")
    .lean();
  assertProductPurchasable(product);

  const effectiveCap = Math.min(product.stock, MAX_CART_LINE_QTY);
  if (delta > product.stock) {
    throw new HttpError(409, `only ${product.stock} left in stock`);
  }
  if (delta > MAX_CART_LINE_QTY) {
    throw new HttpError(400, `quantity cannot exceed ${MAX_CART_LINE_QTY}`);
  }

  await ensureCart(userId);

  // Retry loop handles concurrent insert-vs-increment races without ever creating duplicate lines.
  const MAX_RETRIES = 6;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    // 1. Try atomic increment if the line already exists and stays within cap.
    const incRes = await Cart.updateOne(
      {
        user: userId,
        items: {
          $elemMatch: {
            productId,
            quantity: { $lte: effectiveCap - delta },
          },
        },
      },
      { $inc: { "items.$.quantity": delta } }
    );
    if (incRes.modifiedCount === 1) {
      return buildCartView(userId);
    }

    // 2. Try atomic push if the line does not exist and cart has fewer than MAX_CART_LINES.
    const pushRes = await Cart.updateOne(
      {
        user: userId,
        "items.productId": { $ne: productId },
        [`items.${MAX_CART_LINES - 1}`]: { $exists: false },
      },
      { $push: { items: { productId, quantity: delta } } }
    );
    if (pushRes.modifiedCount === 1) {
      return buildCartView(userId);
    }

    // 3. Neither matched: inspect current state to distinguish cap/full vs transient race.
    const current = await Cart.findOne({ user: userId }).select("items").lean();
    const existingLine = current?.items?.find((i) => i.productId === productId);
    if (existingLine) {
      const nextQty = existingLine.quantity + delta;
      if (nextQty > product.stock) {
        throw new HttpError(409, `only ${product.stock} left in stock`);
      }
      if (nextQty > MAX_CART_LINE_QTY) {
        throw new HttpError(400, `quantity cannot exceed ${MAX_CART_LINE_QTY}`);
      }
      // Line was just inserted by a concurrent request and still fits -> retry increment.
      continue;
    }

    if ((current?.items?.length ?? 0) >= MAX_CART_LINES) {
      throw new HttpError(400, `cart cannot exceed ${MAX_CART_LINES} distinct items`);
    }
  }

  throw new HttpError(409, "could not update cart due to concurrent updates, please retry");
}

export async function setCartItemQuantity(userId, productId, quantity) {
  const existing = await Cart.findOne({
    user: userId,
    "items.productId": productId,
  })
    .select("_id")
    .lean();

  if (!existing) {
    throw new HttpError(404, "item not in cart");
  }

  const product = await Product.findOne({ productId })
    .select("productId stock isAvailable")
    .lean();
  assertProductPurchasable(product);

  if (quantity > product.stock) {
    throw new HttpError(409, `only ${product.stock} left in stock`);
  }

  const res = await Cart.updateOne(
    { user: userId, "items.productId": productId },
    { $set: { "items.$.quantity": quantity } }
  );
  if (res.matchedCount === 0) {
    throw new HttpError(404, "item not in cart");
  }

  return buildCartView(userId);
}

export async function removeCartItem(userId, productId) {
  await Cart.updateOne({ user: userId }, { $pull: { items: { productId } } });
  return buildCartView(userId);
}

export async function clearCart(userId) {
  await Cart.updateOne({ user: userId }, { $set: { items: [] } });
  return buildCartView(userId);
}

export async function mergeCart(userId, incomingItems) {
  // Collapse duplicate productIds in the incoming payload using max quantity.
  const incomingMap = new Map();
  for (const { productId, quantity } of incomingItems) {
    const prev = incomingMap.get(productId) ?? 0;
    if (quantity > prev) incomingMap.set(productId, quantity);
  }

  const incomingIds = [...incomingMap.keys()];
  const products =
    incomingIds.length > 0
      ? await Product.find({ productId: { $in: incomingIds } })
          .select("productId stock isAvailable")
          .lean()
      : [];
  const productMap = new Map(products.map((p) => [p.productId, p]));

  await ensureCart(userId);
  const cart = await Cart.findOne({ user: userId }).lean();
  const nextMap = new Map((cart?.items ?? []).map((i) => [i.productId, i.quantity]));

  let merged = 0;
  const skipped = [];

  for (const [productId, incomingQty] of incomingMap) {
    const product = productMap.get(productId);
    if (!product) {
      skipped.push({ productId, reason: "not_found" });
      continue;
    }
    if (!product.isAvailable) {
      skipped.push({ productId, reason: "unavailable" });
      continue;
    }
    if (product.stock <= 0) {
      skipped.push({ productId, reason: "out_of_stock" });
      continue;
    }

    const existingQty = nextMap.get(productId) ?? 0;
    if (!nextMap.has(productId) && nextMap.size >= MAX_CART_LINES) {
      skipped.push({ productId, reason: "cart_full" });
      continue;
    }

    const capped = Math.min(Math.max(existingQty, incomingQty), product.stock, MAX_CART_LINE_QTY);
    if (capped <= 0) {
      skipped.push({ productId, reason: "out_of_stock" });
      continue;
    }

    nextMap.set(productId, capped);
    merged += 1;
  }

  const nextItems = [...nextMap.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
  await Cart.updateOne({ user: userId }, { $set: { items: nextItems } });

  const view = await buildCartView(userId);
  return { ...view, merged, skipped };
}

/**
 * Restores previously claimed cart items (e.g. when order validation/decrement/save fails).
 * If the user added new items while the order was failing, merges by taking the larger quantity.
 */
export async function restoreCart(userId, claimedItems) {
  if (!claimedItems || claimedItems.length === 0) return;

  await ensureCart(userId);
  const current = await Cart.findOne({ user: userId }).select("items").lean();
  const mergedMap = new Map((current?.items ?? []).map((i) => [i.productId, i.quantity]));

  for (const { productId, quantity } of claimedItems) {
    if (!mergedMap.has(productId) && mergedMap.size >= MAX_CART_LINES) continue;
    const prev = mergedMap.get(productId) ?? 0;
    mergedMap.set(productId, Math.min(Math.max(prev, quantity), MAX_CART_LINE_QTY));
  }

  const restoredItems = [...mergedMap.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
  await Cart.updateOne({ user: userId }, { $set: { items: restoredItems } });
}
