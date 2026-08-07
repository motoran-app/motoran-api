const express = require('express');
const verifyToken = require('../middlewares/jwt');
const uploadController = require('../controllers/uploadController');

const router = express.Router();

router.post('/presign', verifyToken, uploadController.postPresign);

module.exports = router;
