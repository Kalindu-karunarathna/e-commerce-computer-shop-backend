import mongoose from "mongoose";
import Product from "../models/product.js";
import { HttpError } from "../utils/httpError.js";
import { requireSlug } from "../utils/slug.js";

const CI = { locale: "en", strength: 2 };

let transactionsSupported = null;

async function canUseTransactions() {
  if (transactionsSupported !== null) return transactionsSupported;
  try {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    transactionsSupported = Boolean(info.setName) || info.msg === "isdbgrid";
  } catch {
    transactionsSupported = false;
  }
  return transactionsSupported;
}

function isDuplicateKey(err) {
  return err?.code === 11000;
}

/**
 * Builds list/create/update/delete controllers shared by categories and brands.
 * `productField` is the Product field holding the taxonomy name ("category" | "brand").
 */
export function createTaxonomyControllers({
  Model,
  label, // "category" | "brand"
  productField,
  protectedName,
  writableFields, // e.g. ["description", "image", "sortOrder", "isActive"]
  listSort, // Mongo sort for lists
}) {
  async function countsByName({ availableOnly }) {
    const match = availableOnly ? { isAvailable: true } : {};
    const rows = await Product.aggregate([
      { $match: match },
      { $group: { _id: { $toLower: `$${productField}` }, count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [row._id, row.count]));
  }

  async function listDocs({ activeOnly, availableOnly }) {
    const filter = activeOnly ? { isActive: true } : {};
    const [docs, counts] = await Promise.all([
      Model.find(filter).sort(listSort).collation(CI).lean(),
      countsByName({ availableOnly }),
    ]);
    return docs.map((doc) => ({
      ...doc,
      __v: undefined,
      productCount: counts.get(doc.name.toLowerCase()) ?? 0,
    }));
  }

  function isProtected(name) {
    return name.toLowerCase() === protectedName.toLowerCase();
  }

  async function present(doc) {
    const plain = doc.toObject();
    delete plain.__v;
    plain.productCount = await Product.countDocuments({ [productField]: doc.name });
    return plain;
  }

  async function assertNoConflict(name, slug, ignoreId) {
    const filter = {
      $or: [{ slug }, { name }],
    };
    if (ignoreId) filter._id = { $ne: ignoreId };
    const existing = await Model.findOne(filter).collation(CI).select("_id").lean();
    if (existing) throw new HttpError(409, `${label} already exists`);
  }

  return {
    async list(req, res) {
      res.json(await listDocs({ activeOnly: true, availableOnly: true }));
    },

    async listManage(req, res) {
      res.json(await listDocs({ activeOnly: false, availableOnly: false }));
    },

    async create(req, res) {
      const body = req.body;
      const slug = requireSlug(body.name);
      await assertNoConflict(body.name, slug);

      const data = { name: body.name, slug };
      for (const field of writableFields) {
        if (body[field] !== undefined) data[field] = body[field];
      }

      let doc;
      try {
        doc = await Model.create(data);
      } catch (err) {
        if (isDuplicateKey(err)) throw new HttpError(409, `${label} already exists`);
        throw err;
      }
      res.status(201).json({
        message: `${label} created successfully`,
        [label]: await present(doc),
      });
    },

    async update(req, res) {
      const { id } = req.params;
      const body = req.body;
      const doc = await Model.findById(id);
      if (!doc) throw new HttpError(404, `${label} not found`);

      const $set = {};
      for (const field of writableFields) {
        if (body[field] !== undefined) $set[field] = body[field];
      }

      const oldName = doc.name;
      const renaming = body.name !== undefined && body.name !== oldName;
      if (renaming) {
        if (isProtected(oldName) && !isProtected(body.name)) {
          throw new HttpError(400, `the "${oldName}" ${label} cannot be renamed`);
        }
        const slug = requireSlug(body.name);
        await assertNoConflict(body.name, slug, doc._id);
        $set.name = body.name;
        $set.slug = slug;
      }

      if (Object.keys($set).length === 0) {
        return res.json({ message: `${label} updated successfully`, [label]: await present(doc) });
      }

      const cascade = renaming && body.name !== oldName;
      let updated;
      try {
        if (cascade && (await canUseTransactions())) {
          const session = await mongoose.startSession();
          try {
            await session.withTransaction(async () => {
              await Product.updateMany(
                { [productField]: oldName },
                { $set: { [productField]: $set.name } },
                { session }
              );
              updated = await Model.findByIdAndUpdate(id, { $set }, {
                new: true,
                runValidators: true,
                session,
              });
            });
          } finally {
            await session.endSession();
          }
        } else {
          // No transactions available: cascade first, then update the document.
          // If the second write fails a retry is safe (the cascade then matches 0 rows).
          if (cascade) {
            await Product.updateMany(
              { [productField]: oldName },
              { $set: { [productField]: $set.name } }
            );
          }
          updated = await Model.findByIdAndUpdate(id, { $set }, { new: true, runValidators: true });
        }
      } catch (err) {
        if (isDuplicateKey(err)) throw new HttpError(409, `${label} already exists`);
        throw err;
      }

      if (!updated) throw new HttpError(404, `${label} not found`);
      res.json({ message: `${label} updated successfully`, [label]: await present(updated) });
    },

    async remove(req, res) {
      const doc = await Model.findById(req.params.id);
      if (!doc) throw new HttpError(404, `${label} not found`);

      if (isProtected(doc.name)) {
        throw new HttpError(400, `the "${doc.name}" ${label} cannot be deleted`);
      }

      const inUse = await Product.countDocuments({ [productField]: doc.name });
      if (inUse > 0) {
        throw new HttpError(409, `cannot delete ${label}: ${inUse} products use it`);
      }

      await Model.deleteOne({ _id: doc._id });
      res.json({ message: `${label} deleted successfully` });
    },
  };
}
