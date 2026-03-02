import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createDishPhoto } from './CameraModule';

/**
 * Feature: dinner-ai-showcase, Property 1: Photo capture produces valid output
 *
 * For any frame captured from the camera viewfinder, the resulting DishPhoto
 * object shall contain a non-empty base64-encoded string, a valid ISO 8601
 * timestamp, and positive width and height dimensions.
 *
 * Validates: Requirements 2.3
 */

// Generator for random base64-like image data (non-empty strings)
const arbBase64Data = fc
  .array(
    fc.constantFrom(
      ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/='.split(''),
    ),
    { minLength: 1, maxLength: 500 },
  )
  .map((chars) => chars.join(''));

// Generator for positive canvas dimensions (realistic range)
const arbPositiveDimension = fc.integer({ min: 1, max: 7680 });

describe('Property 1: Photo capture produces valid output', () => {
  it('produces a DishPhoto with non-empty base64 string, valid ISO timestamp, and positive dimensions', () => {
    fc.assert(
      fc.property(
        arbBase64Data,
        arbPositiveDimension,
        arbPositiveDimension,
        (base64Data, width, height) => {
          const photo = createDishPhoto(base64Data, width, height);

          // Non-empty base64 string
          expect(photo.imageData).toBe(base64Data);
          expect(photo.imageData.length).toBeGreaterThan(0);

          // Valid ISO 8601 timestamp
          const parsed = new Date(photo.capturedAt);
          expect(parsed.getTime()).not.toBeNaN();
          expect(photo.capturedAt).toBe(parsed.toISOString());

          // Positive dimensions
          expect(photo.dimensions.width).toBe(width);
          expect(photo.dimensions.width).toBeGreaterThan(0);
          expect(photo.dimensions.height).toBe(height);
          expect(photo.dimensions.height).toBeGreaterThan(0);
        },
      ),
      { numRuns: 100 },
    );
  });
});
