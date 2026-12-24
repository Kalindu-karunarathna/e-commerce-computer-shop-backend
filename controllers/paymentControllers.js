import {
  getPaymentMethods,
  handlePayHereNotify,
  initiatePayHereCheckout,
} from "../services/payhereService.js";
import { HttpError } from "../utils/httpError.js";

export function listPaymentMethods(req, res) {
  res.json(getPaymentMethods());
}

export async function checkoutPayHere(req, res) {
  const { orderId } = req.params;
  const result = await initiatePayHereCheckout(orderId, req.user);
  res.json(result);
}

export async function payHereNotify(req, res) {
  if (!req.is("application/x-www-form-urlencoded")) {
    throw new HttpError(400, "invalid content type");
  }
  await handlePayHereNotify(req.body);
  res.status(200).type("text/plain").send("OK");
}
