import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuid } from 'uuid';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../uploads');

    // Ensure the upload directory exists
    _ensureDirectoryExists(uploadPath);

    cb(null, uploadPath); // Directory to save uploaded files
  },
  filename: (req, file, cb) => {
    const fileExtension = path.extname(file.originalname);
    const fileName = `selfie${uuid()}${Date.now()}${fileExtension}`;
    cb(null, fileName); // Filename for the uploaded file
  },
});

const _ensureDirectoryExists = (dir: string) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true }); // Create the directory and any necessary parent directories
  }
};

// Create multer instance with storage configuration
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    // Check file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true); // Accept the file
    } else {
      //console.log('Only image files are allowed');
    }
  },
});

export default upload;
