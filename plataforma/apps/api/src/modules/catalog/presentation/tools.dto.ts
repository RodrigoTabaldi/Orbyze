import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ToolSummaryDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;

  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String })
  vendor!: string;

  @ApiProperty({ type: String })
  websiteUrl!: string;

  @ApiProperty({ type: String })
  pricingModel!: string;

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  freeTier!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  interfacePortuguese!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  inputPortuguese!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  availableInBrazil!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  openSource!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  localExecution!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  apiAvailable!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: String, enum: ['yes', 'no', 'unknown'] })
  exportAvailable!: 'yes' | 'no' | 'unknown';

  @ApiProperty({ type: [String] })
  tasks!: string[];

  @ApiProperty({ type: String, format: 'date-time' })
  lastVerifiedAt!: string;

  @ApiProperty({ type: Boolean })
  isFictional!: boolean;
}

export class ToolDetailDto extends ToolSummaryDto {
  @ApiProperty({ type: [String] })
  useCases!: string[];

  @ApiProperty({ type: [String] })
  exportFormats!: string[];

  @ApiProperty({ type: 'object', additionalProperties: true })
  limits!: Record<string, string>;

  @ApiProperty({ type: [String] })
  knownLimitations!: string[];

  @ApiProperty({ type: String, nullable: true })
  example!: string | null;

  @ApiProperty({ type: 'object', additionalProperties: true })
  pricingDetails!: Record<string, string | number | boolean | null>;

  @ApiProperty({ type: String })
  bodyMarkdown!: string;

  @ApiProperty({ type: String })
  editorialOriginNote!: string;
}

export class ListPublishedToolsResponseDto {
  @ApiProperty({ type: () => [ToolSummaryDto] })
  items!: ToolSummaryDto[];
}

export class ToolComparisonCriterionDto {
  @ApiProperty({ type: String })
  key!: string;

  @ApiProperty({ type: String })
  label!: string;
}

export class CompareToolsResponseDto {
  @ApiProperty({ type: [String] })
  requestedSlugs!: string[];

  @ApiProperty({ type: () => [ToolDetailDto] })
  items!: ToolDetailDto[];

  @ApiProperty({ type: [String] })
  unavailableSlugs!: string[];

  @ApiProperty({ type: () => [ToolComparisonCriterionDto] })
  criteria!: ToolComparisonCriterionDto[];

  @ApiProperty({ type: String })
  editorialOriginNote!: string;
}

export class EstimateToolCostRequestDto {
  @ApiProperty({ type: Number, example: 10000 })
  calls!: number | string;

  @ApiProperty({ type: Number, example: 800 })
  inputTokens!: number | string;

  @ApiProperty({ type: Number, example: 200 })
  outputTokens!: number | string;

  @ApiProperty({ type: String, enum: ['BRL', 'USD'], example: 'BRL' })
  currency!: 'BRL' | 'USD';

  @ApiProperty({ type: String, example: '2.00' })
  inputPerMillion!: string | number;

  @ApiProperty({ type: String, example: '8.00' })
  outputPerMillion!: string | number;
}

export class EstimateToolCostResponseDto {
  @ApiProperty({ type: String, example: '16.00' })
  input!: string;

  @ApiProperty({ type: String, example: '16.00' })
  output!: string;

  @ApiProperty({ type: String, example: '32.00' })
  total!: string;

  @ApiProperty({ type: String, enum: ['BRL', 'USD'], example: 'BRL' })
  currency!: 'BRL' | 'USD';

  @ApiProperty({ type: String, example: '16.00' })
  exactInput!: string;

  @ApiProperty({ type: String, example: '16.00' })
  exactOutput!: string;

  @ApiProperty({ type: String, example: '32.00' })
  exactTotal!: string;

  @ApiProperty({ type: Boolean, example: false })
  roundedItemsDiffer!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  roundingNote!: string | null;
}
