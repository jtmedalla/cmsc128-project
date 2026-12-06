import {
  Controller,
  Get,
  NotFoundException,
  Query,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  type Barangay,
  geocodeQuerySchema,
  geocodeResultSchema,
  placeSchema,
  reverseGeocodeQuerySchema,
  reverseGeocodeResultSchema,
} from '@repo/shared';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { GeocodingService } from './geocoding.service.js';

class GeocodeQueryDto extends createZodDto(geocodeQuerySchema) {}
class GeocodeResultDto extends createZodDto(geocodeResultSchema) {}
class PlaceDto extends createZodDto(placeSchema) {}
class ReverseGeocodeQueryDto extends createZodDto(reverseGeocodeQuerySchema) {}
class ReverseGeocodeResultDto extends createZodDto(
  reverseGeocodeResultSchema,
) {}

const ref = (barangay: Barangay | null) =>
  barangay && { id: barangay.id, name: barangay.name };

const unavailable = () =>
  new ServiceUnavailableException('Place search is unavailable');

/**
 * Lookups for the location picker on the dashboard and `/report` and the
 * map's place search. Public, so they're rate limited per IP to protect
 * Nominatim's shared quota.
 */
@AllowAnonymous()
@UseGuards(ThrottlerGuard)
@Controller('geo')
export class GeocodingController {
  constructor(private readonly geocoding: GeocodingService) {}

  @Get('geocode')
  @ZodResponse({ type: GeocodeResultDto })
  async geocode(@Query() { q }: GeocodeQueryDto) {
    const places = await this.geocoding.search(q);
    if (!places) throw unavailable();
    const [first] = places;
    if (!first) throw new NotFoundException('No place in Miagao matches');
    return { point: first.point, barangay: ref(first.barangay) };
  }

  @Get('places')
  @ZodResponse({ type: [PlaceDto] })
  async places(@Query() { q }: GeocodeQueryDto) {
    const places = await this.geocoding.search(q);
    if (!places) throw unavailable();
    return places.map(({ label, point, barangay }) => ({
      label,
      point,
      barangay: ref(barangay),
    }));
  }

  @Get('reverse')
  @ZodResponse({ type: ReverseGeocodeResultDto })
  async reverse(@Query() point: ReverseGeocodeQueryDto) {
    const { label, barangay } = await this.geocoding.reverse(point);
    return { label, barangay: ref(barangay) };
  }
}
