<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class CategoryController extends Controller
{
    /**
     * Get all categories
     * 
     * @route GET /api/v1/categories
     */
    public function getCategories(): JsonResponse
    {
        try {
            $categories = Category::findAll();

            return response()->json([
                'success' => true,
                'data' => $categories,
                'count' => $categories->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get categories error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get categories',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get category by ID
     * 
     * @route GET /api/v1/categories/{id}
     */
    public function getCategory(string $id): JsonResponse
    {
        try {
            $category = Category::find($id);

            if (!$category) {
                return response()->json([
                    'success' => false,
                    'message' => 'Category not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $category,
            ]);
        } catch (\Exception $e) {
            Log::error('Get category error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get category',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create a new category (Admin only)
     * 
     * @route POST /api/v1/categories
     */
    public function createCategory(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'name' => 'required|string|max:100|unique:categories,name',
                'description' => 'nullable|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            // Check if category name already exists
            if (Category::findByName($request->input('name'))) {
                return response()->json([
                    'success' => false,
                    'message' => 'Category name already exists',
                ], 409);
            }

            // Handle file upload for image_url
            $imageUrl = null;
            if ($request->hasFile('image')) {
                try {
                    $cloudinaryService = app(\App\Services\CloudinaryService::class);
                    $uploadResult = $cloudinaryService->uploadFile(
                        $request->file('image'),
                        'categories',
                        5,
                        true,
                        '1:1' // Square aspect ratio for category images
                    );
                    $imageUrl = $uploadResult['secure_url'];
                } catch (\Exception $e) {
                    Log::error('Error uploading category image: ' . $e->getMessage());
                    return response()->json([
                        'success' => false,
                        'message' => 'Failed to upload image: ' . $e->getMessage(),
                    ], 500);
                }
            }

            $category = Category::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'name' => $request->input('name'),
                'description' => $request->input('description'),
                'image_url' => $imageUrl,
                'created_by' => $user->id,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Category created successfully',
                'data' => $category,
            ], 201);
        } catch (\Exception $e) {
            Log::error('Create category error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to create category',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update category (Admin only)
     * 
     * @route PUT /api/v1/categories/{id}
     */
    public function updateCategory(Request $request, string $id): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'name' => 'nullable|string|max:100',
                'description' => 'nullable|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $category = Category::find($id);
            
            if (!$category) {
                return response()->json([
                    'success' => false,
                    'message' => 'Category not found',
                ], 404);
            }

            // Check if name is being changed and if it already exists
            if ($request->has('name') && $request->input('name') !== $category->name) {
                if (Category::findByName($request->input('name'))) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Category name already exists',
                    ], 409);
                }
            }

            $updateData = [];
            if ($request->has('name')) $updateData['name'] = $request->input('name');
            if ($request->has('description')) $updateData['description'] = $request->input('description');
            // TODO: Handle image upload

            $category->update($updateData);

            return response()->json([
                'success' => true,
                'message' => 'Category updated successfully',
                'data' => $category->fresh(),
            ]);
        } catch (\Exception $e) {
            Log::error('Update category error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update category',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete category (Admin only)
     * 
     * @route DELETE /api/v1/categories/{id}
     */
    public function deleteCategory(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $category = Category::find($id);
            
            if (!$category) {
                return response()->json([
                    'success' => false,
                    'message' => 'Category not found',
                ], 404);
            }

            $category->delete();

            return response()->json([
                'success' => true,
                'message' => 'Category deleted successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Delete category error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete category',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
