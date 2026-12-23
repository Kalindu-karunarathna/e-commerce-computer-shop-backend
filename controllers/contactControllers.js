import ContactMessage from "../models/contactMessage.js";
import { HttpError } from "../utils/httpError.js";

// TODO(Step 4): notify the shop owner by email when a message arrives.
export async function createContactMessage(req, res) {
  const { name, email, subject, message, website } = req.body;

  // Honeypot: bots fill the hidden field. Pretend success, store nothing.
  if (typeof website === "string" && website.trim() !== "") {
    return res.status(201).json({ message: "message received" });
  }

  await ContactMessage.create({ name, email, subject: subject ?? "", message });
  res.status(201).json({ message: "message received" });
}

export async function listContactMessages(req, res) {
  const { status, page, limit } = req.validatedQuery;
  const filter = status === "all" ? {} : { status };

  const [items, total, countRows] = await Promise.all([
    ContactMessage.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("name email subject message status createdAt")
      .lean(),
    ContactMessage.countDocuments(filter),
    ContactMessage.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const counts = { new: 0, read: 0, resolved: 0 };
  for (const row of countRows) {
    if (row._id in counts) counts[row._id] = row.count;
  }

  res.json({ items, page, limit, total, totalPages: Math.ceil(total / limit), counts });
}

export async function updateContactStatus(req, res) {
  const result = await ContactMessage.updateOne(
    { _id: req.params.id },
    { $set: { status: req.body.status } }
  );
  if (result.matchedCount === 0) throw new HttpError(404, "message not found");
  res.json({ message: "message updated successfully" });
}

export async function deleteContactMessage(req, res) {
  const result = await ContactMessage.deleteOne({ _id: req.params.id });
  if (result.deletedCount === 0) throw new HttpError(404, "message not found");
  res.json({ message: "message deleted successfully" });
}
