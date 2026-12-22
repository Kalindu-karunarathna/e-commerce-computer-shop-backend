import bcrypt from "bcrypt";
import { env, getSeedEnv } from "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import User from "../models/user.js";
import Product from "../models/product.js";

const SAMPLE_PRODUCTS = [
  {
    productId: "LAP-ASUS-TUF-F15",
    name: "ASUS TUF Gaming F15 RTX 4060",
    altNames: ["ASUS TUF F15", "FX507ZV", "Gaming Laptop"],
    description:
      "15.6-inch FHD 144Hz gaming laptop powered by Intel Core i7-12700H, NVIDIA GeForce RTX 4060 8GB, 16GB DDR5 RAM, and 1TB NVMe SSD.",
    price: 425000,
    labelPrice: 459000,
    images: ["https://placehold.co/600x600?text=ASUS+TUF+Gaming+F15"],
    category: "Laptops",
    model: "FX507ZV-LP094W",
    brand: "ASUS",
    stock: 8,
    isAvailable: true,
  },
  {
    productId: "LAP-LENOVO-LOQ-15",
    name: "Lenovo LOQ 15IRX9 Core i5 RTX 4050",
    altNames: ["Lenovo LOQ 15", "LOQ Gaming Laptop"],
    description:
      "15.6-inch 144Hz IPS gaming laptop with Intel Core i5-13450HX, RTX 4050 6GB, 16GB DDR5 memory, and 512GB Gen4 SSD.",
    price: 345000,
    labelPrice: 375000,
    images: ["https://placehold.co/600x600?text=Lenovo+LOQ+15"],
    category: "Laptops",
    model: "15IRX9",
    brand: "Lenovo",
    stock: 12,
    isAvailable: true,
  },
  {
    productId: "CPU-AMD-R7-7800X3D",
    name: "AMD Ryzen 7 7800X3D Processor",
    altNames: ["Ryzen 7800X3D", "AM5 Gaming CPU"],
    description:
      "8-core, 16-thread desktop gaming processor with 96MB L3 AMD 3D V-Cache technology for Socket AM5.",
    price: 168000,
    labelPrice: 182000,
    images: ["https://placehold.co/600x600?text=Ryzen+7+7800X3D"],
    category: "Processors",
    model: "100-100000910WOF",
    brand: "AMD",
    stock: 10,
    isAvailable: true,
  },
  {
    productId: "CPU-INT-I5-14600K",
    name: "Intel Core i5-14600K Processor",
    altNames: ["i5 14600K", "14th Gen Intel CPU"],
    description:
      "14-core (6P+8E) unlocked desktop processor with boost speeds up to 5.3 GHz for LGA 1700 motherboards.",
    price: 112000,
    labelPrice: 124000,
    images: ["https://placehold.co/600x600?text=Intel+Core+i5+14600K"],
    category: "Processors",
    model: "BX8071514600K",
    brand: "Intel",
    stock: 15,
    isAvailable: true,
  },
  {
    productId: "GPU-MSI-RTX4070S",
    name: "MSI GeForce RTX 4070 Super Ventus 2X OC 12GB",
    altNames: ["RTX 4070 Super", "MSI Ventus 4070S"],
    description:
      "12GB GDDR6X graphics card with dual TORX Fan 4.0 cooling, DLSS 3 frame generation, and ray tracing.",
    price: 265000,
    labelPrice: 289000,
    images: ["https://placehold.co/600x600?text=MSI+RTX+4070+Super"],
    category: "Graphics Cards",
    model: "RTX 4070 SUPER 12G VENTUS 2X OC",
    brand: "MSI",
    stock: 6,
    isAvailable: true,
  },
  {
    productId: "GPU-ASUS-RTX4090-ROG",
    name: "ASUS ROG Strix GeForce RTX 4090 OC 24GB",
    altNames: ["RTX 4090", "ROG Strix 4090"],
    description:
      "Flagship 24GB GDDR6X graphics card engineered for extreme 4K gaming and AI workloads.",
    price: 785000,
    labelPrice: 825000,
    images: ["https://placehold.co/600x600?text=ROG+Strix+RTX+4090"],
    category: "Graphics Cards",
    model: "ROG-STRIX-RTX4090-O24G-GAMING",
    brand: "ASUS",
    stock: 0,
    isAvailable: false,
  },
  {
    productId: "RAM-COR-VENG-32G",
    name: "Corsair Vengeance 32GB (2x16GB) DDR5-6000",
    altNames: ["Corsair DDR5 32GB", "Vengeance 6000MHz"],
    description:
      "High-performance 32GB dual-channel DDR5 desktop memory kit rated at 6000MT/s CL36 with aluminum heatspreader.",
    price: 44500,
    labelPrice: 49000,
    images: ["https://placehold.co/600x600?text=Corsair+Vengeance+32GB"],
    category: "Memory",
    model: "CMK32GX5M2E6000C36",
    brand: "Corsair",
    stock: 22,
    isAvailable: true,
  },
  {
    productId: "RAM-GSK-TRID-32G",
    name: "G.Skill Trident Z5 Neo RGB 32GB DDR5-6000",
    altNames: ["Trident Z5 Neo", "G.Skill EXPO 32GB"],
    description:
      "AMD EXPO-optimized 32GB (2x16GB) DDR5-6000 CL30 RGB memory kit with sleek brushed aluminum design.",
    price: 52000,
    labelPrice: 56500,
    images: ["https://placehold.co/600x600?text=Trident+Z5+Neo+32GB"],
    category: "Memory",
    model: "F5-6000J3038F16GX2-TZ5NR",
    brand: "G.Skill",
    stock: 14,
    isAvailable: true,
  },
  {
    productId: "SSD-SAM-990PRO-1TB",
    name: "Samsung 990 PRO 1TB PCIe 4.0 NVMe SSD",
    altNames: ["Samsung 990 Pro", "1TB NVMe M.2"],
    description:
      "Ultra-fast M.2 2280 PCIe Gen4 NVMe solid state drive delivering up to 7450 MB/s sequential read speeds.",
    price: 38500,
    labelPrice: 43000,
    images: ["https://placehold.co/600x600?text=Samsung+990+PRO+1TB"],
    category: "Storage",
    model: "MZ-V9P1T0BW",
    brand: "Samsung",
    stock: 25,
    isAvailable: true,
  },
  {
    productId: "SSD-WD-SN850X-2TB",
    name: "WD Black SN850X 2TB NVMe Gaming SSD",
    altNames: ["WD Black 2TB", "SN850X 2TB"],
    description:
      "2TB PCIe Gen4 NVMe SSD built for high-end gaming PCs and PS5 expansion with speeds up to 7300 MB/s.",
    price: 68000,
    labelPrice: 74500,
    images: ["https://placehold.co/600x600?text=WD+Black+SN850X+2TB"],
    category: "Storage",
    model: "WDS200T2X0E",
    brand: "Western Digital",
    stock: 11,
    isAvailable: true,
  },
  {
    productId: "MB-MSI-B650-TOMA",
    name: "MSI MAG B650 Tomahawk WiFi Motherboard",
    altNames: ["B650 Tomahawk", "AM5 ATX Motherboard"],
    description:
      "Socket AM5 ATX motherboard with 14+2+1 Duet Rail Power System, DDR5 support, Wi-Fi 6E, and 2.5G LAN.",
    price: 89500,
    labelPrice: 96000,
    images: ["https://placehold.co/600x600?text=MSI+MAG+B650+Tomahawk"],
    category: "Motherboards",
    model: "MAG B650 TOMAHAWK WIFI",
    brand: "MSI",
    stock: 9,
    isAvailable: true,
  },
  {
    productId: "MON-LG-27GP850",
    name: "LG UltraGear 27-inch QHD 165Hz Nano IPS Monitor",
    altNames: ["LG 27GP850", "1440p Gaming Monitor"],
    description:
      "27-inch 2560x1440 Nano IPS display with 1ms GtG response time, 165Hz refresh rate (OC 180Hz), and G-SYNC Compatible.",
    price: 128000,
    labelPrice: 139000,
    images: ["https://placehold.co/600x600?text=LG+UltraGear+27+QHD"],
    category: "Monitors",
    model: "27GP850-B",
    brand: "LG",
    stock: 7,
    isAvailable: true,
  },
  {
    productId: "PER-LOG-GPX2",
    name: "Logitech G PRO X Superlight 2 Wireless Mouse",
    altNames: ["Superlight 2", "Logitech Gaming Mouse"],
    description:
      "60g ultra-lightweight wireless esports mouse featuring HERO 2 sensor, LIGHTFORCE hybrid switches, and USB-C charging.",
    price: 54000,
    labelPrice: 59500,
    images: ["https://placehold.co/600x600?text=Logitech+Superlight+2"],
    category: "Peripherals",
    model: "910-006628",
    brand: "Logitech",
    stock: 18,
    isAvailable: true,
  },
  {
    productId: "PER-KEY-Q1PRO",
    name: "Keychron Q1 Pro QMK/VIA Wireless Mechanical Keyboard",
    altNames: ["Keychron Q1 Pro", "Aluminum Mechanical Keyboard"],
    description:
      "75% CNC aluminum hot-swappable Bluetooth/wired mechanical keyboard with double-gasket mount and PBT keycaps.",
    price: 69000,
    labelPrice: 74000,
    images: ["https://placehold.co/600x600?text=Keychron+Q1+Pro"],
    category: "Peripherals",
    model: "Q1P-M1",
    brand: "Keychron",
    stock: 0,
    isAvailable: false,
  },
];

