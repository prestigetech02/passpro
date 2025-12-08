import { Request, Response } from 'express';
import { CategoryModel, CreateCategoryData, UpdateCategoryData } from '../models/Category';
import { validationResult } from 'express-validator';
import { uploadFile } from '../services/cloudinaryService';
import { AuthRequest } from '../middleware/auth';

/**
 * Create a new category (Admin only)
 */
export const createCategory = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { name, description } = req.body;
    let image_url: string | undefined;

    // Upload image to Cloudinary if provided
    if (req.file) {
      try {
        console.log('Uploading image to Cloudinary:', {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
        });
        const uploadResult = await uploadFile(req.file, 'categories', 5, true); // preserveAspectRatio = true
        console.log('Cloudinary upload successful:', uploadResult.secure_url);
        image_url = uploadResult.secure_url;
      } catch (error: any) {
        console.error('Cloudinary upload error:', error);
        return res.status(400).json({
          success: false,
          message: 'Image upload failed',
          error: error.message || 'Unknown upload error',
        });
      }
    }

    // Check if category name already exists
    const existing = await CategoryModel.findByName(name);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Category name already exists',
      });
    }

    const categoryData: CreateCategoryData = {
      name,
      description,
      image_url,
      created_by: req.user?.id, // Admin user ID
    };

    console.log('Creating category with data:', {
      name: categoryData.name,
      description: categoryData.description,
      hasImage: !!categoryData.image_url,
      image_url: categoryData.image_url,
      created_by: categoryData.created_by,
    });

    const category = await CategoryModel.create(categoryData);

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: category,
    });
  } catch (error: any) {
    console.error('Create category error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create category',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all categories
 */
export const getCategories = async (req: Request, res: Response) => {
  try {
    const categories = await CategoryModel.findAll();

    res.json({
      success: true,
      data: categories,
      count: categories.length,
    });
  } catch (error: any) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get categories',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get category by ID
 */
export const getCategory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const category = await CategoryModel.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    res.json({
      success: true,
      data: category,
    });
  } catch (error: any) {
    console.error('Get category error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get category',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Update category (Admin only)
 */
export const updateCategory = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.error('Validation errors:', errors.array());
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { id } = req.params;
    const { name, description } = req.body;

    const updateData: UpdateCategoryData = {};
    if (name && typeof name === 'string' && name.trim()) {
      updateData.name = name.trim();
    }
    if (description !== undefined && description !== null) {
      // Allow empty string to clear description
      const trimmedDesc = typeof description === 'string' ? description.trim() : '';
      updateData.description = trimmedDesc || null;
    }

    // Upload new image to Cloudinary if provided
    if (req.file) {
      try {
        const uploadResult = await uploadFile(req.file, 'categories', 5, true); // preserveAspectRatio = true
        updateData.image_url = uploadResult.secure_url;
      } catch (error: any) {
        return res.status(400).json({
          success: false,
          message: 'Image upload failed',
          error: error.message,
        });
      }
    }

    // Check if new name conflicts with existing category
    if (updateData.name) {
      const existing = await CategoryModel.findByName(updateData.name);
      if (existing && existing.id !== id) {
        return res.status(409).json({
          success: false,
          message: 'Category name already exists',
        });
      }
    }

    // If no fields to update, return current category
    if (Object.keys(updateData).length === 0) {
      const category = await CategoryModel.findById(id);
      if (!category) {
        return res.status(404).json({
          success: false,
          message: 'Category not found',
        });
      }
      return res.json({
        success: true,
        message: 'Category updated successfully',
        data: category,
      });
    }

    const category = await CategoryModel.update(id, updateData);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: category,
    });
  } catch (error: any) {
    console.error('Update category error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update category',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Delete category (Admin only)
 */
export const deleteCategory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const deleted = await CategoryModel.delete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    res.json({
      success: true,
      message: 'Category deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete category error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete category',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

