const express = require('express');
const verifyToken = require('../middlewares/jwt');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/register', authController.postRegister);
router.post('/login', authController.postLogin);
router.get('/login/verify', verifyToken, authController.getVerify);
router.get('/profile', verifyToken, authController.getProfile);
router.put('/password', verifyToken, authController.putPassword);

module.exports = router;
