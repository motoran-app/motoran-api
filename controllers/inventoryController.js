const userQuery = require('../database/mongodb/query');
const uploadImage = require('../storage/s3');
const { ok, fail } = require('../utils/response');

function uploadErrorStatus(err) {
  return ['MimeTypeNotAllowed', 'ExtensionNotAllowed'].includes(err.name) ? 422 : 400;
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

    const { name, type, fuel, transmission, capacity, price, total, available } =
      req.body;

    const isValidInventory =
      name &&
      ['Skuter', 'Sport'].includes(type) &&
      req.file &&
      fuel > 0 &&
      ['Matic', 'Manual'].includes(transmission) &&
      capacity > 0 &&
      price > 0 &&
      total &&
      available;

    if (!isValidInventory) {
      return fail(res, 400, 'Error POST Inventory: Invalid Inventory Data');
    }

    const image = await uploadImage(req.file);

    const savedInventory = await userQuery.createInventory({
      name,
      type,
      image,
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
