<?php

namespace App\Services;

use Cloudinary\Cloudinary;
use Cloudinary\Configuration\Configuration;
use Cloudinary\Api\Upload\UploadApi;
use Illuminate\Support\Facades\Log;
use Illuminate\Http\UploadedFile;

/**
 * Cloudinary Service
 * 
 * File upload and management service using Cloudinary
 * 
 * @package App\Services
 */
class CloudinaryService
{
    private $cloudinary;
    private $uploadApi;
    private $initialized = false;

    /**
     * Initialize Cloudinary
     */
    private function initialize(): void
    {
        if ($this->initialized) {
            return;
        }

        try {
            $cloudName = config('services.cloudinary.cloud_name');
            $apiKey = config('services.cloudinary.api_key');
            $apiSecret = config('services.cloudinary.api_secret');

            if (!$cloudName || !$apiKey || !$apiSecret) {
                Log::warning('Cloudinary not configured. File uploads will fail.');
                return;
            }

            Configuration::instance([
                'cloud' => [
                    'cloud_name' => $cloudName,
                    'api_key' => $apiKey,
                    'api_secret' => $apiSecret,
                ],
                'url' => [
                    'secure' => true,
                ],
            ]);

            $this->cloudinary = new Cloudinary();
            $this->uploadApi = new UploadApi();
            $this->initialized = true;
        } catch (\Exception $e) {
            Log::error('Cloudinary initialization error: ' . $e->getMessage());
        }
    }

    /**
     * Upload file to Cloudinary
     * 
     * @param UploadedFile|string $file File to upload (UploadedFile or file path)
     * @param string $folder Folder path in Cloudinary
     * @param float $maxSizeMB Maximum file size in MB
     * @param bool $preserveAspectRatio If true, preserves original aspect ratio without resizing
     * @param string|null $aspectRatio Optional: '1:1' for square images
     * @return array {
     *   @var string $url
     *   @var string $public_id
     *   @var string $secure_url
     * }
     * @throws \Exception
     */
    public function uploadFile(
        $file,
        string $folder = 'passpro',
        float $maxSizeMB = 5,
        bool $preserveAspectRatio = false,
        ?string $aspectRatio = null
    ): array {
        $this->initialize();

        if (!$this->initialized) {
            throw new \Exception('Cloudinary not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET environment variables.');
        }

        try {
            // Handle UploadedFile or file path
            if ($file instanceof UploadedFile) {
                $filePath = $file->getRealPath();
                $fileName = $file->getClientOriginalName();
            } else {
                $filePath = $file;
                $fileName = basename($file);
            }

            if (!file_exists($filePath)) {
                throw new \Exception('File not found: ' . $filePath);
            }

            // Build upload options
            $uploadOptions = [
                'folder' => $folder,
                'resource_type' => 'image',
                'max_file_size' => $maxSizeMB * 1024 * 1024, // Convert to bytes
            ];

            // Apply transformation based on options
            if ($aspectRatio === '1:1') {
                // For 1:1 aspect ratio: fit image within square, maintain aspect ratio, no cropping
                $uploadOptions['transformation'] = [
                    [
                        'width' => 1200,
                        'height' => 1200,
                        'crop' => 'fit', // 'fit' maintains aspect ratio, fits within dimensions, no cropping
                        'quality' => 'auto',
                        'fetch_format' => 'auto',
                    ],
                ];
            } elseif ($preserveAspectRatio) {
                // Only optimize quality, don't resize - preserves original dimensions
                $uploadOptions['transformation'] = [
                    [
                        'quality' => 'auto',
                        'fetch_format' => 'auto',
                    ],
                ];
            } else {
                // Default: landscape transformation
                $uploadOptions['transformation'] = [
                    [
                        'width' => 1300,
                        'height' => 520,
                        'crop' => 'scale',
                        'quality' => 'auto',
                    ],
                ];
            }

            // Upload file
            $result = $this->uploadApi->upload($filePath, $uploadOptions);

            Log::info('Cloudinary upload successful', [
                'url' => $result['url'] ?? null,
                'secure_url' => $result['secure_url'] ?? null,
                'public_id' => $result['public_id'] ?? null,
            ]);

            return [
                'url' => $result['url'] ?? '',
                'public_id' => $result['public_id'] ?? '',
                'secure_url' => $result['secure_url'] ?? '',
            ];
        } catch (\Exception $e) {
            Log::error('Cloudinary upload error: ' . $e->getMessage());
            throw new \Exception('Failed to upload file to Cloudinary: ' . $e->getMessage());
        }
    }

    /**
     * Delete file from Cloudinary
     * 
     * @param string $publicId Public ID of the file to delete
     * @return bool
     */
    public function deleteFile(string $publicId): bool
    {
        $this->initialize();

        if (!$this->initialized) {
            Log::warning('Cloudinary not initialized. Cannot delete file.');
            return false;
        }

        try {
            $result = $this->uploadApi->destroy($publicId);
            return ($result['result'] ?? '') === 'ok';
        } catch (\Exception $e) {
            Log::error('Error deleting file from Cloudinary: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Generate Cloudinary URL
     * 
     * @param string $publicId Public ID of the file
     * @param array $transformations Optional transformations
     * @return string
     */
    public function generateUrl(string $publicId, array $transformations = []): string
    {
        $this->initialize();

        if (!$this->initialized) {
            return '';
        }

        try {
            return $this->cloudinary->image($publicId)
                ->secure()
                ->toUrl();
        } catch (\Exception $e) {
            Log::error('Error generating Cloudinary URL: ' . $e->getMessage());
            return '';
        }
    }
}
