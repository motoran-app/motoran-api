const express = require('express');
const verifyToken = require('../middlewares/jwt');
const paymentController = require('../controllers/paymentController');

const router = express.Router();

router.use(verifyToken);

router.get('/:id/barcode', paymentController.getBarcode);
router.put('/:id/pay', paymentController.putPay);

module.exports = router;
