import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuid } from 'uuid';

// Directory to store uploaded Excel files
const EXCEL_UPLOAD_DIR = path.join(__dirname, '../uploads/excel');

// Ensure the directory exists
const ensureDirectoryExists = (dir: string) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

ensureDirectoryExists(EXCEL_UPLOAD_DIR);

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, EXCEL_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const fileName = `excel_${uuid()}_${Date.now()}${ext}`;
    cb(null, fileName);
  },
});

// Multer file filter to allow only Excel files
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'application/vnd.ms-excel', // .xls
  ];
  if (allowedTypes.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Only Excel files are allowed'));
};

// Export multer instance
const uploadExcel = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // optional: max 10MB
});

export default uploadExcel;
