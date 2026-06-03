<?php

namespace App\Http\Controllers;

use App\Models\Contact;
use App\Models\User;
use App\Services\ContactMatchingService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class ContactController extends Controller
{
    protected $contactMatchingService;

    public function __construct(ContactMatchingService $contactMatchingService)
    {
        $this->contactMatchingService = $contactMatchingService;
    }

    /**
     * Sync contacts (upload and match)
     * 
     * @route POST /api/v1/contacts/sync
     */
    public function syncContacts(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validator = Validator::make($request->all(), [
                'contacts' => 'required|array',
                'contacts.*.phoneNumber' => 'required|string',
                'contacts.*.name' => 'sometimes|string',
                'contacts.*.contactName' => 'sometimes|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $contacts = $request->input('contacts');

            // Validate contacts structure
            $validContacts = array_filter($contacts, function ($contact) {
                return isset($contact['phoneNumber']) && 
                       is_string($contact['phoneNumber']) && 
                       trim($contact['phoneNumber']) !== '';
            });

            if (empty($validContacts)) {
                return response()->json([
                    'success' => false,
                    'message' => 'No valid contacts provided',
                ], 400);
            }

            // Hash phone numbers and prepare for batch insert
            $contactsToSync = array_map(function ($contact) {
                return [
                    'hashedPhoneNumber' => Contact::hashPhoneNumber($contact['phoneNumber']),
                    'contactName' => $contact['name'] ?? $contact['contactName'] ?? null,
                ];
            }, $validContacts);

            // Batch create contacts
            $createdContacts = Contact::batchCreate($user->id, $contactsToSync);

            // Match contacts with registered users
            $matchedContacts = $this->contactMatchingService->matchAllContacts($user->id);

            // Enable contacts sync for user
            $user->update(['contacts_sync_enabled' => true]);

            return response()->json([
                'success' => true,
                'message' => 'Contacts synced successfully',
                'data' => [
                    'syncedCount' => count($createdContacts),
                    'matchedCount' => count($matchedContacts),
                    'matchedContacts' => array_map(function ($mc) {
                        return [
                            'contactName' => $mc['contactName'],
                            'matchedUser' => [
                                'id' => $mc['matchedUser']['id'],
                                'name' => $mc['matchedUser']['name'],
                                'avatar' => $mc['matchedUser']['avatar'],
                            ],
                        ];
                    }, $matchedContacts),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Sync contacts error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to sync contacts',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get matched contacts
     * 
     * @route GET /api/v1/contacts/matches
     */
    public function getMatchedContacts(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $matchedContacts = Contact::findMatchedContacts($user->id);

            return response()->json([
                'success' => true,
                'data' => $matchedContacts->map(function ($contact) {
                    return [
                        'id' => $contact->id,
                        'contactName' => $contact->contact_name,
                        'matchedUser' => $contact->matchedUser ? [
                            'id' => $contact->matchedUser->id,
                            'name' => $contact->matchedUser->name,
                            'avatar' => $contact->matchedUser->avatar,
                            'phone' => $contact->matchedUser->phone,
                        ] : null,
                        'lastMatchedAt' => $contact->last_matched_at,
                    ];
                }),
                'count' => $matchedContacts->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get matched contacts error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get matched contacts',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all synced contacts
     * 
     * @route GET /api/v1/contacts
     */
    public function getContacts(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $contacts = Contact::findByUserId($user->id);

            return response()->json([
                'success' => true,
                'data' => $contacts->map(function ($contact) {
                    return [
                        'id' => $contact->id,
                        'contactName' => $contact->contact_name,
                        'isMatched' => $contact->is_matched,
                        'syncedAt' => $contact->synced_at,
                        'lastMatchedAt' => $contact->last_matched_at,
                    ];
                }),
                'count' => $contacts->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get contacts error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get contacts',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete all contacts for user
     * 
     * @route DELETE /api/v1/contacts
     */
    public function deleteContacts(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            Contact::deleteByUserId($user->id);
            $user->update(['contacts_sync_enabled' => false]);

            return response()->json([
                'success' => true,
                'message' => 'Contacts deleted successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Delete contacts error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete contacts',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Toggle contacts sync
     * 
     * @route PUT /api/v1/contacts/sync/toggle
     */
    public function toggleContactsSync(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validator = Validator::make($request->all(), [
                'enabled' => 'required|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $enabled = $request->input('enabled');
            $user->update(['contacts_sync_enabled' => $enabled]);

            return response()->json([
                'success' => true,
                'message' => 'Contacts sync ' . ($enabled ? 'enabled' : 'disabled'),
                'data' => [
                    'contacts_sync_enabled' => $enabled,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Toggle contacts sync error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to toggle contacts sync',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
