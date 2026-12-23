const img = (name) => `https://placehold.co/600x600?text=${encodeURIComponent(name).replace(/%20/g, "+")}`;
const specs = (rows) => Object.entries(rows).map(([key, value]) => ({ key, value }));

function p({ id, name, category, brand, model, price, labelPrice = price, stock, description, altNames = [], isAvailable = true, specs: specRows = {} }) {
  return {
    productId: id,
    name,
    altNames,
    description,
    price,
    labelPrice,
    images: [img(name)],
    category,
    model,
    brand,
    stock,
    isAvailable,
    specs: specs(specRows),
  };
}

export const SAMPLE_PRODUCTS = [
  p({
    id: "LAP-ASUS-TUF-F15", name: "ASUS TUF Gaming F15 RTX 4060", category: "Laptops", brand: "ASUS", model: "FX507ZV-LP094W",
    price: 425000, stock: 8, altNames: ["ASUS TUF F15", "FX507ZV", "Gaming Laptop"],
    description: "15.6-inch FHD 144Hz gaming laptop powered by Intel Core i7-12700H, NVIDIA GeForce RTX 4060 8GB, 16GB DDR5 RAM, and 1TB NVMe SSD.",
    specs: { Processor: "Intel Core i7-12700H", Graphics: "NVIDIA GeForce RTX 4060 8GB", Memory: "16GB DDR5", Storage: "1TB NVMe SSD", Display: "15.6\" FHD 144Hz", Battery: "56Wh", Weight: "2.2 kg", OS: "Windows 11 Home" },
  }),
  p({
    id: "LAP-LENOVO-LOQ-15", name: "Lenovo LOQ 15IRX9 Core i5 RTX 4050", category: "Laptops", brand: "Lenovo", model: "15IRX9",
    price: 345000, stock: 12, altNames: ["Lenovo LOQ 15", "LOQ Gaming Laptop"],
    description: "15.6-inch 144Hz IPS gaming laptop with Intel Core i5-13450HX, RTX 4050 6GB, 16GB DDR5 memory, and 512GB Gen4 SSD.",
  }),
  p({
    id: "LAP-HP-PAVILION-15", name: "HP Pavilion 15 Core i5 13th Gen", category: "Laptops", brand: "HP", model: "15-eg3000",
    price: 195000, labelPrice: 210000, stock: 3, altNames: ["HP Pavilion 15"],
    description: "15.6-inch FHD everyday laptop with Intel Core i5-1335U, 16GB RAM and 512GB SSD.",
  }),
  p({
    id: "DSK-HP-ELITE-800", name: "HP EliteDesk 800 G9 Mini Core i5", category: "Desktops", brand: "HP", model: "800 G9 Mini",
    price: 289000, stock: 5, altNames: ["EliteDesk 800", "Mini PC"],
    description: "Compact business desktop with Intel Core i5-12500, 16GB DDR4 and 512GB NVMe SSD.",
  }),
  p({
    id: "DSK-DELL-OPTI-7010", name: "Dell OptiPlex 7010 Tower Core i7", category: "Desktops", brand: "Dell", model: "OptiPlex 7010",
    price: 335000, labelPrice: 359000, stock: 4, altNames: ["OptiPlex 7010"],
    description: "Tower desktop with Intel Core i7-13700, 32GB DDR4 and 1TB SSD for demanding office workloads.",
  }),
  p({
    id: "CPU-AMD-R7-7800X3D", name: "AMD Ryzen 7 7800X3D Processor", category: "Processors", brand: "AMD", model: "100-100000910WOF",
    price: 168000, labelPrice: 182000, stock: 10, altNames: ["Ryzen 7800X3D", "AM5 Gaming CPU"],
    description: "8-core, 16-thread desktop gaming processor with 96MB L3 AMD 3D V-Cache technology for Socket AM5.",
    specs: { Cores: "8", Threads: "16", "Base clock": "4.2 GHz", "Boost clock": "5.0 GHz", "L3 cache": "96 MB", Socket: "AM5", TDP: "120 W" },
  }),
  p({
    id: "CPU-INT-I5-14600K", name: "Intel Core i5-14600K Processor", category: "Processors", brand: "Intel", model: "BX8071514600K",
    price: 112000, stock: 15, altNames: ["i5 14600K", "14th Gen Intel CPU"],
    description: "14-core (6P+8E) unlocked desktop processor with boost speeds up to 5.3 GHz for LGA 1700 motherboards.",
    specs: { Cores: "14 (6P + 8E)", Threads: "20", "Max boost": "5.3 GHz", "L3 cache": "24 MB", Socket: "LGA 1700", TDP: "125 W", Unlocked: "Yes" },
  }),
  p({
    id: "CPU-AMD-R5-7600", name: "AMD Ryzen 5 7600 Processor", category: "Processors", brand: "AMD", model: "100-100001015BOX",
    price: 62000, stock: 20, altNames: ["Ryzen 5 7600"],
    description: "6-core, 12-thread AM5 processor with integrated RDNA 2 graphics and bundled Wraith Stealth cooler.",
  }),
  p({
    id: "GPU-MSI-RTX4070S", name: "MSI GeForce RTX 4070 Super Ventus 2X OC 12GB", category: "Graphics Cards", brand: "MSI", model: "RTX 4070 SUPER 12G VENTUS 2X OC",
    price: 265000, labelPrice: 289000, stock: 6, altNames: ["RTX 4070 Super", "MSI Ventus 4070S"],
    description: "12GB GDDR6X graphics card with dual TORX Fan 4.0 cooling, DLSS 3 frame generation, and ray tracing.",
    specs: { GPU: "NVIDIA GeForce RTX 4070 SUPER", VRAM: "12 GB GDDR6X", "Memory bus": "192-bit", "Boost clock": "2550 MHz", Outputs: "3x DisplayPort 1.4a, 1x HDMI 2.1a", "Power connector": "1x 16-pin", "Recommended PSU": "650 W" },
  }),
  p({
    id: "GPU-ASUS-RTX4090-ROG", name: "ASUS ROG Strix GeForce RTX 4090 OC 24GB", category: "Graphics Cards", brand: "ASUS", model: "ROG-STRIX-RTX4090-O24G-GAMING",
    price: 785000, labelPrice: 825000, stock: 0, isAvailable: false, altNames: ["RTX 4090", "ROG Strix 4090"],
    description: "Flagship 24GB GDDR6X graphics card engineered for extreme 4K gaming and AI workloads.",
  }),
  p({
    id: "MB-MSI-B650-TOMA", name: "MSI MAG B650 Tomahawk WiFi Motherboard", category: "Motherboards", brand: "MSI", model: "MAG B650 TOMAHAWK WIFI",
    price: 89500, stock: 9, altNames: ["B650 Tomahawk", "AM5 ATX Motherboard"],
    description: "Socket AM5 ATX motherboard with 14+2+1 Duet Rail Power System, DDR5 support, Wi-Fi 6E, and 2.5G LAN.",
    specs: { Socket: "AM5", Chipset: "AMD B650", "Form factor": "ATX", "Memory type": "DDR5", "Memory slots": "4", "M.2 slots": "3", Networking: "Wi-Fi 6E, 2.5G LAN" },
  }),
  p({
    id: "MB-GIGA-Z790-AORUS", name: "Gigabyte Z790 AORUS Elite AX", category: "Motherboards", brand: "Gigabyte", model: "Z790 AORUS ELITE AX",
    price: 98000, stock: 3, altNames: ["Z790 AORUS Elite"],
    description: "LGA 1700 ATX motherboard with DDR5, PCIe 5.0 and Wi-Fi 6E.",
  }),
  p({
    id: "RAM-COR-VENG-32G", name: "Corsair Vengeance 32GB (2x16GB) DDR5-6000", category: "Memory", brand: "Corsair", model: "CMK32GX5M2E6000C36",
    price: 44500, stock: 22, altNames: ["Corsair DDR5 32GB", "Vengeance 6000MHz"],
    description: "High-performance 32GB dual-channel DDR5 desktop memory kit rated at 6000MT/s CL36 with aluminum heatspreader.",
    specs: { Capacity: "32 GB (2 x 16 GB)", Type: "DDR5", Speed: "6000 MT/s", Latency: "CL36", Voltage: "1.35 V", Profile: "Intel XMP 3.0", Warranty: "Lifetime" },
  }),
  p({
    id: "RAM-GSK-TRID-32G", name: "G.Skill Trident Z5 Neo RGB 32GB DDR5-6000", category: "Memory", brand: "G.Skill", model: "F5-6000J3038F16GX2-TZ5NR",
    price: 52000, stock: 14, altNames: ["Trident Z5 Neo", "G.Skill EXPO 32GB"],
    description: "AMD EXPO-optimized 32GB (2x16GB) DDR5-6000 CL30 RGB memory kit with sleek brushed aluminum design.",
  }),
  p({
    id: "SSD-SAM-990PRO-1TB", name: "Samsung 990 PRO 1TB PCIe 4.0 NVMe SSD", category: "Storage", brand: "Samsung", model: "MZ-V9P1T0BW",
    price: 38500, labelPrice: 43000, stock: 25, altNames: ["Samsung 990 Pro", "1TB NVMe M.2"],
    description: "Ultra-fast M.2 2280 PCIe Gen4 NVMe solid state drive delivering up to 7450 MB/s sequential read speeds.",
    specs: { Capacity: "1 TB", Interface: "PCIe 4.0 x4 NVMe 2.0", "Form factor": "M.2 2280", "Sequential read": "7450 MB/s", "Sequential write": "6900 MB/s", Endurance: "600 TBW", Warranty: "5 years" },
  }),
  p({
    id: "SSD-WD-SN850X-2TB", name: "WD Black SN850X 2TB NVMe Gaming SSD", category: "Storage", brand: "Western Digital", model: "WDS200T2X0E",
    price: 68000, stock: 11, altNames: ["WD Black 2TB", "SN850X 2TB"],
    description: "2TB PCIe Gen4 NVMe SSD built for high-end gaming PCs and PS5 expansion with speeds up to 7300 MB/s.",
    specs: { Capacity: "2 TB", Interface: "PCIe 4.0 x4 NVMe", "Form factor": "M.2 2280", "Sequential read": "7300 MB/s", "Sequential write": "6600 MB/s", Endurance: "1200 TBW" },
  }),
  p({
    id: "PSU-COR-RM850E", name: "Corsair RM850e 850W 80+ Gold Modular PSU", category: "Power Supplies", brand: "Corsair", model: "CP-9020249-NA",
    price: 38500, stock: 13, altNames: ["RM850e", "850W Gold PSU"],
    description: "Fully modular ATX 3.0 power supply with 80 PLUS Gold efficiency and a 140mm low-noise fan.",
    specs: { Wattage: "850 W", Efficiency: "80 PLUS Gold", Modularity: "Fully modular", Standard: "ATX 3.0 / PCIe 5.0", Fan: "140 mm", Warranty: "10 years" },
  }),
  p({
    id: "PSU-SEA-FOCUS-750", name: "Seasonic Focus GX-750 750W 80+ Gold", category: "Power Supplies", brand: "Seasonic", model: "SSR-750FX",
    price: 36000, stock: 9, altNames: ["Focus GX 750"],
    description: "Compact fully modular 750W power supply with 80 PLUS Gold efficiency.",
  }),
  p({
    id: "COOL-NOC-NHD15", name: "Noctua NH-D15 chromax.black Dual-Tower Cooler", category: "Cooling", brand: "Noctua", model: "NH-D15 chromax.black",
    price: 42000, stock: 7, altNames: ["NH-D15", "Air Cooler"],
    description: "Premium dual-tower CPU air cooler with two NF-A15 fans and broad socket support.",
  }),
  p({
    id: "COOL-COR-H100I", name: "Corsair iCUE H100i Elite Capellix 240mm AIO", category: "Cooling", brand: "Corsair", model: "CW-9060070-WW",
    price: 58000, stock: 6, altNames: ["H100i Elite", "240mm AIO"],
    description: "240mm liquid CPU cooler with RGB pump head and two ML RGB fans.",
  }),
  p({
    id: "CASE-NZXT-H5-FLOW", name: "NZXT H5 Flow Mid-Tower ATX Case", category: "Cases", brand: "NZXT", model: "CC-H51FW-01",
    price: 28500, stock: 10, altNames: ["H5 Flow"],
    description: "Compact ATX mid-tower with a perforated front panel for high airflow.",
  }),
  p({
    id: "CASE-LIAN-O11-EVO", name: "Lian Li O11 Dynamic EVO Mid-Tower Case", category: "Cases", brand: "Lian Li", model: "O11DEX",
    price: 52000, stock: 4, altNames: ["O11 Dynamic EVO"],
    description: "Dual-chamber tempered-glass case with flexible radiator mounting.",
  }),
  p({
    id: "MON-LG-27GP850", name: "LG UltraGear 27-inch QHD 165Hz Nano IPS Monitor", category: "Monitors", brand: "LG", model: "27GP850-B",
    price: 128000, labelPrice: 139000, stock: 7, altNames: ["LG 27GP850", "1440p Gaming Monitor"],
    description: "27-inch 2560x1440 Nano IPS display with 1ms GtG response time, 165Hz refresh rate (OC 180Hz), and G-SYNC Compatible.",
    specs: { "Screen size": "27 inch", Resolution: "2560 x 1440 (QHD)", Panel: "Nano IPS", "Refresh rate": "165 Hz (OC 180 Hz)", "Response time": "1 ms GtG", "Adaptive sync": "G-SYNC Compatible, FreeSync Premium", Ports: "2x HDMI 2.0, 1x DisplayPort 1.4" },
  }),
  p({
    id: "MON-DELL-S2721QS", name: "Dell S2721QS 27-inch 4K IPS Monitor", category: "Monitors", brand: "Dell", model: "S2721QS",
    price: 89000, stock: 8, altNames: ["Dell 4K 27"],
    description: "27-inch 4K UHD IPS monitor with slim bezels and built-in speakers.",
  }),
  p({
    id: "PER-LOG-GPX2", name: "Logitech G PRO X Superlight 2 Wireless Mouse", category: "Peripherals", brand: "Logitech", model: "910-006628",
    price: 54000, stock: 18, altNames: ["Superlight 2", "Logitech Gaming Mouse"],
    description: "60g ultra-lightweight wireless esports mouse featuring HERO 2 sensor, LIGHTFORCE hybrid switches, and USB-C charging.",
  }),
  p({
    id: "PER-KEY-Q1PRO", name: "Keychron Q1 Pro QMK/VIA Wireless Mechanical Keyboard", category: "Peripherals", brand: "Keychron", model: "Q1P-M1",
    price: 69000, labelPrice: 74000, stock: 0, altNames: ["Keychron Q1 Pro", "Aluminum Mechanical Keyboard"],
    description: "75% CNC aluminum hot-swappable Bluetooth/wired mechanical keyboard with double-gasket mount and PBT keycaps.",
  }),
  p({
    id: "ACC-LOG-C920", name: "Logitech C920 HD Pro Webcam", category: "Accessories", brand: "Logitech", model: "960-001055",
    price: 18500, stock: 20, altNames: ["C920 webcam"],
    description: "Full HD 1080p webcam with dual stereo microphones.",
  }),
  p({
    id: "ACC-HYPERX-CLOUD2", name: "HyperX Cloud II Gaming Headset", category: "Accessories", brand: "HyperX", model: "KHX-HSCP-GM",
    price: 24500, stock: 15, altNames: ["Cloud II", "Gaming Headset"],
    description: "Comfortable gaming headset with 7.1 virtual surround sound and detachable microphone.",
  }),
  p({
    id: "CAB-UGREEN-HDMI21", name: "UGREEN HDMI 2.1 Cable 2m 8K", category: "Cables", brand: "UGREEN", model: "HD140",
    price: 3200, stock: 60, altNames: ["HDMI cable"],
    description: "Ultra high speed HDMI 2.1 cable supporting 8K@60Hz and 4K@120Hz.",
  }),
  p({
    id: "CAB-ANKER-USBC-100W", name: "Anker USB-C to USB-C 100W Cable 1.8m", category: "Cables", brand: "Anker", model: "A8856",
    price: 2800, stock: 80, altNames: ["USB-C cable"],
    description: "Braided USB-C cable supporting 100W power delivery and USB 2.0 data.",
  }),
  p({
    id: "OTH-DESKMAT-XL", name: "Gaming Desk Mat XL 900x400mm", category: "Others", brand: "Generic", model: "standard",
    price: 4500, stock: 40, altNames: ["Mousepad XL", "Desk mat"],
    description: "Large stitched-edge cloth desk mat with non-slip rubber base.",
  }),
  p({
    id: "OTH-SURGE-6WAY", name: "6-Outlet Surge Protector 2m", category: "Others", brand: "Generic", model: "standard",
    price: 6800, labelPrice: 7500, stock: 30, altNames: ["Surge protector", "Power strip"],
    description: "Six-outlet surge protector with overload switch and 2 metre cable.",
  }),
];

export const SAMPLE_BRANDS = [...new Set(["Generic", ...SAMPLE_PRODUCTS.map((x) => x.brand)])];
