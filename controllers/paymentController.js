const userQuery = require('../database/mongodb/query');

exports.getBarcode = async (req, res) => {
  try {
    if (req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error GET Payment: Only customer can access payment',
        data: {}
      });
    }

    const { id } = req.params;
    const order = await userQuery.findOneByOrderId(id);

    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Error GET Payment: Order not found',
        data: {}
      });
    }

    if (order.email != req.user.email) {
      console.error(
        `Error GET Payment: order.email (${order.email}) and req.user.email (${req.user.email}) not matched`
      );
      return res.status(403).json({
        status: 'error',
        message: 'Error GET Payment: Unauthorized',
        data: {}
      });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;

    res.status(200).json({
      status: 'success',
      message: 'Barcode link generated successfully',
      data: {
        order: order.orderStatus[0],
        payment_url: `${baseUrl}/payment/${id}/pay`
      }
    });
  } catch (err) {
    console.error('Error GET Payment: ', err);
    res.status(400).json({
      status: 'error',
      message: 'Error GET Payment: ' + err.message,
      data: {}
    });
  }
};

exports.putPay = async (req, res) => {
  try {
    if (req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error PUT Payment: Only customer can access payment',
        data: {}
      });
    }

    const { id } = req.params;
    const order = await userQuery.findOneByOrderId(id);

    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Error PUT Payment: Order not found',
        data: {}
      });
    }

    if (order.email != req.user.email) {
      return res.status(403).json({
        status: 'error',
        message: 'Error PUT Payment: Unauthorized',
        data: {}
      });
    }

    const updatedOrder = await userQuery.updatePaymentStatusByOrderStatusId(id);

    if (!updatedOrder) {
      return res.status(404).json({
        status: 'error',
        message: 'Error PUT Payment: Order not found',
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
    console.error('Error PUT Payment: ', err);
    res.status(400).json({
      status: 'error',
      message: 'Error PUT Payment: ' + err.message,
      data: {}
    });
  }
};
