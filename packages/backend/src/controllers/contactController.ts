import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { ContactModel } from '../models/Contact';
import { ContactMatchingService } from '../services/contactMatchingService';
import { UserModel } from '../models/User';

/**
 * Sync contacts (upload and match)
 * @route   POST /api/v1/contacts/sync
 * @access  Private
 */
export const syncContacts = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { contacts } = req.body;

    if (!Array.isArray(contacts)) {
      return res.status(400).json({
        success: false,
        message: 'Contacts must be an array',
      });
    }

    // Validate contacts structure
    const validContacts = contacts.filter((contact: any) => {
      return contact && typeof contact.phoneNumber === 'string' && contact.phoneNumber.trim() !== '';
    });

    if (validContacts.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid contacts provided',
      });
    }

    // Hash phone numbers and prepare for batch insert
    const contactsToSync = validContacts.map((contact: any) => ({
      hashedPhoneNumber: ContactModel.hashPhoneNumber(contact.phoneNumber),
      contactName: contact.name || contact.contactName || null,
    }));

    // Batch create contacts
    const createdContacts = await ContactModel.batchCreate(req.user.id, contactsToSync);

    // Match contacts with registered users
    const matchedContacts = await ContactMatchingService.matchAllContacts(req.user.id);

    // Enable contacts sync for user
    await UserModel.update(req.user.id, { contacts_sync_enabled: true });

    res.json({
      success: true,
      message: 'Contacts synced successfully',
      data: {
        syncedCount: createdContacts.length,
        matchedCount: matchedContacts.length,
        matchedContacts: matchedContacts.map(mc => ({
          contactName: mc.contactName,
          matchedUser: {
            id: mc.matchedUser.id,
            name: mc.matchedUser.name,
            avatar: mc.matchedUser.avatar,
          },
        })),
      },
    });
  } catch (error: any) {
    console.error('Sync contacts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to sync contacts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get matched contacts
 * @route   GET /api/v1/contacts/matches
 * @access  Private
 */
export const getMatchedContacts = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const matchedContacts = await ContactModel.findMatchedContacts(req.user.id);

    res.json({
      success: true,
      data: matchedContacts.map(contact => ({
        id: contact.id,
        contactName: contact.contact_name,
        matchedUser: contact.matched_user,
        lastMatchedAt: contact.last_matched_at,
      })),
      count: matchedContacts.length,
    });
  } catch (error: any) {
    console.error('Get matched contacts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get matched contacts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all synced contacts
 * @route   GET /api/v1/contacts
 * @access  Private
 */
export const getContacts = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const contacts = await ContactModel.findByUserId(req.user.id);

    res.json({
      success: true,
      data: contacts.map(contact => ({
        id: contact.id,
        contactName: contact.contact_name,
        isMatched: contact.is_matched,
        syncedAt: contact.synced_at,
        lastMatchedAt: contact.last_matched_at,
      })),
      count: contacts.length,
    });
  } catch (error: any) {
    console.error('Get contacts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get contacts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Delete all contacts for user
 * @route   DELETE /api/v1/contacts
 * @access  Private
 */
export const deleteContacts = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    await ContactModel.deleteByUserId(req.user.id);
    await UserModel.update(req.user.id, { contacts_sync_enabled: false });

    res.json({
      success: true,
      message: 'Contacts deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete contacts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete contacts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Toggle contacts sync
 * @route   PUT /api/v1/contacts/sync/toggle
 * @access  Private
 */
export const toggleContactsSync = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'enabled must be a boolean',
      });
    }

    await UserModel.update(req.user.id, { contacts_sync_enabled: enabled });

    res.json({
      success: true,
      message: `Contacts sync ${enabled ? 'enabled' : 'disabled'}`,
      data: {
        contacts_sync_enabled: enabled,
      },
    });
  } catch (error: any) {
    console.error('Toggle contacts sync error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle contacts sync',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

