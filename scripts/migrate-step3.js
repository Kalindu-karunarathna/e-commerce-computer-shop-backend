const HELP = `Step 3 cart & orders migration (dry-run by default)

Usage: npm run migrate:step3 -- [--apply] [--yes] [--help]

  --apply   Perform the writes (default is a dry run that only reports).
  --yes     Required to connect to a non-localhost database host.
  --help    Show this help.

Back up first (mongodump) and run without --apply before applying.`;

const args = new Set(process.argv.slice(2));

if (args.has("--help")) {
  console.info(HELP);
  process.exit(0);
}

const apply = args.has("--apply");
const yes = args.has("--yes");

const { env } = await import("../config/env.js");
const { parseMongoTarget } = await import("../utils/mongoTarget.js");

const target = parseMongoTarget(env.MONGO_URL);
console.info(`Target database: ${target.host}/${target.dbName}`);

if (!target.isLocal && !yes) {
  console.error("Refusing to use a remote database without --yes.");
  process.exit(1);
}

const { connectDB, disconnectDB } = await import("../config/db.js");
const { default: Order } = await import("../models/order.js");
const { default: Counter } = await import("../models/counter.js");
const { default: Cart } = await import("../models/cart.js");
const { default: Wishlist } = await import("../models/wishlist.js");
const { roundMoney } = await import("../services/deliveryFee.js");
const { getHighestOrderNumber, ORDER_COUNTER_ID } = await import("../services/orderCounter.js");

async function main() {
  await connectDB();
  try {
    const ops = [];
    let ordersToBackfill = 0;
    let legacyMarkedNoStockOwed = 0;
    let repairedLegacyStockRestored = 0;
    let historiesBackfilled = 0;
    let subtotalsBackfilled = 0;

    const cursor = Order.collection.find({});
    for await (const order of cursor) {
      const $set = {};

      if (order.subtotal === undefined || order.subtotal === null) {
        const items = Array.isArray(order.items) ? order.items : [];
        const computed =
          items.length > 0
            ? roundMoney(items.reduce((sum, i) => sum + Number(i.price || 0) * Number(i.quantity || 0), 0))
            : roundMoney(order.total ?? 0);
        $set.subtotal = computed;
        subtotalsBackfilled += 1;
      }

      if (order.deliveryFee === undefined || order.deliveryFee === null) {
        $set.deliveryFee = 0;
      }

      if (!order.deliveryFeeMethod) {
        $set.deliveryFeeMethod = "flat";
      }

      if (!Array.isArray(order.statusHistory) || order.statusHistory.length === 0) {
        $set.statusHistory = [
          {
            status: order.status || "pending",
            at: order.date || order.createdAt || new Date(),
            by: "system",
            note: "Migrated from before status tracking",
          },
        ];
        historiesBackfilled += 1;
      }

      if (order.stockRestored === undefined || order.stockRestored === null) {
        $set.stockRestored = true;
        legacyMarkedNoStockOwed += 1;
      } else if (
        order.status !== "cancelled" &&
        order.stockRestored === false &&
        Array.isArray(order.statusHistory) &&
        order.statusHistory.length === 1 &&
        order.statusHistory[0]?.note === "Migrated from before status tracking"
      ) {
        $set.stockRestored = true;
        repairedLegacyStockRestored += 1;
      }

      if (order.cancelledAt === undefined) $set.cancelledAt = null;
      if (order.cancelReason === undefined) $set.cancelReason = "";
      if (order.cancelledBy === undefined) $set.cancelledBy = null;

      if (Object.keys($set).length > 0) {
        ordersToBackfill += 1;
        ops.push({ updateOne: { filter: { _id: order._id }, update: { $set } } });
      }
    }

    const existingCounter = await Counter.findById(ORDER_COUNTER_ID).lean();
    const highestOrderNum = await getHighestOrderNumber();
    const willSeedCounter = !existingCounter;

    const dry = !apply;
    console.info(dry ? "\nDRY RUN – nothing written" : "\nAPPLYING changes");

    console.info("\nMigration plan:");
    console.info(`  Orders needing backfill                  : ${ordersToBackfill}`);
    console.info(`    - subtotal backfilled                  : ${subtotalsBackfilled}`);
    console.info(`    - statusHistory backfilled             : ${historiesBackfilled}`);
    console.info(`    - legacy orders marked as no stock owed: ${legacyMarkedNoStockOwed}`);
    console.info(`    - legacy orders repaired (stockRestored): ${repairedLegacyStockRestored}`);
    if (willSeedCounter) {
      console.info(`  Order counter (${ORDER_COUNTER_ID})              : seed at seq=${highestOrderNum}`);
    } else {
      console.info(
        `  Order counter (${ORDER_COUNTER_ID})              : already exists at seq=${existingCounter.seq} [unchanged]`
      );
    }

    if (apply) {
      for (let i = 0; i < ops.length; i += 500) {
        await Order.collection.bulkWrite(ops.slice(i, i + 500), { ordered: false });
      }
      if (willSeedCounter) {
        try {
          await Counter.create({ _id: ORDER_COUNTER_ID, seq: highestOrderNum });
        } catch (err) {
          if (err?.code !== 11000) throw err;
        }
      }
      await Promise.all([
        Cart.syncIndexes(),
        Wishlist.syncIndexes(),
        Counter.syncIndexes(),
        Order.createIndexes(),
      ]);
    }

    const totalChanges = ordersToBackfill + (willSeedCounter ? 1 : 0);
    console.info(`\nSummary${dry ? " (would be)" : ""}:`);
    console.info(`  orders backfilled : ${ordersToBackfill}`);
    console.info(`  counters seeded   : ${willSeedCounter ? 1 : 0}`);
    console.info(`  total changes     : ${totalChanges}`);
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
