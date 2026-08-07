const express = require('express');
const verifyToken = require('../middlewares/jwt');
const upload = require('../middlewares/upload');
const inventoryController = require('../controllers/inventoryController');

const router = express.Router();

router.get('/', inventoryController.getInventories);
router.post('/', verifyToken, upload.single('image'), inventoryController.postInventory);
router.put('/:id', verifyToken, inventoryController.putInventory);

module.exports = router;
