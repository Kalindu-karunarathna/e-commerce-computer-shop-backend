const HELP = `Step 4 payments & emails migration (dry-run by default)

Usage: npm run migrate:step4 -- [--apply] [--yes] [--help]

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

async function main() {
  await connectDB();
  try {
    const ops = [];
    let ordersBackfilled = 0;
    let deliveredMarkedPaid = 0;
    let otherMarkedUnpaid = 0;
    let alreadyMigratedSkipped = 0;

    const cursor = Order.collection.find({});
    for await (const order of cursor) {
      if (order.paymentMethod) {
        alreadyMigratedSkipped += 1;
        continue;
      }

      const isDelivered = order.status === "delivered";
      const lastHistory =
        Array.isArray(order.statusHistory) && order.statusHistory.length > 0
          ? order.statusHistory[order.statusHistory.length - 1]
          : null;
      const paidAt = isDelivered
        ? (lastHistory?.at || order.date || order.createdAt || new Date())
        : null;

      if (isDelivered) deliveredMarkedPaid += 1;
      else otherMarkedUnpaid += 1;

      ordersBackfilled += 1;
      ops.push({
        updateOne: {
          filter: { _id: order._id },
          update: {
            $set: {
              paymentMethod: "cod",
              paymentStatus: isDelivered ? "paid" : "unpaid",
              paymentAttempts: 0,
              paymentRefs: [],
              paymentLog: [],
              paymentChannel: "",
              paymentReference: "",
              paymentExpiresAt: null,
              paidAt,
              emailsSent: [],
            },
          },
        },
      });
    }

    const dry = !apply;
    console.info(dry ? "\nDRY RUN – nothing written" : "\nAPPLYING changes");

    console.info("\nMigration plan:");
    console.info(`  Orders needing payment backfill : ${ordersBackfilled}`);
    console.info(`    - delivered -> cod / paid     : ${deliveredMarkedPaid}`);
    console.info(`    - other     -> cod / unpaid   : ${otherMarkedUnpaid}`);
    console.info(`  Already migrated (untouched)    : ${alreadyMigratedSkipped}`);

    if (apply) {
      for (let i = 0; i < ops.length; i += 500) {
        await Order.collection.bulkWrite(ops.slice(i, i + 500), { ordered: false });
      }
      await Order.createIndexes();
    }

    console.info(`\nSummary${dry ? " (would be)" : ""}:`);
    console.info(`  orders backfilled : ${ordersBackfilled}`);
    console.info(`  total changes     : ${ordersBackfilled}`);
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
