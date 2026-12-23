import bcrypt from "bcrypt";
import { env, getSeedEnv } from "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { parseMongoTarget } from "../utils/mongoTarget.js";
import { slugify } from "../utils/slug.js";
import { CANONICAL_CATEGORIES } from "../constants/catalog.js";
import User from "../models/user.js";
import Product from "../models/product.js";
import Category from "../models/category.js";
import Brand from "../models/brand.js";
import { SAMPLE_PRODUCTS, SAMPLE_BRANDS } from "./seedData.js";

async function seed() {
  const args = new Set(process.argv.slice(2));
  const force = args.has("--force");
  const yes = args.has("--yes");
  const promote = args.has("--promote");
  const resetAdminPassword = args.has("--reset-admin-password");
  const refreshProducts = args.has("--refresh-products");
  const resetProducts = args.has("--reset-products");

  if (env.NODE_ENV === "production" && !force) {
    console.error("Refusing to run seed script in production without --force flag.");
    process.exit(1);
  }

  if (resetProducts && env.NODE_ENV === "production") {
    console.error("Refusing to run --reset-products in production (development only).");
    process.exit(1);
  }

  const { SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = getSeedEnv();

  const target = parseMongoTarget(env.MONGO_URL);
  console.info(`Target database: ${target.host}/${target.dbName}`);

  if (!target.isLocal && !yes) {
    console.error("Refusing to seed remote database without --yes flag.");
    process.exit(1);
  }

  await connectDB();

  try {
    await Promise.all([Category.createIndexes(), Brand.createIndexes(), Product.createIndexes()]);

    // ---- admin
    const existingUser = await User.findOne({ email: SEED_ADMIN_EMAIL });
    let adminAction;

    if (!existingUser) {
      const hashedPassword = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10);
      await User.create({
        email: SEED_ADMIN_EMAIL,
        firstName: "Admin",
        lastName: "Computech",
        password: hashedPassword,
        role: "admin",
        isEmailVerified: true,
        isBlocked: false,
        image: "/default.jpg",
      });
      adminAction = "created";
    } else if (existingUser.role === "admin") {
      if (resetAdminPassword) {
        existingUser.password = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10);
        await existingUser.save();
        adminAction = "password reset";
      } else {
        adminAction = "unchanged";
      }
    } else {
      if (!promote) {
        console.error(
          `Refusing to modify existing non-admin user (${SEED_ADMIN_EMAIL}). Pass --promote to promote this account to admin.`
        );
        process.exitCode = 1;
        return;
      }

      existingUser.role = "admin";
      existingUser.isEmailVerified = true;
      if (resetAdminPassword) {
        existingUser.password = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10);
        adminAction = "promoted (password reset)";
      } else {
        adminAction = "promoted";
      }
      await existingUser.save();
    }

    // ---- products reset (development only)
    let deletedProducts = 0;
    if (resetProducts) {
      const delRes = await Product.deleteMany({});
      deletedProducts = delRes.deletedCount;
    }

    // ---- categories and brands: never modify existing documents
    let catInserted = 0;
    let catSkipped = 0;
    for (const { name, sortOrder } of CANONICAL_CATEGORIES) {
      const res = await Category.updateOne(
        { slug: slugify(name) },
        { $setOnInsert: { name, slug: slugify(name), sortOrder, description: "", image: "", isActive: true } },
        { upsert: true }
      );
      if (res.upsertedCount > 0) catInserted += 1;
      else catSkipped += 1;
    }

    let brandInserted = 0;
    let brandSkipped = 0;
    for (const name of SAMPLE_BRANDS) {
      const res = await Brand.updateOne(
        { slug: slugify(name) },
        { $setOnInsert: { name, slug: slugify(name), logo: "", isActive: true } },
        { upsert: true }
      );
      if (res.upsertedCount > 0) brandInserted += 1;
      else brandSkipped += 1;
    }

    // ---- products
    let insertedProducts = 0;
    let refreshedProducts = 0;
    let skippedProducts = 0;

    for (const product of SAMPLE_PRODUCTS) {
      const update = refreshProducts ? { $set: product } : { $setOnInsert: product };
      const res = await Product.updateOne({ productId: product.productId }, update, { upsert: true });
      if (res.upsertedCount > 0) insertedProducts += 1;
      else if (refreshProducts) refreshedProducts += 1;
      else skippedProducts += 1;
    }

    const totalProducts = await Product.countDocuments();

    console.info("Seed complete:");
    console.info(`  Admin user (${SEED_ADMIN_EMAIL}): ${adminAction}`);
    if (resetProducts) console.info(`  Reset products deleted: ${deletedProducts}`);
    console.info(`  Categories: ${catInserted} inserted, ${catSkipped} skipped`);
    console.info(`  Brands: ${brandInserted} inserted, ${brandSkipped} skipped`);
    console.info(
      `  Sample products: ${insertedProducts} inserted, ${refreshedProducts} refreshed, ${skippedProducts} skipped (${totalProducts} total in DB)`
    );
  } finally {
    await disconnectDB();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
