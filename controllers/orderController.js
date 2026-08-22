const userQuery = require('../database/mongodb/query');
const { verifyUploadedObject, createPresignedDownload } = require('../storage/r2');
const { ok, fail } = require('../utils/response');

const REJECTED_UPLOAD_ERRORS = [
  'MimeTypeNotAllowed',
  'ExtensionNotAllowed',
  'ObjectNotFound',
  'ObjectTooLarge'
];

function toPlain(doc) {
  return doc && typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
}

/**
 * KTP tidak boleh dilayani dari URL publik permanen. Order lama menyimpan URL
 * penuh, order baru menyimpan object key, jadi hanya key yang ditandatangani.
 */
async function resolveIdCard(orderStatus) {
  const plain = toPlain(orderStatus);

  if (!plain.idCard || /^https?:\/\//i.test(plain.idCard)) {
    return plain;
  }

  return { ...plain, idCard: await createPresignedDownload(plain.idCard) };
}

async function resolveOrderIdCards(order) {
  const plain = toPlain(order);

  return {
    ...plain,
    orderStatus: await Promise.all((plain.orderStatus || []).map(resolveIdCard))
  };
}

// Ketiga endpoint status hanya berbeda pada query, pesan suksesnya, dan
// syarat yang harus sudah terpenuhi sebelum transisi boleh dijalankan.
// `precondition` menerima subdokumen orderStatus saat ini dan mengembalikan
// { code, message } bila transisi harus ditolak, atau null bila boleh lanjut.
function statusUpdater(updateQuery, successMessage, logLabel, precondition) {
  return async (req, res) => {
    try {
      if (!req.user.isAdmin) {
        return fail(res, 403, 'Error PUT Order: Admin Privilege required');
      }

      // `id` adalah _id milik subdokumen orderStatus, bukan dokumen Order.
      if (precondition) {
        const order = await userQuery.findOneByOrderId(req.params.id);

        if (!order) {
          return fail(res, 404, 'Error PUT Order: Order status not found');
        }

        const violation = precondition(order.orderStatus[0]);

        if (violation) {
          return fail(res, violation.code, violation.message);
        }
      }

      const updatedOrder = await updateQuery(req.params.id);

      if (!updatedOrder) {
        return fail(res, 404, 'Error PUT Order: Order status not found');
      }

      return ok(res, 200, successMessage, { order: updatedOrder });
    } catch (err) {
      console.error(`Error updating ${logLabel} status:`, err);
      return fail(res, 400, `Error PUT Order: ${err.message}`);
    }
  };
}

exports.getOrders = async (req, res) => {
  try {
    if (req.user.isAdmin) {
      const orders = await userQuery.getAllOrders();
      return ok(res, 200, 'GET Orders success', {
        orders: await Promise.all(orders.map(resolveOrderIdCards))
      });
    }

    const order = await userQuery.findOrderByEmail(req.user.email);

    return ok(res, 200, 'GET Orders success', {
      orders: order ? await Promise.all(order.orderStatus.map(resolveIdCard)) : []
    });
  } catch (err) {
    console.error('Error GET Order: ', err);
    return fail(res, 400, 'Error GET Order: ' + err.message);
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const order = await userQuery.findOneByOrderId(req.params.id);

    if (!order) {
      return fail(res, 404, 'Error GET Order by ID: Order not found');
    }

    if (order.email != req.user.email && !req.user.isAdmin) {
      return fail(res, 403, 'Error GET Order by ID: Unauthorized');
    }

    return ok(res, 200, 'GET order by ID success', {
      order: await resolveIdCard(order.orderStatus[0])
    });
  } catch (err) {
    console.error('Error GET Order by ID: ', err);
    return fail(res, 400, 'Error GET Order by ID: ' + err.message);
  }
};

exports.postOrder = async (req, res) => {
  try {
    if (req.user.isAdmin) {
      return fail(res, 403, 'Error POST Order: Admin cannot make order');
    }

    const email = req.user.email;
    // `idCardKey` adalah object key hasil POST /uploads/presign.
    const { phone, startDate, endDate, motorId, idCardKey } = req.body;

    const missing = [];
    if (!email) missing.push('email');
    if (!phone) missing.push('phone');
    if (!startDate) missing.push('startDate');
    if (!endDate) missing.push('endDate');
    if (!idCardKey) missing.push('idCardKey');
    if (!motorId) missing.push('motorId');

    if (missing.length > 0) {
      return fail(
        res,
        400,
        `Error POST Order: Invalid Order Data (${missing.join(', ')})`
      );
    }

    const inventory = await userQuery.getInventoryById(motorId);

    if (!inventory) {
      return fail(res, 404, 'Error POST Order: motorId not found!');
    }

    if (inventory.available == 0) {
      return fail(
        res,
        409,
        'Error POST Order: no more available vehicle for requested motorId'
      );
    }

    await verifyUploadedObject(idCardKey);

    // Satu dokumen Order per email, tiap sewa jadi satu elemen orderStatus.
    const existingOrder = await userQuery.findOrderByEmail(email);

    const newOrderStatus = {
      phoneNumber: phone,
      // Disimpan sebagai object key, bukan URL publik: lihat resolveIdCard.
      idCard: idCardKey,
      orderDate: new Date(),
      paymentDate: null,
      paymentStatus: 'uncomplete',
      takenDate: startDate,
      takenStatus: 'untaken',
      takenAt: null,
      returnDate: endDate,
      returnStatus: 'unreturned',
      returnedAt: null,
      motorId: motorId
    };

    inventory.available = inventory.available - 1;
    await userQuery.updateInventory(motorId, inventory);

    let savedOrder;
    if (existingOrder) {
      existingOrder.orderStatus.push(newOrderStatus);
      savedOrder = await existingOrder.save();
    } else {
      savedOrder = await userQuery.createOrder(email, newOrderStatus);
    }

    const created = savedOrder.orderStatus.slice(-1)[0];
    const paymentQrUrl = `${req.protocol}://${req.get('host')}/payment/${created._id}/pay`;

    return ok(
      res,
      existingOrder ? 200 : 201,
      existingOrder ? 'Order status added successfully.' : 'Order created successfully.',
      { order: created, payment_qr_url: paymentQrUrl }
    );
  } catch (err) {
    console.error('Error POST Order:', err);
    const status = REJECTED_UPLOAD_ERRORS.includes(err.name) ? 422 : 400;
    return fail(res, status, 'Error POST Order: ' + err.message);
  }
};

exports.putPaidStatus = statusUpdater(
  userQuery.updatePaymentStatusByOrderStatusId,
  'Payment status updated to completed',
  'payment'
);

exports.putTakenStatus = statusUpdater(
  userQuery.updateTakenStatusByOrderStatusId,
  'Taken status updated to taken',
  'taken'
);

exports.putReturnedStatus = statusUpdater(
  userQuery.updateReturnStatusByOrderStatusId,
  'Return status updated to returned',
  'return',
  // Motor tidak bisa dikembalikan sebelum diambil. Frontend juga menonaktifkan
  // tombolnya, tapi endpoint ini yang menegakkan urutannya.
  (orderStatus) =>
    orderStatus.takenStatus === 'taken'
      ? null
      : {
          code: 409,
          message:
            'Error PUT Order: cannot mark returned while takenStatus is untaken'
        }
);
