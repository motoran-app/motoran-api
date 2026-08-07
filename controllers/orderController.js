const userQuery = require('../database/mongodb/query');
const uploadImage = require('../storage/s3');

exports.getOrders = async (req, res) => {
  try {
    if (req.user.isAdmin) {
      const orders = await userQuery.getAllOrders();

      if (!orders || orders.length === 0) {
        return res.status(404).json({
          status: 'success',
          message: 'No orders found',
          data: {
            orders: []
          }
        });
      }

      return res.status(200).json({
        status: 'success',
        message: 'GET Orders success',
        data: {
          orders: orders
        }
      });
    }

    const orders = await userQuery.findOrderByEmail(req.user.email);

    if (!orders || orders.length === 0) {
      return res.status(404).json({
        status: 'success',
        message: 'No orders found',
        data: {
          orders: []
        }
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'GET Orders success',
      data: {
        orders: orders.orderStatus
      }
    });
  } catch (err) {
    console.error('Error GET Order: ', err);
    res.status(400).json({
      status: 'error',
      message: 'Error GET Order: ' + err.message,
      data: {}
    });
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await userQuery.findOneByOrderId(id);

    if (!order || order.length === 0) {
      return res.status(404).json({
        status: 'success',
        message: 'No order found',
        data: {
          order: []
        }
      });
    }

    if (order.email != req.user.email && !req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error GET Order by ID: Unauthorized',
        data: {}
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'GET order by ID success',
      data: {
        order: order.orderStatus[0]
      }
    });
  } catch (err) {
    console.error('Error GET Order by ID: ', err);
    res.status(400).json({
      status: 'error',
      message: 'Error GET Order by ID: ' + err.message,
      data: {}
    });
  }
};

exports.postOrder = async (req, res) => {
  try {
    if (req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error POST Order: Admin cannot make order',
        data: {}
      });
    }

    const email = req.user.email;
    const { phone, startDate, endDate, motorId } = req.body;

    if (!email || !phone || !startDate || !endDate || !req.file || !motorId) {
      const invalidItems = [];
      if (!email) invalidItems.push('email');
      else if (!phone) invalidItems.push('phone');
      else if (!startDate) invalidItems.push('startDate');
      else if (!endDate) invalidItems.push('endDate');
      else if (!req.file) invalidItems.push('ktpImage');
      else if (!motorId) invalidItems.push('motorId');

      return res.status(400).json({
        status: 'error',
        message: `Error POST Order: Invalid Order Data (${invalidItems.join(', ')})`,
        data: {}
      });
    }

    const inventory = await userQuery.getInventoryById(motorId);

    if (!inventory) {
      return res.status(400).json({
        status: 'error',
        message: 'Error POST Order: motorId not found!',
        data: {}
      });
    }

    if (inventory.available == 0) {
      return res.status(400).json({
        status: 'error',
        message:
          'Error POST Order: no more available vehicle for requested motorId',
        data: {}
      });
    }

    const imageURL = await uploadImage(req.file);

    // Satu dokument Order per email, tiap sewa jadi satu elemen orderStatus.
    const existingOrder = await userQuery.findOrderByEmail(email);

    const newOrderStatus = {
      phoneNumber: phone,
      idCard: imageURL,
      orderDate: new Date(),
      paymentDate: null,
      paymentStatus: 'uncomplete',
      takenDate: startDate,
      takenStatus: 'untaken',
      returnDate: endDate,
      returnStatus: 'unreturned',
      motorId: motorId
    };

    inventory.available = inventory.available - 1;
    await userQuery.updateInventory(motorId, inventory);

    if (existingOrder) {
      existingOrder.orderStatus.push(newOrderStatus);
      const updatedOrder = await existingOrder.save();
      const created = updatedOrder.orderStatus.slice(-1)[0];

      return res.status(200).json({
        status: 'success',
        message: 'Order status added successfully.',
        data: {
          order: created,
          payment_qr_url: `${req.protocol}://${req.get('host')}/payment/${created._id}/pay`
        }
      });
    }

    const savedOrder = await userQuery.createOrder(email, newOrderStatus);
    const created = savedOrder.orderStatus.slice(-1)[0];

    res.status(201).json({
      status: 'success',
      message: 'Order created successfully.',
      data: {
        order: created,
        payment_qr_url: `${req.protocol}://${req.get('host')}/payment/${created._id}/pay`
      }
    });
  } catch (err) {
    console.error('Error POST Order:', err);
    const status = ['MimeTypeNotAllowed', 'ExtensionNotAllowed'].includes(err.name)
      ? 422
      : 400;
    res.status(status).json({
      status: 'error',
      message: 'Error POST Inventory: ' + err.message,
      data: {}
    });
  }
};

exports.putPaidStatus = async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error PUT Order: Admin Privilege required',
        data: {}
      });
    }

    const { id } = req.params; // _id nya orderStatus
    const updatedOrder = await userQuery.updatePaymentStatusByOrderStatusId(id);

    if (!updatedOrder) {
      return res.status(200).json({
        status: 'success',
        message: 'Order status not found',
        data: {}
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Payment status updated to completed',
      data: {
        order: updatedOrder
      }
    });
  } catch (err) {
    console.error('Error updating payment status:', err);
    res.status(400).json({
      status: 'error',
      message: 'Internal Server Error: ' + err.message,
      data: {}
    });
  }
};

exports.putTakenStatus = async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error PUT Order: Admin Privilege required',
        data: {}
      });
    }

    const { id } = req.params;
    const updatedOrder = await userQuery.updateTakenStatusByOrderStatusId(id);

    if (!updatedOrder) {
      return res.status(200).json({
        status: 'success',
        message: 'Order status not found',
        data: {}
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Taken status updated to taken',
      data: {
        order: updatedOrder
      }
    });
  } catch (err) {
    console.error('Error updating taken status:', err);
    res.status(400).json({
      status: 'error',
      message: 'Internal Server Error' + err.message,
      data: {}
    });
  }
};

exports.putReturnedStatus = async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error PUT Order: Admin Privilege required',
        data: {}
      });
    }

    const { id } = req.params;
    const updatedOrder = await userQuery.updateReturnStatusByOrderStatusId(id);

    if (!updatedOrder) {
      return res.status(404).json({
        status: 'success',
        message: 'Order status not found',
        data: {}
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Return status updated to returnedupdatedOrder',
      data: {
        order: updatedOrder
      }
    });
  } catch (err) {
    console.error('Error updating return status:', err);
    res.status(400).json({
      status: 'success',
      message: 'Internal Server Error' + err.message,
      data: {}
    });
  }
};
