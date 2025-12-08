import { ContactModel } from '../models/Contact';
import { UserModel } from '../models/User';

export interface MatchedContact {
  contactId: string;
  contactName?: string;
  matchedUser: {
    id: string;
    name: string;
    avatar?: string;
    phone?: string;
  };
}

/**
 * Service for matching synced contacts with registered users
 */
export class ContactMatchingService {
  /**
   * Match a single contact with registered users
   */
  static async matchContact(
    userId: string,
    contactId: string
  ): Promise<MatchedContact | null> {
    // Get the contact
    const contact = await ContactModel.findById(contactId);
    if (!contact || contact.user_id !== userId) {
      return null;
    }

    // If already matched, return existing match
    if (contact.is_matched && contact.matched_user_id) {
      const matchedUser = await UserModel.findById(contact.matched_user_id);
      if (matchedUser) {
        return {
          contactId: contact.id,
          contactName: contact.contact_name,
          matchedUser: {
            id: matchedUser.id,
            name: matchedUser.name,
            avatar: matchedUser.avatar,
            phone: matchedUser.phone,
          },
        };
      }
    }

    // Try to find a user with matching phone number
    const matchedUser = await ContactModel.findUserByHashedPhone(contact.hashed_phone_number);
    
    if (matchedUser) {
      // Mark contact as matched
      await ContactModel.markAsMatched(contact.id, matchedUser.id);
      
      return {
        contactId: contact.id,
        contactName: contact.contact_name,
        matchedUser,
      };
    }

    return null;
  }

  /**
   * Match all contacts for a user
   */
  static async matchAllContacts(userId: string): Promise<MatchedContact[]> {
    const contacts = await ContactModel.findByUserId(userId);
    const matchedContacts: MatchedContact[] = [];

    for (const contact of contacts) {
      // Skip if already matched
      if (contact.is_matched && contact.matched_user_id) {
        const matchedUser = await UserModel.findById(contact.matched_user_id);
        if (matchedUser) {
          matchedContacts.push({
            contactId: contact.id,
            contactName: contact.contact_name,
            matchedUser: {
              id: matchedUser.id,
              name: matchedUser.name,
              avatar: matchedUser.avatar,
              phone: matchedUser.phone,
            },
          });
        }
        continue;
      }

      // Try to match
      const matched = await this.matchContact(userId, contact.id);
      if (matched) {
        matchedContacts.push(matched);
      }
    }

    return matchedContacts;
  }

  /**
   * Get matched contacts count for a user
   */
  static async getMatchedContactsCount(userId: string): Promise<number> {
    const matchedContacts = await ContactModel.findMatchedContacts(userId);
    return matchedContacts.length;
  }
}

