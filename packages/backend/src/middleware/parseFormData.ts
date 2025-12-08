import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to parse FormData bracket notation into nested objects
 * Converts location[latitude] -> location.latitude
 * This is needed because multer doesn't automatically parse nested FormData fields
 */
export const parseFormData = (req: Request, res: Response, next: NextFunction) => {
  // Only process if body exists and is an object (FormData)
  if (req.body && typeof req.body === 'object') {
    const parsedBody: any = {};
    
    // Iterate through all body keys
    for (const key in req.body) {
      // Check if key contains bracket notation (e.g., "location[latitude]")
      const bracketMatch = key.match(/^(.+?)\[(.+?)\]$/);
      
      if (bracketMatch) {
        const parentKey = bracketMatch[1]; // e.g., "location"
        const childKey = bracketMatch[2];  // e.g., "latitude"
        
        // Initialize parent object if it doesn't exist
        if (!parsedBody[parentKey]) {
          parsedBody[parentKey] = {};
        }
        
        // Set the nested value
        parsedBody[parentKey][childKey] = req.body[key];
      } else {
        // Keep non-bracket keys as-is
        parsedBody[key] = req.body[key];
      }
    }
    
    // Handle JSON string fields that should be parsed (e.g., tags)
    if (parsedBody.tags && typeof parsedBody.tags === 'string') {
      try {
        parsedBody.tags = JSON.parse(parsedBody.tags);
      } catch (e) {
        // If parsing fails, treat as comma-separated string
        parsedBody.tags = parsedBody.tags.split(',').map((tag: string) => tag.trim()).filter((tag: string) => tag.length > 0);
      }
    }
    
    // Replace req.body with parsed version
    req.body = parsedBody;
  }
  
  next();
};

