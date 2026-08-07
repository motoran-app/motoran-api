const userQuery = require('../database/mongodb/query');
const { verifyUploadedObject, publicUrlFor } = require('../storage/r2');
const { ok, fail } = require('../utils/response');

const REJECTED_UPLOAD_ERRORS = [
  'MimeTypeNotAllowed',
  'ExtensionNotAllowed',
  'ObjectNotFound',
  'ObjectTooLarge'
];

function uploadErrorStatus(err) {
  return REJECTED_UPLOAD_ERRORS.includes(err.name) ? 422 : 400;
}

exports.getInventories = async (req, res) => {
  try {
    const inventories = await userQuery.getAllInventories();

    return ok(res, 200, 'GET inventories success', { inventories });
  } catch (err) {
    console.error('Error GET Inventory:', err);
    return fail(res, 400, 'Error GET Inventory: ' + err.message);
  }
};

exports.postInventory = async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return fail(res, 403, 'Error POST Inventory: Admin Privilege required');
    }

    // `image` adalah object key hasil POST /uploads/presign.
    const {
      name,
      type,
      image,
      fuel,
      transmission,
      capacity,
      price,
      total,
      available
    } = req.body;

    const isValidInventory =
      name &&
      ['Skuter', 'Sport'].includes(type) &&
      image &&
      fuel > 0 &&
      ['Matic', 'Manual'].includes(transmission) &&
      capacity > 0 &&
      price > 0 &&
      total &&
      available;

    if (!isValidInventory) {
      return fail(res, 400, 'Error POST Inventory: Invalid Inventory Data');
    }

    await verifyUploadedObject(image);

    const savedInventory = await userQuery.createInventory({
      name,
      type,
      image: publicUrlFor(image),
      fuel,
      transmission,
      capacity,
      price,
      total,
      available
    });

    return ok(res, 201, 'Inventory created successfully.', {
      inventories: savedInventory
    });
  } catch (err) {
    console.error('Error POST Inventory:', err);
    return fail(res, uploadErrorStatus(err), 'Error POST Inventory: ' + err.message);
  }
};

exports.putInventory = async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return fail(res, 403, 'Error PUT Inventory: Admin Privilege required');
    }

    const savedInventory = await userQuery.updateInventory(req.params.id, req.body);

    if (!savedInventory) {
      return fail(res, 404, 'Error PUT Inventory: Inventory not found');
    }

    return ok(res, 200, 'Inventory updated successfully.', {
      inventories: savedInventory
    });
  } catch (err) {
    console.error('Error PUT Inventory:', err);
    return fail(res, 400, 'Error PUT Inventory: ' + err.message);
  }
};
