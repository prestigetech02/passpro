import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config';
import { Readable } from 'stream';

// Configure Cloudinary
if (config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
  });
}

export interface UploadResult {
  url: string;
  public_id: string;
  secure_url: string;
}

/**
 * Upload file to Cloudinary
 * @param preserveAspectRatio - If true, preserves original aspect ratio without resizing
 * @param aspectRatio - Optional: '1:1' for square images, maintains aspect ratio without cropping
 */
export const uploadFile = async (
  file: Express.Multer.File,
  folder: string = 'passpro',
  maxSizeMB: number = 5,
  preserveAspectRatio: boolean = false,
  aspectRatio?: '1:1'
): Promise<UploadResult> => {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    console.error('Cloudinary configuration missing:', {
      hasCloudName: !!config.cloudinary.cloudName,
      hasApiKey: !!config.cloudinary.apiKey,
      hasApiSecret: !!config.cloudinary.apiSecret,
    });
    throw new Error('Cloudinary not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET environment variables.');
  }

  if (!file || !file.buffer) {
    throw new Error('Invalid file: file buffer is missing');
  }

  // Build upload options
  const uploadOptions: any = {
    folder: folder,
    resource_type: 'image',
    max_file_size: maxSizeMB * 1024 * 1024, // 5MB
  };

  // Apply transformation based on options
  if (aspectRatio === '1:1') {
    // For 1:1 aspect ratio: fit image within square, maintain aspect ratio, no cropping
    // Uses 'fit' crop mode which fits the image within the dimensions without cropping
    uploadOptions.transformation = [
      { 
        width: 1200, 
        height: 1200, 
        crop: 'fit', // 'fit' maintains aspect ratio, fits within dimensions, no cropping
        quality: 'auto',
        fetch_format: 'auto'
      },
    ];
  } else if (preserveAspectRatio) {
    // Only optimize quality, don't resize - preserves original dimensions
    uploadOptions.transformation = [
      { quality: 'auto', fetch_format: 'auto' },
    ];
  } else {
    // Default: landscape transformation (for backward compatibility)
    uploadOptions.transformation = [
      { width: 1300, height: 520, crop: 'scale', quality: 'auto' },
    ];
  }

  return new Promise((resolve, reject) => {
    // Convert buffer to stream
    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error) {
          console.error('Cloudinary upload stream error:', error);
          reject(error);
        } else if (result) {
          console.log('Cloudinary upload successful:', {
            url: result.url,
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
          resolve({
            url: result.url,
            public_id: result.public_id,
            secure_url: result.secure_url,
          });
        } else {
          reject(new Error('Upload failed: No result from Cloudinary'));
        }
      }
    );

    // Use multer file buffer
    try {
      Readable.from(file.buffer).pipe(uploadStream);
    } catch (streamError) {
      console.error('Error creating stream from buffer:', streamError);
      reject(new Error('Failed to create upload stream'));
    }
  });
};

/**
 * Delete file from Cloudinary
 */
export const deleteFile = async (publicId: string): Promise<boolean> => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result.result === 'ok';
  } catch (error) {
    console.error('Error deleting file from Cloudinary:', error);
    return false;
  }
};

