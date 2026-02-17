
const  S3_BUCKET_ENDPOINT=''
const  S3_BUCKET_ACCESS_KEY=''
const  S3_BUCKET_SECRET_KEY=''
const  S3_BUCKET_REGION=''
const  S3_BUCKET_NAME=''


const REQUIRED_CONFIG = [
  'S3_BUCKET_ENDPOINT',
  'S3_BUCKET_ACCESS_KEY',
  'S3_BUCKET_SECRET_KEY',
  'S3_BUCKET_REGION',
  'S3_BUCKET_NAME',
];

REQUIRED_CONFIG.forEach(key => {
  if (!process.env[key]) {
    console.error('[Error] Missing S3 bucket Config:', key);
    return process.exit(1);
  }
});

const S3_CONFIG = {
  S3_BUCKET_ENDPOINT,
  S3_BUCKET_ACCESS_KEY,
  S3_BUCKET_SECRET_KEY,
  S3_BUCKET_REGION,
  S3_BUCKET_NAME,
};

export default S3_CONFIG;
