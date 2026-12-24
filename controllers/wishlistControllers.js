import Wishlist, { MAX_WISHLIST_ITEMS } from "../models/wishlist.js";
import Product from "../models/product.js";
import { withDerived } from "../services/catalogQuery.js";
import { HttpError } from "../utils/httpError.js";

async function ensureWishlist(userId) {
  try {
    await Wishlist.updateOne(
      { user: userId },
      { $setOnInsert: { user: userId, items: [] } },
      { upsert: true }
    );
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
}

function orderedProductIds(items) {
  return [...items]
    .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
    .map((item) => item.productId);
}

export async function getWishlist(req, res) {
  const wishlist = await Wishlist.findOne({ user: req.user.id }).lean();
  const storedItems = wishlist?.items ?? [];

  if (storedItems.length === 0) {
    return res.json({ items: [], productIds: [], total: 0 });
  }

  const orderedIds = orderedProductIds(storedItems);
  const products = await Product.find({ productId: { $in: orderedIds } })
    .select("-__v")
    .lean();
  const productMap = new Map(products.map((p) => [p.productId, withDerived(p)]));

  const items = [];
  const productIds = [];
  for (const productId of orderedIds) {
    const product = productMap.get(productId);
    if (product) {
      items.push(product);
      productIds.push(productId);
    }
  }

  return res.json({
    items,
    productIds,
    total: items.length,
  });
}

export async function addToWishlist(req, res) {
  const { productId } = req.params;

  const product = await Product.findOne({ productId, isAvailable: true })
    .select("_id")
    .lean();
  if (!product) {
    throw new HttpError(404, "product not found");
  }

  await ensureWishlist(req.user.id);

  const pushRes = await Wishlist.updateOne(
    {
      user: req.user.id,
      "items.productId": { $ne: productId },
      [`items.${MAX_WISHLIST_ITEMS - 1}`]: { $exists: false },
    },
    { $push: { items: { productId, addedAt: new Date() } } }
  );

  const wishlist = await Wishlist.findOne({ user: req.user.id }).select("items").lean();
  const items = wishlist?.items ?? [];

  if (pushRes.modifiedCount === 0) {
    const alreadyPresent = items.some((i) => i.productId === productId);
    if (!alreadyPresent && items.length >= MAX_WISHLIST_ITEMS) {
      throw new HttpError(409, `wishlist is full (${MAX_WISHLIST_ITEMS} items)`);
    }
  }

  res.json({
    message: "added to wishlist",
    productIds: orderedProductIds(items),
  });
}

export async function removeFromWishlist(req, res) {
  const { productId } = req.params;

  await Wishlist.updateOne(
    { user: req.user.id },
    { $pull: { items: { productId } } }
  );

  const wishlist = await Wishlist.findOne({ user: req.user.id }).select("items").lean();
  const items = wishlist?.items ?? [];

  res.json({
    message: "removed from wishlist",
    productIds: orderedProductIds(items),
  });
}
