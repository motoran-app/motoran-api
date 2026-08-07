// Semua endpoint memakai amplop { status, message, data } yang sama.
// `status` selalu mengikuti kode HTTP: 2xx -> success, selain itu -> error.

function ok(res, httpStatus, message, data = {}) {
  return res.status(httpStatus).json({ status: 'success', message, data });
}

function fail(res, httpStatus, message, data = {}) {
  return res.status(httpStatus).json({ status: 'error', message, data });
}

module.exports = { ok, fail };
