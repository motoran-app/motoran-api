const express = require('express');
const verifyToken = require('../middlewares/jwt');
const upload = require('../middlewares/upload');
const orderController = require('../controllers/orderController');

const router = express.Router();

router.use(verifyToken);

router.get('/', orderController.getOrders);
router.get('/:id', orderController.getOrderById);
router.post('/', upload.single('ktpImage'), orderController.postOrder);
router.put('/:id/paidstatus', orderController.putPaidStatus);
router.put('/:id/takenstatus', orderController.putTakenStatus);
router.put('/:id/returnedstatus', orderController.putReturnedStatus);

module.exports = router;
