<?php

namespace App\Services;

use App\Models\Contact;
use App\Models\User;
use Illuminate\Support\Facades\Log;

class ContactMatchingService
{
    /**
     * Match a single contact with registered users
     */
    public function matchContact(string $userId, string $contactId): ?array
    {
        // Get the contact
        $contact = Contact::find($contactId);
        if (!$contact || $contact->user_id !== $userId) {
            return null;
        }

        // If already matched, return existing match
        if ($contact->is_matched && $contact->matched_user_id) {
            $matchedUser = User::find($contact->matched_user_id);
            if ($matchedUser) {
                return [
                    'contactId' => $contact->id,
                    'contactName' => $contact->contact_name,
                    'matchedUser' => [
                        'id' => $matchedUser->id,
                        'name' => $matchedUser->name,
                        'avatar' => $matchedUser->avatar,
                        'phone' => $matchedUser->phone,
                    ],
                ];
            }
        }

        // Try to find a user with matching phone number
        $matchedUser = Contact::findUserByHashedPhone($contact->hashed_phone_number);
        
        if ($matchedUser) {
            // Mark contact as matched
            Contact::markAsMatched($contact->id, $matchedUser->id);
            
            return [
                'contactId' => $contact->id,
                'contactName' => $contact->contact_name,
                'matchedUser' => [
                    'id' => $matchedUser->id,
                    'name' => $matchedUser->name,
                    'avatar' => $matchedUser->avatar,
                    'phone' => $matchedUser->phone,
                ],
            ];
        }

        return null;
    }

    /**
     * Match all contacts for a user
     */
    public function matchAllContacts(string $userId): array
    {
        $contacts = Contact::findByUserId($userId);
        $matchedContacts = [];

        foreach ($contacts as $contact) {
            // Skip if already matched
            if ($contact->is_matched && $contact->matched_user_id) {
                $matchedUser = User::find($contact->matched_user_id);
                if ($matchedUser) {
                    $matchedContacts[] = [
                        'contactId' => $contact->id,
                        'contactName' => $contact->contact_name,
                        'matchedUser' => [
                            'id' => $matchedUser->id,
                            'name' => $matchedUser->name,
                            'avatar' => $matchedUser->avatar,
                            'phone' => $matchedUser->phone,
                        ],
                    ];
                }
                continue;
            }

            // Try to match
            $matched = $this->matchContact($userId, $contact->id);
            if ($matched) {
                $matchedContacts[] = $matched;
            }
        }

        return $matchedContacts;
    }
}
