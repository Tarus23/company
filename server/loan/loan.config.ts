const {BULK_SMS_URL, BULK_SMS_USER , BULK_SMS_PASSWORD , BULK_SMS_SENDER_ID , BULK_SMS_CHANNEL,WHATSAPP_URL,TYPE , WHATSAPP_TOKEN } = process.env


const REQUIRED_CONFIG = ['BULK_SMS_URL','BULK_SMS_USER','BULK_SMS_PASSWORD','BULK_SMS_SENDER_ID','BULK_SMS_CHANNEL','TYPE','WHATSAPP_URL']; 


// REQUIRED_CONFIG.forEach(key => {
//     if (!process.env[key]) {
//       console.error('[Error] Missing Venera Config:', key);
//       return process.exit(1);  
//     }
//   });



  const BULK_SMS_CONFIG = {
     BULK_SMS_URL,
     BULK_SMS_USER,
     BULK_SMS_PASSWORD,
     BULK_SMS_SENDER_ID,
     BULK_SMS_CHANNEL,
     WHATSAPP_URL,
     WHATSAPP_TOKEN,
     TYPE
  }
 
  export default BULK_SMS_CONFIG;  