const userQuery = require('../database/mongodb/query');
const { ok, fail } = require('../utils/response');

// `id` di kedua endpoint adalah _id milik subdokumen orderStatus.
async function findOwnedOrder(req, res, label) {
  if (req.user.isAdmin) {
    fail(res, 403, `${label}: Only customer can access payment`);
    return null;
  }

  const order = await userQuery.findOneByOrderId(req.params.id);

  if (!order) {
    fail(res, 404, `${label}: Order not found`);
    return null;
  }

  if (order.email != req.user.email) {
    console.error(
      `${label}: order.email (${order.email}) and req.user.email (${req.user.email}) not matched`
    );
    fail(res, 403, `${label}: Unauthorized`);
    return null;
  }

  return order;
}

exports.getBarcode = async (req, res) => {
  try {
    const order = await findOwnedOrder(req, res, 'Error GET Payment');
    if (!order) return;

    const baseUrl = `${req.protocol}://${req.get('host')}`;

    return ok(res, 200, 'Barcode link generated successfully', {
      order: order.orderStatus[0],
      payment_url: `${baseUrl}/payment/${req.params.id}/pay`
    });
  } catch (err) {
    console.error('Error GET Payment: ', err);
    return fail(res, 400, 'Error GET Payment: ' + err.message);
  }
};

exports.putPay = async (req, res) => {
  try {
    const order = await findOwnedOrder(req, res, 'Error PUT Payment');
    if (!order) return;

    const updatedOrder = await userQuery.updatePaymentStatusByOrderStatusId(
      req.params.id
    );

    if (!updatedOrder) {
      return fail(res, 404, 'Error PUT Payment: Order not found');
    }

    return ok(res, 200, 'Payment status updated to completed', {
      order: updatedOrder
    });
  } catch (err) {
    console.error('Error PUT Payment: ', err);
    return fail(res, 400, 'Error PUT Payment: ' + err.message);
  }
};
