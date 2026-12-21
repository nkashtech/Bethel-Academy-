const crypto = require('crypto');
const path = require('path');
const { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { HttpError } = require('../api/middleware/validation');

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB per file (stays safely under Vercel's 4.5 MB body limit)

const ALLOWED_TYPES = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

let client;
function getClient() {
  if (client) return client;
  const endpoint = process.env.AWS_ENDPOINT;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint || !accessKeyId || !secretAccessKey || !process.env.AWS_BUCKET) {
    throw new HttpError(503, 'Document storage is not configured yet. Please contact admissions.');
  }
  client = new S3Client({
    region: process.env.AWS_DEFAULT_REGION || 'auto',
    endpoint,
    forcePathStyle: process.env.AWS_USE_PATH_STYLE_ENDPOINT === 'true',
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

// Basic magic-byte verification so renamed executables/HTML cannot masquerade as PDF/images.
function verifyMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  if (mimeType === 'application/pdf') return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  if (mimeType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  if (mimeType === 'image/webp') {
    return buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

function sanitizeFilename(name) {
  const base = path.basename(String(name || 'document')).replace(/[^\w.\-() ]+/g, '_').trim();
  return (base || 'document').slice(0, 180);
}

// HMAC token binds an uploaded R2 object key + metadata to this server so clients cannot attach forged keys.
function tokenSecret() {
  return process.env.ADMIN_API_KEY || process.env.AWS_SECRET_ACCESS_KEY || 'bhga-local-upload-secret';
}

function signUploadToken({ docType, storageKey, originalName, mimeType, sizeBytes }) {
  const payload = JSON.stringify({ docType, storageKey, originalName, mimeType, sizeBytes });
  return crypto.createHmac('sha256', tokenSecret()).update(payload).digest('hex');
}

function verifyUploadToken(doc) {
  if (!doc || typeof doc !== 'object') return false;
  const expected = signUploadToken({
    docType: doc.docType,
    storageKey: doc.storageKey,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
  });
  const a = Buffer.from(String(doc.token || ''));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function uploadDocument({ buffer, mimeType, originalName, docType }) {
  const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
  const ext = ALLOWED_TYPES[normalizedMime];
  if (!ext) {
    throw new HttpError(400, 'Unsupported file format. Please upload a PDF, JPG, PNG, or WebP file.');
  }
  if (!buffer || buffer.length === 0) {
    throw new HttpError(400, 'The uploaded file appears to be empty.');
  }
  if (buffer.length > MAX_FILE_BYTES) {
    throw new HttpError(400, 'File is too large. Each supporting document must be 4 MB or smaller.');
  }
  if (!verifyMagicBytes(buffer, normalizedMime)) {
    throw new HttpError(400, 'The file content does not match its declared file type. Please upload a valid PDF, JPG, PNG, or WebP file.');
  }

  const safeName = sanitizeFilename(originalName);
  const year = new Date().getUTCFullYear();
  const uuid = crypto.randomUUID();
  const storageKey = `bhga-applications/${year}/${uuid}/${docType}.${ext}`;

  await getClient().send(
    new PutObjectCommand({
      Bucket: process.env.AWS_BUCKET,
      Key: storageKey,
      Body: buffer,
      ContentType: normalizedMime,
      ContentDisposition: `inline; filename="${safeName.replace(/"/g, '')}"`,
      Metadata: { doctype: docType },
    }),
  );

  const meta = {
    docType,
    storageKey,
    originalName: safeName,
    mimeType: normalizedMime,
    sizeBytes: buffer.length,
  };
  return { ...meta, token: signUploadToken(meta) };
}

// Stores a file at a key chosen by the caller (used to bring in documents from the earlier form).
async function putObject({ storageKey, buffer, mimeType, originalName }) {
  await getClient().send(new PutObjectCommand({
    Bucket: process.env.AWS_BUCKET,
    Key: storageKey,
    Body: buffer,
    ContentType: mimeType,
    ContentDisposition: `inline; filename="${sanitizeFilename(originalName).replace(/"/g, '')}"`,
  }));
}

async function getSignedDownloadUrl(storageKey, originalName = 'document', expiresIn = 300, { download = false } = {}) {
  const safeName = sanitizeFilename(originalName).replace(/"/g, '');
  const disposition = download ? 'attachment' : 'inline';
  const command = new GetObjectCommand({
    Bucket: process.env.AWS_BUCKET,
    Key: storageKey,
    ResponseContentDisposition: `${disposition}; filename="${safeName}"`,
  });
  return getSignedUrl(getClient(), command, { expiresIn });
}

// Edubridge files (homework, study packs, past papers): the same checks as application documents, kept under edubridge/.
async function uploadFile({ buffer, mimeType, originalName, folder }) {
  const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
  const ext = ALLOWED_TYPES[normalizedMime];
  if (!ext) throw new HttpError(400, 'Please upload a PDF, JPG, PNG or WebP file.');
  if (!buffer || buffer.length === 0) throw new HttpError(400, 'The uploaded file appears to be empty.');
  if (buffer.length > MAX_FILE_BYTES) throw new HttpError(400, 'Files must be 4 MB or smaller. Scan in black and white, or save the PDF smaller.');
  if (!verifyMagicBytes(buffer, normalizedMime)) throw new HttpError(400, 'The file content does not match its type. Please upload a valid PDF, JPG, PNG or WebP file.');
  const safeName = sanitizeFilename(originalName);
  const storageKey = `edubridge/${folder}/${new Date().getUTCFullYear()}/${crypto.randomUUID()}.${ext}`;
  await getClient().send(new PutObjectCommand({
    Bucket: process.env.AWS_BUCKET, Key: storageKey, Body: buffer, ContentType: normalizedMime,
    ContentDisposition: `inline; filename="${safeName.replace(/"/g, '')}"`,
  }));
  const meta = { docType: folder, storageKey, originalName: safeName, mimeType: normalizedMime, sizeBytes: buffer.length };
  return { ...meta, token: signUploadToken(meta) };
}

// Class recordings are too big to pass through the API: the browser sends them straight to R2 with a signed address.
// The bucket needs a CORS rule allowing PUT from the website (see README).
const MEDIA_TYPES = { 'video/webm': 'webm', 'video/mp4': 'mp4', 'audio/webm': 'weba', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' };
const MAX_MEDIA_BYTES = 2 * 1024 * 1024 * 1024;
async function presignMediaUpload({ fileName, mimeType, sizeBytes }) {
  const type = String(mimeType || '').split(';')[0].trim().toLowerCase();
  const ext = MEDIA_TYPES[type];
  if (!ext) throw new HttpError(400, 'Recordings can be WebM, MP4, MP3, M4A or OGG files.');
  const size = Number(sizeBytes);
  if (!Number.isInteger(size) || size <= 0) throw new HttpError(400, 'The recording appears to be empty.');
  if (size > MAX_MEDIA_BYTES) throw new HttpError(400, 'Recordings must be 2 GB or smaller.');
  const safeName = sanitizeFilename(fileName);
  const storageKey = `edubridge/recordings/${new Date().getUTCFullYear()}/${crypto.randomUUID()}.${ext}`;
  const uploadUrl = await getSignedUrl(getClient(), new PutObjectCommand({ Bucket: process.env.AWS_BUCKET, Key: storageKey, ContentType: type }), { expiresIn: 3600 });
  const meta = { docType: 'recordings', storageKey, originalName: safeName, mimeType: type, sizeBytes: size };
  return { uploadUrl, file: { ...meta, token: signUploadToken(meta) } };
}

// Edubridge PDFs and pictures over 4 MB (a scanned question paper, say) can't pass through the API on Vercel: the
// browser sends them straight to R2 (the bucket's CORS rule, see README), then confirmFileUpload checks what arrived.
const MAX_DIRECT_BYTES = 20 * 1024 * 1024;
async function presignFileUpload({ fileName, mimeType, sizeBytes, folder }) {
  const type = String(mimeType || '').toLowerCase() === 'image/jpg' ? 'image/jpeg' : String(mimeType || '').toLowerCase();
  const ext = ALLOWED_TYPES[type];
  if (!ext) throw new HttpError(400, 'Please upload a PDF, JPG, PNG or WebP file.');
  const size = Number(sizeBytes);
  if (!Number.isInteger(size) || size <= 0) throw new HttpError(400, 'The file appears to be empty.');
  if (size > MAX_DIRECT_BYTES) throw new HttpError(400, 'Files must be 20 MB or smaller. Scan in black and white, or save the PDF smaller.');
  const storageKey = `edubridge/${folder}/${new Date().getUTCFullYear()}/${crypto.randomUUID()}.${ext}`;
  const uploadUrl = await getSignedUrl(getClient(), new PutObjectCommand({ Bucket: process.env.AWS_BUCKET, Key: storageKey, ContentType: type }), { expiresIn: 3600 });
  // Signed as "pending": it becomes an attachable file only once confirmFileUpload has checked it.
  const meta = { docType: `pending:${folder}`, storageKey, originalName: sanitizeFilename(fileName), mimeType: type, sizeBytes: size };
  return { uploadUrl, file: { ...meta, token: signUploadToken(meta) } };
}

async function confirmFileUpload(file) {
  if (!verifyUploadToken(file) || !String(file.docType).startsWith('pending:')) throw new HttpError(400, 'That upload could not be checked. Please upload the file again.');
  const folder = file.docType.slice('pending:'.length);
  const bucket = process.env.AWS_BUCKET;
  let head;
  try {
    head = await getClient().send(new HeadObjectCommand({ Bucket: bucket, Key: file.storageKey }));
  } catch {
    throw new HttpError(400, 'The file did not reach storage. Please upload it again.');
  }
  const size = Number(head.ContentLength);
  let first = Buffer.alloc(0);
  if (size > 0 && size <= MAX_DIRECT_BYTES) {
    const got = await getClient().send(new GetObjectCommand({ Bucket: bucket, Key: file.storageKey, Range: 'bytes=0-15' }));
    first = Buffer.from(await got.Body.transformToByteArray());
  }
  if (!size || size > MAX_DIRECT_BYTES || !verifyMagicBytes(first, file.mimeType)) {
    await deleteDocument(file.storageKey).catch(() => {});
    throw new HttpError(400, size > MAX_DIRECT_BYTES ? 'Files must be 20 MB or smaller.' : 'The file content does not match its type. Please upload a valid PDF, JPG, PNG or WebP file.');
  }
  const meta = { docType: folder, storageKey: file.storageKey, originalName: file.originalName, mimeType: file.mimeType, sizeBytes: size };
  return { ...meta, token: signUploadToken(meta) };
}

async function deleteDocument(storageKey) {
  await getClient().send(
    new DeleteObjectCommand({
      Bucket: process.env.AWS_BUCKET,
      Key: storageKey,
    }),
  );
}

module.exports = {
  MAX_FILE_BYTES,
  ALLOWED_TYPES,
  uploadDocument,
  uploadFile,
  presignMediaUpload,
  presignFileUpload,
  confirmFileUpload,
  MAX_DIRECT_BYTES,
  putObject,
  sanitizeFilename,
  verifyUploadToken,
  getSignedDownloadUrl,
  deleteDocument,
};
