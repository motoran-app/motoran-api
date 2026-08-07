const express = require('express');
const verifyToken = require('../middlewares/jwt');
const inventoryController = require('../controllers/inventoryController');

const router = express.Router();

router.get('/', inventoryController.getInventories);
router.post('/', verifyToken, inventoryController.postInventory);
router.put('/:id', verifyToken, inventoryController.putInventory);

module.exports = router;
