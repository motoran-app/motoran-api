const multer = require('multer');

// Files land on local disk first, then storage/s3.js forwards them to R2.
module.exports = multer({ dest: 'uploads/' });
