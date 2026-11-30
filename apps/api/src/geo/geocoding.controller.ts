import {
  Controller,
  Get,
  NotFoundException,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  type Barangay,
  geocodeQuerySchema,
  geocodeResultSchema,
  reverseGeocodeQuerySchema,
  reverseGeocodeResultSchema,
} from '@repo/shared';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { GeocodingService } from './geocoding.service.js';

class GeocodeQueryDto extends createZodDto(geocodeQuerySchema) {}
class GeocodeResultDto extends createZodDto(geocodeResultSchema) {}
class ReverseGeocodeQueryDto extends createZodDto(reverseGeocodeQuerySchema) {}
class ReverseGeocodeResultDto extends createZodDto(
  reverseGeocodeResultSchema,
) {}

const ref = (barangay: Barangay | null) =>
  barangay && { id: barangay.id, name: barangay.name };

/**
 * Lookups for the location picker on the dashboard and `/report`. Public, so
 * they're rate limited per IP to protect Nominatim's shared quota.
 */
@AllowAnonymous()
@UseGuards(ThrottlerGuard)
@Controller('geo')
export class GeocodingController {
  constructor(private readonly geocoding: GeocodingService) {}

  @Get('geocode')
  @ZodResponse({ type: GeocodeResultDto })
  async geocode(@Query() { q }: GeocodeQueryDto) {
    const result = await this.geocoding.geocode(q);
    if (!result) throw new NotFoundException('No place in Miagao matches');
    return { point: result.point, barangay: ref(result.barangay) };
  }

  @Get('reverse')
  @ZodResponse({ type: ReverseGeocodeResultDto })
  async reverse(@Query() point: ReverseGeocodeQueryDto) {
    const { label, barangay } = await this.geocoding.reverse(point);
    return { label, barangay: ref(barangay) };
  }
}
