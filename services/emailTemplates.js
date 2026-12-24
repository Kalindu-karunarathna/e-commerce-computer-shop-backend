import { env } from "../config/env.js";

const COLOMBO_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const LKR_FMT = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatLkr(amount) {
  return `LKR ${LKR_FMT.format(Number(amount || 0))}`;
}

function formatColomboDate(dateValue) {
  const date = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return `${COLOMBO_FMT.format(date)} (Asia/Colombo)`;
}

function paymentMethodLabel(method) {
  return method === "payhere" ? "Online payment (PayHere)" : "Cash on Delivery";
}

function renderItemsHtml(items) {
  const rows = items
    .map((item) => {
      const unit = formatLkr(item.price);
      const line = formatLkr(Number(item.price) * Number(item.quantity));
      return `<tr>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827;">${escapeHtml(item.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#374151;text-align:center;">${escapeHtml(item.quantity)}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#374151;text-align:right;">${escapeHtml(unit)}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827;text-align:right;">${escapeHtml(line)}</td>
      </tr>`;
    })
    .join("");

  return `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;">
    <thead>
      <tr style="background:#f3f4f6;">
        <th style="padding:8px;text-align:left;font-size:12px;color:#4b5563;">Item</th>
        <th style="padding:8px;text-align:center;font-size:12px;color:#4b5563;">Qty</th>
        <th style="padding:8px;text-align:right;font-size:12px;color:#4b5563;">Unit Price</th>
        <th style="padding:8px;text-align:right;font-size:12px;color:#4b5563;">Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderItemsText(items) {
  return items
    .map(
      (item) =>
        `- ${item.name} x ${item.quantity} @ ${formatLkr(item.price)} = ${formatLkr(
          Number(item.price) * Number(item.quantity)
        )}`
    )
    .join("\n");
}

function wrapHtml({ shopName, heading, bodyHtml, ctaLabel, ctaUrl }) {
  const button = ctaUrl
    ? `<p style="margin:24px 0 8px 0;">
        <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-size:14px;font-weight:600;">${escapeHtml(ctaLabel)}</a>
      </p>`
    : "";

  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:16px;background:#f9fafb;font-family:Arial,Helvetica,sans-serif;color:#111827;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;border-collapse:collapse;">
    <tr>
      <td style="padding:20px 24px;background:#111827;color:#ffffff;font-size:18px;font-weight:700;">${escapeHtml(shopName)}</td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <h2 style="margin:0 0 12px 0;font-size:18px;color:#111827;">${escapeHtml(heading)}</h2>
        ${bodyHtml}
        ${button}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background:#f3f4f6;font-size:12px;color:#6b7280;">
        This is an automated message from ${escapeHtml(shopName)}.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderSummaryHtml(order) {
  const subtotal = order.subtotal ?? order.total ?? 0;
  const deliveryFee = order.deliveryFee ?? 0;
  const total = order.total ?? 0;
  const addressLine = [order.address, order.city].filter(Boolean).join(", ");
  const codNote =
    order.paymentMethod === "cod" && order.paymentStatus !== "paid"
      ? `<p style="margin:8px 0;padding:10px 12px;background:#fef3c7;border-radius:6px;font-size:14px;color:#92400e;">Please keep <strong>${escapeHtml(formatLkr(total))}</strong> ready for the courier.</p>`
      : "";

  return `${renderItemsHtml(order.items ?? [])}
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:8px 0 16px 0;">
    <tr>
      <td style="padding:4px 0;font-size:14px;color:#4b5563;">Subtotal</td>
      <td style="padding:4px 0;font-size:14px;color:#111827;text-align:right;">${escapeHtml(formatLkr(subtotal))}</td>
    </tr>
    <tr>
      <td style="padding:4px 0;font-size:14px;color:#4b5563;">Delivery fee</td>
      <td style="padding:4px 0;font-size:14px;color:#111827;text-align:right;">${escapeHtml(formatLkr(deliveryFee))}</td>
    </tr>
    <tr>
      <td style="padding:6px 0;font-size:15px;font-weight:700;color:#111827;border-top:1px solid #e5e7eb;">Total</td>
      <td style="padding:6px 0;font-size:15px;font-weight:700;color:#111827;text-align:right;border-top:1px solid #e5e7eb;">${escapeHtml(formatLkr(total))}</td>
    </tr>
  </table>
  ${codNote}
  <p style="margin:12px 0 4px 0;font-size:13px;color:#374151;"><strong>Order ID:</strong> ${escapeHtml(order.orderId)}</p>
  <p style="margin:4px 0;font-size:13px;color:#374151;"><strong>Status:</strong> ${escapeHtml(order.status)}</p>
  <p style="margin:4px 0;font-size:13px;color:#374151;"><strong>Payment method:</strong> ${escapeHtml(paymentMethodLabel(order.paymentMethod))}</p>
  <p style="margin:4px 0;font-size:13px;color:#374151;"><strong>Date:</strong> ${escapeHtml(formatColomboDate(order.date))}</p>
  <p style="margin:12px 0 4px 0;font-size:13px;color:#374151;"><strong>Delivery details:</strong><br/>
    ${escapeHtml(order.name)}<br/>
    ${escapeHtml(order.phone || "")}<br/>
    ${escapeHtml(addressLine)}
  </p>`;
}

function renderSummaryText(order) {
  const subtotal = order.subtotal ?? order.total ?? 0;
  const deliveryFee = order.deliveryFee ?? 0;
  const total = order.total ?? 0;
  const addressLine = [order.address, order.city].filter(Boolean).join(", ");
  const lines = [
    `Order ID: ${order.orderId}`,
    `Status: ${order.status}`,
    `Date: ${formatColomboDate(order.date)}`,
    `Payment method: ${paymentMethodLabel(order.paymentMethod)}`,
    "",
    "Items:",
    renderItemsText(order.items ?? []),
    "",
    `Subtotal: ${formatLkr(subtotal)}`,
    `Delivery fee: ${formatLkr(deliveryFee)}`,
    `Total: ${formatLkr(total)}`,
  ];
  if (order.paymentMethod === "cod" && order.paymentStatus !== "paid") {
    lines.push("", `Please keep ${formatLkr(total)} ready for the courier.`);
  }
  lines.push(
    "",
    "Delivery details:",
    order.name || "",
    order.phone || "",
    addressLine
  );
  return lines.join("\n");
}

function buildCancellationCopy(order) {
  const by = order.cancelledBy;
  let reasonLine;
  if (by === "system") {
    reasonLine = "Your payment was not completed in time, so this order was cancelled automatically.";
  } else if (by === "customer") {
    reasonLine = order.cancelReason
      ? `You cancelled this order (Reason: ${order.cancelReason}).`
      : "You cancelled this order.";
  } else {
    reasonLine = order.cancelReason
      ? `This order was cancelled by our team (Reason: ${order.cancelReason}).`
      : "This order was cancelled by our team.";
  }

  const refundLine =
    order.paymentStatus === "refund_due"
      ? "Because your online payment was already received, a refund will be processed to your original payment method and you will receive another e-mail once it is completed."
      : "";

  return { reasonLine, refundLine };
}

/**
 * Pure template renderer for all order & admin e-mails.
 * Subjects never include user-controlled text other than `order.orderId`.
 */
export function renderOrderEmail(type, order, ctx = {}) {
  const shopName = ctx.shopName || env.SHOP_NAME;
  const frontendUrl = (ctx.frontendUrl || env.FRONTEND_URL).replace(/\/+$/, "");
  const customerUrl = `${frontendUrl}/orders/${encodeURIComponent(order.orderId)}`;
  const adminUrl = `${frontendUrl}/admin`;
  const id = order.orderId;

  const summaryHtml = renderSummaryHtml(order);
  const summaryText = renderSummaryText(order);

  switch (type) {
    case "order_placed": {
      const subject = `[${shopName}] Order ${id} confirmed`;
      const intro = `Hi ${order.name}, thank you for your order! We have received it and will begin preparing it shortly.`;
      const html = wrapHtml({
        shopName,
        heading: `Order ${id} Confirmed`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>${summaryHtml}`,
        ctaLabel: "View Order",
        ctaUrl: customerUrl,
      });
      const text = `${intro}\n\n${summaryText}\n\nView order: ${customerUrl}`;
      return { subject, text, html };
    }

    case "payment_received": {
      const subject = `[${shopName}] Payment received for order ${id}`;
      const intro = `Hi ${order.name}, we received your payment for order ${id}. Your order is confirmed!`;
      const html = wrapHtml({
        shopName,
        heading: `Payment Received — Order ${id}`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>${summaryHtml}`,
        ctaLabel: "View Order",
        ctaUrl: customerUrl,
      });
      const text = `${intro}\n\n${summaryText}\n\nView order: ${customerUrl}`;
      return { subject, text, html };
    }

    case "order_processing": {
      const subject = `[${shopName}] Order ${id} is being processed`;
      const intro = `Hi ${order.name}, your order ${id} is now being packed and prepared for dispatch.`;
      const html = wrapHtml({
        shopName,
        heading: `Order ${id} Is Being Processed`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>${summaryHtml}`,
        ctaLabel: "Track Order",
        ctaUrl: customerUrl,
      });
      const text = `${intro}\n\n${summaryText}\n\nTrack order: ${customerUrl}`;
      return { subject, text, html };
    }

    case "order_shipped": {
      const subject = `[${shopName}] Order ${id} has been shipped`;
      const intro = `Hi ${order.name}, good news! Your order ${id} is on its way.`;
      const noteHtml = order.notes
        ? `<p style="font-size:14px;color:#374151;"><strong>Note:</strong> ${escapeHtml(order.notes)}</p>`
        : "";
      const noteText = order.notes ? `\nNote: ${order.notes}\n` : "";
      const html = wrapHtml({
        shopName,
        heading: `Order ${id} Shipped`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>${noteHtml}${summaryHtml}`,
        ctaLabel: "View Order",
        ctaUrl: customerUrl,
      });
      const text = `${intro}${noteText}\n\n${summaryText}\n\nView order: ${customerUrl}`;
      return { subject, text, html };
    }

    case "order_delivered": {
      const subject = `[${shopName}] Order ${id} has been delivered`;
      const intro = `Hi ${order.name}, your order ${id} has been delivered. Thank you for shopping with ${shopName}!`;
      const html = wrapHtml({
        shopName,
        heading: `Order ${id} Delivered`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>${summaryHtml}`,
        ctaLabel: "View Order",
        ctaUrl: customerUrl,
      });
      const text = `${intro}\n\n${summaryText}\n\nView order: ${customerUrl}`;
      return { subject, text, html };
    }

    case "order_cancelled": {
      const subject = `[${shopName}] Order ${id} has been cancelled`;
      const { reasonLine, refundLine } = buildCancellationCopy(order);
      const refundHtml = refundLine
        ? `<p style="margin:10px 0;padding:10px 12px;background:#eff6ff;border-radius:6px;font-size:14px;color:#1e40af;">${escapeHtml(refundLine)}</p>`
        : "";
      const html = wrapHtml({
        shopName,
        heading: `Order ${id} Cancelled`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">Hi ${escapeHtml(order.name)},</p>
          <p style="font-size:14px;line-height:1.5;">${escapeHtml(reasonLine)}</p>
          ${refundHtml}
          ${summaryHtml}`,
        ctaLabel: "View Order",
        ctaUrl: customerUrl,
      });
      const text = `Hi ${order.name},\n\n${reasonLine}${refundLine ? `\n\n${refundLine}` : ""}\n\n${summaryText}\n\nView order: ${customerUrl}`;
      return { subject, text, html };
    }

    case "refund_completed": {
      const subject = `[${shopName}] Refund issued for order ${id}`;
      const intro = `Hi ${order.name}, your refund of ${formatLkr(order.total)} for order ${id} has been issued to your original payment method.`;
      const html = wrapHtml({
        shopName,
        heading: `Refund Issued — Order ${id}`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>${summaryHtml}`,
        ctaLabel: "View Order",
        ctaUrl: customerUrl,
      });
      const text = `${intro}\n\n${summaryText}\n\nView order: ${customerUrl}`;
      return { subject, text, html };
    }

    case "admin_new_order": {
      const subject = `[${shopName}] New order ${id}`;
      const intro = `New ${paymentMethodLabel(order.paymentMethod)} order ${id} for ${formatLkr(order.total)} from ${order.name}.`;
      const html = wrapHtml({
        shopName,
        heading: `New Order ${id}`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>${summaryHtml}`,
        ctaLabel: "Open Admin Orders",
        ctaUrl: adminUrl,
      });
      const text = `${intro}\n\n${summaryText}\n\nAdmin orders: ${adminUrl}`;
      return { subject, text, html };
    }

    case "admin_refund_due": {
      const subject = `[${shopName}] Action required: refund due for order ${id}`;
      const intro = `Order ${id} (${formatLkr(order.total)}) is marked refund_due. Please process a manual refund in the PayHere portal and then mark the order refunded in the admin panel.`;
      const html = wrapHtml({
        shopName,
        heading: `Refund Due — Order ${id}`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>
          <p style="font-size:13px;color:#374151;"><strong>Payment reference:</strong> ${escapeHtml(order.paymentReference || "-")}</p>
          ${summaryHtml}`,
        ctaLabel: "Open Admin Orders",
        ctaUrl: adminUrl,
      });
      const text = `${intro}\nPayment reference: ${order.paymentReference || "-"}\n\n${summaryText}\n\nAdmin orders: ${adminUrl}`;
      return { subject, text, html };
    }

    case "admin_chargeback": {
      const subject = `[${shopName}] Urgent: chargeback reported for order ${id}`;
      const intro = `PayHere reported a chargeback (status -3) for order ${id} (${formatLkr(order.total)}). Please review immediately in the PayHere merchant portal.`;
      const html = wrapHtml({
        shopName,
        heading: `Chargeback Alert — Order ${id}`,
        bodyHtml: `<p style="font-size:14px;line-height:1.5;">${escapeHtml(intro)}</p>
          <p style="font-size:13px;color:#374151;"><strong>Payment reference:</strong> ${escapeHtml(order.paymentReference || "-")}</p>
          ${summaryHtml}`,
        ctaLabel: "Open Admin Orders",
        ctaUrl: adminUrl,
      });
      const text = `${intro}\nPayment reference: ${order.paymentReference || "-"}\n\n${summaryText}\n\nAdmin orders: ${adminUrl}`;
      return { subject, text, html };
    }

    default:
      throw new Error(`Unsupported email template type: ${type}`);
  }
}
