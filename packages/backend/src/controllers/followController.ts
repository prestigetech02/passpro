import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { FollowModel } from '../models/Follow';
import { UserModel } from '../models/User';

// Follow an organizer
export const followOrganizer = async (req: AuthRequest, res: Response) => {
  try {
    const { organizerId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    if (userId === organizerId) {
      return res.status(400).json({ success: false, message: 'Cannot follow yourself' });
    }

    // Check if organizer exists
    const organizer = await UserModel.findById(organizerId);
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ success: false, message: 'Organizer not found' });
    }

    // Check if already following
    const isFollowing = await FollowModel.isFollowing(userId, organizerId);
    if (isFollowing) {
      return res.status(409).json({ success: false, message: 'Already following this organizer' });
    }

    // Create follow relationship
    await FollowModel.create(userId, organizerId, 'organizer');

    // Get updated follower count
    const followerCount = await FollowModel.countFollowers(organizerId);

    res.status(201).json({ 
      success: true, 
      message: 'Successfully followed organizer',
      data: { 
        isFollowing: true,
        followerCount 
      }
    });
  } catch (error: any) {
    console.error('Follow organizer error:', error);
    res.status(500).json({ success: false, message: 'Failed to follow organizer', error: error.message });
  }
};

// Unfollow an organizer
export const unfollowOrganizer = async (req: AuthRequest, res: Response) => {
  try {
    const { organizerId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Check if following
    const isFollowing = await FollowModel.isFollowing(userId, organizerId);
    if (!isFollowing) {
      return res.status(404).json({ success: false, message: 'Not following this organizer' });
    }

    // Delete follow relationship
    await FollowModel.delete(userId, organizerId);

    // Get updated follower count
    const followerCount = await FollowModel.countFollowers(organizerId);

    res.json({ 
      success: true, 
      message: 'Successfully unfollowed organizer',
      data: { 
        isFollowing: false,
        followerCount 
      }
    });
  } catch (error: any) {
    console.error('Unfollow organizer error:', error);
    res.status(500).json({ success: false, message: 'Failed to unfollow organizer', error: error.message });
  }
};

// Toggle follow status
export const toggleFollow = async (req: AuthRequest, res: Response) => {
  try {
    const { organizerId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    if (userId === organizerId) {
      return res.status(400).json({ success: false, message: 'Cannot follow yourself' });
    }

    // Check if organizer exists
    const organizer = await UserModel.findById(organizerId);
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ success: false, message: 'Organizer not found' });
    }

    // Check current follow status
    const isFollowing = await FollowModel.isFollowing(userId, organizerId);

    if (isFollowing) {
      // Unfollow
      await FollowModel.delete(userId, organizerId);
    } else {
      // Follow
      await FollowModel.create(userId, organizerId, 'organizer');
    }

    // Get updated follower count
    const followerCount = await FollowModel.countFollowers(organizerId);

    res.json({ 
      success: true, 
      message: isFollowing ? 'Successfully unfollowed organizer' : 'Successfully followed organizer',
      data: { 
        isFollowing: !isFollowing,
        followerCount 
      }
    });
  } catch (error: any) {
    console.error('Toggle follow error:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle follow', error: error.message });
  }
};

// Check if user is following an organizer
export const checkFollowStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { organizerId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const isFollowing = await FollowModel.isFollowing(userId, organizerId);

    res.json({ 
      success: true, 
      data: { isFollowing }
    });
  } catch (error: any) {
    console.error('Check follow status error:', error);
    res.status(500).json({ success: false, message: 'Failed to check follow status', error: error.message });
  }
};

