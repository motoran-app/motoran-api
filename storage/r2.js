const { randomUUID } = require('crypto');
const path = require('path');
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg'];
const ALLOWED_FOLDERS = ['inventories', 'idcards'];
const UPLOAD_URL_TTL_SECONDS = 300;
const DOWNLOAD_URL_TTL_SECONDS = 300;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const BUCKET = process.env.R2_BUCKET;

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY,
    secretAccessKey: process.env.R2_SECRET_KEY
  }
});

function uploadError(name, message) {
  const err = new Error(message);
  err.name = name;
  return err;
}

function assertAllowedImage(contentType, filename) {
  if (String(contentType).split('/')[0] !== 'image') {
    throw uploadError('MimeTypeNotAllowed', `Mimetype ${contentType} is not allowed`);
  }

  const extension = path.extname(filename || '').toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    throw uploadError('ExtensionNotAllowed', `Extension ${extension} is not allowed`);
  }

  return extension;
}

/**
 * Membuat URL PUT bertanda tangan supaya browser mengunggah langsung ke R2.
 * Kunci objek diacak: memakai nama file asli membuat dua user yang sama-sama
 * mengunggah "ktp.jpg" saling menimpa.
 */
async function createPresignedUpload({ folder, contentType, filename }) {
  if (!ALLOWED_FOLDERS.includes(folder)) {
    throw uploadError('FolderNotAllowed', `Folder ${folder} is not allowed`);
  }

  const extension = assertAllowedImage(contentType, filename);
  const key = `${folder}/${randomUUID()}${extension}`;

  const uploadUrl = await getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }),
    {
      expiresIn: UPLOAD_URL_TTL_SECONDS,
      // Tanpa ini content-type tidak ikut ditandatangani, sehingga klien bebas
      // mengunggah tipe apa pun memakai URL yang diminta sebagai gambar.
      signableHeaders: new Set(['content-type'])
    }
  );

  return { uploadUrl, key, expiresIn: UPLOAD_URL_TTL_SECONDS };
}

/**
 * Presigned PUT tidak bisa memaksa batas ukuran, jadi objek diperiksa setelah
 * klien selesai mengunggah dan dibuang kalau melanggar.
 */
async function verifyUploadedObject(key) {
  let head;

  try {
    head = await client.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
  } catch {
    throw uploadError('ObjectNotFound', `Object ${key} has not been uploaded`);
  }

  const isImage = String(head.ContentType).split('/')[0] === 'image';
  const isTooLarge = head.ContentLength > MAX_UPLOAD_BYTES;

  if (!isImage || isTooLarge) {
    await client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));

    throw isTooLarge
      ? uploadError('ObjectTooLarge', `Object exceeds ${MAX_UPLOAD_BYTES} bytes`)
      : uploadError('MimeTypeNotAllowed', `Mimetype ${head.ContentType} is not allowed`);
  }

  return head;
}

/** URL GET berumur pendek, dipakai untuk berkas yang tidak boleh publik. */
function createPresignedDownload(key, expiresIn = DOWNLOAD_URL_TTL_SECONDS) {
  return getSignedUrl(client, new GetObjectCommand({ Bucket: BUCKET, Key: key }), {
    expiresIn
  });
}

function publicUrlFor(key) {
  return `${String(process.env.R2_PUBLIC_URL).replace(/\/$/, '')}/${key}`;
}

module.exports = {
  ALLOWED_FOLDERS,
  MAX_UPLOAD_BYTES,
  createPresignedUpload,
  verifyUploadedObject,
  createPresignedDownload,
  publicUrlFor
};
