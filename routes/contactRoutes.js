import express from "express";
import {
  createContactMessage,
  listContactMessages,
  updateContactStatus,
  deleteContactMessage,
} from "../controllers/contactControllers.js";
import { requireAdmin } from "../middleware/auth.js";
import { contactLimiter } from "../middleware/rateLimiters.js";
import { validate } from "../middleware/validate.js";
import {
  contactCreateSchema,
  contactListSchema,
  contactStatusSchema,
  contactIdSchema,
} from "../validators/contactValidators.js";

const contactRouter = express.Router();

contactRouter.post("/", contactLimiter, validate(contactCreateSchema), createContactMessage);
contactRouter.get("/", requireAdmin, validate(contactListSchema), listContactMessages);
contactRouter.put("/:id/status", requireAdmin, validate(contactStatusSchema), updateContactStatus);
contactRouter.delete("/:id", requireAdmin, validate(contactIdSchema), deleteContactMessage);

export default contactRouter;
