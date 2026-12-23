import {
  addCartItem,
  buildCartView,
  clearCart,
  mergeCart,
  removeCartItem,
  setCartItemQuantity,
} from "../services/cartService.js";

export async function getCart(req, res) {
  res.json(await buildCartView(req.user.id));
}

export async function addToCart(req, res) {
  const { productId, quantity } = req.body;
  res.json(await addCartItem(req.user.id, productId, quantity));
}

export async function updateCartItem(req, res) {
  const { productId } = req.params;
  const { quantity } = req.body;
  res.json(await setCartItemQuantity(req.user.id, productId, quantity));
}

export async function deleteCartItem(req, res) {
  const { productId } = req.params;
  res.json(await removeCartItem(req.user.id, productId));
}

export async function deleteCart(req, res) {
  res.json(await clearCart(req.user.id));
}

export async function mergeCartItems(req, res) {
  res.json(await mergeCart(req.user.id, req.body.items));
}
