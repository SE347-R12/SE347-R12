import { describe, expect, it } from 'vitest';
import { getVerifiedStoryLocation } from '../src/lib/storyLocation.ts';

const validLocation = {
  label: 'Riddarholmen Church, Stockholm',
  countryCode: 'SE',
  lat: 59.3247,
  lon: 18.0646,
  precision: 'landmark',
  evidence: {
    text: "Sweden will toll the great bell of Stockholm's Riddarholmen Church.",
    sourceUrl: 'https://e.vnexpress.net/news/news/example.html',
  },
};

describe('getVerifiedStoryLocation', () => {
  it('returns a normalized StoryLocation for valid verified metadata', () => {
    const result = getVerifiedStoryLocation({ location: validLocation });
    expect(result).toEqual(validLocation);
  });

  it('returns null when location is missing or null', () => {
    expect(getVerifiedStoryLocation({})).toBeNull();
    expect(getVerifiedStoryLocation({ location: undefined })).toBeNull();
    expect(getVerifiedStoryLocation({ location: null })).toBeNull();
  });

  it('rejects out-of-range latitude/longitude and NaN/Infinity coordinates', () => {
    expect(
      getVerifiedStoryLocation({ location: { ...validLocation, lat: 91 } })
    ).toBeNull();
    expect(
      getVerifiedStoryLocation({ location: { ...validLocation, lat: -90.1 } })
    ).toBeNull();
    expect(
      getVerifiedStoryLocation({ location: { ...validLocation, lon: 181 } })
    ).toBeNull();
    expect(
      getVerifiedStoryLocation({ location: { ...validLocation, lon: -180.5 } })
    ).toBeNull();
    expect(
      getVerifiedStoryLocation({ location: { ...validLocation, lat: Number.NaN } })
    ).toBeNull();
    expect(
      getVerifiedStoryLocation({ location: { ...validLocation, lon: Number.POSITIVE_INFINITY } })
    ).toBeNull();
  });

  it('rejects empty evidence, non-http URLs, invalid precision, and empty labels', () => {
    expect(
      getVerifiedStoryLocation({
        location: {
          ...validLocation,
          evidence: { ...validLocation.evidence, text: '   ' },
        },
      })
    ).toBeNull();

    expect(
      getVerifiedStoryLocation({
        location: {
          ...validLocation,
          evidence: { ...validLocation.evidence, sourceUrl: 'javascript:alert(1)' },
        },
      })
    ).toBeNull();

    expect(
      getVerifiedStoryLocation({
        location: { ...validLocation, precision: 'continent' },
      })
    ).toBeNull();

    expect(
      getVerifiedStoryLocation({
        location: { ...validLocation, label: ' ' },
      })
    ).toBeNull();
  });
});
