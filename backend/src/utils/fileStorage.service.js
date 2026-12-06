const fs = require('fs');
const path = require('path');
const db = require('../config/db');

let tableEnsured = false;

const ensureFilesTable = async () => {
  if (tableEnsured) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS archivos_subidos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      carpeta VARCHAR(50) NOT NULL,
      filename VARCHAR(255) NOT NULL UNIQUE,
      mimetype VARCHAR(100) NOT NULL,
      tamano INT NOT NULL DEFAULT 0,
      datos LONGBLOB NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_archivos_carpeta_file (carpeta, filename)
    ) ENGINE=InnoDB
  `);
  tableEnsured = true;
};

const inferMimeType = (filename) => {
  const ext = path.extname(filename || '').toLowerCase();
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    case '.pdf':
      return 'application/pdf';
    case '.doc':
      return 'application/msword';
    case '.docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    default:
      return 'application/octet-stream';
  }
};

/**
 * Guarda un archivo subido de forma persistente en MySQL para sobrevivir redeploys en Railway
 */
const saveUploadedFileToDb = async ({ carpeta, filename, mimetype, filePath }) => {
  try {
    await ensureFilesTable();
    if (!filePath || !fs.existsSync(filePath)) return false;

    const buffer = fs.readFileSync(filePath);
    const mime = mimetype || inferMimeType(filename);

    await db.query(
      `INSERT INTO archivos_subidos (carpeta, filename, mimetype, tamano, datos)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE mimetype = VALUES(mimetype), tamano = VALUES(tamano), datos = VALUES(datos)`,
      [carpeta, filename, mime, buffer.length, buffer]
    );
    return true;
  } catch (err) {
    console.warn('[FileStorage Save Warning]:', err.message);
    return false;
  }
};

/**
 * Recupera un archivo desde MySQL si no existe en el sistema de archivos local
 */
const getUploadedFileFromDb = async (carpeta, filename) => {
  try {
    await ensureFilesTable();
    const [rows] = await db.query(
      `SELECT mimetype, datos FROM archivos_subidos WHERE carpeta = ? AND filename = ? LIMIT 1`,
      [carpeta, filename]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  } catch (err) {
    console.warn('[FileStorage Fetch Warning]:', err.message);
    return null;
  }
};

/**
 * Sincroniza archivos locales existentes hacia MySQL y normaliza URLs antiguas con http://
 */
const syncExistingUploadsAndUrls = async () => {
  try {
    await ensureFilesTable();

    // 1. Migrar URLs antiguas con http://opalo-pos-production... o http://localhost... a rutas relativas /uploads/...
    await db.query(`
      UPDATE productos
      SET imagen_url = CONCAT('/uploads/', SUBSTRING_INDEX(imagen_url, '/uploads/', -1))
      WHERE imagen_url LIKE '%/uploads/%'
        AND imagen_url NOT LIKE '/uploads/%'
    `);
    await db.query(`
      UPDATE variantes_producto
      SET imagen_url = CONCAT('/uploads/', SUBSTRING_INDEX(imagen_url, '/uploads/', -1))
      WHERE imagen_url LIKE '%/uploads/%'
        AND imagen_url NOT LIKE '/uploads/%'
    `);
    await db.query(`
      UPDATE configuracion_empresa
      SET logo_url = CONCAT('/uploads/', SUBSTRING_INDEX(logo_url, '/uploads/', -1))
      WHERE logo_url LIKE '%/uploads/%'
        AND logo_url NOT LIKE '/uploads/%'
    `);

    // 2. Respaldar archivos presentes en disco hacia MySQL
    const baseUploadsDir = path.join(__dirname, '../../public/uploads');
    const folders = ['products', 'logo', 'cvs'];
    for (const folder of folders) {
      const folderPath = path.join(baseUploadsDir, folder);
      if (!fs.existsSync(folderPath)) continue;
      const entries = fs.readdirSync(folderPath);
      for (const file of entries) {
        if (file === '.gitkeep') continue;
        const fullPath = path.join(folderPath, file);
        const stat = fs.statSync(fullPath);
        if (!stat.isFile()) continue;

        const [existing] = await db.query(
          'SELECT id FROM archivos_subidos WHERE carpeta = ? AND filename = ? LIMIT 1',
          [folder, file]
        );
        if (!existing || existing.length === 0) {
          await saveUploadedFileToDb({
            carpeta: folder,
            filename: file,
            mimetype: inferMimeType(file),
            filePath: fullPath
          });
        }
      }
    }
  } catch (err) {
    console.warn('[FileStorage Sync Warning]:', err.message);
  }
};

module.exports = {
  ensureFilesTable,
  saveUploadedFileToDb,
  getUploadedFileFromDb,
  syncExistingUploadsAndUrls
};
