const HELP = `Step 2 catalog migration (dry-run by default)

Usage: npm run migrate:step2 -- [--apply] [--yes] [--help]

  --apply   Perform the writes (default is a dry run that only reports).
  --yes     Required to write to / read from a non-localhost database host.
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
const { default: Product } = await import("../models/product.js");
const { default: Category } = await import("../models/category.js");
const { default: Brand } = await import("../models/brand.js");
const {
  CANONICAL_CATEGORIES,
  LEGACY_CATEGORY_MAP,
  PROTECTED_BRAND,
} = await import("../constants/catalog.js");
const { slugify } = await import("../utils/slug.js");

function titleCase(value) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function distinctCounts(rows) {
  // rows: [{ _id: rawValue, count }] -> Map(raw -> count) for string values only
  const map = new Map();
  for (const row of rows) {
    if (typeof row._id !== "string") continue;
    map.set(row._id, (map.get(row._id) ?? 0) + row.count);
  }
  return map;
}

/**
 * Plans the taxonomy: which legacy value maps to which canonical name,
 * which documents must be created, and which slug collisions exist.
 */
function planTaxonomy({ rawCounts, existingDocs, seedNames, mapLegacy, label }) {
  const existingByLower = new Map(existingDocs.map((d) => [d.name.toLowerCase(), d.name]));
  const usedSlugs = new Map(existingDocs.map((d) => [d.slug, d.name]));
  const mapping = new Map(); // raw -> canonical
  const toCreate = new Map(); // lower -> { name, ... }
  const collisions = [];

  function register(name, extra = {}) {
    const lower = name.toLowerCase();
    if (existingByLower.has(lower) || toCreate.has(lower)) return existingByLower.get(lower) ?? name;
    const slug = slugify(name);
    if (!slug || usedSlugs.has(slug)) {
      collisions.push(
        `${label} "${name}" -> slug "${slug}" collides with "${usedSlugs.get(slug) ?? "(empty slug)"}"`
      );
      return null;
    }
    usedSlugs.set(slug, name);
    toCreate.set(lower, { name, slug, ...extra });
    return name;
  }

  for (const seed of seedNames) register(seed.name, seed.extra);

  const canonicalAll = () => new Map([...existingByLower, ...[...toCreate].map(([l, d]) => [l, d.name])]);

  for (const [raw] of rawCounts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    let canonical = canonicalAll().get(lower);
    if (!canonical) {
      const legacy = mapLegacy?.(lower);
      if (legacy) canonical = canonicalAll().get(legacy.toLowerCase()) ?? register(legacy);
    }
    if (!canonical) canonical = register(trimmed.slice(0, 60) === trimmed ? titleCase(trimmed) : titleCase(trimmed.slice(0, 60)));
    mapping.set(raw, canonical ?? raw); // on collision keep the legacy value untouched
  }

  return { mapping, toCreate: [...toCreate.values()], collisions };
}

function pickBrandCanonicals(rawCounts, existingDocs) {
  // Merge case-insensitive variants into the most frequent spelling (ties: alphabetical).
  const existingByLower = new Map(existingDocs.map((d) => [d.name.toLowerCase(), d.name]));
  const groups = new Map();
  for (const [raw, count] of rawCounts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    const g = groups.get(lower) ?? new Map();
    g.set(trimmed, (g.get(trimmed) ?? 0) + count);
    groups.set(lower, g);
  }
  const canonical = new Map();
  for (const [lower, spellings] of groups) {
    if (lower === PROTECTED_BRAND.toLowerCase()) {
      canonical.set(lower, PROTECTED_BRAND);
      continue;
    }
    if (existingByLower.has(lower)) {
      canonical.set(lower, existingByLower.get(lower));
      continue;
    }
    const best = [...spellings.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
    )[0][0];
    canonical.set(lower, best);
  }
  return canonical;
}

function printTable(title, rows) {
  console.info(`\n${title}`);
  if (rows.length === 0) {
    console.info("  (none)");
    return;
  }
  const width = Math.max(...rows.map((r) => r.from.length), 6);
  for (const r of rows) {
    console.info(`  ${r.from.padEnd(width)} -> ${r.to} (${r.count} products)${r.from === r.to ? " [unchanged]" : ""}`);
  }
}

async function main() {
  await connectDB();
  try {
    const [catRows, brandRows, existingCats, existingBrands] = await Promise.all([
      Product.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
      Product.aggregate([{ $group: { _id: "$brand", count: { $sum: 1 } } }]),
      Category.find().select("name slug").lean(),
      Brand.find().select("name slug").lean(),
    ]);

    const catCounts = distinctCounts(catRows);
    const brandCounts = distinctCounts(brandRows);

    // ---- categories
    const catPlan = planTaxonomy({
      rawCounts: catCounts,
      existingDocs: existingCats,
      seedNames: CANONICAL_CATEGORIES.map((c) => ({ name: c.name, extra: { sortOrder: c.sortOrder } })),
      mapLegacy: (lower) => LEGACY_CATEGORY_MAP[lower],
      label: "category",
    });

    // ---- brands
    const brandCanon = pickBrandCanonicals(brandCounts, existingBrands);
    const brandMapping = new Map();
    for (const [raw] of brandCounts) {
      const c = brandCanon.get(raw.trim().toLowerCase());
      brandMapping.set(raw, c ?? raw);
    }
    const existingBrandNames = new Set(existingBrands.map((b) => b.name.toLowerCase()));
    const brandSeed = [PROTECTED_BRAND, ...new Set(brandCanon.values())];
    const brandUsedSlugs = new Map(existingBrands.map((b) => [b.slug, b.name]));
    const brandsToCreate = [];
    const brandCollisions = [];
    const seenBrand = new Set();
    for (const name of brandSeed) {
      const lower = name.toLowerCase();
      if (existingBrandNames.has(lower) || seenBrand.has(lower)) continue;
      seenBrand.add(lower);
      const slug = slugify(name);
      if (!slug || brandUsedSlugs.has(slug)) {
        brandCollisions.push(`brand "${name}" -> slug "${slug}" collides with "${brandUsedSlugs.get(slug) ?? "(empty slug)"}"`);
        // keep legacy values for this brand untouched
        for (const [raw, canon] of brandMapping) if (canon === name) brandMapping.set(raw, raw);
        continue;
      }
      brandUsedSlugs.set(slug, name);
      brandsToCreate.push({ name, slug });
    }

    // ---- product changes
    const ops = [];
    let changedProducts = 0;
    const cursor = Product.collection.find({}, { projection: { category: 1, brand: 1 } });
    for await (const doc of cursor) {
      const set = {};
      if (typeof doc.category === "string") {
        const to = catPlan.mapping.get(doc.category);
        if (to && to !== doc.category) set.category = to;
      }
      if (typeof doc.brand === "string") {
        const to = brandMapping.get(doc.brand);
        if (to && to !== doc.brand) set.brand = to;
      }
      if (Object.keys(set).length > 0) {
        changedProducts += 1;
        ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: set } } });
      }
    }
    const missingSpecs = await Product.countDocuments({ specs: { $exists: false } });

    // ---- report
    const dry = !apply;
    console.info(dry ? "\nDRY RUN – nothing written" : "\nAPPLYING changes");
    printTable(
      "Category mapping (legacy value -> canonical value):",
      [...catPlan.mapping].map(([from, to]) => ({ from, to, count: catCounts.get(from) }))
    );
    printTable(
      "Brand mapping (legacy value -> canonical value):",
      [...brandMapping].map(([from, to]) => ({ from, to, count: brandCounts.get(from) }))
    );

    const unexpected = catPlan.toCreate.filter(
      (c) => !CANONICAL_CATEGORIES.some((k) => k.name.toLowerCase() === c.name.toLowerCase())
    );
    if (unexpected.length) {
      console.info(`\nNew categories created from unknown legacy values: ${unexpected.map((c) => c.name).join(", ")}`);
    }
    for (const warning of [...catPlan.collisions, ...brandCollisions]) {
      console.warn(`WARNING slug collision: ${warning} (skipped, products left untouched)`);
    }

    if (apply) {
      await Promise.all([Category.createIndexes(), Brand.createIndexes(), Product.createIndexes()]);
      for (const c of catPlan.toCreate) await Category.create(c);
      for (const b of brandsToCreate) await Brand.create(b);
      for (let i = 0; i < ops.length; i += 500) {
        await Product.collection.bulkWrite(ops.slice(i, i + 500), { ordered: false });
      }
      if (missingSpecs > 0) {
        await Product.collection.updateMany({ specs: { $exists: false } }, { $set: { specs: [] } });
      }
    }

    console.info(`\nSummary${dry ? " (would be)" : ""}:`);
    console.info(`  categories created : ${catPlan.toCreate.length}`);
    console.info(`  brands created     : ${brandsToCreate.length}`);
    console.info(`  products updated   : ${changedProducts} (category/brand rewritten)`);
    console.info(`  specs initialised  : ${missingSpecs}`);
    const total = catPlan.toCreate.length + brandsToCreate.length + changedProducts + missingSpecs;
    console.info(`  total changes      : ${total}`);
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
