// src/controllers/base64Controller.ts
import fs from 'fs';
import path from 'path';
import { v4 as uuid } from 'uuid';

export const convertBase64ToJpg = async (base64Image: string) => {
  try {
    // Ensure base64 string is provided
    if (!base64Image) {
      throw new Error('Base64 image is required');
    }

    // Extract base64 data and determine file name
    const base64Data = base64Image.replace(/^data:image\/jpeg;base64,/, '');
    const fileName = `aadharphoto${uuid()}${Date.now()}.jpeg`;
    const filePath: any = path.join(__dirname, '../Auploads', fileName);

    // Ensure uploads directory exists
    const uploadsDir = path.join(__dirname, '../Auploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true }); // Ensure directory is created recursively
    }

    // Convert base64 string to binary buffer and write to file
    await fs.promises.writeFile(filePath, base64Data, 'base64');
    //console.log('File saved successfully at:', filePath);
    return filePath;
  } catch (error) {
    console.error('Error processing base64 image:', error);
  }
};
export const deleteFiles = (filePaths: string[]): void => {
  filePaths.forEach((filePath) => {
    try {
      fs.unlinkSync(filePath);
      //console.log(`File ${filePath} successfully deleted`);
    } catch (err) {
      console.error(`Error deleting file ${filePath}:`, err);
    }
  });
};