function parseMongoTarget(mongoUrl) {
  const withoutProtocol = mongoUrl.replace(/^mongodb(\+srv)?:\/\//i, "");
  const pathStart = withoutProtocol.search(/[/?]/);
  const authority =
    pathStart === -1 ? withoutProtocol : withoutProtocol.slice(0, pathStart);
  const rest = pathStart === -1 ? "" : withoutProtocol.slice(pathStart);

  const atIndex = authority.lastIndexOf("@");
  const hostPart = atIndex === -1 ? authority : authority.slice(atIndex + 1);

  const dbMatch = rest.match(/^\/([^?]*)/);
  const dbName = dbMatch && dbMatch[1] ? decodeURIComponent(dbMatch[1]) : "(default)";

  const hostnames = hostPart
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      if (entry.startsWith("[")) {
        const end = entry.indexOf("]");
        return end === -1 ? entry : entry.slice(1, end);
      }
      return entry.split(":")[0];
    });

  const isLocal =
    hostnames.length > 0 &&
    hostnames.every((hostname) => {
      const lower = hostname.toLowerCase();
      return lower === "localhost" || lower === "127.0.0.1";
    });

  return {
    host: hostnames.join(",") || "unknown",
    dbName,
    isLocal,
  };
}

async function seed() {
  const args = new Set(process.argv.slice(2));
  const force = args.has("--force");
  const yes = args.has("--yes");
  const promote = args.has("--promote");
  const resetAdminPassword = args.has("--reset-admin-password");
  const refreshProducts = args.has("--refresh-products");
  const resetProducts = args.has("--reset-products");

  if (env.NODE_ENV === "production" && !force) {
    console.error(
      "Refusing to run seed script in production without --force flag."
    );
    process.exit(1);
  }

  if (resetProducts && env.NODE_ENV === "production") {
    console.error(
      "Refusing to run --reset-products in production (development only)."
    );
    process.exit(1);
  }

  const { SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = getSeedEnv();

  const target = parseMongoTarget(env.MONGO_URL);
  console.info(`Target database: ${target.host}/${target.dbName}`);

  if (!target.isLocal && !yes) {
    console.error(
      "Refusing to seed remote database without --yes flag."
    );
    process.exit(1);
  }

  await connectDB();

  try {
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

    let deletedProducts = 0;
    if (resetProducts) {
      const delRes = await Product.deleteMany({});
      deletedProducts = delRes.deletedCount;
    }

    let insertedProducts = 0;
    let refreshedProducts = 0;
    let skippedProducts = 0;

    for (const product of SAMPLE_PRODUCTS) {
      if (refreshProducts) {
        const res = await Product.updateOne(
          { productId: product.productId },
          { $set: product },
          { upsert: true }
        );
        if (res.upsertedCount > 0) {
          insertedProducts += 1;
        } else {
          refreshedProducts += 1;
        }
      } else {
        const res = await Product.updateOne(
          { productId: product.productId },
          { $setOnInsert: product },
          { upsert: true }
        );
        if (res.upsertedCount > 0) {
          insertedProducts += 1;
        } else {
          skippedProducts += 1;
        }
      }
    }

    const totalProducts = await Product.countDocuments();

    console.info("Seed complete:");
    console.info(`  Admin user (${SEED_ADMIN_EMAIL}): ${adminAction}`);
    if (resetProducts) {
      console.info(`  Reset products deleted: ${deletedProducts}`);
    }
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
