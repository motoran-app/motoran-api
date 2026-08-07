const userQuery = require('../database/mongodb/query');
const uploadImage = require('../storage/s3');

exports.getInventories = async (req, res) => {
  try {
    const inventories = await userQuery.getAllInventories();

    if (!inventories || inventories.length === 0) {
      return res.status(404).json({
        status: 'success',
        message: 'No inventories found',
        data: {
          inventories: []
        }
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'GET inventories success',
      data: {
        inventories: inventories
      }
    });
  } catch (err) {
    console.error('Error GET Inventory:', err);
    res.status(400).json({
      status: 'error',
      message: 'Error GET Inventory: ' + err.message,
      data: {}
    });
  }
};

exports.postInventory = async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error POST Inventory: Admin Privilege required',
        data: {}
      });
    }

    const { name, type, fuel, transmission, capacity, price, total, available } =
      req.body;

    const isValidInventory =
      name &&
      name != null &&
      ['Skuter', 'Sport'].includes(type) &&
      req.file &&
      fuel &&
      fuel > 0 &&
      ['Matic', 'Manual'].includes(transmission) &&
      capacity &&
      capacity > 0 &&
      price &&
      price > 0 &&
      total &&
      available;

    if (!isValidInventory) {
      return res.status(400).json({
        status: 'error',
        message: 'Error POST Inventory: Invalid Inventory Data',
        data: {}
      });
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

    res.status(201).json({
      status: 'success',
      message: 'Inventory created successfully.',
      data: {
        inventories: savedInventory
      }
    });
  } catch (err) {
    console.error('Error POST Inventory:', err);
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

exports.putInventory = async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'Error PUT Inventory: Admin Privilege required',
        data: {}
      });
    }

    const { id } = req.params;
    const savedInventory = await userQuery.updateInventory(id, req.body);

    res.status(200).json({
      status: 'success',
      message: 'Inventory updated successfully.',
      data: {
        inventories: savedInventory
      }
    });
  } catch (err) {
    console.error('Error PUT Inventory:', err);
    res.status(400).json({
      status: 'error',
      message: 'Error PUT Inventory: ' + err.message,
      data: {}
    });
  }
};
