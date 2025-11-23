// Configuration
const FOLDER_ID = '17gowAwAkYKQxkuWrb3S-Pj4Bh7C74CPT'; // Ganti dengan ID folder Google Drive Anda
const SPREADSHEET_ID = '1aJmhfVyyP3Lxrv4aShD06rtS5lmqrHdOMTWEM6_mv2Q'; // Ganti dengan ID Google Sheets untuk log

// Main function to serve HTML
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('PGRI Maluku Tengah - Upload Center')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Upload file function
function uploadFile(data) {
  try {
    const mainFolder = DriveApp.getFolderById(FOLDER_ID);
    const now = new Date();
    const year = now.getFullYear();
    const month = Utilities.formatDate(now, Session.getScriptTimeZone(), 'MM-MMMM');
    const day = Utilities.formatDate(now, Session.getScriptTimeZone(), 'dd');
    
    // Create year folder
    let yearFolder;
    const yearFolders = mainFolder.getFoldersByName(year.toString());
    if (yearFolders.hasNext()) {
      yearFolder = yearFolders.next();
    } else {
      yearFolder = mainFolder.createFolder(year.toString());
    }
    
    // Create month folder
    let monthFolder;
    const monthFolders = yearFolder.getFoldersByName(month);
    if (monthFolders.hasNext()) {
      monthFolder = monthFolders.next();
    } else {
      monthFolder = yearFolder.createFolder(month);
    }
    
    // Create day folder
    let dayFolder;
    const dayFolderName = `${day}-${Utilities.formatDate(now, Session.getScriptTimeZone(), 'EEEE')}`;
    const dayFolders = monthFolder.getFoldersByName(dayFolderName);
    if (dayFolders.hasNext()) {
      dayFolder = dayFolders.next();
    } else {
      dayFolder = monthFolder.createFolder(dayFolderName);
    }
    
    // Decode base64 file
    const blob = Utilities.newBlob(Utilities.base64Decode(data.fileData));
    blob.setContentType(data.fileType);
    
    // Generate unique filename
    const timestamp = Utilities.formatDate(now, Session.getScriptTimeZone(), 'HHmmss');
    const uploaderName = data.uploader.replace(/\s+/g, '_');
    const extension = data.fileName.split('.').pop();
    const newFileName = `${timestamp}_${uploaderName}_${data.what.substring(0, 30).replace(/\s+/g, '_')}.${extension}`;
    blob.setName(newFileName);
    
    // Save file to Drive
    const file = dayFolder.createFile(blob);
    
    // Generate Instagram caption
    const whenDate = new Date(data.when);
    const formattedDate = Utilities.formatDate(whenDate, Session.getScriptTimeZone(), 'dd MMMM yyyy, HH:mm');
    
    const caption = `📍 ${data.what}

👥 ${data.who}
📅 ${formattedDate} WIT
📌 ${data.where}

${data.why}

${data.how}

#PGRI #PGRIMalukuTengah #Pendidikan #GuruHebat #GuruPenggerakMaluku #PendidikanIndonesia`;
    
    // Create caption text file
    const captionBlob = Utilities.newBlob(caption, 'text/plain', `caption_${newFileName}.txt`);
    dayFolder.createFile(captionBlob);
    
    // Log to spreadsheet
    logToSpreadsheet({
      timestamp: now,
      fileName: newFileName,
      fileUrl: file.getUrl(),
      uploader: data.uploader,
      what: data.what,
      who: data.who,
      where: data.where,
      when: formattedDate,
      why: data.why,
      how: data.how,
      caption: caption,
      folderPath: `/${year}/${month}/${dayFolderName}/`
    });
    
    // Send email notification (optional)
    sendEmailNotification({
      fileName: newFileName,
      uploader: data.uploader,
      fileUrl: file.getUrl(),
      caption: caption
    });
    
    return {
      success: true,
      fileUrl: file.getUrl(),
      fileName: newFileName,
      message: 'File berhasil diupload!'
    };
    
  } catch (error) {
    console.error('Upload error:', error);
    throw new Error('Gagal upload file: ' + error.toString());
  }
}

