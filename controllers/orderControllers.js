import Order from "../models/order.js";
import Product from "../models/product.js";
import { isAdmin } from "../middleware/auth.js";
import { HttpError } from "../utils/httpError.js";

export async function createOrder(req, res) {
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
    const product = await Product.findOne({
      productId: req.body.items[i].productId,
    });

    if (product == null) {
      throw new HttpError(
        400,
        `product with id ${req.body.items[i].productId} not found.`
      );
    }

    /* if(product.stock<req.body.items[i].quantity){
        return res.status(400).json({
            message:`Only ${product.stock} items available for product id ${req.body.items[i].productId}`
        })
    } */

    items.push({
      productId: product.productId,
      name: product.name,
      price: product.price,
      quantity: req.body.items[i].quantity,
      image: product.images[0],
    });
    total += product.price * req.body.items[i].quantity;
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

  /* for(let i=0;i<items.length;i++){
      await Product.updateOne(
          {productId:items[i].productId},
          {$inc:{stock:-items[i].quantity}}
      )
  } */

  res.status(201).json({
    message: "order placed successfully",
    orderId,
  });
}

export async function getOrders(req, res) {
  const filter = isAdmin(req) ? {} : { email: req.user.email };
  const orders = await Order.find(filter).sort({ date: -1 });
  res.json(orders);
}

export async function UpdateOrderStatus(req, res) {
  const { orderId } = req.params;
  const { status, notes } = req.body;

  await Order.updateOne(
    { orderId },
    {
      $set: {
        status,
        notes,
      },
    }
  );
  res.json({
    message: "order updated succesfully",
  });
}
