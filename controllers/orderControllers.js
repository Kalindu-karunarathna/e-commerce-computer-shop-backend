import Order from "../models/order.js";
import Product from "../models/product.js";
import { HttpError } from "../utils/httpError.js";

export async function createOrder(req, res) {
  // TODO(Step 3): Replace race-prone orderId generation with an atomic counter collection
  const latestOrder = await Order.findOne().sort({ date: -1 });

  let orderId = "ORD000001";

  if (latestOrder != null) {
    const latestOrderId = latestOrder.orderId;
    const latestOrderNumberString = latestOrderId.replace("ORD", "");
    const latestOrderNumber = parseInt(latestOrderNumberString, 10);

    const newOrderNumber = latestOrderNumber + 1;
    const newOrderNumberString = newOrderNumber.toString().padStart(6, "0");

    orderId = "ORD" + newOrderNumberString;
  }

  const items = [];
  let total = 0;

  for (let i = 0; i < req.body.items.length; i++) {
    const requestedItem = req.body.items[i];
    const product = await Product.findOne({
      productId: requestedItem.productId,
    });

    if (product == null) {
      throw new HttpError(
        400,
        `product with id ${requestedItem.productId} not found.`
      );
    }

    if (product.isAvailable === false) {
      throw new HttpError(
        400,
        `product with id ${requestedItem.productId} is not available.`
      );
    }

    // TODO(Step 3): Validate product stock availability before placing order
    /* if(product.stock<req.body.items[i].quantity){
        return res.status(400).json({
            message:`Only ${product.stock} items available for product id ${req.body.items[i].productId}`
        })
    } */

    items.push({
      productId: product.productId,
      name: product.name,
      price: product.price,
      quantity: requestedItem.quantity,
      image: product.images[0],
    });
    total += product.price * requestedItem.quantity;
  }

  const name = req.body.name || `${req.user.firstName} ${req.user.lastName}`;

  const newOrder = new Order({
    orderId,
    email: req.user.email,
    name,
    address: req.body.address,
    total,
    items,
    phone: req.body.phone,
  });

  await newOrder.save();

  // TODO(Step 3): Atomically decrement product stock when order is placed
  /* for(let i=0;i<items.length;i++){
      await Product.updateOne(
          {productId:items[i].productId},
          {$inc:{stock:-items[i].quantity}}
      )
  } */

  // TODO(Step 4): Integrate payment processing and send order confirmation email

  res.status(201).json({
    message: "order placed successfully",
    orderId,
  });
}

// TODO(Step 2/3): pagination
export async function getOrders(req, res) {
  const orders = await Order.find({ email: req.user.email }).sort({ date: -1 });
  res.json(orders);
}

// TODO(Step 2/3): pagination
export async function getAllOrders(req, res) {
  const orders = await Order.find().sort({ date: -1 });
  res.json(orders);
}

export async function UpdateOrderStatus(req, res) {
  const { orderId } = req.params;
  const { status, notes } = req.body;

  const updateFields = { status };
  if (notes !== undefined) {
    updateFields.notes = notes;
  }

  const result = await Order.updateOne(
    { orderId },
    { $set: updateFields },
    { runValidators: true }
  );

  if (result.matchedCount === 0) {
    throw new HttpError(404, "order not found");
  }

  res.json({
    message: "order updated succesfully",
  });
}
