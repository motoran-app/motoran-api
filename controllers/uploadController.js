const { createPresignedUpload } = require('../storage/r2');
const { ok, fail } = require('../utils/response');

const REJECTED_UPLOAD_ERRORS = [
  'MimeTypeNotAllowed',
  'ExtensionNotAllowed',
  'FolderNotAllowed'
];

exports.postPresign = async (req, res) => {
  try {
    const { folder, contentType, filename } = req.body;

    // Hanya admin yang boleh menaruh berkas di folder inventaris publik.
    if (folder === 'inventories' && !req.user.isAdmin) {
      return fail(res, 403, 'Error POST Presign: Admin Privilege required');
    }

    const presigned = await createPresignedUpload({ folder, contentType, filename });

    return ok(res, 201, 'Upload URL generated successfully', presigned);
  } catch (err) {
    console.error('Error POST Presign:', err);
    const status = REJECTED_UPLOAD_ERRORS.includes(err.name) ? 422 : 400;
    return fail(res, status, 'Error POST Presign: ' + err.message);
  }
};
