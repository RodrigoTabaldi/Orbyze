import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ALL_USER_ROLES, type UserRole } from '../domain/account.entity.js';

export class CurrentUserProfileDto {
  @ApiProperty({
    type: String,
    example: 'usr_01J0000000000000000000001',
    description: 'Identificador estável da conta autenticada.',
  })
  id!: string;

  @ApiProperty({
    type: String,
    example: 'Maria Silva',
    description: 'Nome público de exibição da pessoa.',
  })
  displayName!: string;

  @ApiProperty({
    type: [String],
    enum: ALL_USER_ROLES,
    example: ['member'],
    description: 'Papéis explícitos atribuídos à conta no servidor.',
  })
  roles!: UserRole[];

  @ApiProperty({
    type: Boolean,
    example: true,
    description: 'Indica se o endereço de e-mail já foi confirmado.',
  })
  emailVerified!: boolean;

  @ApiProperty({
    type: String,
    example: 'm***a@exemplo.com',
    description: 'Endereço de e-mail mascarado para exibição segura.',
  })
  emailMasked!: string;
}

export class UpdateDisplayNameRequestDto {
  @ApiProperty({
    type: String,
    minLength: 2,
    maxLength: 80,
    example: 'Maria Oliveira',
    description: 'Novo nome público de exibição. Quaisquer campos de permissão são ignorados.',
  })
  displayName!: string;
}

export class ReplaceUserRolesRequestDto {
  @ApiProperty({
    type: [String],
    enum: ALL_USER_ROLES,
    example: ['member', 'editor'],
    description: 'Conjunto completo de papéis que substituirá os papéis atuais da conta.',
  })
  roles!: UserRole[];
}

export class RoleChangeAuditDto {
  @ApiProperty({ type: String, example: 'aud_01J0000000000000000000001' })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: 'usr_01J0000000000000000000001' })
  actorUserId!: string | null;

  @ApiProperty({ type: String, example: 'user' })
  actorLabel!: string;

  @ApiProperty({ type: String, example: 'usr_01J0000000000000000000002' })
  targetUserId!: string;

  @ApiProperty({ type: String, example: 'USER_ROLES_REPLACED' })
  action!: string;

  @ApiProperty({ type: [String], enum: ALL_USER_ROLES, example: ['member'] })
  previousRoles!: UserRole[];

  @ApiProperty({ type: [String], enum: ALL_USER_ROLES, example: ['member', 'editor'] })
  newRoles!: UserRole[];

  @ApiPropertyOptional({ type: String, nullable: true, example: 'req-01' })
  requestId!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-27T17:00:00.000Z',
  })
  createdAt!: string;
}

export class ReplaceUserRolesResponseDto {
  @ApiProperty({ type: String, example: 'usr_01J0000000000000000000002' })
  id!: string;

  @ApiProperty({ type: String, example: 'João Pereira' })
  displayName!: string;

  @ApiProperty({ type: [String], enum: ALL_USER_ROLES, example: ['member', 'editor'] })
  roles!: UserRole[];

  @ApiProperty({ type: () => RoleChangeAuditDto })
  audit!: RoleChangeAuditDto;
}

export class PublicAuthConfigDto {
  @ApiProperty({
    type: Boolean,
    example: false,
    description: 'Indica se o provedor Google está configurado e habilitado no servidor.',
  })
  googleEnabled!: boolean;

  @ApiProperty({
    type: Number,
    example: 60,
    description: 'Intervalo mínimo em segundos entre reenvios do e-mail de confirmação.',
  })
  verificationResendCooldownSeconds!: number;
}