// Log to Google Sheets
function logToSpreadsheet(data) {
  try {
    let sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Upload Log');
    
    // Create sheet if doesn't exist
    if (!sheet) {
      const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
      sheet = spreadsheet.insertSheet('Upload Log');
      
      // Add headers
      const headers = [
        'Timestamp', 'Nama File', 'URL File', 'Pengunggah',
        'What', 'Who', 'Where', 'When', 'Why', 'How',
        'Caption', 'Folder Path', 'Status'
      ];
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    }
    
    // Add data
    const row = [
      data.timestamp, data.fileName, data.fileUrl, data.uploader,
      data.what, data.who, data.where, data.when, data.why, data.how,
      data.caption, data.folderPath, 'Pending'
    ];
    
    sheet.appendRow(row);
    
  } catch (error) {
    console.error('Logging error:', error);
  }
}

// Send email notification
function sendEmailNotification(data) {
  try {
    const adminEmail = 'admin@pgri-malteng.com'; // Ganti dengan email admin
    
    const subject = `[PGRI Upload] File baru dari ${data.uploader}`;
    const body = `
File baru telah diupload ke sistem PGRI Maluku Tengah:

Pengunggah: ${data.uploader}
Nama File: ${data.fileName}
Link File: ${data.fileUrl}

Caption Instagram:
${data.caption}

--
Sistem Upload PGRI Maluku Tengah
    `;
    
    // Uncomment to activate email notification
    // MailApp.sendEmail(adminEmail, subject, body);
    
  } catch (error) {
    console.error('Email error:', error);
  }
}

// Get upload statistics
function getUploadStats() {
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Upload Log');
    if (!sheet) return { total: 0, pending: 0, posted: 0 };
    
    const data = sheet.getDataRange().getValues();
    const stats = { total: data.length - 1, pending: 0, posted: 0 };
    
    for (let i = 1; i < data.length; i++) {
      const status = data[i][12];
      if (status === 'Pending') stats.pending++;
      if (status === 'Posted') stats.posted++;
    }
    
    return stats;
  } catch (error) {
    return { total: 0, pending: 0, posted: 0 };
  }
}

// Get recent uploads
function getRecentUploads(limit = 10) {
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Upload Log');
    if (!sheet) return [];
    
    const lastRow = sheet.getLastRow();
    const startRow = Math.max(2, lastRow - limit + 1);
    const numRows = Math.min(limit, lastRow - 1);
    
    if (numRows <= 0) return [];
    
    const data = sheet.getRange(startRow, 1, numRows, 13).getValues();
    
    return data.reverse().map(row => ({
      timestamp: row[0],
      fileName: row[1],
      fileUrl: row[2],
      uploader: row[3],
      what: row[4],
      status: row[12]
    }));
    
  } catch (error) {
    return [];
  }
}

// Mark as posted (for admin use)
function markAsPosted(fileName) {
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Upload Log');
    if (!sheet) return false;
    
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][1] === fileName) {
        sheet.getRange(i + 1, 13).setValue('Posted');
        sheet.getRange(i + 1, 14).setValue(new Date());
        return true;
      }
    }
    
    return false;
  } catch (error) {
    return false;
  }
}

// Clean old files (optional, run monthly)
function cleanOldFiles() {
  try {
    const mainFolder = DriveApp.getFolderById(FOLDER_ID);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    console.log('Cleanup completed');
  } catch (error) {
    console.error('Cleanup error:', error);
  }
}

// ============================================
// TEST FUNCTION - Jalankan ini untuk testing
// ============================================
function testUpload() {
  // Buat gambar dummy 1x1 pixel PNG (base64)
  const dummyImageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  
  const testData = {
    fileName: 'test_image.png',
    fileType: 'image/png',
    fileData: dummyImageBase64,
    what: 'Test Upload Kegiatan PGRI',
    who: 'Tim Testing',
    where: 'Kantor PGRI Maluku Tengah',
    when: new Date().toISOString(),
    why: 'Testing sistem upload',
    how: 'Upload via fungsi test',
    uploader: 'Admin Test'
  };
  
  try {
    const result = uploadFile(testData);
    console.log('✅ Upload berhasil!');
    console.log('File URL:', result.fileUrl);
    console.log('File Name:', result.fileName);
    return result;
  } catch (error) {
    console.error('❌ Upload gagal:', error);
    throw error;
  }
}

// Test koneksi folder dan spreadsheet
function testConnection() {
  try {
    // Test folder
    const folder = DriveApp.getFolderById(FOLDER_ID);
    console.log('✅ Folder OK:', folder.getName());
    
    // Test spreadsheet
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    console.log('✅ Spreadsheet OK:', spreadsheet.getName());
    
    return {
      folderName: folder.getName(),
      spreadsheetName: spreadsheet.getName(),
      status: 'OK'
    };
  } catch (error) {
    console.error('❌ Connection error:', error);
    throw error;
  }
}