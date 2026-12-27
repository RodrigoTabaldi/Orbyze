import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiFieldErrorDto {
  @ApiProperty({
    type: String,
    example: 'limit',
    description: 'Nome do parâmetro ou campo inválido.',
  })
  field!: string;

  @ApiProperty({
    type: String,
    example: 'Informe um número inteiro entre 1 e 50.',
    description: 'Mensagem segura explicando como corrigir o campo.',
  })
  message!: string;
}

export class ApiErrorResponseDto {
  @ApiProperty({
    type: String,
    example: 'INVALID_QUERY',
    description: 'Código estável de erro da API.',
  })
  code!: string;

  @ApiProperty({
    type: String,
    example: 'Use de 1 a 50.',
    description: 'Mensagem resumida em português.',
  })
  message!: string;

  @ApiProperty({
    type: String,
    example: 'req-01J0000000000000000000001',
    description: 'Identificador de rastreio da requisição também retornado em x-request-id.',
  })
  requestId!: string;

  @ApiPropertyOptional({
    type: () => [ApiFieldErrorDto],
    description: 'Detalhes seguros por campo quando aplicável.',
  })
  details?: ApiFieldErrorDto[];
}
